'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');

// Provide required env vars before loading crypto/env modules
process.env.JWT_SECRET = process.env.JWT_SECRET || 'test_jwt_secret_of_at_least_48_characters_long_000000';
process.env.DATA_ENCRYPTION_KEY = process.env.DATA_ENCRYPTION_KEY || crypto.randomBytes(32).toString('hex');
for (const k of [
  'LF_AUTH_SERVICE_PASSWORD', 'LF_AUDIT_WRITER_PASSWORD', 'LF_APP_ADMIN_PASSWORD',
  'LF_HR_MANAGER_PASSWORD', 'LF_HR_AGENT_PASSWORD', 'LF_FINANCE_MANAGER_PASSWORD',
  'LF_ACCOUNTANT_PASSWORD', 'LF_LOGISTICS_PASSWORD', 'LF_PRODUCTION_PASSWORD',
  'LF_AUDITOR_PASSWORD', 'LF_SELF_SERVICE_PASSWORD',
]) {
  process.env[k] = process.env[k] || 'test_pass';
}

const {
  ENCRYPTED_PATTERN,
  SENSITIVE_FIELDS,
  parseKey,
  isEncrypted,
  encryptField,
  decryptField,
  encryptFields,
  decryptFields,
} = require('../src/security/crypto');

test('encryptField and decryptField round-trip numbers including 0 and decimals', () => {
  for (const val of [0, 1850, 4200.75, 99999.99]) {
    const enc = encryptField(val, 'employees:EMP001:salary');
    assert.equal(isEncrypted(enc), true);
    assert.match(enc, ENCRYPTED_PATTERN);
    assert.equal(decryptField(enc, 'employees:EMP001:salary'), val);
  }
});

test('encryptField uses a fresh random IV each time (semantic security)', () => {
  const a = encryptField(4200, 'employees:EMP001:salary');
  const b = encryptField(4200, 'employees:EMP001:salary');
  assert.notEqual(a, b);
  assert.equal(decryptField(a, 'employees:EMP001:salary'), 4200);
  assert.equal(decryptField(b, 'employees:EMP001:salary'), 4200);
});

test('AES-256-GCM rejects tampered ciphertext, auth tag, or mismatched AAD', () => {
  const enc = encryptField(3900, 'employees:EMP002:salary');
  const parts = enc.split(':');

  // Mismatched AAD (e.g., swapping ciphertext to another employee or field)
  assert.throws(() => decryptField(enc, 'employees:EMP003:salary'));
  assert.throws(() => decryptField(enc, 'payroll:EMP002:netSalary'));

  // Tampered authTag
  const badTag = Buffer.from(parts[3], 'base64');
  badTag[0] ^= 0xff;
  const tamperedTag = [parts[0], parts[1], parts[2], badTag.toString('base64'), parts[4]].join(':');
  assert.throws(() => decryptField(tamperedTag, 'employees:EMP002:salary'));

  // Tampered ciphertext
  const badCt = Buffer.from(parts[4], 'base64');
  badCt[0] ^= 0xff;
  const tamperedCt = [parts[0], parts[1], parts[2], parts[3], badCt.toString('base64')].join(':');
  assert.throws(() => decryptField(tamperedCt, 'employees:EMP002:salary'));
});

test('encryptFields and decryptFields handle payroll and employee documents cleanly', () => {
  const payrollDoc = {
    _id: 'PAY-202610-EMP001',
    employeeId: 'EMP001',
    period: '2026-10',
    grossSalary: 4400,
    bonuses: 200,
    deductions: 880,
    netSalary: 3720,
    status: 'paid',
  };

  const encrypted = encryptFields(payrollDoc, 'payroll', SENSITIVE_FIELDS.payroll);
  for (const field of SENSITIVE_FIELDS.payroll) {
    assert.equal(isEncrypted(encrypted[field]), true);
  }
  assert.equal(encrypted.status, 'paid');
  assert.equal(encrypted.period, '2026-10');

  const decrypted = decryptFields(encrypted, 'payroll', SENSITIVE_FIELDS.payroll);
  assert.deepEqual(decrypted, payrollDoc);
});

test('decryptFields preserves omitted fields and legacy plaintext numbers', () => {
  const projected = { _id: 'EMP001', firstName: 'Youssef' };
  assert.deepEqual(decryptFields(projected, 'employees', SENSITIVE_FIELDS.employees), projected);

  const legacy = { _id: 'EMP001', salary: 4200 };
  assert.deepEqual(decryptFields(legacy, 'employees', SENSITIVE_FIELDS.employees), legacy);
});

test('parseKey accepts 32-byte hex or base64 and rejects invalid keys', () => {
  const hexKey = crypto.randomBytes(32).toString('hex');
  const b64Key = crypto.randomBytes(32).toString('base64');
  assert.equal(parseKey(hexKey).length, 32);
  assert.equal(parseKey(b64Key).length, 32);
  assert.throws(() => parseKey('too_short'));
  assert.throws(() => parseKey(''));
});
