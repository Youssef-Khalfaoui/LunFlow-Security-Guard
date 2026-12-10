'use strict';
const express = require('express');
const crypto = require('crypto');
const { P, hasPermission } = require('../security/permissions');
const { authorizePermission, auditAction } = require('../middleware/security');
const { escapeRegex } = require('../security/sanitize');
const { encryptFields, decryptFields, SENSITIVE_FIELDS } = require('../security/crypto');
const {
  createEmployeeSchema,
  updateEmployeeBasicSchema,
  updateEmployeeFullSchema,
  createContractSchema,
  updateContractSchema,
  createAttendanceSchema,
  updateAttendanceSchema,
  createPayrollSchema,
  updatePayrollSchema,
} = require('../validators/schemas');

const router = express.Router();

const SENSITIVE_EMPLOYEE_PROJECTION = { salary: 0, birthDate: 0, address: 0 };

function genId(prefix) {
  return `${prefix}${crypto.randomInt(10000, 99999)}`;
}

router.get('/employees', async (req, res, next) => {
  try {
    const canReadFull = hasPermission(req.user.role, P.EMPLOYEES_READ);
    const canReadDir = hasPermission(req.user.role, P.EMPLOYEES_DIRECTORY_READ);
    if (!canReadFull && !canReadDir) {
      return authorizePermission(P.EMPLOYEES_READ, 'employees')(req, res, next);
    }

    const filter = {};
    if (req.query.department) filter.department = String(req.query.department);
    if (req.query.status) filter.status = String(req.query.status);
    if (req.query.search) {
      const rx = new RegExp(escapeRegex(req.query.search), 'i');
      filter.$or = [{ firstName: rx }, { lastName: rx }, { email: rx }, { _id: rx }, { position: rx }];
    }

    const canSeeSensitive = hasPermission(req.user.role, P.EMPLOYEES_READ_SENSITIVE);
    const collectionName = canReadFull ? 'employees' : 'employees_directory';
    const projection = canSeeSensitive ? {} : SENSITIVE_EMPLOYEE_PROJECTION;

    const rawItems = await req.db.collection(collectionName)
      .find(filter, { projection })
      .sort({ _id: 1 })
      .toArray();
    const items = canSeeSensitive
      ? rawItems.map((doc) => decryptFields(doc, 'employees', SENSITIVE_FIELDS.employees))
      : rawItems;
    return res.json({ items, total: items.length, sensitiveFieldsVisible: canSeeSensitive });
  } catch (err) {
    return next(err);
  }
});

router.get('/employees/:id', async (req, res, next) => {
  try {
    const canReadFull = hasPermission(req.user.role, P.EMPLOYEES_READ);
    const canReadDir = hasPermission(req.user.role, P.EMPLOYEES_DIRECTORY_READ);
    if (!canReadFull && !canReadDir) {
      return authorizePermission(P.EMPLOYEES_READ, 'employees')(req, res, next);
    }
    const canSeeSensitive = hasPermission(req.user.role, P.EMPLOYEES_READ_SENSITIVE);
    const collectionName = canReadFull ? 'employees' : 'employees_directory';
    const projection = canSeeSensitive ? {} : SENSITIVE_EMPLOYEE_PROJECTION;

    const rawItem = await req.db.collection(collectionName).findOne({ _id: req.params.id }, { projection });
    if (!rawItem) return res.status(404).json({ error: 'NOT_FOUND', message: 'Employee not found.' });
    const item = canSeeSensitive
      ? decryptFields(rawItem, 'employees', SENSITIVE_FIELDS.employees)
      : rawItem;
    return res.json({ item, sensitiveFieldsVisible: canSeeSensitive });
  } catch (err) {
    return next(err);
  }
});

