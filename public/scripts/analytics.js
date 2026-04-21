/* analytics.js — Insights Dashboard */

function renderCards(data) {
  const cards = [
    {
      icon: '<i data-lucide="target"></i>', label: 'Comfort Score',
      value: Math.round(data.latestComfortScore),
      sub: `as of ${new Date(data.latestTimestamp).toLocaleTimeString()}`,
      cls: data.latestComfortScore >= 70 ? 'card-green' : data.latestComfortScore >= 40 ? 'card-amber' : 'card-rose'
    },
    {
      icon: '<i data-lucide="haze"></i>', label: 'PM2.5 Risk',
      value: `<span class="badge ${badgeClass(data.latestPm25Risk)}">${data.latestPm25Risk.replace(/_/g, ' ')}</span>`,
      raw: true, cls: 'card-amber'
    },
    {
      icon: '<i data-lucide="trending-up"></i>', label: 'Stability Index',
      value: fmt(data.environmentStabilityIndex),
      sub: 'out of 100 (higher = more stable)',
      cls: data.environmentStabilityIndex >= 70 ? 'card-cyan' : 'card-orange'
    },
    {
      icon: '<i data-lucide="wind"></i>', label: 'Ventilation',
      value: `<span class="badge ${badgeClass(data.ventilationNecessity.status)}">${data.ventilationNecessity.status}</span>`,
      sub: data.ventilationNecessity.reason.replace(/_/g, ' '),
      raw: true, cls: 'card-blue'
    },
    {
      icon: '<i data-lucide="lightbulb"></i>', label: 'Light Match',
      value: data.lightToTaskMatch.task.replace(/_/g, ' '),
      sub: data.lightToTaskMatch.note,
      cls: 'card-purple'
    },
    {
      icon: '<i data-lucide="bar-chart-2"></i>', label: 'Trends',
      value: `PM2.5 ${trendArrow(data.trends.pm25)}`,
      sub: `Temp ${trendArrow(data.trends.temp)} · Humidity ${trendArrow(data.trends.humidity)}`,
      raw: true, cls: 'card-cyan'
    }
  ];

  document.getElementById('insightCards').innerHTML = cards.map(c => `
    <div class="card ${c.cls}">
      <div class="card-icon">${c.icon}</div>
      <div class="card-label">${c.label}</div>
      <div class="card-value ${c.raw ? 'text-sm' : ''}">${c.value}</div>
      ${c.sub ? `<div class="card-sub">${c.sub}</div>` : ''}
    </div>
  `).join('');
  if (window.lucide) lucide.createIcons();
}

function renderCharts(data) {
  Plotly.newPlot('alertsChart', [{
    type: 'bar',
    x: ['PM2.5 > 35 µg/m³', 'Humidity > 70%', 'Noise Spikes > 2600'],
    y: [
      data.alerts.pm25Above35Count,
      data.alerts.humidityAbove70Count,
      data.alerts.noiseSpikesAbove2600Count
    ],
    marker: {
      color: [COLORS.amber, COLORS.blue, COLORS.purple],
      line: { width: 0 }
    },
    hovertemplate: '%{x}<br><b>%{y} readings</b><extra></extra>'
  }], darkLayout({
    yaxis: { title: 'Number of readings' },
    barcornerradius: 4
  }), PLOT_CONFIG);

  Plotly.newPlot('gapsChart', [{
    type: 'bar',
    x: ['Avg Temp Gap (°C)', 'Avg Humidity Gap (%)'],
    y: [data.comparison.avgTempGapC ?? 0, data.comparison.avgHumidityGap ?? 0],
    marker: {
      color: [COLORS.cyan, COLORS.blue],
      line: { width: 0 }
    },
    hovertemplate: '%{x}<br><b>%{y}</b><extra></extra>'
  }], darkLayout({
    yaxis: { title: 'Difference (Indoor − Outdoor)' },
    barcornerradius: 4
  }), PLOT_CONFIG);
}

async function loadInsights() {
  const hours = Number(document.getElementById('hours').value || 48);
  document.getElementById('insightCards').innerHTML = skeletonCards(6);

  const data = await fetchJson(`/api/analytics/insights?hours=${hours}`);
  renderCards(data);
  renderCharts(data);
}

document.getElementById('refreshBtn').addEventListener('click', () => {
  loadInsights().catch(e => console.error(e));
});

loadInsights().catch(e => console.error(e));
