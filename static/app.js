let token = localStorage.getItem("soa_token") || "";
let currentUser = localStorage.getItem("soa_user") || "";
let productsList = [];
let cart = [];

function formatMoney(amount) {
    return Number(amount || 0).toLocaleString("vi-VN") + " đ";
}

function showFieldError(fieldId, msg) {
    const input = document.getElementById(fieldId);
    const errEl = document.getElementById("err-" + fieldId);
    if (input) input.classList.add("input-error");
    if (errEl) errEl.textContent = msg;
}

function clearFieldError(fieldId) {
    const input = document.getElementById(fieldId);
    const errEl = document.getElementById("err-" + fieldId);
    if (input) input.classList.remove("input-error");
    if (errEl) errEl.textContent = "";
}

function extractApiError(data, fallback) {
    if (!data || !data.detail) return fallback;
    if (typeof data.detail === "string") return data.detail;
    if (Array.isArray(data.detail)) {
        return data.detail.map(e => e.msg || "Dữ liệu không hợp lệ").join(", ");
    }
    return fallback;
}

function getHeaders() {
    return {
        "Content-Type": "application/json",
        "Authorization": "Bearer " + token
    };
}

function initApp() {
    if (token) {
        document.getElementById("login-section").classList.add("hidden");
        document.getElementById("main-section").classList.remove("hidden");
        document.getElementById("auth-info").classList.remove("hidden");
        document.getElementById("user-display").textContent = "Xin chào, " + currentUser;
        loadProducts();
    } else {
        document.getElementById("login-section").classList.remove("hidden");
        document.getElementById("main-section").classList.add("hidden");
        document.getElementById("auth-info").classList.add("hidden");
    }
}

async function handleLogin(e) {
    e.preventDefault();
    const username = document.getElementById("username").value.trim();
    const password = document.getElementById("password").value.trim();
    const alertBox = document.getElementById("login-alert");
    alertBox.innerHTML = "";
    clearFieldError("username");
    clearFieldError("password");

    let hasError = false;
    if (!username) {
        showFieldError("username", "Vui lòng nhập tên đăng nhập");
        hasError = true;
    }
    if (!password) {
        showFieldError("password", "Vui lòng nhập mật khẩu");
        hasError = true;
    }
    if (hasError) return;

    try {
        const res = await fetch("/api/login", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ username, password })
        });
        const data = await res.json();
        if (!res.ok) {
            alertBox.innerHTML = `<div class="alert alert-error">${extractApiError(data, "Đăng nhập thất bại")}</div>`;
            return;
        }
        token = data.token;
        currentUser = username;
        localStorage.setItem("soa_token", token);
        localStorage.setItem("soa_user", currentUser);
        initApp();
    } catch (err) {
        alertBox.innerHTML = `<div class="alert alert-error">Lỗi kết nối server</div>`;
    }
}

function logout() {
    token = "";
    currentUser = "";
    cart = [];
    localStorage.removeItem("soa_token");
    localStorage.removeItem("soa_user");
    initApp();
}

function switchTab(tabName, btn) {
    document.querySelectorAll(".tab-btn").forEach(b => b.classList.remove("active"));
    btn.classList.add("active");

    if (tabName === "shop") {
        document.getElementById("tab-shop").classList.remove("hidden");
        document.getElementById("tab-reports").classList.add("hidden");
        loadProducts();
    } else {
        document.getElementById("tab-shop").classList.add("hidden");
        document.getElementById("tab-reports").classList.remove("hidden");
        loadReports();
    }
}

async function loadProducts() {
    const tbody = document.getElementById("products-tbody");
    tbody.innerHTML = "<tr><td colspan='6'>Đang tải...</td></tr>";

    try {
        const res = await fetch("/api/products", { headers: getHeaders() });
        if (res.status === 401) {
            logout();
            return;
        }
        productsList = await res.json();
        if (!productsList.length) {
            tbody.innerHTML = "<tr><td colspan='6'>Chưa có sản phẩm nào. Bấm '+ Thêm SP' để tạo mới.</td></tr>";
            return;
        }

        tbody.innerHTML = productsList.map(p => `
            <tr>
                <td>${p.id}</td>
                <td>${p.name}</td>
                <td>${formatMoney(p.price)}</td>
                <td>${p.quantity}</td>
                <td><input type="number" class="qty-input" id="qty-${p.id}" value="1" min="1" max="${p.quantity}"></td>
                <td>
                    <button class="btn btn-primary btn-sm" onclick="addToCart(${p.id})" ${p.quantity <= 0 ? "disabled" : ""}>
                        Chọn mua
                    </button>
                </td>
            </tr>
        `).join("");
    } catch (err) {
        tbody.innerHTML = "<tr><td colspan='6'>Không thể tải danh sách sản phẩm</td></tr>";
    }
}

