'use strict';
/**
 * SINGLE SOURCE OF TRUTH for application-level RBAC (layer 2).
 *
 * - ROLES: application roles, their department and the MongoDB identity the
 *   backend uses on their behalf (server-side mapping, never client supplied).
 * - Permissions are fine-grained codes checked by authorizePermission().
 *
 * The MongoDB native roles (layer 1, database/roles/create-roles.js) grant at
 * most the collection actions these permissions need — never more.
 */

const P = Object.freeze({
  // Administration
  USERS_READ: 'USERS_READ',
  USERS_MANAGE: 'USERS_MANAGE',
  ROLES_READ: 'ROLES_READ',
  ROLES_MANAGE: 'ROLES_MANAGE',
  AUDIT_READ: 'AUDIT_READ',
  DB_SECURITY_READ: 'DB_SECURITY_READ',
  // HR
  EMPLOYEES_READ: 'EMPLOYEES_READ',
  EMPLOYEES_READ_SENSITIVE: 'EMPLOYEES_READ_SENSITIVE',
  EMPLOYEES_CREATE: 'EMPLOYEES_CREATE',
  EMPLOYEES_UPDATE: 'EMPLOYEES_UPDATE',
  EMPLOYEES_UPDATE_SENSITIVE: 'EMPLOYEES_UPDATE_SENSITIVE',
  EMPLOYEES_DELETE: 'EMPLOYEES_DELETE',
  EMPLOYEES_DIRECTORY_READ: 'EMPLOYEES_DIRECTORY_READ',
  CONTRACTS_READ: 'CONTRACTS_READ',
  CONTRACTS_CREATE: 'CONTRACTS_CREATE',
  CONTRACTS_UPDATE: 'CONTRACTS_UPDATE',
  ATTENDANCE_READ: 'ATTENDANCE_READ',
  ATTENDANCE_CREATE: 'ATTENDANCE_CREATE',
  ATTENDANCE_UPDATE: 'ATTENDANCE_UPDATE',
  PAYROLL_READ: 'PAYROLL_READ',
  PAYROLL_CREATE: 'PAYROLL_CREATE',
  PAYROLL_UPDATE: 'PAYROLL_UPDATE',
  HR_REPORTS: 'HR_REPORTS',
  // Finance
  INVOICES_READ: 'INVOICES_READ',
  INVOICES_CREATE: 'INVOICES_CREATE',
  INVOICES_UPDATE: 'INVOICES_UPDATE',
  INVOICES_UPDATE_STATUS: 'INVOICES_UPDATE_STATUS',
  INVOICES_APPROVE: 'INVOICES_APPROVE',
  INVOICES_DELETE: 'INVOICES_DELETE',
  TRANSACTIONS_READ: 'TRANSACTIONS_READ',
  BUDGETS_READ: 'BUDGETS_READ',
  BUDGETS_CREATE: 'BUDGETS_CREATE',
  BUDGETS_UPDATE: 'BUDGETS_UPDATE',
  EXPENSES_READ: 'EXPENSES_READ',
  EXPENSES_CREATE: 'EXPENSES_CREATE',
  EXPENSES_UPDATE: 'EXPENSES_UPDATE',
  FINANCE_REPORTS: 'FINANCE_REPORTS',
  // Logistics
  SUPPLIERS_READ: 'SUPPLIERS_READ',
  SUPPLIERS_CREATE: 'SUPPLIERS_CREATE',
  SUPPLIERS_UPDATE: 'SUPPLIERS_UPDATE',
  INVENTORY_READ: 'INVENTORY_READ',
  INVENTORY_CREATE: 'INVENTORY_CREATE',
  INVENTORY_UPDATE: 'INVENTORY_UPDATE',
  STOCK_MOVEMENTS_READ: 'STOCK_MOVEMENTS_READ',
  STOCK_MOVEMENTS_CREATE: 'STOCK_MOVEMENTS_CREATE',
  STOCK_MOVEMENTS_UPDATE: 'STOCK_MOVEMENTS_UPDATE',
  PURCHASE_ORDERS_READ: 'PURCHASE_ORDERS_READ',
  PURCHASE_ORDERS_CREATE: 'PURCHASE_ORDERS_CREATE',
  PURCHASE_ORDERS_UPDATE: 'PURCHASE_ORDERS_UPDATE',
  PURCHASE_ORDERS_DELETE: 'PURCHASE_ORDERS_DELETE',
  DELIVERIES_READ: 'DELIVERIES_READ',
  DELIVERIES_CREATE: 'DELIVERIES_CREATE',
  DELIVERIES_UPDATE: 'DELIVERIES_UPDATE',
  LOGISTICS_REPORTS: 'LOGISTICS_REPORTS',
  // Production
  PRODUCTION_ORDERS_READ: 'PRODUCTION_ORDERS_READ',
  PRODUCTION_ORDERS_CREATE: 'PRODUCTION_ORDERS_CREATE',
  PRODUCTION_ORDERS_UPDATE: 'PRODUCTION_ORDERS_UPDATE',
  MACHINES_READ: 'MACHINES_READ',
  PRODUCTION_REPORTS_READ: 'PRODUCTION_REPORTS_READ',
  PRODUCTION_REPORTS_CREATE: 'PRODUCTION_REPORTS_CREATE',
  // Self-service
  SELF_PROFILE_READ: 'SELF_PROFILE_READ',
  SELF_ATTENDANCE_READ: 'SELF_ATTENDANCE_READ',
  SELF_PAYROLL_READ: 'SELF_PAYROLL_READ',
});

