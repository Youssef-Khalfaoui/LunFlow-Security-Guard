'use strict';
const request = require('supertest');
const { createApp } = require('../../backend/src/app');
const { closeAllPools } = require('../../backend/src/config/mongoPools');

const DEMO_PASSWORD = process.env.DEMO_PASSWORD || 'Lunflow@2026!';
let app;

async function loginAs(email) {
  const agent = request.agent(app);
  const res = await agent.post('/api/auth/login').send({ email, password: DEMO_PASSWORD });
  if (res.status !== 200) throw new Error(`Login failed for ${email}: ${res.status} ${JSON.stringify(res.body)}`);
  return { agent, csrf: res.body.csrfToken, user: res.body.user };
}

beforeAll(() => {
  app = createApp();
});

afterAll(async () => {
  await closeAllPools();
});

describe('API Authorization & Security Scenarios (S1–S7)', () => {
  // ---- Scenario 1: HR Confidentiality ---------------------------------------
  test('S1-T01: HR Agent can read employees, but salary is hidden', async () => {
    const { agent } = await loginAs('hr.agent@lunflow.test');
    const res = await agent.get('/api/hr/employees');
    expect(res.status).toBe(200);
    expect(res.body.items.length).toBeGreaterThan(0);
    expect(res.body.sensitiveFieldsVisible).toBe(false);
    expect(res.body.items[0].salary).toBeUndefined();
  });

  test('S1-T02: HR Agent cannot read payroll (403)', async () => {
    const { agent } = await loginAs('hr.agent@lunflow.test');
    const res = await agent.get('/api/hr/payroll');
    expect(res.status).toBe(403);
    expect(res.body.requiredPermission).toBe('PAYROLL_READ');
    expect(res.body.currentRole).toBe('HR_AGENT');
  });

  test('S1-T03: HR Agent cannot access finance invoices (403)', async () => {
    const { agent } = await loginAs('hr.agent@lunflow.test');
    const res = await agent.get('/api/finance/invoices');
    expect(res.status).toBe(403);
    expect(res.body.requiredPermission).toBe('INVOICES_READ');
  });

  test('S1-T04: Finance Manager cannot access HR employees or payroll (403)', async () => {
    const { agent } = await loginAs('finance.manager@lunflow.test');
    const r1 = await agent.get('/api/hr/employees');
    const r2 = await agent.get('/api/hr/payroll');
    expect(r1.status).toBe(403);
    expect(r2.status).toBe(403);
  });

  test('S1-T05: HR Manager can read employees WITH salaries, add/remove an employee, and read payroll; HR Agent cannot delete', async () => {
    const { agent, csrf } = await loginAs('hr.manager@lunflow.test');
    const r1 = await agent.get('/api/hr/employees');
    expect(r1.status).toBe(200);
    expect(r1.body.sensitiveFieldsVisible).toBe(true);
    expect(typeof r1.body.items[0].salary).toBe('number');
    const r2 = await agent.get('/api/hr/payroll');
    expect(r2.status).toBe(200);

    // Create a synthetic employee
    const empId = `EMP${String(Date.now()).slice(-5)}`;
    const createRes = await agent
      .post('/api/hr/employees')
      .set('X-CSRF-Token', csrf)
      .send({
        _id: empId,
        firstName: 'Test',
        lastName: 'Employee',
        email: `${empId.toLowerCase()}@lunflow.test`,
        department: 'HR',
        position: 'HR Analyst',
        salary: 2400,
      });
    expect(createRes.status).toBe(201);

    // HR Agent CANNOT delete employees (least privilege)
    const hrAgent = await loginAs('hr.agent@lunflow.test');
    const denyDel = await hrAgent.agent
      .delete(`/api/hr/employees/${empId}`)
      .set('X-CSRF-Token', hrAgent.csrf);
    expect(denyDel.status).toBe(403);
    expect(denyDel.body.requiredPermission).toBe('EMPLOYEES_DELETE');

    // HR Manager CAN delete the employee
    const delRes = await agent
      .delete(`/api/hr/employees/${empId}`)
      .set('X-CSRF-Token', csrf);
    expect(delRes.status).toBe(200);
    expect(delRes.body.deleted).toBe(true);
  });

  // ---- Scenario 2: Financial Data Protection --------------------------------
  test('S2-T06: Accountant can read and create an invoice, but cannot approve it or access budgets', async () => {
    const { agent, csrf } = await loginAs('accountant@lunflow.test');
    const list = await agent.get('/api/finance/invoices');
    expect(list.status).toBe(200);

    const invId = `INV-API-${Date.now().toString().slice(-6)}`;
    const create = await agent
      .post('/api/finance/invoices')
      .set('X-CSRF-Token', csrf)
      .send({ _id: invId, supplierId: 'SUP001', description: 'Jest test invoice', amount: 1200, currency: 'TND', status: 'draft' });
    expect(create.status).toBe(201);

    // Accountant cannot approve (separation of duties)
    const approve = await agent
      .put(`/api/finance/invoices/${invId}`)
      .set('X-CSRF-Token', csrf)
      .send({ status: 'approved' });
    expect(approve.status).toBe(403);
    expect(approve.body.requiredPermission).toBe('INVOICES_APPROVE');

    // Accountant cannot read budgets or admin roles
    expect((await agent.get('/api/finance/budgets')).status).toBe(403);
    expect((await agent.get('/api/admin/roles')).status).toBe(403);

    // Cleanup via Finance Manager (allowed to delete draft invoices)
    const fm = await loginAs('finance.manager@lunflow.test');
    const del = await fm.agent.delete(`/api/finance/invoices/${invId}`).set('X-CSRF-Token', fm.csrf);
    expect(del.status).toBe(200);
  });

  test('S2-T07: Logistics Manager cannot access financial transactions or HR salaries (403)', async () => {
    const { agent } = await loginAs('logistics.manager@lunflow.test');
    expect((await agent.get('/api/finance/transactions')).status).toBe(403);
    expect((await agent.get('/api/hr/employees')).status).toBe(403);
  });

  // ---- Scenario 3: Logistics Protection -------------------------------------
  test('S3-T08: Logistics Manager can update inventory; Production Manager cannot modify suppliers', async () => {
    const log = await loginAs('logistics.manager@lunflow.test');
    const inv = await log.agent.get('/api/logistics/inventory');
    expect(inv.status).toBe(200);
    const first = inv.body.items[0];
    const upd = await log.agent
      .put(`/api/logistics/inventory/${first._id}`)
      .set('X-CSRF-Token', log.csrf)
      .send({ quantity: first.quantity });
    expect(upd.status).toBe(200);

    const prod = await loginAs('production.manager@lunflow.test');
    const deny = await prod.agent
      .put('/api/logistics/suppliers/SUP001')
      .set('X-CSRF-Token', prod.csrf)
      .send({ rating: 1 });
    expect(deny.status).toBe(403);
    expect(deny.body.requiredPermission).toBe('SUPPLIERS_UPDATE');
  });

  // ---- Scenario 4: Production Security --------------------------------------
  test('S4-T09: Production Manager can read orders; Accountant cannot modify a production order', async () => {
    const prod = await loginAs('production.manager@lunflow.test');
    expect((await prod.agent.get('/api/production/orders')).status).toBe(200);
    expect((await prod.agent.put('/api/hr/contracts/CTR001').set('X-CSRF-Token', prod.csrf).send({ status: 'terminated' })).status).toBe(403);

    const acc = await loginAs('accountant@lunflow.test');
    const deny = await acc.agent
      .put('/api/production/orders/PROD001')
      .set('X-CSRF-Token', acc.csrf)
      .send({ status: 'cancelled' });
    expect(deny.status).toBe(403);
    expect(deny.body.requiredPermission).toBe('PRODUCTION_ORDERS_UPDATE');
  });

  // ---- Scenario 6: Employee Data Ownership ----------------------------------
  test('S6-T10: Employee can read own profile/payroll, DENIED on another employee record (403)', async () => {
    const emp = await loginAs('employee@lunflow.test'); // EMP014
    const ownProfile = await emp.agent.get('/api/self-service/EMP014/profile');
    expect(ownProfile.status).toBe(200);
    expect(ownProfile.body.item._id).toBe('EMP014');

    const ownPayroll = await emp.agent.get('/api/self-service/EMP014/payroll');
    expect(ownPayroll.status).toBe(200);
    expect(ownPayroll.body.items.every((p) => p.employeeId === 'EMP014')).toBe(true);

    // Attempt to consult EMP015's private record -> 403
    const otherProfile = await emp.agent.get('/api/self-service/EMP015/profile');
    expect(otherProfile.status).toBe(403);
    expect(otherProfile.body.error).toBe('ACCESS_DENIED');

    const otherPayroll = await emp.agent.get('/api/self-service/EMP015/payroll');
    expect(otherPayroll.status).toBe(403);

    // HR Manager CAN consult EMP015
    const hrm = await loginAs('hr.manager@lunflow.test');
    const hrRead = await hrm.agent.get('/api/self-service/EMP015/profile');
    expect(hrRead.status).toBe(200);
    expect(hrRead.body.item._id).toBe('EMP015');
  });

  // ---- Scenario 7: Read-Only Auditor ----------------------------------------
  test('S7-T11: Auditor can read invoices, directory (no salary) & audit logs, but CANNOT delete or create', async () => {
    const aud = await loginAs('auditor@lunflow.test');
    expect((await aud.agent.get('/api/finance/invoices')).status).toBe(200);
    expect((await aud.agent.get('/api/admin/audit-logs')).status).toBe(200);

    const dir = await aud.agent.get('/api/hr/employees');
    expect(dir.status).toBe(200);
    expect(dir.body.items[0].salary).toBeUndefined();

    // Auditor cannot delete an invoice
    const del = await aud.agent.delete('/api/finance/invoices/INV001').set('X-CSRF-Token', aud.csrf);
    expect(del.status).toBe(403);
    expect(del.body.requiredPermission).toBe('INVOICES_DELETE');

    // Auditor cannot modify users
    const modUser = await aud.agent.put('/api/admin/users/USR003').set('X-CSRF-Token', aud.csrf).send({ role: 'SUPER_ADMIN' });
    expect(modUser.status).toBe(403);
  });

  // ---- Admin Separation of Duties -------------------------------------------
  test('ADM-T12: Super Admin can inspect DB security & users, but has NO access to business collections', async () => {
    const adm = await loginAs('dba.admin@lunflow.test');
    const dbSec = await adm.agent.get('/api/admin/db-security');
    expect(dbSec.status).toBe(200);
    expect(dbSec.body.roles.length).toBeGreaterThanOrEqual(10);
    expect(dbSec.body.users.length).toBeGreaterThanOrEqual(11);

    // Separation of duties: Super Admin cannot read payroll or invoices
    expect((await adm.agent.get('/api/hr/payroll')).status).toBe(403);
    expect((await adm.agent.get('/api/finance/invoices')).status).toBe(403);
  });
});
