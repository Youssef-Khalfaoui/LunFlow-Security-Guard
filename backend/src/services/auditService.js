'use strict';
/**
 * Append-only security event logger.
 *
 * Uses the dedicated MongoDB identity `lf_audit_writer` which ONLY holds the
 * `insert` privilege on `security_events` (no find, no update, no remove).
 * Never logs passwords, JWT tokens, cookies or database credentials.
 */
const { getAuditWriterDb } = require('../config/mongoPools');

function getClientIp(req) {
  if (!req) return '127.0.0.1';
  const raw = req.ip || req.socket?.remoteAddress || '127.0.0.1';
  return String(raw).replace(/^::ffff:/, '').slice(0, 64);
}

async function logSecurityEvent({
  req = null,
  user = null,
  action,
  resource,
  resourceId = null,
  status,
  reason,
  requiredPermission = null,
  mongoIdentity = null,
}) {
  try {
    const db = await getAuditWriterDb();
    const doc = {
      userId: user?.id || user?._id || null,
      username: user?.email || user?.username || null,
      role: user?.role || null,
      department: user?.department || null,
      action: String(action || 'UNKNOWN_ACTION').toUpperCase().replace(/[^A-Z_]/g, '_').slice(0, 64),
      resource: String(resource || 'unknown').slice(0, 64),
      resourceId: resourceId ? String(resourceId).slice(0, 64) : null,
      status: ['SUCCESS', 'DENIED', 'FAILURE'].includes(status) ? status : 'FAILURE',
      reason: String(reason || 'UNSPECIFIED').slice(0, 120),
      requiredPermission: requiredPermission ? String(requiredPermission) : null,
      method: req?.method || null,
      path: req?.originalUrl ? String(req.originalUrl).split('?')[0].slice(0, 300) : null,
      ipAddress: getClientIp(req),
      userAgent: req?.headers?.['user-agent'] ? String(req.headers['user-agent']).slice(0, 300) : null,
      mongoIdentity: mongoIdentity || user?.mongoIdentity || null,
      timestamp: new Date(),
    };
    await db.collection('security_events').insertOne(doc);
  } catch (err) {
    // Do not crash business responses if logging fails, but report without secrets
    console.error('[AUDIT_ERROR]', err.message);
  }
}

module.exports = { logSecurityEvent, getClientIp };
