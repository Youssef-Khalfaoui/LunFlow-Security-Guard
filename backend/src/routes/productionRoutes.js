'use strict';
const express = require('express');
const crypto = require('crypto');
const { P } = require('../security/permissions');
const { authorizePermission, auditAction } = require('../middleware/security');
const {
  createProductionOrderSchema,
  updateProductionOrderSchema,
  createProductionReportSchema,
} = require('../validators/schemas');

const router = express.Router();
const genId = (prefix) => `${prefix}${crypto.randomInt(10000, 99999)}`;

// ---- Production Orders ------------------------------------------------------
router.get('/orders', authorizePermission(P.PRODUCTION_ORDERS_READ, 'production_orders'), async (req, res, next) => {
  try {
    const filter = {};
    if (req.query.status) filter.status = String(req.query.status);
    if (req.query.priority) filter.priority = String(req.query.priority);
    const items = await req.db.collection('production_orders').find(filter).sort({ createdAt: -1 }).toArray();
    return res.json({ items, total: items.length });
  } catch (err) {
    return next(err);
  }
});

router.post(
  '/orders',
  authorizePermission(P.PRODUCTION_ORDERS_CREATE, 'production_orders'),
  auditAction('CREATE_PRODUCTION_ORDER', 'production_orders', (_req, res) => res.locals.createdId),
  async (req, res, next) => {
    try {
      const data = createProductionOrderSchema.parse(req.body);
      const now = new Date();
      const doc = {
        _id: data._id || genId('PROD'),
        productName: data.productName,
        quantity: data.quantity,
        unit: data.unit,
        status: data.status,
        priority: data.priority,
        supervisorId: data.supervisorId,
        machineId: data.machineId ?? null,
        startDate: data.startDate ?? now,
        dueDate: data.dueDate ?? null,
        createdAt: now,
        updatedAt: now,
        createdBy: req.user.id,
        updatedBy: req.user.id,
      };
      await req.db.collection('production_orders').insertOne(doc);
      res.locals.createdId = doc._id;
      return res.status(201).json({ item: doc });
    } catch (err) {
      return next(err);
    }
  }
);

router.put(
  '/orders/:id',
  authorizePermission(P.PRODUCTION_ORDERS_UPDATE, 'production_orders'),
  auditAction('UPDATE_PRODUCTION_ORDER', 'production_orders'),
  async (req, res, next) => {
    try {
      const patch = updateProductionOrderSchema.parse(req.body);
      const result = await req.db.collection('production_orders').findOneAndUpdate(
        { _id: req.params.id },
        { $set: { ...patch, updatedAt: new Date(), updatedBy: req.user.id } },
        { returnDocument: 'after' }
      );
      if (!result) return res.status(404).json({ error: 'NOT_FOUND', message: 'Production order not found.' });
      return res.json({ item: result });
    } catch (err) {
      return next(err);
    }
  }
);

// ---- Machines (read-only) ---------------------------------------------------
router.get('/machines', authorizePermission(P.MACHINES_READ, 'machines'), async (req, res, next) => {
  try {
    const filter = req.query.status ? { status: String(req.query.status) } : {};
    const items = await req.db.collection('machines').find(filter).sort({ _id: 1 }).toArray();
    return res.json({ items, total: items.length });
  } catch (err) {
    return next(err);
  }
});

// ---- Production Reports -----------------------------------------------------
router.get('/reports', authorizePermission(P.PRODUCTION_REPORTS_READ, 'production_reports'), async (req, res, next) => {
  try {
    const filter = req.query.productionOrderId ? { productionOrderId: String(req.query.productionOrderId) } : {};
    const items = await req.db.collection('production_reports').find(filter).sort({ date: -1 }).toArray();
    return res.json({ items, total: items.length });
  } catch (err) {
    return next(err);
  }
});

router.post(
  '/reports',
  authorizePermission(P.PRODUCTION_REPORTS_CREATE, 'production_reports'),
  auditAction('CREATE_PRODUCTION_REPORT', 'production_reports', (_req, res) => res.locals.createdId),
  async (req, res, next) => {
    try {
      const data = createProductionReportSchema.parse(req.body);
      const now = new Date();
      const doc = {
        _id: genId('RPT'),
        productionOrderId: data.productionOrderId,
        machineId: data.machineId ?? null,
        date: data.date || now,
        producedQuantity: data.producedQuantity,
        defectiveQuantity: data.defectiveQuantity,
        downtimeMinutes: data.downtimeMinutes,
        notes: data.notes || '',
        createdAt: now,
        createdBy: req.user.id,
      };
      await req.db.collection('production_reports').insertOne(doc);
      res.locals.createdId = doc._id;
      return res.status(201).json({ item: doc });
    } catch (err) {
      return next(err);
    }
  }
);

module.exports = router;
