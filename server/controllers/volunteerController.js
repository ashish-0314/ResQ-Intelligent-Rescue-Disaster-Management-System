const { Volunteer } = require('../models');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');
const { generateCode } = require('../utils/idGenerator');
const { buildGeoPoint } = require('../utils/geoUtils');
const { logAudit } = require('../services/auditService');
const { notifyUser, notifyRoles } = require('../services/notificationService');

const listVolunteers = asyncHandler(async (req, res) => {
  const { verificationStatus, availabilityStatus, eligibleOnly, skill } = req.query;
  const filter = {};
  if (verificationStatus) filter.verificationStatus = verificationStatus;
  if (availabilityStatus) filter.availabilityStatus = availabilityStatus;
  if (eligibleOnly === 'true') {
    filter.verificationStatus = 'approved';
    filter.trainingCertified = true;
    filter.availabilityStatus = 'available';
  }
  if (skill) {
    filter.skills = { $regex: skill, $options: 'i' };
  }

  const volunteers = await Volunteer.find(filter)
    .populate('userId', 'fullName email phone verificationStatus')
    .populate('tasks.incidentId', 'emergencyId title')
    .populate('tasks.shelterId', 'campCode name')
    .sort({ trainingCertified: -1, experienceYears: -1 });

  res.json({ success: true, data: volunteers });
});

const getMyVolunteerProfile = asyncHandler(async (req, res, next) => {
  const volunteer = await Volunteer.findOne({ userId: req.user._id })
    .populate('tasks.incidentId', 'emergencyId title category address status')
    .populate('tasks.shelterId', 'campCode name address');
  if (!volunteer) return next(new AppError('Volunteer profile not found.', 404));
  res.json({ success: true, data: volunteer });
});

const updateMyVolunteerProfile = asyncHandler(async (req, res, next) => {
  const volunteer = await Volunteer.findOne({ userId: req.user._id });
  if (!volunteer) return next(new AppError('Volunteer profile not found.', 404));

  const fields = [
    'skills',
    'experienceYears',
    'availabilityStatus',
    'preferredServiceArea',
    'emergencyContactName',
    'emergencyContactPhone',
    'trainingCertified',
  ];
  for (const field of fields) {
    if (req.body[field] !== undefined) {
      volunteer[field] = req.body[field];
    }
  }
  if (req.body.lat !== undefined && req.body.lng !== undefined) {
    const pt = buildGeoPoint(req.body.lng, req.body.lat);
    if (pt) volunteer.location = pt;
  }

  await volunteer.save();
  res.json({ success: true, message: 'Volunteer profile updated.', data: volunteer });
});

const assignVolunteerTask = asyncHandler(async (req, res, next) => {
  const { title, description = '', incidentId = null, shelterId = null } = req.body;
  if (!title || !title.trim()) {
    return next(new AppError('Task title is required.', 400));
  }

  const volunteer = await Volunteer.findById(req.params.id).populate('userId', 'fullName email');
  if (!volunteer) return next(new AppError('Volunteer not found.', 404));

  if (volunteer.verificationStatus !== 'approved') {
    return next(
      new AppError('Only verified and approved volunteers may be assigned operational tasks.', 400)
    );
  }
  if (!volunteer.trainingCertified) {
    return next(
      new AppError(
        'This volunteer is not training-certified for operational field tasks.',
        400
      )
    );
  }

  const task = {
    taskCode: generateCode('TASK'),
    title: title.trim(),
    description: description.trim(),
    incidentId: incidentId || null,
    shelterId: shelterId || null,
    assignedBy: req.user._id,
    status: 'assigned',
    assignedAt: new Date(),
  };

  volunteer.tasks.unshift(task);
  volunteer.availabilityStatus = 'on_task';
  await volunteer.save();

  await notifyUser({
    recipientId: volunteer.userId._id,
    recipientRole: 'volunteer',
    type: 'volunteer_task',
    severity: 'info',
    title: `New Volunteer Task: ${task.taskCode}`,
    message: `${task.title} — Please review and accept in your volunteer dashboard.`,
    relatedIncidentId: incidentId || null,
    relatedEntityType: 'Volunteer',
    relatedEntityId: volunteer._id,
  });

  await logAudit({
    req,
    action: 'VOLUNTEER_TASK_ASSIGNED',
    entityType: 'Volunteer',
    entityId: volunteer._id,
    description: `Assigned task ${task.taskCode} ('${task.title}') to volunteer ${volunteer.volunteerCode}`,
  });

  res.status(201).json({ success: true, message: 'Task assigned to volunteer.', data: volunteer });
});

const updateVolunteerTaskStatus = asyncHandler(async (req, res, next) => {
  const { status, completionNotes = '' } = req.body;
  if (!['accepted', 'completed', 'declined'].includes(status)) {
    return next(new AppError("Task status must be 'accepted', 'completed', or 'declined'.", 400));
  }

  const volunteer = await Volunteer.findOne({ userId: req.user._id });
  if (!volunteer) return next(new AppError('Volunteer profile not found.', 404));

  const task = volunteer.tasks.id(req.params.taskId);
  if (!task) return next(new AppError('Assigned task not found.', 404));

  task.status = status;
  if (status === 'accepted') {
    task.acceptedAt = new Date();
    volunteer.availabilityStatus = 'on_task';
  } else if (status === 'completed') {
    task.completedAt = new Date();
    task.completionNotes = completionNotes.trim();
    volunteer.completedTasksCount += 1;
    const hasOtherActive = volunteer.tasks.some(
      (t) => t._id.toString() !== task._id.toString() && ['assigned', 'accepted'].includes(t.status)
    );
    if (!hasOtherActive) volunteer.availabilityStatus = 'available';
  } else if (status === 'declined') {
    task.completionNotes = completionNotes.trim();
    volunteer.availabilityStatus = 'available';
  }

  await volunteer.save();

  await notifyRoles({
    roles: ['admin'],
    type: 'volunteer_task',
    severity: status === 'completed' ? 'success' : 'info',
    title: `Volunteer Task ${status}: ${task.taskCode}`,
    message: `${req.user.fullName} marked task '${task.title}' as ${status}.`,
    relatedEntityType: 'Volunteer',
    relatedEntityId: volunteer._id,
  });

  await logAudit({
    req,
    action: `VOLUNTEER_TASK_${status.toUpperCase()}`,
    entityType: 'Volunteer',
    entityId: volunteer._id,
    description: `Volunteer ${volunteer.volunteerCode} marked task ${task.taskCode} as ${status}`,
  });

  res.json({ success: true, message: `Task marked as '${status}'.`, data: volunteer });
});

module.exports = {
  listVolunteers,
  getMyVolunteerProfile,
  updateMyVolunteerProfile,
  assignVolunteerTask,
  updateVolunteerTaskStatus,
};
