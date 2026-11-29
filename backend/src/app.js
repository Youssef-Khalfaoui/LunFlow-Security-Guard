'use strict';
const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const cookieParser = require('cookie-parser');
const rateLimit = require('express-rate-limit');
const config = require('./config/env');
const { sanitizeMiddleware } = require('./security/sanitize');
const { authenticateToken, csrfProtection } = require('./middleware/security');
const { errorHandler } = require('./middleware/errorHandler');

const authRoutes = require('./routes/authRoutes');
const dashboardRoutes = require('./routes/dashboardRoutes');
const hrRoutes = require('./routes/hrRoutes');
const financeRoutes = require('./routes/financeRoutes');
const logisticsRoutes = require('./routes/logisticsRoutes');
const productionRoutes = require('./routes/productionRoutes');
const selfServiceRoutes = require('./routes/selfServiceRoutes');
const adminRoutes = require('./routes/adminRoutes');

function createApp() {
  const app = express();

  app.disable('x-powered-by');
  app.use(helmet({ crossOriginResourcePolicy: { policy: 'same-site' } }));
  app.use(cors({
    origin: config.corsOrigin,
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'X-CSRF-Token'],
  }));
  app.use(cookieParser());
  app.use(express.json({ limit: '256kb' }));
  app.use(sanitizeMiddleware);

  const apiLimiter = rateLimit({
    windowMs: config.rateLimitWindowMs,
    max: config.rateLimitMax,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: 'RATE_LIMITED', message: 'Too many requests, please slow down.' },
  });
  app.use('/api', apiLimiter);

  // Public health probe (exposes no secrets or DB details)
  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', service: 'lunflow-securedata-api' });
  });

  // Auth routes (login is public; logout & me are protected inside authRoutes)
  app.use('/api/auth', authRoutes);

  // All business & admin routes require authentication + CSRF check on mutations
  app.use('/api/dashboard', authenticateToken, dashboardRoutes);
  app.use('/api/hr', authenticateToken, csrfProtection, hrRoutes);
  app.use('/api/finance', authenticateToken, csrfProtection, financeRoutes);
  app.use('/api/logistics', authenticateToken, csrfProtection, logisticsRoutes);
  app.use('/api/production', authenticateToken, csrfProtection, productionRoutes);
  app.use('/api/self-service', authenticateToken, csrfProtection, selfServiceRoutes);
  app.use('/api/admin', authenticateToken, csrfProtection, adminRoutes);

  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'NOT_FOUND', message: 'API endpoint not found.' });
  });

  app.use(errorHandler);
  return app;
}

module.exports = { createApp };
