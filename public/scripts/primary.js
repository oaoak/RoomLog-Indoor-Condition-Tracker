/* primary.js — Indoor Sensors Dashboard */

function renderStats(metrics) {
  const entries = [
    { icon: '<i data-lucide="haze"></i>', label: 'Avg PM2.5', value: fmt(metrics.avgPm25), unit: 'µg/m³', cls: 'card-amber' },
    { icon: '<i data-lucide="haze"></i>', label: 'Avg PM10', value: fmt(metrics.avgPm10), unit: 'µg/m³', cls: 'card-orange' },
    { icon: '<i data-lucide="thermometer"></i>', label: 'Avg Temp', value: fmt(metrics.avgTempC), unit: '°C', cls: 'card-cyan' },
    { icon: '<i data-lucide="droplet"></i>', label: 'Avg Humidity', value: fmt(metrics.avgHumidityPerc), unit: '%', cls: 'card-blue' },
    { icon: '<i data-lucide="volume-2"></i>', label: 'Avg Noise', value: fmt(metrics.avgNoiseLevel, 0), unit: '', cls: 'card-purple' },
    { icon: '<i data-lucide="lightbulb"></i>', label: 'Avg Light', value: fmt(metrics.avgLightLux, 0), unit: 'lux', cls: 'card-green' }
  ];

  document.getElementById('primaryStats').innerHTML = entries.map(e => `
    <div class="card ${e.cls}">
      <div class="card-icon">${e.icon}</div>
      <div class="card-label">${e.label}</div>
      <div class="card-value">${e.value}<span class="card-unit">${e.unit}</span></div>
    </div>
  `).join('');
  if (window.lucide) lucide.createIcons();
}

function renderHabitability(analytics) {
  const cards = [
    {
      icon: '<i data-lucide="trending-up"></i>', label: 'Stability Index',
      value: fmt(analytics.environmentStabilityIndex),
      sub: 'out of 100',
      cls: analytics.environmentStabilityIndex >= 70 ? 'card-green' : 'card-amber'
    },
    {
      icon: '<i data-lucide="wind"></i>', label: 'Ventilation',
      value: `<span class="badge ${badgeClass(analytics.ventilationNecessity.status)}">${analytics.ventilationNecessity.status}</span>`,
      sub: analytics.ventilationNecessity.reason.replace(/_/g, ' '),
      cls: 'card-blue'
    },
    {
      icon: '<i data-lucide="lightbulb"></i>', label: 'Light Match',
      value: analytics.lightToTaskMatch.task.replace(/_/g, ' '),
      sub: analytics.lightToTaskMatch.note,
      cls: 'card-purple'
    },
    {
      icon: '<i data-lucide="calendar"></i>', label: 'Best / Worst Hour',
      value: `${analytics.dailyTrendSummary.bestHour?.hour || '—'} / ${analytics.dailyTrendSummary.worstHour?.hour || '—'}`,
      sub: `Best score: ${fmt(analytics.dailyTrendSummary.bestHour?.score)} · Worst: ${fmt(analytics.dailyTrendSummary.worstHour?.score)}`,
      cls: 'card-cyan'
    }
  ];

  document.getElementById('habitabilityCards').innerHTML = cards.map(c => `
    <div class="card ${c.cls}">
      <div class="card-icon">${c.icon}</div>
      <div class="card-label">${c.label}</div>
      <div class="card-value text-sm">${c.value}</div>
      ${c.sub ? `<div class="card-sub">${c.sub}</div>` : ''}
    </div>
  `).join('');
  if (window.lucide) lucide.createIcons();
}

function buildCharts(rows) {
  const asc = [...rows].reverse();
  const x = asc.map(r => r.timestamp);

  Plotly.newPlot('pmChart', [
    {
      x, y: asc.map(r => r.pm25), type: 'scatter', mode: 'lines', name: 'PM2.5',
      line: { color: COLORS.amber, width: 2 }, fill: 'tozeroy',
      fillcolor: 'rgba(251,191,36,0.08)'
    },
    {
      x, y: asc.map(r => r.pm10), type: 'scatter', mode: 'lines', name: 'PM10',
      line: { color: COLORS.orange, width: 2 }, fill: 'tozeroy',
      fillcolor: 'rgba(249,115,22,0.06)'
    }
  ], darkLayout({
    xaxis: { title: 'Timestamp' },
    yaxis: { title: 'Concentration (µg/m³)' },
    shapes: [{
      type: 'line', x0: x[0], x1: x[x.length - 1],
      y0: 35, y1: 35, line: { color: COLORS.rose, width: 1, dash: 'dash' }
    }]
  }), PLOT_CONFIG);

  Plotly.newPlot('comfortChart', [
    {
      x, y: asc.map(r => r.temp_c), type: 'scatter', mode: 'lines', name: 'Temp (°C)',
      line: { color: COLORS.cyan, width: 2 }
    },
    {
      x, y: asc.map(r => r.humidity_perc), type: 'scatter', mode: 'lines', name: 'Humidity (%)',
      line: { color: COLORS.blue, width: 2 }
    },
    {
      x, y: asc.map(r => r.light_lux), type: 'scatter', mode: 'lines', name: 'Light (lux)',
      line: { color: COLORS.green, width: 2 }, yaxis: 'y2'
    }
  ], darkLayout({
    xaxis: { title: 'Timestamp' },
    yaxis: { title: 'Temp / Humidity' },
    yaxis2: {
      title: 'Light (lux)',
      overlaying: 'y',
      side: 'right',
      gridcolor: 'rgba(255,255,255,0.02)',
      tickfont: { color: '#64748b' }
    }
  }), PLOT_CONFIG);
}

async function loadPrimary() {
  const hours = Number(document.getElementById('hours').value || 48);
  document.getElementById('habitabilityCards').innerHTML = skeletonCards(4);
  document.getElementById('primaryStats').innerHTML = skeletonCards(6);

  const [summary, latest, analytics] = await Promise.all([
    fetchJson(`/api/primary/summary?hours=${hours}`),
    fetchJson('/api/primary/latest?limit=500'),
    fetchJson(`/api/analytics/daily?hours=${hours}`)
  ]);

  renderStats(summary.metrics);
  renderHabitability(analytics);
  buildCharts(latest);
}

document.getElementById('refreshBtn').addEventListener('click', () => {
  loadPrimary().catch(e => console.error(e));
});

loadPrimary().catch(e => console.error(e));
