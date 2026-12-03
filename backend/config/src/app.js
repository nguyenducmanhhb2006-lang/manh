
// Import thư viện Express để xây dựng ứng dụng Backend.
const express = require("express");

// Import CORS để cho phép Frontend gửi request đến Backend.
const cors = require("cors");

// Khởi tạo ứng dụng Express.
// app là đối tượng trung tâm quản lý các API của chúng ta.
const app = express();


// ==========================================
// 1. CẤU HÌNH MIDDLEWARE
// ==========================================

// Cho phép Backend nhận dữ liệu dạng JSON từ Frontend.
// Ví dụ: thông tin tên giày, giá bán, size, số lượng.
app.use(express.json());

// Cho phép Frontend ở địa chỉ khác giao tiếp với Backend.
// Khi triển khai thực tế, chúng ta sẽ giới hạn origin cụ thể.
app.use(cors());


// ==========================================
// 2. API KIỂM TRA SERVER
// ==========================================

// GET /api/health
// Mục đích: Kiểm tra Backend có đang hoạt động không.
app.get("/api/health", (req, res) => {

    // Trả về mã HTTP 200 nghĩa là request thành công.
    res.status(200).json({
        success: true,
        message: "SHOESTORE Backend is running!",
        data: {
            application: "SHOESTORE",
            status: "ONLINE"
        }
    });

});


// ==========================================
// 3. XỬ LÝ ĐƯỜNG DẪN KHÔNG TỒN TẠI
// ==========================================

// Nếu người dùng truy cập API không được khai báo,
// Backend sẽ trả về HTTP 404 thay vì không phản hồi.
app.use((req, res) => {

    res.status(404).json({
        success: false,
        message: "API không tồn tại!"
    });

});


// Xuất app để server.js có thể sử dụng.
module.exports = app;
