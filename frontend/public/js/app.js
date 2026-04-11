// frontend/public/js/app.js
// RankIQ — Student Performance Ranking System Frontend

console.log('🎓 RankIQ Frontend v1.0 loaded');

// ─── State ───────────────────────────────────────────────
const state = {
  students: [],
  totalStudents: 0,
  departments: [],
  years: [],
  currentPage: 1,
  limit: 50,
  filters: { department: 'all', sort: 'final', search: '' },
  rankingsReady: false,
  weights: {},
};

// ─── API Helper ──────────────────────────────────────────
async function api(method, endpoint, body = null, isJson = true) {
  const opts = {
    method,
    headers: {},
    credentials: 'include',
  };
  if (body) {
    if (isJson) {
      opts.headers['Content-Type'] = 'application/json';
      opts.body = JSON.stringify(body);
    } else {
      opts.body = body; // FormData
    }
  }
  const res = await fetch('/api' + endpoint, opts);
  const data = await res.json().catch(() => ({ success: false, error: 'Invalid server response' }));
  return { ok: res.ok, data };
}

// ─── Toast ───────────────────────────────────────────────
let toastTimer;
function showToast(msg, type = 'info', duration = 3000) {
  const t = document.getElementById('toast');
  t.textContent = msg;
  t.className = `toast ${type}`;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.add('hidden'), duration);
}

// ─── Status Box ──────────────────────────────────────────
function showStatus(id, msg, type = 'info') {
  const el = document.getElementById(id);
  if (!el) return;
  el.textContent = msg;
  el.className = `status-box ${type}`;
  el.classList.remove('hidden');
}

function hideStatus(id) {
  const el = document.getElementById(id);
  if (el) el.classList.add('hidden');
}

// ─── Tab Navigation ──────────────────────────────────────
document.querySelectorAll('.nav-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    const tab = btn.dataset.tab;
    document.querySelectorAll('.nav-btn').forEach(b => b.classList.remove('active'));
    document.querySelectorAll('.tab').forEach(t => t.classList.remove('active'));
    btn.classList.add('active');
    document.getElementById(`tab-${tab}`).classList.add('active');
    console.log(`📑 Tab switched to: ${tab}`);
    if (tab === 'rankings') loadRankings();
    if (tab === 'verify') loadPendingVerify();
  });
});

// ─── Load Config/Weights ─────────────────────────────────
async function loadConfig() {
  const { ok, data } = await api('GET', '/config');
  if (!ok || !data.weights) return;
  state.weights = data.weights;

  const grid = document.getElementById('weightsGrid');
  if (!grid) return;
  const labels = {
    coding: 'Coding', github: 'GitHub', projects: 'Projects',
    cgpa: 'Academic', research: 'Research', extra: 'Extra',
    charity: 'Charity', teacher: 'Teacher'
  };
  grid.innerHTML = Object.entries(data.weights)
    .map(([k, v]) => `<div class="weight-chip">${labels[k] || k}: <span>${v}%</span></div>`)
    .join('');
  console.log('⚙️ Weights loaded:', data.weights);
}

// ─── File Upload ─────────────────────────────────────────
const fileInput = document.getElementById('fileInput');
const uploadZone = document.getElementById('uploadZone');

fileInput?.addEventListener('change', e => {
  if (e.target.files[0]) handleFileUpload(e.target.files[0]);
});

uploadZone?.addEventListener('dragover', e => {
  e.preventDefault();
  uploadZone.classList.add('dragover');
});

uploadZone?.addEventListener('dragleave', () => uploadZone.classList.remove('dragover'));

uploadZone?.addEventListener('drop', e => {
  e.preventDefault();
  uploadZone.classList.remove('dragover');
  const file = e.dataTransfer.files[0];
  if (file) handleFileUpload(file);
});

