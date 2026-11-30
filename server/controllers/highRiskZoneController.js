const { HighRiskZone } = require('../models');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');
const { buildGeoPoint } = require('../utils/geoUtils');
const { logAudit } = require('../services/auditService');
const { notifyRoles } = require('../services/notificationService');

const listZones = asyncHandler(async (req, res) => {
  const filter = {};
  if (req.query.activeOnly !== 'false') {
    filter.active = true;
  }
  const zones = await HighRiskZone.find(filter).sort({ riskLevel: 1, createdAt: -1 });
  res.json({ success: true, data: zones });
});

const createZone = asyncHandler(async (req, res, next) => {
  const { name, disasterType = 'flood', riskLevel = 'high', description = '', lat, lng, radiusMeters = 1200, advisoryMessage = '' } = req.body;
  const pt = buildGeoPoint(lng, lat);
  if (!name || !pt) {
    return next(new AppError('Zone name and valid center coordinates (lat, lng) are required.', 400));
  }

  const zone = await HighRiskZone.create({
    name: name.trim(),
    disasterType,
    riskLevel,
    description: description.trim(),
    center: pt,
    radiusMeters: Math.max(50, Number(radiusMeters) || 1200),
    advisoryMessage: advisoryMessage.trim() || 'Avoid this hazard zone and follow official evacuation routes.',
    createdBy: req.user._id,
  });

  await notifyRoles({
    roles: ['citizen', 'rescue_team', 'volunteer'],
    type: 'area_warning',
    severity: riskLevel === 'critical' ? 'critical' : 'warning',
    title: `High-Risk Zone Alert: ${zone.name}`,
    message: `${zone.disasterType.toUpperCase()} risk (${zone.riskLevel.toUpperCase()}): ${zone.advisoryMessage}`,
    relatedEntityType: 'HighRiskZone',
    relatedEntityId: zone._id,
  });

  await logAudit({
    req,
    action: 'HIGH_RISK_ZONE_CREATED',
    entityType: 'HighRiskZone',
    entityId: zone._id,
    description: `Created high-risk zone '${zone.name}' (${zone.disasterType}, ${zone.riskLevel})`,
  });

  res.status(201).json({ success: true, message: 'High-risk zone created and advisory broadcast.', data: zone });
});

const updateZone = asyncHandler(async (req, res, next) => {
  const zone = await HighRiskZone.findById(req.params.id);
  if (!zone) return next(new AppError('High-risk zone not found.', 404));

  const fields = ['name', 'disasterType', 'riskLevel', 'description', 'radiusMeters', 'advisoryMessage', 'active'];
  for (const field of fields) {
    if (req.body[field] !== undefined) zone[field] = req.body[field];
  }
  if (req.body.lat !== undefined && req.body.lng !== undefined) {
    const pt = buildGeoPoint(req.body.lng, req.body.lat);
    if (pt) zone.center = pt;
  }
  await zone.save();

  res.json({ success: true, message: 'High-risk zone updated.', data: zone });
});

const deleteZone = asyncHandler(async (req, res, next) => {
  const deleted = await HighRiskZone.findByIdAndDelete(req.params.id);
  if (!deleted) return next(new AppError('High-risk zone not found.', 404));
  res.json({ success: true, message: 'High-risk zone deleted.' });
});

module.exports = { listZones, createZone, updateZone, deleteZone };