function addToCart(productId) {
    const prod = productsList.find(p => p.id === productId);
    if (!prod) return;

    const qtyInput = document.getElementById("qty-" + productId);
    const qty = parseInt(qtyInput.value, 10) || 1;

    if (qty <= 0 || qty > prod.quantity) {
        alert("Số lượng mua không hợp lệ hoặc vượt quá tồn kho!");
        return;
    }

    const existing = cart.find(c => c.product_id === productId);
    if (existing) {
        if (existing.quantity + qty > prod.quantity) {
            alert("Tổng số lượng vượt quá tồn kho!");
            return;
        }
        existing.quantity += qty;
    } else {
        cart.push({
            product_id: prod.id,
            name: prod.name,
            unit_price: Number(prod.price),
            quantity: qty
        });
    }
    renderCart();
}

function removeFromCart(index) {
    cart.splice(index, 1);
    renderCart();
}

function renderCart() {
    const tbody = document.getElementById("cart-tbody");
    if (!cart.length) {
        tbody.innerHTML = "<tr><td colspan='4'>Giỏ hàng đang trống</td></tr>";
        document.getElementById("cart-total").textContent = "0 đ";
        return;
    }

    let total = 0;
    tbody.innerHTML = cart.map((item, idx) => {
        const lineTotal = item.unit_price * item.quantity;
        total += lineTotal;
        return `
            <tr>
                <td>${item.name}</td>
                <td>${item.quantity}</td>
                <td>${formatMoney(lineTotal)}</td>
                <td><button class="btn btn-danger btn-sm" onclick="removeFromCart(${idx})">Xóa</button></td>
            </tr>
        `;
    }).join("");

    document.getElementById("cart-total").textContent = formatMoney(total);
}

async function handleCheckout(e) {
    e.preventDefault();
    const alertBox = document.getElementById("checkout-alert");
    alertBox.innerHTML = "";
    clearFieldError("customer-name");
    clearFieldError("customer-email");

    const customer_name = document.getElementById("customer-name").value.trim();
    const customer_email = document.getElementById("customer-email").value.trim();
    let hasError = false;

    if (!customer_name) {
        showFieldError("customer-name", "Vui lòng nhập tên khách hàng");
        hasError = true;
    }
    if (!customer_email) {
        showFieldError("customer-email", "Vui lòng nhập email khách hàng");
        hasError = true;
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(customer_email)) {
        showFieldError("customer-email", "Email không đúng định dạng (vd: ten@gmail.com)");
        hasError = true;
    }
    if (hasError) return;

    if (!cart.length) {
        alertBox.innerHTML = `<div class="alert alert-error">Vui lòng chọn ít nhất 1 sản phẩm vào giỏ hàng!</div>`;
        return;
    }

    const btn = document.getElementById("btn-checkout");
    btn.disabled = true;
    btn.textContent = "Đang xử lý...";

    try {
        const payload = {
            customer_name,
            customer_email,
            items: cart.map(c => ({
                product_id: c.product_id,
                quantity: c.quantity,
                unit_price: c.unit_price
            }))
        };

        const res = await fetch("/api/checkout", {
            method: "POST",
            headers: getHeaders(),
            body: JSON.stringify(payload)
        });
        const data = await res.json();

        if (!res.ok) {
            alertBox.innerHTML = `<div class="alert alert-error">${extractApiError(data, "Đặt hàng thất bại")}</div>`;
            return;
        }

        const stepsHtml = (data.steps || []).map(s => `<li>${s}</li>`).join("");
        alertBox.innerHTML = `
            <div class="alert alert-success">
                <strong>Đặt hàng &amp; thanh toán thành công!</strong> (Đơn hàng #${data.order.id} - Trạng thái: ${data.order.status})
                <ul class="steps-list">${stepsHtml}</ul>
            </div>
        `;
        cart = [];
        renderCart();
        loadProducts();
    } catch (err) {
        alertBox.innerHTML = `<div class="alert alert-error">Lỗi kết nối khi thực hiện thanh toán</div>`;
    } finally {
        btn.disabled = false;
        btn.textContent = "Đặt hàng & Thanh toán";
    }
}

