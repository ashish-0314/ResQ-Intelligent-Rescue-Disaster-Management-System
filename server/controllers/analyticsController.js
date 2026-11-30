const {
  Incident,
  RescueTeam,
  Volunteer,
  Hospital,
  Shelter,
  Resource,
  Assignment,
  AuditLog,
  User,
} = require('../models');
const asyncHandler = require('../utils/asyncHandler');
const { analyzeHistoricalTrends } = require('../services/aiService');

async function buildAnalyticsSummary() {
  const activeStatuses = [
    'submitted',
    'under_verification',
    'verified',
    'awaiting_assignment',
    'team_assigned',
    'team_en_route',
    'team_arrived',
    'rescue_in_progress',
  ];

  const [
    totalIncidents,
    activeIncidents,
    criticalIncidents,
    resolvedIncidents,
    availableTeams,
    busyTeams,
    registeredVolunteers,
    availableHospitals,
    availableShelters,
    totalResources,
    lowStockResources,
    pendingApprovals,
    byCategory,
    byStatus,
    monthlyIncidents,
    teamPerformance,
    responseTimeStats,
  ] = await Promise.all([
    Incident.countDocuments(),
    Incident.countDocuments({ status: { $in: activeStatuses } }),
    Incident.countDocuments({
      status: { $in: activeStatuses },
      $or: [
        { 'priorityOverride.level': 'critical' },
        {
          'priorityOverride.level': { $exists: false },
          'priorityRecommendation.level': 'critical',
        },
        { severity: 'critical' },
      ],
    }),
    Incident.countDocuments({ status: 'resolved' }),
    RescueTeam.countDocuments({ verificationStatus: 'approved', availabilityStatus: 'available' }),
    RescueTeam.countDocuments({
      verificationStatus: 'approved',
      availabilityStatus: { $in: ['busy', 'on_mission'] },
    }),
    Volunteer.countDocuments({ verificationStatus: 'approved' }),
    Hospital.countDocuments({ verificationStatus: 'approved', acceptingPatients: true }),
    Shelter.countDocuments({ verificationStatus: 'approved', status: 'open' }),
    Resource.countDocuments(),
    Resource.countDocuments({ status: { $in: ['low_stock', 'out_of_stock'] } }),
    User.countDocuments({ verificationStatus: 'pending' }),
    Incident.aggregate([
      { $group: { _id: '$category', count: { $sum: 1 } } },
      { $sort: { count: -1 } },
    ]),
    Incident.aggregate([
      { $group: { _id: '$status', count: { $sum: 1 } } },
      { $sort: { count: -1 } },
    ]),
    Incident.aggregate([
      {
        $group: {
          _id: {
            year: { $year: '$createdAt' },
            month: { $month: '$createdAt' },
          },
          total: { $sum: 1 },
          resolved: {
            $sum: { $cond: [{ $eq: ['$status', 'resolved'] }, 1, 0] },
          },
          critical: {
            $sum: { $cond: [{ $eq: ['$severity', 'critical'] }, 1, 0] },
          },
        },
      },
      { $sort: { '_id.year': 1, '_id.month': 1 } },
      { $limit: 12 },
    ]),
    RescueTeam.find({ verificationStatus: 'approved' })
      .select('teamCode name specialization availabilityStatus completedMissionsCount averageResponseMinutes')
      .sort({ completedMissionsCount: -1 })
      .limit(10)
      .lean(),
    Assignment.aggregate([
      { $match: { arrivedAt: { $ne: null } } },
      {
        $project: {
          responseMinutes: {
            $divide: [{ $subtract: ['$arrivedAt', '$createdAt'] }, 60000],
          },
        },
      },
      {
        $group: {
          _id: null,
          avgResponseMinutes: { $avg: '$responseMinutes' },
          minResponseMinutes: { $min: '$responseMinutes' },
          maxResponseMinutes: { $max: '$responseMinutes' },
          sampleSize: { $sum: 1 },
        },
      },
    ]),
  ]);

  const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const formattedMonthly = monthlyIncidents.map((m) => ({
    label: `${monthNames[(m._id.month || 1) - 1]} ${m._id.year}`,
    total: m.total,
    resolved: m.resolved,
    critical: m.critical,
  }));

  return {
    overview: {
      totalIncidents,
      activeIncidents,
      criticalIncidents,
      resolvedIncidents,
      availableTeams,
      busyTeams,
      registeredVolunteers,
      availableHospitals,
      availableShelters,
      totalResources,
      lowStockResources,
      pendingApprovals,
      avgResponseMinutes: responseTimeStats[0]
        ? Math.round(responseTimeStats[0].avgResponseMinutes)
        : 0,
    },
    byCategory,
    byStatus,
    monthlyIncidents: formattedMonthly,
    teamPerformance,
    responseTimeMetrics: responseTimeStats[0] || {
      avgResponseMinutes: 0,
      minResponseMinutes: 0,
      maxResponseMinutes: 0,
      sampleSize: 0,
    },
  };
}

const getDashboardAnalytics = asyncHandler(async (_req, res) => {
  const summary = await buildAnalyticsSummary();
  res.json({ success: true, data: summary });
});

const getAiTrendAnalysis = asyncHandler(async (_req, res) => {
  const summary = await buildAnalyticsSummary();
  const insights = await analyzeHistoricalTrends(summary);
  res.json({ success: true, data: insights });
});

const listAuditLogs = asyncHandler(async (req, res) => {
  const { action, entityType, actorRole, page = 1, limit = 30 } = req.query;
  const filter = {};
  if (action) filter.action = { $regex: action, $options: 'i' };
  if (entityType) filter.entityType = entityType;
  if (actorRole) filter.actorRole = actorRole;

  const pageNum = Math.max(1, parseInt(page, 10) || 1);
  const limitNum = Math.min(100, Math.max(1, parseInt(limit, 10) || 30));

  const [logs, total] = await Promise.all([
    AuditLog.find(filter)
      .sort({ createdAt: -1 })
      .skip((pageNum - 1) * limitNum)
      .limit(limitNum),
    AuditLog.countDocuments(filter),
  ]);

  res.json({
    success: true,
    data: logs,
    pagination: {
      page: pageNum,
      limit: limitNum,
      total,
      pages: Math.ceil(total / limitNum),
    },
  });
});

module.exports = {
  getDashboardAnalytics,
  getAiTrendAnalysis,
  listAuditLogs,
};
