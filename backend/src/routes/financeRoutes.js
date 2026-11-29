'use strict';
const express = require('express');
const crypto = require('crypto');
const { P, hasPermission } = require('../security/permissions');
const { authorizePermission, auditAction } = require('../middleware/security');
const {
  createInvoiceSchema,
  updateInvoiceManagerSchema,
  updateInvoiceAccountantSchema,
  createBudgetSchema,
  updateBudgetSchema,
  createExpenseSchema,
  updateExpenseSchema,
} = require('../validators/schemas');

const router = express.Router();
const genId = (prefix) => `${prefix}${crypto.randomInt(10000, 99999)}`;

// ---- Invoices ---------------------------------------------------------------
router.get('/invoices', authorizePermission(P.INVOICES_READ, 'invoices'), async (req, res, next) => {
  try {
    const filter = {};
    if (req.query.status) filter.status = String(req.query.status);
    if (req.query.supplierId) filter.supplierId = String(req.query.supplierId);
    const items = await req.db.collection('invoices').find(filter).sort({ createdAt: -1 }).toArray();
    return res.json({ items, total: items.length });
  } catch (err) {
    return next(err);
  }
});

router.post(
  '/invoices',
  authorizePermission(P.INVOICES_CREATE, 'invoices'),
  auditAction('CREATE_INVOICE', 'invoices', (_req, res) => res.locals.createdId),
  async (req, res, next) => {
    try {
      const data = createInvoiceSchema.parse(req.body);
      const now = new Date();
      const doc = {
        _id: data._id || genId('INV'),
        supplierId: data.supplierId,
        description: data.description || '',
        amount: data.amount,
        currency: data.currency,
        issueDate: data.issueDate || now,
        dueDate: data.dueDate ?? null,
        status: data.status,
        approvedBy: null,
        createdAt: now,
        updatedAt: now,
        createdBy: req.user.id,
        updatedBy: req.user.id,
      };
      await req.db.collection('invoices').insertOne(doc);
      res.locals.createdId = doc._id;
      return res.status(201).json({ item: doc });
    } catch (err) {
      return next(err);
    }
  }
);

router.put(
  '/invoices/:id',
  auditAction('UPDATE_INVOICE', 'invoices'),
  async (req, res, next) => {
    try {
      const isManager = hasPermission(req.user.role, P.INVOICES_UPDATE);
      const isAccountant = hasPermission(req.user.role, P.INVOICES_UPDATE_STATUS);
      if (!isManager && !isAccountant) {
        return authorizePermission(P.INVOICES_UPDATE, 'invoices')(req, res, next);
      }

      const existing = await req.db.collection('invoices').findOne({ _id: req.params.id });
      if (!existing) return res.status(404).json({ error: 'NOT_FOUND', message: 'Invoice not found.' });

      let patch;
      if (isManager) {
        patch = updateInvoiceManagerSchema.parse(req.body);
        if (patch.status === 'approved') patch.approvedBy = req.user.id;
      } else {
        // Separation of duties: accountant may only submit draft->pending or mark approved->paid
        if (req.body.status === 'approved') {
          return res.status(403).json({
            error: 'ACCESS_DENIED',
            message: 'Accountants cannot approve invoices (separation of duties).',
            requiredPermission: P.INVOICES_APPROVE,
            currentRole: req.user.role,
          });
        }
        patch = updateInvoiceAccountantSchema.parse(req.body);
        const validTransition =
          (existing.status === 'draft' && patch.status === 'pending') ||
          (existing.status === 'approved' && patch.status === 'paid');
        if (!validTransition) {
          return res.status(400).json({
            error: 'INVALID_STATUS_TRANSITION',
            message: `Accountant cannot transition invoice from '${existing.status}' to '${patch.status}'.`,
          });
        }
      }

      const result = await req.db.collection('invoices').findOneAndUpdate(
        { _id: req.params.id },
        { $set: { ...patch, updatedAt: new Date(), updatedBy: req.user.id } },
        { returnDocument: 'after' }
      );
      return res.json({ item: result });
    } catch (err) {
      return next(err);
    }
  }
);

router.delete(
  '/invoices/:id',
  authorizePermission(P.INVOICES_DELETE, 'invoices'),
  auditAction('DELETE_INVOICE', 'invoices'),
  async (req, res, next) => {
    try {
      const existing = await req.db.collection('invoices').findOne({ _id: req.params.id });
      if (!existing) return res.status(404).json({ error: 'NOT_FOUND', message: 'Invoice not found.' });
      if (!['draft', 'cancelled'].includes(existing.status)) {
        return res.status(400).json({
          error: 'CANNOT_DELETE_ACTIVE_INVOICE',
          message: 'Only draft or cancelled invoices may be deleted.',
        });
      }
      await req.db.collection('invoices').deleteOne({ _id: req.params.id });
      return res.json({ deleted: true, id: req.params.id });
    } catch (err) {
      return next(err);
    }
  }
);

