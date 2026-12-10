'use strict';
const express = require('express');
const crypto = require('crypto');
const bcrypt = require('bcrypt');
const config = require('../config/env');
const { P, ROLES } = require('../security/permissions');
const { authorizePermission, auditAction } = require('../middleware/security');
const { escapeRegex } = require('../security/sanitize');
const { createAppUserSchema, updateAppUserSchema } = require('../validators/schemas');

const router = express.Router();
const genUserId = () => `USR${crypto.randomInt(1000, 9999)}`;

router.get('/users', authorizePermission(P.USERS_READ, 'app_users'), async (req, res, next) => {
  try {
    const items = await req.db.collection('app_users')
      .find({}, { projection: { passwordHash: 0 } })
      .sort({ _id: 1 })
      .toArray();
    return res.json({ items, total: items.length });
  } catch (err) {
    return next(err);
  }
});

router.post(
  '/users',
  authorizePermission(P.USERS_MANAGE, 'app_users'),
  auditAction('CREATE_APP_USER', 'app_users', (_req, res) => res.locals.createdId),
  async (req, res, next) => {
    try {
      const data = createAppUserSchema.parse(req.body);
      const now = new Date();
      const passwordHash = await bcrypt.hash(data.password, config.bcryptRounds);
      const doc = {
        _id: genUserId(),
        email: data.email.toLowerCase(),
        passwordHash,
        role: data.role,
        employeeId: data.employeeId ?? null,
        displayName: data.displayName,
        department: data.department,
        isActive: data.isActive,
        failedLoginAttempts: 0,
        lockUntil: null,
        tokenVersion: 0,
        lastLoginAt: null,
        passwordChangedAt: now,
        createdAt: now,
        updatedAt: now,
        createdBy: req.user.id,
      };
      await req.db.collection('app_users').insertOne(doc);
      res.locals.createdId = doc._id;
      const { passwordHash: _omit, ...safe } = doc;
      return res.status(201).json({ item: safe });
    } catch (err) {
      return next(err);
    }
  }
);

router.put(
  '/users/:id',
  authorizePermission(P.USERS_MANAGE, 'app_users'),
  auditAction('UPDATE_APP_USER', 'app_users'),
  async (req, res, next) => {
    try {
      const patch = updateAppUserSchema.parse(req.body);
      const existing = await req.db.collection('app_users').findOne({ _id: req.params.id });
      if (!existing) return res.status(404).json({ error: 'NOT_FOUND', message: 'User not found.' });

      const now = new Date();
      const $set = { updatedAt: now };
      let revokeSessions = false;

      if (patch.displayName !== undefined) $set.displayName = patch.displayName;
      if (patch.department !== undefined) $set.department = patch.department;
      if (patch.employeeId !== undefined) $set.employeeId = patch.employeeId;
      if (patch.role !== undefined && patch.role !== existing.role) {
        $set.role = patch.role;
        revokeSessions = true;
      }
      if (patch.isActive !== undefined && patch.isActive !== existing.isActive) {
        $set.isActive = patch.isActive;
        if (!patch.isActive) revokeSessions = true;
        if (patch.isActive) {
          $set.failedLoginAttempts = 0;
          $set.lockUntil = null;
        }
      }
      if (patch.password) {
        $set.passwordHash = await bcrypt.hash(patch.password, config.bcryptRounds);
        $set.passwordChangedAt = now;
        revokeSessions = true;
      }

      const updateOp = revokeSessions ? { $set, $inc: { tokenVersion: 1 } } : { $set };
      const result = await req.db.collection('app_users').findOneAndUpdate(
        { _id: req.params.id },
        updateOp,
        { returnDocument: 'after', projection: { passwordHash: 0 } }
      );
      return res.json({ item: result, sessionsRevoked: revokeSessions });
    } catch (err) {
      return next(err);
    }
  }
);

router.get('/roles', authorizePermission(P.ROLES_READ, 'application_roles'), async (req, res, next) => {
  try {
    const items = await req.db.collection('application_roles').find({}).sort({ _id: 1 }).toArray();
    return res.json({ items, total: items.length });
  } catch (err) {
    return next(err);
  }
});

router.get('/audit-logs', authorizePermission(P.AUDIT_READ, 'security_events'), async (req, res, next) => {
  try {
    const filter = {};
    if (req.query.status) filter.status = String(req.query.status);
    if (req.query.department) filter.department = String(req.query.department);
    if (req.query.action) filter.action = new RegExp(escapeRegex(req.query.action), 'i');
    if (req.query.user) {
      const rx = new RegExp(escapeRegex(req.query.user), 'i');
      filter.$or = [{ username: rx }, { userId: rx }, { role: rx }];
    }
    if (req.query.from || req.query.to) {
      filter.timestamp = {};
      if (req.query.from) {
        const fromDate = new Date(String(req.query.from));
        if (Number.isNaN(fromDate.getTime())) {
          return res.status(400).json({ error: 'INVALID_DATE', message: 'Invalid "from" date.' });
        }
        filter.timestamp.$gte = fromDate;
      }
      if (req.query.to) {
        const toDate = new Date(String(req.query.to));
        if (Number.isNaN(toDate.getTime())) {
          return res.status(400).json({ error: 'INVALID_DATE', message: 'Invalid "to" date.' });
        }
        filter.timestamp.$lte = toDate;
      }
    }

    const parsedLimit = parseInt(String(req.query.limit || '100'), 10);
    const limit = Math.max(1, Math.min(Number.isNaN(parsedLimit) ? 100 : parsedLimit, 500));
    const items = await req.db.collection('security_events')
      .find(filter)
      .sort({ timestamp: -1 })
      .limit(limit)
      .toArray();
    const total = await req.db.collection('security_events').countDocuments(filter);
    return res.json({ items, total });
  } catch (err) {
    return next(err);
  }
});

