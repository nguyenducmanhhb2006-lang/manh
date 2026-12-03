const express = require("express");
const router = express.Router();
const multer = require("multer");
const path = require("path");
const fs = require("fs");
const { sql, getPool } = require("./db");

// Thư mục lưu trữ ảnh/video đính kèm phiếu
const voucherUploadDir = path.join(__dirname, "../../../uploads/vouchers");
if (!fs.existsSync(voucherUploadDir)) {
  fs.mkdirSync(voucherUploadDir, { recursive: true });
}

// Cấu hình Multer lưu file
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, voucherUploadDir);
  },
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    const uniqueName = `${Date.now()}-${Math.round(Math.random() * 1e6)}${ext}`;
    cb(null, uniqueName);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 50 * 1024 * 1024 }, // Giới hạn tối đa 50MB/tệp
  fileFilter: (req, file, cb) => {
    if (file.mimetype.startsWith("image/") || file.mimetype.startsWith("video/")) {
      cb(null, true);
    } else {
      cb(new Error("Chỉ hỗ trợ định dạng hình ảnh hoặc video!"));
    }
  },
});

// Middleware bắt lỗi upload trả về JSON chuẩn
function handleMediaUpload(req, res, next) {
  upload.array("media", 10)(req, res, (err) => {
    if (err) {
      return res.status(400).json({
        success: false,
        message: err.message || "Lỗi khi tải tệp đính kèm lên server.",
      });
    }
    next();
  });
}

// Tự động tạo các bảng lưu phiếu và tệp đính kèm nếu CSDL chưa có
async function ensureVoucherTables(pool) {
  await pool.request().query(`
    IF OBJECT_ID('vouchers', 'U') IS NULL
    BEGIN
      CREATE TABLE vouchers (
        id INT IDENTITY(1,1) PRIMARY KEY,
        code VARCHAR(50) UNIQUE NOT NULL,
        type VARCHAR(10) NOT NULL CHECK (type IN ('IMPORT', 'EXPORT')),
        voucher_date VARCHAR(20) NOT NULL,
        partner NVARCHAR(255) NOT NULL,
        creator NVARCHAR(150) NOT NULL,
        notes NVARCHAR(500) NULL,
        total_qty INT NOT NULL,
        created_at DATETIME2 DEFAULT SYSDATETIME()
      );
    END

    IF OBJECT_ID('voucher_items', 'U') IS NULL
    BEGIN
      CREATE TABLE voucher_items (
        id INT IDENTITY(1,1) PRIMARY KEY,
        voucher_id INT NOT NULL,
        product_id INT NOT NULL,
        sku VARCHAR(100) NOT NULL,
        name NVARCHAR(255) NOT NULL,
        size INT NOT NULL,
        qty INT NOT NULL,
        image_url NVARCHAR(500) NULL,
        FOREIGN KEY (voucher_id) REFERENCES vouchers(id) ON DELETE CASCADE,
        FOREIGN KEY (product_id) REFERENCES products(id)
      );
    END

    IF OBJECT_ID('voucher_media', 'U') IS NULL
    BEGIN
      CREATE TABLE voucher_media (
        id INT IDENTITY(1,1) PRIMARY KEY,
        voucher_id INT NOT NULL,
        file_type VARCHAR(20) NOT NULL,
        file_url NVARCHAR(500) NOT NULL,
        file_name NVARCHAR(255) NOT NULL,
        FOREIGN KEY (voucher_id) REFERENCES vouchers(id) ON DELETE CASCADE
      );
    END
  `);
}

