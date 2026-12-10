'use strict';

const crypto = require('crypto');

const ALGORITHM = 'aes-256-gcm';
const IV_LENGTH = 12; // 96-bit nonce recommended for GCM
const PREFIX = 'enc:v1:';
const ENCRYPTED_PATTERN = /^enc:v1:([A-Za-z0-9+/]+={0,2}):([A-Za-z0-9+/]+={0,2}):([A-Za-z0-9+/]+={0,2})$/;

function parseKey(rawKey) {
  if (!rawKey || typeof rawKey !== 'string') {
    throw new Error('DATA_ENCRYPTION_KEY is required for AES-256-GCM encryption.');
  }
  const trimmed = rawKey.trim();
  let buf;
  if (/^[0-9a-fA-F]{64}$/.test(trimmed)) {
    buf = Buffer.from(trimmed, 'hex');
  } else {
    buf = Buffer.from(trimmed, 'base64');
  }
  if (buf.length !== 32) {
    throw new Error('DATA_ENCRYPTION_KEY must decode to exactly 32 bytes (256 bits) in hex or base64.');
  }
  return buf;
}

let cachedKey = null;
function getMasterKey() {
  if (cachedKey) return cachedKey;
  const rawKey = process.env.DATA_ENCRYPTION_KEY ?? require('../config/env').dataEncryptionKey;
  cachedKey = parseKey(rawKey);
  return cachedKey;
}

/**
 * Checks whether a value is already an AES-256-GCM encrypted envelope.
 */
function isEncrypted(value) {
  return typeof value === 'string' && ENCRYPTED_PATTERN.test(value);
}

/**
 * Encrypts a JSON-serializable value using AES-256-GCM with optional AAD.
 * Returns `enc:v1:<iv_b64>:<tag_b64>:<ciphertext_b64>`.
 */
function encryptField(value, aad = '', key = getMasterKey()) {
  if (value === undefined || value === null) return value;
  if (isEncrypted(value)) return value;

  const iv = crypto.randomBytes(IV_LENGTH);
  const cipher = crypto.createCipheriv(ALGORITHM, key, iv);
  if (aad) {
    cipher.setAAD(Buffer.from(String(aad), 'utf8'));
  }

  const plaintext = Buffer.from(JSON.stringify(value), 'utf8');
  const ciphertext = Buffer.concat([cipher.update(plaintext), cipher.final()]);
  const authTag = cipher.getAuthTag();

  return `${PREFIX}${iv.toString('base64')}:${authTag.toString('base64')}:${ciphertext.toString('base64')}`;
}

/**
 * Decrypts an `enc:v1:...` AES-256-GCM envelope back to its original value.
 * If the stored value is legacy plaintext (not matching `enc:v1:...`), returns it as-is.
 */
function decryptField(value, aad = '', key = getMasterKey()) {
  if (value === undefined || value === null) return value;
  if (typeof value !== 'string' || !value.startsWith(PREFIX)) {
    return value;
  }

  const match = value.match(ENCRYPTED_PATTERN);
  if (!match) {
    throw new Error('Malformed encrypted field envelope.');
  }

  const [, ivB64, tagB64, ctB64] = match;
  const iv = Buffer.from(ivB64, 'base64');
  const authTag = Buffer.from(tagB64, 'base64');
  const ciphertext = Buffer.from(ctB64, 'base64');

  const decipher = crypto.createDecipheriv(ALGORITHM, key, iv);
  if (aad) {
    decipher.setAAD(Buffer.from(String(aad), 'utf8'));
  }
  decipher.setAuthTag(authTag);

  const plaintext = Buffer.concat([decipher.update(ciphertext), decipher.final()]).toString('utf8');
  return JSON.parse(plaintext);
}

/**
 * Encrypts specified fields on a document using `${collection}:${docId}:${field}` as AAD.
 */
function encryptFields(doc, collection, fields, docId = doc?._id) {
  if (!doc || typeof doc !== 'object') return doc;
  const out = { ...doc };
  for (const field of fields) {
    if (out[field] !== undefined && out[field] !== null) {
      const aad = docId ? `${collection}:${docId}:${field}` : `${collection}:${field}`;
      out[field] = encryptField(out[field], aad);
    }
  }
  return out;
}

/**
 * Decrypts specified fields on a document using `${collection}:${docId}:${field}` as AAD.
 */
function decryptFields(doc, collection, fields, docId = doc?._id) {
  if (!doc || typeof doc !== 'object') return doc;
  const out = { ...doc };
  for (const field of fields) {
    if (out[field] !== undefined && out[field] !== null) {
      const aad = docId ? `${collection}:${docId}:${field}` : `${collection}:${field}`;
      out[field] = decryptField(out[field], aad);
    }
  }
  return out;
}

const SENSITIVE_FIELDS = Object.freeze({
  employees: ['salary'],
  contracts: ['baseSalary'],
  payroll: ['grossSalary', 'bonuses', 'deductions', 'netSalary'],
});

module.exports = {
  ALGORITHM,
  PREFIX,
  ENCRYPTED_PATTERN,
  SENSITIVE_FIELDS,
  parseKey,
  isEncrypted,
  encryptField,
  decryptField,
  encryptFields,
  decryptFields,
};
