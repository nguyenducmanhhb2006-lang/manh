-- 1. Tạo database (Nếu đã tồn tại thì xóa đi tạo lại cho sạch dữ liệu)
USE master;
GO

IF DB_ID('shoestore') IS NOT NULL
BEGIN
    ALTER DATABASE shoestore SET SINGLE_USER WITH ROLLBACK IMMEDIATE;
    DROP DATABASE shoestore;
END
GO

CREATE DATABASE shoestore;
GO

USE shoestore;
GO

-- 2. Tạo bảng categories
CREATE TABLE categories (
    id INT IDENTITY(1,1) PRIMARY KEY,
    name NVARCHAR(100) NOT NULL
);
GO

-- 3. Tạo bảng products (đã tích hợp sẵn cột image_url)
CREATE TABLE products (
    id INT IDENTITY(1,1) PRIMARY KEY,
    name NVARCHAR(255) NOT NULL,
    sku VARCHAR(100) UNIQUE NOT NULL,
    brand NVARCHAR(100),
    size INT NOT NULL,
    color NVARCHAR(50),
    price DECIMAL(12,2) NOT NULL,
    quantity INT DEFAULT 0,
    category_id INT,
    image_url NVARCHAR(500) NULL,
    FOREIGN KEY (category_id) REFERENCES categories(id)
);
GO

-- 4. Tạo bảng stock_transactions
CREATE TABLE stock_transactions (
    id INT IDENTITY(1,1) PRIMARY KEY,
    product_id INT NOT NULL,
    type VARCHAR(10) NOT NULL CHECK (type IN ('IMPORT', 'EXPORT')),
    quantity INT NOT NULL,
    created_at DATETIME2 DEFAULT SYSDATETIME(),
    FOREIGN KEY (product_id) REFERENCES products(id)
);
GO

-- 5. Thêm danh mục
INSERT INTO categories (name)
VALUES
(N'Gat Đen'),
(N'Gat Vàng'),
(N'Gat White'),
(N'Gat Begie'),
(N'Gat Retro');
GO

-- 6. Thêm sản phẩm (45 SKU từ size 36 đến 44)
INSERT INTO products
(name, sku, brand, size, color, price, quantity, category_id)
VALUES
(N'Gat Đen', 'GB-36', N'Táo shoes', 36, N'Đen', 450000, 50, 1),
(N'Gat Đen', 'GB-37', N'Táo shoes', 37, N'Đen', 450000, 50, 1),
(N'Gat Đen', 'GB-38', N'Táo shoes', 38, N'Đen', 450000, 50, 1),
(N'Gat Đen', 'GB-39', N'Táo shoes', 39, N'Đen', 450000, 50, 1),
(N'Gat Đen', 'GB-40', N'Táo shoes', 40, N'Đen', 450000, 50, 1),
(N'Gat Đen', 'GB-41', N'Táo shoes', 41, N'Đen', 450000, 50, 1),
(N'Gat Đen', 'GB-42', N'Táo shoes', 42, N'Đen', 450000, 50, 1),
(N'Gat Đen', 'GB-43', N'Táo shoes', 43, N'Đen', 450000, 50, 1),
(N'Gat Đen', 'GB-44', N'Táo shoes', 44, N'Đen', 450000, 50, 1),

(N'Gat Vàng', 'GV-36', N'Táo shoes', 36, N'Vàng', 450000, 50, 2),
(N'Gat Vàng', 'GV-37', N'Táo shoes', 37, N'Vàng', 450000, 50, 2),
(N'Gat Vàng', 'GV-38', N'Táo shoes', 38, N'Vàng', 450000, 50, 2),
(N'Gat Vàng', 'GV-39', N'Táo shoes', 39, N'Vàng', 450000, 50, 2),
(N'Gat Vàng', 'GV-40', N'Táo shoes', 40, N'Vàng', 450000, 50, 2),
(N'Gat Vàng', 'GV-41', N'Táo shoes', 41, N'Vàng', 450000, 50, 2),
(N'Gat Vàng', 'GV-42', N'Táo shoes', 42, N'Vàng', 450000, 50, 2),
(N'Gat Vàng', 'GV-43', N'Táo shoes', 43, N'Vàng', 450000, 50, 2),
(N'Gat Vàng', 'GV-44', N'Táo shoes', 44, N'Vàng', 450000, 50, 2),

