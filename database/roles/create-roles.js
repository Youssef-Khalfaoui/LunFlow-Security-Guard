// =============================================================================
// Lunflow SecureData — MongoDB NATIVE custom roles (db.createRole)
// Principle of least privilege: explicit {resource, actions} per collection.
// No role below receives readWrite, dbOwner, root or any built-in broad role,
// except lunflowDbaRole (human DBA, defined in the admin database).
// Idempotent: createRole if missing, updateRole otherwise.
// =============================================================================
const DB_NAME = process.env.MONGO_DB || 'lunflow_securedata';
const target = db.getSiblingDB(DB_NAME);
const admin = db.getSiblingDB('admin');

const R = ['find'];
const RI = ['find', 'insert'];
const RIU = ['find', 'insert', 'update'];
const RIUD = ['find', 'insert', 'update', 'remove'];

const on = (collection, actions) => ({ resource: { db: DB_NAME, collection }, actions });
const many = (collections, actions) => collections.map((c) => on(c, actions));

const FINANCE = ['invoices', 'transactions', 'budgets', 'expenses'];
const LOGISTICS = ['suppliers', 'inventory', 'stock_movements', 'purchase_orders', 'deliveries'];
const PRODUCTION = ['production_orders', 'machines', 'production_reports'];

const roles = {
  // ---- technical identities ------------------------------------------------
  authServiceRole: {
    description: 'Login service: read accounts/roles, update login counters only',
    privileges: [on('app_users', ['find', 'update']), on('application_roles', R)],
  },
  auditWriterRole: {
    description: 'Append-only audit logger: INSERT into security_events, no find/update/remove',
    privileges: [on('security_events', ['insert'])],
  },
  appAdminRole: {
    description: 'Application administrator: manage application accounts, read audit, VIEW MongoDB roles/users (no grant)',
    privileges: [
      on('app_users', RIU),
      on('application_roles', R),
      on('security_events', R),
      on('', ['viewRole', 'viewUser', 'listCollections', 'listIndexes']),
    ],
  },
  // ---- HR -------------------------------------------------------------------
  hrManagerRole: {
    description: 'HR manager: employees (C/R/U/D), contracts & payroll (C/R/U); attendance (R)',
    privileges: [on('employees', RIUD), on('contracts', RIU), on('attendance', R), on('payroll', RIU)],
  },
  hrAgentRole: {
    description: 'HR agent: employees (C/R/U), attendance (C/R/U), contracts (R). NO payroll',
    privileges: [on('employees', RIU), on('attendance', RIU), on('contracts', R)],
  },
  // ---- Finance --------------------------------------------------------------
  financeManagerRole: {
    description: 'Finance manager: invoices (C/R/U/D), budgets & expenses (C/R/U), transactions (R)',
    privileges: [on('invoices', RIUD), on('transactions', R), on('budgets', RIU), on('expenses', RIU)],
  },
  accountantRole: {
    description: 'Accountant: invoices (C/R/U), expenses (C/R), transactions (R). NO budgets',
    privileges: [on('invoices', RIU), on('transactions', R), on('expenses', RI)],
  },
  // ---- Logistics ------------------------------------------------------------
  logisticsRole: {
    description: 'Logistics manager: suppliers, inventory, movements, deliveries (C/R/U); purchase orders (C/R/U/D)',
    privileges: [
      ...many(['suppliers', 'inventory', 'stock_movements', 'deliveries'], RIU),
      on('purchase_orders', RIUD),
    ],
  },
  // ---- Production -----------------------------------------------------------
  productionRole: {
    description: 'Production manager: production orders (C/R/U), reports (C/R), machines (R)',
    privileges: [on('production_orders', RIU), on('machines', R), on('production_reports', RI)],
  },
  // ---- Audit ----------------------------------------------------------------
  auditorRole: {
    description: 'Auditor: READ-ONLY on finance, logistics, production, employees_directory view and security_events',
    privileges: [
      ...many(FINANCE, R), ...many(LOGISTICS, R), ...many(PRODUCTION, R),
      on('employees_directory', R),
      on('security_events', R),
    ],
  },
  // ---- Self-service ---------------------------------------------------------
  employeeSelfServiceRole: {
    description: 'Employee self-service: directory view, attendance, payroll (R). Ownership enforced by API',
    privileges: [on('employees_directory', R), on('attendance', R), on('payroll', R)],
  },
};

const existing = new Set(target.runCommand({ rolesInfo: 1, showBuiltinRoles: false }).roles.map((r) => r.role));
for (const [role, def] of Object.entries(roles)) {
  if (existing.has(role)) {
    target.updateRole(role, { privileges: def.privileges, roles: [] });
    print(`  ~ role updated: ${role}`);
  } else {
    target.createRole({ role, privileges: def.privileges, roles: [] });
    print(`  + role created: ${role}  — ${def.description}`);
  }
}

// ---- Human DBA role (admin database) ---------------------------------------
// Manages users, roles, indexes and validators of lunflow_securedata only.
// It can READ business data for maintenance checks but cannot write it.
const dbaRoles = [
  { role: 'userAdmin', db: DB_NAME },
  { role: 'dbAdmin', db: DB_NAME },
  { role: 'read', db: DB_NAME },
];
if (admin.getRole('lunflowDbaRole')) {
  admin.updateRole('lunflowDbaRole', { privileges: [], roles: dbaRoles });
  print('  ~ role updated: admin.lunflowDbaRole');
} else {
  admin.createRole({ role: 'lunflowDbaRole', privileges: [], roles: dbaRoles });
  print('  + role created: admin.lunflowDbaRole — userAdmin + dbAdmin + read on ' + DB_NAME);
}
print(`Custom roles ready: ${Object.keys(roles).length} in ${DB_NAME} + lunflowDbaRole in admin`);
