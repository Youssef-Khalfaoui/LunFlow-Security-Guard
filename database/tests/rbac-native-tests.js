// =============================================================================
// Lunflow SecureData — NATIVE MongoDB RBAC tests (mongosh)
//
// Every test opens a REAL authenticated connection with the tested identity
// and executes a REAL operation. "DENY" is only reported when MongoDB itself
// returns error 13 (Unauthorized) or 18 (AuthenticationFailed).
//
// Run:  docker exec lunflow-mongo mongosh --quiet --file /lunflow-db/tests/rbac-native-tests.js
// (passwords are read from the container environment, never printed)
// =============================================================================
const DB_NAME = process.env.MONGO_DB || 'lunflow_securedata';
const HOST = '127.0.0.1:27017';
const PW = {
  lf_hr_manager: 'LF_HR_MANAGER_PASSWORD', lf_hr_agent: 'LF_HR_AGENT_PASSWORD',
  lf_finance_manager: 'LF_FINANCE_MANAGER_PASSWORD', lf_accountant: 'LF_ACCOUNTANT_PASSWORD',
  lf_logistics: 'LF_LOGISTICS_PASSWORD', lf_production: 'LF_PRODUCTION_PASSWORD',
  lf_auditor: 'LF_AUDITOR_PASSWORD', lf_self_service: 'LF_SELF_SERVICE_PASSWORD',
  lf_audit_writer: 'LF_AUDIT_WRITER_PASSWORD', lf_app_admin: 'LF_APP_ADMIN_PASSWORD',
  lf_intruder: 'LF_INTRUDER_PASSWORD', lf_dba: 'LF_DBA_PASSWORD',
};

const TLS_QS = 'tls=true&tlsCAFile=%2Fetc%2Fmongo-certs%2Fca.crt';
const conns = {};
function dbAs(user, { password, authDb } = {}) {
  const pwd = password || process.env[PW[user]];
  const source = authDb || (user === 'lf_dba' ? 'admin' : DB_NAME);
  const key = `${user}:${password ? 'custom' : 'env'}`;
  if (!conns[key]) {
    conns[key] = new Mongo(`mongodb://${encodeURIComponent(user)}:${encodeURIComponent(pwd)}@${HOST}/${DB_NAME}?authSource=${source}&authMechanism=SCRAM-SHA-256&${TLS_QS}`);
  }
  return conns[key].getDB(DB_NAME);
}

const results = [];
function test(id, identity, operation, expected, fn) {
  let actual; let detail = '';
  try {
    const out = fn();
    actual = 'ALLOW';
    if (out !== undefined) detail = String(out);
  } catch (e) {
    if (e.code === 13 || /not authorized|requires authentication/i.test(e.message)) { actual = 'DENY'; detail = `code ${e.code ?? 13} Unauthorized`; }
    else if (e.code === 18 || /Authentication failed/i.test(e.message)) { actual = 'DENY'; detail = 'code 18 AuthenticationFailed'; }
    else { actual = 'ERROR'; detail = `${e.code || ''} ${e.message}`.slice(0, 80); }
  }
  results.push({ id, identity, operation, expected, actual, status: actual === expected ? 'PASS' : 'FAIL', detail });
}

const one = (d, c) => { const doc = d.getCollection(c).findOne(); return doc ? `read ${doc._id}` : 'read (empty)'; };
const now = new Date();

