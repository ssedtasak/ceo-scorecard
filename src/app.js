// CEO Scorecard — app.js
// All client-side logic: auth, fetch, render, save

const API_URL = 'https://ceo-scorecard-api.ssedtasak.workers.dev';

// ============================================================
// State
// ============================================================
let currentUser = null;   // { id, name, role }
let token = null;         // JWT string
let config = null;        // { sections, metrics }
let monthData = null;     // { month, entries, targets, lastUpdated }
let currentMonth = '';    // "2026-04" format
let showMyMetricsOnly = false; // Filter toggle for Members

// Role badge colors (hex for reliability - Tailwind class interpolation doesn't work)
const roleColors = {
  ceo: { bg: '#9333EA', text: '#000000' },   // purple-500
  lead: { bg: '#2563EB', text: '#000000' },   // blue-500
  member: { bg: '#16A34A', text: '#000000' }  // green-500
};
const roleLabels = {
  ceo: 'CEO',
  lead: 'Team Lead',
  member: 'Member'
};

// ============================================================
// Auth
// ============================================================

function renderLogin() {
  const loginScreen = document.getElementById('login-screen');

  loginScreen.innerHTML = `
    <div class="retro-card bg-white p-8 max-w-md w-full mx-4">
      <h1 class="text-3xl font-black text-center mb-2 text-[#1A1A2E]">CEO Scorecard</h1>
      <p class="text-center text-gray-600 mb-8">Weekly KPI Tracking</p>
      
      <div class="mb-6">
        <label class="block text-sm font-bold mb-2 text-[#1A1A2E]">Enter Your PIN</label>
        <input 
          type="password" 
          id="pin-input" 
          maxlength="6" 
          pattern="[0-9]*"
          inputmode="numeric"
          class="w-full p-3 border-3 border-[#1A1A2E] rounded-xl text-2xl font-mono text-center tracking-widest"
          placeholder="••••••"
          autocomplete="off">
      </div>

      <button id="login-btn" class="retro-btn w-full bg-[#0066FF] text-white font-bold py-4 px-6 text-lg">
        Login
      </button>

      <p id="login-error" class="hidden text-red-500 text-center mt-4 font-semibold"></p>
    </div>
  `;

  const pinInput = document.getElementById('pin-input');
  const btn = document.getElementById('login-btn');

  pinInput.addEventListener('input', () => {
    btn.disabled = pinInput.value.length < 4;
  });

  pinInput.addEventListener('keypress', (e) => {
    if (e.key === 'Enter' && pinInput.value.length >= 4) {
      loginWithPIN(pinInput.value);
    }
  });

  btn.addEventListener('click', () => loginWithPIN(pinInput.value));
}

async function loginWithPIN(pin) {
  const errorEl = document.getElementById('login-error');
  errorEl.classList.add('hidden');

  try {
    const res = await fetch(`${API_URL}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ pin })
    });

    if (!res.ok) {
      const err = await res.json();
      throw new Error(err.error || 'Login failed');
    }

    const data = await res.json();
    token = data.token;
    currentUser = data.user;
    localStorage.setItem('ceo_token', token);
    localStorage.setItem('ceo_user', JSON.stringify(currentUser));

    showDashboard();
  } catch (err) {
    errorEl.textContent = err.message;
    errorEl.classList.remove('hidden');
  }
}

async function login(userId) {
  const errorEl = document.getElementById('login-error');
  errorEl.classList.add('hidden');

  try {
    const res = await fetch(`${API_URL}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ userId })
    });

    if (!res.ok) {
      const err = await res.json();
      throw new Error(err.error || 'Login failed');
    }

    const data = await res.json();
    token = data.token;
    currentUser = data.user;
    localStorage.setItem('ceo_token', token);
    localStorage.setItem('ceo_user', JSON.stringify(currentUser));

    showDashboard();
  } catch (err) {
    errorEl.textContent = err.message;
    errorEl.classList.remove('hidden');
  }
}

function logout() {
  token = null;
  currentUser = null;
  localStorage.removeItem('ceo_token');
  localStorage.removeItem('ceo_user');
  monthData = null;
  currentMonth = '';
  
  document.getElementById('dashboard-screen').classList.add('hidden');
  document.getElementById('login-screen').classList.remove('hidden');
  renderLogin();
}

// ============================================================
// Dashboard
// ============================================================

function showDashboard() {
  document.getElementById('login-screen').classList.add('hidden');
  document.getElementById('dashboard-screen').classList.remove('hidden');
  
  // Initialize current month
  const now = new Date();
  currentMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  
  renderDashboard();
}

async function renderDashboard() {
  renderControlsBar();
  await fetchConfig();
  await fetchMonthData(currentMonth);
  renderStatusSummary();
  renderLegend();
  renderSections();
  updateHistoricalIndicator();
}

function renderStatusSummary() {
  const container = document.getElementById('status-summary-container');
  if (container) {
    container.innerHTML = renderStatusSummaryWidget();
    
    // Add click handlers for status filtering
    container.querySelectorAll('[data-status]').forEach(btn => {
      btn.addEventListener('click', () => {
        const status = btn.dataset.status;
        highlightMetricsByStatus(status);
      });
    });
  }
}

function highlightMetricsByStatus(status) {
  // Highlight all rows with the selected status
  document.querySelectorAll('[id^="metric-row-"]').forEach(row => {
    const metricId = row.id.replace('metric-row-', '');
    const entry = monthData?.entries?.[metricId];
    const rowStatus = entry?.status || '';
    
    if (status === rowStatus) {
      row.classList.add('ring-2', 'ring-yellow-400');
      row.scrollIntoView({ behavior: 'smooth', block: 'center' });
      setTimeout(() => {
        row.classList.remove('ring-2', 'ring-yellow-400');
      }, 2000);
    }
  });
}

