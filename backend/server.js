// backend/server.js
require('dotenv').config();

const express = require('express');
const session = require('express-session');
const cookieParser = require('cookie-parser');
const cors = require('cors');
const path = require('path');
const fs = require('fs');

const config = require('./config/config');
const apiRoutes = require('./routes/api');

const app = express();

console.log('');
console.log('╔══════════════════════════════════════════════════╗');
console.log('║   🎓 Student Performance Ranking System           ║');
console.log('║   Server Starting...                              ║');
console.log('╚══════════════════════════════════════════════════╝');
console.log('');
console.log(`🌍 Environment: ${config.server.nodeEnv}`);
console.log(`🔌 Port: ${config.server.port}`);
console.log(`🔑 Session secret set: ${!!config.session.secret}`);
console.log(`🐙 GitHub token set: ${!!config.github.token}`);

// ─────────────────────────────────────────────
// Middleware
// ─────────────────────────────────────────────

app.use(cors({
  origin: config.server.nodeEnv === 'production' ? false : '*',
  credentials: true,
}));

app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));
app.use(cookieParser(config.session.secret));

// Session configuration
app.use(session({
  secret: config.session.secret,
  resave: false,
  saveUninitialized: false,
  cookie: {
    secure: config.server.nodeEnv === 'production',
    httpOnly: true,
    maxAge: config.session.cookieMaxAge,
    sameSite: 'lax',
  },
}));

// Request logger
app.use((req, res, next) => {
  console.log(`📡 ${new Date().toISOString().slice(11,19)} ${req.method} ${req.path}`);
  next();
});

// Static files (frontend)
const frontendPath = path.join(__dirname, '../frontend/public');
app.use(express.static(frontendPath));

// ─────────────────────────────────────────────
// API Routes
// ─────────────────────────────────────────────

app.use('/api', apiRoutes);

// ─────────────────────────────────────────────
// Serve frontend for all non-API routes (SPA)
// ─────────────────────────────────────────────

app.get('*', (req, res) => {
  const indexPath = path.join(frontendPath, 'index.html');
  if (fs.existsSync(indexPath)) {
    res.sendFile(indexPath);
  } else {
    res.status(404).send('Frontend not found. Make sure frontend/public/index.html exists.');
  }
});

// ─────────────────────────────────────────────
// Global Error Handler
// ─────────────────────────────────────────────

app.use((err, req, res, next) => {
  console.error('💥 Unhandled error:', err.message);
  res.status(500).json({
    success: false,
    error: config.server.nodeEnv === 'development' ? err.message : 'Internal server error',
  });
});

// ─────────────────────────────────────────────
// Start Server
// ─────────────────────────────────────────────

const server = app.listen(config.server.port, () => {
  console.log('');
  console.log(`✅ Server running at http://localhost:${config.server.port}`);
  console.log(`📊 API available at http://localhost:${config.server.port}/api`);
  console.log(`❤️  Health check: http://localhost:${config.server.port}/api/health`);
  console.log('');
});

// Graceful shutdown
process.on('SIGTERM', () => {
  console.log('\n⚠️  SIGTERM received. Gracefully shutting down...');
  server.close(() => {
    console.log('✅ Server closed');
    process.exit(0);
  });
});

process.on('SIGINT', () => {
  console.log('\n⚠️  SIGINT received. Shutting down...');
  server.close(() => process.exit(0));
});

module.exports = app;
