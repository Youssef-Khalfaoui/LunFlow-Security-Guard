'use strict';
const crypto = require('crypto');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const config = require('../config/env');
const { getAuthDb, getIdentityForRole } = require('../config/mongoPools');
const { getPermissions, ROLES } = require('../security/permissions');
const { loginSchema } = require('../validators/schemas');
const { logSecurityEvent } = require('../services/auditService');
const { ACCESS_COOKIE, CSRF_COOKIE } = require('../middleware/security');

function setAuthCookies(res, token) {
  const csrfToken = crypto.randomBytes(24).toString('hex');
  const base = {
    sameSite: 'strict',
    secure: config.cookieSecure,
    path: '/',
    maxAge: 60 * 60 * 1000, // 1 hour
  };
  res.cookie(ACCESS_COOKIE, token, { ...base, httpOnly: true });
  res.cookie(CSRF_COOKIE, csrfToken, { ...base, httpOnly: false });
  return csrfToken;
}

function clearAuthCookies(res) {
  res.clearCookie(ACCESS_COOKIE, { path: '/', httpOnly: true, sameSite: 'strict', secure: config.cookieSecure });
  res.clearCookie(CSRF_COOKIE, { path: '/', httpOnly: false, sameSite: 'strict', secure: config.cookieSecure });
}

async function login(req, res, next) {
  try {
    const { email, password } = loginSchema.parse(req.body);
    const normalizedEmail = email.toLowerCase();
    const authDb = await getAuthDb();
    const account = await authDb.collection('app_users').findOne({ email: normalizedEmail });

    // Constant-time-ish dummy comparison to reduce account enumeration timing
    if (!account) {
      await bcrypt.compare(password, '$2b$12$invalidhashinvalidhashinvalidhashinvalidhashinvalidha');
      await logSecurityEvent({
        req,
        user: { username: normalizedEmail },
        action: 'LOGIN_FAILED',
        resource: 'auth',
        status: 'FAILURE',
        reason: 'INVALID_CREDENTIALS',
      });
      return res.status(401).json({ error: 'INVALID_CREDENTIALS', message: 'Invalid email or password.' });
    }

    if (!account.isActive) {
      await logSecurityEvent({
        req,
        user: { id: account._id, email: account.email, role: account.role, department: account.department },
        action: 'LOGIN_FAILED',
        resource: 'auth',
        status: 'DENIED',
        reason: 'ACCOUNT_DISABLED',
      });
      return res.status(403).json({
        error: 'ACCOUNT_DISABLED',
        message: 'This account is deactivated. Contact your administrator.',
      });
    }

    const now = new Date();
    if (account.lockUntil && new Date(account.lockUntil) > now) {
      await logSecurityEvent({
        req,
        user: { id: account._id, email: account.email, role: account.role, department: account.department },
        action: 'LOGIN_LOCKED',
        resource: 'auth',
        status: 'DENIED',
        reason: 'ACCOUNT_TEMPORARILY_LOCKED',
      });
      return res.status(423).json({
        error: 'ACCOUNT_LOCKED',
        message: 'Account temporarily locked due to repeated failed login attempts. Try again later.',
      });
    }

    const valid = await bcrypt.compare(password, account.passwordHash);
    if (!valid) {
      const attempts = (account.failedLoginAttempts || 0) + 1;
      const locked = attempts >= config.loginMaxAttempts;
      const update = {
        failedLoginAttempts: attempts,
        lockUntil: locked ? new Date(now.getTime() + config.loginLockMinutes * 60 * 1000) : null,
        updatedAt: now,
      };
      await authDb.collection('app_users').updateOne({ _id: account._id }, { $set: update });
      await logSecurityEvent({
        req,
        user: { id: account._id, email: account.email, role: account.role, department: account.department },
        action: locked ? 'LOGIN_LOCKOUT_TRIGGERED' : 'LOGIN_FAILED',
        resource: 'auth',
        status: 'FAILURE',
        reason: locked ? 'MAX_ATTEMPTS_EXCEEDED' : 'INVALID_CREDENTIALS',
      });
      return res.status(401).json({ error: 'INVALID_CREDENTIALS', message: 'Invalid email or password.' });
    }

    await authDb.collection('app_users').updateOne(
      { _id: account._id },
      { $set: { failedLoginAttempts: 0, lockUntil: null, lastLoginAt: now, updatedAt: now } }
    );

    const token = jwt.sign(
      { sub: account._id, tv: account.tokenVersion },
      config.jwtSecret,
      { algorithm: 'HS256', expiresIn: config.jwtExpiresIn }
    );
    const csrfToken = setAuthCookies(res, token);

    const mongoIdentity = getIdentityForRole(account.role);
    const userPayload = {
      id: account._id,
      email: account.email,
      displayName: account.displayName,
      role: account.role,
      roleLabel: ROLES[account.role]?.label || account.role,
      department: account.department,
      employeeId: account.employeeId || null,
      permissions: getPermissions(account.role),
    };

    await logSecurityEvent({
      req,
      user: { ...userPayload, mongoIdentity },
      action: 'LOGIN_SUCCESS',
      resource: 'auth',
      status: 'SUCCESS',
      reason: 'AUTHENTICATED',
      mongoIdentity,
    });

    return res.json({ user: userPayload, csrfToken });
  } catch (err) {
    return next(err);
  }
}

async function logout(req, res, next) {
  try {
    if (req.user) {
      const authDb = await getAuthDb();
      // Increment tokenVersion so even a stolen token is immediately invalidated
      await authDb.collection('app_users').updateOne(
        { _id: req.user.id },
        { $inc: { tokenVersion: 1 }, $set: { updatedAt: new Date() } }
      );
      await logSecurityEvent({
        req,
        user: req.user,
        action: 'LOGOUT',
        resource: 'auth',
        status: 'SUCCESS',
        reason: 'USER_LOGOUT',
      });
    }
    clearAuthCookies(res);
    return res.json({ message: 'Signed out successfully.' });
  } catch (err) {
    return next(err);
  }
}

function me(req, res) {
  const { id, email, displayName, role, department, employeeId, permissions } = req.user;
  return res.json({
    user: {
      id,
      email,
      displayName,
      role,
      roleLabel: ROLES[role]?.label || role,
      department,
      employeeId,
      permissions,
    },
  });
}

module.exports = { login, logout, me };