function renderControlsBar() {
  const controlsBar = document.getElementById('controls-bar');
  
  controlsBar.innerHTML = `
    <div class="sticky top-0 z-40 bg-[#FFF9E6] border-b-3 border-[#1A1A2E] px-4 py-3">
      <div class="max-w-[1400px] mx-auto flex items-center justify-between flex-wrap gap-3">
        <!-- Month Navigation -->
        <div class="flex items-center gap-2">
          <button id="prev-month" class="retro-btn bg-white px-4 py-2 font-bold text-xl">◀</button>
          <span id="current-month-display" class="font-black text-xl px-4 py-2 bg-[#1A1A2E] text-white rounded-xl min-w-[140px] text-center"></span>
          <button id="next-month" class="retro-btn bg-white px-4 py-2 font-bold text-xl">▶</button>
        </div>

        <!-- Center Info -->
        <div class="flex items-center gap-4">
          <span class="bg-[#FFE600] text-[#1A1A2E] px-4 py-2 rounded-full font-bold text-sm">
            Manual · Every Monday
          </span>
          <span id="historical-indicator" class="hidden bg-gray-500 text-white px-4 py-2 rounded-full font-bold text-sm">
            📅 Viewing Past Data
          </span>
          <span id="last-updated" class="text-gray-600 text-sm font-semibold"></span>
        </div>

        <!-- Right Actions -->
        <div class="flex items-center gap-3">
          ${currentUser?.role === 'member' ? `
            <button id="my-metrics-toggle" class="retro-btn bg-[#FF6B35] text-white font-bold px-4 py-2">
              📋 My Metrics
            </button>
          ` : ''}
          ${currentUser?.role === 'lead' ? `
            <button id="config-btn" class="retro-btn bg-[#2563EB] text-white font-bold px-4 py-2">
              ⚙️ Config
            </button>
          ` : ''}
          <button id="save-btn" class="retro-btn bg-[#00C853] text-white font-bold px-6 py-2">
            💾 Save
          </button>
          ${currentUser?.role !== 'member' ? `
            <button id="export-json-btn" class="retro-btn bg-[#7B5FFF] text-white font-bold px-4 py-2">
              📥 JSON
            </button>
            <button id="export-csv-btn" class="retro-btn bg-[#00C853] text-white font-bold px-4 py-2">
              📊 CSV
            </button>
            <button id="download-template-btn" class="retro-btn bg-[#EA580C] text-white font-bold px-4 py-2">
              📥 Template
            </button>
            ${currentUser?.role !== 'member' ? `
              <label class="retro-btn bg-[#7a9900] text-white font-bold px-4 py-2 cursor-pointer">
                📤 Import CSV
                <input type="file" id="import-csv-input" accept=".csv" class="hidden">
              </label>
            ` : ''}
          ` : ''}
          
          <div class="flex items-center gap-2 ml-4">
            <span class="bg-[#1A1A2E] text-white px-4 py-2 rounded-full font-bold text-sm">
              ${currentUser?.name || 'Guest'}
            </span>
            <span class="text-xs px-2 py-1 rounded-full bg-blue-500 text-white font-bold">
              ${currentUser?.role === 'ceo' ? 'CEO' : currentUser?.role === 'lead' ? 'Lead' : 'Member'}
            </span>
            <button id="logout-btn" class="retro-btn bg-gray-200 px-4 py-2 text-sm font-bold">
              Logout
            </button>
          </div>
        </div>
      </div>
    </div>
  `;

  // Event listeners
  document.getElementById('prev-month').addEventListener('click', () => navigateMonth(-1));
  document.getElementById('next-month').addEventListener('click', () => navigateMonth(1));
  document.getElementById('save-btn')?.addEventListener('click', saveMonthData);
  document.getElementById('export-json-btn')?.addEventListener('click', exportJSON);
  document.getElementById('export-csv-btn')?.addEventListener('click', exportCSV);
  document.getElementById('download-template-btn')?.addEventListener('click', downloadTemplate);
  document.getElementById('config-btn')?.addEventListener('click', openConfigModal);
  document.getElementById('import-csv-input')?.addEventListener('change', handleCSVImport);
  document.getElementById('logout-btn')?.addEventListener('click', logout);
  document.getElementById('my-metrics-toggle')?.addEventListener('click', toggleMyMetrics);

  updateMonthDisplay();
}

function renderLegend() {
  const legend = document.getElementById('status-legend');
  
  const statuses = [
    { key: 'green', label: '🟢 Green', color: '#00C853' },
    { key: 'lgreen', label: '🟢 Light Green', color: '#7a9900' },
    { key: 'yellow', label: '🟡 Yellow', color: '#FFE600' },
    { key: 'lred', label: '🔴 Light Red', color: '#FF6B6B' },
    { key: 'red', label: '🔴 Red', color: '#FF3B3B' }
  ];

  legend.innerHTML = `
    <div class="max-w-[1400px] mx-auto px-4 py-2 flex items-center gap-6 flex-wrap">
      <span class="text-sm font-bold text-gray-600">Status Legend:</span>
      ${statuses.map(s => `
        <div class="flex items-center gap-2">
          <span class="w-5 h-5 rounded border-2 border-[#1A1A2E]" style="background-color: ${s.color}"></span>
          <span class="text-xs font-semibold">${s.label}</span>
        </div>
      `).join('')}
    </div>
  `;
}

function toggleMyMetrics() {
  showMyMetricsOnly = !showMyMetricsOnly;
  const btn = document.getElementById('my-metrics-toggle');
  if (btn) {
    if (showMyMetricsOnly) {
      btn.classList.remove('bg-[#FF6B35]');
      btn.classList.add('bg-[#00C853]');
      btn.textContent = '📋 All Metrics';
    } else {
      btn.classList.remove('bg-[#00C853]');
      btn.classList.add('bg-[#FF6B35]');
      btn.textContent = '📋 My Metrics';
    }
  }
  renderSections();
  renderStatusSummary();
}

function renderSections() {
  const container = document.getElementById('scorecard-container');
  container.innerHTML = '';

  if (!config || !config.sections) {
    container.innerHTML = '<p class="text-center text-red-500 font-bold p-8">No configuration loaded</p>';
    return;
  }

  config.sections.forEach(section => {
    // Strip owner name from section display (e.g., "Marketing — Bungkee" -> "Marketing")
    const sectionDisplayName = section.name.split(' — ')[0];
    
    // Section header colors (use icon-based colors if not set)
    const sectionColors = {
      '🌿': '#16A34A',  // Evergreen - green
      '⭐': '#EAB308',  // North Star - yellow/gold
      '📢': '#2563EB',  // Marketing - blue
      '🎬': '#8B5CF6',  // Production - purple
      '🍣': '#DB2777',  // Maki Baki - pink
      '🤝': '#EA580C'   // KOL - orange
    };
    const headerColor = section.headerColor || section.color || sectionColors[section.icon] || '#1A1A2E';
    
    const sectionEl = document.createElement('div');
    sectionEl.className = 'retro-card bg-white mb-6 overflow-hidden';
    sectionEl.innerHTML = `
      <div class="px-6 py-4 text-white shadow-lg" style="background: linear-gradient(135deg, ${headerColor} 0%, ${headerColor}dd 100%)">
        <h2 class="text-xl font-black flex items-center gap-3">
          <span class="text-2xl drop-shadow">${section.icon || '📊'}</span>
          ${sectionDisplayName}
        </h2>
      </div>
      <div class="p-4 overflow-x-auto">
        <table class="w-full min-w-[1200px]">
          <thead>
            <tr class="border-b-2 border-gray-300">
              <th class="pb-3 pr-4 min-w-[200px]">
                <div class="text-sm font-black text-[#1A1A2E]">Metric</div>
              </th>
              <th class="pb-3 px-2 text-center min-w-[80px]">
                <div class="font-black text-[#1A1A2E]">Wk1</div>
              </th>
              <th class="pb-3 px-2 text-center min-w-[80px]">
                <div class="font-black text-[#1A1A2E]">Wk2</div>
              </th>
              <th class="pb-3 px-2 text-center min-w-[80px]">
                <div class="font-black text-[#1A1A2E]">Wk3</div>
              </th>
              <th class="pb-3 px-2 text-center min-w-[80px]">
                <div class="font-black text-[#1A1A2E]">Wk4</div>
              </th>
              <th class="pb-3 px-2 text-center min-w-[80px]">
                <div class="font-black text-[#1A1A2E]">Rem</div>
              </th>
              <th class="pb-3 px-2 text-center font-black text-[#1A1A2E] min-w-[80px]">Actual</th>
              <th class="pb-3 px-2 text-center font-black text-[#1A1A2E] min-w-[60px]">Trend</th>
              <th class="pb-3 px-2 text-center font-black text-[#1A1A2E] min-w-[100px]">Target</th>
              <th class="pb-3 px-2 text-center font-black text-[#1A1A2E] min-w-[100px]">Status</th>
              <th class="pb-3 px-2 font-black text-[#1A1A2E] min-w-[80px]">Owner</th>
              <th class="pb-3 pl-2 font-black text-[#1A1A2E] min-w-[200px]">Notes</th>
            </tr>
          </thead>
          <tbody id="section-${section.id}-metrics">
          </tbody>
        </table>
      </div>
    `;
    container.appendChild(sectionEl);

    // Filter and render metrics for this section
    let metrics = config.metrics.filter(m => m.sectionId === section.id).sort((a, b) => a.order - b.order);
    
    // Apply My Metrics filter for members
    if (showMyMetricsOnly && currentUser?.role === 'member') {
      metrics = metrics.filter(m => m.owner === currentUser.name);
    }
    
    // Skip section if no metrics after filter
    if (metrics.length === 0) {
      sectionEl.style.display = 'none';
      return;
    }
    
    const tbody = document.getElementById(`section-${section.id}-metrics`);
    
    metrics.forEach(metric => {
      const row = renderMetricRow(metric);
      tbody.appendChild(row);
    });
  });
}

