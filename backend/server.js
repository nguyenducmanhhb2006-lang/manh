const express = require("express");
const cors = require("cors");
const path = require("path");
require("dotenv").config();

const { getPool } = require("./config/src/db");
const productRoutes = require("./config/src/productRoutes");
const voucherRoutes = require("./config/src/voucherRoutes");

const app = express();

// Middleware
app.use(cors());
app.use(express.json({ limit: "20mb" }));

// Phục vụ file tĩnh: ảnh sản phẩm và giao diện Frontend
app.use("/uploads", express.static(path.join(__dirname, "../uploads")));
app.use(express.static(path.join(__dirname, "../fronend")));

// API Kiểm tra trạng thái Server & CSDL
app.get("/api/health", async (req, res) => {
  const pool = await getPool();
  res.status(pool ? 200 : 503).json({
    success: Boolean(pool),
    message: pool ? "SHOESTORE Backend & SQL Server đang hoạt động!" : "Mất kết nối SQL Server",
  });
});

// Routes API
app.use("/api/products", productRoutes);
app.use("/api/vouchers", voucherRoutes);

// Xử lý route API không tồn tại
app.use("/api", (req, res) => {
  res.status(404).json({
    success: false,
    message: "API không tồn tại!",
  });
});

const PORT = process.env.PORT || 5000;

app.listen(PORT, () => {
  console.log(`🚀 Server đang chạy tại http://localhost:${PORT}`);
  console.log(`📦 Giao diện kho hàng: http://localhost:${PORT}/index.html`);
});