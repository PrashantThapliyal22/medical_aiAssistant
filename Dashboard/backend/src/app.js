/**
 * src/app.js — Express app without .listen()
 * server.js calls app.listen(); tests import this directly via supertest.
 */
require('dotenv').config();
require('express-async-errors');

const express   = require('express');
const helmet    = require('helmet');
const cors      = require('cors');
const rateLimit = require('express-rate-limit');
const path      = require('path');

const errorHandler = require('./middleware/errorHandler');
const routes       = require('./routes');

const app = express();

app.use(helmet());
app.use(cors({
  origin:      process.env.CLIENT_URL || 'http://localhost:3000',
  credentials: true,
}));

// Relaxed rate limit in test environment
if (process.env.NODE_ENV !== 'test') {
  app.use(rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 500,
    message: { error: 'Too many requests — please try again in a few minutes.' },
  }));
}

app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use('/api/v1', routes);
app.use('/uploads', (_req, res, next) => {
  res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
  next();
}, express.static(path.join(process.cwd(), 'uploads')));

app.get('/health', (_req, res) => res.json({ status: 'ok' }));

app.use(errorHandler);

module.exports = app;
