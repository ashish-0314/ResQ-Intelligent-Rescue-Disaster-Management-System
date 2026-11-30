const { Incident, RescueTeam, Assignment, IncidentUpdate } = require('../models');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');
const { recommendRescueTeams } = require('../services/allocationService');
const { runWithOptionalTransaction } = require('../services/transactionHelper');
const { logAudit } = require('../services/auditService');
const { notifyUser, notifyRoles, emitIncidentEvent } = require('../services/notificationService');

const MISSION_TRANSITIONS = {
  assigned: ['accepted', 'rejected'],
  accepted: ['en_route', 'rejected'],
  en_route: ['arrived'],
  arrived: ['rescue_in_progress'],
  rescue_in_progress: ['completed'],
};

const MISSION_TO_INCIDENT_STATUS = {
  accepted: 'team_assigned',
  en_route: 'team_en_route',
  arrived: 'team_arrived',
  rescue_in_progress: 'rescue_in_progress',
  completed: 'resolved',
  rejected: 'awaiting_assignment',
};

const getRecommendations = asyncHandler(async (req, res, next) => {
  const incident = await Incident.findById(req.params.incidentId);
  if (!incident) return next(new AppError('Incident not found.', 404));

  const includeUnavailable = req.query.includeUnavailable === 'true';
  const recommendations = await recommendRescueTeams(incident, { includeUnavailable });

  res.json({
    success: true,
    incidentId: incident._id,
    emergencyId: incident.emergencyId,
    data: recommendations,
  });
});

const assignTeam = asyncHandler(async (req, res, next) => {
  const { incidentId, teamId, allowReassign = false, recommendationSnapshot = {} } = req.body;
  if (!incidentId || !teamId) {
    return next(new AppError('Both incidentId and teamId are required.', 400));
  }

  const incident = await Incident.findById(incidentId);
  if (!incident) return next(new AppError('Incident not found.', 404));
  if (['resolved', 'rejected', 'cancelled'].includes(incident.status)) {
    return next(new AppError(`Cannot assign a team to a '${incident.status}' incident.`, 400));
  }

  const teamCheck = await RescueTeam.findById(teamId);
  if (!teamCheck) return next(new AppError('Rescue team not found.', 404));
  if (teamCheck.verificationStatus !== 'approved') {
    return next(new AppError('Only verified and approved rescue teams can be assigned.', 400));
  }
  if (teamCheck.availabilityStatus !== 'available' && !allowReassign) {
    return next(
      new AppError(
        `Team ${teamCheck.teamCode} is currently '${teamCheck.availabilityStatus}'. Pass allowReassign=true for an authorized reassignment.`,
        409
      )
    );
  }

  const assignment = await runWithOptionalTransaction(async (session) => {
    const opts = session ? { session } : {};

    // Atomic check & lock on team availability when not force-reassigning
    const teamQuery = allowReassign
      ? { _id: teamId, verificationStatus: 'approved' }
      : { _id: teamId, verificationStatus: 'approved', availabilityStatus: 'available' };

    const lockedTeam = await RescueTeam.findOneAndUpdate(
      teamQuery,
      {
        availabilityStatus: 'on_mission',
        activeIncidentId: incident._id,
      },
      { new: true, ...opts }
    );

    if (!lockedTeam) {
      throw new AppError(
        'Selected rescue team is no longer available. Please refresh recommendations.',
        409
      );
    }

    // If incident previously had another active assignment, mark it reassigned and release old team
    if (incident.activeAssignmentId) {
      const prevAssignment = await Assignment.findById(incident.activeAssignmentId, null, opts);
      if (prevAssignment && !['completed', 'rejected', 'cancelled'].includes(prevAssignment.status)) {
        prevAssignment.status = 'reassigned';
        await prevAssignment.save(opts);

        if (prevAssignment.teamId.toString() !== teamId.toString()) {
          await RescueTeam.findByIdAndUpdate(
            prevAssignment.teamId,
            { availabilityStatus: 'available', activeIncidentId: null },
            opts
          );
        }
      }
    }

    const createdArr = await Assignment.create(
      [
        {
          incidentId: incident._id,
          teamId: lockedTeam._id,
          assignedBy: req.user._id,
          status: 'assigned',
          recommendationSnapshot,
        },
      ],
      opts
    );
    const createdAssignment = createdArr[0];

    const prevStatus = incident.status;
    incident.status = 'team_assigned';
    incident.assignedTeamId = lockedTeam._id;
    incident.activeAssignmentId = createdAssignment._id;
    await incident.save(opts);

    await IncidentUpdate.create(
      [
        {
          incidentId: incident._id,
          previousStatus: prevStatus,
          newStatus: 'team_assigned',
          updatedBy: req.user._id,
          updatedByRole: req.user.role,
          note: `Rescue team ${lockedTeam.name} (${lockedTeam.teamCode}) assigned by command center.`,
          isPublicToCitizen: true,
        },
      ],
      opts
    );

    return { createdAssignment, lockedTeam };
  });

  // Notifications
  await Promise.all([
    notifyUser({
      recipientId: assignment.lockedTeam.userId,
      recipientRole: 'rescue_team',
      type: 'team_assigned',
      severity: 'critical',
      title: `New Mission Assigned: ${incident.emergencyId}`,
      message: `${incident.title} (${incident.category.replace(/_/g, ' ')}) at ${incident.address || 'pinned coordinates'}. Please review and accept.`,
      relatedIncidentId: incident._id,
      relatedEntityType: 'Assignment',
      relatedEntityId: assignment.createdAssignment._id,
    }),
    notifyUser({
      recipientId: incident.reporterId,
      recipientRole: 'citizen',
      type: 'team_assigned',
      severity: 'info',
      title: `Rescue Team Assigned: ${incident.emergencyId}`,
      message: `${assignment.lockedTeam.name} has been dispatched to your emergency.`,
      relatedIncidentId: incident._id,
    }),
  ]);

  emitIncidentEvent(incident._id, 'incident:updated', {
    incidentId: incident._id,
    emergencyId: incident.emergencyId,
    status: 'team_assigned',
    assignedTeamId: assignment.lockedTeam._id,
  });

  await logAudit({
    req,
    action: allowReassign ? 'TEAM_REASSIGNED' : 'TEAM_ASSIGNED',
    entityType: 'Assignment',
    entityId: assignment.createdAssignment._id,
    description: `Assigned team ${assignment.lockedTeam.teamCode} to incident ${incident.emergencyId}`,
  });

  res.status(201).json({
    success: true,
    message: `Rescue team ${assignment.lockedTeam.name} assigned successfully.`,
    data: assignment.createdAssignment,
  });
});

