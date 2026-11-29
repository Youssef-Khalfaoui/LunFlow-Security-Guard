'use strict';
const express = require('express');
const rateLimit = require('express-rate-limit');
const config = require('../config/env');
const { login, logout, me } = require('../controllers/authController');
const { authenticateToken, csrfProtection } = require('../middleware/security');

const router = express.Router();

const loginLimiter = rateLimit({
  windowMs: config.rateLimitWindowMs,
  max: config.loginRateLimitMax,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'RATE_LIMITED', message: 'Too many login attempts. Please try again later.' },
});

router.post('/login', loginLimiter, login);
router.post('/logout', authenticateToken, csrfProtection, logout);
router.get('/me', authenticateToken, me);

module.exports = router;
