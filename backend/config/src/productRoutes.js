const express = require("express");
const router = express.Router();
const { sql, getPool } = require("./db");

// GET /api/products - Lấy danh sách sản phẩm trực tiếp từ SQL Server
router.get("/", async (req, res) => {
  try {
    const pool = await getPool();
    if (!pool) {
      return res.status(503).json({
        success: false,
        message: "Chưa thể kết nối tới SQL Server! Vui lòng kiểm tra dịch vụ SQL Server và cổng 1433.",
        data: [],
      });
    }

    const result = await pool.request().query(`
      SELECT id, name, sku, brand, size, color, price, quantity, category_id, image_url
      FROM products
      ORDER BY category_id ASC, size ASC
    `);

    const products = result.recordset.map((row) => ({
      id: row.id,
      name: row.name,
      sku: row.sku,
      code: row.sku,
      brand: row.brand || "Táo shoes",
      size: row.size,
      color: row.color,
      price: Number(row.price || 450000),
      quantity: Number(row.quantity || 0),
      stock: Number(row.quantity || 0),
      category_id: row.category_id,
      image: row.image_url || "",
      image_url: row.image_url || "",
    }));

    res.json(products);
  } catch (error) {
    console.error("Lỗi khi truy vấn bảng products:", error.message);
    res.status(500).json({
      success: false,
      message: "Lỗi truy vấn cơ sở dữ liệu: " + error.message,
      data: [],
    });
  }
});

// GET /api/products/:id - Lấy chi tiết 1 sản phẩm theo ID (số) hoặc SKU (chuỗi)
router.get("/:id", async (req, res) => {
  try {
    const pool = await getPool();
    if (!pool) {
      return res.status(503).json({ success: false, message: "Chưa kết nối SQL Server" });
    }

    const param = req.params.id.trim();
    const isNumericId = /^\d+$/.test(param);

    const request = pool.request();
    let queryStr = "";

    if (isNumericId) {
      request.input("id", sql.Int, parseInt(param, 10));
      queryStr = "SELECT * FROM products WHERE id = @id";
    } else {
      request.input("sku", sql.VarChar(100), param);
      queryStr = "SELECT * FROM products WHERE sku = @sku";
    }

    const result = await request.query(queryStr);

    if (result.recordset.length === 0) {
      return res.status(404).json({ success: false, message: "Không tìm thấy sản phẩm" });
    }

    res.json(result.recordset[0]);
  } catch (error) {
    console.error("Lỗi GET /api/products/:id:", error.message);
    res.status(500).json({ success: false, message: error.message });
  }
});

module.exports = router;