'use strict';
/**
 * MongoDB NoSQL injection protection & safe input helpers.
 * Strips keys starting with '$' or containing '.' from user-supplied payloads,
 * query strings and route params.
 */
function hasDangerousKeys(obj) {
  if (!obj || typeof obj !== 'object') return false;
  if (Array.isArray(obj)) return obj.some(hasDangerousKeys);
  for (const key of Object.keys(obj)) {
    if (key.startsWith('$') || key.includes('.') || key === '__proto__' || key === 'constructor' || key === 'prototype') {
      return true;
    }
    if (hasDangerousKeys(obj[key])) return true;
  }
  return false;
}

function sanitizeMiddleware(req, res, next) {
  if (hasDangerousKeys(req.body) || hasDangerousKeys(req.query) || hasDangerousKeys(req.params)) {
    return res.status(400).json({
      error: 'INVALID_INPUT',
      message: 'Request contains disallowed query operators or reserved keys.',
    });
  }
  return next();
}

function escapeRegex(str) {
  return String(str).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

module.exports = { hasDangerousKeys, sanitizeMiddleware, escapeRegex };