// ---- 1. HR user can access authorized HR collections -------------------------
test('M01', 'lf_hr_manager', 'find employees', 'ALLOW', () => one(dbAs('lf_hr_manager'), 'employees'));
test('M02', 'lf_hr_manager', 'find payroll', 'ALLOW', () => one(dbAs('lf_hr_manager'), 'payroll'));
test('M03', 'lf_hr_agent', 'find employees', 'ALLOW', () => one(dbAs('lf_hr_agent'), 'employees'));
test('M04', 'lf_hr_agent', 'update attendance (no match)', 'ALLOW', () => dbAs('lf_hr_agent').attendance.updateOne({ _id: '__none__' }, { $set: { hoursWorked: 8 } }).matchedCount + ' matched');
// ---- 2. HR user cannot access finance collections ----------------------------
test('M05', 'lf_hr_manager', 'find transactions', 'DENY', () => one(dbAs('lf_hr_manager'), 'transactions'));
test('M06', 'lf_hr_agent', 'find invoices', 'DENY', () => one(dbAs('lf_hr_agent'), 'invoices'));
test('M07', 'lf_hr_agent', 'find payroll (no payroll for agents)', 'DENY', () => one(dbAs('lf_hr_agent'), 'payroll'));
test('M08', 'lf_hr_agent', 'update contracts (read-only)', 'DENY', () => dbAs('lf_hr_agent').contracts.updateOne({ _id: 'CTR001' }, { $set: { weeklyHours: 35 } }));
// ---- 3. Finance user can access authorized finance collections -------------
test('M09', 'lf_finance_manager', 'find invoices', 'ALLOW', () => one(dbAs('lf_finance_manager'), 'invoices'));
test('M10', 'lf_accountant', 'insert invoice INV-RBAC-TEST', 'ALLOW', () => dbAs('lf_accountant').invoices.insertOne({
  _id: 'INV-RBAC-TEST', supplierId: 'SUP001', amount: 100, currency: 'TND', status: 'draft', issueDate: now, createdAt: now,
}).insertedId);
test('M11', 'lf_accountant', 'remove invoice (no remove action)', 'DENY', () => dbAs('lf_accountant').invoices.deleteOne({ _id: 'INV-RBAC-TEST' }));
test('M12', 'lf_finance_manager', 'remove invoice INV-RBAC-TEST', 'ALLOW', () => dbAs('lf_finance_manager').invoices.deleteOne({ _id: 'INV-RBAC-TEST' }).deletedCount + ' deleted');
test('M13', 'lf_accountant', 'find budgets (manager only)', 'DENY', () => one(dbAs('lf_accountant'), 'budgets'));
// ---- 4. Finance user cannot access payroll ----------------------------------
test('M14', 'lf_finance_manager', 'find payroll', 'DENY', () => one(dbAs('lf_finance_manager'), 'payroll'));
test('M15', 'lf_finance_manager', 'find employees (salaries)', 'DENY', () => one(dbAs('lf_finance_manager'), 'employees'));
// ---- 5. Logistics user cannot access production / finance -------------------
test('M16', 'lf_logistics', 'update inventory (no match)', 'ALLOW', () => dbAs('lf_logistics').inventory.updateOne({ _id: '__none__' }, { $inc: { quantity: 1 } }).matchedCount + ' matched');
test('M17', 'lf_logistics', 'find production_orders', 'DENY', () => one(dbAs('lf_logistics'), 'production_orders'));
test('M18', 'lf_logistics', 'find transactions', 'DENY', () => one(dbAs('lf_logistics'), 'transactions'));
test('M19', 'lf_logistics', 'find employees (salaries)', 'DENY', () => one(dbAs('lf_logistics'), 'employees'));
// ---- 6. Production user cannot access HR collections ------------------------
test('M20', 'lf_production', 'find production_orders', 'ALLOW', () => one(dbAs('lf_production'), 'production_orders'));
test('M21', 'lf_production', 'find employees', 'DENY', () => one(dbAs('lf_production'), 'employees'));
test('M22', 'lf_production', 'update contracts', 'DENY', () => dbAs('lf_production').contracts.updateOne({ _id: 'CTR001' }, { $set: { status: 'terminated' } }));
test('M23', 'lf_production', 'update suppliers', 'DENY', () => dbAs('lf_production').suppliers.updateOne({ _id: 'SUP001' }, { $set: { rating: 1 } }));
test('M24', 'lf_accountant', 'update production_orders', 'DENY', () => dbAs('lf_accountant').production_orders.updateOne({ _id: 'PROD001' }, { $set: { status: 'cancelled' } }));
// ---- 7. Auditor can read permitted collections ------------------------------
test('M25', 'lf_auditor', 'find invoices', 'ALLOW', () => one(dbAs('lf_auditor'), 'invoices'));
test('M26', 'lf_auditor', 'find inventory', 'ALLOW', () => one(dbAs('lf_auditor'), 'inventory'));
test('M27', 'lf_auditor', 'find security_events', 'ALLOW', () => `${dbAs('lf_auditor').security_events.countDocuments()} events visible`);
test('M28', 'lf_auditor', 'find employees_directory view (no salary)', 'ALLOW', () => {
  const d = dbAs('lf_auditor').employees_directory.findOne({ _id: 'EMP003' });
  if (!d) throw new Error('view empty');
  if ('salary' in d || 'phone' in d) throw new Error('VIEW LEAKS SENSITIVE FIELDS');
  return `fields: ${Object.keys(d).join(',')}`;
});
test('M29', 'lf_auditor', 'find employees (source collection)', 'DENY', () => one(dbAs('lf_auditor'), 'employees'));
test('M30', 'lf_auditor', 'find payroll', 'DENY', () => one(dbAs('lf_auditor'), 'payroll'));
// ---- 8. Auditor cannot modify records ---------------------------------------
test('M31', 'lf_auditor', 'remove invoice INV001', 'DENY', () => dbAs('lf_auditor').invoices.deleteOne({ _id: 'INV001' }));
test('M32', 'lf_auditor', 'update invoice INV001', 'DENY', () => dbAs('lf_auditor').invoices.updateOne({ _id: 'INV001' }, { $set: { status: 'paid' } }));
test('M33', 'lf_auditor', 'insert invoice', 'DENY', () => dbAs('lf_auditor').invoices.insertOne({ _id: 'INV-AUD', supplierId: 'SUP001', amount: 1, currency: 'TND', status: 'draft', issueDate: now, createdAt: now }));
test('M34', 'lf_auditor', 'remove security_events', 'DENY', () => dbAs('lf_auditor').security_events.deleteMany({}));
// ---- Append-only audit identity ---------------------------------------------
test('M35', 'lf_audit_writer', 'insert security_events', 'ALLOW', () => dbAs('lf_audit_writer').security_events.insertOne({
  userId: null, username: 'rbac-test', role: null, department: null, action: 'RBAC_NATIVE_TEST', resource: 'security_events',
  resourceId: null, status: 'SUCCESS', reason: 'MONGOSH_TEST', ipAddress: '127.0.0.1', timestamp: now,
}).acknowledged);
test('M36', 'lf_audit_writer', 'find security_events', 'DENY', () => one(dbAs('lf_audit_writer'), 'security_events'));
test('M37', 'lf_audit_writer', 'update security_events', 'DENY', () => dbAs('lf_audit_writer').security_events.updateMany({}, { $set: { status: 'SUCCESS' } }));
test('M38', 'lf_audit_writer', 'remove security_events', 'DENY', () => dbAs('lf_audit_writer').security_events.deleteMany({}));
// ---- Self-service identity ---------------------------------------------------
test('M39', 'lf_self_service', 'find employees_directory', 'ALLOW', () => one(dbAs('lf_self_service'), 'employees_directory'));
test('M40', 'lf_self_service', 'find employees (salaries)', 'DENY', () => one(dbAs('lf_self_service'), 'employees'));
test('M41', 'lf_self_service', 'update payroll', 'DENY', () => dbAs('lf_self_service').payroll.updateOne({}, { $set: { netSalary: 99999 } }));
// ---- 9. Unauthorized database identities ------------------------------------
test('M42', 'lf_intruder', 'find employees (authenticated, no role)', 'DENY', () => one(dbAs('lf_intruder'), 'employees'));
test('M43', 'lf_intruder', 'insert invoices', 'DENY', () => dbAs('lf_intruder').invoices.insertOne({ _id: 'INV-X' }));
test('M44', 'lf_hr_agent', 'login with WRONG password', 'DENY', () => one(dbAs('lf_hr_agent', { password: 'wrong-password-123456' }), 'employees'));
test('M45', '(anonymous)', 'find employees without credentials', 'DENY', () => {
  const anon = new Mongo(`mongodb://${HOST}/${DB_NAME}?${TLS_QS}`).getDB(DB_NAME);
  return one(anon, 'employees');
});
test('M46', 'lf_app_admin', 'createRole (view-only admin identity)', 'DENY', () => dbAs('lf_app_admin').createRole({ role: 'evilRole', privileges: [], roles: [{ role: 'readWrite', db: DB_NAME }] }));
test('M47', 'lf_app_admin', 'rolesInfo with privileges (viewRole)', 'ALLOW', () => `${dbAs('lf_app_admin').runCommand({ rolesInfo: 1, showPrivileges: true }).roles.length} roles`);
test('M48', 'lf_hr_manager', 'grant itself readWrite (privilege escalation)', 'DENY', () => dbAs('lf_hr_manager').grantRolesToUser('lf_hr_manager', [{ role: 'readWrite', db: DB_NAME }]));
// ---- 10. Administrator can manage the authorized database roles ------------
test('M49', 'lf_dba', 'createRole tmpReportRole', 'ALLOW', () => { const d = dbAs('lf_dba'); try { d.dropRole('tmpReportRole'); } catch (e) { /* absent */ } d.createRole({ role: 'tmpReportRole', privileges: [{ resource: { db: DB_NAME, collection: 'machines' }, actions: ['find'] }], roles: [] }); return 'created'; });
test('M50', 'lf_dba', 'grantRolesToUser lf_intruder tmpReportRole', 'ALLOW', () => { dbAs('lf_dba').grantRolesToUser('lf_intruder', [{ role: 'tmpReportRole', db: DB_NAME }]); return 'granted'; });
test('M51', 'lf_intruder', 'find machines (after grant)', 'ALLOW', () => one(dbAs('lf_intruder'), 'machines'));
test('M52', 'lf_dba', 'revokeRolesFromUser + dropRole', 'ALLOW', () => { const d = dbAs('lf_dba'); d.revokeRolesFromUser('lf_intruder', [{ role: 'tmpReportRole', db: DB_NAME }]); d.dropRole('tmpReportRole'); return 'revoked & dropped'; });
test('M53', 'lf_intruder', 'find machines (after revoke)', 'DENY', () => one(dbAs('lf_intruder'), 'machines'));
test('M54', 'lf_dba', 'insert invoice (DBA cannot write business data)', 'DENY', () => dbAs('lf_dba').invoices.insertOne({ _id: 'INV-DBA', supplierId: 'SUP001', amount: 1, currency: 'TND', status: 'draft', issueDate: now, createdAt: now }));

// ---- Report -----------------------------------------------------------------
const pad = (s, n) => String(s).padEnd(n).slice(0, n);
print('\nLUNFLOW SECUREDATA — NATIVE MONGODB RBAC TEST REPORT');
print(`Server: MongoDB ${db.version()} | Database: ${DB_NAME} | Run at: ${new Date().toISOString()}\n`);
print(`${pad('ID', 4)} | ${pad('Identity', 18)} | ${pad('Operation', 46)} | ${pad('Expected', 8)} | ${pad('Actual', 6)} | ${pad('Status', 6)} | Detail`);
print('-'.repeat(140));
for (const r of results) {
  print(`${pad(r.id, 4)} | ${pad(r.identity, 18)} | ${pad(r.operation, 46)} | ${pad(r.expected, 8)} | ${pad(r.actual, 6)} | ${pad(r.status, 6)} | ${r.detail}`);
}
const failed = results.filter((r) => r.status !== 'PASS');
print('-'.repeat(140));
print(`TOTAL ${results.length} | PASS ${results.length - failed.length} | FAIL ${failed.length}`);
if (failed.length) quit(1);
