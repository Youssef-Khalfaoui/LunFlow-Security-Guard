// =============================================================================
// Lunflow SecureData — Inspect MongoDB security configuration (run as lf_dba)
//
//   docker exec -it lunflow-mongo mongosh -u lf_dba -p --authenticationDatabase admin \
//       --file /lunflow-db/tests/inspect-rbac.js
// =============================================================================
const DB_NAME = 'lunflow_securedata';
const t = db.getSiblingDB(DB_NAME);

print('\n=== 1. Authentication mechanisms / connection identity ===');
printjson(db.getSiblingDB('admin').runCommand({ connectionStatus: 1 }).authInfo);

print('\n=== 2. Database users (db.getUsers) ===');
t.getUsers().users.forEach((u) => print(`  ${u.user.padEnd(20)} roles=${JSON.stringify(u.roles.map((r) => r.role))} mechanisms=${u.mechanisms}`));
const adminUsers = db.getSiblingDB('admin').getUsers().users.filter((u) => u.user === 'lf_dba');
adminUsers.forEach((u) => print(`  admin.${u.user.padEnd(14)} roles=${JSON.stringify(u.roles.map((r) => r.role))}`));

print('\n=== 3. Custom roles and privileges (rolesInfo showPrivileges) ===');
t.runCommand({ rolesInfo: 1, showPrivileges: true }).roles.forEach((r) => {
  print(`\n  ROLE ${r.role}`);
  r.privileges.forEach((p) => print(`     ${(p.resource.collection || '<database>').padEnd(22)} -> ${p.actions.sort().join(', ')}`));
});

print('\n=== 4. Collection validators (validationLevel / action) ===');
t.getCollectionInfos({ type: 'collection' }).forEach((c) => {
  if (c.name.startsWith('system.')) return;
  const v = c.options.validator && c.options.validator.$jsonSchema;
  print(`  ${c.name.padEnd(20)} required=${v ? v.required.length : 0} fields  level=${c.options.validationLevel} action=${c.options.validationAction}`);
});
print('\n=== 5. Views ===');
t.getCollectionInfos({ type: 'view' }).forEach((v) => print(`  ${v.name} on ${v.options.viewOn}: ${JSON.stringify(v.options.pipeline)}`));