router.post(
  '/employees',
  authorizePermission(P.EMPLOYEES_CREATE, 'employees'),
  auditAction('CREATE_EMPLOYEE', 'employees', (_req, res) => res.locals.createdId),
  async (req, res, next) => {
    try {
      const data = createEmployeeSchema.parse(req.body);
      const canSetSensitive = hasPermission(req.user.role, P.EMPLOYEES_UPDATE_SENSITIVE);
      if (!canSetSensitive && data.salary !== undefined && data.salary !== 0) {
        return res.status(403).json({
          error: 'ACCESS_DENIED',
          message: 'Only an HR Manager can set employee salaries.',
          requiredPermission: P.EMPLOYEES_UPDATE_SENSITIVE,
          currentRole: req.user.role,
        });
      }
      const now = new Date();
      const doc = {
        _id: data._id || genId('EMP'),
        firstName: data.firstName,
        lastName: data.lastName,
        email: data.email.toLowerCase(),
        phone: data.phone || '+216 70 000 000',
        birthDate: data.birthDate || new Date('1995-01-01T00:00:00Z'),
        address: data.address || 'Synthetic Address',
        department: data.department,
        position: data.position,
        managerId: data.managerId ?? null,
        salary: canSetSensitive ? (data.salary ?? 0) : 0,
        status: data.status || 'active',
        hireDate: data.hireDate || now,
        createdAt: now,
        updatedAt: now,
        createdBy: req.user.id,
        updatedBy: req.user.id,
      };
      await req.db.collection('employees').insertOne(
        encryptFields(doc, 'employees', SENSITIVE_FIELDS.employees)
      );
      res.locals.createdId = doc._id;
      const safe = canSetSensitive ? doc : { ...doc, salary: undefined, birthDate: undefined, address: undefined };
      return res.status(201).json({ item: safe });
    } catch (err) {
      return next(err);
    }
  }
);

router.put(
  '/employees/:id',
  authorizePermission(P.EMPLOYEES_UPDATE, 'employees'),
  auditAction('UPDATE_EMPLOYEE', 'employees'),
  async (req, res, next) => {
    try {
      const canEditSensitive = hasPermission(req.user.role, P.EMPLOYEES_UPDATE_SENSITIVE);
      const schema = canEditSensitive ? updateEmployeeFullSchema : updateEmployeeBasicSchema;

      if (!canEditSensitive && ('salary' in req.body || 'status' in req.body || 'position' in req.body)) {
        return res.status(403).json({
          error: 'ACCESS_DENIED',
          message: 'Only an HR Manager can modify salary, position, or employment status.',
          requiredPermission: P.EMPLOYEES_UPDATE_SENSITIVE,
          currentRole: req.user.role,
        });
      }
      const patch = schema.parse(req.body);
      const encryptedPatch = encryptFields(patch, 'employees', SENSITIVE_FIELDS.employees, req.params.id);
      const result = await req.db.collection('employees').findOneAndUpdate(
        { _id: req.params.id },
        { $set: { ...encryptedPatch, updatedAt: new Date(), updatedBy: req.user.id } },
        { returnDocument: 'after', projection: canEditSensitive ? {} : SENSITIVE_EMPLOYEE_PROJECTION }
      );
      if (!result) return res.status(404).json({ error: 'NOT_FOUND', message: 'Employee not found.' });
      const item = canEditSensitive
        ? decryptFields(result, 'employees', SENSITIVE_FIELDS.employees)
        : result;
      return res.json({ item });
    } catch (err) {
      return next(err);
    }
  }
);

router.delete(
  '/employees/:id',
  authorizePermission(P.EMPLOYEES_DELETE, 'employees'),
  auditAction('DELETE_EMPLOYEE', 'employees'),
  async (req, res, next) => {
    try {
      const existing = await req.db.collection('employees').findOne({ _id: req.params.id });
      if (!existing) return res.status(404).json({ error: 'NOT_FOUND', message: 'Employee not found.' });
      await req.db.collection('employees').deleteOne({ _id: req.params.id });
      return res.json({ deleted: true, id: req.params.id });
    } catch (err) {
      return next(err);
    }
  }
);

router.get('/contracts', authorizePermission(P.CONTRACTS_READ, 'contracts'), async (req, res, next) => {
  try {
    const canSeeSalary = hasPermission(req.user.role, P.EMPLOYEES_READ_SENSITIVE);
    const filter = req.query.employeeId ? { employeeId: String(req.query.employeeId) } : {};
    const projection = canSeeSalary ? {} : { baseSalary: 0 };
    const rawItems = await req.db.collection('contracts').find(filter, { projection }).sort({ _id: 1 }).toArray();
    const items = canSeeSalary
      ? rawItems.map((doc) => decryptFields(doc, 'contracts', SENSITIVE_FIELDS.contracts))
      : rawItems;
    return res.json({ items, total: items.length });
  } catch (err) {
    return next(err);
  }
});