async function handleFileUpload(file) {
  const allowed = ['.csv', '.xlsx', '.xls'];
  const ext = file.name.slice(file.name.lastIndexOf('.')).toLowerCase();
  if (!allowed.includes(ext)) {
    showStatus('uploadStatus', `❌ Unsupported file type: ${ext}. Use CSV or Excel.`, 'error');
    return;
  }

  console.log(`📥 Uploading: ${file.name} (${(file.size / 1024).toFixed(1)} KB)`);
  showStatus('uploadStatus', '⏳ Uploading and parsing file...', 'loading');

  const form = new FormData();
  form.append('file', file);

  const { ok, data } = await api('POST', '/upload', form, false);

  if (!ok || !data.success) {
    showStatus('uploadStatus', `❌ ${data.error || 'Upload failed'}`, 'error');
    showToast('Upload failed', 'error');
    return;
  }

  state.totalStudents = data.studentCount;
  state.departments = data.departments || [];
  document.getElementById('headerStudentCount').textContent = `${data.studentCount} students`;

  showStatus('uploadStatus',
    `✅ Parsed ${data.studentCount} students from ${file.name}. Departments: ${data.departments.join(', ')}`,
    'success');
  showToast(`${data.studentCount} students loaded`, 'success');

  // Update dept filter
  updateDeptFilter(data.departments);
  console.log(`✅ Upload success: ${data.studentCount} students`);
}

// ─── Compute Rankings ─────────────────────────────────────
document.getElementById('computeBtn')?.addEventListener('click', async () => {
  if (state.totalStudents === 0) {
    showStatus('computeStatus', '❌ No student data. Please upload a file first.', 'error');
    return;
  }

  const skipGithub = document.getElementById('skipGithub').checked;
  console.log(`⚙️ Computing rankings... skipGithub=${skipGithub}`);
  showStatus('computeStatus',
    skipGithub ? '⏳ Computing rankings...' : '⏳ Fetching GitHub data & computing rankings (this may take a minute)...',
    'loading');

  const { ok, data } = await api('POST', '/compute', { skipGithub });

  if (!ok || !data.success) {
    showStatus('computeStatus', `❌ ${data.error || 'Computation failed'}`, 'error');
    showToast('Computation failed', 'error');
    return;
  }

  state.rankingsReady = true;
  showStatus('computeStatus',
    `✅ Rankings computed! Top student: ${data.topStudent?.name} (${data.topStudent?.score?.toFixed(2)} pts)`,
    'success');
  showToast('Rankings ready!', 'success');
  console.log('✅ Rankings computed:', data);

  // Auto-switch to rankings tab
  setTimeout(() => {
    document.querySelector('[data-tab="rankings"]')?.click();
  }, 800);
});

// ─── Manual Form ──────────────────────────────────────────
document.getElementById('manualForm')?.addEventListener('submit', async e => {
  e.preventDefault();
  const fd = new FormData(e.target);
  const student = Object.fromEntries(fd.entries());
  console.log('📝 Manual submit:', student.name);

  const { ok, data } = await api('POST', '/students/manual', student);
  if (!ok || !data.success) {
    showStatus('manualStatus', `❌ ${data.error || 'Failed to add student'}`, 'error');
    return;
  }

  state.totalStudents = data.total;
  document.getElementById('headerStudentCount').textContent = `${data.total} students`;
  showStatus('manualStatus', `✅ ${student.name} added. Total: ${data.total} students`, 'success');
  showToast(`${student.name} added`, 'success');
  e.target.reset();
});

