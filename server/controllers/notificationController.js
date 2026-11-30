const { Notification } = require('../models');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');
const { notifyRoles } = require('../services/notificationService');
const { logAudit } = require('../services/auditService');

const listNotifications = asyncHandler(async (req, res) => {
  const { unreadOnly, limit = 40 } = req.query;
  const filter = { recipientId: req.user._id };
  if (unreadOnly === 'true') filter.isRead = false;

  const limitNum = Math.min(100, Math.max(1, parseInt(limit, 10) || 40));

  const [notifications, unreadCount] = await Promise.all([
    Notification.find(filter).sort({ createdAt: -1 }).limit(limitNum),
    Notification.countDocuments({ recipientId: req.user._id, isRead: false }),
  ]);

  res.json({
    success: true,
    unreadCount,
    data: notifications,
  });
});

const markAsRead = asyncHandler(async (req, res, next) => {
  const notif = await Notification.findOneAndUpdate(
    { _id: req.params.id, recipientId: req.user._id },
    { isRead: true, readAt: new Date() },
    { new: true }
  );
  if (!notif) return next(new AppError('Notification not found.', 404));
  res.json({ success: true, data: notif });
});

const markAllAsRead = asyncHandler(async (req, res) => {
  await Notification.updateMany(
    { recipientId: req.user._id, isRead: false },
    { isRead: true, readAt: new Date() }
  );
  res.json({ success: true, message: 'All notifications marked as read.' });
});

const broadcastAreaWarning = asyncHandler(async (req, res, next) => {
  const { title, message, severity = 'critical', roles = ['citizen', 'rescue_team', 'volunteer'] } = req.body;
  if (!title || !message) {
    return next(new AppError('Warning title and message are required.', 400));
  }

  const created = await notifyRoles({
    roles,
    type: 'area_warning',
    severity,
    title: title.trim(),
    message: message.trim(),
  });

  await logAudit({
    req,
    action: 'AREA_WARNING_BROADCAST',
    entityType: 'Notification',
    description: `Broadcasted emergency warning '${title}' to ${created.length} users`,
    metadata: { roles, severity },
  });

  res.status(201).json({
    success: true,
    message: `Emergency area warning delivered to ${created.length} users.`,
    deliveredCount: created.length,
  });
});

module.exports = {
  listNotifications,
  markAsRead,
  markAllAsRead,
  broadcastAreaWarning,
};