function renderMetricRow(metric) {
  const entry = monthData?.entries?.[metric.id] || {};
  const weeklyData = entry.weeklyData || { w1: '', w2: '', w3: '', w4: '', rem: '' };
  const target = monthData?.targets?.[metric.id] || metric.target || '';
  const status = entry.status || '';
  const notes = entry.notes || '';
  const lastEditedBy = entry.lastEditedBy || '';

  const canEdit = canUserEditMetric(metric);
  const readonly = canEdit ? '' : 'readonly bg-gray-100';
  const disabledAttr = canEdit ? '' : 'disabled';

  // Calculate actual
  const actual = calculateActual(weeklyData);

  // Status colors
  const statusColors = {
    green: '#00C853',
    lgreen: '#C8FF00',
    yellow: '#FFE600',
    lred: '#FF6B6B',
    red: '#FF3B3B'
  };

  const row = document.createElement('tr');
  row.className = 'border-b border-gray-200 hover:bg-yellow-50 transition-colors';
  row.id = `metric-row-${metric.id}`;

  row.innerHTML = `
    <td class="py-3 pr-4">
      <div class="font-bold text-[#1A1A2E]">${metric.name}</div>
      <div class="text-xs text-gray-500">${metric.subtitle || ''}</div>
      ${lastEditedBy ? `<div class="text-xs text-gray-400 mt-1">✏️ ${lastEditedBy}</div>` : ''}
    </td>
    <td class="px-2 py-2">
      <input type="text" 
             id="w1-${metric.id}" 
             value="${weeklyData.w1}" 
             ${disabledAttr}
             class="w-full num text-center p-2 border-2 border-gray-300 rounded-lg ${readonly}"
             placeholder="-">
    </td>
    <td class="px-2 py-2">
      <input type="text" 
             id="w2-${metric.id}" 
             value="${weeklyData.w2}" 
             ${disabledAttr}
             class="w-full num text-center p-2 border-2 border-gray-300 rounded-lg ${readonly}"
             placeholder="-">
    </td>
    <td class="px-2 py-2">
      <input type="text" 
             id="w3-${metric.id}" 
             value="${weeklyData.w3}" 
             ${disabledAttr}
             class="w-full num text-center p-2 border-2 border-gray-300 rounded-lg ${readonly}"
             placeholder="-">
    </td>
    <td class="px-2 py-2">
      <input type="text" 
             id="w4-${metric.id}" 
             value="${weeklyData.w4}" 
             ${disabledAttr}
             class="w-full num text-center p-2 border-2 border-gray-300 rounded-lg ${readonly}"
             placeholder="-">
    </td>
    <td class="px-2 py-2">
      <input type="text" 
             id="rem-${metric.id}" 
             value="${weeklyData.rem}" 
             ${disabledAttr}
             class="w-full num text-center p-2 border-2 border-gray-300 rounded-lg ${readonly}"
             placeholder="-">
    </td>
    <td class="px-2 py-2 text-center">
      <span id="actual-${metric.id}" class="num font-bold text-lg">${actual}</span>
    </td>
    <td class="px-2 py-2 text-center">
      ${(() => {
        const trend = calculateTrend(metric.id);
        if (!trend.direction) return '<span class="text-gray-300">–</span>';
        return `
          <span 
            id="trend-${metric.id}"
            class="inline-flex items-center justify-center w-8 h-8 rounded-full font-bold text-lg"
            style="color: ${getTrendColor(trend.direction)}"
            title="vs previous week: ${trend.percentChange > 0 ? '+' : ''}${trend.percentChange}%"
          >
            ${getTrendIcon(trend.direction)}
          </span>
        `;
      })()}
    </td>
    <td class="px-2 py-2">
      ${canUserEditTarget() ? `
        <input type="text" 
               id="target-${metric.id}" 
               value="${target}" 
               class="w-full num text-center p-2 border-2 border-gray-300 rounded-lg"
               placeholder="Target">
      ` : `
        <span class="num text-center block">${target}</span>
      `}
    </td>
    <td class="px-2 py-2">
      <div class="flex items-center gap-2">
        <span class="w-5 h-5 rounded-full border-2 border-[#1A1A2E] flex-shrink-0" style="background-color: ${statusColors[status] || 'transparent'}"></span>
        <select id="status-${metric.id}" ${disabledAttr} class="flex-1 p-2 border-2 border-gray-300 rounded-lg font-bold">
          <option value="">-- เลือกสถานะ --</option>
          <option value="green" ${status === 'green' ? 'selected' : ''} style="background-color: #00C853; color: white">🟢 Green</option>
          <option value="lgreen" ${status === 'lgreen' ? 'selected' : ''} style="background-color: #7a9900; color: white">🟢 Light Green</option>
          <option value="yellow" ${status === 'yellow' ? 'selected' : ''} style="background-color: #FFE600; color: black">🟡 Yellow</option>
          <option value="lred" ${status === 'lred' ? 'selected' : ''} style="background-color: #FF6B6B; color: white">🔴 Light Red</option>
          <option value="red" ${status === 'red' ? 'selected' : ''} style="background-color: #FF3B3B; color: white">🔴 Red</option>
        </select>
      </div>
    </td>
    <td class="px-2 py-2">
      <span class="inline-block px-3 py-1 rounded-full text-xs font-bold metric-owner">
        ${metric.owner || '-'}
      </span>
    </td>
    <td class="pl-2 py-2">
      <textarea id="notes-${metric.id}" 
                ${disabledAttr}
                class="w-full p-2 border-2 border-gray-300 rounded-lg text-sm resize-y ${readonly}"
                rows="2"
                placeholder="Notes...">${notes}</textarea>
    </td>
  `;

  // Add input listeners for auto-calculate
  ['w1', 'w2', 'w3', 'w4', 'rem'].forEach(w => {
    const input = row.querySelector(`#${w}-${metric.id}`);
    if (input) {
      input.addEventListener('input', () => {
        const wd = {
          w1: document.getElementById(`w1-${metric.id}`)?.value || '',
          w2: document.getElementById(`w2-${metric.id}`)?.value || '',
          w3: document.getElementById(`w3-${metric.id}`)?.value || '',
          w4: document.getElementById(`w4-${metric.id}`)?.value || '',
          rem: document.getElementById(`rem-${metric.id}`)?.value || ''
        };
        const actualEl = document.getElementById(`actual-${metric.id}`);
        if (actualEl) {
          actualEl.textContent = calculateActual(wd);
        }
      });
    }
  });

  return row;

  // Apply owner badge colors (after row is in DOM)
  requestAnimationFrame(() => {
    const ownerSpan = row.querySelector('.metric-owner');
    if (ownerSpan) {
      const role = getOwnerRole(metric.owner);
      const colors = roleColors[role] || { bg: '#9CA3AF', text: '#000000' };
      ownerSpan.style.backgroundColor = colors.bg;
      ownerSpan.style.color = colors.text;
    }
  });
}

