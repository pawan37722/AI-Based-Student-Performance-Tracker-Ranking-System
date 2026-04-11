# Student Performance Ranking System — README

## 🚀 Quick Start

### 1. Install dependencies
```bash
npm install
```

### 2. Configure environment
```bash
cp .env.example .env
# Edit .env with your values (GitHub token, session secret, etc.)
```

### 3. Generate sample data (200 students)
```bash
npm run generate-sample
# Creates: sample-data/sample_students_200.csv
#          sample-data/sample_students_200.xlsx
```

### 4. Start the server
```bash
npm start
# OR for development with auto-reload:
npm run dev
```

### 5. Open browser
```
http://localhost:3000
```

---

## 📁 Project Structure

```
student-ranking-system/
├── backend/
│   ├── config/
│   │   └── config.js          # Env-based config
│   ├── controllers/
│   │   └── rankingController.js  # Business logic
│   ├── routes/
│   │   └── api.js             # Express routes
│   ├── utils/
│   │   ├── scoring.js         # Normalization & scoring
│   │   ├── githubFetcher.js   # GitHub API integration
│   │   └── fileParser.js      # CSV/Excel parsing
│   └── server.js              # Express entry point
├── frontend/
│   └── public/
│       ├── index.html
│       ├── css/style.css
│       └── js/app.js
├── scripts/
│   └── generateSampleData.js
├── sample-data/               # Generated after running script
├── uploads/                   # Temp file uploads (auto-created)
├── .env                       # Your environment config
├── .env.example               # Template
└── package.json
```

---

## 🔌 API Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/health` | Health check |
| POST | `/api/upload` | Upload CSV/Excel |
| POST | `/api/students/manual` | Add student manually |
| POST | `/api/compute` | Trigger ranking computation |
| GET | `/api/rankings` | Get ranked students (with filters) |
| GET | `/api/students/:rollNumber` | Get student detail |
| PUT | `/api/students/:rollNumber/verify` | Teacher verify |
| GET | `/api/export?format=csv\|excel` | Export rankings |
| GET | `/api/stats` | Summary statistics |
| GET | `/api/config` | Weights and config |
| DELETE | `/api/session` | Clear all data |

---

## 🧮 Scoring Formula

```
normalized_score = (student_value / max_value) * weight
```

**Default Weights:**
- Coding (DSA): 15%
- GitHub: 20%
- Projects: 20%
- CGPA/Academic: 10%
- Research/Patents: 20%
- Extra-curricular: 5%
- Charity/Social: 5%
- Teacher Feedback: 5%

**Penalties:**
- Per Backlog: -2 points from CGPA score
- Patent Failed: -3 points from research score
- Patent Granted: +10 bonus to research score

---

## 📋 CSV Column Reference

Required columns (flexible header names accepted):

| Column | Aliases |
|--------|---------|
| `name` | student_name, full_name |
| `roll_number` | roll, roll_no, enrollment_no |
| `department` | dept, branch |
| `cgpa_average` | cgpa |
| `backlogs` | backlog, arrears |
| `github_profile` | github, github_url |
| `leetcode_problems_solved` | leetcode_solved |
| `codeforces_rating` | codeforces, cf_rating |
| `patents_granted` | patents_approved |
| `teacher_feedback` | teacher_score |

---

## 🌍 Deployment

### Environment Variables
All configuration is via `.env`. Never commit `.env` to git.

### Production
```bash
NODE_ENV=production npm start
```

In production:
- Sessions are httpOnly + secure
- CORS is restricted
- Error messages are sanitized
