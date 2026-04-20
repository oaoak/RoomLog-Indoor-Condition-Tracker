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

function renderCards(data) {
  const cards = [
    ["Latest Comfort Score", data.latestComfortScore],
    ["PM2.5 Risk Level", data.latestPm25Risk],
    ["Environment Stability Index", data.environmentStabilityIndex],
    ["Ventilation Necessity", `${data.ventilationNecessity.status} (${data.ventilationNecessity.reason})`],
    ["Light-to-Task Match", `${data.lightToTaskMatch.task} - ${data.lightToTaskMatch.note}`],
    ["Trend Signals", `PM2.5: ${data.trends.pm25}, Temp: ${data.trends.temp}, Humidity: ${data.trends.humidity}`]
  ];
  document.getElementById("insightCards").innerHTML = cards
    .map(([title, value]) => `<section class="card"><h3>${title}</h3><p>${value}</p></section>`)
    .join("");
}

function renderCharts(data) {
  Plotly.newPlot("alertsChart", [
    {
      type: "bar",
      x: ["PM2.5 > 35", "Humidity > 70%", "Noise > 2600"],
      y: [
        data.alerts.pm25Above35Count,
        data.alerts.humidityAbove70Count,
        data.alerts.noiseSpikesAbove2600Count
      ],
      marker: { color: ["#e67e22", "#3498db", "#9b59b6"] }
    }
  ], {
    title: `Alert Frequency in Last ${data.windowHours} Hours`,
    yaxis: { title: "Number of readings" }
  }, { responsive: true });

  Plotly.newPlot("gapsChart", [
    {
      type: "bar",
      x: ["Avg Temp Gap (Indoor-Outdoor)", "Avg Humidity Gap (Indoor-Outdoor)"],
      y: [data.comparison.avgTempGapC ?? 0, data.comparison.avgHumidityGap ?? 0],
      marker: { color: ["#16a085", "#2980b9"] }
    }
  ], {
    title: "Indoor vs Outdoor Average Gaps",
    yaxis: { title: "Difference" }
  }, { responsive: true });
}

async function loadInsights() {
  const hours = Number(document.getElementById("hours").value || 48);
  const data = await fetchJson(`/api/analytics/insights?hours=${hours}`);
  renderCards(data);
  renderCharts(data);
}

document.getElementById("refreshBtn").addEventListener("click", () => {
  loadInsights().catch((error) => alert(error.message));
});

loadInsights().catch((error) => alert(error.message));
