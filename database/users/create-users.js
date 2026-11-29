// =============================================================================
// Lunflow SecureData — MongoDB database users (db.createUser)
// Passwords come exclusively from environment variables (.env, never committed).
// Mechanism: SCRAM-SHA-256. Idempotent: createUser or updateUser.
// =============================================================================
const DB_NAME = process.env.MONGO_DB || 'lunflow_securedata';
const target = db.getSiblingDB(DB_NAME);
const admin = db.getSiblingDB('admin');

function secret(name) {
  const v = process.env[name];
  if (!v || v.length < 16) throw new Error(`Missing or too short environment variable ${name} (min 16 chars)`);
  return v;
}

// [username, envVar, roles, authDb]
const users = [
  ['lf_auth_service', 'LF_AUTH_SERVICE_PASSWORD', ['authServiceRole']],
  ['lf_audit_writer', 'LF_AUDIT_WRITER_PASSWORD', ['auditWriterRole']],
  ['lf_app_admin', 'LF_APP_ADMIN_PASSWORD', ['appAdminRole']],
  ['lf_hr_manager', 'LF_HR_MANAGER_PASSWORD', ['hrManagerRole']],
  ['lf_hr_agent', 'LF_HR_AGENT_PASSWORD', ['hrAgentRole']],
  ['lf_finance_manager', 'LF_FINANCE_MANAGER_PASSWORD', ['financeManagerRole']],
  ['lf_accountant', 'LF_ACCOUNTANT_PASSWORD', ['accountantRole']],
  ['lf_logistics', 'LF_LOGISTICS_PASSWORD', ['logisticsRole']],
  ['lf_production', 'LF_PRODUCTION_PASSWORD', ['productionRole']],
  ['lf_auditor', 'LF_AUDITOR_PASSWORD', ['auditorRole']],
  ['lf_self_service', 'LF_SELF_SERVICE_PASSWORD', ['employeeSelfServiceRole']],
  // Negative-test identity: authenticates successfully but has NO privilege.
  ['lf_intruder', 'LF_INTRUDER_PASSWORD', []],
];

for (const [user, envVar, roleNames] of users) {
  const roles = roleNames.map((role) => ({ role, db: DB_NAME }));
  const pwd = secret(envVar);
  if (target.getUser(user)) {
    target.updateUser(user, { pwd, roles, mechanisms: ['SCRAM-SHA-256'] });
    print(`  ~ user updated: ${user} -> [${roleNames.join(', ') || 'no role'}]`);
  } else {
    target.createUser({ user, pwd, roles, mechanisms: ['SCRAM-SHA-256'] });
    print(`  + user created: ${user} -> [${roleNames.join(', ') || 'no role'}]`);
  }
}

// Human DBA account, authenticated against the admin database.
const dbaPwd = secret('LF_DBA_PASSWORD');
if (admin.getUser('lf_dba')) {
  admin.updateUser('lf_dba', { pwd: dbaPwd, roles: [{ role: 'lunflowDbaRole', db: 'admin' }], mechanisms: ['SCRAM-SHA-256'] });
  print('  ~ user updated: admin.lf_dba -> [lunflowDbaRole]');
} else {
  admin.createUser({ user: 'lf_dba', pwd: dbaPwd, roles: [{ role: 'lunflowDbaRole', db: 'admin' }], mechanisms: ['SCRAM-SHA-256'] });
  print('  + user created: admin.lf_dba -> [lunflowDbaRole]');
}
print(`Database users ready: ${users.length} in ${DB_NAME} + lf_dba in admin`);