function canUserEditMetric(metric) {
  if (!currentUser) return false;
  if (currentUser.role === 'ceo') return false; // CEO read-only
  if (currentUser.role === 'lead') return true;
  if (currentUser.role === 'member') {
    return metric.owner === currentUser.name || metric.owner === currentUser.id;
  }
  return false;
}

function canUserEditTarget() {
  if (!currentUser) return false;
  return currentUser.role === 'lead';
}

function getOwnerRole(ownerName) {
  // Map owner names to roles for badge colors
  const ownerMap = {
    'CoS': 'lead',
    'Bungkee': 'member',
    'Ning': 'member',
    'Bamm': 'member',
    'CEO': 'ceo'
  };
  return ownerMap[ownerName] || 'member';
}

// ============================================================
// Trend Calculation
// ============================================================

function calculateTrend(metricId) {
  // Compare current week (latest non-empty) vs previous week
  // Returns: { direction: 'up'|'down'|'flat'|null, percentChange: number|null }
  const entry = monthData?.entries?.[metricId]?.weeklyData || {};
  const weeks = ['w1', 'w2', 'w3', 'w4'];
  
  // Find current week (last non-empty)
  let currentWeekIdx = -1;
  let currentValue = 0;
  for (let i = weeks.length - 1; i >= 0; i--) {
    const val = parseFloat(entry[weeks[i]]);
    if (!isNaN(val) && val !== 0) {
      currentWeekIdx = i;
      currentValue = val;
      break;
    }
  }
  
  if (currentWeekIdx <= 0) return { direction: null, percentChange: null };
  
  // Find previous week
  let prevValue = 0;
  for (let i = currentWeekIdx - 1; i >= 0; i--) {
    const val = parseFloat(entry[weeks[i]]);
    if (!isNaN(val) && val !== 0) {
      prevValue = val;
      break;
    }
  }
  
  if (prevValue === 0) return { direction: null, percentChange: null };
  
  const percentChange = ((currentValue - prevValue) / prevValue) * 100;
  
  if (Math.abs(percentChange) < 1) return { direction: 'flat', percentChange: 0 };
  return {
    direction: percentChange > 0 ? 'up' : 'down',
    percentChange: Math.round(percentChange)
  };
}

function getTrendIcon(direction) {
  switch (direction) {
    case 'up': return '↑';
    case 'down': return '↓';
    case 'flat': return '→';
    default: return '';
  }
}

function getTrendColor(direction) {
  switch (direction) {
    case 'up': return '#00C853';  // Green - improving
    case 'down': return '#FF3B3B'; // Red - declining
    case 'flat': return '#9CA3AF'; // Gray - flat
    default: return 'transparent';
  }
}

// ============================================================
// Status Summary
// ============================================================

function calculateStatusSummary() {
  if (!monthData?.entries) return {};
  
  const summary = { green: 0, lgreen: 0, yellow: 0, lred: 0, red: 0 };
  
  config?.metrics?.forEach(metric => {
    const status = monthData.entries[metric.id]?.status || '';
    if (status && summary.hasOwnProperty(status)) {
      summary[status]++;
    }
  });
  
  return summary;
}

function renderStatusSummaryWidget() {
  const summary = calculateStatusSummary();
  const total = Object.values(summary).reduce((a, b) => a + b, 0);
  
  if (total === 0) return ''; // No data yet
  
  const statuses = [
    { key: 'green', label: '🟢 Green', color: '#00C853' },
    { key: 'lgreen', label: '🟢 Light Green', color: '#7a9900' },
    { key: 'yellow', label: '🟡 Yellow', color: '#FFE600' },
    { key: 'lred', label: '🔴 Light Red', color: '#FF6B6B' },
    { key: 'red', label: '🔴 Red', color: '#FF3B3B' }
  ];
  
  return `
    <div id="status-summary" class="max-w-[1400px] mx-auto px-4 py-3 bg-white border-b-3 border-[#1A1A2E]">
      <div class="flex items-center gap-6 flex-wrap">
        <span class="text-sm font-bold text-gray-600">Status Summary:</span>
        ${statuses.map(s => `
          <button 
            class="flex items-center gap-2 px-3 py-1 rounded-full border-2 border-[#1A1A2E] hover:scale-105 transition-transform cursor-pointer ${summary[s.key] > 0 ? 'ring-2 ring-offset-1' : 'opacity-50'}"
            style="--tw-ring-color: ${s.color}; background-color: ${summary[s.key] > 0 ? s.color + '20' : 'transparent'}"
            data-status="${s.key}"
            title="${s.label}"
          >
            <span class="w-4 h-4 rounded-full border border-[#1A1A2E]" style="background-color: ${s.color}"></span>
            <span class="font-bold text-sm">${summary[s.key]}</span>
          </button>
        `).join('')}
        <span class="text-sm text-gray-500 ml-auto">${total} metrics tracked</span>
      </div>
    </div>
  `;
}

// ============================================================
// Data
// ============================================================

async function fetchConfig() {
  try {
    const res = await fetch(`${API_URL}/api/config`);
    if (res.ok) {
      config = await res.json();
    } else {
      // Use default config if API fails
      config = getDefaultConfig();
    }
  } catch (err) {
    console.warn('Failed to fetch config, using defaults:', err);
    config = getDefaultConfig();
  }
}

async function fetchMonthData(month) {
  try {
    const res = await fetch(`${API_URL}/api/data/${month}`, {
      headers: { 'Authorization': `Bearer ${token}` }
    });
    
    if (res.ok) {
      monthData = await res.json();
    } else {
      monthData = { month, entries: {}, targets: {}, lastUpdated: null };
    }
  } catch (err) {
    console.warn('Failed to fetch month data:', err);
    monthData = { month, entries: {}, targets: {}, lastUpdated: null };
  }

  updateLastUpdated();
  updateMonthDisplay();
}

