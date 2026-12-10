'use strict';

const jwt = require('jsonwebtoken');
const config = require('../config/env');
const { getAuthDb, getDbForRole, getIdentityForRole } = require('../config/mongoPools');
const { hasPermission, getPermissions } = require('../security/permissions');
const { logSecurityEvent } = require('../services/auditService');

const ACCESS_COOKIE = 'lf_access_token';
const CSRF_COOKIE = 'lf_csrf_token';

function extractToken(req) {
  if (req.cookies && req.cookies[ACCESS_COOKIE]) {
    return { token: req.cookies[ACCESS_COOKIE], source: 'cookie' };
  }
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    return { token: authHeader.slice(7).trim(), source: 'bearer' };
  }
  return { token: null, source: null };
}

async function authenticateToken(req, res, next) {
  const { token, source } = extractToken(req);
  if (!token) {
    await logSecurityEvent({
      req,
      action: 'AUTH_MISSING_TOKEN',
      resource: 'auth',
      status: 'DENIED',
      reason: 'NO_TOKEN',
    });
    return res.status(401).json({
      error: 'UNAUTHENTICATED',
      message: 'Authentication required. Please sign in.',
    });
  }

  let payload;
  try {
    payload = jwt.verify(token, config.jwtSecret, { algorithms: ['HS256'] });
  } catch (err) {
    const reason = err.name === 'TokenExpiredError' ? 'TOKEN_EXPIRED' : 'TOKEN_INVALID';
    await logSecurityEvent({
      req,
      action: 'AUTH_INVALID_TOKEN',
      resource: 'auth',
      status: 'DENIED',
      reason,
    });
    return res.status(401).json({
      error: reason,
      message: reason === 'TOKEN_EXPIRED'
        ? 'Your session has expired. Please sign in again.'
        : 'Invalid authentication token.',
    });
  }

  try {
    const authDb = await getAuthDb();
    const account = await authDb.collection('app_users').findOne(
      { _id: payload.sub },
      { projection: { passwordHash: 0 } }
    );

    if (!account) {
      await logSecurityEvent({
        req,
        action: 'AUTH_UNKNOWN_ACCOUNT',
        resource: 'auth',
        status: 'DENIED',
        reason: 'ACCOUNT_NOT_FOUND',
      });
      return res.status(401).json({ error: 'UNAUTHENTICATED', message: 'Account not found.' });
    }

    if (!account.isActive) {
      await logSecurityEvent({
        req,
        user: { id: account._id, email: account.email, role: account.role, department: account.department },
        action: 'AUTH_DISABLED_ACCOUNT',
        resource: 'auth',
        status: 'DENIED',
        reason: 'ACCOUNT_DISABLED',
      });
      return res.status(403).json({
        error: 'ACCOUNT_DISABLED',
        message: 'This account has been deactivated by an administrator.',
      });
    }

    if (account.tokenVersion !== payload.tv) {
      await logSecurityEvent({
        req,
        user: { id: account._id, email: account.email, role: account.role, department: account.department },
        action: 'AUTH_REVOKED_TOKEN',
        resource: 'auth',
        status: 'DENIED',
        reason: 'TOKEN_REVOKED',
      });
      return res.status(401).json({
        error: 'TOKEN_REVOKED',
        message: 'Session has been invalidated. Please sign in again.',
      });
    }

    const mongoIdentity = getIdentityForRole(account.role);
    req.user = {
      id: account._id,
      email: account.email,
      displayName: account.displayName,
      role: account.role,
      department: account.department,
      employeeId: account.employeeId || null,
      permissions: getPermissions(account.role),
      mongoIdentity,
      authSource: source,
    };
    req.db = await getDbForRole(account.role);
    return next();
  } catch (err) {
    return next(err);
  }
}

function csrfProtection(req, res, next) {
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) return next();
  if (req.user?.authSource === 'bearer') return next();
  const cookieToken = req.cookies?.[CSRF_COOKIE];
  const headerToken = req.headers['x-csrf-token'];
  if (!cookieToken || !headerToken || cookieToken !== headerToken) {
    return res.status(403).json({
      error: 'CSRF_TOKEN_INVALID',
      message: 'Missing or invalid CSRF token.',
    });
  }
  return next();
}