// GET /api/vouchers - Lấy danh sách lịch sử phiếu nhập & xuất kèm ảnh/video từ SQL Server
router.get("/", async (req, res) => {
  try {
    const pool = await getPool();
    if (!pool) {
      return res.status(503).json({ success: false, message: "Chưa kết nối SQL Server" });
    }

    await ensureVoucherTables(pool);

    const vouchersRes = await pool.request().query(`
      SELECT id, code, type, voucher_date AS date, partner, creator, notes, total_qty AS totalQty
      FROM vouchers
      ORDER BY id DESC
    `);

    const itemsRes = await pool.request().query(`
      SELECT voucher_id, product_id AS id, sku, name, size, qty, image_url AS image
      FROM voucher_items
    `);

    const mediaRes = await pool.request().query(`
      SELECT voucher_id, file_type AS type, file_url AS url, file_name AS name
      FROM voucher_media
    `);

    const itemsByVoucher = {};
    for (const item of itemsRes.recordset) {
      if (!itemsByVoucher[item.voucher_id]) itemsByVoucher[item.voucher_id] = [];
      itemsByVoucher[item.voucher_id].push(item);
    }

    const mediaByVoucher = {};
    for (const m of mediaRes.recordset) {
      if (!mediaByVoucher[m.voucher_id]) mediaByVoucher[m.voucher_id] = [];
      mediaByVoucher[m.voucher_id].push(m);
    }

    const allVouchers = vouchersRes.recordset.map((v) => ({
      ...v,
      items: itemsByVoucher[v.id] || [],
      media: mediaByVoucher[v.id] || [],
    }));

    res.json({
      success: true,
      imports: allVouchers.filter((v) => v.type === "IMPORT"),
      exports: allVouchers.filter((v) => v.type === "EXPORT"),
    });
  } catch (error) {
    console.error("Lỗi GET /api/vouchers:", error.message);
    res.status(500).json({ success: false, message: error.message });
  }
});