async function saveMonthData() {
  const saveBtn = document.getElementById('save-btn');
  const originalText = saveBtn.innerHTML;
  saveBtn.innerHTML = '⏳ Saving...';
  saveBtn.disabled = true;

  // Collect all entries
  const entries = {};
  const targets = {};

  // Validate Yellow status
  let hasValidationError = false;

  config.metrics.forEach(metric => {
    const w1 = document.getElementById(`w1-${metric.id}`)?.value || '';
    const w2 = document.getElementById(`w2-${metric.id}`)?.value || '';
    const w3 = document.getElementById(`w3-${metric.id}`)?.value || '';
    const w4 = document.getElementById(`w4-${metric.id}`)?.value || '';
    const rem = document.getElementById(`rem-${metric.id}`)?.value || '';
    const status = document.getElementById(`status-${metric.id}`)?.value || '';
    const notes = document.getElementById(`notes-${metric.id}`)?.value || '';
    const target = document.getElementById(`target-${metric.id}`)?.value || '';

    // Validation: Yellow requires notes
    if (status === 'yellow' && !notes.trim()) {
      hasValidationError = true;
      const row = document.getElementById(`metric-row-${metric.id}`);
      row?.classList.add('bg-red-100');
      setTimeout(() => row?.classList.remove('bg-red-100'), 2000);
    }

    // Build weekly data object
    const weeklyData = { w1, w2, w3, w4, rem };

    // Only save if there's data
    if (w1 || w2 || w3 || w4 || rem || status || notes) {
      entries[metric.id] = { weeklyData, status, notes };
    }

    // Save targets (Lead only)
    if (canUserEditTarget() && target) {
      targets[metric.id] = target;
    }
  });

  if (hasValidationError) {
    alert('⚠️ Yellow status requires Notes! Please add a plan in the Notes field.');
    saveBtn.innerHTML = originalText;
    saveBtn.disabled = false;
    return;
  }

  try {
    const res = await fetch(`${API_URL}/api/data/${currentMonth}`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}`
      },
      body: JSON.stringify({ entries, targets })
    });

    if (res.ok) {
      monthData = await res.json();
      updateLastUpdated();
      renderStatusSummary(); // Refresh status summary after save
      saveBtn.innerHTML = '✅ Saved!';
      setTimeout(() => {
        saveBtn.innerHTML = originalText;
      }, 2000);
    } else {
      const err = await res.json();
      alert(`Save failed: ${err.error || 'Unknown error'}`);
      saveBtn.innerHTML = originalText;
    }
  } catch (err) {
    alert(`Save failed: ${err.message}`);
    saveBtn.innerHTML = originalText;
  }

  saveBtn.disabled = false;
}

function calculateActual(weeklyData) {
  const values = [weeklyData.w1, weeklyData.w2, weeklyData.w3, weeklyData.w4, weeklyData.rem];
  let sum = 0;
  let hasData = false;

  values.forEach(v => {
    if (v && !isNaN(parseFloat(v))) {
      sum += parseFloat(v);
      hasData = true;
    }
  });

  if (!hasData) return '-';
  
  // Format with 1 decimal if not integer
  if (sum === Math.floor(sum)) {
    return sum.toString();
  }
  return sum.toFixed(1);
}

function navigateMonth(delta) {
  const [year, month] = currentMonth.split('-').map(Number);
  const newDate = new Date(year, month - 1 + delta, 1);
  
  // Check limits: 6 months back, 2 months forward
  const now = new Date();
  const minDate = new Date(now.getFullYear(), now.getMonth() - 6, 1);
  const maxDate = new Date(now.getFullYear(), now.getMonth() + 2, 1);
  
  if (newDate < minDate || newDate > maxDate) {
    return; // Out of range
  }
  
  currentMonth = `${newDate.getFullYear()}-${String(newDate.getMonth() + 1).padStart(2, '0')}`;
  
  updateMonthDisplay();
  updateHistoricalIndicator();
  fetchMonthData(currentMonth).then(() => {
    renderSections();
    renderStatusSummary();
  });
}

function updateHistoricalIndicator() {
  const saveBtn = document.getElementById('save-btn');
  const indicator = document.getElementById('historical-indicator');
  
  // Check if viewing current month
  const now = new Date();
  const [year, month] = currentMonth.split('-').map(Number);
  const isCurrentMonth = year === now.getFullYear() && month === now.getMonth() + 1;
  
  if (isCurrentMonth) {
    // Current month - enable save, hide indicator
    if (saveBtn) {
      saveBtn.disabled = false;
      saveBtn.classList.remove('opacity-50');
    }
    if (indicator) {
      indicator.classList.add('hidden');
    }
  } else {
    // Historical month - disable save, show indicator
    if (saveBtn) {
      saveBtn.disabled = true;
      saveBtn.classList.add('opacity-50');
    }
    if (indicator) {
      indicator.classList.remove('hidden');
    }
  }
}

function updateMonthDisplay() {
  const display = document.getElementById('current-month-display');
  if (display) {
    const [year, month] = currentMonth.split('-');
    const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    display.textContent = `${monthNames[parseInt(month) - 1]} ${year}`;
  }
}

function updateLastUpdated() {
  const el = document.getElementById('last-updated');
  if (el && monthData?.lastUpdated) {
    const date = new Date(monthData.lastUpdated);
    const formatted = date.toLocaleDateString('en-US', { 
      month: 'short', 
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
    el.textContent = `Last saved: ${formatted}`;
  } else if (el) {
    el.textContent = '';
  }
}

// ============================================================
// Export
// ============================================================

function exportJSON() {
  if (!monthData) {
    alert('No data to export');
    return;
  }

  const exportData = {
    month: currentMonth,
    exportedAt: new Date().toISOString(),
    exportedBy: currentUser?.name,
    sections: config?.sections || [],
    metrics: config?.metrics || [],
    entries: monthData.entries || {},
    targets: monthData.targets || {}
  };

  const blob = new Blob([JSON.stringify(exportData, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `ceo-scorecard-${currentMonth}.json`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

function exportCSV() {
  if (!monthData || !config) {
    alert('No data to export');
    return;
  }

  const headers = ['Metric Name', 'Subtitle', 'Wk1', 'Wk2', 'Wk3', 'Wk4', 'Remainder', 'Monthly Actual', 'Target', 'Status', 'Owner', 'Notes'];
  const rows = [];

  // Build section name map
  const sectionNameMap = {};
  config.sections.forEach(s => {
    sectionNameMap[s.id] = s.name.split(' — ')[0];
  });

  // Get metrics sorted by section order
  const sortedMetrics = [...config.metrics].sort((a, b) => {
    const sectionA = config.sections.find(s => s.id === a.sectionId);
    const sectionB = config.sections.find(s => s.id === b.sectionId);
    return (sectionA?.order || 0) - sectionB?.order || a.order - b.order;
  });

  sortedMetrics.forEach(metric => {
    const entry = monthData.entries?.[metric.id] || {};
    const weeklyData = entry.weeklyData || {};
    const target = monthData.targets?.[metric.id] || metric.target || '';
    const status = entry.status || '';
    const notes = (entry.notes || '').replace(/"/g, '""'); // Escape quotes for CSV

    // Calculate actual
    const values = [weeklyData.w1, weeklyData.w2, weeklyData.w3, weeklyData.w4, weeklyData.rem];
    let sum = 0;
    let hasData = false;
    values.forEach(v => {
      if (v && !isNaN(parseFloat(v))) {
        sum += parseFloat(v);
        hasData = true;
      }
    });
    const actual = hasData ? (sum === Math.floor(sum) ? sum.toString() : sum.toFixed(1)) : '';

    // Status labels
    const statusLabels = {
      green: 'On Track',
      lgreen: 'Slightly Behind',
      yellow: 'Behind + Plan',
      lred: 'Behind, No Plan',
      red: 'Missed Target'
    };

    rows.push([
      `"${metric.name}"`,
      `"${metric.subtitle || ''}"`,
      `"${weeklyData.w1 || ''}"`,
      `"${weeklyData.w2 || ''}"`,
      `"${weeklyData.w3 || ''}"`,
      `"${weeklyData.w4 || ''}"`,
      `"${weeklyData.rem || ''}"`,
      `"${actual}"`,
      `"${target}"`,
      `"${statusLabels[status] || ''}"`,
      `"${metric.owner || ''}"`,
      `"${notes}"`
    ]);
  });

  const csvContent = [headers.join(','), ...rows.join(',\n').split('\n')].join('\n');
  const BOM = '\uFEFF'; // UTF-8 BOM for Excel compatibility
  const blob = new Blob([BOM + csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `ceo-scorecard-${currentMonth}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

// ============================================================
// Default Config
// ============================================================

function getDefaultConfig() {
  return {
    sections: [
      { id: 'evergreen', name: 'Evergreen Metrics — Financial & Health', icon: '🌿', color: '#0066FF', headerColor: '#0052CC', order: 1 },
      { id: 'northstar', name: 'North Star Metrics — Monthly Priorities', icon: '⭐', color: '#FF6B35', headerColor: '#E05520', order: 2 },
      { id: 'focus', name: 'Focus Metrics — Weekly Priorities', icon: '🎯', color: '#FF3366', headerColor: '#CC1144', order: 3 },
      { id: 'marketing', name: 'Marketing — Social & Ads', icon: '📢', color: '#B57BEE', headerColor: '#9A5FD4', order: 4 },
      { id: 'production', name: 'Production — Content & Video', icon: '🎬', color: '#7FFFCE', headerColor: '#5FDDB0', textColor: '#1A1A2E', order: 5 },
      { id: 'makibaki', name: 'Maki Baki — Graphic + Menu', icon: '🎨', color: '#FF8FAB', headerColor: '#F07090', order: 6 },
      { id: 'kol', name: 'KOL & Influencer', icon: '🤝', color: '#7B5FFF', headerColor: '#5A3FD4', order: 7 }
    ],
    metrics: [
      // Evergreen (2 slots)
      { id: 'ev-adspend', name: 'Total Ad Spend', subtitle: '฿/month', sectionId: 'evergreen', target: '฿395K', owner: 'CoS', order: 1 },
      { id: 'ev-followers', name: 'Total Followers', subtitle: 'All 3 brands', sectionId: 'evergreen', target: '+850/mo', owner: 'CoS', order: 2 },
      // North Star (3 slots)
      { id: 'ns-tofu-cpm', name: 'TOFU CPM Avg', subtitle: 'Awareness ads across brands', sectionId: 'northstar', target: '<฿15', owner: 'CoS', order: 1 },
      { id: 'ns-mofu-eng', name: 'MOFU Engagement Rate', subtitle: 'Avg ER across brands', sectionId: 'northstar', target: '> 5%', owner: 'CoS', order: 2 },
      { id: 'ns-bofu-conv', name: 'BOFU Conv Rate', subtitle: 'DM/Click → Visit', sectionId: 'northstar', target: '> 3%', owner: 'CoS', order: 3 },
      // Focus (5 slots)
      { id: 'focus-1', name: 'Focus Metric 1', subtitle: 'TBD', sectionId: 'focus', target: 'TBD', owner: 'CoS', order: 1 },
      { id: 'focus-2', name: 'Focus Metric 2', subtitle: 'TBD', sectionId: 'focus', target: 'TBD', owner: 'CoS', order: 2 },
      { id: 'focus-3', name: 'Focus Metric 3', subtitle: 'TBD', sectionId: 'focus', target: 'TBD', owner: 'CoS', order: 3 },
      { id: 'focus-4', name: 'Focus Metric 4', subtitle: 'TBD', sectionId: 'focus', target: 'TBD', owner: 'CoS', order: 4 },
      { id: 'focus-5', name: 'Focus Metric 5', subtitle: 'TBD', sectionId: 'focus', target: 'TBD', owner: 'CoS', order: 5 },
      // Marketing
      { id: 'mkt-kinroll-posts', name: 'Kinroll Posts', subtitle: 'Total / month', sectionId: 'marketing', target: '20', owner: 'Bungkee', order: 1 },
      { id: 'mkt-onroll-posts', name: 'Onroll Posts', subtitle: 'Total / month', sectionId: 'marketing', target: '20', owner: 'Bungkee', order: 2 },
      { id: 'mkt-kinroll-er', name: 'Kinroll ER', subtitle: '%', sectionId: 'marketing', target: '> 5%', owner: 'Bungkee', order: 3 },
      { id: 'mkt-onroll-er', name: 'Onroll ER', subtitle: '%', sectionId: 'marketing', target: '> 5%', owner: 'Bungkee', order: 4 },
      { id: 'mkt-kot-score', name: 'KOT Score', subtitle: 'Quality score', sectionId: 'marketing', target: '> 8', owner: 'Bungkee', order: 5 },
      { id: 'mkt-error-rate', name: 'Error Rate', subtitle: '% posts with errors', sectionId: 'marketing', target: '< 5%', owner: 'Bungkee', order: 6 },
      // Production
      { id: 'prod-kinroll-reels', name: 'Kinroll Reels', subtitle: 'Video edits / month', sectionId: 'production', target: '15–18', owner: 'Ning', order: 1 },
      { id: 'prod-onroll-reels', name: 'Onroll Reels', subtitle: 'Video edits / month', sectionId: 'production', target: '20', owner: 'Ning', order: 2 },
      { id: 'prod-avd', name: 'Avg View Duration (AVD)', subtitle: '% watched', sectionId: 'production', target: '> 50%', owner: 'Ning', order: 3 },
      { id: 'prod-retention', name: 'Retention Rate', subtitle: '% who watched to end', sectionId: 'production', target: '> 40%', owner: 'Ning', order: 4 },
      { id: 'prod-revisions', name: 'Revision Rounds', subtitle: 'Avg revisions per asset', sectionId: 'production', target: '≤ 2', owner: 'Ning', order: 5 },
      { id: 'prod-photos', name: 'Photo Sets', subtitle: 'K:15-18 + O:20 / month', sectionId: 'production', target: '35–38', owner: 'Ning', order: 6 },
      // Maki Baki
      { id: 'mb-assets', name: 'Maki Baki Assets', subtitle: '4/week target', sectionId: 'makibaki', target: '16', owner: 'Bamm', order: 1 },
      { id: 'mb-er', name: 'Maki Baki ER', subtitle: '%', sectionId: 'makibaki', target: '> 8%', owner: 'Bamm', order: 2 },
      { id: 'mb-growth', name: 'Follower Growth', subtitle: 'Net new / month', sectionId: 'makibaki', target: '+300', owner: 'Bamm', order: 3 },
      { id: 'mb-revisions', name: 'Revision Rounds', subtitle: 'Avg per asset', sectionId: 'makibaki', target: '≤ 1.5', owner: 'Bamm', order: 4 },
      // KOL
      { id: 'kol-kinroll', name: 'Kinroll KOL Outreach', subtitle: 'Nano 1K–10K', sectionId: 'kol', target: '20+/mo', owner: 'Bungkee', order: 1 },
      { id: 'kol-onroll', name: 'Onroll KOL Outreach', subtitle: 'Nano 1K–10K', sectionId: 'kol', target: '15+/mo', owner: 'Bungkee', order: 2 },
      { id: 'kol-makibaki', name: 'Maki Baki KOL Outreach', subtitle: 'Nano 1K–10K', sectionId: 'kol', target: '10+/mo', owner: 'Bungkee', order: 3 },
      { id: 'kol-response', name: 'KOL Response Rate', subtitle: '% responded / contacted', sectionId: 'kol', target: '> 30%', owner: 'Bungkee', order: 4 },
      { id: 'kol-confirm', name: 'KOL Confirmation Rate', subtitle: '% confirmed / responded', sectionId: 'kol', target: '> 40%', owner: 'Bungkee', order: 5 },
      { id: 'kol-post', name: 'KOL Post Rate', subtitle: '% posted / confirmed', sectionId: 'kol', target: '> 70%', owner: 'Bungkee', order: 6 },
      { id: 'kol-reach', name: 'Total KOL Reach', subtitle: 'All brands / month', sectionId: 'kol', target: '900K+', owner: 'Bungkee', order: 7 }
    ],
    users: [
      { id: 'ceo', name: 'CEO (Arm)', role: 'ceo', pin: '1111' },
      { id: 'lead-cos', name: 'CoS', role: 'lead', pin: '2222' },
      { id: 'bungkee', name: 'Bungkee', role: 'member', pin: '3333' },
      { id: 'ning', name: 'Ning', role: 'member', pin: '4444' },
      { id: 'bamm', name: 'Bamm', role: 'member', pin: '5555' }
    ]
  };
}

// ============================================================
// Init
// ============================================================

function init() {
  // Check for existing JWT in localStorage
  const storedToken = localStorage.getItem('ceo_token');
  const storedUser = localStorage.getItem('ceo_user');

  if (storedToken && storedUser) {
    token = storedToken;
    currentUser = JSON.parse(storedUser);
    
    // Try to validate token by fetching config
    fetchConfig().then(() => {
      showDashboard();
    }).catch(() => {
      // Token invalid, show login
      currentUser = null;
      token = null;
      localStorage.removeItem('ceo_token');
      localStorage.removeItem('ceo_user');
      renderLogin();
    });
  } else {
    // No token, show login
    fetchConfig().then(() => {
      renderLogin();
    }).catch(() => {
      renderLogin();
    });
  }
}

// ============================================================
// Config Management Modal (Team Lead only)
// ============================================================

function openConfigModal() {
  const modal = document.createElement('div');
  modal.id = 'config-modal';
  modal.className = 'fixed inset-0 bg-black bg-opacity-50 z-50 flex items-center justify-center p-4';
  modal.innerHTML = `
    <div class="bg-white rounded-2xl shadow-2xl max-w-4xl w-full max-h-[90vh] overflow-hidden border-4 border-[#1A1A2E]">
      <div class="bg-[#1A1A2E] text-white px-6 py-4 flex items-center justify-between">
        <h2 class="text-xl font-black">⚙️ Config Management</h2>
        <button id="close-config-modal" class="text-2xl hover:text-[#FFE600] transition-colors">&times;</button>
      </div>
      <div class="p-6 overflow-y-auto max-h-[calc(90vh-80px)]">
        <div class="mb-6">
          <h3 class="text-lg font-bold mb-3">📊 Sections</h3>
          <div id="sections-list" class="space-y-2 mb-4"></div>
          <button id="add-section-btn" class="retro-btn bg-[#2563EB] text-white px-4 py-2 font-bold">
            + Add Section
          </button>
        </div>
        <hr class="my-6 border-gray-300">
        <div>
          <h3 class="text-lg font-bold mb-3">📋 Metrics</h3>
          <div id="metrics-list" class="space-y-2 mb-4"></div>
          <button id="add-metric-btn" class="retro-btn bg-[#2563EB] text-white px-4 py-2 font-bold">
            + Add Metric
          </button>
        </div>
      </div>
    </div>
  `;
  document.body.appendChild(modal);
  
  document.getElementById('close-config-modal').addEventListener('click', () => modal.remove());
  modal.addEventListener('click', (e) => {
    if (e.target === modal) modal.remove();
  });
  
  document.getElementById('add-section-btn').addEventListener('click', addSection);
  document.getElementById('add-metric-btn').addEventListener('click', addMetric);
  
  loadConfigData();
}

async function loadConfigData() {
  try {
    const data = await fetch(`${API_URL}/api/config`).then(r => r.json());
    renderSectionsList(data.sections);
    renderMetricsList(data.metrics, data.sections);
  } catch (err) {
    alert('Failed to load config: ' + err.message);
  }
}

function renderSectionsList(sections) {
  const container = document.getElementById('sections-list');
  if (!container) return;
  
  container.innerHTML = sections.map(s => `
    <div class="flex items-center gap-2 p-3 bg-gray-50 rounded-xl border-2 border-gray-200">
      <span class="text-2xl">${s.icon || '📊'}</span>
      <div class="flex-1">
        <div class="font-bold">${s.name}</div>
        <div class="text-xs text-gray-500">ID: ${s.id}</div>
      </div>
      <div class="flex gap-2">
        <button onclick="editSection('${s.id}')" class="px-3 py-1 bg-blue-500 text-white rounded-lg text-sm font-bold hover:bg-blue-600">Edit</button>
      </div>
    </div>
  `).join('');
}

function renderMetricsList(metrics, sections) {
  const container = document.getElementById('metrics-list');
  if (!container) return;
  
  const sectionMap = {};
  sections.forEach(s => sectionMap[s.id] = s.name);
  
  container.innerHTML = metrics.map(m => `
    <div class="flex items-center gap-2 p-3 bg-gray-50 rounded-xl border-2 border-gray-200">
      <div class="flex-1">
        <div class="font-bold">${m.name}</div>
        <div class="text-xs text-gray-500">
          ${sectionMap[m.sectionId] || m.sectionId} | Owner: ${m.owner} | Target: ${m.target}
        </div>
      </div>
      <div class="flex gap-2">
        <button onclick="editMetric('${m.id}')" class="px-3 py-1 bg-blue-500 text-white rounded-lg text-sm font-bold hover:bg-blue-600">Edit</button>
        <button onclick="deleteMetric('${m.id}')" class="px-3 py-1 bg-red-500 text-white rounded-lg text-sm font-bold hover:bg-red-600">Delete</button>
      </div>
    </div>
  `).join('');
}

// Global functions for onclick
window.editSection = function(id) {
  const section = config.sections.find(s => s.id === id);
  if (!section) return;
  
  const name = prompt('Section name:', section.name);
  if (!name) return;
  
  const icon = prompt('Icon (emoji):', section.icon || '📊');
  const color = prompt('Header color (hex):', section.headerColor || section.color || '#0066FF');
  
  updateSection({ id, name, icon, color, headerColor: color });
};

window.editMetric = function(id) {
  const metric = config.metrics.find(m => m.id === id);
  if (!metric) return;
  
  const name = prompt('Metric name:', metric.name);
  if (!name) return;
  
  const subtitle = prompt('Subtitle:', metric.subtitle || '');
  const target = prompt('Target:', metric.target || '');
  const owner = prompt('Owner:', metric.owner || '');
  
  updateMetric({ 
    id, 
    name, 
    subtitle, 
    target, 
    owner,
    sectionId: metric.sectionId,
    order: metric.order || 99
  });
};

window.deleteMetric = function(id) {
  if (!confirm('Delete this metric? This cannot be undone.')) return;
  
  fetch(`${API_URL}/api/config/metrics/${id}`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${token}` }
  }).then(r => r.json()).then(data => {
    if (data.success) {
      loadConfigData();
      // Reload config in main app
      fetchConfig();
    } else {
      alert('Error: ' + (data.error || 'Unknown error'));
    }
  }).catch(err => alert('Error: ' + err.message));
};

function addSection() {
  const id = prompt('Section ID (unique, no spaces):', 'new-section');
  if (!id) return;
  
  const name = prompt('Section name:', 'New Section');
  if (!name) return;
  
  const icon = prompt('Icon (emoji):', '📊');
  
  updateSection({ id, name, icon, headerColor: '#0066FF' });
}

function addMetric() {
  const id = prompt('Metric ID (unique, no spaces):', 'new-metric');
  if (!id) return;
  
  const name = prompt('Metric name:', 'New Metric');
  if (!name) return;
  
  const subtitle = prompt('Subtitle:', '');
  const target = prompt('Target:', '');
  const owner = prompt('Owner:', 'CoS');
  
  // List available sections
  const sectionIds = config.sections.map(s => `${s.id}: ${s.name}`).join('\n');
  const sectionId = prompt(`Section ID:\n${sectionIds}`, 'evergreen');
  if (!sectionId) return;
  
  const metric = {
    id,
    name,
    subtitle,
    target,
    owner,
    sectionId,
    order: 99
  };
  
  // Call API to add metric
  fetch(`${API_URL}/api/config/metrics`, {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`
    },
    body: JSON.stringify({ action: 'add', metric })
  }).then(r => r.json()).then(data => {
    if (data.success) {
      loadConfigData();
      fetchConfig();
    } else {
      alert('Error: ' + (data.error || 'Unknown error'));
    }
  }).catch(err => alert('Error: ' + err.message));
}

