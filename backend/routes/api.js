// backend/routes/api.js
const express = require('express');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const config = require('../config/config');
const ctrl = require('../controllers/rankingController');

const router = express.Router();

// Configure multer for file uploads
const uploadDir = path.join(__dirname, '../../', config.upload.uploadDir);
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
  console.log(`📁 Created upload directory: ${uploadDir}`);
}

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, uploadDir),
  filename: (req, file, cb) => {
    const unique = `${Date.now()}-${Math.round(Math.random() * 1e9)}`;
    cb(null, `${unique}${path.extname(file.originalname)}`);
  },
});

const fileFilter = (req, file, cb) => {
  const allowed = ['.csv', '.xlsx', '.xls'];
  const ext = path.extname(file.originalname).toLowerCase();
  if (allowed.includes(ext)) {
    cb(null, true);
  } else {
    cb(new Error(`File type ${ext} not allowed. Use CSV or Excel.`));
  }
};

const upload = multer({
  storage,
  fileFilter,
  limits: { fileSize: config.upload.maxFileSizeMB * 1024 * 1024 },
});

// ─────────────────────────────────────────────
// Routes
// ─────────────────────────────────────────────

// Health check
router.get('/health', (req, res) => {
  res.json({
    status: 'ok',
    env: config.server.nodeEnv,
    time: new Date().toISOString(),
    weights: config.weights,
  });
});

// File upload
router.post('/upload', upload.single('file'), ctrl.uploadFile);

// Manual entry
router.post('/students/manual', ctrl.addStudentManual);

// Compute rankings
router.post('/compute', ctrl.computeRankings);

// Get rankings (with filters)
router.get('/rankings', ctrl.getRankings);

// Student detail
router.get('/students/:rollNumber', ctrl.getStudentDetail);

// Teacher verify
router.put('/students/:rollNumber/verify', ctrl.verifyStudent);

// Export
router.get('/export', ctrl.exportRankings);

// Stats
router.get('/stats', ctrl.getStats);

// Config (weights info)
router.get('/config', (req, res) => {
  res.json({ success: true, weights: config.weights, penalties: config.penalties });
});

// Clear session
router.delete('/session', ctrl.clearSession);

// Error handler for multer
router.use((err, req, res, next) => {
  if (err.code === 'LIMIT_FILE_SIZE') {
    return res.status(400).json({ success: false, error: `File too large. Max ${config.upload.maxFileSizeMB}MB.` });
  }
  console.error('Route error:', err.message);
  res.status(400).json({ success: false, error: err.message });
});

module.exports = router;
