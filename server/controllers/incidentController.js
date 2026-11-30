const {
  Incident,
  IncidentUpdate,
  Assignment,
  INCIDENT_CATEGORIES,
  SEVERITY_LEVELS,
  VULNERABLE_GROUPS,
} = require('../models');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');
const { generateEmergencyId } = require('../utils/idGenerator');
const { buildGeoPoint } = require('../utils/geoUtils');
const { calculatePriorityRecommendation } = require('../services/priorityService');
const { analyzeIncident } = require('../services/aiService');
const { logAudit } = require('../services/auditService');
const { notifyRoles, notifyUser, emitIncidentEvent } = require('../services/notificationService');

function parseBoolean(val) {
  if (typeof val === 'boolean') return val;
  if (typeof val === 'string') return val.toLowerCase() === 'true';
  return false;
}

function parseArray(val) {
  if (Array.isArray(val)) return val;
  if (typeof val === 'string' && val.trim()) {
    try {
      const parsed = JSON.parse(val);
      if (Array.isArray(parsed)) return parsed;
    } catch {
      return val.split(',').map((s) => s.trim()).filter(Boolean);
    }
  }
  return [];
}

const createIncident = asyncHandler(async (req, res, next) => {
  const {
    category = 'flood',
    title,
    description,
    lat,
    lng,
    address = '',
    affectedCount = 1,
    injuredCount = 0,
    peopleTrapped = false,
    immediateLifeThreat = false,
    vulnerableGroups = [],
    contactName,
    contactPhone,
    severity = 'high',
    isSOS = false,
  } = req.body;

  const geoPoint = buildGeoPoint(lng, lat);
  if (!geoPoint) {
    return next(new AppError('Valid geographic coordinates (lat, lng) are required.', 400));
  }

  const safeCategory = INCIDENT_CATEGORIES.includes(category) ? category : 'other';
  const safeSeverity = SEVERITY_LEVELS.includes(severity) ? severity : 'high';
  const parsedVulnerable = parseArray(vulnerableGroups).filter((v) => VULNERABLE_GROUPS.includes(v));
  const sosBool = parseBoolean(isSOS);
  const trappedBool = parseBoolean(peopleTrapped);
  const lifeThreatBool = parseBoolean(immediateLifeThreat);

  const safeTitle =
    (title && title.trim()) ||
    (sosBool
      ? `URGENT SOS – ${safeCategory.replace(/_/g, ' ').toUpperCase()}`
      : `${safeCategory.replace(/_/g, ' ')} Emergency Report`);

  const safeDescription =
    (description && description.trim()) ||
    (sosBool ? 'Immediate SOS emergency alert triggered via citizen one-tap SOS.' : '');

  if (!safeDescription) {
    return next(new AppError('Emergency description is required.', 400));
  }

  const uploadedImages = (req.files || []).map((f) => ({
    url: `/uploads/${f.filename}`,
    filename: f.filename,
    mimeType: f.mimetype,
    size: f.size,
  }));

  const incidentPayload = {
    emergencyId: generateEmergencyId(),
    reporterId: req.user._id,
    isSOS: sosBool,
    category: safeCategory,
    title: safeTitle,
    description: safeDescription,
    location: geoPoint,
    address: address.trim(),
    images: uploadedImages,
    affectedCount: Math.max(1, parseInt(affectedCount, 10) || 1),
    injuredCount: Math.max(0, parseInt(injuredCount, 10) || 0),
    peopleTrapped: trappedBool,
    immediateLifeThreat: lifeThreatBool || sosBool,
    vulnerableGroups: parsedVulnerable,
    contactName: (contactName && contactName.trim()) || req.user.fullName,
    contactPhone: (contactPhone && contactPhone.trim()) || req.user.phone,
    status: 'submitted',
    severity: sosBool ? 'critical' : safeSeverity,
  };

  incidentPayload.priorityRecommendation = calculatePriorityRecommendation({
    ...incidentPayload,
    createdAt: new Date(),
  });

  const incident = await Incident.create(incidentPayload);

  await IncidentUpdate.create({
    incidentId: incident._id,
    previousStatus: '',
    newStatus: 'submitted',
    updatedBy: req.user._id,
    updatedByRole: req.user.role,
    note: sosBool
      ? 'One-Tap SOS emergency submitted by citizen.'
      : 'Emergency report submitted by citizen.',
    locationSnapshot: geoPoint,
    isPublicToCitizen: true,
  });

  await notifyRoles({
    roles: ['admin'],
    type: 'new_emergency',
    severity: incident.priorityRecommendation.level === 'critical' ? 'critical' : 'warning',
    title: `${sosBool ? 'SOS ALERT' : 'New Emergency'}: ${incident.emergencyId}`,
    message: `${incident.title} (${incident.category.replace(/_/g, ' ')}) — Recommended priority: ${incident.priorityRecommendation.level.toUpperCase()} (${incident.priorityRecommendation.score}/100).`,
    relatedIncidentId: incident._id,
    relatedEntityType: 'Incident',
    relatedEntityId: incident._id,
  });

  emitIncidentEvent(incident._id, 'incident:created', {
    incidentId: incident._id,
    emergencyId: incident.emergencyId,
    category: incident.category,
    severity: incident.severity,
    priority: incident.priorityRecommendation.level,
    status: incident.status,
    location: incident.location,
  });

  await logAudit({
    req,
    action: sosBool ? 'SOS_SUBMITTED' : 'INCIDENT_REPORTED',
    entityType: 'Incident',
    entityId: incident._id,
    description: `Submitted incident ${incident.emergencyId} (${incident.category}, priority ${incident.priorityRecommendation.level})`,
  });

  res.status(201).json({
    success: true,
    message: 'Emergency request acknowledged and logged by ResQ command center.',
    data: incident,
  });
});

