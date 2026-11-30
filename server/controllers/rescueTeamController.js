const { RescueTeam, TeamMember, Incident } = require('../models');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');
const { buildGeoPoint } = require('../utils/geoUtils');
const { logAudit } = require('../services/auditService');
const { getSocketIO } = require('../services/notificationService');

const listRescueTeams = asyncHandler(async (req, res) => {
  const { specialization, availabilityStatus, verificationStatus, lat, lng, radiusKm } = req.query;
  const filter = {};
  if (specialization) filter.specialization = specialization;
  if (availabilityStatus) filter.availabilityStatus = availabilityStatus;
  if (verificationStatus) filter.verificationStatus = verificationStatus;

  // Non-admins only see approved teams
  if (req.user.role !== 'admin') {
    filter.verificationStatus = 'approved';
  }

  if (lat !== undefined && lng !== undefined && radiusKm) {
    const pt = buildGeoPoint(lng, lat);
    if (pt) {
      filter.currentLocation = {
        $nearSphere: {
          $geometry: pt,
          $maxDistance: Math.max(500, Number(radiusKm) * 1000),
        },
      };
    }
  }

  const teams = await RescueTeam.find(filter)
    .populate('userId', 'fullName email phone verificationStatus')
    .populate('activeIncidentId', 'emergencyId title category status location')
    .sort({ createdAt: -1 });

  res.json({ success: true, data: teams });
});

const getMyTeam = asyncHandler(async (req, res, next) => {
  const team = await RescueTeam.findOne({ userId: req.user._id }).populate(
    'activeIncidentId',
    'emergencyId title category severity status location address affectedCount injuredCount'
  );
  if (!team) {
    return next(new AppError('Rescue team profile not found for this account.', 404));
  }
  const members = await TeamMember.find({ teamId: team._id }).sort({ createdAt: 1 });
  res.json({ success: true, data: { team, members } });
});

const updateMyTeam = asyncHandler(async (req, res, next) => {
  const team = await RescueTeam.findOne({ userId: req.user._id });
  if (!team) return next(new AppError('Rescue team profile not found.', 404));

  const allowed = [
    'name',
    'leaderName',
    'leaderPhone',
    'specialization',
    'secondarySpecializations',
    'capacity',
    'vehicleDetails',
    'equipment',
    'baseAddress',
  ];

  for (const field of allowed) {
    if (req.body[field] !== undefined) {
      team[field] = req.body[field];
    }
  }

  // Only allow toggling availability when not actively locked on a mission
  if (req.body.availabilityStatus !== undefined) {
    if (team.activeIncidentId && req.body.availabilityStatus === 'available') {
      return next(
        new AppError('Complete or close the active mission before setting status to available.', 400)
      );
    }
    team.availabilityStatus = req.body.availabilityStatus;
  }

  await team.save();

  await logAudit({
    req,
    action: 'RESCUE_TEAM_UPDATED',
    entityType: 'RescueTeam',
    entityId: team._id,
    description: `Rescue team ${team.teamCode} updated profile/equipment/availability`,
  });

  res.json({ success: true, message: 'Rescue team profile updated.', data: team });
});

const updateTeamLocation = asyncHandler(async (req, res, next) => {
  const { lat, lng } = req.body;
  const pt = buildGeoPoint(lng, lat);
  if (!pt) {
    return next(new AppError('Valid coordinates (lat, lng) are required.', 400));
  }

  const team = await RescueTeam.findOne({ userId: req.user._id });
  if (!team) return next(new AppError('Rescue team profile not found.', 404));

  team.currentLocation = pt;
  team.lastLocationUpdate = new Date();
  await team.save();

  // Emit authorized live tracking event via Socket.IO
  const io = getSocketIO();
  if (io) {
    const payload = {
      teamId: team._id.toString(),
      teamCode: team.teamCode,
      teamName: team.name,
      specialization: team.specialization,
      availabilityStatus: team.availabilityStatus,
      coordinates: pt.coordinates, // [lng, lat]
      lat: pt.coordinates[1],
      lng: pt.coordinates[0],
      lastLocationUpdate: team.lastLocationUpdate,
      activeIncidentId: team.activeIncidentId ? team.activeIncidentId.toString() : null,
    };

    // Always update admin tracking room
    io.to('admin:tracking').emit('team:location:broadcast', payload);

    // Only relay to incident room when actively assigned to that incident
    if (team.activeIncidentId) {
      const activeIncident = await Incident.findById(team.activeIncidentId).select('status');
      if (
        activeIncident &&
        !['resolved', 'rejected', 'cancelled'].includes(activeIncident.status)
      ) {
        io.to(`incident:${team.activeIncidentId.toString()}`).emit(
          'team:location:broadcast',
          payload
        );
      }
    }
  }

  res.json({
    success: true,
    message: 'Location updated.',
    data: {
      currentLocation: team.currentLocation,
      lastLocationUpdate: team.lastLocationUpdate,
    },
  });
});

// --- Team Members CRUD ---

const listTeamMembers = asyncHandler(async (req, res, next) => {
  const team =
    req.user.role === 'admin' && req.query.teamId
      ? await RescueTeam.findById(req.query.teamId)
      : await RescueTeam.findOne({ userId: req.user._id });

  if (!team) return next(new AppError('Rescue team not found.', 404));
  const members = await TeamMember.find({ teamId: team._id }).sort({ createdAt: 1 });
  res.json({ success: true, data: members });
});

const addTeamMember = asyncHandler(async (req, res, next) => {
  const team = await RescueTeam.findOne({ userId: req.user._id });
  if (!team) return next(new AppError('Rescue team profile not found.', 404));

  const { fullName, role, phone, certification, bloodGroup, status } = req.body;
  if (!fullName || !fullName.trim()) {
    return next(new AppError('Member full name is required.', 400));
  }

  const member = await TeamMember.create({
    teamId: team._id,
    fullName: fullName.trim(),
    role: role || 'Rescue Specialist',
    phone: phone || '',
    certification: certification || 'Basic Rescue Certified',
    bloodGroup: bloodGroup || '',
    status: status || 'active',
  });

  res.status(201).json({ success: true, message: 'Team member added.', data: member });
});

const updateTeamMember = asyncHandler(async (req, res, next) => {
  const team = await RescueTeam.findOne({ userId: req.user._id });
  if (!team) return next(new AppError('Rescue team profile not found.', 404));

  const member = await TeamMember.findOneAndUpdate(
    { _id: req.params.memberId, teamId: team._id },
    req.body,
    { new: true, runValidators: true }
  );
  if (!member) return next(new AppError('Team member not found.', 404));

  res.json({ success: true, message: 'Team member updated.', data: member });
});

const removeTeamMember = asyncHandler(async (req, res, next) => {
  const team = await RescueTeam.findOne({ userId: req.user._id });
  if (!team) return next(new AppError('Rescue team profile not found.', 404));

  const deleted = await TeamMember.findOneAndDelete({
    _id: req.params.memberId,
    teamId: team._id,
  });
  if (!deleted) return next(new AppError('Team member not found.', 404));

  res.json({ success: true, message: 'Team member removed.' });
});

module.exports = {
  listRescueTeams,
  getMyTeam,
  updateMyTeam,
  updateTeamLocation,
  listTeamMembers,
  addTeamMember,
  updateTeamMember,
  removeTeamMember,
};
