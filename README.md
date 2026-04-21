# RoomLog Visualization Web App

A modern, self-contained IoT web application designed to monitor indoor environmental conditions, analyze habitability, and compare indoor metrics against outdoor weather data. 

## Key Features

1. **Self-Contained SQLite Database**
   - Transformed from a remote MySQL connection to a local `better-sqlite3` instance.
   - Built-in seed scripts parse raw sensor data dumps directly into the local environment (`data/roomlog.db`).
2. **Cognitive UX & UI Design**
   - **Monochrome & Orange Aesthetics**: High-contrast, sleek interface utilizing Black, White, and vibrant Orange accents.
   - **Fitts's Law**: Navigational elements and touch targets are padded for seamless interaction.
   - **Gestalt Principles**: Information is cleanly grouped via spacing, common regions, and distinct card layouts.
   - **Zeigarnik Effect**: Features a "System Sensor Health" dynamic progress ring on the main dashboard to incentivize maintaining optimal data quality.
   - **Iconography**: Driven by the crisp, minimalist **Lucide** SVG icon library instead of standard emojis.
3. **Habitability Analytics (REST API)**
   - Environment Stability Index
   - Ventilation Necessity
   - Light-to-Task Match
   - Daily Trend Summaries (Best & Worst Hours)

---

## 1) Setup & Installation

1. **Install dependencies:**
   ```bash
   npm install
   ```
2. **Configure Environment:**
   Copy the example environment file:
   ```bash
   cp .env.example .env
   ```
   *Note: Because this application uses local SQLite, there are no database credentials or hosts to configure.*

3. **Seed Database:**
   Import the raw text dump files (`data_txt/`) into the SQLite datastore:
   ```bash
   node src/seed.js
   ```

## 2) Running the Application

```bash
npm start
# or for development:
npm run dev
```

Open your browser and navigate to: `http://localhost:3000`

---

## 3) Dashboard Architecture

- **`/` (Dashboard)**: High-level overview, Comfort Score, System Health, and quick live stats.
- **`/analytics.html`**: Comprehensive insights dashboard (risk, trends, alerts).
- **`/primary.html`**: Indoor primary sensor dashboard (Temp, Humidity, PM2.5, PM10, Light, Noise).
- **`/secondary.html`**: Outdoor weather dashboard (Temp, Humidity).
- **`/comparison.html`**: Indoor vs. Outdoor differential analysis.
- **`/api-docs.html`**: REST endpoint quick guide and interactive response previews.

---

## 4) REST API Endpoints

All endpoints support an optional `?hours=X` or `?limit=Y` query parameter. Timestamp windows automatically align with the latest recorded historical data (`MAX(timestamp)`).

- `GET /api/health`
- `GET /api/primary/latest`
- `GET /api/secondary/latest`
- `GET /api/primary/summary`
- `GET /api/secondary/summary`
- `GET /api/combined/timeseries`
- `GET /api/analytics/daily`
- `GET /api/analytics/insights`