function authorizeRole(...allowedRoles) {
  return async (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ error: 'UNAUTHENTICATED', message: 'Authentication required.' });
    }
    if (!allowedRoles.includes(req.user.role)) {
      await logSecurityEvent({
        req,
        user: req.user,
        action: 'ROLE_ACCESS_DENIED',
        resource: req.baseUrl.replace(/^\/api\//, '') || 'api',
        resourceId: req.params?.id || null,
        status: 'DENIED',
        reason: `ROLE_NOT_ALLOWED:${allowedRoles.join(',')}`,
        requiredPermission: `ROLE(${allowedRoles.join('|')})`,
      });
      return res.status(403).json({
        error: 'ACCESS_DENIED',
        message: 'You do not have the required role to perform this operation.',
        requiredRole: allowedRoles,
        currentRole: req.user.role,
      });
    }
    return next();
  };
}

function authorizePermission(permission, resourceOverride = null) {
  return async (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ error: 'UNAUTHENTICATED', message: 'Authentication required.' });
    }
    if (!hasPermission(req.user.role, permission)) {
      const resource = resourceOverride || req.baseUrl.replace(/^\/api\//, '') || 'api';
      await logSecurityEvent({
        req,
        user: req.user,
        action: `DENIED_${permission}`,
        resource,
        resourceId: req.params?.id || null,
        status: 'DENIED',
        reason: 'MISSING_PERMISSION',
        requiredPermission: permission,
      });
      return res.status(403).json({
        error: 'ACCESS_DENIED',
        message: 'You do not have the required permissions to perform this operation.',
        requiredPermission: permission,
        currentRole: req.user.role,
      });
    }
    return next();
  };
}

function checkOwnership({ paramName = 'employeeId', bypassPermission = null } = {}) {
  return async (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ error: 'UNAUTHENTICATED', message: 'Authentication required.' });
    }
    const targetEmployeeId = req.params[paramName] || req.query[paramName];
    if (bypassPermission && hasPermission(req.user.role, bypassPermission)) {
      if (!targetEmployeeId || targetEmployeeId === 'me') {
        if (!req.user.employeeId) {
          return res.status(403).json({
            error: 'ACCESS_DENIED',
            message: 'No employee record is linked to your account.',
            requiredPermission: 'SELF_OWNERSHIP',
            currentRole: req.user.role,
          });
        }
        req.ownerEmployeeId = req.user.employeeId;
      }
      return next();
    }
    if (!targetEmployeeId || targetEmployeeId === 'me') {
      if (!req.user.employeeId) {
        return res.status(403).json({
          error: 'ACCESS_DENIED',
          message: 'No employee record is linked to your account.',
          requiredPermission: 'SELF_OWNERSHIP',
          currentRole: req.user.role,
        });
      }
      req.ownerEmployeeId = req.user.employeeId;
      return next();
    }
    if (targetEmployeeId !== req.user.employeeId) {
      await logSecurityEvent({
        req,
        user: req.user,
        action: 'OWNERSHIP_VIOLATION',
        resource: 'employees',
        resourceId: targetEmployeeId,
        status: 'DENIED',
        reason: 'NOT_RECORD_OWNER',
        requiredPermission: bypassPermission || 'SELF_OWNERSHIP',
      });
      return res.status(403).json({
        error: 'ACCESS_DENIED',
        message: 'You are only authorized to access your own employee records.',
        requiredPermission: bypassPermission || 'SELF_OWNERSHIP',
        currentRole: req.user.role,
      });
    }
    req.ownerEmployeeId = req.user.employeeId;
    return next();
  };
}

function auditAction(action, resource, getResourceId = (req) => req.params?.id || null) {
  return (req, res, next) => {
    res.on('finish', () => {
      if (res.statusCode >= 200 && res.statusCode < 300 && req.user) {
        logSecurityEvent({
          req,
          user: req.user,
          action,
          resource,
          resourceId: typeof getResourceId === 'function' ? getResourceId(req, res) : null,
          status: 'SUCCESS',
          reason: 'AUTHORIZED',
        });
      }
    });
    next();
  };
}

module.exports = {
  ACCESS_COOKIE,
  CSRF_COOKIE,
  authenticateToken,
  csrfProtection,
  authorizeRole,
  authorizePermission,
  checkOwnership,
  auditAction,
};