const ROLES = Object.freeze({
  SUPER_ADMIN: {
    label: 'Super Administrator / DBA',
    department: 'ADMINISTRATION',
    mongoIdentity: 'lf_app_admin',
    description: 'Manages application accounts and role assignments, reads audit logs and inspects MongoDB security. No access to business data (separation of duties).',
    permissions: [P.USERS_READ, P.USERS_MANAGE, P.ROLES_READ, P.ROLES_MANAGE, P.AUDIT_READ, P.DB_SECURITY_READ],
  },
  HR_MANAGER: {
    label: 'HR Manager',
    department: 'HR',
    mongoIdentity: 'lf_hr_manager',
    description: 'Full HR management: employees (incl. salaries & removal), contracts, payroll; consults attendance.',
    permissions: [P.EMPLOYEES_READ, P.EMPLOYEES_READ_SENSITIVE, P.EMPLOYEES_CREATE, P.EMPLOYEES_UPDATE,
      P.EMPLOYEES_UPDATE_SENSITIVE, P.EMPLOYEES_DELETE, P.CONTRACTS_READ, P.CONTRACTS_CREATE, P.CONTRACTS_UPDATE,
      P.ATTENDANCE_READ, P.PAYROLL_READ, P.PAYROLL_CREATE, P.PAYROLL_UPDATE, P.HR_REPORTS],
  },
  HR_AGENT: {
    label: 'HR Agent',
    department: 'HR',
    mongoIdentity: 'lf_hr_agent',
    description: 'Creates/updates ordinary employee data and attendance; reads contracts. No salaries, no payroll.',
    permissions: [P.EMPLOYEES_READ, P.EMPLOYEES_CREATE, P.EMPLOYEES_UPDATE, P.CONTRACTS_READ,
      P.ATTENDANCE_READ, P.ATTENDANCE_CREATE, P.ATTENDANCE_UPDATE],
  },
  FINANCE_MANAGER: {
    label: 'Finance Manager',
    department: 'FINANCE',
    mongoIdentity: 'lf_finance_manager',
    description: 'Invoices (incl. approval and deletion of drafts), budgets, expenses; reads transactions.',
    permissions: [P.INVOICES_READ, P.INVOICES_CREATE, P.INVOICES_UPDATE, P.INVOICES_APPROVE, P.INVOICES_DELETE,
      P.TRANSACTIONS_READ, P.BUDGETS_READ, P.BUDGETS_CREATE, P.BUDGETS_UPDATE,
      P.EXPENSES_READ, P.EXPENSES_CREATE, P.EXPENSES_UPDATE, P.FINANCE_REPORTS],
  },
  ACCOUNTANT: {
    label: 'Accountant',
    department: 'FINANCE',
    mongoIdentity: 'lf_accountant',
    description: 'Registers invoices and expenses, limited invoice status changes, reads transactions. No budgets.',
    permissions: [P.INVOICES_READ, P.INVOICES_CREATE, P.INVOICES_UPDATE_STATUS, P.TRANSACTIONS_READ,
      P.EXPENSES_READ, P.EXPENSES_CREATE],
  },
  LOGISTICS_MANAGER: {
    label: 'Logistics Manager',
    department: 'LOGISTICS',
    mongoIdentity: 'lf_logistics',
    description: 'Suppliers, inventory, stock movements, purchase orders and deliveries.',
    permissions: [P.SUPPLIERS_READ, P.SUPPLIERS_CREATE, P.SUPPLIERS_UPDATE, P.INVENTORY_READ, P.INVENTORY_CREATE,
      P.INVENTORY_UPDATE, P.STOCK_MOVEMENTS_READ, P.STOCK_MOVEMENTS_CREATE, P.STOCK_MOVEMENTS_UPDATE,
      P.PURCHASE_ORDERS_READ, P.PURCHASE_ORDERS_CREATE, P.PURCHASE_ORDERS_UPDATE, P.PURCHASE_ORDERS_DELETE,
      P.DELIVERIES_READ, P.DELIVERIES_CREATE, P.DELIVERIES_UPDATE, P.LOGISTICS_REPORTS],
  },
  PRODUCTION_MANAGER: {
    label: 'Production Manager',
    department: 'PRODUCTION',
    mongoIdentity: 'lf_production',
    description: 'Production orders and reports; consults machines.',
    permissions: [P.PRODUCTION_ORDERS_READ, P.PRODUCTION_ORDERS_CREATE, P.PRODUCTION_ORDERS_UPDATE,
      P.MACHINES_READ, P.PRODUCTION_REPORTS_READ, P.PRODUCTION_REPORTS_CREATE],
  },
  AUDITOR: {
    label: 'Auditor',
    department: 'AUDIT',
    mongoIdentity: 'lf_auditor',
    description: 'Read-only on explicitly authorized business data and security events. Cannot modify anything.',
    permissions: [P.EMPLOYEES_DIRECTORY_READ, P.INVOICES_READ, P.TRANSACTIONS_READ, P.BUDGETS_READ, P.EXPENSES_READ,
      P.SUPPLIERS_READ, P.INVENTORY_READ, P.STOCK_MOVEMENTS_READ, P.PURCHASE_ORDERS_READ, P.DELIVERIES_READ,
      P.PRODUCTION_ORDERS_READ, P.MACHINES_READ, P.PRODUCTION_REPORTS_READ, P.AUDIT_READ],
  },
  EMPLOYEE: {
    label: 'Employee (self-service)',
    department: 'ALL',
    mongoIdentity: 'lf_self_service',
    description: 'Consults own profile, own attendance and own payslips only (ownership enforced by the API).',
    permissions: [P.SELF_PROFILE_READ, P.SELF_ATTENDANCE_READ, P.SELF_PAYROLL_READ],
  },
});

const ROLE_NAMES = Object.freeze(Object.keys(ROLES));

function getPermissions(role) {
  return ROLES[role] ? ROLES[role].permissions : [];
}

function hasPermission(role, permission) {
  return getPermissions(role).includes(permission);
}

module.exports = { P, ROLES, ROLE_NAMES, getPermissions, hasPermission };