// ─── Load Rankings ────────────────────────────────────────
async function loadRankings() {
  const params = new URLSearchParams({
    department: state.filters.department,
    sortBy: state.filters.sort,
    search: state.filters.search,
    page: state.currentPage,
    limit: state.limit,
  });

  console.log(`📊 Loading rankings: page=${state.currentPage}, dept=${state.filters.department}`);

  const { ok, data } = await api('GET', `/rankings?${params}`);

  if (!ok || !data.success) {
    document.getElementById('rankTableBody').innerHTML =
      `<tr><td colspan="13" class="empty-msg">${data.error || 'No rankings available. Compute rankings first.'}</td></tr>`;
    return;
  }

  state.students = data.students;
  state.departments = data.departments || [];

  // Stats
  const stats = await api('GET', '/stats');
  if (stats.data?.stats) {
    const s = stats.data.stats;
    document.getElementById('statTotal').textContent = s.total;
    document.getElementById('statDepts').textContent = Object.keys(s.departments || {}).length;
    document.getElementById('statAvg').textContent = s.averageScore?.toFixed(1) || '—';
    document.getElementById('statVerified').textContent = s.verified;
  }

  updateDeptFilter(data.departments);
  renderTable(data.students, data.total);
  renderPagination(data.page, data.pages, data.total);
}

function renderTable(students, total) {
  const tbody = document.getElementById('rankTableBody');
  if (!students.length) {
    tbody.innerHTML = `<tr><td colspan="13" class="empty-msg">No students match filters</td></tr>`;
    return;
  }

  const maxScore = Math.max(...students.map(s => s.scores?.final || 0), 1);

  tbody.innerHTML = students.map(s => {
    const rank = s.ranks?.overall || '—';
    const rankClass = rank === 1 ? 'rank-1' : rank === 2 ? 'rank-2' : rank === 3 ? 'rank-3' : '';
    const pct = ((s.scores?.final || 0) / maxScore * 100).toFixed(0);

    return `
    <tr onclick="openStudentModal('${s.roll_number}')">
      <td><span class="rank-num ${rankClass}">#${rank}</span></td>
      <td><span class="rank-num">#${s.ranks?.department || '—'}</span></td>
      <td><span style="font-family:var(--font-mono);font-size:12px;color:var(--text2)">${s.roll_number || '—'}</span></td>
      <td style="font-weight:600">${s.name || '—'}</td>
      <td><span class="dept-badge">${s.department || '—'}</span></td>
      <td>
        <div class="score-bar-wrap">
          <span class="score-cell" style="color:var(--accent);font-weight:700">${(s.scores?.final || 0).toFixed(2)}</span>
          <div class="score-bar" style="width:${pct}px"></div>
        </div>
      </td>
      <td class="score-cell">${(s.scores?.coding || 0).toFixed(2)}</td>
      <td class="score-cell">${(s.scores?.github || 0).toFixed(2)}</td>
      <td class="score-cell">${(s.scores?.academic || 0).toFixed(2)}</td>
      <td class="score-cell">${(s.scores?.research || 0).toFixed(2)}</td>
      <td class="score-cell">${(s.scores?.project || 0).toFixed(2)}</td>
      <td class="score-cell">${s.cgpa_average || '—'}</td>
      <td>
        ${s.verified
          ? '<span class="badge badge-green">✓ Verified</span>'
          : '<span class="badge badge-gray">Pending</span>'}
      </td>
    </tr>`;
  }).join('');
}

function renderPagination(page, pages, total) {
  const el = document.getElementById('pagination');
  if (!el || pages <= 1) { el && (el.innerHTML = ''); return; }

  let html = '';
  if (page > 1) html += `<button class="page-btn" onclick="goPage(${page-1})">← Prev</button>`;

  for (let i = Math.max(1, page-2); i <= Math.min(pages, page+2); i++) {
    html += `<button class="page-btn ${i===page?'active':''}" onclick="goPage(${i})">${i}</button>`;
  }

  if (page < pages) html += `<button class="page-btn" onclick="goPage(${page+1})">Next →</button>`;
  el.innerHTML = html;
}

