const { AuditLog } = require('../models');

async function logAudit({
  req = null,
  actor = null,
  action,
  entityType,
  entityId = null,
  description,
  metadata = {},
}) {
  try {
    const user = actor || req?.user || null;
    await AuditLog.create({
      actorId: user?._id || null,
      actorRole: user?.role || 'system',
      actorEmail: user?.email || '',
      action,
      entityType,
      entityId,
      description,
      metadata,
      ipAddress: req?.ip || req?.connection?.remoteAddress || '',
      userAgent: req?.headers?.['user-agent'] || '',
    });
  } catch (err) {
    if (process.env.NODE_ENV !== 'test') {
      console.error('[AuditLog] Failed to persist audit entry:', err.message);
    }
  }
}

module.exports = { logAudit };
