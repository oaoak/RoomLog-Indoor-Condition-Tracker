/* secondary.js — Outdoor Weather Dashboard */

function renderStats(metrics) {
  const entries = [
    { icon: '<i data-lucide="thermometer"></i>', label: 'Avg Outdoor Temp', value: fmt(metrics.avgOutdoorTempC), unit: '°C', cls: 'card-cyan' },
    { icon: '<i data-lucide="droplet"></i>', label: 'Avg Outdoor Humidity', value: fmt(metrics.avgOutdoorHumidity), unit: '%', cls: 'card-blue' },
    { icon: '<i data-lucide="arrow-up"></i>', label: 'Max Outdoor Temp', value: fmt(metrics.maxOutdoorTempC), unit: '°C', cls: 'card-rose' },
    { icon: '<i data-lucide="arrow-down"></i>', label: 'Min Outdoor Temp', value: fmt(metrics.minOutdoorTempC), unit: '°C', cls: 'card-green' }
  ];

  document.getElementById('secondaryStats').innerHTML = entries.map(e => `
    <div class="card ${e.cls}">
      <div class="card-icon">${e.icon}</div>
      <div class="card-label">${e.label}</div>
      <div class="card-value">${e.value}<span class="card-unit">${e.unit}</span></div>
    </div>
  `).join('');
  if (window.lucide) lucide.createIcons();
}

function buildChart(rows) {
  const asc = [...rows].reverse();
  const x = asc.map(r => r.timestamp);

  Plotly.newPlot('weatherChart', [
    {
      x, y: asc.map(r => r.outdoor_temp_c), type: 'scatter', mode: 'lines',
      name: 'Outdoor Temp (°C)', line: { color: COLORS.cyan, width: 2 },
      fill: 'tozeroy', fillcolor: 'rgba(34,211,238,0.06)'
    },
    {
      x, y: asc.map(r => r.outdoor_humidity), type: 'scatter', mode: 'lines',
      name: 'Outdoor Humidity (%)', line: { color: COLORS.blue, width: 2 },
      fill: 'tozeroy', fillcolor: 'rgba(59,130,246,0.06)'
    }
  ], darkLayout({
    xaxis: { title: 'Timestamp' },
    yaxis: { title: 'Value' }
  }), PLOT_CONFIG);
}

async function loadSecondary() {
  const hours = Number(document.getElementById('hours').value || 48);
  document.getElementById('secondaryStats').innerHTML = skeletonCards(4);

  const [summary, latest] = await Promise.all([
    fetchJson(`/api/secondary/summary?hours=${hours}`),
    fetchJson('/api/secondary/latest?limit=500')
  ]);

  renderStats(summary.metrics);
  buildChart(latest);
}

document.getElementById('refreshBtn').addEventListener('click', () => {
  loadSecondary().catch(e => console.error(e));
});

loadSecondary().catch(e => console.error(e));
