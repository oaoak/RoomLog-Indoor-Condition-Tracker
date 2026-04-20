# RoomLog Visualization Web App (Node/Express)

This project is a university-style IoT web application with:
- REST APIs for data sharing
- multi-page dashboards for data visualization
- direct MySQL integration for `primary_sensor_data` and `secondary_weather_data`
- habitability analytics for a single room:
  - Environment Stability Index
  - Ventilation Necessity
  - Light-to-Task Match
  - Daily Trend Summary

## 1) Setup

1. Install dependencies:
   - `npm install`
2. Create env file:
   - `cp .env.example .env`
3. Update `.env` with your real MySQL username and password.
4. (Optional) create tables using `sql/schema.sql` if not already present.

## 2) Run

```bash
npm run dev
```

or

```bash
npm start
```

Open website: `http://localhost:3000`

## 3) Website Pages

- `/` home page with project overview
- `/analytics.html` analytical insights dashboard (risk, trends, alerts, comfort score)
- `/primary.html` indoor primary sensor dashboard
- `/secondary.html` outdoor weather dashboard
- `/comparison.html` indoor vs outdoor comparison
- `/api-docs.html` REST endpoint quick guide

## 4) REST API Endpoints

- `GET /api/health`
- `GET /api/primary/latest?limit=100`
- `GET /api/secondary/latest?limit=100`
- `GET /api/primary/summary?hours=24`
- `GET /api/secondary/summary?hours=24`
- `GET /api/combined/timeseries?hours=24`
- `GET /api/analytics/daily?hours=24`
- `GET /api/analytics/insights?hours=24`

## 5) Notes

- App is configured to read only:
  - `b6410545428.primary_sensor_data`
  - `b6410545428.secondary_weather_data`
- If your table names differ inside those databases, set:
  - `PRIMARY_DB`, `PRIMARY_TABLE`
  - `SECONDARY_DB`, `SECONDARY_TABLE`
