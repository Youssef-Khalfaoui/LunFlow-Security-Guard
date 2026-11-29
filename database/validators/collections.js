// =============================================================================
// Lunflow SecureData — Collections + MongoDB $jsonSchema validators
// Executed by database/init/00-bootstrap.sh as the root init user ONLY.
// Idempotent: drops nothing; creates collections if missing, (re)applies
// validators with collMod otherwise.
// =============================================================================
const DB_NAME = process.env.MONGO_DB || 'lunflow_securedata';
const target = db.getSiblingDB(DB_NAME);

const DEPARTMENTS = ['HR', 'FINANCE', 'LOGISTICS', 'PRODUCTION', 'ADMINISTRATION', 'AUDIT'];
const APP_ROLES = ['SUPER_ADMIN', 'HR_MANAGER', 'HR_AGENT', 'FINANCE_MANAGER', 'ACCOUNTANT',
  'LOGISTICS_MANAGER', 'PRODUCTION_MANAGER', 'AUDITOR', 'EMPLOYEE'];

const str = (extra = {}) => ({ bsonType: 'string', ...extra });
const id = (prefix) => str({ pattern: `^${prefix}[A-Z0-9-]{2,40}$`, description: `identifier starting with ${prefix}` });
const num = (min = 0) => ({ bsonType: ['double', 'int', 'long', 'decimal'], minimum: min });
const int = (min = 0) => ({ bsonType: ['int', 'long'], minimum: min });
const date = { bsonType: 'date' };
const dateOrNull = { bsonType: ['date', 'null'] };
const enumOf = (values) => ({ enum: values });
const email = str({ pattern: '^[^@\\s]+@[^@\\s]+\\.[^@\\s]+$', maxLength: 254 });
const money = { bsonType: ['double', 'int', 'long', 'decimal'], minimum: 0 };
const currency = enumOf(['TND', 'EUR', 'USD']);
const name = str({ minLength: 1, maxLength: 120 });

