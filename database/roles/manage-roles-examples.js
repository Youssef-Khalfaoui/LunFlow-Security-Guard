// =============================================================================
// Lunflow SecureData — MongoDB Role & User Management Reference (DBA commands)
//
// Run as lf_dba (NEVER as root or as an ordinary application user):
//   docker exec -it lunflow-securedata-mongo mongosh -u lf_dba -p \
//     --authenticationDatabase admin --file /lunflow-db/roles/manage-roles-examples.js
// =============================================================================
const DB_NAME = 'lunflow_securedata';
const target = db.getSiblingDB(DB_NAME);

print('\n--- 1. List database users ---');
printjson(target.getUsers({ showCredentials: false }).users.map((u) => ({
  user: u.user,
  roles: u.roles,
  mechanisms: u.mechanisms,
})));

print('\n--- 2. List custom roles ---');
printjson(target.runCommand({ rolesInfo: 1, showBuiltinRoles: false }).roles.map((r) => r.role));

print('\n--- 3. Inspect privileges of hrAgentRole ---');
printjson(target.getRole('hrAgentRole', { showPrivileges: true }));

print('\n--- 4. Create temporary role, grant, modify, revoke, drop ---');
try { target.dropRole('demoTempRole'); } catch (e) { /* absent */ }

target.createRole({
  role: 'demoTempRole',
  privileges: [{ resource: { db: DB_NAME, collection: 'machines' }, actions: ['find'] }],
  roles: [],
});
print('Created demoTempRole');

target.grantRolesToUser('lf_intruder', [{ role: 'demoTempRole', db: DB_NAME }]);
print('Granted demoTempRole to lf_intruder');

target.grantPrivilegesToRole('demoTempRole', [
  { resource: { db: DB_NAME, collection: 'production_reports' }, actions: ['find'] },
]);
print('Extended demoTempRole with find on production_reports');

target.revokePrivilegesFromRole('demoTempRole', [
  { resource: { db: DB_NAME, collection: 'production_reports' }, actions: ['find'] },
]);
print('Revoked production_reports from demoTempRole');

target.revokeRolesFromUser('lf_intruder', [{ role: 'demoTempRole', db: DB_NAME }]);
print('Revoked demoTempRole from lf_intruder');

target.dropRole('demoTempRole');
print('Dropped demoTempRole — clean state restored.');