async function updateSection(section) {
  try {
    const res = await fetch(`${API_URL}/api/config/sections`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`
      },
      body: JSON.stringify({ action: 'update', section })
    });
    const data = await res.json();
    if (data.success) {
      loadConfigData();
      fetchConfig();
    } else {
      alert('Error: ' + (data.error || 'Unknown error'));
    }
  } catch (err) {
    alert('Error: ' + err.message);
  }
}

async function updateMetric(metric) {
  try {
    const res = await fetch(`${API_URL}/api/config/metrics`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`
      },
      body: JSON.stringify({ action: 'update', metric })
    });
    const data = await res.json();
    if (data.success) {
      loadConfigData();
      fetchConfig();
    } else {
      alert('Error: ' + (data.error || 'Unknown error'));
    }
  } catch (err) {
    alert('Error: ' + err.message);
  }
}

// ============================================================
// CSV Template Download
// ============================================================

function downloadTemplate() {
  if (!config || !config.metrics) {
    alert('Config not loaded yet');
    return;
  }
  
  // Filter metrics based on user role
  let userMetrics = config.metrics;
  if (currentUser?.role === 'member') {
    // Members only see their own metrics
    userMetrics = config.metrics.filter(m => m.owner === currentUser.name);
  }
  
  // Build CSV header
  const headers = ['metric_id', 'metric_name', 'section', 'owner', 'target', 'w1', 'w2', 'w3', 'w4', 'rem', 'status', 'notes'];
  
  // Build rows
  const rows = userMetrics.map(m => {
    const section = config.sections.find(s => s.id === m.sectionId);
    return [
      m.id,
      m.name,
      section?.name || m.sectionId,
      m.owner,
      m.target || '',
      '', // w1 - empty for user to fill
      '',
      '',
      '',
      '',
      '', // status - empty
      ''  // notes - empty
    ];
  });
  
  // Create CSV content
  const csvContent = [
    headers.join(','),
    ...rows.map(r => r.map(cell => `"${cell}"`).join(','))
  ].join('\n');
  
  // Download
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `ceo-scorecard-${currentMonth}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

// ============================================================
// CSV Import
// ============================================================

function handleCSVImport(event) {
  const file = event.target.files[0];
  if (!file) return;
  
  const reader = new FileReader();
  reader.onload = async (e) => {
    const content = e.target.result;
    try {
      const entries = parseCSVToEntries(content);
      
      if (Object.keys(entries).length === 0) {
        alert('No valid entries found in CSV');
        return;
      }
      
      // Show confirmation with preview
      const count = Object.keys(entries).length;
      if (!confirm(`Found ${count} metric entries to update. Continue?`)) return;
      
      // Save to current month
      const res = await fetch(`${API_URL}/api/data/${currentMonth}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({ entries })
      });
      
      const data = await res.json();
      if (data.success) {
        alert(`Successfully imported ${count} entries!`);
        // Reload data
        await fetchMonthData(currentMonth);
        renderSections();
        renderStatusSummary();
      } else {
        alert('Error: ' + (data.error || 'Import failed'));
      }
    } catch (err) {
      alert('Error parsing CSV: ' + err.message);
    }
  };
  reader.readAsText(file);
  
  // Reset input
  event.target.value = '';
}

