'use strict';
const path = require('path');
const dotenv = require('dotenv');

// Load root .env (works whether started from repo root, backend/, or Jest)
dotenv.config({ path: path.resolve(__dirname, '../../../.env') });

function req(name, fallback) {
  const val = process.env[name] ?? fallback;
  if (val === undefined || val === '') {
    throw new Error(`Missing required environment variable: ${name}`);
  }
  return val;
}

const config = Object.freeze({
  nodeEnv: process.env.NODE_ENV || 'development',
  isProd: process.env.NODE_ENV === 'production',
  apiPort: parseInt(process.env.API_PORT || '4000', 10),
  corsOrigin: process.env.CORS_ORIGIN || 'http://localhost:5173',
  jwtSecret: req('JWT_SECRET'),
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '1h',
  bcryptRounds: parseInt(process.env.BCRYPT_ROUNDS || '12', 10),
  cookieSecure: process.env.COOKIE_SECURE === 'true',
  loginMaxAttempts: parseInt(process.env.LOGIN_MAX_ATTEMPTS || '5', 10),
  loginLockMinutes: parseInt(process.env.LOGIN_LOCK_MINUTES || '15', 10),
  rateLimitWindowMs: parseInt(process.env.RATE_LIMIT_WINDOW_MS || '900000', 10),
  rateLimitMax: parseInt(process.env.RATE_LIMIT_MAX || '1000', 10),
  loginRateLimitMax: parseInt(process.env.LOGIN_RATE_LIMIT_MAX || '50', 10),
  mongo: Object.freeze({
    host: process.env.MONGO_HOST || '127.0.0.1',
    port: parseInt(process.env.MONGO_PORT || '27018', 10),
    dbName: process.env.MONGO_DB || 'lunflow_securedata',
    tlsEnabled: process.env.MONGO_TLS !== 'false',
    tlsCAFile: process.env.MONGO_TLS_CA_FILE || path.resolve(__dirname, '../../../database/certs/ca.crt'),
    // Passwords for each least-privilege MongoDB identity (never exposed to clients)
    identities: Object.freeze({
      lf_auth_service: req('LF_AUTH_SERVICE_PASSWORD'),
      lf_audit_writer: req('LF_AUDIT_WRITER_PASSWORD'),
      lf_app_admin: req('LF_APP_ADMIN_PASSWORD'),
      lf_hr_manager: req('LF_HR_MANAGER_PASSWORD'),
      lf_hr_agent: req('LF_HR_AGENT_PASSWORD'),
      lf_finance_manager: req('LF_FINANCE_MANAGER_PASSWORD'),
      lf_accountant: req('LF_ACCOUNTANT_PASSWORD'),
      lf_logistics: req('LF_LOGISTICS_PASSWORD'),
      lf_production: req('LF_PRODUCTION_PASSWORD'),
      lf_auditor: req('LF_AUDITOR_PASSWORD'),
      lf_self_service: req('LF_SELF_SERVICE_PASSWORD'),
    }),
  }),
});

module.exports = config;
