/* comparison.js — Indoor vs Outdoor Comparison */

async function loadComparison() {
  const hours = Number(document.getElementById('hours').value || 48);
  const gapContainer = document.getElementById('gapCards');
  if (gapContainer) gapContainer.innerHTML = skeletonCards(4);

  const [timeseries, insights] = await Promise.all([
    fetchJson(`/api/combined/timeseries?hours=${hours}`),
    fetchJson(`/api/analytics/insights?hours=${hours}`).catch(() => null)
  ]);

  // Gap cards
  if (gapContainer && insights) {
    const gap = insights.comparison;
    const gapCards = [
      { icon: '<i data-lucide="home"></i>', label: 'Indoor Avg Temp', value: fmt(gap.avgIndoorTempC), unit: '°C', cls: 'card-cyan' },
      { icon: '<i data-lucide="cloud-sun"></i>', label: 'Outdoor Avg Temp', value: gap.avgOutdoorTempC !== null ? fmt(gap.avgOutdoorTempC) : '—', unit: '°C', cls: 'card-blue' },
      { icon: '<i data-lucide="refresh-cw"></i>', label: 'Temp Gap', value: gap.avgTempGapC !== null ? fmt(gap.avgTempGapC) : '—', unit: '°C', cls: gap.avgTempGapC > 2 ? 'card-amber' : 'card-green' },
      { icon: '<i data-lucide="refresh-cw"></i>', label: 'Humidity Gap', value: gap.avgHumidityGap !== null ? fmt(gap.avgHumidityGap) : '—', unit: '%', cls: gap.avgHumidityGap > 10 ? 'card-amber' : 'card-green' }
    ];
    gapContainer.innerHTML = gapCards.map(c => `
      <div class="card ${c.cls}">
        <div class="card-icon">${c.icon}</div>
        <div class="card-label">${c.label}</div>
        <div class="card-value">${c.value}<span class="card-unit">${c.unit}</span></div>
      </div>
    `).join('');
    if (window.lucide) lucide.createIcons();
  }

  // Charts
  const primary = timeseries.primary || [];
  const secondary = timeseries.secondary || [];

  Plotly.newPlot('tempCompareChart', [
    {
      x: primary.map(r => r.timestamp), y: primary.map(r => r.temp_c),
      type: 'scatter', mode: 'lines', name: 'Indoor Temp',
      line: { color: COLORS.cyan, width: 2 }
    },
    {
      x: secondary.map(r => r.timestamp), y: secondary.map(r => r.outdoor_temp_c),
      type: 'scatter', mode: 'lines', name: 'Outdoor Temp',
      line: { color: COLORS.amber, width: 2 }
    }
  ], darkLayout({
    xaxis: { title: 'Timestamp' },
    yaxis: { title: 'Temperature (°C)' }
  }), PLOT_CONFIG);

  Plotly.newPlot('humidityCompareChart', [
    {
      x: primary.map(r => r.timestamp), y: primary.map(r => r.humidity_perc),
      type: 'scatter', mode: 'lines', name: 'Indoor Humidity',
      line: { color: COLORS.blue, width: 2 }
    },
    {
      x: secondary.map(r => r.timestamp), y: secondary.map(r => r.outdoor_humidity),
      type: 'scatter', mode: 'lines', name: 'Outdoor Humidity',
      line: { color: COLORS.purple, width: 2 }
    }
  ], darkLayout({
    xaxis: { title: 'Timestamp' },
    yaxis: { title: 'Humidity (%)' }
  }), PLOT_CONFIG);
}

document.getElementById('refreshBtn').addEventListener('click', () => {
  loadComparison().catch(e => console.error(e));
});

loadComparison().catch(e => console.error(e));
