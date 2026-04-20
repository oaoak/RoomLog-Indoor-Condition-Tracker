const express = require("express");
const { pool } = require("../db");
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

const DEFAULT_DB = process.env.MYSQL_DATABASE || "b6410545428";
const PRIMARY_DB = process.env.PRIMARY_DB || DEFAULT_DB;
const SECONDARY_DB = process.env.SECONDARY_DB || DEFAULT_DB;
const PRIMARY_TABLE = process.env.PRIMARY_TABLE || "primary_sensor_data";
const SECONDARY_TABLE = process.env.SECONDARY_TABLE || "secondary_weather_data";

function quoteIdentifier(value) {
  return `\`${String(value).replace(/`/g, "``")}\``;
}

function qualifiedTable(database, table) {
  return `${quoteIdentifier(database)}.${quoteIdentifier(table)}`;
}

const PRIMARY_SOURCE = qualifiedTable(PRIMARY_DB, PRIMARY_TABLE);
const SECONDARY_SOURCE = qualifiedTable(SECONDARY_DB, SECONDARY_TABLE);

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

async function loadPrimaryRowsWithFallback(hours) {
  const [rows] = await pool.query(
    `SELECT timestamp, pm25, pm10, light_lux, noise_level, temp_c, humidity_perc
     FROM ${PRIMARY_SOURCE}
     WHERE timestamp >= NOW() - INTERVAL ? HOUR
     ORDER BY timestamp ASC`,
    [hours]
  );
  if (rows.length) {
    return { rows, usedFallback: false };
  }

  const [fallbackRows] = await pool.query(
    `SELECT timestamp, pm25, pm10, light_lux, noise_level, temp_c, humidity_perc
     FROM ${PRIMARY_SOURCE}
     ORDER BY timestamp DESC
     LIMIT 500`
  );
  return { rows: fallbackRows.reverse(), usedFallback: true };
}

router.get("/health", async (req, res) => {
  try {
    const [rows] = await pool.query("SELECT 1 AS ok");
    res.json({ status: "ok", db: rows[0]?.ok === 1 ? "connected" : "unknown" });
  } catch (error) {
    res.status(500).json({ status: "error", message: error.message });
  }
});

router.get("/primary/latest", async (req, res) => {
  try {
    const limit = limitValue(req.query.limit);
    const [rows] = await pool.query(
      `SELECT id, timestamp, pm25, pm10, light_lux, noise_level, temp_c, humidity_perc
       FROM ${PRIMARY_SOURCE}
       ORDER BY timestamp DESC
       LIMIT ?`,
      [limit]
    );
    res.json(rows);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

router.get("/secondary/latest", async (req, res) => {
  try {
    const limit = limitValue(req.query.limit);
    const [rows] = await pool.query(
      `SELECT id, timestamp, outdoor_temp_c, outdoor_humidity, sunrise_timestamp, sunset_timestamp
       FROM ${SECONDARY_SOURCE}
       ORDER BY timestamp DESC
       LIMIT ?`,
      [limit]
    );
    res.json(rows);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

router.get("/primary/summary", async (req, res) => {
  try {
    const hours = hoursValue(req.query.hours);
    const [rows] = await pool.query(
      `SELECT timestamp, pm25, pm10, light_lux, noise_level, temp_c, humidity_perc
       FROM ${PRIMARY_SOURCE}
       WHERE timestamp >= NOW() - INTERVAL ? HOUR
       ORDER BY timestamp ASC`,
      [hours]
    );
    res.json({
      windowHours: hours,
      metrics: summarizePrimary(rows)
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

router.get("/secondary/summary", async (req, res) => {
  try {
    const hours = hoursValue(req.query.hours);
    const [rows] = await pool.query(
      `SELECT timestamp, outdoor_temp_c, outdoor_humidity
       FROM ${SECONDARY_SOURCE}
       WHERE timestamp >= NOW() - INTERVAL ? HOUR
       ORDER BY timestamp ASC`,
      [hours]
    );
    res.json({
      windowHours: hours,
      metrics: summarizeSecondary(rows)
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

router.get("/combined/timeseries", async (req, res) => {
  try {
    const hours = hoursValue(req.query.hours);

    const [primaryRows] = await pool.query(
      `SELECT timestamp, pm25, pm10, temp_c, humidity_perc
       FROM ${PRIMARY_SOURCE}
       WHERE timestamp >= NOW() - INTERVAL ? HOUR
       ORDER BY timestamp ASC`,
      [hours]
    );
    const [secondaryRows] = await pool.query(
      `SELECT timestamp, outdoor_temp_c, outdoor_humidity
       FROM ${SECONDARY_SOURCE}
       WHERE timestamp >= NOW() - INTERVAL ? HOUR
       ORDER BY timestamp ASC`,
      [hours]
    );

    res.json({
      windowHours: hours,
      primary: primaryRows,
      secondary: secondaryRows
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

router.get("/analytics/daily", async (req, res) => {
  try {
    const hours = hoursValue(req.query.hours);
    const { rows, usedFallback } = await loadPrimaryRowsWithFallback(hours);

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

router.get("/analytics/insights", async (req, res) => {
  try {
    const hours = hoursValue(req.query.hours);
    const { rows: primaryRows, usedFallback } = await loadPrimaryRowsWithFallback(hours);
    const [secondaryRows] = await pool.query(
      `SELECT timestamp, outdoor_temp_c, outdoor_humidity
       FROM ${SECONDARY_SOURCE}
       WHERE timestamp >= NOW() - INTERVAL ? HOUR
       ORDER BY timestamp ASC`,
      [hours]
    );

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
