'use strict';
const express = require('express');
const crypto = require('crypto');
const { P } = require('../security/permissions');
const { authorizePermission, auditAction } = require('../middleware/security');
const {
  createSupplierSchema,
  updateSupplierSchema,
  createInventorySchema,
  updateInventorySchema,
  createStockMovementSchema,
  createPurchaseOrderSchema,
  updatePurchaseOrderSchema,
  createDeliverySchema,
  updateDeliverySchema,
} = require('../validators/schemas');

const router = express.Router();
const genId = (prefix) => `${prefix}${crypto.randomInt(10000, 99999)}`;

// ---- Suppliers --------------------------------------------------------------
router.get('/suppliers', authorizePermission(P.SUPPLIERS_READ, 'suppliers'), async (req, res, next) => {
  try {
    const filter = req.query.status ? { status: String(req.query.status) } : {};
    const items = await req.db.collection('suppliers').find(filter).sort({ _id: 1 }).toArray();
    return res.json({ items, total: items.length });
  } catch (err) {
    return next(err);
  }
});

router.post(
  '/suppliers',
  authorizePermission(P.SUPPLIERS_CREATE, 'suppliers'),
  auditAction('CREATE_SUPPLIER', 'suppliers', (_req, res) => res.locals.createdId),
  async (req, res, next) => {
    try {
      const data = createSupplierSchema.parse(req.body);
      const now = new Date();
      const doc = {
        _id: data._id || genId('SUP'),
        ...data,
        contactEmail: data.contactEmail.toLowerCase(),
        createdAt: now,
        updatedAt: now,
        createdBy: req.user.id,
        updatedBy: req.user.id,
      };
      await req.db.collection('suppliers').insertOne(doc);
      res.locals.createdId = doc._id;
      return res.status(201).json({ item: doc });
    } catch (err) {
      return next(err);
    }
  }
);

router.put(
  '/suppliers/:id',
  authorizePermission(P.SUPPLIERS_UPDATE, 'suppliers'),
  auditAction('UPDATE_SUPPLIER', 'suppliers'),
  async (req, res, next) => {
    try {
      const patch = updateSupplierSchema.parse(req.body);
      const result = await req.db.collection('suppliers').findOneAndUpdate(
        { _id: req.params.id },
        { $set: { ...patch, updatedAt: new Date(), updatedBy: req.user.id } },
        { returnDocument: 'after' }
      );
      if (!result) return res.status(404).json({ error: 'NOT_FOUND', message: 'Supplier not found.' });
      return res.json({ item: result });
    } catch (err) {
      return next(err);
    }
  }
);

// ---- Inventory --------------------------------------------------------------
router.get('/inventory', authorizePermission(P.INVENTORY_READ, 'inventory'), async (req, res, next) => {
  try {
    const filter = {};
    if (req.query.warehouse) filter.warehouse = String(req.query.warehouse);
    if (req.query.category) filter.category = String(req.query.category);
    const items = await req.db.collection('inventory').find(filter).sort({ _id: 1 }).toArray();
    const lowStock = items.filter((i) => i.quantity <= i.minimumQuantity).length;
    return res.json({ items, total: items.length, lowStock });
  } catch (err) {
    return next(err);
  }
});

router.post(
  '/inventory',
  authorizePermission(P.INVENTORY_CREATE, 'inventory'),
  auditAction('CREATE_INVENTORY', 'inventory', (_req, res) => res.locals.createdId),
  async (req, res, next) => {
    try {
      const data = createInventorySchema.parse(req.body);
      const now = new Date();
      const doc = {
        _id: data._id || genId('STK'),
        ...data,
        supplierId: data.supplierId ?? null,
        createdAt: now,
        updatedAt: now,
        createdBy: req.user.id,
        updatedBy: req.user.id,
      };
      await req.db.collection('inventory').insertOne(doc);
      res.locals.createdId = doc._id;
      return res.status(201).json({ item: doc });
    } catch (err) {
      return next(err);
    }
  }
);

