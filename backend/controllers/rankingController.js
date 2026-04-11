// backend/controllers/rankingController.js
const { computeAllScores } = require('../utils/scoring');
const { fetchGithubBatch } = require('../utils/githubFetcher');
const { parseFile } = require('../utils/fileParser');
const config = require('../config/config');
const xlsx = require('xlsx');
const path = require('path');
const fs = require('fs');

// In-memory store (session-backed for single-instance deployments)
// In production, use Redis or a DB
let globalStudentStore = {};

console.log('🎮 Ranking controller initialized');

/**
 * POST /api/upload
 * Accepts CSV or Excel file upload
 */
async function uploadFile(req, res) {
  console.log('\n📥 [uploadFile] Request received');

  if (!req.file) {
    console.warn('❌ No file in request');
    return res.status(400).json({ success: false, error: 'No file uploaded' });
  }

  console.log(`  File: ${req.file.originalname} (${(req.file.size / 1024).toFixed(1)} KB)`);

  try {
    const students = parseFile(req.file.path);
    console.log(`  Parsed ${students.length} students`);

    // Store in session
    const sessionId = req.session.id;
    req.session.fileRef = {
      filename: req.file.originalname,
      uploadedAt: new Date().toISOString(),
      studentCount: students.length,
    };
    req.session.students = students;
    req.session.rankingsReady = false;

    // Cleanup temp file
    fs.unlink(req.file.path, () => {});

    res.json({
      success: true,
      message: `Parsed ${students.length} students from ${req.file.originalname}`,
      studentCount: students.length,
      preview: students.slice(0, 5),
      departments: [...new Set(students.map(s => s.department).filter(Boolean))],
    });

  } catch (err) {
    console.error('❌ Upload error:', err.message);
    fs.unlink(req.file.path, () => {});
    res.status(400).json({ success: false, error: err.message });
  }
}

/**
 * POST /api/students/manual
 * Add a single student via form
 */
async function addStudentManual(req, res) {
  console.log('\n📝 [addStudentManual] Adding student:', req.body.name);

  if (!req.session.students) req.session.students = [];

  const student = { ...req.body, verified: false };
  req.session.students.push(student);
  req.session.rankingsReady = false;

  console.log(`  Total students in session: ${req.session.students.length}`);

  res.json({
    success: true,
    message: `Student ${student.name} added`,
    total: req.session.students.length,
  });
}

/**
 * POST /api/compute
 * Trigger scoring computation
 */
async function computeRankings(req, res) {
  console.log('\n⚙️  [computeRankings] Starting computation...');

  const students = req.session.students;
  if (!students || students.length === 0) {
    console.warn('❌ No students in session');
    return res.status(400).json({ success: false, error: 'No student data found. Please upload a file first.' });
  }

  console.log(`  Students to process: ${students.length}`);

  try {
    // Fetch GitHub data
    const skipGithub = req.body.skipGithub === true || req.query.skipGithub === 'true';
    let githubDataMap = {};

    if (!skipGithub) {
      githubDataMap = await fetchGithubBatch(students);
    } else {
      console.log('  ⏭️  Skipping GitHub fetch (skipGithub=true)');
    }

    // Compute scores
    const rankedStudents = computeAllScores(students, githubDataMap);

    // Save to session
    req.session.rankedStudents = rankedStudents;
    req.session.rankingsReady = true;
    req.session.computedAt = new Date().toISOString();

    const topStudent = [...rankedStudents].sort((a, b) => b.scores.final - a.scores.final)[0];

    console.log(`✅ Computation complete. Top: ${topStudent?.name}`);

    res.json({
      success: true,
      message: `Rankings computed for ${rankedStudents.length} students`,
      computedAt: req.session.computedAt,
      topStudent: topStudent ? { name: topStudent.name, score: topStudent.scores.final } : null,
    });

  } catch (err) {
    console.error('❌ Compute error:', err.message);
    res.status(500).json({ success: false, error: err.message });
  }
}

/**
 * GET /api/rankings
 * Return ranked students with filters
 */
