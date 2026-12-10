const t = db.getSiblingDB(process.env.MONGO_DB || 'lunflow_securedata');
const now = new Date();
const roles = [
  {
    "_id": "SUPER_ADMIN",
    "label": "Super Administrator / DBA",
    "description": "Manages application accounts and role assignments, reads audit logs and inspects MongoDB security. No access to business data (separation of duties).",
    "department": "ADMINISTRATION",
    "mongoIdentity": "lf_app_admin",
    "permissions": [
      "USERS_READ",
      "USERS_MANAGE",
      "ROLES_READ",
      "ROLES_MANAGE",
      "AUDIT_READ",
      "DB_SECURITY_READ"
    ]
  },
  {
    "_id": "HR_MANAGER",
    "label": "HR Manager",
    "description": "Full HR management: employees (incl. salaries & removal), contracts, payroll; consults attendance.",
    "department": "HR",
    "mongoIdentity": "lf_hr_manager",
    "permissions": [
      "EMPLOYEES_READ",
      "EMPLOYEES_READ_SENSITIVE",
      "EMPLOYEES_CREATE",
      "EMPLOYEES_UPDATE",
      "EMPLOYEES_UPDATE_SENSITIVE",
      "EMPLOYEES_DELETE",
      "CONTRACTS_READ",
      "CONTRACTS_CREATE",
      "CONTRACTS_UPDATE",
      "ATTENDANCE_READ",
      "PAYROLL_READ",
      "PAYROLL_CREATE",
      "PAYROLL_UPDATE",
      "HR_REPORTS"
    ]
  },
  {
    "_id": "HR_AGENT",
    "label": "HR Agent",
    "description": "Creates/updates ordinary employee data and attendance; reads contracts. No salaries, no payroll.",
    "department": "HR",
    "mongoIdentity": "lf_hr_agent",
    "permissions": [
      "EMPLOYEES_READ",
      "EMPLOYEES_CREATE",
      "EMPLOYEES_UPDATE",
      "CONTRACTS_READ",
      "ATTENDANCE_READ",
      "ATTENDANCE_CREATE",
      "ATTENDANCE_UPDATE"
    ]
  },
  {
    "_id": "FINANCE_MANAGER",
    "label": "Finance Manager",
    "description": "Invoices (incl. approval and deletion of drafts), budgets, expenses; reads transactions.",
    "department": "FINANCE",
    "mongoIdentity": "lf_finance_manager",
    "permissions": [
      "INVOICES_READ",
      "INVOICES_CREATE",
      "INVOICES_UPDATE",
      "INVOICES_APPROVE",
      "INVOICES_DELETE",
      "TRANSACTIONS_READ",
      "BUDGETS_READ",
      "BUDGETS_CREATE",
      "BUDGETS_UPDATE",
      "EXPENSES_READ",
      "EXPENSES_CREATE",
      "EXPENSES_UPDATE",
      "FINANCE_REPORTS"
    ]
  },
  {
    "_id": "ACCOUNTANT",
    "label": "Accountant",
    "description": "Registers invoices and expenses, limited invoice status changes, reads transactions. No budgets.",
    "department": "FINANCE",
    "mongoIdentity": "lf_accountant",
    "permissions": [
      "INVOICES_READ",
      "INVOICES_CREATE",
      "INVOICES_UPDATE_STATUS",
      "TRANSACTIONS_READ",
      "EXPENSES_READ",
      "EXPENSES_CREATE"
    ]
  },
  {
    "_id": "LOGISTICS_MANAGER",
    "label": "Logistics Manager",
    "description": "Suppliers, inventory, stock movements, purchase orders and deliveries.",
    "department": "LOGISTICS",
    "mongoIdentity": "lf_logistics",
    "permissions": [
      "SUPPLIERS_READ",
      "SUPPLIERS_CREATE",
      "SUPPLIERS_UPDATE",
      "INVENTORY_READ",
      "INVENTORY_CREATE",
      "INVENTORY_UPDATE",
      "STOCK_MOVEMENTS_READ",
      "STOCK_MOVEMENTS_CREATE",
      "STOCK_MOVEMENTS_UPDATE",
      "PURCHASE_ORDERS_READ",
      "PURCHASE_ORDERS_CREATE",
      "PURCHASE_ORDERS_UPDATE",
      "PURCHASE_ORDERS_DELETE",
      "DELIVERIES_READ",
      "DELIVERIES_CREATE",
      "DELIVERIES_UPDATE",
      "LOGISTICS_REPORTS"
    ]
  },
  {
    "_id": "PRODUCTION_MANAGER",
    "label": "Production Manager",
    "description": "Production orders and reports; consults machines.",
    "department": "PRODUCTION",
    "mongoIdentity": "lf_production",
    "permissions": [
      "PRODUCTION_ORDERS_READ",
      "PRODUCTION_ORDERS_CREATE",
      "PRODUCTION_ORDERS_UPDATE",
      "MACHINES_READ",
      "PRODUCTION_REPORTS_READ",
      "PRODUCTION_REPORTS_CREATE"
    ]
  },
  {
    "_id": "AUDITOR",
    "label": "Auditor",
    "description": "Read-only on explicitly authorized business data and security events. Cannot modify anything.",
    "department": "AUDIT",
    "mongoIdentity": "lf_auditor",
    "permissions": [
      "EMPLOYEES_DIRECTORY_READ",
      "INVOICES_READ",
      "TRANSACTIONS_READ",
      "BUDGETS_READ",
      "EXPENSES_READ",
      "SUPPLIERS_READ",
      "INVENTORY_READ",
      "STOCK_MOVEMENTS_READ",
      "PURCHASE_ORDERS_READ",
      "DELIVERIES_READ",
      "PRODUCTION_ORDERS_READ",
      "MACHINES_READ",
      "PRODUCTION_REPORTS_READ",
      "AUDIT_READ"
    ]
  },
  {
    "_id": "EMPLOYEE",
    "label": "Employee (self-service)",
    "description": "Consults own profile, own attendance and own payslips only (ownership enforced by the API).",
    "department": "ALL",
    "mongoIdentity": "lf_self_service",
    "permissions": [
      "SELF_PROFILE_READ",
      "SELF_ATTENDANCE_READ",
      "SELF_PAYROLL_READ"
    ]
  }
];
t.application_roles.deleteMany({});
t.application_roles.insertMany(roles.map((r) => ({ ...r, createdAt: now, updatedAt: now })));
print('  + application_roles: ' + roles.length);
