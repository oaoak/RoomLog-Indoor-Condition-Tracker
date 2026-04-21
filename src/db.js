const Database = require("better-sqlite3");
const path = require("path");
const fs = require("fs");

const dataDir = path.join(__dirname, "..", "data");
if (!fs.existsSync(dataDir)) {
  fs.mkdirSync(dataDir, { recursive: true });
}

const dbPath = path.join(dataDir, "roomlog.db");
const db = Database(dbPath);

// Enable WAL mode for better concurrency
db.pragma("journal_mode = WAL");

// Create tables if they don't exist
db.exec(`
  CREATE TABLE IF NOT EXISTS primary_sensor_data (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    timestamp TEXT NOT NULL,
    pm25 REAL NOT NULL DEFAULT 0,
    pm10 REAL NOT NULL DEFAULT 0,
    light_lux REAL NOT NULL DEFAULT 0,
    noise_level REAL NOT NULL DEFAULT 0,
    temp_c REAL NOT NULL DEFAULT 0,
    humidity_perc REAL NOT NULL DEFAULT 0
  );

  CREATE INDEX IF NOT EXISTS idx_primary_timestamp ON primary_sensor_data(timestamp);

  CREATE TABLE IF NOT EXISTS secondary_weather_data (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    timestamp TEXT NOT NULL,
    outdoor_temp_c REAL NOT NULL DEFAULT 0,
    outdoor_humidity REAL NOT NULL DEFAULT 0,
    sunrise_timestamp INTEGER,
    sunset_timestamp INTEGER
  );

  CREATE INDEX IF NOT EXISTS idx_secondary_timestamp ON secondary_weather_data(timestamp);
`);

module.exports = { db };
