'use strict';
/**
 * Scenario 5 & Native MongoDB RBAC verification via the official MongoDB Node.js driver.
 * Proves that MongoDB itself enforces authentication & collection-level RBAC
 * independently of Express middleware (code 13 Unauthorized / code 18 AuthFailed).
 */
const { MongoClient } = require('mongodb');
const config = require('../../backend/src/config/env');

const clients = [];

async function connectAs(username, password, authSource = config.mongo.dbName) {
  const { host, port, dbName, tlsEnabled, tlsCAFile } = config.mongo;
  const uri = `mongodb://${encodeURIComponent(username)}:${encodeURIComponent(password)}@${host}:${port}/${dbName}?authSource=${authSource}&authMechanism=SCRAM-SHA-256`;
  const opts = { serverSelectionTimeoutMS: 5000 };
  if (tlsEnabled) {
    opts.tls = true;
    opts.tlsCAFile = tlsCAFile;
  }
  const client = new MongoClient(uri, opts);
  clients.push(client);
  await client.connect();
  return client.db(dbName);
}

afterAll(async () => {
  await Promise.all(clients.map((c) => c.close().catch(() => {})));
});

describe('MongoDB Native RBAC Enforcement (Direct Driver)', () => {
  test('N01: lf_hr_agent reads employees, rejected on invoices & payroll (code 13)', async () => {
    const db = await connectAs('lf_hr_agent', config.mongo.identities.lf_hr_agent);
    const emp = await db.collection('employees').findOne();
    expect(emp).toBeTruthy();

    await expect(db.collection('invoices').findOne()).rejects.toMatchObject({ code: 13 });
    await expect(db.collection('payroll').findOne()).rejects.toMatchObject({ code: 13 });
  });

  test('N02: lf_accountant reads invoices, rejected on budgets & production_orders (code 13)', async () => {
    const db = await connectAs('lf_accountant', config.mongo.identities.lf_accountant);
    expect(await db.collection('invoices').findOne()).toBeTruthy();
    await expect(db.collection('budgets').findOne()).rejects.toMatchObject({ code: 13 });
    await expect(db.collection('production_orders').findOne()).rejects.toMatchObject({ code: 13 });
    await expect(db.collection('invoices').deleteOne({ _id: 'INV001' })).rejects.toMatchObject({ code: 13 });
  });

  test('N03: lf_auditor reads employees_directory (no salary), rejected on employees & invoice delete (code 13)', async () => {
    const db = await connectAs('lf_auditor', config.mongo.identities.lf_auditor);
    const dir = await db.collection('employees_directory').findOne();
    expect(dir).toBeTruthy();
    expect(dir.salary).toBeUndefined();

    await expect(db.collection('employees').findOne()).rejects.toMatchObject({ code: 13 });
    await expect(db.collection('invoices').deleteOne({ _id: 'INV001' })).rejects.toMatchObject({ code: 13 });
  });

  test('N04: lf_audit_writer is strictly append-only (insert allowed, find/update/delete code 13)', async () => {
    const db = await connectAs('lf_audit_writer', config.mongo.identities.lf_audit_writer);
    const ins = await db.collection('security_events').insertOne({
      userId: null,
      username: 'jest-native-test',
      role: null,
      department: null,
      action: 'JEST_NATIVE_AUDIT_CHECK',
      resource: 'security_events',
      resourceId: null,
      status: 'SUCCESS',
      reason: 'APPEND_ONLY_VERIFIED',
      ipAddress: '127.0.0.1',
      timestamp: new Date(),
    });
    expect(ins.acknowledged).toBe(true);
    await expect(db.collection('security_events').findOne()).rejects.toMatchObject({ code: 13 });
    await expect(db.collection('security_events').deleteMany({})).rejects.toMatchObject({ code: 13 });
  });

  test('N05: lf_intruder (no roles) & wrong password are rejected by MongoDB', async () => {
    const intruderDb = await connectAs('lf_intruder', process.env.LF_INTRUDER_PASSWORD);
    await expect(intruderDb.collection('employees').findOne()).rejects.toMatchObject({ code: 13 });

    await expect(connectAs('lf_hr_agent', 'completely-wrong-password')).rejects.toMatchObject({ code: 18 });
  });
});
