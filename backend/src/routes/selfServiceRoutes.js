'use strict';
/**
 * Employee Self-Service routes (Scenario 6 — Employee Data Ownership).
 *
 * MongoDB's standard collection-level RBAC cannot enforce "employee EMP014 may
 * only read documents where employeeId === 'EMP014'". Here, the backend enforces
 * ownership via `checkOwnership` AND forces the query filter server-side.
 *
 * HR_MANAGER (holding EMPLOYEES_READ_SENSITIVE / PAYROLL_READ) can consult any
 * employee's records; ordinary EMPLOYEE accounts can ONLY consult their own.
 */
const express = require('express');
const { P, hasPermission } = require('../security/permissions');
const { checkOwnership, auditAction } = require('../middleware/security');

const router = express.Router();

router.get(
  '/:employeeId/profile',
  checkOwnership({ paramName: 'employeeId', bypassPermission: P.EMPLOYEES_READ_SENSITIVE }),
  auditAction('READ_SELF_PROFILE', 'employees_directory', (req) => req.ownerEmployeeId || req.params.employeeId),
  async (req, res, next) => {
    try {
      const targetId = req.ownerEmployeeId || req.params.employeeId;
      const isHrMgr = hasPermission(req.user.role, P.EMPLOYEES_READ_SENSITIVE);
      const coll = isHrMgr ? 'employees' : 'employees_directory';
      const item = await req.db.collection(coll).findOne({ _id: targetId });
      if (!item) return res.status(404).json({ error: 'NOT_FOUND', message: 'Employee profile not found.' });
      return res.json({ item });
    } catch (err) {
      return next(err);
    }
  }
);

router.get(
  '/:employeeId/attendance',
  checkOwnership({ paramName: 'employeeId', bypassPermission: P.ATTENDANCE_READ }),
  async (req, res, next) => {
    try {
      const targetId = req.ownerEmployeeId || req.params.employeeId;
      const items = await req.db.collection('attendance')
        .find({ employeeId: targetId })
        .sort({ date: -1 })
        .toArray();
      return res.json({ items, total: items.length });
    } catch (err) {
      return next(err);
    }
  }
);

router.get(
  '/:employeeId/payroll',
  checkOwnership({ paramName: 'employeeId', bypassPermission: P.PAYROLL_READ }),
  auditAction('READ_SELF_PAYROLL', 'payroll', (req) => req.ownerEmployeeId || req.params.employeeId),
  async (req, res, next) => {
    try {
      const targetId = req.ownerEmployeeId || req.params.employeeId;
      const items = await req.db.collection('payroll')
        .find({ employeeId: targetId })
        .sort({ period: -1 })
        .toArray();
      return res.json({ items, total: items.length });
    } catch (err) {
      return next(err);
    }
  }
);

module.exports = router;