router.post(
  '/contracts',
  authorizePermission(P.CONTRACTS_CREATE, 'contracts'),
  auditAction('CREATE_CONTRACT', 'contracts', (_req, res) => res.locals.createdId),
  async (req, res, next) => {
    try {
      const data = createContractSchema.parse(req.body);
      const now = new Date();
      const doc = {
        _id: data._id || genId('CTR'),
        employeeId: data.employeeId,
        type: data.type,
        startDate: data.startDate,
        endDate: data.endDate ?? null,
        baseSalary: data.baseSalary,
        weeklyHours: data.weeklyHours,
        status: data.status,
        notes: data.notes || '',
        createdAt: now,
        updatedAt: now,
        createdBy: req.user.id,
        updatedBy: req.user.id,
      };
      await req.db.collection('contracts').insertOne(
        encryptFields(doc, 'contracts', SENSITIVE_FIELDS.contracts)
      );
      res.locals.createdId = doc._id;
      return res.status(201).json({ item: doc });
    } catch (err) {
      return next(err);
    }
  }
);

router.put(
  '/contracts/:id',
  authorizePermission(P.CONTRACTS_UPDATE, 'contracts'),
  auditAction('UPDATE_CONTRACT', 'contracts'),
  async (req, res, next) => {
    try {
      const patch = updateContractSchema.parse(req.body);
      const encryptedPatch = encryptFields(patch, 'contracts', SENSITIVE_FIELDS.contracts, req.params.id);
      const result = await req.db.collection('contracts').findOneAndUpdate(
        { _id: req.params.id },
        { $set: { ...encryptedPatch, updatedAt: new Date(), updatedBy: req.user.id } },
        { returnDocument: 'after' }
      );
      if (!result) return res.status(404).json({ error: 'NOT_FOUND', message: 'Contract not found.' });
      return res.json({ item: decryptFields(result, 'contracts', SENSITIVE_FIELDS.contracts) });
    } catch (err) {
      return next(err);
    }
  }
);

router.get('/attendance', authorizePermission(P.ATTENDANCE_READ, 'attendance'), async (req, res, next) => {
  try {
    const filter = {};
    if (req.query.employeeId) filter.employeeId = String(req.query.employeeId);
    if (req.query.status) filter.status = String(req.query.status);
    const items = await req.db.collection('attendance').find(filter).sort({ date: -1 }).limit(150).toArray();
    return res.json({ items, total: items.length });
  } catch (err) {
    return next(err);
  }
});

router.post(
  '/attendance',
  authorizePermission(P.ATTENDANCE_CREATE, 'attendance'),
  auditAction('CREATE_ATTENDANCE', 'attendance', (_req, res) => res.locals.createdId),
  async (req, res, next) => {
    try {
      const data = createAttendanceSchema.parse(req.body);
      const now = new Date();
      const ymd = data.date.toISOString().slice(0, 10).replace(/-/g, '');
      const doc = {
        _id: `ATT-${data.employeeId}-${ymd}`,
        employeeId: data.employeeId,
        date: new Date(`${data.date.toISOString().slice(0, 10)}T00:00:00Z`),
        checkIn: data.checkIn ?? null,
        checkOut: data.checkOut ?? null,
        status: data.status,
        hoursWorked: data.hoursWorked ?? (data.status === 'absent' ? 0 : 8),
        createdAt: now,
        updatedAt: now,
        createdBy: req.user.id,
        updatedBy: req.user.id,
      };
      await req.db.collection('attendance').insertOne(doc);
      res.locals.createdId = doc._id;
      return res.status(201).json({ item: doc });
    } catch (err) {
      return next(err);
    }
  }
);

router.put(
  '/attendance/:id',
  authorizePermission(P.ATTENDANCE_UPDATE, 'attendance'),
  auditAction('UPDATE_ATTENDANCE', 'attendance'),
  async (req, res, next) => {
    try {
      const patch = updateAttendanceSchema.parse(req.body);
      const result = await req.db.collection('attendance').findOneAndUpdate(
        { _id: req.params.id },
        { $set: { ...patch, updatedAt: new Date(), updatedBy: req.user.id } },
        { returnDocument: 'after' }
      );
      if (!result) return res.status(404).json({ error: 'NOT_FOUND', message: 'Attendance record not found.' });
      return res.json({ item: result });
    } catch (err) {
      return next(err);
    }
  }
);