function parseCSVToEntries(csvContent) {
  const lines = csvContent.split('\n').filter(l => l.trim());
  if (lines.length < 2) return {};
  
  const headers = parseCSVLine(lines[0]);
  const headerMap = {};
  headers.forEach((h, i) => headerMap[h.trim()] = i);
  
  const entries = {};
  
  for (let i = 1; i < lines.length; i++) {
    const values = parseCSVLine(lines[i]);
    if (values.length < 5) continue;
    
    const metricId = values[headerMap['metric_id'] || 0]?.trim();
    if (!metricId) continue;
    
    entries[metricId] = {
      weeklyData: {
        w1: values[headerMap['w1'] || 5]?.trim() || '',
        w2: values[headerMap['w2'] || 6]?.trim() || '',
        w3: values[headerMap['w3'] || 7]?.trim() || '',
        w4: values[headerMap['w4'] || 8]?.trim() || '',
        rem: values[headerMap['rem'] || 9]?.trim() || ''
      },
      status: values[headerMap['status'] || 10]?.trim() || '',
      notes: values[headerMap['notes'] || 11]?.trim() || ''
    };
  }
  
  return entries;
}

function parseCSVLine(line) {
  const result = [];
  let current = '';
  let inQuotes = false;
  
  for (let i = 0; i < line.length; i++) {
    const char = line[i];
    
    if (char === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (char === ',' && !inQuotes) {
      result.push(current);
      current = '';
    } else {
      current += char;
    }
  }
  result.push(current);
  
  return result;
}

init();