router.put(
  '/inventory/:id',
  authorizePermission(P.INVENTORY_UPDATE, 'inventory'),
  auditAction('UPDATE_INVENTORY', 'inventory'),
  async (req, res, next) => {
    try {
      const patch = updateInventorySchema.parse(req.body);
      const result = await req.db.collection('inventory').findOneAndUpdate(
        { _id: req.params.id },
        { $set: { ...patch, updatedAt: new Date(), updatedBy: req.user.id } },
        { returnDocument: 'after' }
      );
      if (!result) return res.status(404).json({ error: 'NOT_FOUND', message: 'Inventory item not found.' });
      return res.json({ item: result });
    } catch (err) {
      return next(err);
    }
  }
);

// ---- Stock Movements --------------------------------------------------------
router.get('/stock-movements', authorizePermission(P.STOCK_MOVEMENTS_READ, 'stock_movements'), async (req, res, next) => {
  try {
    const filter = req.query.itemId ? { itemId: String(req.query.itemId) } : {};
    const items = await req.db.collection('stock_movements').find(filter).sort({ date: -1 }).limit(100).toArray();
    return res.json({ items, total: items.length });
  } catch (err) {
    return next(err);
  }
});

router.post(
  '/stock-movements',
  authorizePermission(P.STOCK_MOVEMENTS_CREATE, 'stock_movements'),
  auditAction('CREATE_STOCK_MOVEMENT', 'stock_movements', (_req, res) => res.locals.createdId),
  async (req, res, next) => {
    try {
      const data = createStockMovementSchema.parse(req.body);
      const item = await req.db.collection('inventory').findOne({ _id: data.itemId });
      if (!item) return res.status(404).json({ error: 'NOT_FOUND', message: 'Inventory item not found.' });

      const delta = data.type === 'out' ? -Math.abs(data.quantity) : data.quantity;
      const newQty = Math.max(0, item.quantity + delta);
      const now = new Date();
      const doc = {
        _id: genId('MOV'),
        itemId: data.itemId,
        type: data.type,
        quantity: data.quantity,
        reason: data.reason || '',
        reference: data.reference ?? null,
        date: data.date || now,
        createdAt: now,
        updatedAt: now,
        createdBy: req.user.id,
        updatedBy: req.user.id,
      };
      await req.db.collection('stock_movements').insertOne(doc);
      await req.db.collection('inventory').updateOne(
        { _id: data.itemId },
        { $set: { quantity: newQty, updatedAt: now, updatedBy: req.user.id } }
      );
      res.locals.createdId = doc._id;
      return res.status(201).json({ item: doc, updatedInventoryQuantity: newQty });
    } catch (err) {
      return next(err);
    }
  }
);

// ---- Purchase Orders --------------------------------------------------------
router.get('/purchase-orders', authorizePermission(P.PURCHASE_ORDERS_READ, 'purchase_orders'), async (req, res, next) => {
  try {
    const filter = req.query.status ? { status: String(req.query.status) } : {};
    const items = await req.db.collection('purchase_orders').find(filter).sort({ createdAt: -1 }).toArray();
    return res.json({ items, total: items.length });
  } catch (err) {
    return next(err);
  }
});

router.post(
  '/purchase-orders',
  authorizePermission(P.PURCHASE_ORDERS_CREATE, 'purchase_orders'),
  auditAction('CREATE_PURCHASE_ORDER', 'purchase_orders', (_req, res) => res.locals.createdId),
  async (req, res, next) => {
    try {
      const data = createPurchaseOrderSchema.parse(req.body);
      const totalAmount = data.items.reduce((sum, it) => sum + it.quantity * it.unitPrice, 0);
      const now = new Date();
      const doc = {
        _id: genId('PO'),
        supplierId: data.supplierId,
        items: data.items,
        totalAmount,
        currency: data.currency,
        status: data.status,
        expectedDate: data.expectedDate ?? null,
        createdAt: now,
        updatedAt: now,
        createdBy: req.user.id,
        updatedBy: req.user.id,
      };
      await req.db.collection('purchase_orders').insertOne(doc);
      res.locals.createdId = doc._id;
      return res.status(201).json({ item: doc });
    } catch (err) {
      return next(err);
    }
  }
);

