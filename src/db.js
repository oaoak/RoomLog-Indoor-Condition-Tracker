const mysql = require("mysql2/promise");

const poolConfig = {
  host: process.env.MYSQL_HOST || "iot.cpe.ku.ac.th",
  port: Number(process.env.MYSQL_PORT || 3306),
  user: process.env.MYSQL_USER || "root",
  password: process.env.MYSQL_PASSWORD || "",
  waitForConnections: true,
  connectionLimit: 3,
  queueLimit: 0
};

// Allow cross-database queries when tables live in different databases.z
if (process.env.MYSQL_DATABASE) {
  poolConfig.database = process.env.MYSQL_DATABASE;
}

const pool = mysql.createPool(poolConfig);

module.exports = { pool };