async function loadReports() {
    const orderTbody = document.getElementById("order-reports-tbody");
    const prodTbody = document.getElementById("product-reports-tbody");

    try {
        const [resOrders, resProds] = await Promise.all([
            fetch("/api/reports/orders", { headers: getHeaders() }),
            fetch("/api/reports/products", { headers: getHeaders() })
        ]);

        if (resOrders.status === 401 || resProds.status === 401) {
            logout();
            return;
        }

        const orderReports = await resOrders.json();
        const productReports = await resProds.json();

        let sumRev = 0, sumCost = 0, sumProfit = 0;
        orderReports.forEach(r => {
            sumRev += Number(r.total_revenue);
            sumCost += Number(r.total_cost);
            sumProfit += Number(r.total_profit);
        });

        document.getElementById("stat-orders").textContent = orderReports.length;
        document.getElementById("stat-revenue").textContent = formatMoney(sumRev);
        document.getElementById("stat-cost").textContent = formatMoney(sumCost);
        document.getElementById("stat-profit").textContent = formatMoney(sumProfit);

        orderTbody.innerHTML = orderReports.length
            ? orderReports.map(r => `
                <tr>
                    <td>${r.id}</td>
                    <td>#${r.order_id}</td>
                    <td>${formatMoney(r.total_revenue)}</td>
                    <td>${formatMoney(r.total_cost)}</td>
                    <td>${formatMoney(r.total_profit)}</td>
                    <td><button class="btn btn-primary btn-sm" onclick="viewOrderReport(${r.id})">Xem</button></td>
                </tr>
            `).join("")
            : "<tr><td colspan='6'>Chưa có báo cáo đơn hàng</td></tr>";

        prodTbody.innerHTML = productReports.length
            ? productReports.map(r => `
                <tr>
                    <td>${r.id}</td>
                    <td>SP #${r.product_id}</td>
                    <td>${r.total_sold}</td>
                    <td>${formatMoney(r.revenue)}</td>
                    <td>${formatMoney(r.cost)}</td>
                    <td>${formatMoney(r.profit)}</td>
                    <td><button class="btn btn-primary btn-sm" onclick="viewProductReport(${r.id})">Xem</button></td>
                </tr>
            `).join("")
            : "<tr><td colspan='7'>Chưa có báo cáo sản phẩm</td></tr>";
    } catch (err) {
        orderTbody.innerHTML = "<tr><td colspan='6'>Lỗi tải dữ liệu</td></tr>";
    }
}

function formatDate(isoStr) {
    if (!isoStr) return "";
    const utcStr = (isoStr.endsWith("Z") || /[+-]\d{2}:\d{2}$/.test(isoStr)) ? isoStr : isoStr + "Z";
    return new Date(utcStr).toLocaleString("vi-VN");
}

