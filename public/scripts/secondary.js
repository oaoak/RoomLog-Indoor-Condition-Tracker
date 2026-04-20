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
  const stats = document.getElementById("secondaryStats");
  const entries = [
    ["Avg Outdoor Temp (C)", metrics.avgOutdoorTempC],
    ["Avg Outdoor Humidity (%)", metrics.avgOutdoorHumidity],
    ["Max Outdoor Temp (C)", metrics.maxOutdoorTempC],
    ["Min Outdoor Temp (C)", metrics.minOutdoorTempC]
  ];
  stats.innerHTML = entries
    .map(([label, value]) => `<section class="card"><h3>${label}</h3><p>${value}</p></section>`)
    .join("");
}

function buildChart(rows) {
  const asc = [...rows].reverse();
  const x = asc.map((r) => r.timestamp);

  Plotly.newPlot("weatherChart", [
    { x, y: asc.map((r) => r.outdoor_temp_c), type: "scatter", mode: "lines+markers", name: "Outdoor Temp (C)" },
    { x, y: asc.map((r) => r.outdoor_humidity), type: "scatter", mode: "lines+markers", name: "Outdoor Humidity (%)" }
  ], {
    title: "Outdoor Weather Trend",
    xaxis: { title: "Timestamp" },
    yaxis: { title: "Value" }
  }, { responsive: true });
}

async function loadSecondary() {
  const hours = Number(document.getElementById("hours").value || 48);
  const [summary, latest] = await Promise.all([
    fetchJson(`/api/secondary/summary?hours=${hours}`),
    fetchJson(`/api/secondary/latest?limit=500`)
  ]);
  renderStats(summary.metrics);
  buildChart(latest);
}

document.getElementById("refreshBtn").addEventListener("click", () => {
  loadSecondary().catch((error) => alert(error.message));
});

loadSecondary().catch((error) => alert(error.message));