function getRankings(req, res) {
  console.log('\n📊 [getRankings] Fetching rankings...');

  const rankedStudents = req.session.rankedStudents;
  if (!rankedStudents) {
    return res.status(404).json({ success: false, error: 'No rankings computed yet. Run /api/compute first.' });
  }

  let filtered = [...rankedStudents];

  // Filter by department
  if (req.query.department && req.query.department !== 'all') {
    filtered = filtered.filter(s => s.department === req.query.department);
    console.log(`  Filter dept: ${req.query.department} → ${filtered.length} students`);
  }

  // Filter by year
  if (req.query.year && req.query.year !== 'all') {
    filtered = filtered.filter(s => String(s.year) === String(req.query.year));
    console.log(`  Filter year: ${req.query.year} → ${filtered.length} students`);
  }

  // Search by name or roll
  if (req.query.search) {
    const q = req.query.search.toLowerCase();
    filtered = filtered.filter(s =>
      (s.name || '').toLowerCase().includes(q) ||
      (s.roll_number || '').toLowerCase().includes(q)
    );
    console.log(`  Search: "${req.query.search}" → ${filtered.length} results`);
  }

  // Sort
  const sortBy = req.query.sortBy || 'final';
  filtered.sort((a, b) => (b.scores[sortBy] || b.scores.final) - (a.scores[sortBy] || a.scores.final));

  // Pagination
  const page = parseInt(req.query.page) || 1;
  const limit = parseInt(req.query.limit) || 50;
  const total = filtered.length;
  const paginated = filtered.slice((page - 1) * limit, page * limit);

  const departments = [...new Set(rankedStudents.map(s => s.department).filter(Boolean))];
  const years = [...new Set(rankedStudents.map(s => s.year).filter(Boolean))];

  res.json({
    success: true,
    total,
    page,
    limit,
    pages: Math.ceil(total / limit),
    departments,
    years,
    weights: config.weights,
    computedAt: req.session.computedAt,
    students: paginated,
  });
}

/**
 * GET /api/students/:rollNumber
 * Get a single student's detailed profile
 */
function getStudentDetail(req, res) {
  const rankedStudents = req.session.rankedStudents || req.session.students;
  if (!rankedStudents) {
    return res.status(404).json({ success: false, error: 'No student data found' });
  }

  const student = rankedStudents.find(s =>
    String(s.roll_number).toLowerCase() === String(req.params.rollNumber).toLowerCase()
  );

  if (!student) {
    return res.status(404).json({ success: false, error: 'Student not found' });
  }

  res.json({ success: true, student });
}

/**
 * PUT /api/students/:rollNumber/verify
 * Teacher verifies a student's profile data
 */
function verifyStudent(req, res) {
  console.log(`\n✅ [verifyStudent] Verifying: ${req.params.rollNumber}`);

  const students = req.session.students;
  const rankedStudents = req.session.rankedStudents;

  const update = (arr) => {
    const idx = arr?.findIndex(s => String(s.roll_number) === String(req.params.rollNumber));
    if (idx !== -1 && arr) {
      arr[idx].verified = true;
      arr[idx].verified_by = req.body.teacher_name || 'Teacher';
      arr[idx].verified_at = new Date().toISOString();
      if (req.body.notes) arr[idx].teacher_notes = req.body.notes;
    }
    return idx;
  };

  const idx1 = update(students);
  update(rankedStudents);

  if (idx1 === -1) {
    return res.status(404).json({ success: false, error: 'Student not found' });
  }

  req.session.students = students;
  req.session.rankedStudents = rankedStudents;

  res.json({ success: true, message: `Student ${req.params.rollNumber} verified` });
}

/**
 * GET /api/export/csv
 * Export rankings as CSV
 */
