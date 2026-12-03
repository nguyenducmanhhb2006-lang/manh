const sql = require("mssql");

const config = {
  server: process.env.DB_SERVER || "localhost",
  user: process.env.DB_USER || "sa1",
  password: process.env.DB_PASSWORD || "1234",
  database: process.env.DB_NAME || "shoestore",
  port: parseInt(process.env.DB_PORT, 10) || 1433,
  options: {
    encrypt: false,
    trustServerCertificate: true,
    enableArithAbort: true,
  },
};

let pool = null;

// Hàm lấy kết nối (tự động kết nối lại nếu trước đó bị lỗi hoặc ngắt kết nối)
async function getPool() {
  try {
    if (pool && pool.connected) {
      return pool;
    }
    pool = await new sql.ConnectionPool(config).connect();
    console.log("✅ Kết nối SQL Server thành công vào CSDL:", config.database);
    return pool;
  } catch (err) {
    console.error("❌ Lỗi kết nối SQL Server:", err.message);
    pool = null;
    return null;
  }
}

// Khởi tạo kết nối ngay khi chạy server
getPool();

module.exports = {
  sql,
  getPool,
  config,
};