const listIncidents = asyncHandler(async (req, res) => {
  const {
    status,
    category,
    severity,
    priority,
    search,
    lat,
    lng,
    radiusKm,
    mine,
    page = 1,
    limit = 25,
  } = req.query;

  const filter = {};

  // Citizens can only list their own incidents
  if (req.user.role === 'citizen' || mine === 'true') {
    filter.reporterId = req.user._id;
  }

  if (status) {
    const statuses = status.split(',').map((s) => s.trim());
    filter.status = statuses.length > 1 ? { $in: statuses } : statuses[0];
  }
  if (category) filter.category = category;
  if (severity) filter.severity = severity;
  if (priority) {
    filter.$or = [
      { 'priorityOverride.level': priority },
      {
        'priorityOverride.level': { $exists: false },
        'priorityRecommendation.level': priority,
      },
    ];
  }
  if (search) {
    const regex = { $regex: search, $options: 'i' };
    filter.$and = [
      ...(filter.$and || []),
      { $or: [{ emergencyId: regex }, { title: regex }, { description: regex }, { address: regex }] },
    ];
  }

  // Optional geographic filtering
  if (lat !== undefined && lng !== undefined && radiusKm) {
    const pt = buildGeoPoint(lng, lat);
    const meters = Math.max(100, Number(radiusKm) * 1000);
    if (pt) {
      filter.location = {
        $nearSphere: {
          $geometry: pt,
          $maxDistance: meters,
        },
      };
    }
  }

  const pageNum = Math.max(1, parseInt(page, 10) || 1);
  const limitNum = Math.min(100, Math.max(1, parseInt(limit, 10) || 25));

  const query = Incident.find(filter)
    .populate('reporterId', 'fullName email phone')
    .populate('assignedTeamId', 'teamCode name leaderName leaderPhone specialization availabilityStatus currentLocation lastLocationUpdate')
    .populate('activeAssignmentId', 'status acceptedAt enRouteAt arrivedAt completedAt');

  if (!filter.location) {
    query.sort({ createdAt: -1 });
  }

  const [incidents, total] = await Promise.all([
    query.skip((pageNum - 1) * limitNum).limit(limitNum),
    Incident.countDocuments(filter.location ? { ...filter, location: undefined } : filter),
  ]);

  res.json({
    success: true,
    data: incidents,
    pagination: {
      page: pageNum,
      limit: limitNum,
      total,
      pages: Math.ceil(total / limitNum),
    },
  });
});