function goPage(p) {
  state.currentPage = p;
  loadRankings();
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function updateDeptFilter(departments) {
  const sel = document.getElementById('filterDept');
  if (!sel) return;
  const current = sel.value;
  sel.innerHTML = '<option value="all">All Departments</option>' +
    (departments || []).map(d => `<option value="${d}" ${d===current?'selected':''}>${d}</option>`).join('');
}

// ─── Filter Handlers ──────────────────────────────────────
document.getElementById('applyFilters')?.addEventListener('click', () => {
  state.filters.department = document.getElementById('filterDept').value;
  state.filters.sort = document.getElementById('filterSort').value;
  state.filters.search = document.getElementById('searchInput').value.trim();
  state.currentPage = 1;
  console.log('🔍 Filters applied:', state.filters);
  loadRankings();
});

document.getElementById('searchInput')?.addEventListener('keydown', e => {
  if (e.key === 'Enter') document.getElementById('applyFilters').click();
});

// ─── Export ───────────────────────────────────────────────
document.getElementById('exportCSV')?.addEventListener('click', () => {
  console.log('📤 Exporting CSV');
  window.location.href = '/api/export?format=csv';
});

document.getElementById('exportExcel')?.addEventListener('click', () => {
  console.log('📤 Exporting Excel');
  window.location.href = '/api/export?format=excel';
});

// ─── Student Modal ────────────────────────────────────────
window.openStudentModal = async function(rollNumber) {
  console.log(`👤 Opening modal for: ${rollNumber}`);
  const { ok, data } = await api('GET', `/students/${rollNumber}`);
  if (!ok || !data.success) { showToast('Student not found', 'error'); return; }

  const s = data.student;
  const scores = s.scores || {};
  const ranks = s.ranks || {};

  const breakdownItems = [
    { label: 'Coding', val: scores.coding || 0, max: state.weights.coding || 15 },
    { label: 'GitHub', val: scores.github || 0, max: state.weights.github || 20 },
    { label: 'Academic', val: scores.academic || 0, max: state.weights.cgpa || 10 },
    { label: 'Research', val: scores.research || 0, max: state.weights.research || 20 },
    { label: 'Projects', val: scores.project || 0, max: state.weights.projects || 20 },
    { label: 'Extra', val: scores.extra || 0, max: state.weights.extra || 5 },
    { label: 'Charity', val: scores.charity || 0, max: state.weights.charity || 5 },
    { label: 'Teacher', val: scores.teacher || 0, max: state.weights.teacher || 5 },
  ];

  document.getElementById('modalContent').innerHTML = `
    <div class="student-modal-name">${s.name || '—'}</div>
    <div class="student-modal-meta">
      ${s.roll_number || ''} &bull; ${s.department || ''} &bull; Year ${s.year || '—'}
      ${s.verified ? ' &bull; <span style="color:var(--green)">✓ Verified</span>' : ''}
    </div>

    <div class="modal-score-grid">
      <div class="modal-score-card">
        <div class="modal-score-label">Final Score</div>
        <div class="modal-score-val">${(scores.final || 0).toFixed(2)}</div>
      </div>
      <div class="modal-score-card">
        <div class="modal-score-label">Overall Rank</div>
        <div class="modal-score-val">#${ranks.overall || '—'}</div>
      </div>
      <div class="modal-score-card">
        <div class="modal-score-label">Dept Rank</div>
        <div class="modal-score-val">#${ranks.department || '—'}</div>
      </div>
      <div class="modal-score-card">
        <div class="modal-score-label">CGPA</div>
        <div class="modal-score-val">${s.cgpa_average || '—'}</div>
      </div>
    </div>

    <div class="modal-ranks">
      <div class="modal-ranks-title">Category Rankings</div>
      <div class="ranks-grid">
        <span class="rank-chip">Coding: <strong>#${ranks.coding_overall || '—'}</strong></span>
        <span class="rank-chip">GitHub: <strong>#${ranks.github_overall || '—'}</strong></span>
        <span class="rank-chip">Academic: <strong>#${ranks.academic_overall || '—'}</strong></span>
        <span class="rank-chip">Research: <strong>#${ranks.research_overall || '—'}</strong></span>
        <span class="rank-chip">Projects: <strong>#${ranks.project_overall || '—'}</strong></span>
      </div>
    </div>

    <div class="score-breakdown">
      <div class="breakdown-title" style="font-size:12px;font-weight:700;color:var(--text3);text-transform:uppercase;letter-spacing:1px;margin-bottom:12px">Score Breakdown</div>
      ${breakdownItems.map(item => `
        <div class="breakdown-row">
          <div class="breakdown-label">${item.label}</div>
          <div class="breakdown-bar-bg">
            <div class="breakdown-bar" style="width:${item.max > 0 ? (item.val/item.max*100).toFixed(0) : 0}%"></div>
          </div>
          <div class="breakdown-val">${item.val.toFixed(2)}</div>
        </div>
      `).join('')}
    </div>

    ${s.github_profile ? `
    <div style="margin-top:20px">
      <a href="${s.github_profile}" target="_blank" class="btn btn-outline btn-sm">🐙 GitHub Profile</a>
      ${s.linkedin_profile ? `<a href="${s.linkedin_profile}" target="_blank" class="btn btn-outline btn-sm" style="margin-left:8px">💼 LinkedIn</a>` : ''}
    </div>` : ''}

    ${!s.verified ? `
    <div style="margin-top:20px;padding-top:20px;border-top:1px solid var(--border)">
      <div style="font-size:13px;color:var(--text3);margin-bottom:8px">Teacher Verification</div>
      <input id="teacherName" placeholder="Your name" style="background:var(--bg3);border:1px solid var(--border2);border-radius:8px;color:var(--text);padding:8px 12px;font-size:13px;margin-bottom:8px;width:100%" />
      <button class="btn btn-success btn-sm" onclick="verifyStudentFromModal('${s.roll_number}')">✅ Mark as Verified</button>
    </div>` : ''}
  `;

  document.getElementById('modalOverlay').classList.remove('hidden');
};

document.getElementById('modalClose')?.addEventListener('click', () => {
  document.getElementById('modalOverlay').classList.add('hidden');
});

document.getElementById('modalOverlay')?.addEventListener('click', e => {
  if (e.target.id === 'modalOverlay') document.getElementById('modalOverlay').classList.add('hidden');
});

// ─── Verify from Modal ────────────────────────────────────
window.verifyStudentFromModal = async function(rollNumber) {
  const teacherName = document.getElementById('teacherName')?.value || 'Teacher';
  console.log(`✅ Verifying ${rollNumber} by ${teacherName}`);

  const { ok, data } = await api('PUT', `/students/${rollNumber}/verify`, { teacher_name: teacherName });
  if (ok && data.success) {
    showToast(`Student verified by ${teacherName}`, 'success');
    document.getElementById('modalOverlay').classList.add('hidden');
    loadRankings();
  } else {
    showToast('Verification failed', 'error');
  }
};

// ─── Verify Tab ───────────────────────────────────────────
document.getElementById('verifySearchBtn')?.addEventListener('click', async () => {
  const roll = document.getElementById('verifyRollInput').value.trim();
  if (!roll) return;
  console.log(`🔍 Looking up: ${roll}`);

  const { ok, data } = await api('GET', `/students/${roll}`);
  const result = document.getElementById('verifyResult');

  if (!ok || !data.success) {
    result.innerHTML = `<p style="color:var(--red)">❌ Student not found: ${roll}</p>`;
    result.classList.remove('hidden');
    return;
  }

  const s = data.student;
  result.innerHTML = `
    <div style="font-size:18px;font-weight:700;margin-bottom:12px">${s.name}</div>
    <div class="verify-field-grid">
      <div class="verify-field"><div class="verify-field-label">Roll Number</div><div class="verify-field-val">${s.roll_number}</div></div>
      <div class="verify-field"><div class="verify-field-label">Department</div><div class="verify-field-val">${s.department}</div></div>
      <div class="verify-field"><div class="verify-field-label">CGPA</div><div class="verify-field-val">${s.cgpa_average}</div></div>
      <div class="verify-field"><div class="verify-field-label">Backlogs</div><div class="verify-field-val">${s.backlogs}</div></div>
      <div class="verify-field"><div class="verify-field-label">GitHub</div><div class="verify-field-val" style="word-break:break-all">${s.github_profile || '—'}</div></div>
      <div class="verify-field"><div class="verify-field-label">Patents Granted</div><div class="verify-field-val">${s.patents_granted}</div></div>
      <div class="verify-field"><div class="verify-field-label">Publications</div><div class="verify-field-val">${s.publications}</div></div>
      <div class="verify-field"><div class="verify-field-label">Teacher Feedback</div><div class="verify-field-val">${s.teacher_feedback}/10</div></div>
    </div>
    <div style="margin-top:16px">
      <input id="verifyTeacherName" placeholder="Your name (teacher)" style="background:var(--bg3);border:1px solid var(--border2);border-radius:8px;color:var(--text);padding:8px 12px;font-size:13px;margin-right:8px" />
      <button class="btn btn-success" onclick="submitVerify('${s.roll_number}')">
        ${s.verified ? '🔄 Re-verify' : '✅ Verify Student'}
      </button>
      ${s.verified ? `<span class="badge badge-green" style="margin-left:8px">Already Verified by ${s.verified_by || 'Teacher'}</span>` : ''}
    </div>
  `;
  result.classList.remove('hidden');
});

window.submitVerify = async function(rollNumber) {
  const teacherName = document.getElementById('verifyTeacherName')?.value || 'Teacher';
  const { ok, data } = await api('PUT', `/students/${rollNumber}/verify`, { teacher_name: teacherName });
  if (ok && data.success) {
    showToast('Student verified ✓', 'success');
    document.getElementById('verifySearchBtn').click();
    loadPendingVerify();
  }
};

async function loadPendingVerify() {
  console.log('⏳ Loading pending verifications...');
  const { ok, data } = await api('GET', '/rankings?limit=200');
  if (!ok || !data.success) return;

  const pending = (data.students || []).filter(s => !s.verified).slice(0, 20);
  const container = document.getElementById('pendingList');

  if (!pending.length) {
    container.innerHTML = '<p class="empty-msg">All students verified! ✅</p>';
    return;
  }

  container.innerHTML = `<div class="pending-list">${pending.map(s => `
    <div class="pending-item">
      <div>
        <div class="pending-name">${s.name}</div>
        <div class="pending-roll">${s.roll_number} &bull; ${s.department}</div>
      </div>
      <button class="btn btn-outline btn-sm" onclick="quickVerify('${s.roll_number}')">✅ Verify</button>
    </div>
  `).join('')}</div>`;
}

window.quickVerify = async function(roll) {
  const { ok, data } = await api('PUT', `/students/${roll}/verify`, { teacher_name: 'Teacher' });
  if (ok && data.success) { showToast('Verified!', 'success'); loadPendingVerify(); }
};

// ─── Clear Session ────────────────────────────────────────
document.getElementById('clearBtn')?.addEventListener('click', async () => {
  if (!confirm('Clear all student data?')) return;
  const { ok } = await api('DELETE', '/session');
  if (ok) {
    state.totalStudents = 0;
    state.rankingsReady = false;
    document.getElementById('headerStudentCount').textContent = '0 students';
    showToast('Session cleared', 'info');
    location.reload();
  }
});

// ─── Init ─────────────────────────────────────────────────
(async function init() {
  console.log('🚀 Initializing RankIQ...');
  await loadConfig();

  // Check if there's existing data
  const { ok, data } = await api('GET', '/stats');
  if (ok && data.stats) {
    state.totalStudents = data.stats.total;
    document.getElementById('headerStudentCount').textContent = `${data.stats.total} students`;
    if (data.stats.rankingsReady) state.rankingsReady = true;
    console.log(`📊 Existing session: ${data.stats.total} students, rankings: ${data.stats.rankingsReady}`);
  }
})();
