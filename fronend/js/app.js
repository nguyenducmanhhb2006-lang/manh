/**
 * K-WAREHOUSE - HỆ THỐNG QUẢN LÝ KHO HÀNG GIÀY
 * Đồng bộ trực tiếp với Backend Node.js & SQL Server (shoestore)
 */

const API_BASE_URL = window.location.origin.startsWith("http")
  ? window.location.origin
  : "http://localhost:5000";

// Xử lý đường dẫn ảnh/video tương thích cả khi chạy qua Server (http://localhost:5000) và mở file trực tiếp
function resolveImageUrl(img) {
  const isHttp = window.location.protocol.startsWith("http");
  const prefix = isHttp ? "" : "..";

  if (!img) return `${prefix}/uploads/shoes/gat-den.png`;
  img = String(img).trim();

  if (img.startsWith("http://") || img.startsWith("https://") || img.startsWith("blob:") || img.startsWith("data:")) {
    return img;
  }
  if (img.startsWith("../uploads/")) {
    return isHttp ? img.replace(/^\.\./, "") : img;
  }
  if (img.startsWith("/uploads/")) {
    return `${prefix}${img}`;
  }
  if (img.startsWith("uploads/")) {
    return `${prefix}/${img}`;
  }
  return `${prefix}/uploads/shoes/${img}`;
}