(N'Gat White', 'GW-36', N'Táo shoes', 36, N'White', 450000, 50, 3),
(N'Gat White', 'GW-37', N'Táo shoes', 37, N'White', 450000, 50, 3),
(N'Gat White', 'GW-38', N'Táo shoes', 38, N'White', 450000, 50, 3),
(N'Gat White', 'GW-39', N'Táo shoes', 39, N'White', 450000, 50, 3),
(N'Gat White', 'GW-40', N'Táo shoes', 40, N'White', 450000, 50, 3),
(N'Gat White', 'GW-41', N'Táo shoes', 41, N'White', 450000, 50, 3),
(N'Gat White', 'GW-42', N'Táo shoes', 42, N'White', 450000, 50, 3),
(N'Gat White', 'GW-43', N'Táo shoes', 43, N'White', 450000, 50, 3),
(N'Gat White', 'GW-44', N'Táo shoes', 44, N'White', 450000, 50, 3),

(N'Gat Begie', 'GBG-36', N'Táo shoes', 36, N'Begie', 450000, 50, 4),
(N'Gat Begie', 'GBG-37', N'Táo shoes', 37, N'Begie', 450000, 50, 4),
(N'Gat Begie', 'GBG-38', N'Táo shoes', 38, N'Begie', 450000, 50, 4),
(N'Gat Begie', 'GBG-39', N'Táo shoes', 39, N'Begie', 450000, 50, 4),
(N'Gat Begie', 'GBG-40', N'Táo shoes', 40, N'Begie', 450000, 50, 4),
(N'Gat Begie', 'GBG-41', N'Táo shoes', 41, N'Begie', 450000, 50, 4),
(N'Gat Begie', 'GBG-42', N'Táo shoes', 42, N'Begie', 450000, 50, 4),
(N'Gat Begie', 'GBG-43', N'Táo shoes', 43, N'Begie', 450000, 50, 4),
(N'Gat Begie', 'GBG-44', N'Táo shoes', 44, N'Begie', 450000, 50, 4),

(N'Gat Retro', 'GRT-36', N'Táo shoes', 36, N'Retro', 450000, 50, 5),
(N'Gat Retro', 'GRT-37', N'Táo shoes', 37, N'Retro', 450000, 50, 5),
(N'Gat Retro', 'GRT-38', N'Táo shoes', 38, N'Retro', 450000, 50, 5),
(N'Gat Retro', 'GRT-39', N'Táo shoes', 39, N'Retro', 450000, 50, 5),
(N'Gat Retro', 'GRT-40', N'Táo shoes', 40, N'Retro', 450000, 50, 5),
(N'Gat Retro', 'GRT-41', N'Táo shoes', 41, N'Retro', 450000, 50, 5),
(N'Gat Retro', 'GRT-42', N'Táo shoes', 42, N'Retro', 450000, 50, 5),
(N'Gat Retro', 'GRT-43', N'Táo shoes', 43, N'Retro', 450000, 50, 5),
(N'Gat Retro', 'GRT-44', N'Táo shoes', 44, N'Retro', 450000, 50, 5);
GO

-- 7. Cập nhật đường dẫn hình ảnh theo từng danh mục
UPDATE products SET image_url = 'uploads/shoes/gat-den.png'   WHERE category_id = 1;
UPDATE products SET image_url = 'uploads/shoes/gat-vang.png'  WHERE category_id = 2;
UPDATE products SET image_url = 'uploads/shoes/gat-white.png' WHERE category_id = 3;
UPDATE products SET image_url = 'uploads/shoes/gat-begie.png' WHERE category_id = 4;
UPDATE products SET image_url = 'uploads/shoes/gat-retro.png' WHERE category_id = 5;
GO

-- Kiểm tra lại toàn bộ dữ liệu
SELECT id, name, sku, brand, size, color, price, quantity, category_id, image_url
FROM products;
GO


USE master;
GO

IF DB_ID('shoestore') IS NOT NULL
BEGIN
    ALTER DATABASE shoestore SET SINGLE_USER WITH ROLLBACK IMMEDIATE;
    DROP DATABASE shoestore;
END
GO