router.get('/payroll', authorizePermission(P.PAYROLL_READ, 'payroll'), async (req, res, next) => {
  try {
    const filter = {};
    if (req.query.employeeId) filter.employeeId = String(req.query.employeeId);
    if (req.query.period) filter.period = String(req.query.period);
    const rawItems = await req.db.collection('payroll').find(filter).sort({ period: -1, employeeId: 1 }).toArray();
    const items = rawItems.map((doc) => decryptFields(doc, 'payroll', SENSITIVE_FIELDS.payroll));
    return res.json({ items, total: items.length });
  } catch (err) {
    return next(err);
  }
});

router.post(
  '/payroll',
  authorizePermission(P.PAYROLL_CREATE, 'payroll'),
  auditAction('CREATE_PAYROLL', 'payroll', (_req, res) => res.locals.createdId),
  async (req, res, next) => {
    try {
      const data = createPayrollSchema.parse(req.body);
      const now = new Date();
      const netSalary = Math.max(0, data.grossSalary + data.bonuses - data.deductions);
      const doc = {
        _id: `PAY-${data.period.replace('-', '')}-${data.employeeId}`,
        employeeId: data.employeeId,
        period: data.period,
        grossSalary: data.grossSalary,
        bonuses: data.bonuses,
        deductions: data.deductions,
        netSalary,
        status: data.status,
        paidAt: data.status === 'paid' ? now : null,
        createdAt: now,
        updatedAt: now,
        createdBy: req.user.id,
        updatedBy: req.user.id,
      };
      await req.db.collection('payroll').insertOne(
        encryptFields(doc, 'payroll', SENSITIVE_FIELDS.payroll)
      );
      res.locals.createdId = doc._id;
      return res.status(201).json({ item: doc });
    } catch (err) {
      return next(err);
    }
  }
);

router.put(
  '/payroll/:id',
  authorizePermission(P.PAYROLL_UPDATE, 'payroll'),
  auditAction('UPDATE_PAYROLL', 'payroll'),
  async (req, res, next) => {
    try {
      const patch = updatePayrollSchema.parse(req.body);
      const rawExisting = await req.db.collection('payroll').findOne({ _id: req.params.id });
      if (!rawExisting) return res.status(404).json({ error: 'NOT_FOUND', message: 'Payroll record not found.' });
      const existing = decryptFields(rawExisting, 'payroll', SENSITIVE_FIELDS.payroll);
      const gross = patch.grossSalary ?? existing.grossSalary;
      const bonuses = patch.bonuses ?? existing.bonuses ?? 0;
      const deductions = patch.deductions ?? existing.deductions;
      const status = patch.status ?? existing.status;
      const encryptedPayroll = encryptFields(
        {
          grossSalary: gross,
          bonuses,
          deductions,
          netSalary: Math.max(0, gross + bonuses - deductions),
        },
        'payroll',
        SENSITIVE_FIELDS.payroll,
        req.params.id
      );
      const result = await req.db.collection('payroll').findOneAndUpdate(
        { _id: req.params.id },
        {
          $set: {
            ...encryptedPayroll,
            status,
            paidAt: status === 'paid' ? (existing.paidAt || new Date()) : null,
            updatedAt: new Date(),
            updatedBy: req.user.id,
          },
        },
        { returnDocument: 'after' }
      );
      return res.json({ item: decryptFields(result, 'payroll', SENSITIVE_FIELDS.payroll) });
    } catch (err) {
      return next(err);
    }
  }
);

router.get('/reports/summary', authorizePermission(P.HR_REPORTS, 'employees'), async (req, res, next) => {
  try {
    const rawEmployees = await req.db.collection('employees')
      .find({}, { projection: { department: 1, salary: 1 } })
      .toArray();
    const deptStats = new Map();
    for (const raw of rawEmployees) {
      const emp = decryptFields(raw, 'employees', SENSITIVE_FIELDS.employees);
      const dept = emp.department;
      const salary = typeof emp.salary === 'number' ? emp.salary : 0;
      const entry = deptStats.get(dept) || { _id: dept, headcount: 0, totalSalary: 0 };
      entry.headcount += 1;
      entry.totalSalary += salary;
      deptStats.set(dept, entry);
    }
    const byDepartment = Array.from(deptStats.values())
      .map((d) => ({ ...d, avgSalary: d.headcount ? d.totalSalary / d.headcount : 0 }))
      .sort((a, b) => b.headcount - a.headcount);
    const contractTypes = await req.db.collection('contracts').aggregate([
      { $group: { _id: '$type', count: { $sum: 1 } } },
    ]).toArray();
    return res.json({ byDepartment, contractTypes });
  } catch (err) {
    return next(err);
  }
});

module.exports = router;
