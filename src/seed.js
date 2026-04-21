/**
 * Seed script – reads SQL INSERT dump files from data_txt/ and imports
 * them into the local SQLite database.
 *
 * Usage:  node src/seed.js          (seed only if tables are empty)
 *         node src/seed.js --force  (drop existing data first)
 */
const fs = require("fs");
const path = require("path");
const { db } = require("./db");

const force = process.argv.includes("--force");

function parseTxtInserts(filePath) {
    const raw = fs.readFileSync(filePath, "utf-8");
    const rows = [];

    // Find where VALUES starts so we skip the column-name tuple
    const valuesIdx = raw.indexOf("VALUES");
    if (valuesIdx === -1) return rows;
    const valuesSection = raw.substring(valuesIdx + 6);

    // Match all value tuples: ('...',  1, 2, ...)
    const tupleRegex = /\(([^)]+)\)/g;
    let match;
    while ((match = tupleRegex.exec(valuesSection)) !== null) {
        const inner = match[1];
        // Split by comma, but respect quoted strings
        const values = [];
        let current = "";
        let inQuote = false;
        for (let i = 0; i < inner.length; i++) {
            const ch = inner[i];
            if (ch === "'" && !inQuote) {
                inQuote = true;
                continue;
            }
            if (ch === "'" && inQuote) {
                inQuote = false;
                continue;
            }
            if (ch === "," && !inQuote) {
                values.push(current.trim());
                current = "";
                continue;
            }
            current += ch;
        }
        values.push(current.trim());
        rows.push(values);
    }
    return rows;
}

function seedPrimary() {
    const existing = db.prepare("SELECT COUNT(*) AS c FROM primary_sensor_data").get();
    if (existing.c > 0 && !force) {
        console.log(`primary_sensor_data already has ${existing.c} rows – skipping (use --force to re-seed).`);
        return;
    }
    if (force) {
        db.exec("DELETE FROM primary_sensor_data");
    }

    const filePath = path.join(__dirname, "..", "data_txt", "message-2.txt");
    if (!fs.existsSync(filePath)) {
        console.log("data_txt/message-2.txt not found – skipping primary seed.");
        return;
    }

    const rows = parseTxtInserts(filePath);
    const insert = db.prepare(
        `INSERT INTO primary_sensor_data (timestamp, pm25, pm10, light_lux, noise_level, temp_c, humidity_perc)
     VALUES (?, ?, ?, ?, ?, ?, ?)`
    );

    const insertMany = db.transaction((data) => {
        for (const row of data) {
            insert.run(row[0], Number(row[1]), Number(row[2]), Number(row[3]), Number(row[4]), Number(row[5]), Number(row[6]));
        }
    });

    insertMany(rows);
    console.log(`Seeded primary_sensor_data with ${rows.length} rows.`);
}

function seedSecondary() {
    const existing = db.prepare("SELECT COUNT(*) AS c FROM secondary_weather_data").get();
    if (existing.c > 0 && !force) {
        console.log(`secondary_weather_data already has ${existing.c} rows – skipping (use --force to re-seed).`);
        return;
    }
    if (force) {
        db.exec("DELETE FROM secondary_weather_data");
    }

    const filePath = path.join(__dirname, "..", "data_txt", "message-3.txt");
    if (!fs.existsSync(filePath)) {
        console.log("data_txt/message-3.txt not found – skipping secondary seed.");
        return;
    }

    const rows = parseTxtInserts(filePath);
    const insert = db.prepare(
        `INSERT INTO secondary_weather_data (timestamp, outdoor_temp_c, outdoor_humidity, sunrise_timestamp, sunset_timestamp)
     VALUES (?, ?, ?, ?, ?)`
    );

    const insertMany = db.transaction((data) => {
        for (const row of data) {
            insert.run(row[0], Number(row[1]), Number(row[2]), Number(row[3]), Number(row[4]));
        }
    });

    insertMany(rows);
    console.log(`Seeded secondary_weather_data with ${rows.length} rows.`);
}

seedPrimary();
seedSecondary();
console.log("Seeding complete.");
