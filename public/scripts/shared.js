/* ===== RoomLog Shared Utilities ===== */

async function fetchJson(url) {
  const response = await fetch(url);
  let payload = null;
  try { payload = await response.json(); } catch (_) { }
  if (!response.ok) throw new Error(payload?.message || `Request failed: ${response.status}`);
  return payload;
}

/* Plotly dark theme */
const DARK_LAYOUT = {
  paper_bgcolor: 'rgba(0,0,0,0)',
  plot_bgcolor: 'rgba(0,0,0,0)',
  font: { family: 'Inter, sans-serif', color: '#94a3b8', size: 12 },
  xaxis: {
    gridcolor: 'rgba(255,255,255,0.04)',
    linecolor: 'rgba(255,255,255,0.06)',
    zerolinecolor: 'rgba(255,255,255,0.06)',
    tickfont: { color: '#64748b' }
  },
  yaxis: {
    gridcolor: 'rgba(255,255,255,0.04)',
    linecolor: 'rgba(255,255,255,0.06)',
    zerolinecolor: 'rgba(255,255,255,0.06)',
    tickfont: { color: '#64748b' }
  },
  margin: { t: 36, r: 20, b: 48, l: 50 },
  legend: {
    bgcolor: 'rgba(0,0,0,0)',
    font: { color: '#94a3b8' },
    orientation: 'h',
    y: -0.2
  },
  hoverlabel: {
    bgcolor: '#1e293b',
    bordercolor: 'rgba(255,255,255,0.1)',
    font: { color: '#e2e8f0', family: 'Inter, sans-serif' }
  }
};

const PLOT_CONFIG = { responsive: true, displayModeBar: false };

const COLORS = {
  cyan: '#22d3ee',
  blue: '#3b82f6',
  purple: '#a78bfa',
  green: '#34d399',
  amber: '#fbbf24',
  rose: '#fb7185',
  orange: '#f97316'
};

function darkLayout(overrides = {}) {
  return deepMerge(structuredClone(DARK_LAYOUT), overrides);
}

function deepMerge(target, source) {
  for (const key of Object.keys(source)) {
    if (source[key] && typeof source[key] === 'object' && !Array.isArray(source[key])) {
      if (!target[key]) target[key] = {};
      deepMerge(target[key], source[key]);
    } else {
      target[key] = source[key];
    }
  }
  return target;
}

/* Badge helper */
function badgeClass(status) {
  const map = {
    good: 'badge-good', low: 'badge-low',
    moderate: 'badge-moderate', medium: 'badge-medium',
    unhealthy_for_sensitive_groups: 'badge-poor',
    unhealthy: 'badge-bad', high: 'badge-high',
    stable: 'badge-info', rising: 'badge-poor', falling: 'badge-good'
  };
  return map[status] || 'badge-info';
}

function trendArrow(direction) {
  if (direction === 'rising') return '<span class="trend-arrow trend-up">▲</span>Rising';
  if (direction === 'falling') return '<span class="trend-arrow trend-down">▼</span>Falling';
  return '<span class="trend-arrow trend-stable">●</span>Stable';
}

/* Skeleton generators */
function skeletonCards(count = 4) {
  return Array.from({ length: count }, () => '<div class="card skeleton skeleton-card"></div>').join('');
}

function skeletonChart() {
  return '<div class="skeleton skeleton-chart"></div>';
}

/* Format number */
function fmt(val, decimals = 1) {
  const n = Number(val);
  return Number.isFinite(n) ? n.toFixed(decimals) : '—';
}

/* Sidebar active state */
function initNav() {
  const path = window.location.pathname;
  document.querySelectorAll('.sidebar-nav a').forEach(a => {
    const href = a.getAttribute('href');
    if (href === path || (href === '/' && path === '/index.html') || (path === '/' && href === '/')) {
      a.classList.add('active');
    }
  });

  // Mobile toggle
  const toggle = document.querySelector('.sidebar-toggle');
  const sidebar = document.querySelector('.sidebar');
  const overlay = document.querySelector('.sidebar-overlay');
  if (toggle && sidebar) {
    toggle.addEventListener('click', () => {
      sidebar.classList.toggle('open');
      if (overlay) overlay.classList.toggle('show');
    });
    if (overlay) {
      overlay.addEventListener('click', () => {
        sidebar.classList.remove('open');
        overlay.classList.remove('show');
      });
    }
  }
}

document.addEventListener('DOMContentLoaded', initNav);
