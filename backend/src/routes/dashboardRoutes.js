'use strict';
/**
 * Role-aware Dashboard overview.
 * Only queries collections that the authenticated user's MongoDB identity is
 * authorized to read — never uses a privileged account to assemble metrics.
 */
const express = require('express');
const { P, hasPermission } = require('../security/permissions');

const router = express.Router();

router.get('/overview', async (req, res, next) => {
  try {
    const role = req.user.role;
    const stats = {};
    const tasks = [];

    const count = (key, coll, filter = {}) => {
      tasks.push(
        req.db.collection(coll).countDocuments(filter).then((n) => {
          stats[key] = n;
        })
      );
    };

    if (hasPermission(role, P.EMPLOYEES_READ)) {
      count('employees', 'employees');
      count('contracts', 'contracts');
      count('attendance', 'attendance');
    } else if (hasPermission(role, P.EMPLOYEES_DIRECTORY_READ)) {
      count('employees', 'employees_directory');
    }
    if (hasPermission(role, P.PAYROLL_READ)) count('payrollRecords', 'payroll');

    if (hasPermission(role, P.INVOICES_READ)) {
      count('invoices', 'invoices');
      count('pendingInvoices', 'invoices', { status: 'pending' });
      count('transactions', 'transactions');
      count('expenses', 'expenses');
    }
    if (hasPermission(role, P.BUDGETS_READ)) count('budgets', 'budgets');

    if (hasPermission(role, P.INVENTORY_READ)) {
      count('suppliers', 'suppliers');
      count('inventoryItems', 'inventory');
      count('purchaseOrders', 'purchase_orders');
      count('deliveries', 'deliveries');
    }

    if (hasPermission(role, P.PRODUCTION_ORDERS_READ)) {
      count('productionOrders', 'production_orders');
      count('activeProductionOrders', 'production_orders', { status: 'in_progress' });
      count('machines', 'machines');
      count('productionReports', 'production_reports');
    }

    if (hasPermission(role, P.USERS_READ)) count('appUsers', 'app_users');
    if (hasPermission(role, P.AUDIT_READ)) {
      count('securityEvents', 'security_events');
      count('deniedEvents', 'security_events', { status: 'DENIED' });
    }

    if (role === 'EMPLOYEE' && req.user.employeeId) {
      count('myAttendance', 'attendance', { employeeId: req.user.employeeId });
      count('myPayslips', 'payroll', { employeeId: req.user.employeeId });
    }

    await Promise.all(tasks);

    return res.json({
      user: {
        displayName: req.user.displayName,
        role: req.user.role,
        department: req.user.department,
        employeeId: req.user.employeeId,
        permissionCount: req.user.permissions.length,
      },
      stats,
    });
  } catch (err) {
    return next(err);
  }
});

module.exports = router;