router.get('/security-stats', authorizePermission(P.AUDIT_READ, 'security_events'), async (req, res, next) => {
  try {
    const coll = req.db.collection('security_events');
    const [totals, byDepartment, byUser, topDenied, recentSuspicious] = await Promise.all([
      coll.aggregate([
        {
          $group: {
            _id: null,
            total: { $sum: 1 },
            success: { $sum: { $cond: [{ $eq: ['$status', 'SUCCESS'] }, 1, 0] } },
            denied: { $sum: { $cond: [{ $eq: ['$status', 'DENIED'] }, 1, 0] } },
            failure: { $sum: { $cond: [{ $eq: ['$status', 'FAILURE'] }, 1, 0] } },
            failedLogins: {
              $sum: {
                $cond: [
                  { $in: ['$action', ['LOGIN_FAILED', 'LOGIN_LOCKED', 'LOGIN_LOCKOUT_TRIGGERED']] },
                  1,
                  0,
                ],
              },
            },
          },
        },
      ]).toArray(),
      coll.aggregate([
        { $group: { _id: { $ifNull: ['$department', 'UNAUTHENTICATED'] }, total: { $sum: 1 }, denied: { $sum: { $cond: [{ $eq: ['$status', 'DENIED'] }, 1, 0] } } } },
        { $sort: { total: -1 } },
      ]).toArray(),
      coll.aggregate([
        { $group: { _id: { $ifNull: ['$username', 'anonymous'] }, total: { $sum: 1 }, denied: { $sum: { $cond: [{ $eq: ['$status', 'DENIED'] }, 1, 0] } } } },
        { $sort: { total: -1 } },
        { $limit: 10 },
      ]).toArray(),
      coll.aggregate([
        { $match: { status: { $in: ['DENIED', 'FAILURE'] } } },
        { $group: { _id: '$action', count: { $sum: 1 }, lastSeen: { $max: '$timestamp' } } },
        { $sort: { count: -1 } },
        { $limit: 8 },
      ]).toArray(),
      coll.find({ status: { $in: ['DENIED', 'FAILURE'] } }).sort({ timestamp: -1 }).limit(15).toArray(),
    ]);

    const summary = totals[0] || { total: 0, success: 0, denied: 0, failure: 0, failedLogins: 0 };
    return res.json({ summary, byDepartment, byUser, topDenied, recentSuspicious });
  } catch (err) {
    return next(err);
  }
});

router.get('/db-security', authorizePermission(P.DB_SECURITY_READ, 'database'), async (req, res, next) => {
  try {
    const [rolesRes, usersRes, collections] = await Promise.all([
      req.db.command({ rolesInfo: 1, showPrivileges: true, showBuiltinRoles: false }),
      req.db.command({ usersInfo: 1 }),
      req.db.listCollections({}, { nameOnly: false }).toArray(),
    ]);

    const roles = (rolesRes.roles || []).map((r) => ({
      role: r.role,
      db: r.db,
      privileges: (r.privileges || []).map((p) => ({
        collection: p.resource?.collection || '<database>',
        actions: p.actions || [],
      })),
    }));

    const users = (usersRes.users || []).map((u) => ({
      user: u.user,
      db: u.db,
      roles: (u.roles || []).map((r) => r.role),
      mechanisms: u.mechanisms || [],
    }));

    const collectionSummary = collections
      .filter((c) => !c.name.startsWith('system.'))
      .map((c) => ({
        name: c.name,
        type: c.type,
        hasValidator: Boolean(c.options?.validator?.$jsonSchema),
        validationLevel: c.options?.validationLevel || 'none',
      }))
      .sort((a, b) => a.name.localeCompare(b.name));

    const roleMapping = Object.entries(ROLES).map(([role, def]) => ({
      appRole: role,
      label: def.label,
      department: def.department,
      mongoIdentity: def.mongoIdentity,
      permissionCount: def.permissions.length,
    }));

    return res.json({
      database: config.mongo.dbName,
      authMechanism: config.mongo.tlsEnabled ? 'SCRAM-SHA-256 + TLS' : 'SCRAM-SHA-256',
      tlsEnabled: config.mongo.tlsEnabled,
      roles,
      users,
      collections: collectionSummary,
      roleMapping,
    });
  } catch (err) {
    return next(err);
  }
});

module.exports = router;