const getIncidentById = asyncHandler(async (req, res, next) => {
  const incident = await Incident.findById(req.params.id)
    .populate('reporterId', 'fullName email phone')
    .populate('verifiedBy', 'fullName email')
    .populate(
      'assignedTeamId',
      'teamCode name leaderName leaderPhone specialization availabilityStatus currentLocation lastLocationUpdate vehicleDetails'
    )
    .populate('activeAssignmentId');

  if (!incident) {
    return next(new AppError('Incident not found.', 404));
  }

  // Citizens can only inspect their own incidents
  if (
    req.user.role === 'citizen' &&
    incident.reporterId._id.toString() !== req.user._id.toString()
  ) {
    return next(new AppError('Access denied to another citizen’s emergency report.', 403));
  }

  const updateFilter = { incidentId: incident._id };
  if (req.user.role === 'citizen') {
    updateFilter.isPublicToCitizen = true;
  }

  const [updates, assignments] = await Promise.all([
    IncidentUpdate.find(updateFilter).populate('updatedBy', 'fullName role').sort({ createdAt: 1 }),
    req.user.role === 'citizen'
      ? []
      : Assignment.find({ incidentId: incident._id })
          .populate('teamId', 'teamCode name specialization leaderName')
          .populate('assignedBy', 'fullName')
          .sort({ createdAt: -1 }),
  ]);

  // Recalculate live priority view if incident is still waiting
  const livePriority = calculatePriorityRecommendation(incident);

  res.json({
    success: true,
    data: {
      incident,
      livePriority,
      timeline: updates,
      assignments,
    },
  });
});

const verifyIncident = asyncHandler(async (req, res, next) => {
  const { action, severity, note = '', rejectionReason = '' } = req.body;
  const incident = await Incident.findById(req.params.id);
  if (!incident) return next(new AppError('Incident not found.', 404));

  const prevStatus = incident.status;

  if (action === 'under_verification') {
    incident.status = 'under_verification';
  } else if (action === 'verify') {
    incident.status = 'awaiting_assignment';
    incident.verifiedBy = req.user._id;
    incident.verifiedAt = new Date();
    if (severity && SEVERITY_LEVELS.includes(severity)) {
      incident.severity = severity;
    }
    incident.priorityRecommendation = calculatePriorityRecommendation(incident);
  } else if (action === 'reject') {
    if (!rejectionReason.trim()) {
      return next(new AppError('Rejection reason is required when rejecting an incident.', 400));
    }
    incident.status = 'rejected';
    incident.rejectionReason = rejectionReason.trim();
  } else {
    return next(new AppError("Action must be 'under_verification', 'verify', or 'reject'.", 400));
  }

  await incident.save();

  await IncidentUpdate.create({
    incidentId: incident._id,
    previousStatus: prevStatus,
    newStatus: incident.status,
    updatedBy: req.user._id,
    updatedByRole: req.user.role,
    note:
      action === 'reject'
        ? `Incident rejected: ${incident.rejectionReason}`
        : note || `Incident status changed to ${incident.status.replace(/_/g, ' ')}.`,
    isPublicToCitizen: true,
  });

  await notifyUser({
    recipientId: incident.reporterId,
    recipientRole: 'citizen',
    type: 'emergency_verified',
    severity: action === 'reject' ? 'warning' : 'success',
    title:
      action === 'verify'
        ? `Emergency Verified: ${incident.emergencyId}`
        : action === 'reject'
        ? `Emergency Report Rejected: ${incident.emergencyId}`
        : `Emergency Under Verification: ${incident.emergencyId}`,
    message:
      action === 'verify'
        ? 'Your emergency report has been verified and is awaiting rescue team assignment.'
        : action === 'reject'
        ? `Your report was rejected. Reason: ${incident.rejectionReason}`
        : 'Command center coordinators are verifying your emergency report.',
    relatedIncidentId: incident._id,
  });

  emitIncidentEvent(incident._id, 'incident:updated', {
    incidentId: incident._id,
    emergencyId: incident.emergencyId,
    status: incident.status,
    severity: incident.severity,
  });

  await logAudit({
    req,
    action: `INCIDENT_${action.toUpperCase()}`,
    entityType: 'Incident',
    entityId: incident._id,
    description: `Admin performed '${action}' on ${incident.emergencyId}`,
    metadata: { prevStatus, newStatus: incident.status, rejectionReason },
  });

  res.json({
    success: true,
    message: `Incident ${action} completed.`,
    data: incident,
  });
});