// ---- Transactions (read-only) -----------------------------------------------
router.get('/transactions', authorizePermission(P.TRANSACTIONS_READ, 'transactions'), async (req, res, next) => {
  try {
    const filter = req.query.type ? { type: String(req.query.type) } : {};
    const items = await req.db.collection('transactions').find(filter).sort({ date: -1 }).toArray();
    return res.json({ items, total: items.length });
  } catch (err) {
    return next(err);
  }
});

// ---- Budgets (FINANCE_MANAGER + AUDITOR read) -------------------------------
router.get('/budgets', authorizePermission(P.BUDGETS_READ, 'budgets'), async (req, res, next) => {
  try {
    const filter = {};
    if (req.query.fiscalYear) filter.fiscalYear = parseInt(String(req.query.fiscalYear), 10);
    if (req.query.department) filter.department = String(req.query.department);
    const items = await req.db.collection('budgets').find(filter).sort({ fiscalYear: -1, department: 1 }).toArray();
    return res.json({ items, total: items.length });
  } catch (err) {
    return next(err);
  }
});

router.post(
  '/budgets',
  authorizePermission(P.BUDGETS_CREATE, 'budgets'),
  auditAction('CREATE_BUDGET', 'budgets', (_req, res) => res.locals.createdId),
  async (req, res, next) => {
    try {
      const data = createBudgetSchema.parse(req.body);
      const now = new Date();
      const doc = {
        _id: `BUD-${data.fiscalYear}-${data.department}`,
        ...data,
        createdAt: now,
        updatedAt: now,
        createdBy: req.user.id,
        updatedBy: req.user.id,
      };
      await req.db.collection('budgets').insertOne(doc);
      res.locals.createdId = doc._id;
      return res.status(201).json({ item: doc });
    } catch (err) {
      return next(err);
    }
  }
);

router.put(
  '/budgets/:id',
  authorizePermission(P.BUDGETS_UPDATE, 'budgets'),
  auditAction('UPDATE_BUDGET', 'budgets'),
  async (req, res, next) => {
    try {
      const patch = updateBudgetSchema.parse(req.body);
      const result = await req.db.collection('budgets').findOneAndUpdate(
        { _id: req.params.id },
        { $set: { ...patch, updatedAt: new Date(), updatedBy: req.user.id } },
        { returnDocument: 'after' }
      );
      if (!result) return res.status(404).json({ error: 'NOT_FOUND', message: 'Budget not found.' });
      return res.json({ item: result });
    } catch (err) {
      return next(err);
    }
  }
);

// ---- Expenses ---------------------------------------------------------------
router.get('/expenses', authorizePermission(P.EXPENSES_READ, 'expenses'), async (req, res, next) => {
  try {
    const filter = {};
    if (req.query.department) filter.department = String(req.query.department);
    if (req.query.status) filter.status = String(req.query.status);
    const items = await req.db.collection('expenses').find(filter).sort({ date: -1 }).toArray();
    return res.json({ items, total: items.length });
  } catch (err) {
    return next(err);
  }
});

router.post(
  '/expenses',
  authorizePermission(P.EXPENSES_CREATE, 'expenses'),
  auditAction('CREATE_EXPENSE', 'expenses', (_req, res) => res.locals.createdId),
  async (req, res, next) => {
    try {
      const data = createExpenseSchema.parse(req.body);
      const now = new Date();
      const doc = {
        _id: genId('EXP'),
        department: data.department,
        category: data.category,
        amount: data.amount,
        currency: data.currency,
        date: data.date || now,
        description: data.description || '',
        status: 'submitted',
        createdAt: now,
        updatedAt: now,
        createdBy: req.user.id,
        updatedBy: req.user.id,
      };
      await req.db.collection('expenses').insertOne(doc);
      res.locals.createdId = doc._id;
      return res.status(201).json({ item: doc });
    } catch (err) {
      return next(err);
    }
  }
);

router.put(
  '/expenses/:id',
  authorizePermission(P.EXPENSES_UPDATE, 'expenses'),
  auditAction('UPDATE_EXPENSE', 'expenses'),
  async (req, res, next) => {
    try {
      const patch = updateExpenseSchema.parse(req.body);
      const result = await req.db.collection('expenses').findOneAndUpdate(
        { _id: req.params.id },
        { $set: { ...patch, updatedAt: new Date(), updatedBy: req.user.id } },
        { returnDocument: 'after' }
      );
      if (!result) return res.status(404).json({ error: 'NOT_FOUND', message: 'Expense not found.' });
      return res.json({ item: result });
    } catch (err) {
      return next(err);
    }
  }
);

// ---- Finance Summary --------------------------------------------------------
router.get('/summary', authorizePermission(P.INVOICES_READ, 'invoices'), async (req, res, next) => {
  try {
    const invoicesByStatus = await req.db.collection('invoices').aggregate([
      { $group: { _id: '$status', count: { $sum: 1 }, total: { $sum: '$amount' } } },
    ]).toArray();
    const txByType = await req.db.collection('transactions').aggregate([
      { $group: { _id: '$type', count: { $sum: 1 }, total: { $sum: '$amount' } } },
    ]).toArray();
    return res.json({ invoicesByStatus, txByType });
  } catch (err) {
    return next(err);
  }
});

module.exports = router;