// POST /api/vouchers - Tạo phiếu Nhập/Xuất, lưu ảnh/video và cập nhật tồn kho trong Transaction
router.post("/", handleMediaUpload, async (req, res) => {
  const uploadedFiles = req.files || [];

  const cleanupUploadedFiles = () => {
    for (const f of uploadedFiles) {
      fs.unlink(f.path, () => {});
    }
  };

  try {
    const { code, type, date, partner, creator, notes } = req.body;
    let items = req.body.items;
    if (typeof items === "string") {
      items = JSON.parse(items);
    }

    const normalizedType = String(type || "").toUpperCase();

    if (!code || !["IMPORT", "EXPORT"].includes(normalizedType) || !date || !partner || !creator) {
      cleanupUploadedFiles();
      return res.status(400).json({
        success: false,
        message: "Thiếu thông tin bắt buộc của phiếu (mã phiếu, loại phiếu, ngày, đối tác, người lập).",
      });
    }

    if (!Array.isArray(items) || items.length === 0) {
      cleanupUploadedFiles();
      return res.status(400).json({
        success: false,
        message: "Phiếu phải có ít nhất 1 sản phẩm.",
      });
    }

    const pool = await getPool();
    if (!pool) {
      cleanupUploadedFiles();
      return res.status(503).json({ success: false, message: "Chưa kết nối SQL Server" });
    }

    await ensureVoucherTables(pool);

    const transaction = new sql.Transaction(pool);
    try {
      await transaction.begin();

      // 1. Kiểm tra sản phẩm và tồn kho từng dòng
      const validatedItems = [];
      let totalQty = 0;

      for (const item of items) {
        const qty = parseInt(item.qty, 10);
        if (isNaN(qty) || qty <= 0) {
          throw new Error(`Số lượng không hợp lệ cho sản phẩm ${item.sku || item.name}`);
        }

        const checkReq = new sql.Request(transaction);
        checkReq.input("sku", sql.VarChar(100), String(item.sku || ""));
        checkReq.input("id", sql.Int, parseInt(item.id, 10) || 0);

        const prodRes = await checkReq.query(`
          SELECT id, name, sku, size, quantity, image_url
          FROM products
          WHERE sku = @sku OR id = @id
        `);

        if (prodRes.recordset.length === 0) {
          throw new Error(`Không tìm thấy sản phẩm ${item.sku || item.name} trong CSDL.`);
        }

        const dbProd = prodRes.recordset[0];

        if (normalizedType === "EXPORT" && qty > dbProd.quantity) {
          throw new Error(
            `Không đủ tồn kho cho ${dbProd.name} (Size ${dbProd.size} - ${dbProd.sku}). Hiện còn ${dbProd.quantity} đôi, yêu cầu xuất ${qty} đôi.`
          );
        }

        validatedItems.push({ dbProd, qty });
        totalQty += qty;
      }

      // 2. Lưu thông tin phiếu vào bảng vouchers
      const voucherReq = new sql.Request(transaction);
      voucherReq.input("code", sql.VarChar(50), code);
      voucherReq.input("type", sql.VarChar(10), normalizedType);
      voucherReq.input("voucher_date", sql.VarChar(20), date);
      voucherReq.input("partner", sql.NVarChar(255), partner);
      voucherReq.input("creator", sql.NVarChar(150), creator);
      voucherReq.input("notes", sql.NVarChar(500), notes || "");
      voucherReq.input("total_qty", sql.Int, totalQty);

      const insertVoucherRes = await voucherReq.query(`
        INSERT INTO vouchers (code, type, voucher_date, partner, creator, notes, total_qty)
        OUTPUT INSERTED.id
        VALUES (@code, @type, @voucher_date, @partner, @creator, @notes, @total_qty)
      `);

      const voucherId = insertVoucherRes.recordset[0].id;

      // 3. Cập nhật tồn kho bảng products, ghi stock_transactions và voucher_items
      for (const { dbProd, qty } of validatedItems) {
        const updateStockReq = new sql.Request(transaction);
        updateStockReq.input("qty", sql.Int, qty);
        updateStockReq.input("product_id", sql.Int, dbProd.id);

        const updateQuery =
          normalizedType === "IMPORT"
            ? "UPDATE products SET quantity = quantity + @qty WHERE id = @product_id"
            : "UPDATE products SET quantity = quantity - @qty WHERE id = @product_id";
        await updateStockReq.query(updateQuery);

        const txReq = new sql.Request(transaction);
        txReq.input("product_id", sql.Int, dbProd.id);
        txReq.input("type", sql.VarChar(10), normalizedType);
        txReq.input("qty", sql.Int, qty);
        await txReq.query(`
          INSERT INTO stock_transactions (product_id, type, quantity)
          VALUES (@product_id, @type, @qty)
        `);

        const itemReq = new sql.Request(transaction);
        itemReq.input("voucher_id", sql.Int, voucherId);
        itemReq.input("product_id", sql.Int, dbProd.id);
        itemReq.input("sku", sql.VarChar(100), dbProd.sku);
        itemReq.input("name", sql.NVarChar(255), dbProd.name);
        itemReq.input("size", sql.Int, dbProd.size);
        itemReq.input("qty", sql.Int, qty);
        itemReq.input("image_url", sql.NVarChar(500), dbProd.image_url || "");
        await itemReq.query(`
          INSERT INTO voucher_items (voucher_id, product_id, sku, name, size, qty, image_url)
          VALUES (@voucher_id, @product_id, @sku, @name, @size, @qty, @image_url)
        `);
      }

      // 4. Lưu danh sách tệp ảnh/video vào bảng voucher_media
      const savedMedia = [];
      for (const f of uploadedFiles) {
        const fileType = f.mimetype.startsWith("video/") ? "video" : "image";
        const fileUrl = `uploads/vouchers/${f.filename}`;

        const mediaReq = new sql.Request(transaction);
        mediaReq.input("voucher_id", sql.Int, voucherId);
        mediaReq.input("file_type", sql.VarChar(20), fileType);
        mediaReq.input("file_url", sql.NVarChar(500), fileUrl);
        mediaReq.input("file_name", sql.NVarChar(255), f.originalname);

        await mediaReq.query(`
          INSERT INTO voucher_media (voucher_id, file_type, file_url, file_name)
          VALUES (@voucher_id, @file_type, @file_url, @file_name)
        `);

        savedMedia.push({
          type: fileType,
          url: fileUrl,
          name: f.originalname,
        });
      }

      await transaction.commit();

      res.status(201).json({
        success: true,
        message: `Đã lưu phiếu ${code} vào SQL Server thành công!`,
        voucher: {
          id: voucherId,
          code,
          type: normalizedType,
          date,
          partner,
          creator,
          notes: notes || "",
          totalQty,
          items: validatedItems.map(({ dbProd, qty }) => ({
            id: dbProd.id,
            sku: dbProd.sku,
            name: dbProd.name,
            size: dbProd.size,
            qty,
            image: dbProd.image_url || "",
          })),
          media: savedMedia,
        },
      });
    } catch (txError) {
      if (transaction._aborted !== true) {
        try {
          await transaction.rollback();
        } catch (_) {}
      }
      cleanupUploadedFiles();
      console.error("Lỗi Transaction POST /api/vouchers:", txError.message);
      res.status(400).json({
        success: false,
        message: txError.message,
      });
    }
  } catch (error) {
    cleanupUploadedFiles();
    console.error("Lỗi POST /api/vouchers:", error.message);
    res.status(400).json({
      success: false,
      message: error.message,
    });
  }
});

module.exports = router;