const listAssignments = asyncHandler(async (req, res) => {
  const { status } = req.query;
  const filter = {};
  if (status) filter.status = status;

  if (req.user.role === 'rescue_team') {
    const team = await RescueTeam.findOne({ userId: req.user._id });
    if (!team) {
      return res.json({ success: true, data: [] });
    }
    filter.teamId = team._id;
  }

  const assignments = await Assignment.find(filter)
    .populate({
      path: 'incidentId',
      select:
        'emergencyId title description category severity status location address affectedCount injuredCount peopleTrapped vulnerableGroups contactName contactPhone priorityRecommendation priorityOverride images createdAt',
    })
    .populate('teamId', 'teamCode name leaderName specialization availabilityStatus currentLocation')
    .populate('assignedBy', 'fullName email')
    .sort({ createdAt: -1 });

  res.json({ success: true, data: assignments });
});

const updateAssignmentStatus = asyncHandler(async (req, res, next) => {
  const { status, rejectionReason = '', note = '', completionReport = null } = req.body;
  const assignment = await Assignment.findById(req.params.id);
  if (!assignment) return next(new AppError('Assignment not found.', 404));

  const team = await RescueTeam.findById(assignment.teamId);
  if (!team) return next(new AppError('Assigned rescue team not found.', 404));

  // Ensure rescue team only updates its own mission
  if (req.user.role === 'rescue_team' && team.userId.toString() !== req.user._id.toString()) {
    return next(new AppError('You are not authorized to modify another team’s mission.', 403));
  }

  const allowedNext = MISSION_TRANSITIONS[assignment.status] || [];
  if (!allowedNext.includes(status)) {
    return next(
      new AppError(
        `Invalid mission transition from '${assignment.status}' to '${status}'. Allowed: ${allowedNext.join(', ') || 'none'}.`,
        400
      )
    );
  }

  if (status === 'rejected' && !rejectionReason.trim()) {
    return next(new AppError('A reason is required when rejecting an assignment.', 400));
  }

  const incident = await Incident.findById(assignment.incidentId);
  if (!incident) return next(new AppError('Associated incident not found.', 404));

  const now = new Date();
  assignment.status = status;
  if (status === 'accepted') assignment.acceptedAt = now;
  if (status === 'en_route') assignment.enRouteAt = now;
  if (status === 'arrived') assignment.arrivedAt = now;
  if (status === 'rescue_in_progress') assignment.rescueStartedAt = now;
  if (status === 'rejected') assignment.rejectionReason = rejectionReason.trim();
  if (status === 'completed') {
    assignment.completedAt = now;
    if (completionReport) {
      assignment.completionReport = {
        rescuedCount: Number(completionReport.rescuedCount) || incident.affectedCount || 0,
        injuredAssisted: Number(completionReport.injuredAssisted) || incident.injuredCount || 0,
        summary: completionReport.summary || note || 'Rescue operation completed successfully.',
        followUpRequired: Boolean(completionReport.followUpRequired),
        submittedAt: now,
      };
    }
  }
  if (note && note.trim()) {
    assignment.missionNotes.push({
      note: note.trim(),
      authorId: req.user._id,
      authorName: req.user.fullName,
      createdAt: now,
    });
  }
  await assignment.save();

  const prevIncidentStatus = incident.status;
  const nextIncidentStatus = MISSION_TO_INCIDENT_STATUS[status] || incident.status;
  incident.status = nextIncidentStatus;

  if (status === 'rejected') {
    incident.assignedTeamId = null;
    incident.activeAssignmentId = null;
    team.availabilityStatus = 'available';
    team.activeIncidentId = null;
    await team.save();
  } else if (status === 'completed') {
    incident.resolvedAt = now;
    team.availabilityStatus = 'available';
    team.activeIncidentId = null;
    team.completedMissionsCount += 1;

    // Update running average response time (assignment created -> arrived or completed)
    const responseRef = assignment.arrivedAt || now;
    const responseMins = Math.max(
      1,
      Math.round((responseRef.getTime() - assignment.createdAt.getTime()) / 60000)
    );
    const count = team.completedMissionsCount;
    team.averageResponseMinutes = Math.round(
      ((team.averageResponseMinutes * (count - 1)) + responseMins) / count
    );
    await team.save();
  }
  await incident.save();

  await IncidentUpdate.create({
    incidentId: incident._id,
    previousStatus: prevIncidentStatus,
    newStatus: nextIncidentStatus,
    updatedBy: req.user._id,
    updatedByRole: req.user.role,
    note:
      status === 'rejected'
        ? `Team ${team.name} declined mission: ${rejectionReason.trim()}`
        : note || `Mission updated to '${status.replace(/_/g, ' ')}' by ${team.name}.`,
    locationSnapshot: team.currentLocation,
    isPublicToCitizen: true,
  });

  // Map notifications
  const notifMeta = {
    accepted: {
      type: 'mission_accepted',
      title: `Mission Accepted: ${incident.emergencyId}`,
      msg: `${team.name} has accepted the rescue assignment and is preparing dispatch.`,
      severity: 'info',
    },
    en_route: {
      type: 'team_approaching',
      title: `Rescue Team En Route: ${incident.emergencyId}`,
      msg: `${team.name} is now en route to the emergency site.`,
      severity: 'info',
    },
    arrived: {
      type: 'team_arrived',
      title: `Rescue Team Arrived: ${incident.emergencyId}`,
      msg: `${team.name} has arrived at the incident location.`,
      severity: 'success',
    },
    rescue_in_progress: {
      type: 'team_arrived',
      title: `Rescue In Progress: ${incident.emergencyId}`,
      msg: `${team.name} has commenced active rescue operations.`,
      severity: 'info',
    },
    completed: {
      type: 'rescue_completed',
      title: `Rescue Completed: ${incident.emergencyId}`,
      msg: `${team.name} has completed the rescue mission and resolved the incident.`,
      severity: 'success',
    },
    rejected: {
      type: 'team_assigned',
      title: `Assignment Declined: ${incident.emergencyId}`,
      msg: `${team.name} declined mission (${rejectionReason.trim()}). Reassignment required.`,
      severity: 'warning',
    },
  }[status];

  if (notifMeta) {
    await notifyRoles({
      roles: ['admin'],
      type: notifMeta.type,
      severity: notifMeta.severity,
      title: notifMeta.title,
      message: notifMeta.msg,
      relatedIncidentId: incident._id,
    });
    if (status !== 'rejected') {
      await notifyUser({
        recipientId: incident.reporterId,
        recipientRole: 'citizen',
        type: notifMeta.type,
        severity: notifMeta.severity,
        title: notifMeta.title,
        message: notifMeta.msg,
        relatedIncidentId: incident._id,
      });
    }
  }

  emitIncidentEvent(incident._id, 'mission:status:updated', {
    assignmentId: assignment._id,
    incidentId: incident._id,
    emergencyId: incident.emergencyId,
    missionStatus: status,
    incidentStatus: incident.status,
    teamId: team._id,
    trackingStopped: status === 'completed' || status === 'rejected',
  });

  await logAudit({
    req,
    action: `MISSION_${status.toUpperCase()}`,
    entityType: 'Assignment',
    entityId: assignment._id,
    description: `Team ${team.teamCode} transitioned mission for ${incident.emergencyId} to '${status}'`,
    metadata: { rejectionReason, completionReport },
  });

  res.json({
    success: true,
    message: `Mission status updated to '${status.replace(/_/g, ' ')}'.`,
    data: assignment,
  });
});

const addMissionNote = asyncHandler(async (req, res, next) => {
  const { note } = req.body;
  if (!note || !note.trim()) {
    return next(new AppError('Mission note text is required.', 400));
  }

  const assignment = await Assignment.findById(req.params.id);
  if (!assignment) return next(new AppError('Assignment not found.', 404));

  if (req.user.role === 'rescue_team') {
    const team = await RescueTeam.findOne({ userId: req.user._id });
    if (!team || team._id.toString() !== assignment.teamId.toString()) {
      return next(new AppError('Not authorized to add notes to this assignment.', 403));
    }
  }

  assignment.missionNotes.push({
    note: note.trim(),
    authorId: req.user._id,
    authorName: req.user.fullName,
    createdAt: new Date(),
  });
  await assignment.save();

  res.status(201).json({
    success: true,
    message: 'Mission note recorded.',
    data: assignment.missionNotes,
  });
});

module.exports = {
  getRecommendations,
  assignTeam,
  listAssignments,
  updateAssignmentStatus,
  addMissionNote,
};
