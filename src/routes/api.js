const express = require("express");
const { db } = require("../db");
const {
  summarizePrimary,
  summarizeSecondary,
  environmentStabilityIndex,
  ventilationNecessity,
  lightToTaskMatch,
  dailyTrendSummary,
  pm25RiskLevel,
  comfortScore,
  trendDirection
} = require("../services/analytics");

const router = express.Router();

const PRIMARY_TABLE = process.env.PRIMARY_TABLE || "primary_sensor_data";
const SECONDARY_TABLE = process.env.SECONDARY_TABLE || "secondary_weather_data";

function limitValue(raw) {
  const parsed = Number(raw || 100);
  if (!Number.isFinite(parsed)) return 100;
  return Math.min(Math.max(Math.floor(parsed), 1), 1000);
}

function hoursValue(raw) {
  const parsed = Number(raw || 24);
  if (!Number.isFinite(parsed)) return 24;
  return Math.min(Math.max(Math.floor(parsed), 1), 720);
}

function loadPrimaryRowsWithFallback(hours) {
  const rows = db.prepare(
    `SELECT timestamp, pm25, pm10, light_lux, noise_level, temp_c, humidity_perc
     FROM ${PRIMARY_TABLE}
     WHERE timestamp >= datetime((SELECT MAX(timestamp) FROM ${PRIMARY_TABLE}), '-' || ? || ' hours')
     ORDER BY timestamp ASC`
  ).all(hours);

  if (rows.length) {
    return { rows, usedFallback: false };
  }

  const fallbackRows = db.prepare(
    `SELECT timestamp, pm25, pm10, light_lux, noise_level, temp_c, humidity_perc
     FROM ${PRIMARY_TABLE}
     ORDER BY timestamp DESC
     LIMIT 500`
  ).all();

  return { rows: fallbackRows.reverse(), usedFallback: true };
}

router.get("/health", (req, res) => {
  try {
    const row = db.prepare("SELECT 1 AS ok").get();
    res.json({ status: "ok", db: row?.ok === 1 ? "connected" : "unknown" });
  } catch (error) {
    res.status(500).json({ status: "error", message: error.message });
  }
});

