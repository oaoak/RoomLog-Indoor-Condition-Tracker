CREATE TABLE IF NOT EXISTS primary_sensor_data (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    timestamp DATETIME NOT NULL,
    pm25 FLOAT NOT NULL DEFAULT 0,
    pm10 FLOAT NOT NULL DEFAULT 0,
    light_lux FLOAT NOT NULL DEFAULT 0,
    noise_level FLOAT NOT NULL DEFAULT 0,
    temp_c FLOAT NOT NULL DEFAULT 0,
    humidity_perc FLOAT NOT NULL DEFAULT 0,
    INDEX idx_primary_timestamp (timestamp)
);

CREATE TABLE IF NOT EXISTS secondary_weather_data (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    timestamp DATETIME NOT NULL,
    outdoor_temp_c FLOAT NOT NULL DEFAULT 0,
    outdoor_humidity FLOAT NOT NULL DEFAULT 0,
    sunrise_timestamp BIGINT NULL,
    sunset_timestamp BIGINT NULL,
    INDEX idx_secondary_timestamp (timestamp)
);