router.put(
  '/purchase-orders/:id',
  authorizePermission(P.PURCHASE_ORDERS_UPDATE, 'purchase_orders'),
  auditAction('UPDATE_PURCHASE_ORDER', 'purchase_orders'),
  async (req, res, next) => {
    try {
      const patch = updatePurchaseOrderSchema.parse(req.body);
      const result = await req.db.collection('purchase_orders').findOneAndUpdate(
        { _id: req.params.id },
        { $set: { ...patch, updatedAt: new Date(), updatedBy: req.user.id } },
        { returnDocument: 'after' }
      );
      if (!result) return res.status(404).json({ error: 'NOT_FOUND', message: 'Purchase order not found.' });
      return res.json({ item: result });
    } catch (err) {
      return next(err);
    }
  }
);

router.delete(
  '/purchase-orders/:id',
  authorizePermission(P.PURCHASE_ORDERS_DELETE, 'purchase_orders'),
  auditAction('DELETE_PURCHASE_ORDER', 'purchase_orders'),
  async (req, res, next) => {
    try {
      const existing = await req.db.collection('purchase_orders').findOne({ _id: req.params.id });
      if (!existing) return res.status(404).json({ error: 'NOT_FOUND', message: 'Purchase order not found.' });
      if (existing.status !== 'draft') {
        return res.status(400).json({ error: 'CANNOT_DELETE', message: 'Only draft purchase orders can be deleted.' });
      }
      await req.db.collection('purchase_orders').deleteOne({ _id: req.params.id });
      return res.json({ deleted: true, id: req.params.id });
    } catch (err) {
      return next(err);
    }
  }
);

// ---- Deliveries -------------------------------------------------------------
router.get('/deliveries', authorizePermission(P.DELIVERIES_READ, 'deliveries'), async (req, res, next) => {
  try {
    const filter = req.query.status ? { status: String(req.query.status) } : {};
    const items = await req.db.collection('deliveries').find(filter).sort({ scheduledDate: -1 }).toArray();
    return res.json({ items, total: items.length });
  } catch (err) {
    return next(err);
  }
});

router.post(
  '/deliveries',
  authorizePermission(P.DELIVERIES_CREATE, 'deliveries'),
  auditAction('CREATE_DELIVERY', 'deliveries', (_req, res) => res.locals.createdId),
  async (req, res, next) => {
    try {
      const data = createDeliverySchema.parse(req.body);
      const now = new Date();
      const doc = {
        _id: genId('DLV'),
        ...data,
        deliveredDate: data.deliveredDate ?? null,
        trackingNumber: data.trackingNumber || `TRK-${crypto.randomInt(100000, 999999)}`,
        createdAt: now,
        updatedAt: now,
        createdBy: req.user.id,
        updatedBy: req.user.id,
      };
      await req.db.collection('deliveries').insertOne(doc);
      res.locals.createdId = doc._id;
      return res.status(201).json({ item: doc });
    } catch (err) {
      return next(err);
    }
  }
);

router.put(
  '/deliveries/:id',
  authorizePermission(P.DELIVERIES_UPDATE, 'deliveries'),
  auditAction('UPDATE_DELIVERY', 'deliveries'),
  async (req, res, next) => {
    try {
      const patch = updateDeliverySchema.parse(req.body);
      if (patch.status === 'delivered' && !patch.deliveredDate) patch.deliveredDate = new Date();
      const result = await req.db.collection('deliveries').findOneAndUpdate(
        { _id: req.params.id },
        { $set: { ...patch, updatedAt: new Date(), updatedBy: req.user.id } },
        { returnDocument: 'after' }
      );
      if (!result) return res.status(404).json({ error: 'NOT_FOUND', message: 'Delivery not found.' });
      return res.json({ item: result });
    } catch (err) {
      return next(err);
    }
  }
);

module.exports = router;
