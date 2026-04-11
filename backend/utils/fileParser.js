// backend/utils/fileParser.js
const xlsx = require('xlsx');
const path = require('path');
const fs = require('fs');

console.log('📂 File parser loaded (CSV + Excel support)');

// Expected columns mapping (flexible headers)
const COLUMN_MAP = {
  name: ['name', 'student_name', 'full_name'],
  roll_number: ['roll_number', 'roll', 'roll_no', 'enrollment_no', 'id'],
  department: ['department', 'dept', 'branch'],
  year: ['year', 'academic_year', 'sem_year'],
  email: ['email', 'email_id'],
  cgpa_average: ['cgpa_average', 'cgpa', 'average_cgpa'],
  cgpa_highest: ['cgpa_highest', 'highest_cgpa', 'max_cgpa'],
  cgpa_lowest: ['cgpa_lowest', 'lowest_cgpa', 'min_cgpa'],
  backlogs: ['backlogs', 'backlog', 'arrears'],
  github_profile: ['github_profile', 'github', 'github_url', 'github_link'],
  linkedin_profile: ['linkedin_profile', 'linkedin', 'linkedin_url'],
  leetcode_problems_solved: ['leetcode_problems_solved', 'leetcode_solved', 'leetcode'],
  codeforces_rating: ['codeforces_rating', 'codeforces', 'cf_rating'],
  codechef_rating: ['codechef_rating', 'codechef', 'cc_rating'],
  gfg_score: ['gfg_score', 'gfg', 'geeksforgeeks_score'],
  project_count: ['project_count', 'projects', 'num_projects'],
  project_teacher_score: ['project_teacher_score', 'project_score', 'teacher_project_score'],
  patents_granted: ['patents_granted', 'patents_approved', 'granted_patents'],
  patents_failed: ['patents_failed', 'patents_rejected', 'failed_patents'],
  publications: ['publications', 'research_papers', 'papers'],
  extracurricular_score: ['extracurricular_score', 'extracurricular', 'extra_score', 'extra_curricular'],
  charity_score: ['charity_score', 'charity', 'social_work', 'charity_work'],
  teacher_feedback: ['teacher_feedback', 'teacher_score', 'feedback_score'],
  verified: ['verified', 'teacher_verified', 'is_verified'],
};

/**
 * Normalize a header key to match our schema
 */
function normalizeHeader(header) {
  const normalized = header.toLowerCase().trim().replace(/\s+/g, '_');
  for (const [key, aliases] of Object.entries(COLUMN_MAP)) {
    if (aliases.includes(normalized)) return key;
  }
  return normalized; // keep as-is if not mapped
}

/**
 * Parse a row object using normalized headers
 */
function parseRow(row, headerMap) {
  const student = {};
  for (const [originalKey, normalizedKey] of Object.entries(headerMap)) {
    const val = row[originalKey];
    student[normalizedKey] = val !== undefined && val !== null && val !== '' ? val : null;
  }
  // Defaults for numeric fields
  const numericFields = ['cgpa_average','cgpa_highest','cgpa_lowest','backlogs',
    'leetcode_problems_solved','codeforces_rating','codechef_rating','gfg_score',
    'project_count','project_teacher_score','patents_granted','patents_failed',
    'publications','extracurricular_score','charity_score','teacher_feedback'];
  numericFields.forEach(f => {
    student[f] = student[f] !== null ? parseFloat(student[f]) || 0 : 0;
  });

  student.verified = student.verified === true || student.verified === 'true' || student.verified === '1' || false;
  return student;
}

/**
 * Parse CSV string into student array
 */
function parseCSV(content) {
  console.log('📄 Parsing CSV data...');
  const lines = content.split('\n').filter(l => l.trim());
  if (lines.length < 2) throw new Error('CSV file must have a header row and at least one data row');

  const headers = lines[0].split(',').map(h => h.trim().replace(/"/g, ''));
  const headerMap = {};
  headers.forEach(h => { headerMap[h] = normalizeHeader(h); });

  console.log(`  Headers detected: ${headers.join(', ')}`);
  console.log(`  Rows to parse: ${lines.length - 1}`);

  const students = [];
  for (let i = 1; i < lines.length; i++) {
    const values = parseCSVLine(lines[i]);
    if (values.length === 0) continue;
    const row = {};
    headers.forEach((h, idx) => { row[h] = values[idx] || ''; });
    const student = parseRow(row, headerMap);
    if (student.name || student.roll_number) students.push(student);
  }

  console.log(`✅ CSV parsed: ${students.length} valid students`);
  return students;
}

function parseCSVLine(line) {
  const result = [];
  let current = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    if (line[i] === '"') { inQuotes = !inQuotes; continue; }
    if (line[i] === ',' && !inQuotes) { result.push(current.trim()); current = ''; continue; }
    current += line[i];
  }
  result.push(current.trim());
  return result;
}

/**
 * Parse Excel file (xlsx/xls)
 */
function parseExcel(filePath) {
  console.log(`📊 Parsing Excel: ${path.basename(filePath)}`);
  const workbook = xlsx.readFile(filePath);
  const sheetName = workbook.SheetNames[0];
  const sheet = workbook.Sheets[sheetName];
  const rows = xlsx.utils.sheet_to_json(sheet, { defval: '' });

  if (rows.length === 0) throw new Error('Excel file is empty or has no data rows');

  const sampleHeaders = Object.keys(rows[0]);
  console.log(`  Sheet: ${sheetName}, Columns: ${sampleHeaders.join(', ')}`);
  console.log(`  Rows: ${rows.length}`);

  const headerMap = {};
  sampleHeaders.forEach(h => { headerMap[h] = normalizeHeader(h); });

  const students = rows.map(row => parseRow(row, headerMap))
    .filter(s => s.name || s.roll_number);

  console.log(`✅ Excel parsed: ${students.length} valid students`);
  return students;
}

/**
 * Main parser — auto-detects format from file path and content
 */
function parseFile(filePath, content = null) {
  const ext = path.extname(filePath).toLowerCase();

  if (ext === '.csv') {
    const data = content || fs.readFileSync(filePath, 'utf8');
    return parseCSV(data);
  } else if (ext === '.xlsx' || ext === '.xls') {
    return parseExcel(filePath);
  } else {
    throw new Error(`Unsupported file format: ${ext}. Use CSV or Excel.`);
  }
}

module.exports = { parseFile, parseCSV, parseExcel };
