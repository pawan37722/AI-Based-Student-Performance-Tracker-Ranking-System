// backend/utils/scoring.js
const config = require('../config/config');

console.log('📐 Scoring engine loaded with weights:', config.weights);

/**
 * Normalize a value against the max in the dataset
 * normalized_score = (student_value / max_value) * weight
 */
function normalize(value, maxValue, weight) {
  if (!maxValue || maxValue === 0) return 0;
  const norm = (parseFloat(value) / parseFloat(maxValue)) * parseFloat(weight);
  return Math.max(0, norm); // never negative from normalization
}

/**
 * Extract GitHub username from URL
 */
function extractGithubUsername(url) {
  if (!url) return null;
  const match = url.match(/github\.com\/([a-zA-Z0-9-]+)/);
  return match ? match[1] : url.trim();
}

/**
 * Compute raw coding score from profile data
 * Combines LeetCode problems, Codeforces rating, CodeChef rating, GFG score
 */
function computeCodingRaw(student) {
  let score = 0;
  if (student.leetcode_problems_solved) score += parseFloat(student.leetcode_problems_solved) * 1.0;
  if (student.codeforces_rating) score += parseFloat(student.codeforces_rating) * 0.1;
  if (student.codechef_rating) score += parseFloat(student.codechef_rating) * 0.1;
  if (student.gfg_score) score += parseFloat(student.gfg_score) * 0.5;
  return score;
}

/**
 * Compute raw GitHub score from API data
 */
function computeGithubRaw(githubData) {
  if (!githubData) return 0;
  const repos = (githubData.public_repos || 0) * 2;
  const followers = (githubData.followers || 0) * 0.5;
  const contributions = (githubData.contributions || 0) * 1.5;
  const stars = (githubData.total_stars || 0) * 1.0;
  return repos + followers + contributions + stars;
}

/**
 * Compute raw CGPA score with backlog penalties
 */
function computeAcademicRaw(student) {
  const cgpa = parseFloat(student.cgpa_average) || 0;
  const backlogs = parseInt(student.backlogs) || 0;
  const penalty = backlogs * config.penalties.backlogPenalty;
  return Math.max(0, cgpa - penalty);
}

/**
 * Compute research/patent score
 */
function computeResearchRaw(student) {
  const patentsGranted = parseInt(student.patents_granted) || 0;
  const patentsFailed = parseInt(student.patents_failed) || 0;
  const publications = parseInt(student.publications) || 0;

  const bonus = patentsGranted * config.penalties.patentGrantedBonus;
  const penalty = patentsFailed * config.penalties.patentFailedPenalty;
  const pubScore = publications * 3;

  return Math.max(0, bonus - penalty + pubScore);
}

/**
 * Compute project score using teacher-assigned scores and count
 */
function computeProjectRaw(student) {
  const count = parseInt(student.project_count) || 0;
  const teacherScore = parseFloat(student.project_teacher_score) || 0;
  return (count * 2) + (teacherScore * 5); // teacher score out of 10, weighted heavily
}

/**
 * Main scoring function — takes an array of students with raw data
 * Returns students with all scores computed
 */
function computeAllScores(students, githubDataMap = {}) {
  console.log(`\n🔢 Computing scores for ${students.length} students...`);

  // Step 1: Compute raw scores for normalization
  const rawScores = students.map(s => ({
    codingRaw: computeCodingRaw(s),
    githubRaw: computeGithubRaw(githubDataMap[s.roll_number]),
    academicRaw: computeAcademicRaw(s),
    researchRaw: computeResearchRaw(s),
    projectRaw: computeProjectRaw(s),
    extraRaw: parseFloat(s.extracurricular_score) || 0,
    charityRaw: parseFloat(s.charity_score) || 0,
    teacherRaw: parseFloat(s.teacher_feedback) || 0,
  }));

  // Step 2: Find maximums for normalization
  const maxValues = {
    coding:   Math.max(...rawScores.map(r => r.codingRaw), 1),
    github:   Math.max(...rawScores.map(r => r.githubRaw), 1),
    academic: Math.max(...rawScores.map(r => r.academicRaw), 1),
    research: Math.max(...rawScores.map(r => r.researchRaw), 1),
    project:  Math.max(...rawScores.map(r => r.projectRaw), 1),
    extra:    Math.max(...rawScores.map(r => r.extraRaw), 1),
    charity:  Math.max(...rawScores.map(r => r.charityRaw), 1),
    teacher:  10, // teacher feedback is always out of 10
  };

  console.log('📊 Max values for normalization:', maxValues);

  // Step 3: Compute normalized + weighted scores
  const scoredStudents = students.map((student, i) => {
    const raw = rawScores[i];
    const w = config.weights;

    const codingScore   = normalize(raw.codingRaw,   maxValues.coding,   w.coding);
    const githubScore   = normalize(raw.githubRaw,   maxValues.github,   w.github);
    const academicScore = normalize(raw.academicRaw, maxValues.academic, w.cgpa);
    const researchScore = normalize(raw.researchRaw, maxValues.research, w.research);
    const projectScore  = normalize(raw.projectRaw,  maxValues.project,  w.projects);
    const extraScore    = normalize(raw.extraRaw,     maxValues.extra,    w.extra);
    const charityScore  = normalize(raw.charityRaw,  maxValues.charity,  w.charity);
    const teacherScore  = normalize(raw.teacherRaw,  maxValues.teacher,  w.teacher);

    const finalScore = codingScore + githubScore + academicScore + researchScore +
                       projectScore + extraScore + charityScore + teacherScore;

    return {
      ...student,
      github_username: extractGithubUsername(student.github_profile),
      scores: {
        coding:   +codingScore.toFixed(3),
        github:   +githubScore.toFixed(3),
        academic: +academicScore.toFixed(3),
        research: +researchScore.toFixed(3),
        project:  +projectScore.toFixed(3),
        extra:    +extraScore.toFixed(3),
        charity:  +charityScore.toFixed(3),
        teacher:  +teacherScore.toFixed(3),
        final:    +finalScore.toFixed(3),
      },
      raw: raw,
    };
  });

  // Step 4: Assign overall ranks
  const sortedOverall = [...scoredStudents].sort((a, b) => b.scores.final - a.scores.final);
  sortedOverall.forEach((s, i) => { s.ranks = s.ranks || {}; s.ranks.overall = i + 1; });

  // Step 5: Assign department-wise ranks
  const departments = [...new Set(scoredStudents.map(s => s.department))];
  departments.forEach(dept => {
    const deptStudents = scoredStudents.filter(s => s.department === dept);
    const sorted = [...deptStudents].sort((a, b) => b.scores.final - a.scores.final);
    sorted.forEach((s, i) => { s.ranks.department = i + 1; });
  });

  // Step 6: Category ranks
  const categories = ['coding', 'github', 'academic', 'research', 'project'];
  categories.forEach(cat => {
    const sorted = [...scoredStudents].sort((a, b) => b.scores[cat] - a.scores[cat]);
    sorted.forEach((s, i) => { s.ranks[`${cat}_overall`] = i + 1; });
    departments.forEach(dept => {
      const deptStudents = scoredStudents.filter(s => s.department === dept);
      const deptSorted = [...deptStudents].sort((a, b) => b.scores[cat] - a.scores[cat]);
      deptSorted.forEach((s, i) => { s.ranks[`${cat}_dept`] = i + 1; });
    });
  });

  console.log(`✅ Scoring complete. Top student: ${sortedOverall[0]?.name} with ${sortedOverall[0]?.scores.final.toFixed(2)} pts`);

  return scoredStudents;
}

module.exports = { computeAllScores, extractGithubUsername };
