// scripts/generateSampleData.js
// Generates 200 student sample records for testing

const fs = require('fs');
const path = require('path');
const xlsx = require('xlsx');

console.log('\n🎲 Generating 200 student sample records...\n');

const departments = ['CSE', 'ECE', 'ME', 'CE', 'IT', 'EEE'];
const firstNames = [
  'Arjun','Priya','Rahul','Sneha','Vikram','Anjali','Rohit','Divya',
  'Amit','Kavya','Suresh','Pooja','Kiran','Neha','Harish','Swathi',
  'Rajesh','Lakshmi','Venkat','Meera','Aditya','Shreya','Manoj','Ritu',
  'Srinivas','Deepika','Prasad','Ananya','Naveen','Bhavna','Ravi','Simran',
  'Ganesh','Kritika','Siddharth','Pallavi','Kunal','Shweta','Tarun','Megha',
  'Vivek','Tanvi','Ajay','Yamini','Nikhil','Sonal','Sachin','Preeti',
  'Sandeep','Rashmi','Varun','Chitra','Ashok','Nandita','Dinesh','Vinita',
];

const lastNames = [
  'Sharma','Patel','Reddy','Singh','Kumar','Nair','Rao','Gupta',
  'Joshi','Mehta','Shah','Verma','Iyer','Pillai','Agarwal','Mishra',
  'Pandey','Sinha','Tiwari','Chauhan','Saxena','Dubey','Bose','Das',
  'Chatterjee','Mukherjee','Ghosh','Banerjee','Roy','Sen','Malhotra','Kapoor',
];

function rand(min, max, decimals = 0) {
  const val = Math.random() * (max - min) + min;
  return decimals > 0 ? parseFloat(val.toFixed(decimals)) : Math.round(val);
}

function pick(arr) { return arr[Math.floor(Math.random() * arr.length)]; }

function githubUsername(name) {
  return name.toLowerCase().replace(/\s+/g, '') + rand(10, 999);
}

const students = [];
const year = 2024;

for (let i = 1; i <= 200; i++) {
  const dept = departments[Math.floor((i - 1) / Math.ceil(200 / departments.length))];
  const firstName = pick(firstNames);
  const lastName = pick(lastNames);
  const name = `${firstName} ${lastName}`;
  const roll = `${dept}${year}${String(i).padStart(3, '0')}`;

  const cgpaAvg = rand(5.5, 9.8, 2);
  const cgpaHigh = Math.min(10, cgpaAvg + rand(0.2, 1.5, 2));
  const cgpaLow = Math.max(4.0, cgpaAvg - rand(0.2, 2.0, 2));
  const backlogs = Math.random() < 0.15 ? rand(1, 3) : 0;

  const hasLeetcode = Math.random() > 0.2;
  const hasCodeforces = Math.random() > 0.5;
  const hasCodechef = Math.random() > 0.4;
  const hasGFG = Math.random() > 0.3;
  const hasGithub = Math.random() > 0.15;

  const patentsGranted = Math.random() < 0.08 ? rand(1, 2) : 0;
  const patentsFailed = Math.random() < 0.05 ? rand(1, 1) : 0;
  const publications = Math.random() < 0.12 ? rand(1, 4) : 0;

  const ghUser = hasGithub ? githubUsername(firstName) : '';

  students.push({
    name,
    roll_number: roll,
    department: dept,
    year,
    email: `${firstName.toLowerCase()}.${lastName.toLowerCase()}@college.edu`,
    cgpa_average: cgpaAvg,
    cgpa_highest: parseFloat(cgpaHigh.toFixed(2)),
    cgpa_lowest: parseFloat(cgpaLow.toFixed(2)),
    backlogs,
    github_profile: hasGithub ? `https://github.com/${ghUser}` : '',
    linkedin_profile: `https://linkedin.com/in/${firstName.toLowerCase()}${lastName.toLowerCase()}`,
    leetcode_problems_solved: hasLeetcode ? rand(20, 850) : 0,
    codeforces_rating: hasCodeforces ? rand(800, 2200) : 0,
    codechef_rating: hasCodechef ? rand(1200, 2500) : 0,
    gfg_score: hasGFG ? rand(50, 600) : 0,
    project_count: rand(0, 8),
    project_teacher_score: rand(3, 10, 1),
    patents_granted: patentsGranted,
    patents_failed: patentsFailed,
    publications,
    extracurricular_score: rand(0, 10, 1),
    charity_score: rand(0, 10, 1),
    teacher_feedback: rand(4, 10, 1),
    verified: Math.random() < 0.3,
  });
}

// ─── Write CSV ────────────────────────────────────────────
const csvDir = path.join(__dirname, '../sample-data');
if (!fs.existsSync(csvDir)) fs.mkdirSync(csvDir, { recursive: true });

const headers = Object.keys(students[0]);
const csvContent = [
  headers.join(','),
  ...students.map(s => headers.map(h => {
    const v = s[h] ?? '';
    return typeof v === 'string' && v.includes(',') ? `"${v}"` : v;
  }).join(','))
].join('\n');

const csvPath = path.join(csvDir, 'sample_students_200.csv');
fs.writeFileSync(csvPath, csvContent, 'utf8');
console.log(`✅ CSV written: ${csvPath}`);

// ─── Write Excel ──────────────────────────────────────────
const wb = xlsx.utils.book_new();
const wsData = [headers, ...students.map(s => headers.map(h => s[h] ?? ''))];
const ws = xlsx.utils.aoa_to_sheet(wsData);

// Column widths
ws['!cols'] = headers.map(h => ({ wch: Math.max(h.length + 4, 12) }));

xlsx.utils.book_append_sheet(wb, ws, 'Students');

// Summary sheet
const deptCounts = {};
students.forEach(s => { deptCounts[s.department] = (deptCounts[s.department] || 0) + 1; });
const summaryData = [
  ['Department', 'Count'],
  ...Object.entries(deptCounts),
  ['', ''],
  ['Total Students', students.length],
  ['With GitHub', students.filter(s => s.github_profile).length],
  ['With Patents', students.filter(s => s.patents_granted > 0).length],
  ['With Backlogs', students.filter(s => s.backlogs > 0).length],
  ['Avg CGPA', (students.reduce((a, s) => a + s.cgpa_average, 0) / students.length).toFixed(2)],
];
const ws2 = xlsx.utils.aoa_to_sheet(summaryData);
xlsx.utils.book_append_sheet(wb, ws2, 'Summary');

const excelPath = path.join(csvDir, 'sample_students_200.xlsx');
xlsx.writeFile(wb, excelPath);
console.log(`✅ Excel written: ${excelPath}`);

// Print preview
console.log('\n📊 Sample Data Preview (first 5):');
students.slice(0, 5).forEach((s, i) => {
  console.log(`  ${i+1}. ${s.name} [${s.roll_number}] — CGPA: ${s.cgpa_average}, LeetCode: ${s.leetcode_problems_solved}, Patents: ${s.patents_granted}`);
});

console.log('\n📈 Dataset Summary:');
console.log(`  Total: ${students.length} students`);
Object.entries(deptCounts).forEach(([d, c]) => console.log(`  ${d}: ${c} students`));
console.log(`  With GitHub: ${students.filter(s => s.github_profile).length}`);
console.log(`  With Backlogs: ${students.filter(s => s.backlogs > 0).length}`);
console.log(`  With Patents Granted: ${students.filter(s => s.patents_granted > 0).length}`);
console.log(`  With Publications: ${students.filter(s => s.publications > 0).length}`);
console.log('\n✅ Sample data generation complete!\n');
