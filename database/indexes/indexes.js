// =============================================================================
// Lunflow SecureData — Indexes (run as root during init, or by lf_dba later)
// =============================================================================
const DB_NAME = process.env.MONGO_DB || 'lunflow_securedata';
const target = db.getSiblingDB(DB_NAME);
const RETENTION_DAYS = parseInt(process.env.AUDIT_RETENTION_DAYS || '365', 10);

const indexes = {
  app_users: [
    [{ email: 1 }, { unique: true, name: 'uniq_email' }],
    [{ employeeId: 1 }, { name: 'by_employee', sparse: true }],
    [{ role: 1, isActive: 1 }, { name: 'by_role_active' }],
  ],
  security_events: [
    // Retention policy: events expire automatically after N days (TTL monitor runs
    // inside mongod — no application identity needs `remove`).
    [{ timestamp: 1 }, { name: 'ttl_retention', expireAfterSeconds: RETENTION_DAYS * 24 * 3600 }],
    [{ status: 1, timestamp: -1 }, { name: 'by_status_time' }],
    [{ userId: 1, timestamp: -1 }, { name: 'by_user_time' }],
    [{ department: 1, timestamp: -1 }, { name: 'by_department_time' }],
    [{ action: 1, status: 1 }, { name: 'by_action_status' }],
  ],
  employees: [
    [{ email: 1 }, { unique: true, name: 'uniq_email' }],
    [{ department: 1, status: 1 }, { name: 'by_department_status' }],
    [{ lastName: 1, firstName: 1 }, { name: 'by_name' }],
  ],
  contracts: [[{ employeeId: 1, status: 1 }, { name: 'by_employee_status' }]],
  attendance: [
    [{ employeeId: 1, date: -1 }, { unique: true, name: 'uniq_employee_day' }],
    [{ date: -1 }, { name: 'by_date' }],
  ],
  payroll: [
    [{ employeeId: 1, period: -1 }, { unique: true, name: 'uniq_employee_period' }],
    [{ period: -1, status: 1 }, { name: 'by_period_status' }],
  ],
  invoices: [
    [{ status: 1, dueDate: 1 }, { name: 'by_status_due' }],
    [{ supplierId: 1 }, { name: 'by_supplier' }],
  ],
  transactions: [[{ date: -1 }, { name: 'by_date' }], [{ reference: 1 }, { name: 'by_reference', sparse: true }]],
  budgets: [[{ department: 1, fiscalYear: 1 }, { unique: true, name: 'uniq_department_year' }]],
  expenses: [[{ department: 1, date: -1 }, { name: 'by_department_date' }], [{ status: 1 }, { name: 'by_status' }]],
  suppliers: [[{ name: 1 }, { unique: true, name: 'uniq_name' }], [{ status: 1 }, { name: 'by_status' }]],
  inventory: [[{ sku: 1 }, { unique: true, name: 'uniq_sku' }], [{ warehouse: 1, category: 1 }, { name: 'by_warehouse_category' }]],
  stock_movements: [[{ itemId: 1, date: -1 }, { name: 'by_item_date' }]],
  purchase_orders: [[{ supplierId: 1, status: 1 }, { name: 'by_supplier_status' }]],
  deliveries: [[{ purchaseOrderId: 1 }, { name: 'by_po' }], [{ status: 1, scheduledDate: 1 }, { name: 'by_status_date' }]],
  production_orders: [[{ status: 1, dueDate: 1 }, { name: 'by_status_due' }], [{ supervisorId: 1 }, { name: 'by_supervisor' }]],
  machines: [[{ line: 1, status: 1 }, { name: 'by_line_status' }]],
  production_reports: [[{ productionOrderId: 1, date: -1 }, { name: 'by_order_date' }]],
};

let count = 0;
for (const [coll, list] of Object.entries(indexes)) {
  for (const [keys, options] of list) {
    target.getCollection(coll).createIndex(keys, options);
    count += 1;
  }
}
print(`Indexes ensured: ${count} (security_events retention = ${RETENTION_DAYS} days)`);
