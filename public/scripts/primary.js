async function fetchJson(url) {
  const response = await fetch(url);
  let payload = null;
  try {
    payload = await response.json();
  } catch (error) {
    payload = null;
  }
  if (!response.ok) {
    throw new Error(payload?.message || `Request failed: ${response.status}`);
  }
  return payload;
}

function renderStats(metrics) {
  const stats = document.getElementById("primaryStats");
  const entries = [
    ["Avg PM2.5", metrics.avgPm25],
    ["Avg PM10", metrics.avgPm10],
    ["Avg Temp (C)", metrics.avgTempC],
    ["Avg Humidity (%)", metrics.avgHumidityPerc],
    ["Avg Noise", metrics.avgNoiseLevel],
    ["Avg Light (lux)", metrics.avgLightLux]
  ];
  stats.innerHTML = entries
    .map(([label, value]) => `<section class="card"><h3>${label}</h3><p>${value}</p></section>`)
    .join("");
}

function renderHabitability(analytics) {
  const container = document.getElementById("habitabilityCards");
  const cards = [
    {
      label: "Environment Stability Index",
      value: analytics.environmentStabilityIndex
    },
    {
      label: "Ventilation Necessity",
      value: `${analytics.ventilationNecessity.status} (${analytics.ventilationNecessity.reason})`
    },
    {
      label: "Light-to-Task Match",
      value: `${analytics.lightToTaskMatch.task} - ${analytics.lightToTaskMatch.note}`
    },
    {
      label: "Daily Best/Worst Hour",
      value: `Best: ${analytics.dailyTrendSummary.bestHour?.hour || "-"}, Worst: ${analytics.dailyTrendSummary.worstHour?.hour || "-"}`
    }
  ];
  container.innerHTML = cards
    .map((card) => `<section class="card"><h3>${card.label}</h3><p>${card.value}</p></section>`)
    .join("");
}

function buildCharts(rows) {
  const asc = [...rows].reverse();
  const x = asc.map((r) => r.timestamp);

  Plotly.newPlot("pmChart", [
    { x, y: asc.map((r) => r.pm25), type: "scatter", mode: "lines", name: "PM2.5" },
    { x, y: asc.map((r) => r.pm10), type: "scatter", mode: "lines", name: "PM10" }
  ], {
    title: "Air Particles Trend",
    xaxis: { title: "Timestamp" },
    yaxis: { title: "Concentration" }
  }, { responsive: true });

  Plotly.newPlot("comfortChart", [
    { x, y: asc.map((r) => r.temp_c), type: "scatter", mode: "lines", name: "Temp (C)" },
    { x, y: asc.map((r) => r.humidity_perc), type: "scatter", mode: "lines", name: "Humidity (%)" },
    { x, y: asc.map((r) => r.light_lux), type: "scatter", mode: "lines", name: "Light (lux)", yaxis: "y2" }
  ], {
    title: "Comfort Indicators",
    xaxis: { title: "Timestamp" },
    yaxis: { title: "Temp / Humidity" },
    yaxis2: {
      title: "Light (lux)",
      overlaying: "y",
      side: "right"
    }
  }, { responsive: true });
}

async function loadPrimary() {
  const hours = Number(document.getElementById("hours").value || 48);
  const [summary, latest, analytics] = await Promise.all([
    fetchJson(`/api/primary/summary?hours=${hours}`),
    fetchJson(`/api/primary/latest?limit=500`),
    fetchJson(`/api/analytics/daily?hours=${hours}`)
  ]);
  renderStats(summary.metrics);
  renderHabitability(analytics);
  buildCharts(latest);
}

document.getElementById("refreshBtn").addEventListener("click", () => {
  loadPrimary().catch((error) => alert(error.message));
});

loadPrimary().catch((error) => alert(error.message));