router.get("/primary/latest", (req, res) => {
  try {
    const limit = limitValue(req.query.limit);
    const rows = db.prepare(
      `SELECT id, timestamp, pm25, pm10, light_lux, noise_level, temp_c, humidity_perc
       FROM ${PRIMARY_TABLE}
       ORDER BY timestamp DESC
       LIMIT ?`
    ).all(limit);
    res.json(rows);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

router.get("/secondary/latest", (req, res) => {
  try {
    const limit = limitValue(req.query.limit);
    const rows = db.prepare(
      `SELECT id, timestamp, outdoor_temp_c, outdoor_humidity, sunrise_timestamp, sunset_timestamp
       FROM ${SECONDARY_TABLE}
       ORDER BY timestamp DESC
       LIMIT ?`
    ).all(limit);
    res.json(rows);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

router.get("/primary/summary", (req, res) => {
  try {
    const hours = hoursValue(req.query.hours);
    const rows = db.prepare(
      `SELECT timestamp, pm25, pm10, light_lux, noise_level, temp_c, humidity_perc
       FROM ${PRIMARY_TABLE}
       WHERE timestamp >= datetime((SELECT MAX(timestamp) FROM ${PRIMARY_TABLE}), '-' || ? || ' hours')
       ORDER BY timestamp ASC`
    ).all(hours);
    res.json({
      windowHours: hours,
      metrics: summarizePrimary(rows)
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

router.get("/secondary/summary", (req, res) => {
  try {
    const hours = hoursValue(req.query.hours);
    const rows = db.prepare(
      `SELECT timestamp, outdoor_temp_c, outdoor_humidity
       FROM ${SECONDARY_TABLE}
       WHERE timestamp >= datetime((SELECT MAX(timestamp) FROM ${SECONDARY_TABLE}), '-' || ? || ' hours')
       ORDER BY timestamp ASC`
    ).all(hours);
    res.json({
      windowHours: hours,
      metrics: summarizeSecondary(rows)
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

router.get("/combined/timeseries", (req, res) => {
  try {
    const hours = hoursValue(req.query.hours);

    const primaryRows = db.prepare(
      `SELECT timestamp, pm25, pm10, temp_c, humidity_perc
       FROM ${PRIMARY_TABLE}
       WHERE timestamp >= datetime((SELECT MAX(timestamp) FROM ${PRIMARY_TABLE}), '-' || ? || ' hours')
       ORDER BY timestamp ASC`
    ).all(hours);

    const secondaryRows = db.prepare(
      `SELECT timestamp, outdoor_temp_c, outdoor_humidity
       FROM ${SECONDARY_TABLE}
       WHERE timestamp >= datetime((SELECT MAX(timestamp) FROM ${SECONDARY_TABLE}), '-' || ? || ' hours')
       ORDER BY timestamp ASC`
    ).all(hours);

    res.json({
      windowHours: hours,
      primary: primaryRows,
      secondary: secondaryRows
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

router.get("/analytics/daily", (req, res) => {
  try {
    const hours = hoursValue(req.query.hours);
    const { rows, usedFallback } = loadPrimaryRowsWithFallback(hours);

    if (!rows.length) {
      return res.status(404).json({ message: "No primary sensor data found in selected window." });
    }

    const latest = rows[rows.length - 1];

    res.json({
      windowHours: hours,
      usedFallback,
      sampleSize: rows.length,
      environmentStabilityIndex: environmentStabilityIndex(rows),
      ventilationNecessity: ventilationNecessity(rows),
      lightToTaskMatch: lightToTaskMatch(latest.light_lux),
      dailyTrendSummary: dailyTrendSummary(rows),
      guidelineReference: {
        pm25Note: "WHO 24-hour guideline reference often uses 15 ug/m3 as a strict target.",
        luxReference: {
          rest: "below 100 lux",
          screenWork: "100-300 lux",
          readingWriting: "300-500 lux"
        }
      }
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

router.get("/analytics/insights", (req, res) => {
  try {
    const hours = hoursValue(req.query.hours);
    const { rows: primaryRows, usedFallback } = loadPrimaryRowsWithFallback(hours);
    const secondaryRows = db.prepare(
      `SELECT timestamp, outdoor_temp_c, outdoor_humidity
       FROM ${SECONDARY_TABLE}
       WHERE timestamp >= datetime((SELECT MAX(timestamp) FROM ${SECONDARY_TABLE}), '-' || ? || ' hours')
       ORDER BY timestamp ASC`
    ).all(hours);

    if (!primaryRows.length) {
      return res.status(404).json({ message: "No primary sensor data found in selected window." });
    }

    const latest = primaryRows[primaryRows.length - 1];
    const latestComfortScore = comfortScore(latest);
    const pm25ExceedCount = primaryRows.filter((row) => Number(row.pm25) > 35).length;
    const noiseSpikeCount = primaryRows.filter((row) => Number(row.noise_level) > 2600).length;
    const humidityRiskCount = primaryRows.filter((row) => Number(row.humidity_perc) > 70).length;
    const avgIndoorTemp = primaryRows.reduce((sum, row) => sum + Number(row.temp_c || 0), 0) / primaryRows.length;
    const avgIndoorHumidity = primaryRows.reduce((sum, row) => sum + Number(row.humidity_perc || 0), 0) / primaryRows.length;
    const avgOutdoorTemp = secondaryRows.length
      ? secondaryRows.reduce((sum, row) => sum + Number(row.outdoor_temp_c || 0), 0) / secondaryRows.length
      : null;
    const avgOutdoorHumidity = secondaryRows.length
      ? secondaryRows.reduce((sum, row) => sum + Number(row.outdoor_humidity || 0), 0) / secondaryRows.length
      : null;

    res.json({
      windowHours: hours,
      usedFallback,
      sampleSize: primaryRows.length,
      latestTimestamp: latest.timestamp,
      latestComfortScore,
      latestPm25Risk: pm25RiskLevel(latest.pm25),
      environmentStabilityIndex: environmentStabilityIndex(primaryRows),
      ventilationNecessity: ventilationNecessity(primaryRows),
      lightToTaskMatch: lightToTaskMatch(latest.light_lux),
      dailyTrendSummary: dailyTrendSummary(primaryRows),
      trends: {
        pm25: trendDirection(primaryRows, "pm25"),
        temp: trendDirection(primaryRows, "temp_c"),
        humidity: trendDirection(primaryRows, "humidity_perc")
      },
      alerts: {
        pm25Above35Count: pm25ExceedCount,
        humidityAbove70Count: humidityRiskCount,
        noiseSpikesAbove2600Count: noiseSpikeCount
      },
      comparison: {
        avgIndoorTempC: Number(avgIndoorTemp.toFixed(2)),
        avgIndoorHumidity: Number(avgIndoorHumidity.toFixed(2)),
        avgOutdoorTempC: avgOutdoorTemp === null ? null : Number(avgOutdoorTemp.toFixed(2)),
        avgOutdoorHumidity: avgOutdoorHumidity === null ? null : Number(avgOutdoorHumidity.toFixed(2)),
        avgTempGapC: avgOutdoorTemp === null ? null : Number((avgIndoorTemp - avgOutdoorTemp).toFixed(2)),
        avgHumidityGap: avgOutdoorHumidity === null ? null : Number((avgIndoorHumidity - avgOutdoorHumidity).toFixed(2))
      }
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

module.exports = router;