// Lấy ngày hiện tại theo giờ địa phương (tránh lệch ngày khi lập phiếu từ 0h - 7h sáng)
function getLocalDateString() {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

// Danh sách 5 mẫu sản phẩm chính (khớp bảng categories trong SQL Server)
const MODEL_CATEGORIES = [
  {
    id: 1,
    name: "Gat Đen",
    modelCode: "GB",
    brand: "Táo shoes",
    color: "Đen",
    price: 450000,
    image: "uploads/shoes/gat-den.png",
    description: "Mẫu giày Sneaker Gat Đen mũi da lộn, đế cao su chống trượt."
  },
  {
    id: 2,
    name: "Gat Vàng",
    modelCode: "GV",
    brand: "Táo shoes",
    color: "Vàng",
    price: 450000,
    image: "uploads/shoes/gat-vang.png",
    description: "Mẫu giày Sneaker Gat Vàng phong cách retro vintage thời trang."
  },
  {
    id: 3,
    name: "Gat White",
    modelCode: "GW",
    brand: "Táo shoes",
    color: "White",
    price: 450000,
    image: "uploads/shoes/gat-white.png",
    description: "Mẫu giày Sneaker Gat White phong cách thanh lịch, dễ phối đồ."
  },
  {
    id: 4,
    name: "Gat Begie",
    modelCode: "GBG",
    brand: "Táo shoes",
    color: "Begie",
    price: 450000,
    image: "uploads/shoes/gat-begie.png",
    description: "Mẫu giày Sneaker Gat Begie da phối sọc be thời thượng cao cấp."
  },
  {
    id: 5,
    name: "Gat Retro",
    modelCode: "GRT",
    brand: "Táo shoes",
    color: "Retro",
    price: 450000,
    image: "uploads/shoes/gat-retro.png",
    description: "Mẫu giày Sneaker Gat Retro cá tính, đường nét cổ điển."
  }
];

function generateDefaultProductsFromSQL() {
  const products = [];
  let currentId = 1;
  MODEL_CATEGORIES.forEach((cat) => {
    for (let size = 36; size <= 44; size++) {
      products.push({
        id: currentId++,
        name: cat.name,
        sku: `${cat.modelCode}-${size}`,
        brand: cat.brand,
        size: size,
        color: cat.color,
        price: cat.price,
        quantity: 50,
        stock: 50,
        category_id: cat.id,
        image_url: cat.image,
        image: cat.image
      });
    }
  });
  return products;
}

// App State
const state = {
  items: [],
  imports: [],
  exports: [],
  isDbConnected: false,
  currentTab: "tab-inventory",
  voucherModal: {
    type: "import",
    selectedItems: [],
    uploadedMedia: []
  }
};

// ==========================================
// 1. KHỞI TẠO ỨNG DỤNG
// ==========================================
document.addEventListener("DOMContentLoaded", () => {
  setupNavigation();
  setupEventListeners();
  loadAllDataFromDB();
});

// ==========================================
// 2. TẢI DỮ LIỆU TỪ SQL SERVER QUA BACKEND
// ==========================================
async function loadAllDataFromDB() {
  const sidebarStatus = document.getElementById("sidebar-db-status");
  const topbarChip = document.getElementById("topbar-status-chip");
  const topbarText = document.getElementById("topbar-status-text");

  try {
    const [prodRes, voucherRes] = await Promise.all([
      fetch(`${API_BASE_URL}/api/products`, { signal: AbortSignal.timeout(3000) }),
      fetch(`${API_BASE_URL}/api/vouchers`, { signal: AbortSignal.timeout(3000) })
    ]);

    if (!prodRes.ok) {
      throw new Error("Không thể tải danh sách sản phẩm từ SQL Server.");
    }

    const prodData = await prodRes.json();
    state.items = prodData.map((item, index) => {
      const qty = Number(item.quantity !== undefined ? item.quantity : (item.stock ?? 0));
      return {
        id: item.id || index + 1,
        name: item.name,
        sku: item.sku || item.code,
        brand: item.brand || "Táo shoes",
        size: item.size,
        color: item.color,
        price: Number(item.price || 450000),
        quantity: qty,
        stock: qty,
        category_id: item.category_id,
        image_url: item.image_url || item.image || "",
        image: item.image_url || item.image || ""
      };
    });

    if (voucherRes.ok) {
      const voucherData = await voucherRes.json();
      state.imports = voucherData.imports || [];
      state.exports = voucherData.exports || [];
    }

    state.isDbConnected = true;
    sidebarStatus.textContent = "SQL Server: Đã kết nối";
    topbarChip.className = "badge-status-chip success";
    topbarText.innerHTML = `<i class="fa-solid fa-circle-check"></i> SQL Server: Đã kết nối (${state.items.length} SKU)`;
  } catch (err) {
    console.warn("Lỗi kết nối Backend/SQL Server:", err.message);
    state.isDbConnected = false;
    if (state.items.length === 0) {
      state.items = generateDefaultProductsFromSQL();
    }
    sidebarStatus.textContent = "Mất kết nối Backend";
    topbarChip.className = "badge-status-chip";
    topbarText.innerHTML = `<i class="fa-solid fa-triangle-exclamation"></i> Offline (Chưa kết nối Server)`;
  }

  updateUI();
}

function updateUI() {
  renderBrandFilter();
  renderInventoryModelsTable();
  renderImportTable();
  renderExportTable();
  updateStats();
}

// ==========================================
// 3. TAB HÀNG HÓA TRONG KHO
// ==========================================
function getModelSummaries() {
  return MODEL_CATEGORIES.map((cat) => {
    const sizeItems = state.items.filter(
      (it) =>
        it.category_id === cat.id ||
        it.name.toLowerCase().trim() === cat.name.toLowerCase().trim()
    );
    const totalStock = sizeItems.reduce((sum, it) => sum + (it.stock || 0), 0);
    const brandName = sizeItems[0]?.brand || cat.brand;
    const priceVal = sizeItems[0]?.price || cat.price;
    const imgPath = sizeItems[0]?.image_url || cat.image;

    return {
      id: cat.id,
      name: cat.name,
      modelCode: cat.modelCode,
      brand: brandName,
      color: cat.color,
      price: priceVal,
      image: resolveImageUrl(imgPath),
      description: cat.description,
      totalStock: totalStock,
      sizeItems: sizeItems
    };
  });
}

function renderBrandFilter() {
  const brandSelect = document.getElementById("inventory-brand-select");
  const currentVal = brandSelect.value;
  const brands = [...new Set(state.items.map((it) => it.brand).filter(Boolean))];

  brandSelect.innerHTML =
    `<option value="all">Tất cả thương hiệu</option>` +
    brands.map((b) => `<option value="${b}">${b}</option>`).join("");

  if (brands.includes(currentVal)) {
    brandSelect.value = currentVal;
  } else {
    brandSelect.value = "all";
  }
}

function renderInventoryModelsTable() {
  const tbody = document.getElementById("inventory-table-body");
  const grid = document.getElementById("inventory-grid-container");
  const search = (document.getElementById("inventory-search-input").value || "").toLowerCase().trim();
  const brandFilter = document.getElementById("inventory-brand-select").value;
  const stockFilter = document.getElementById("inventory-stock-filter").value;

  const models = getModelSummaries();

  const list = models.filter((m) => {
    const matchSearch =
      m.name.toLowerCase().includes(search) ||
      m.modelCode.toLowerCase().includes(search) ||
      m.brand.toLowerCase().includes(search);

    const matchBrand = brandFilter === "all" || m.brand === brandFilter;

    let matchStock = true;
    if (stockFilter === "in_stock") matchStock = m.totalStock > 10;
    if (stockFilter === "low_stock") matchStock = m.totalStock > 0 && m.totalStock <= 10;
    if (stockFilter === "out_stock") matchStock = m.totalStock === 0;

    return matchSearch && matchBrand && matchStock;
  });

  if (list.length === 0) {
    tbody.innerHTML = `<tr><td colspan="8" style="text-align:center; padding:30px; color:#9ca3af;">Không tìm thấy mẫu sản phẩm nào phù hợp.</td></tr>`;
    grid.innerHTML = `<p style="text-align:center; grid-column:1/-1; padding:30px; color:#9ca3af;">Không có dữ liệu hiển thị.</p>`;
    return;
  }

  tbody.innerHTML = list
    .map((m) => {
      let stockBadge = `<span class="badge badge-in-stock"><i class="fa-solid fa-circle-check"></i> Đang bán</span>`;
      if (m.totalStock === 0) {
        stockBadge = `<span class="badge badge-out-stock"><i class="fa-solid fa-circle-xmark"></i> Hết hàng</span>`;
      } else if (m.totalStock <= 10) {
        stockBadge = `<span class="badge badge-low-stock"><i class="fa-solid fa-triangle-exclamation"></i> Sắp hết</span>`;
      }

      return `
        <tr>
          <td><strong style="color:#2563eb; font-size:1rem;">${m.modelCode}</strong></td>
          <td>
            <img src="${m.image}" class="table-thumb" alt="${m.name}" onclick="openProductDetailModal(${m.id})" style="cursor:pointer;">
          </td>
          <td>
            <div class="product-cell-name" onclick="openProductDetailModal(${m.id})" style="cursor:pointer; font-size:1.05rem;">
              ${m.name}
            </div>
            <div class="product-cell-desc">Có sẵn ${m.sizeItems.length} kích cỡ: Size 36 - 44</div>
          </td>
          <td><span class="badge badge-brand">${m.brand}</span></td>
          <td class="price-text">${formatVND(m.price)}</td>
          <td><span class="stock-qty" style="color:#16a34a;">${m.totalStock}</span> đôi</td>
          <td>${stockBadge}</td>
          <td>
            <div style="display:flex; gap:6px;">
              <button class="btn btn-outline btn-sm" onclick="openProductDetailModal(${m.id})" title="Xem chi tiết size và số lượng">
                <i class="fa-regular fa-eye"></i> Xem Chi Tiết
              </button>
              <button class="btn btn-primary btn-sm" onclick="quickOpenImportModalForModel(${m.id})" title="Nhập hàng">
                <i class="fa-solid fa-dolly"></i> Nhập Hàng
              </button>
            </div>
          </td>
        </tr>
      `;
    })
    .join("");

  grid.innerHTML = list
    .map(
      (m) => `
      <div class="card" style="padding:16px; border-radius:12px; display:flex; flex-direction:column; gap:10px; margin-bottom:0;">
        <img src="${m.image}" style="width:100%; height:180px; object-fit:cover; border-radius:8px; cursor:pointer;" alt="${m.name}" onclick="openProductDetailModal(${m.id})">
        <div>
          <span class="badge badge-brand">${m.brand}</span>
          <h4 style="font-size:1.1rem; margin:6px 0; cursor:pointer;" onclick="openProductDetailModal(${m.id})">${m.name} (Mã: ${m.modelCode})</h4>
          <p style="font-size:0.85rem; color:#6b7280;">Tổng tồn kho: <strong style="color:#16a34a;">${m.totalStock} đôi</strong> (Size 36 - 44)</p>
        </div>
        <div style="margin-top:auto; display:flex; justify-content:space-between; align-items:center;">
          <strong class="price-text">${formatVND(m.price)}</strong>
          <button class="btn btn-outline btn-sm" onclick="openProductDetailModal(${m.id})">
            <i class="fa-regular fa-eye"></i> Xem Chi Tiết
          </button>
        </div>
      </div>
    `
    )
    .join("");
}

// ==========================================
// MODAL XEM CHI TIẾT SẢN PHẨM THEO SIZE
// ==========================================
function openProductDetailModal(categoryId) {
  const models = getModelSummaries();
  const m = models.find((item) => item.id == categoryId);
  if (!m) return;

  const content = document.getElementById("product-detail-content");

  const sizeRows = m.sizeItems
    .map((item) => {
      const statusText =
        item.stock > 0
          ? `<span class="badge badge-in-stock">Còn hàng</span>`
          : `<span class="badge badge-out-stock">Hết hàng</span>`;

      return `
        <tr>
          <td><strong style="color:#2563eb;">${item.sku}</strong></td>
          <td><span class="size-tag">Size ${item.size}</span></td>
          <td>${item.color || m.color}</td>
          <td><strong style="font-size:0.95rem; color:${item.stock > 0 ? "#16a34a" : "#dc2626"}">${item.stock}</strong> đôi</td>
          <td>${statusText}</td>
          <td>
            <button class="btn btn-outline btn-sm" onclick="closeProductDetailModal(); quickOpenImportModalForItem('${item.sku}');" title="Tạo phiếu nhập size này">
              <i class="fa-solid fa-plus"></i> Nhập size này
            </button>
          </td>
        </tr>
      `;
    })
    .join("");

  content.innerHTML = `
    <div>
      <img src="${m.image}" class="detail-img" alt="${m.name}">
      <div style="margin-top:14px; text-align:center;">
        <span class="badge badge-brand">${m.brand}</span>
        <h4 style="margin:8px 0 4px; font-size:1.15rem;">${m.name}</h4>
        <div class="price-text" style="font-size:1.1rem; margin-bottom:6px;">${formatVND(m.price)}</div>
        <div style="font-size:0.9rem; color:#475569;">Tổng tồn kho: <strong style="color:#16a34a; font-size:1.1rem;">${m.totalStock}</strong> đôi</div>
      </div>
    </div>
    <div class="detail-info">
      <h3>Thông Tin Chi Tiết Từng Size & Tồn Kho</h3>
      <p style="color:#64748b; font-size:0.88rem;">${m.description}</p>
      
      <div class="size-stock-table-wrap">
        <table class="size-stock-table">
          <thead>
            <tr>
              <th>Mã SKU</th>
              <th>Kích Cỡ</th>
              <th>Màu Sắc</th>
              <th>Số Lượng Còn Ở Kho</th>
              <th>Trạng Thái</th>
              <th>Thao Tác</th>
            </tr>
          </thead>
          <tbody>
            ${sizeRows}
          </tbody>
        </table>
      </div>

      <div style="margin-top:20px; display:flex; justify-content:flex-end; gap:10px;">
        <button class="btn btn-primary" onclick="closeProductDetailModal(); quickOpenImportModalForModel(${m.id});">
          <i class="fa-solid fa-dolly"></i> Nhập Mẫu Giày Này
        </button>
        <button class="btn btn-outline" onclick="closeProductDetailModal();">Đóng</button>
      </div>
    </div>
  `;

  document.getElementById("product-detail-modal").classList.add("active");
}

function closeProductDetailModal() {
  document.getElementById("product-detail-modal").classList.remove("active");
}

// ==========================================
// 4. MODAL NHẬP KHO / XUẤT KHO 2 BÊN
// ==========================================
function openVoucherModal(type = "import", preselectedItem = null) {
  state.voucherModal.type = type;
  state.voucherModal.selectedItems = [];
  state.voucherModal.uploadedMedia = [];

  const isImport = type === "import";
  const modal = document.getElementById("voucher-modal");

  document.getElementById("voucher-modal-type-tag").textContent = isImport ? "NHẬP KHO" : "XUẤT KHO";
  document.getElementById("voucher-modal-type-tag").style.backgroundColor = isImport ? "var(--primary)" : "var(--danger)";
  document.getElementById("voucher-modal-title").textContent = isImport
    ? "Tạo Phiếu Nhập Kho Hàng Giày"
    : "Tạo Phiếu Xuất Kho Hàng Giày";

  document.getElementById("lbl-voucher-date").innerHTML = isImport
    ? `Ngày Nhập <span class="required">*</span>:`
    : `Ngày Xuất <span class="required">*</span>:`;

  document.getElementById("lbl-voucher-partner").innerHTML = isImport
    ? `Xưởng Sản Xuất / Nhà Cung Cấp <span class="required">*</span>:`
    : `Nhà Cung Cấp / Nơi Nhận / Khách Hàng <span class="required">*</span>:`;

  document.getElementById("voucher-partner").placeholder = isImport
    ? "Ví dụ: Xưởng Giày Táo Shoes, Xưởng Thượng Đình, Xưởng Phúc Yên..."
    : "Ví dụ: Đại lý Sneaker Cầu Giấy, Chi nhánh Đống Đa, Khách sỉ...";

  const localDate = getLocalDateString();
  const dateStr = localDate.replace(/-/g, "");
  const randomSuffix = Math.floor(100 + Math.random() * 900);
  document.getElementById("voucher-code").value = isImport
    ? `PNK-${dateStr}-${randomSuffix}`
    : `PXK-${dateStr}-${randomSuffix}`;

  document.getElementById("voucher-date").value = localDate;
  document.getElementById("voucher-partner").value = "";
  document.getElementById("voucher-notes").value = "";
  document.getElementById("media-preview-list").innerHTML = "";
  document.getElementById("voucher-file-input").value = "";

  document.getElementById("voucher-search-product").value = "";
  document.getElementById("product-search-dropdown").classList.remove("active");

  if (preselectedItem) {
    addItemToVoucher(preselectedItem);
  } else {
    renderSelectedVoucherItems();
  }

  modal.classList.add("active");
}

function quickOpenImportModalForModel(modelId) {
  const models = getModelSummaries();
  const m = models.find((item) => item.id == modelId);
  if (m && m.sizeItems.length > 0) {
    const item = m.sizeItems.find((s) => s.size === 38) || m.sizeItems[0];
    openVoucherModal("import", item);
  }
}

function quickOpenImportModalForItem(sku) {
  const item = state.items.find((s) => s.sku === sku);
  if (item) {
    openVoucherModal("import", item);
  }
}

function closeVoucherModal() {
  document.getElementById("voucher-modal").classList.remove("active");
}

function handleVoucherProductSearch(query) {
  const dropdown = document.getElementById("product-search-dropdown");
  query = (query || "").trim().toLowerCase();

  if (!query) {
    dropdown.classList.remove("active");
    dropdown.innerHTML = "";
    return;
  }

  const matches = state.items.filter(
    (it) =>
      it.name.toLowerCase().includes(query) ||
      it.sku.toLowerCase().includes(query) ||
      String(it.size).includes(query)
  );

  if (matches.length === 0) {
    dropdown.innerHTML = `<div style="padding:10px 14px; font-size:0.85rem; color:#94a3b8;">Không tìm thấy sản phẩm trong CSDL SQL Server.</div>`;
    dropdown.classList.add("active");
    return;
  }

  dropdown.innerHTML = matches
    .map(
      (it) => `
      <div class="search-item-row" onclick="selectProductFromSearch(${it.id})">
        <div class="search-item-left">
          <img src="${resolveImageUrl(it.image_url || it.image)}" class="search-item-thumb" alt="${it.name}">
          <div>
            <div class="search-item-name">${it.name} - <strong>Size ${it.size}</strong></div>
            <div class="search-item-sub">Mã SKU: <strong style="color:#2563eb;">${it.sku}</strong> | Tồn kho: ${it.stock} đôi</div>
          </div>
        </div>
        <button type="button" class="btn btn-primary btn-sm"><i class="fa-solid fa-plus"></i> Thêm</button>
      </div>
    `
    )
    .join("");

  dropdown.classList.add("active");
}

function selectProductFromSearch(itemId) {
  const item = state.items.find((it) => it.id == itemId);
  if (item) {
    addItemToVoucher(item);
  }
  document.getElementById("voucher-search-product").value = "";
  document.getElementById("product-search-dropdown").classList.remove("active");
}

function addItemToVoucher(item) {
  if (state.voucherModal.type === "export" && item.stock <= 0) {
    showToast(`Sản phẩm ${item.name} (Size ${item.size}) đã hết hàng trong kho!`, "error");
    return;
  }

  const existing = state.voucherModal.selectedItems.find((i) => i.id == item.id);
  if (existing) {
    if (state.voucherModal.type === "export" && existing.qty + 1 > item.stock) {
      showToast(`Kho chỉ còn tối đa ${item.stock} đôi ${item.name} (Size ${item.size})!`, "error");
      return;
    }
    existing.qty += 1;
  } else {
    state.voucherModal.selectedItems.push({
      id: item.id,
      sku: item.sku,
      name: item.name,
      size: item.size,
      brand: item.brand,
      stock: item.stock,
      image: resolveImageUrl(item.image_url || item.image),
      qty: 1
    });
  }
  renderSelectedVoucherItems();
}

function updateVoucherItemQty(itemId, newQty) {
  const item = state.voucherModal.selectedItems.find((i) => i.id == itemId);
  if (!item) return;

  newQty = parseInt(newQty, 10);
  if (isNaN(newQty) || newQty <= 0) {
    removeVoucherItem(itemId);
    return;
  }

  if (state.voucherModal.type === "export" && newQty > item.stock) {
    showToast(`Kho chỉ còn ${item.stock} đôi ${item.name} (Size ${item.size})! Không thể xuất vượt tồn kho.`, "error");
    newQty = item.stock;
  }

  item.qty = newQty;
  renderSelectedVoucherItems();
}

function removeVoucherItem(itemId) {
  state.voucherModal.selectedItems = state.voucherModal.selectedItems.filter((i) => i.id != itemId);
  renderSelectedVoucherItems();
}

function renderSelectedVoucherItems() {
  const container = document.getElementById("selected-items-list");
  const countEl = document.getElementById("selected-items-count");
  const totalQtyEl = document.getElementById("selected-items-total-qty");

  const items = state.voucherModal.selectedItems;
  const totalQty = items.reduce((sum, i) => sum + i.qty, 0);

  countEl.textContent = items.length;
  totalQtyEl.textContent = totalQty;

  if (items.length === 0) {
    container.innerHTML = `
      <div class="empty-items-notice">
        <i class="fa-solid fa-cart-flatbed-suitcase"></i>
        <p>Chưa có sản phẩm nào được chọn.</p>
        <small>Hãy tìm kiếm sản phẩm ở thanh trên và chọn để thêm số lượng.</small>
      </div>
    `;
    return;
  }

  container.innerHTML = items
    .map(
      (item) => `
      <div class="selected-item-card">
        <div class="selected-item-left">
          <img src="${item.image}" class="selected-item-img" alt="${item.name}">
          <div class="selected-item-info">
            <h4>${item.name} - <span class="size-tag">Size ${item.size}</span></h4>
            <p>Mã SKU: <strong style="color:#2563eb;">${item.sku}</strong> | Tồn kho hiện tại: <strong>${item.stock} đôi</strong></p>
          </div>
        </div>
        <div class="selected-item-qty-wrap">
          <div class="qty-pill">
            <button type="button" class="qty-step-btn" onclick="updateVoucherItemQty(${item.id}, ${item.qty - 1})">-</button>
            <input type="number" class="qty-input-field" value="${item.qty}" min="1" onchange="updateVoucherItemQty(${item.id}, this.value)">
            <button type="button" class="qty-step-btn" onclick="updateVoucherItemQty(${item.id}, ${item.qty + 1})">+</button>
          </div>
          <button type="button" class="btn-remove-selected-item" onclick="removeVoucherItem(${item.id})" title="Xóa">
            <i class="fa-solid fa-trash-can"></i>
          </button>
        </div>
      </div>
    `
    )
    .join("");
}

// Xử lý đính kèm ảnh / video (lưu cả File gốc để upload lên server)
function handleFileUpload(files) {
  if (!files || files.length === 0) return;

  Array.from(files).forEach((file) => {
    const isVideo = file.type.startsWith("video/");
    const objectUrl = URL.createObjectURL(file);
    state.voucherModal.uploadedMedia.push({
      type: isVideo ? "video" : "image",
      url: objectUrl,
      name: file.name,
      file: file
    });
  });

  renderUploadedMedia();
}

function renderUploadedMedia() {
  const container = document.getElementById("media-preview-list");
  container.innerHTML = state.voucherModal.uploadedMedia
    .map((m, index) => {
      const mediaEl =
        m.type === "video"
          ? `<video src="${m.url}" muted></video>`
          : `<img src="${m.url}" alt="${m.name}">`;

      return `
        <div class="media-preview-item" title="${m.name}">
          ${mediaEl}
          <button type="button" class="media-remove-btn" onclick="removeUploadedMedia(${index})">
            <i class="fa-solid fa-xmark"></i>
          </button>
        </div>
      `;
    })
    .join("");
}

function removeUploadedMedia(index) {
  state.voucherModal.uploadedMedia.splice(index, 1);
  renderUploadedMedia();
}

// ==========================================
// 5. HOÀN THÀNH PHIẾU & UPLOAD LÊN SQL SERVER
// ==========================================
async function saveVoucher() {
  const isImport = state.voucherModal.type === "import";
  const code = document.getElementById("voucher-code").value.trim();
  const date = document.getElementById("voucher-date").value;
  const creator = document.getElementById("voucher-creator").value.trim();
  const partner = document.getElementById("voucher-partner").value.trim();
  const notes = document.getElementById("voucher-notes").value.trim();
  const items = state.voucherModal.selectedItems;

  if (!date) {
    showToast("Vui lòng chọn ngày lập phiếu!", "error");
    return;
  }
  if (!creator) {
    showToast("Vui lòng nhập tên người làm phiếu!", "error");
    return;
  }
  if (!partner) {
    showToast(
      `Vui lòng nhập tên ${isImport ? "xưởng sản xuất / nhà cung cấp" : "nơi nhận / khách hàng"}!`,
      "error"
    );
    return;
  }
  if (items.length === 0) {
    showToast("Vui lòng chọn ít nhất 1 sản phẩm để thêm vào phiếu!", "error");
    return;
  }

  if (!isImport) {
    for (const item of items) {
      if (item.qty > item.stock) {
        showToast(
          `Không thể xuất ${item.qty} đôi ${item.name} (Size ${item.size}) vì kho chỉ còn ${item.stock} đôi!`,
          "error"
        );
        return;
      }
    }
  }

  const saveBtn = document.getElementById("btn-save-voucher");
  saveBtn.disabled = true;
  saveBtn.innerHTML = `<i class="fa-solid fa-spinner fa-spin"></i> Đang lưu...`;

  try {
    const formData = new FormData();
    formData.append("code", code);
    formData.append("type", isImport ? "IMPORT" : "EXPORT");
    formData.append("date", date);
    formData.append("partner", partner);
    formData.append("creator", creator);
    formData.append("notes", notes);
    formData.append(
      "items",
      JSON.stringify(
        items.map((it) => ({
          id: it.id,
          sku: it.sku,
          name: it.name,
          size: it.size,
          qty: it.qty
        }))
      )
    );

    // Đính kèm các file ảnh/video thật vào FormData
    for (const m of state.voucherModal.uploadedMedia) {
      if (m.file) {
        formData.append("media", m.file);
      }
    }

    const response = await fetch(`${API_BASE_URL}/api/vouchers`, {
      method: "POST",
      body: formData
    });

    const result = await response.json();

    if (!response.ok || !result.success) {
      throw new Error(result.message || "Lỗi khi lưu phiếu xuống SQL Server.");
    }

    await loadAllDataFromDB();
    closeVoucherModal();

    showToast(`Đã lưu thành công phiếu <strong>${code}</strong> vào SQL Server!`, "success");
    openViewVoucherModal(result.voucher, isImport ? "NHẬP KHO" : "XUẤT KHO");
  } catch (error) {
    showToast(error.message, "error");
  } finally {
    saveBtn.disabled = false;
    saveBtn.innerHTML = `<i class="fa-solid fa-check-circle"></i> Hoàn Thành Phiếu`;
  }
}

// ==========================================
// 6. XEM LẠI PHIẾU (KHÔNG ĐƠN GIÁ, KHÔNG KÝ TÊN)
// ==========================================
function openViewVoucherModal(voucher, typeLabel) {
  const modal = document.getElementById("view-voucher-modal");
  const paper = document.getElementById("receipt-paper-content");

  const rows = (voucher.items || [])
    .map(
      (it, idx) => `
      <tr>
        <td class="text-center">${idx + 1}</td>
        <td><strong style="color:#2563eb;">${it.sku || "---"}</strong></td>
        <td><strong>${it.name}</strong></td>
        <td class="text-center"><span class="size-tag">Size ${it.size || "---"}</span></td>
        <td class="text-center"><strong style="font-size:1.05rem; color:#16a34a;">${it.qty}</strong> đôi</td>
      </tr>
    `
    )
    .join("");

  const mediaHtml =
    voucher.media && voucher.media.length > 0
      ? `
      <div class="receipt-media-box">
        <h4><i class="fa-solid fa-paperclip"></i> Tài Liệu / Hình Ảnh / Video Đính Kèm:</h4>
        <div class="receipt-media-grid">
          ${voucher.media
            .map((m) => {
              const resolvedUrl = resolveImageUrl(m.url);
              return m.type === "video"
                ? `<video src="${resolvedUrl}" controls class="receipt-media-thumb"></video>`
                : `<a href="${resolvedUrl}" target="_blank"><img src="${resolvedUrl}" class="receipt-media-thumb" alt="${m.name || "Ảnh đính kèm"}"></a>`;
            })
            .join("")}
        </div>
      </div>
    `
      : "";

  paper.innerHTML = `
    <div class="receipt-header">
      <h1>PHIẾU ${typeLabel} GIÀY</h1>
      <div class="receipt-code">Mã Phiếu: ${voucher.code}</div>
      <p style="font-size:0.85rem; color:#6b7280; margin-top:4px;">Hệ Thống Kho Giày Thông Minh KT-SHOES</p>
    </div>

    <div class="receipt-meta-grid">
      <div><strong>Ngày thực hiện:</strong> ${voucher.date}</div>
      <div><strong>Người làm phiếu:</strong> ${voucher.creator}</div>
      <div><strong>${typeLabel === "NHẬP KHO" ? "Xưởng / Nhà cung cấp:" : "Nơi nhận / Khách hàng:"}</strong> ${voucher.partner}</div>
      <div><strong>Tổng số lượng giày:</strong> <span style="color:#2563eb; font-weight:800; font-size:1.1rem;">${voucher.totalQty} đôi</span></div>
    </div>

    ${voucher.notes ? `<p style="margin-bottom:16px; font-size:0.88rem; background:#f8fafc; padding:10px; border-radius:6px;"><strong>Ghi chú:</strong> ${voucher.notes}</p>` : ""}

    <table class="receipt-table">
      <thead>
        <tr>
          <th style="width:50px;" class="text-center">STT</th>
          <th style="width:130px;">Mã Sản Phẩm (SKU)</th>
          <th>Tên Sản Phẩm Giày</th>
          <th style="width:110px;" class="text-center">Kích Cỡ</th>
          <th style="width:130px;" class="text-center">Số Lượng</th>
        </tr>
      </thead>
      <tbody>
        ${rows}
      </tbody>
    </table>

    ${mediaHtml}
  `;

  modal.classList.add("active");
}

function closeViewVoucherModal() {
  document.getElementById("view-voucher-modal").classList.remove("active");
}

// ==========================================
// 7. LỊCH SỬ PHIẾU NHẬP & PHIẾU XUẤT
// ==========================================
function renderImportTable() {
  const tbody = document.getElementById("import-table-body");
  const search = (document.getElementById("import-search-input").value || "").toLowerCase();

  const list = state.imports.filter(
    (v) =>
      v.code.toLowerCase().includes(search) ||
      v.partner.toLowerCase().includes(search) ||
      v.creator.toLowerCase().includes(search)
  );

  if (list.length === 0) {
    tbody.innerHTML = `<tr><td colspan="8" style="text-align:center; padding:30px; color:#9ca3af;">Chưa có phiếu nhập kho nào.</td></tr>`;
    return;
  }

  tbody.innerHTML = list
    .map((v) => {
      const mediaCount =
        v.media && v.media.length > 0
          ? `<span class="badge badge-brand"><i class="fa-solid fa-photo-film"></i> ${v.media.length} tệp</span>`
          : `<span style="color:#94a3b8; font-size:0.8rem;">Không có</span>`;

      return `
        <tr>
          <td><strong>${v.code}</strong></td>
          <td>${v.date}</td>
          <td><strong>${v.partner}</strong></td>
          <td>${v.creator}</td>
          <td><strong style="color:#16a34a; font-size:1rem;">${v.totalQty}</strong> đôi</td>
          <td>${mediaCount}</td>
          <td>${v.notes || "---"}</td>
          <td>
            <button class="btn btn-outline btn-sm" onclick="viewVoucherByCode('import', '${v.code}')">
              <i class="fa-regular fa-eye"></i> Xem Lại Phiếu
            </button>
          </td>
        </tr>
      `;
    })
    .join("");
}

function renderExportTable() {
  const tbody = document.getElementById("export-table-body");
  const search = (document.getElementById("export-search-input").value || "").toLowerCase();

  const list = state.exports.filter(
    (v) =>
      v.code.toLowerCase().includes(search) ||
      v.partner.toLowerCase().includes(search) ||
      v.creator.toLowerCase().includes(search)
  );

  if (list.length === 0) {
    tbody.innerHTML = `<tr><td colspan="8" style="text-align:center; padding:30px; color:#9ca3af;">Chưa có phiếu xuất kho nào.</td></tr>`;
    return;
  }

  tbody.innerHTML = list
    .map((v) => {
      const mediaCount =
        v.media && v.media.length > 0
          ? `<span class="badge badge-brand"><i class="fa-solid fa-photo-film"></i> ${v.media.length} tệp</span>`
          : `<span style="color:#94a3b8; font-size:0.8rem;">Không có</span>`;

      return `
        <tr>
          <td><strong>${v.code}</strong></td>
          <td>${v.date}</td>
          <td><strong>${v.partner}</strong></td>
          <td>${v.creator}</td>
          <td><strong style="color:#dc2626; font-size:1rem;">${v.totalQty}</strong> đôi</td>
          <td>${mediaCount}</td>
          <td>${v.notes || "---"}</td>
          <td>
            <button class="btn btn-outline btn-sm" onclick="viewVoucherByCode('export', '${v.code}')">
              <i class="fa-regular fa-eye"></i> Xem Lại Phiếu
            </button>
          </td>
        </tr>
      `;
    })
    .join("");
}

function viewVoucherByCode(type, code) {
  const sourceList = type === "import" ? state.imports : state.exports;
  const voucher = sourceList.find((v) => v.code === code);
  if (voucher) {
    openViewVoucherModal(voucher, type === "import" ? "NHẬP KHO" : "XUẤT KHO");
  }
}

function updateStats() {
  const totalStock = state.items.reduce((sum, p) => sum + (p.stock || 0), 0);
  const totalImported = state.imports.reduce((sum, i) => sum + (i.totalQty || 0), 0);
  const totalExported = state.exports.reduce((sum, e) => sum + (e.totalQty || 0), 0);

  document.getElementById("stat-total-products").textContent = MODEL_CATEGORIES.length;
  document.getElementById("stat-total-stock").textContent = totalStock;
  document.getElementById("stat-total-imported").textContent = totalImported;
  document.getElementById("stat-total-exported").textContent = totalExported;

  document.getElementById("total-inventory-badge").textContent = MODEL_CATEGORIES.length;
  document.getElementById("import-count-badge").textContent = state.imports.length;
  document.getElementById("export-count-badge").textContent = state.exports.length;
}

// ==========================================
// 8. ĐIỀU HƯỚNG TABS & EVENT LISTENERS
// ==========================================
function setupNavigation() {
  const navItems = document.querySelectorAll(".nav-item");
  const panels = document.querySelectorAll(".tab-panel");
  const title = document.getElementById("current-page-title");
  const subtitle = document.getElementById("current-page-subtitle");
  const sidebar = document.querySelector(".sidebar");

  const titlesMap = {
    "tab-inventory": {
      title: "Hàng Hóa Trong Kho",
      sub: "Hiển thị 5 mẫu sản phẩm đang bán. Bấm Xem Chi Tiết để xem kích cỡ (size) & số lượng tồn kho."
    },
    "tab-import": {
      title: "Quản Lý Nhập Kho Giày",
      sub: "Lập phiếu nhập kho từ các xưởng sản xuất, theo dõi lịch sử và xem lại phiếu"
    },
    "tab-export": {
      title: "Quản Lý Xuất Kho Giày",
      sub: "Lập phiếu xuất kho cho khách hàng, đại lý, đính kèm ảnh/video và xem lại phiếu"
    }
  };

  navItems.forEach((btn) => {
    btn.addEventListener("click", () => {
      const targetTab = btn.dataset.tab;
      navItems.forEach((b) => b.classList.remove("active"));
      panels.forEach((p) => p.classList.remove("active"));

      btn.classList.add("active");
      document.getElementById(targetTab).classList.add("active");
      state.currentTab = targetTab;

      if (sidebar) {
        sidebar.classList.remove("mobile-open");
      }

      if (titlesMap[targetTab]) {
        title.textContent = titlesMap[targetTab].title;
        subtitle.textContent = titlesMap[targetTab].sub;
      }
    });
  });
}

function setupEventListeners() {
  const sidebarToggle = document.getElementById("sidebar-toggle");
  const sidebar = document.querySelector(".sidebar");
  if (sidebarToggle && sidebar) {
    sidebarToggle.addEventListener("click", () => {
      sidebar.classList.toggle("mobile-open");
    });
  }

  document.getElementById("btn-quick-import").addEventListener("click", () => openVoucherModal("import"));
  document.getElementById("btn-quick-export").addEventListener("click", () => openVoucherModal("export"));
  document.getElementById("btn-open-import-modal").addEventListener("click", () => openVoucherModal("import"));
  document.getElementById("btn-open-export-modal").addEventListener("click", () => openVoucherModal("export"));

  document.getElementById("btn-close-voucher-modal").addEventListener("click", closeVoucherModal);
  document.getElementById("btn-cancel-voucher").addEventListener("click", closeVoucherModal);

  document.getElementById("btn-close-product-modal").addEventListener("click", closeProductDetailModal);
  document.getElementById("btn-close-view-voucher-modal").addEventListener("click", closeViewVoucherModal);

  document.getElementById("btn-save-voucher").addEventListener("click", saveVoucher);

  const voucherSearch = document.getElementById("voucher-search-product");
  voucherSearch.addEventListener("input", (e) => handleVoucherProductSearch(e.target.value));

  document.getElementById("inventory-search-input").addEventListener("input", renderInventoryModelsTable);
  document.getElementById("inventory-brand-select").addEventListener("change", renderInventoryModelsTable);
  document.getElementById("inventory-stock-filter").addEventListener("change", renderInventoryModelsTable);
  document.getElementById("btn-refresh-inventory").addEventListener("click", loadAllDataFromDB);

  document.getElementById("import-search-input").addEventListener("input", renderImportTable);
  document.getElementById("export-search-input").addEventListener("input", renderExportTable);

  document.getElementById("view-table-btn").addEventListener("click", () => {
    document.getElementById("view-table-btn").classList.add("active");
    document.getElementById("view-grid-btn").classList.remove("active");
    document.getElementById("inventory-table-container").style.display = "block";
    document.getElementById("inventory-grid-container").style.display = "none";
  });

  document.getElementById("view-grid-btn").addEventListener("click", () => {
    document.getElementById("view-grid-btn").classList.add("active");
    document.getElementById("view-table-btn").classList.remove("active");
    document.getElementById("inventory-table-container").style.display = "none";
    document.getElementById("inventory-grid-container").style.display = "grid";
  });

  const dropZone = document.getElementById("drop-zone");
  const fileInput = document.getElementById("voucher-file-input");

  dropZone.addEventListener("click", () => fileInput.click());
  fileInput.addEventListener("change", (e) => handleFileUpload(e.target.files));

  dropZone.addEventListener("dragover", (e) => {
    e.preventDefault();
    dropZone.classList.add("dragover");
  });
  dropZone.addEventListener("dragleave", () => dropZone.classList.remove("dragover"));
  dropZone.addEventListener("drop", (e) => {
    e.preventDefault();
    dropZone.classList.remove("dragover");
    handleFileUpload(e.dataTransfer.files);
  });

  window.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      closeVoucherModal();
      closeProductDetailModal();
      closeViewVoucherModal();
    }
  });
}

function formatVND(amount) {
  return new Intl.NumberFormat("vi-VN", {
    style: "currency",
    currency: "VND"
  }).format(amount);
}

function showToast(msg, type = "normal") {
  const stack = document.getElementById("toast-stack");
  const toast = document.createElement("div");
  toast.className = `toast-msg ${type}`;
  toast.innerHTML = `
    <i class="fa-solid ${type === "success" ? "fa-circle-check" : type === "error" ? "fa-circle-exclamation" : "fa-bell"}"></i>
    <span>${msg}</span>
  `;
  stack.appendChild(toast);

  setTimeout(() => {
    toast.style.opacity = "0";
    toast.style.transform = "translateX(50px)";
    toast.style.transition = "all 0.25s ease";
    setTimeout(() => toast.remove(), 250);
  }, 3000);
}