const overridePriority = asyncHandler(async (req, res, next) => {
  const { level, severity, reason } = req.body;
  if (!SEVERITY_LEVELS.includes(level)) {
    return next(new AppError('Priority level must be critical, high, medium, or low.', 400));
  }
  if (!reason || !reason.trim()) {
    return next(new AppError('A justification reason is required to override priority.', 400));
  }

  const incident = await Incident.findById(req.params.id);
  if (!incident) return next(new AppError('Incident not found.', 404));

  incident.priorityOverride = {
    level,
    reason: reason.trim(),
    overriddenBy: req.user._id,
    overriddenAt: new Date(),
  };
  if (severity && SEVERITY_LEVELS.includes(severity)) {
    incident.severity = severity;
  }
  await incident.save();

  await IncidentUpdate.create({
    incidentId: incident._id,
    previousStatus: incident.status,
    newStatus: incident.status,
    updatedBy: req.user._id,
    updatedByRole: req.user.role,
    note: `Priority manually overridden to ${level.toUpperCase()}: ${reason.trim()}`,
    isPublicToCitizen: false,
  });

  await logAudit({
    req,
    action: 'PRIORITY_OVERRIDDEN',
    entityType: 'Incident',
    entityId: incident._id,
    description: `Admin overrode priority of ${incident.emergencyId} to '${level}'`,
    metadata: { recommended: incident.priorityRecommendation?.level, overriddenTo: level, reason },
  });

  res.json({
    success: true,
    message: 'Incident priority overridden successfully.',
    data: incident,
  });
});

const cancelIncident = asyncHandler(async (req, res, next) => {
  const incident = await Incident.findById(req.params.id);
  if (!incident) return next(new AppError('Incident not found.', 404));

  const isOwner = incident.reporterId.toString() === req.user._id.toString();
  if (req.user.role !== 'admin' && !isOwner) {
    return next(new AppError('You are not authorized to cancel this emergency request.', 403));
  }
  if (['resolved', 'rejected', 'cancelled'].includes(incident.status)) {
    return next(new AppError(`Cannot cancel an incident that is already '${incident.status}'.`, 400));
  }

  const prevStatus = incident.status;
  incident.status = 'cancelled';
  await incident.save();

  await IncidentUpdate.create({
    incidentId: incident._id,
    previousStatus: prevStatus,
    newStatus: 'cancelled',
    updatedBy: req.user._id,
    updatedByRole: req.user.role,
    note: req.body.reason || 'Incident cancelled.',
    isPublicToCitizen: true,
  });

  emitIncidentEvent(incident._id, 'incident:updated', {
    incidentId: incident._id,
    emergencyId: incident.emergencyId,
    status: 'cancelled',
  });

  await logAudit({
    req,
    action: 'INCIDENT_CANCELLED',
    entityType: 'Incident',
    entityId: incident._id,
    description: `Incident ${incident.emergencyId} cancelled by ${req.user.role}`,
  });

  res.json({
    success: true,
    message: 'Emergency request cancelled.',
    data: incident,
  });
});

const runAiAnalysis = asyncHandler(async (req, res, next) => {
  const incident = await Incident.findById(req.params.id);
  if (!incident) return next(new AppError('Incident not found.', 404));

  const analysis = await analyzeIncident(incident);
  incident.aiAnalysis = analysis;
  await incident.save();

  await logAudit({
    req,
    action: 'AI_ANALYSIS_EXECUTED',
    entityType: 'Incident',
    entityId: incident._id,
    description: `Ran advisory AI analysis on ${incident.emergencyId} (source: ${analysis.source})`,
  });

  res.json({
    success: true,
    message: 'Advisory emergency analysis completed.',
    data: analysis,
  });
});

module.exports = {
  createIncident,
  listIncidents,
  getIncidentById,
  verifyIncident,
  overridePriority,
  cancelIncident,
  runAiAnalysis,
};
