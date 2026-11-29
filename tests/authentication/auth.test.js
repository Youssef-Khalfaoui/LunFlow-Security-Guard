'use strict';
const request = require('supertest');
const jwt = require('jsonwebtoken');
const { createApp } = require('../../backend/src/app');
const config = require('../../backend/src/config/env');
const { closeAllPools } = require('../../backend/src/config/mongoPools');

const DEMO_PASSWORD = process.env.DEMO_PASSWORD || 'Lunflow@2026!';
let app;

beforeAll(() => {
  app = createApp();
});

afterAll(async () => {
  await closeAllPools();
});

describe('Authentication & Session Security', () => {
  test('T-AUTH-01: Unauthenticated request to protected endpoint returns 401', async () => {
    const res = await request(app).get('/api/hr/employees');
    expect(res.status).toBe(401);
    expect(res.body.error).toBe('UNAUTHENTICATED');
  });

  test('T-AUTH-02: Invalid JWT signature returns 401 TOKEN_INVALID', async () => {
    const fakeToken = jwt.sign({ sub: 'USR002', tv: 0 }, 'wrong-secret-key', { algorithm: 'HS256' });
    const res = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${fakeToken}`);
    expect(res.status).toBe(401);
    expect(res.body.error).toBe('TOKEN_INVALID');
  });

  test('T-AUTH-03: Expired JWT returns 401 TOKEN_EXPIRED', async () => {
    const expired = jwt.sign({ sub: 'USR002', tv: 0 }, config.jwtSecret, { algorithm: 'HS256', expiresIn: '-10s' });
    const res = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${expired}`);
    expect(res.status).toBe(401);
    expect(res.body.error).toBe('TOKEN_EXPIRED');
  });

  test('T-AUTH-04: Valid login sets httpOnly access cookie and CSRF cookie, returns user without passwordHash', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: 'hr.agent@lunflow.test', password: DEMO_PASSWORD });
    expect(res.status).toBe(200);
    expect(res.body.user.role).toBe('HR_AGENT');
    expect(res.body.user.passwordHash).toBeUndefined();
    expect(res.body.csrfToken).toBeTruthy();
    const cookies = res.headers['set-cookie'] || [];
    expect(cookies.some((c) => c.startsWith('lf_access_token=') && c.includes('HttpOnly'))).toBe(true);
    expect(cookies.some((c) => c.startsWith('lf_csrf_token='))).toBe(true);
  });

  test('T-AUTH-05: Disabled account cannot log in (403 ACCOUNT_DISABLED)', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: 'disabled.agent@lunflow.test', password: DEMO_PASSWORD });
    expect(res.status).toBe(403);
    expect(res.body.error).toBe('ACCOUNT_DISABLED');
  });

  test('T-AUTH-06: Wrong password returns 401 INVALID_CREDENTIALS', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: 'auditor@lunflow.test', password: 'WrongPassword123!' });
    expect(res.status).toBe(401);
    expect(res.body.error).toBe('INVALID_CREDENTIALS');
  });

  test('T-AUTH-07: NoSQL injection payload in login body is blocked with 400', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: { $ne: '' }, password: { $gt: '' } });
    expect(res.status).toBe(400);
    expect(res.body.error).toBe('INVALID_INPUT');
  });

  test('T-AUTH-08: Cookie-authenticated mutation without CSRF header is blocked (403)', async () => {
    const agent = request.agent(app);
    const loginRes = await agent
      .post('/api/auth/login')
      .send({ email: 'accountant@lunflow.test', password: DEMO_PASSWORD });
    expect(loginRes.status).toBe(200);

    const res = await agent
      .post('/api/finance/expenses')
      .send({ department: 'FINANCE', category: 'office', amount: 50, currency: 'TND' });
    expect(res.status).toBe(403);
    expect(res.body.error).toBe('CSRF_TOKEN_INVALID');
  });

  test('T-AUTH-09: Logout revokes existing JWT immediately via tokenVersion', async () => {
    const agent = request.agent(app);
    const loginRes = await agent
      .post('/api/auth/login')
      .send({ email: 'auditor@lunflow.test', password: DEMO_PASSWORD });
    expect(loginRes.status).toBe(200);
    const cookies = loginRes.headers['set-cookie'];
    const csrf = loginRes.body.csrfToken;

    const logoutRes = await agent
      .post('/api/auth/logout')
      .set('X-CSRF-Token', csrf);
    expect(logoutRes.status).toBe(200);

    // Replay the old cookie after logout -> must be rejected
    const replay = await request(app)
      .get('/api/auth/me')
      .set('Cookie', cookies);
    expect(replay.status).toBe(401);
    expect(replay.body.error).toBe('TOKEN_REVOKED');
  });
});
