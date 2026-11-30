const { User, RescueTeam, Volunteer, Hospital, Shelter } = require('../models');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');
const { logAudit } = require('../services/auditService');
const { notifyUser } = require('../services/notificationService');

const listUsers = asyncHandler(async (req, res) => {
  const { role, verificationStatus, search, page = 1, limit = 25 } = req.query;
  const filter = {};
  if (role) filter.role = role;
  if (verificationStatus) filter.verificationStatus = verificationStatus;
  if (search) {
    filter.$or = [
      { fullName: { $regex: search, $options: 'i' } },
      { email: { $regex: search, $options: 'i' } },
      { phone: { $regex: search, $options: 'i' } },
    ];
  }

  const pageNum = Math.max(1, parseInt(page, 10) || 1);
  const limitNum = Math.min(100, Math.max(1, parseInt(limit, 10) || 25));

  const [users, total] = await Promise.all([
    User.find(filter)
      .sort({ createdAt: -1 })
      .skip((pageNum - 1) * limitNum)
      .limit(limitNum),
    User.countDocuments(filter),
  ]);

  res.json({
    success: true,
    data: users.map((u) => u.toSafeObject()),
    pagination: {
      page: pageNum,
      limit: limitNum,
      total,
      pages: Math.ceil(total / limitNum),
    },
  });
});

const updateUserVerification = asyncHandler(async (req, res, next) => {
  const { status, reason = '' } = req.body;
  if (!['approved', 'rejected', 'pending'].includes(status)) {
    return next(new AppError('Invalid verification status.', 400));
  }
  if (status === 'rejected' && !reason.trim()) {
    return next(new AppError('A rejection reason is required when rejecting an account.', 400));
  }

  const user = await User.findById(req.params.id);
  if (!user) {
    return next(new AppError('User not found.', 404));
  }

  user.verificationStatus = status;
  user.rejectionReason = status === 'rejected' ? reason.trim() : '';
  await user.save();

  // Synchronize role-specific operational collection
  if (user.role === 'rescue_team') {
    await RescueTeam.updateOne({ userId: user._id }, { verificationStatus: status });
  } else if (user.role === 'volunteer') {
    await Volunteer.updateOne({ userId: user._id }, { verificationStatus: status });
  } else if (user.role === 'hospital_admin') {
    await Hospital.updateMany({ userId: user._id }, { verificationStatus: status });
  } else if (user.role === 'relief_camp_admin') {
    await Shelter.updateMany({ userId: user._id }, { verificationStatus: status });
  }

  await notifyUser({
    recipientId: user._id,
    recipientRole: user.role,
    type: 'account_status',
    severity: status === 'approved' ? 'success' : status === 'rejected' ? 'warning' : 'info',
    title: `Account verification ${status}`,
    message:
      status === 'approved'
        ? `Your ${user.role.replace(/_/g, ' ')} account has been approved by an administrator.`
        : `Your account verification status is now '${status}'. ${reason ? `Reason: ${reason}` : ''}`,
    relatedEntityType: 'User',
    relatedEntityId: user._id,
  });

  await logAudit({
    req,
    action: 'USER_VERIFICATION_UPDATED',
    entityType: 'User',
    entityId: user._id,
    description: `Administrator set verification status of ${user.email} (${user.role}) to '${status}'`,
    metadata: { status, reason },
  });

  res.json({
    success: true,
    message: `User verification status updated to '${status}'.`,
    user: user.toSafeObject(),
  });
});

const toggleUserActive = asyncHandler(async (req, res, next) => {
  const user = await User.findById(req.params.id);
  if (!user) return next(new AppError('User not found.', 404));
  if (user._id.toString() === req.user._id.toString()) {
    return next(new AppError('Administrators cannot deactivate their own account.', 400));
  }

  user.isActive = typeof req.body.isActive === 'boolean' ? req.body.isActive : !user.isActive;
  await user.save();

  await logAudit({
    req,
    action: user.isActive ? 'USER_ACTIVATED' : 'USER_DEACTIVATED',
    entityType: 'User',
    entityId: user._id,
    description: `Administrator ${user.isActive ? 'activated' : 'deactivated'} user ${user.email}`,
  });

  res.json({
    success: true,
    message: `User account ${user.isActive ? 'activated' : 'deactivated'}.`,
    user: user.toSafeObject(),
  });
});

module.exports = { listUsers, updateUserVerification, toggleUserActive };