const schemas = {
  // ---------------------------------------------------------------- admin ---
  app_users: {
    required: ['_id', 'email', 'passwordHash', 'role', 'displayName', 'department', 'isActive', 'tokenVersion', 'createdAt'],
    properties: {
      _id: id('USR'),
      email,
      passwordHash: str({ pattern: '^\\$2[aby]\\$\\d{2}\\$.{53}$', description: 'bcrypt hash only — never a clear password' }),
      role: enumOf(APP_ROLES),
      employeeId: { bsonType: ['string', 'null'], pattern: '^EMP[0-9]{3,6}$' },
      displayName: name,
      department: enumOf(DEPARTMENTS),
      isActive: { bsonType: 'bool' },
      failedLoginAttempts: int(),
      lockUntil: dateOrNull,
      tokenVersion: int(),
      lastLoginAt: dateOrNull,
      passwordChangedAt: dateOrNull,
      createdAt: date,
      updatedAt: date,
      createdBy: { bsonType: ['string', 'null'] },
    },
  },
  application_roles: {
    required: ['_id', 'label', 'department', 'mongoIdentity', 'permissions'],
    properties: {
      _id: enumOf(APP_ROLES),
      label: name,
      description: str({ maxLength: 500 }),
      department: enumOf(DEPARTMENTS.concat(['ALL'])),
      mongoIdentity: str({ pattern: '^lf_[a-z_]+$' }),
      permissions: { bsonType: 'array', items: str({ pattern: '^[A-Z_]+$' }), uniqueItems: true },
      createdAt: date,
      updatedAt: date,
    },
  },
  security_events: {
    required: ['action', 'resource', 'status', 'reason', 'timestamp'],
    properties: {
      _id: { bsonType: 'objectId' },
      userId: { bsonType: ['string', 'null'] },
      username: { bsonType: ['string', 'null'], maxLength: 254 },
      role: { bsonType: ['string', 'null'] },
      department: { bsonType: ['string', 'null'] },
      action: str({ pattern: '^[A-Z_]+$', maxLength: 64 }),
      resource: str({ maxLength: 64 }),
      resourceId: { bsonType: ['string', 'null'], maxLength: 64 },
      status: enumOf(['SUCCESS', 'DENIED', 'FAILURE']),
      reason: str({ maxLength: 120 }),
      requiredPermission: { bsonType: ['string', 'null'] },
      method: { bsonType: ['string', 'null'] },
      path: { bsonType: ['string', 'null'], maxLength: 300 },
      ipAddress: { bsonType: ['string', 'null'], maxLength: 64 },
      userAgent: { bsonType: ['string', 'null'], maxLength: 300 },
      mongoIdentity: { bsonType: ['string', 'null'] },
      timestamp: date,
    },
  },
  // ------------------------------------------------------------------- HR ---
  employees: {
    required: ['_id', 'firstName', 'lastName', 'email', 'department', 'position', 'salary', 'status', 'hireDate', 'createdAt'],
    properties: {
      _id: str({ pattern: '^EMP[0-9]{3,6}$' }),
      firstName: name, lastName: name, email,
      phone: str({ pattern: '^\\+?[0-9 ]{8,20}$' }),
      birthDate: date,
      address: str({ maxLength: 200 }),
      department: enumOf(DEPARTMENTS),
      position: name,
      managerId: { bsonType: ['string', 'null'], pattern: '^EMP[0-9]{3,6}$' },
      salary: { bsonType: ['double', 'int', 'long', 'decimal'], minimum: 0, maximum: 100000 },
      status: enumOf(['active', 'on_leave', 'terminated']),
      hireDate: date,
      createdAt: date, updatedAt: date,
      createdBy: { bsonType: ['string', 'null'] }, updatedBy: { bsonType: ['string', 'null'] },
    },
  },
  contracts: {
    required: ['_id', 'employeeId', 'type', 'startDate', 'baseSalary', 'weeklyHours', 'status', 'createdAt'],
    properties: {
      _id: id('CTR'), employeeId: str({ pattern: '^EMP[0-9]{3,6}$' }),
      type: enumOf(['CDI', 'CDD', 'STAGE', 'FREELANCE']),
      startDate: date, endDate: dateOrNull,
      baseSalary: money, weeklyHours: { bsonType: ['int', 'double'], minimum: 1, maximum: 60 },
      status: enumOf(['active', 'expired', 'terminated']),
      notes: str({ maxLength: 500 }),
      createdAt: date, updatedAt: date,
      createdBy: { bsonType: ['string', 'null'] }, updatedBy: { bsonType: ['string', 'null'] },
    },
  },
  attendance: {
    required: ['_id', 'employeeId', 'date', 'status', 'createdAt'],
    properties: {
      _id: id('ATT'), employeeId: str({ pattern: '^EMP[0-9]{3,6}$' }), date,
      checkIn: { bsonType: ['string', 'null'], pattern: '^([01][0-9]|2[0-3]):[0-5][0-9]$' },
      checkOut: { bsonType: ['string', 'null'], pattern: '^([01][0-9]|2[0-3]):[0-5][0-9]$' },
      status: enumOf(['present', 'absent', 'late', 'remote', 'leave']),
      hoursWorked: { bsonType: ['double', 'int'], minimum: 0, maximum: 24 },
      createdAt: date, updatedAt: date,
      createdBy: { bsonType: ['string', 'null'] }, updatedBy: { bsonType: ['string', 'null'] },
    },
  },
  payroll: {
    required: ['_id', 'employeeId', 'period', 'grossSalary', 'deductions', 'netSalary', 'status', 'createdAt'],
    properties: {
      _id: id('PAY'), employeeId: str({ pattern: '^EMP[0-9]{3,6}$' }),
      period: str({ pattern: '^20[0-9]{2}-(0[1-9]|1[0-2])$' }),
      grossSalary: money, bonuses: money, deductions: money, netSalary: money,
      status: enumOf(['draft', 'validated', 'paid']), paidAt: dateOrNull,
      createdAt: date, updatedAt: date,
      createdBy: { bsonType: ['string', 'null'] }, updatedBy: { bsonType: ['string', 'null'] },
    },
  },
  // -------------------------------------------------------------- FINANCE ---
  invoices: {
    required: ['_id', 'supplierId', 'amount', 'currency', 'status', 'issueDate', 'createdAt'],
    properties: {
      _id: id('INV'), supplierId: str({ pattern: '^SUP[0-9]{3,6}$' }),
      description: str({ maxLength: 300 }), amount: money, currency,
      issueDate: date, dueDate: dateOrNull,
      status: enumOf(['draft', 'pending', 'approved', 'paid', 'cancelled']),
      approvedBy: { bsonType: ['string', 'null'] },
      createdAt: date, updatedAt: date,
      createdBy: { bsonType: ['string', 'null'] }, updatedBy: { bsonType: ['string', 'null'] },
    },
  },
  transactions: {
    required: ['_id', 'type', 'amount', 'currency', 'accountCode', 'date', 'createdAt'],
    properties: {
      _id: id('TRX'), type: enumOf(['debit', 'credit']), amount: money, currency,
      accountCode: str({ pattern: '^[0-9]{3,8}$' }),
      reference: { bsonType: ['string', 'null'] }, description: str({ maxLength: 300 }),
      date, createdAt: date,
    },
  },
  budgets: {
    required: ['_id', 'department', 'fiscalYear', 'allocated', 'spent', 'currency', 'status', 'createdAt'],
    properties: {
      _id: id('BUD'), department: enumOf(DEPARTMENTS),
      fiscalYear: { bsonType: ['int', 'long'], minimum: 2020, maximum: 2100 },
      allocated: money, spent: money, currency,
      status: enumOf(['draft', 'approved', 'closed']),
      createdAt: date, updatedAt: date,
      createdBy: { bsonType: ['string', 'null'] }, updatedBy: { bsonType: ['string', 'null'] },
    },
  },
  expenses: {
    required: ['_id', 'department', 'category', 'amount', 'currency', 'date', 'status', 'createdAt'],
    properties: {
      _id: id('EXP'), department: enumOf(DEPARTMENTS),
      category: enumOf(['travel', 'equipment', 'software', 'training', 'maintenance', 'office', 'other']),
      amount: money, currency, date, description: str({ maxLength: 300 }),
      status: enumOf(['submitted', 'approved', 'rejected', 'reimbursed']),
      createdAt: date, updatedAt: date,
      createdBy: { bsonType: ['string', 'null'] }, updatedBy: { bsonType: ['string', 'null'] },
    },
  },
  // ------------------------------------------------------------ LOGISTICS ---
  suppliers: {
    required: ['_id', 'name', 'category', 'contactEmail', 'country', 'status', 'createdAt'],
    properties: {
      _id: str({ pattern: '^SUP[0-9]{3,6}$' }), name, category: name, contactEmail: email,
      phone: str({ pattern: '^\\+?[0-9 ]{8,20}$' }), country: name, city: name,
      rating: { bsonType: ['int', 'double'], minimum: 1, maximum: 5 },
      status: enumOf(['active', 'suspended']),
      createdAt: date, updatedAt: date,
      createdBy: { bsonType: ['string', 'null'] }, updatedBy: { bsonType: ['string', 'null'] },
    },
  },
  inventory: {
    required: ['_id', 'productName', 'sku', 'category', 'quantity', 'unit', 'minimumQuantity', 'warehouse', 'createdAt'],
    properties: {
      _id: id('STK'), productName: name, sku: str({ pattern: '^[A-Z0-9-]{3,30}$' }),
      category: enumOf(['raw_material', 'component', 'finished_good', 'consumable']),
      quantity: num(0), unit: enumOf(['kg', 'pcs', 'l', 'm', 'box']), minimumQuantity: num(0),
      warehouse: name, unitCost: money,
      supplierId: { bsonType: ['string', 'null'], pattern: '^SUP[0-9]{3,6}$' },
      createdAt: date, updatedAt: date,
      createdBy: { bsonType: ['string', 'null'] }, updatedBy: { bsonType: ['string', 'null'] },
    },
  },
  stock_movements: {
    required: ['_id', 'itemId', 'type', 'quantity', 'date', 'createdAt'],
    properties: {
      _id: id('MOV'), itemId: id('STK'), type: enumOf(['in', 'out', 'adjustment', 'transfer']),
      quantity: { bsonType: ['double', 'int', 'long'] }, reason: str({ maxLength: 300 }),
      reference: { bsonType: ['string', 'null'] }, date,
      createdAt: date, updatedAt: date,
      createdBy: { bsonType: ['string', 'null'] }, updatedBy: { bsonType: ['string', 'null'] },
    },
  },
  purchase_orders: {
    required: ['_id', 'supplierId', 'items', 'totalAmount', 'currency', 'status', 'createdAt'],
    properties: {
      _id: id('PO'), supplierId: str({ pattern: '^SUP[0-9]{3,6}$' }),
      items: {
        bsonType: 'array', minItems: 1,
        items: {
          bsonType: 'object', required: ['itemId', 'quantity', 'unitPrice'], additionalProperties: false,
          properties: { itemId: id('STK'), quantity: num(0), unitPrice: money },
        },
      },
      totalAmount: money, currency,
      status: enumOf(['draft', 'sent', 'confirmed', 'received', 'cancelled']),
      expectedDate: dateOrNull,
      createdAt: date, updatedAt: date,
      createdBy: { bsonType: ['string', 'null'] }, updatedBy: { bsonType: ['string', 'null'] },
    },
  },
  deliveries: {
    required: ['_id', 'purchaseOrderId', 'supplierId', 'status', 'scheduledDate', 'createdAt'],
    properties: {
      _id: id('DLV'), purchaseOrderId: id('PO'), supplierId: str({ pattern: '^SUP[0-9]{3,6}$' }),
      status: enumOf(['scheduled', 'in_transit', 'delivered', 'delayed']),
      scheduledDate: date, deliveredDate: dateOrNull, carrier: name,
      trackingNumber: str({ maxLength: 60 }),
      createdAt: date, updatedAt: date,
      createdBy: { bsonType: ['string', 'null'] }, updatedBy: { bsonType: ['string', 'null'] },
    },
  },
  // ----------------------------------------------------------- PRODUCTION ---
  production_orders: {
    required: ['_id', 'productName', 'quantity', 'status', 'priority', 'supervisorId', 'createdAt'],
    properties: {
      _id: id('PROD'), productName: name, quantity: num(1), unit: enumOf(['pcs', 'kg', 'l', 'box']),
      status: enumOf(['planned', 'in_progress', 'completed', 'on_hold', 'cancelled']),
      priority: enumOf(['low', 'normal', 'high']),
      supervisorId: str({ pattern: '^EMP[0-9]{3,6}$' }),
      machineId: { bsonType: ['string', 'null'], pattern: '^MCH[0-9A-Z-]{2,20}$' },
      startDate: dateOrNull, dueDate: dateOrNull,
      createdAt: date, updatedAt: date,
      createdBy: { bsonType: ['string', 'null'] }, updatedBy: { bsonType: ['string', 'null'] },
    },
  },
  machines: {
    required: ['_id', 'name', 'type', 'line', 'status', 'createdAt'],
    properties: {
      _id: id('MCH'), name, type: name, line: name,
      status: enumOf(['operational', 'maintenance', 'down']),
      capacityPerHour: num(0), lastMaintenance: dateOrNull, nextMaintenance: dateOrNull,
      createdAt: date, updatedAt: date,
    },
  },
  production_reports: {
    required: ['_id', 'productionOrderId', 'date', 'producedQuantity', 'defectiveQuantity', 'createdAt'],
    properties: {
      _id: id('RPT'), productionOrderId: id('PROD'),
      machineId: { bsonType: ['string', 'null'], pattern: '^MCH[0-9A-Z-]{2,20}$' },
      date, producedQuantity: num(0), defectiveQuantity: num(0),
      downtimeMinutes: num(0), notes: str({ maxLength: 500 }),
      createdAt: date, createdBy: { bsonType: ['string', 'null'] },
    },
  },
};

const existing = new Set(target.getCollectionNames());
for (const [coll, s] of Object.entries(schemas)) {
  const validator = {
    $jsonSchema: {
      bsonType: 'object',
      required: s.required,
      additionalProperties: false,
      properties: s.properties,
    },
  };
  if (existing.has(coll)) {
    target.runCommand({ collMod: coll, validator, validationLevel: 'strict', validationAction: 'error' });
    print(`  ~ validator updated: ${coll}`);
  } else {
    target.createCollection(coll, { validator, validationLevel: 'strict', validationAction: 'error' });
    print(`  + collection created: ${coll}`);
  }
}

// -----------------------------------------------------------------------------
// View: employees_directory — physically excludes confidential HR fields.
// The auditor and self-service identities are granted `find` on this view ONLY,
// never on the `employees` source collection.
// -----------------------------------------------------------------------------
if (!existing.has('employees_directory')) {
  target.createView('employees_directory', 'employees', [
    { $project: { firstName: 1, lastName: 1, email: 1, department: 1, position: 1, managerId: 1, status: 1, hireDate: 1 } },
  ]);
  print('  + view created: employees_directory (no salary / phone / address / birthDate)');
}
print(`Collections ready in ${DB_NAME}: ${target.getCollectionNames().length}`);