async function viewOrderReport(id) {
    const res = await fetch("/api/reports/orders/" + id, { headers: getHeaders() });
    const data = await res.json();
    document.getElementById("detail-modal-title").textContent = "Chi tiết báo cáo đơn hàng #" + id;

    let itemsHtml = "";
    if (data.product_reports && data.product_reports.length) {
        itemsHtml = `
            <h4 style="margin: 14px 0 8px; font-size: 14px;">Sản phẩm trong đơn hàng</h4>
            <table>
                <thead>
                    <tr>
                        <th>Mã SP</th>
                        <th>Đã bán</th>
                        <th>Doanh thu</th>
                        <th>Chi phí</th>
                        <th>Lợi nhuận</th>
                    </tr>
                </thead>
                <tbody>
                    ${data.product_reports.map(p => `
                        <tr>
                            <td>SP #${p.product_id}</td>
                            <td>${p.total_sold}</td>
                            <td>${formatMoney(p.revenue)}</td>
                            <td>${formatMoney(p.cost)}</td>
                            <td style="color:#16a34a;font-weight:600;">${formatMoney(p.profit)}</td>
                        </tr>
                    `).join("")}
                </tbody>
            </table>
        `;
    }

    document.getElementById("detail-modal-body").innerHTML = `
        <table>
            <tr><th>Mã báo cáo</th><td>#${data.id}</td></tr>
            <tr><th>Mã đơn hàng</th><td>#${data.order_id}</td></tr>
            <tr><th>Tổng doanh thu</th><td><strong>${formatMoney(data.total_revenue)}</strong></td></tr>
            <tr><th>Tổng chi phí</th><td>${formatMoney(data.total_cost)}</td></tr>
            <tr><th>Tổng lợi nhuận</th><td style="color:#16a34a;font-weight:700;">${formatMoney(data.total_profit)}</td></tr>
            <tr><th>Ngày tạo</th><td>${formatDate(data.created_at)}</td></tr>
        </table>
        ${itemsHtml}
    `;
    document.getElementById("detail-modal").classList.remove("hidden");
}

async function viewProductReport(id) {
    const res = await fetch("/api/reports/products/" + id, { headers: getHeaders() });
    const data = await res.json();
    document.getElementById("detail-modal-title").textContent = "Chi tiết báo cáo sản phẩm #" + id;
    document.getElementById("detail-modal-body").innerHTML = `
        <table>
            <tr><th>Mã báo cáo</th><td>#${data.id}</td></tr>
            <tr><th>Mã sản phẩm</th><td>SP #${data.product_id}</td></tr>
            <tr><th>Thuộc báo cáo đơn</th><td>${data.order_report_id ? "#" + data.order_report_id : "Báo cáo độc lập"}</td></tr>
            <tr><th>Số lượng đã bán</th><td><strong>${data.total_sold}</strong></td></tr>
            <tr><th>Doanh thu</th><td><strong>${formatMoney(data.revenue)}</strong></td></tr>
            <tr><th>Chi phí nhập</th><td>${formatMoney(data.cost)}</td></tr>
            <tr><th>Lợi nhuận</th><td style="color:#16a34a;font-weight:700;">${formatMoney(data.profit)}</td></tr>
            <tr><th>Ngày tạo</th><td>${formatDate(data.created_at)}</td></tr>
        </table>
    `;
    document.getElementById("detail-modal").classList.remove("hidden");
}

function openAddProductModal() {
    document.getElementById("add-product-modal").classList.remove("hidden");
}

function closeModal(id) {
    document.getElementById(id).classList.add("hidden");
}

async function handleAddProduct(e) {
    e.preventDefault();
    clearFieldError("new-prod-name");
    clearFieldError("new-prod-price");
    clearFieldError("new-prod-qty");

    const name = document.getElementById("new-prod-name").value.trim();
    const desc = document.getElementById("new-prod-desc").value.trim();
    const priceRaw = document.getElementById("new-prod-price").value.trim();
    const qtyRaw = document.getElementById("new-prod-qty").value.trim();

    let hasError = false;
    if (!name) {
        showFieldError("new-prod-name", "Vui lòng nhập tên sản phẩm");
        hasError = true;
    }
    if (priceRaw === "" || isNaN(Number(priceRaw)) || Number(priceRaw) < 0) {
        showFieldError("new-prod-price", "Vui lòng nhập giá bán hợp lệ (>= 0)");
        hasError = true;
    }
    if (qtyRaw === "" || isNaN(parseInt(qtyRaw, 10)) || parseInt(qtyRaw, 10) < 0) {
        showFieldError("new-prod-qty", "Vui lòng nhập số lượng tồn kho (>= 0)");
        hasError = true;
    }
    if (hasError) return;

    const payload = {
        name,
        description: desc,
        price: Number(priceRaw),
        quantity: parseInt(qtyRaw, 10)
    };

    const res = await fetch("/api/products", {
        method: "POST",
        headers: getHeaders(),
        body: JSON.stringify(payload)
    });
    if (res.ok) {
        closeModal("add-product-modal");
        e.target.reset();
        loadProducts();
    } else {
        const data = await res.json().catch(() => ({}));
        alert(extractApiError(data, "Thêm sản phẩm thất bại"));
    }
}

renderCart();
initApp();
