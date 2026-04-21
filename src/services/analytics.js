function toNumber(value) {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
}

function average(values) {
  if (!values.length) return 0;
  return values.reduce((sum, value) => sum + value, 0) / values.length;
}

function standardDeviation(values) {
  if (values.length < 2) return 0;
  const mean = average(values);
  const variance = average(values.map((value) => (value - mean) ** 2));
  return Math.sqrt(variance);
}

function summarizePrimary(rows) {
  const pm25Values = rows.map((r) => toNumber(r.pm25));
  const pm10Values = rows.map((r) => toNumber(r.pm10));
  const tempValues = rows.map((r) => toNumber(r.temp_c));
  const humidityValues = rows.map((r) => toNumber(r.humidity_perc));
  const noiseValues = rows.map((r) => toNumber(r.noise_level));
  const lightValues = rows.map((r) => toNumber(r.light_lux));

  return {
    sampleSize: rows.length,
    avgPm25: Number(average(pm25Values).toFixed(2)),
    avgPm10: Number(average(pm10Values).toFixed(2)),
    avgTempC: Number(average(tempValues).toFixed(2)),
    avgHumidityPerc: Number(average(humidityValues).toFixed(2)),
    avgNoiseLevel: Number(average(noiseValues).toFixed(2)),
    avgLightLux: Number(average(lightValues).toFixed(2)),
    maxPm25: Number(Math.max(...pm25Values, 0).toFixed(2)),
    maxPm10: Number(Math.max(...pm10Values, 0).toFixed(2))
  };
}

function summarizeSecondary(rows) {
  const tempValues = rows.map((r) => toNumber(r.outdoor_temp_c)).filter(v => v !== 0);
  const humidityValues = rows.map((r) => toNumber(r.outdoor_humidity)).filter(v => v !== 0);

  return {
    sampleSize: rows.length,
    avgOutdoorTempC: Number(average(tempValues).toFixed(2)),
    avgOutdoorHumidity: Number(average(humidityValues).toFixed(2)),
    maxOutdoorTempC: tempValues.length ? Number(Math.max(...tempValues).toFixed(2)) : 0,
    minOutdoorTempC: tempValues.length ? Number(Math.min(...tempValues).toFixed(2)) : 0
  };
}

function environmentStabilityIndex(rows) {
  if (rows.length < 2) return 100;

  const temps = rows.map((r) => toNumber(r.temp_c));
  const pm25s = rows.map((r) => toNumber(r.pm25));
  const tempSd = standardDeviation(temps);
  const pm25Sd = standardDeviation(pm25s);

  const tempComponent = Math.max(0, 100 - tempSd * 20);
  const pm25Component = Math.max(0, 100 - pm25Sd * 2.5);
  return Number(((tempComponent + pm25Component) / 2).toFixed(2));
}

function ventilationNecessity(rows) {
  if (!rows.length) {
    return { status: "unknown", reason: "no_data" };
  }

  const avgPm25 = average(rows.map((r) => toNumber(r.pm25)));
  const avgHumidity = average(rows.map((r) => toNumber(r.humidity_perc)));

  if (avgPm25 >= 55 || avgHumidity >= 75) {
    return { status: "high", reason: "stagnant_air_likely" };
  }
  if (avgPm25 >= 35 || avgHumidity >= 65) {
    return { status: "medium", reason: "air_quality_declining" };
  }
  return { status: "low", reason: "conditions_acceptable" };
}

function lightToTaskMatch(currentLux) {
  const lux = toNumber(currentLux);
  if (lux < 100) {
    return { task: "rest_or_walkway", fit: "good", note: "too dim for desk work" };
  }
  if (lux < 300) {
    return { task: "screen_work", fit: "good", note: "acceptable for monitor use" };
  }
  if (lux < 500) {
    return { task: "reading_and_writing", fit: "good", note: "recommended range" };
  }
  return { task: "detailed_work", fit: "good", note: "bright lighting available" };
}

function dailyTrendSummary(rows) {
  if (!rows.length) {
    return {
      bestHour: null,
      worstHour: null
    };
  }

  const grouped = {};
  for (const row of rows) {
    const date = new Date(row.timestamp);
    const hour = `${String(date.getHours()).padStart(2, "0")}:00`;
    if (!grouped[hour]) grouped[hour] = [];
    grouped[hour].push(row);
  }

  const hourlyScore = Object.entries(grouped).map(([hour, hourRows]) => {
    const score = hourRows.reduce((sum, row) => {
      let value = 100;
      value -= Math.min(toNumber(row.pm25) * 0.8, 40);
      value -= Math.min(Math.abs(toNumber(row.temp_c) - 24) * 4, 20);
      value -= Math.min(Math.abs(toNumber(row.humidity_perc) - 50) * 0.5, 15);
      value -= Math.min(Math.max(0, toNumber(row.noise_level) - 2300) * 0.01, 15);
      return sum + Math.max(0, Math.min(100, value));
    }, 0);
    return { hour, score: Number((score / hourRows.length).toFixed(2)) };
  });

  const bestHour = hourlyScore.reduce((best, row) => (best && best.score > row.score ? best : row), null);
  const worstHour = hourlyScore.reduce((worst, row) => (worst && worst.score < row.score ? worst : row), null);

  return {
    bestHour,
    worstHour
  };
}

function pm25RiskLevel(pm25) {
  const value = toNumber(pm25);
  if (value <= 15) return "good";
  if (value <= 35) return "moderate";
  if (value <= 55) return "unhealthy_for_sensitive_groups";
  return "unhealthy";
}

function comfortScore(row) {
  const pm25Penalty = Math.min(toNumber(row.pm25) * 0.8, 40);
  const tempPenalty = Math.min(Math.abs(toNumber(row.temp_c) - 24) * 4, 20);
  const humidityPenalty = Math.min(Math.abs(toNumber(row.humidity_perc) - 50) * 0.5, 15);
  const noisePenalty = Math.min(Math.max(0, toNumber(row.noise_level) - 2300) * 0.01, 15);
  return Number(Math.max(0, Math.min(100, 100 - pm25Penalty - tempPenalty - humidityPenalty - noisePenalty)).toFixed(2));
}

function trendDirection(rows, key) {
  if (rows.length < 2) return "stable";
  const first = toNumber(rows[0][key]);
  const last = toNumber(rows[rows.length - 1][key]);
  const delta = last - first;
  if (Math.abs(delta) < 0.5) return "stable";
  return delta > 0 ? "rising" : "falling";
}

module.exports = {
  summarizePrimary,
  summarizeSecondary,
  environmentStabilityIndex,
  ventilationNecessity,
  lightToTaskMatch,
  dailyTrendSummary,
  pm25RiskLevel,
  comfortScore,
  trendDirection
};
