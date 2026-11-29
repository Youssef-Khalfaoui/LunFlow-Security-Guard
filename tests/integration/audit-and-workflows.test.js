'use strict';
const request = require('supertest');
const { createApp } = require('../../backend/src/app');
const { closeAllPools } = require('../../backend/src/config/mongoPools');

const DEMO_PASSWORD = process.env.DEMO_PASSWORD || 'Lunflow@2026!';
let app;

beforeAll(() => {
  app = createApp();
});

afterAll(async () => {
  await closeAllPools();
});

describe('Integration — Audit Trail & Security Monitoring Dashboard', () => {
  test('INT-01: Denied cross-department request is recorded in security_events and visible to Auditor & Super Admin', async () => {
    // 1. HR Agent triggers a denied request on finance
    const hrAgent = request.agent(app);
    await hrAgent.post('/api/auth/login').send({ email: 'hr.agent@lunflow.test', password: DEMO_PASSWORD });
    const deniedRes = await hrAgent.get('/api/finance/transactions');
    expect(deniedRes.status).toBe(403);

    // 2. Super Admin queries security stats & audit logs
    const admin = request.agent(app);
    await admin.post('/api/auth/login').send({ email: 'dba.admin@lunflow.test', password: DEMO_PASSWORD });

    const logsRes = await admin.get('/api/admin/audit-logs?status=DENIED&limit=20');
    expect(logsRes.status).toBe(200);
    expect(logsRes.body.items.some((e) => e.username === 'hr.agent@lunflow.test' && e.status === 'DENIED')).toBe(true);

    const statsRes = await admin.get('/api/admin/security-stats');
    expect(statsRes.status).toBe(200);
    expect(statsRes.body.summary.total).toBeGreaterThan(0);
    expect(statsRes.body.summary.denied).toBeGreaterThan(0);
    expect(Array.isArray(statsRes.body.byDepartment)).toBe(true);
    expect(Array.isArray(statsRes.body.topDenied)).toBe(true);
  });

  test('INT-02: Role-aware dashboard overview returns only authorized department counts', async () => {
    const prod = request.agent(app);
    await prod.post('/api/auth/login').send({ email: 'production.manager@lunflow.test', password: DEMO_PASSWORD });
    const res = await prod.get('/api/dashboard/overview');
    expect(res.status).toBe(200);
    expect(res.body.stats.productionOrders).toBeGreaterThan(0);
    expect(res.body.stats.machines).toBeGreaterThan(0);
    expect(res.body.stats.payrollRecords).toBeUndefined();
    expect(res.body.stats.invoices).toBeUndefined();
  });
});
