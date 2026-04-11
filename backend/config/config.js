// backend/config/config.js
require('dotenv').config();

const config = {
  server: {
    port: parseInt(process.env.PORT) || 3000,
    nodeEnv: process.env.NODE_ENV || 'development',
  },
  session: {
    secret: process.env.SESSION_SECRET || 'fallback_secret_change_in_prod',
    cookieMaxAge: parseInt(process.env.COOKIE_MAX_AGE) || 86400000,
  },
  github: {
    token: process.env.GITHUB_TOKEN || '',
    apiBase: 'https://api.github.com',
  },
  upload: {
    maxFileSizeMB: parseInt(process.env.MAX_FILE_SIZE_MB) || 10,
    uploadDir: process.env.UPLOAD_DIR || 'uploads',
  },
  weights: {
    coding:   parseFloat(process.env.WEIGHT_CODING)   || 15,
    github:   parseFloat(process.env.WEIGHT_GITHUB)   || 20,
    projects: parseFloat(process.env.WEIGHT_PROJECTS) || 20,
    cgpa:     parseFloat(process.env.WEIGHT_CGPA)     || 10,
    research: parseFloat(process.env.WEIGHT_RESEARCH) || 20,
    extra:    parseFloat(process.env.WEIGHT_EXTRA)    || 5,
    charity:  parseFloat(process.env.WEIGHT_CHARITY)  || 5,
    teacher:  parseFloat(process.env.WEIGHT_TEACHER)  || 5,
  },
  penalties: {
    backlogPenalty:     parseFloat(process.env.BACKLOG_PENALTY)      || 2,
    patentGrantedBonus: parseFloat(process.env.PATENT_GRANTED_BONUS) || 10,
    patentFailedPenalty:parseFloat(process.env.PATENT_FAILED_PENALTY)|| 3,
  },
};

// Validate weights sum to 100
const weightSum = Object.values(config.weights).reduce((a, b) => a + b, 0);
if (Math.abs(weightSum - 100) > 0.01) {
  console.warn(`⚠️  WARNING: Weights sum to ${weightSum}, expected 100. Check your .env file.`);
} else {
  console.log(`✅ Weights validated: sum = ${weightSum}`);
}

module.exports = config;