function exportCSV(res, students) {
  const headers = [
    'Overall Rank','Dept Rank','Roll Number','Name','Department','Year',
    'Final Score','Coding Score','GitHub Score','Academic Score',
    'Research Score','Project Score','Teacher Score',
    'CGPA','Backlogs','Patents Granted','Patents Failed',
    'GitHub Profile','Verified'
  ];

  const rows = students.map(s => [
    s.ranks?.overall || '',
    s.ranks?.department || '',
    s.roll_number || '',
    s.name || '',
    s.department || '',
    s.year || '',
    (s.scores?.final || 0).toFixed(3),
    (s.scores?.coding || 0).toFixed(3),
    (s.scores?.github || 0).toFixed(3),
    (s.scores?.academic || 0).toFixed(3),
    (s.scores?.research || 0).toFixed(3),
    (s.scores?.project || 0).toFixed(3),
    (s.scores?.teacher || 0).toFixed(3),
    s.cgpa_average || '',
    s.backlogs || 0,
    s.patents_granted || 0,
    s.patents_failed || 0,
    s.github_profile || '',
    s.verified ? 'Yes' : 'No',
  ]);

  return [headers, ...rows].map(r => r.map(v => `"${v}"`).join(',')).join('\n');
}

/**
 * GET /api/export
 * Export as CSV or Excel
 */
function exportRankings(req, res) {
  console.log('\n📤 [exportRankings] Format:', req.query.format);

  const rankedStudents = req.session.rankedStudents;
  if (!rankedStudents) {
    return res.status(404).json({ success: false, error: 'No rankings to export' });
  }

  const sorted = [...rankedStudents].sort((a, b) => (a.ranks?.overall || 999) - (b.ranks?.overall || 999));

  if (req.query.format === 'excel') {
    const wsData = [
      ['Overall Rank','Dept Rank','Roll Number','Name','Department','Year',
       'Final Score','Coding Score','GitHub Score','Academic Score',
       'Research Score','Project Score','Teacher Score',
       'CGPA','Backlogs','Patents Granted','GitHub Profile','Verified'],
      ...sorted.map(s => [
        s.ranks?.overall, s.ranks?.department, s.roll_number, s.name,
        s.department, s.year,
        +(s.scores?.final||0).toFixed(3), +(s.scores?.coding||0).toFixed(3),
        +(s.scores?.github||0).toFixed(3), +(s.scores?.academic||0).toFixed(3),
        +(s.scores?.research||0).toFixed(3), +(s.scores?.project||0).toFixed(3),
        +(s.scores?.teacher||0).toFixed(3),
        s.cgpa_average, s.backlogs, s.patents_granted,
        s.github_profile, s.verified ? 'Yes' : 'No',
      ])
    ];

    const wb = xlsx.utils.book_new();
    const ws = xlsx.utils.aoa_to_sheet(wsData);
    xlsx.utils.book_append_sheet(wb, ws, 'Rankings');

    const buf = xlsx.write(wb, { type: 'buffer', bookType: 'xlsx' });
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', 'attachment; filename=student_rankings.xlsx');
    return res.send(buf);
  }

  // Default: CSV
  const csv = exportCSV(res, sorted);
  res.setHeader('Content-Type', 'text/csv');
  res.setHeader('Content-Disposition', 'attachment; filename=student_rankings.csv');
  return res.send(csv);
}

/**
 * GET /api/stats
 * Summary statistics
 */
function getStats(req, res) {
  const students = req.session.rankedStudents || req.session.students;
  if (!students) return res.json({ success: true, stats: null });

  const dept = {};
  students.forEach(s => {
    if (!dept[s.department]) dept[s.department] = 0;
    dept[s.department]++;
  });

  const scores = students.filter(s => s.scores).map(s => s.scores.final);
  const avg = scores.length ? scores.reduce((a, b) => a + b, 0) / scores.length : 0;

  res.json({
    success: true,
    stats: {
      total: students.length,
      departments: dept,
      verified: students.filter(s => s.verified).length,
      averageScore: +avg.toFixed(3),
      rankingsReady: !!req.session.rankingsReady,
      computedAt: req.session.computedAt,
    }
  });
}

/**
 * DELETE /api/session
 * Clear all data
 */
function clearSession(req, res) {
  console.log('\n🗑️  [clearSession] Clearing all session data');
  req.session.destroy(() => {
    res.json({ success: true, message: 'Session cleared' });
  });
}

module.exports = {
  uploadFile, addStudentManual, computeRankings,
  getRankings, getStudentDetail, verifyStudent,
  exportRankings, getStats, clearSession,
};
