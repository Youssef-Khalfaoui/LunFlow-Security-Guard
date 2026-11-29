'use strict';
/**
 * Centralized error handler.
 * - Translates MongoDB native authorization errors (code 13) into clean HTTP 403
 *   without leaking database credentials, collection internals or stack traces.
 * - Translates MongoDB $jsonSchema validation failures (code 121) and Zod errors
 *   into HTTP 400.
 * - Translates duplicate key errors (code 11000) into HTTP 409.
 */
const { ZodError } = require('zod');
const { logSecurityEvent } = require('../services/auditService');

async function errorHandler(err, req, res, _next) {
  if (err instanceof ZodError) {
    return res.status(400).json({
      error: 'VALIDATION_ERROR',
      message: 'Input validation failed.',
      details: err.errors.map((e) => ({ field: e.path.join('.'), message: e.message })),
    });
  }

  // MongoDB Native RBAC denial (defense in depth!)
  if (err && (err.code === 13 || err.codeName === 'Unauthorized')) {
    await logSecurityEvent({
      req,
      user: req.user || null,
      action: 'MONGODB_RBAC_DENIED',
      resource: req.baseUrl?.replace(/^\/api\//, '') || 'database',
      resourceId: req.params?.id || null,
      status: 'DENIED',
      reason: 'MONGODB_UNAUTHORIZED_CODE_13',
    });
    return res.status(403).json({
      error: 'DATABASE_RBAC_DENIED',
      message: 'The database rejected this operation under the least-privilege policy.',
      currentRole: req.user?.role || null,
    });
  }

  // MongoDB $jsonSchema validation failure
  if (err && err.code === 121) {
    return res.status(400).json({
      error: 'SCHEMA_VALIDATION_FAILED',
      message: 'Document failed database schema validation rules.',
    });
  }

  // Duplicate key
  if (err && err.code === 11000) {
    return res.status(409).json({
      error: 'DUPLICATE_RECORD',
      message: 'A record with this unique identifier or value already exists.',
    });
  }

  if (err && err.statusCode) {
    return res.status(err.statusCode).json({
      error: err.code || 'REQUEST_ERROR',
      message: err.message,
    });
  }

  // Never log secrets or leak internal stack traces to the client
  console.error('[API_ERROR]', err?.name || 'Error', err?.message || 'Unexpected error');
  return res.status(500).json({
    error: 'INTERNAL_SERVER_ERROR',
    message: 'An unexpected server error occurred.',
  });
}

module.exports = { errorHandler };
