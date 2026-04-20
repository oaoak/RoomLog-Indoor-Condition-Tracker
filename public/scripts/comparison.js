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

function drawCharts(payload) {
  const primary = payload.primary || [];
  const secondary = payload.secondary || [];

  Plotly.newPlot("tempCompareChart", [
    {
      x: primary.map((r) => r.timestamp),
      y: primary.map((r) => r.temp_c),
      type: "scatter",
      mode: "lines",
      name: "Indoor Temp (C)"
    },
    {
      x: secondary.map((r) => r.timestamp),
      y: secondary.map((r) => r.outdoor_temp_c),
      type: "scatter",
      mode: "lines",
      name: "Outdoor Temp (C)"
    }
  ], {
    title: "Indoor vs Outdoor Temperature",
    xaxis: { title: "Timestamp" },
    yaxis: { title: "Temperature (C)" }
  }, { responsive: true });

  Plotly.newPlot("humidityCompareChart", [
    {
      x: primary.map((r) => r.timestamp),
      y: primary.map((r) => r.humidity_perc),
      type: "scatter",
      mode: "lines",
      name: "Indoor Humidity (%)"
    },
    {
      x: secondary.map((r) => r.timestamp),
      y: secondary.map((r) => r.outdoor_humidity),
      type: "scatter",
      mode: "lines",
      name: "Outdoor Humidity (%)"
    }
  ], {
    title: "Indoor vs Outdoor Humidity",
    xaxis: { title: "Timestamp" },
    yaxis: { title: "Humidity (%)" }
  }, { responsive: true });
}

async function loadComparison() {
  const hours = Number(document.getElementById("hours").value || 48);
  const data = await fetchJson(`/api/combined/timeseries?hours=${hours}`);
  drawCharts(data);
}

document.getElementById("refreshBtn").addEventListener("click", () => {
  loadComparison().catch((error) => alert(error.message));
});

loadComparison().catch((error) => alert(error.message));
