const { Notification, User } = require('../models');

let ioInstance = null;

function setSocketIO(io) {
  ioInstance = io;
}

function getSocketIO() {
  return ioInstance;
}

/**
 * Persists a notification for a specific user and pushes it over Socket.IO
 * strictly to that user's authenticated private room.
 */
async function notifyUser({
  recipientId,
  recipientRole = '',
  type,
  severity = 'info',
  title,
  message,
  relatedIncidentId = null,
  relatedEntityType = '',
  relatedEntityId = null,
}) {
  if (!recipientId) return null;

  const notification = await Notification.create({
    recipientId,
    recipientRole,
    type,
    severity,
    title,
    message,
    relatedIncidentId,
    relatedEntityType,
    relatedEntityId,
  });

  if (ioInstance) {
    ioInstance.to(`user:${recipientId.toString()}`).emit('notification:new', notification);
  }
  return notification;
}

/**
 * Persists and emits a notification to all active approved users of one or more roles.
 */
async function notifyRoles({
  roles = [],
  type,
  severity = 'info',
  title,
  message,
  relatedIncidentId = null,
  relatedEntityType = '',
  relatedEntityId = null,
}) {
  const users = await User.find({
    role: { $in: roles },
    isActive: true,
    verificationStatus: 'approved',
  }).select('_id role');

  if (users.length === 0) return [];

  const docs = users.map((u) => ({
    recipientId: u._id,
    recipientRole: u.role,
    type,
    severity,
    title,
    message,
    relatedIncidentId,
    relatedEntityType,
    relatedEntityId,
  }));

  const created = await Notification.insertMany(docs);

  if (ioInstance) {
    for (const notif of created) {
      ioInstance.to(`user:${notif.recipientId.toString()}`).emit('notification:new', notif);
    }
  }

  return created;
}

function emitIncidentEvent(incidentId, eventName, payload, { includeAdmins = true } = {}) {
  if (!ioInstance) return;
  if (incidentId) {
    ioInstance.to(`incident:${incidentId.toString()}`).emit(eventName, payload);
  }
  if (includeAdmins) {
    ioInstance.to('role:admin').emit(eventName, payload);
  }
}

module.exports = {
  setSocketIO,
  getSocketIO,
  notifyUser,
  notifyRoles,
  emitIncidentEvent,
};
