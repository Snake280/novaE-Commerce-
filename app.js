import { auth, db } from "./firebase-config.js";
import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut,
  onAuthStateChanged,
} from "https://www.gstatic.com/firebasejs/10.7.1/firebase-auth.js";
import {
  collection,
  addDoc,
  getDocs,
  updateDoc,
  deleteDoc,
  doc,
  query,
  where,
  orderBy,
} from "https://www.gstatic.com/firebasejs/10.7.1/firebase-firestore.js";

// Global State
let currentUser = null;
let isAdmin = false;
let products = [];
let cart = [];
let orders = [];
let allOrders = [];
let editingProductId = null;

// DOM Elements
const loginBtn = document.getElementById("loginBtn");
const logoutBtn = document.getElementById("logoutBtn");
const userInfo = document.getElementById("userInfo");
const userEmail = document.getElementById("userEmail");
const cartBadge = document.getElementById("cartBadge");
const mobileMenuBtn = document.getElementById("mobileMenuBtn");
const navMenu = document.getElementById("navMenu");
const loadingOverlay = document.getElementById("loadingOverlay");

// Initialize
document.addEventListener("DOMContentLoaded", () => {
  setupEventListeners();
  setupAuthObserver();
});

// Setup Event Listeners
function setupEventListeners() {
  // Mobile Menu
  mobileMenuBtn.addEventListener("click", () => {
    navMenu.classList.toggle("active");
  });

  // Navigation
  document.querySelectorAll(".nav-link").forEach((link) => {
    link.addEventListener("click", (e) => {
      e.preventDefault();
      const page = link.getAttribute("data-page");
      showPage(page);
      navMenu.classList.remove("active");
    });
  });

  // Auth
  loginBtn.addEventListener("click", () => showPage("auth"));
  logoutBtn.addEventListener("click", handleLogout);
  document.getElementById("authForm").addEventListener("submit", handleAuth);
  document
    .getElementById("authToggleBtn")
    .addEventListener("click", toggleAuthMode);

  // Search
  document.getElementById("searchInput").addEventListener("input", (e) => {
    filterProducts(e.target.value);
  });

  // Cart
  document.getElementById("checkoutBtn").addEventListener("click", placeOrder);

  // Admin
  document
    .getElementById("productForm")
    .addEventListener("submit", handleProductSubmit);
  document
    .getElementById("cancelEditBtn")
    .addEventListener("click", cancelEdit);
}

// Auth Observer
function setupAuthObserver() {
  onAuthStateChanged(auth, (user) => {
    currentUser = user;

    if (user) {
      // User is signed in
      isAdmin = user.email === "admin@store.com";

      loginBtn.style.display = "none";
      userInfo.style.display = "flex";
      userEmail.textContent = user.email;

      document.getElementById("ordersLink").style.display = "flex";
      document.getElementById("cartLink").style.display = "flex";

      if (isAdmin) {
        document.getElementById("adminLink").style.display = "flex";
      }

      loadUserOrders(user.uid);
    } else {
      // User is signed out
      isAdmin = false;

      loginBtn.style.display = "flex";
      userInfo.style.display = "none";

      document.getElementById("ordersLink").style.display = "none";
      document.getElementById("cartLink").style.display = "none";
      document.getElementById("adminLink").style.display = "none";

      cart = [];
      orders = [];
    }

    loadProducts();
    updateCartBadge();
  });
}

// Authentication Functions
async function handleAuth(e) {
  e.preventDefault();

  const email = document.getElementById("authEmail").value;
  const password = document.getElementById("authPassword").value;
  const isLogin =
    document.getElementById("authTitle").textContent === "تسجيل الدخول";
  const errorDiv = document.getElementById("authError");

  showLoading(true);
  errorDiv.style.display = "none";

  try {
    if (isLogin) {
      await signInWithEmailAndPassword(auth, email, password);
    } else {
      await createUserWithEmailAndPassword(auth, email, password);
    }

    document.getElementById("authForm").reset();
    showPage("home");
  } catch (error) {
    errorDiv.textContent = getErrorMessage(error.code);
    errorDiv.style.display = "block";
  } finally {
    showLoading(false);
  }
}

async function handleLogout() {
  try {
    await signOut(auth);
    cart = [];
    showPage("home");
  } catch (error) {
    console.error("Error signing out:", error);
  }
}

function toggleAuthMode() {
  const title = document.getElementById("authTitle");
  const submitBtn = document.getElementById("authSubmitBtn");
  const toggleBtn = document.getElementById("authToggleBtn");

  if (title.textContent === "تسجيل الدخول") {
    title.textContent = "إنشاء حساب جديد";
    submitBtn.textContent = "إنشاء حساب";
    toggleBtn.textContent = "لديك حساب؟ سجل دخول";
  } else {
    title.textContent = "تسجيل الدخول";
    submitBtn.textContent = "دخول";
    toggleBtn.textContent = "ليس لديك حساب؟ سجل الآن";
  }

  document.getElementById("authError").style.display = "none";
}

// Products Functions
async function loadProducts() {
  showLoading(true);

  try {
    const querySnapshot = await getDocs(collection(db, "products"));
    products = querySnapshot.docs.map((doc) => ({
      id: doc.id,
      ...doc.data(),
    }));

    renderProducts();

    if (isAdmin) {
      renderAdminProducts();
      loadAllOrders();
    }
  } catch (error) {
    console.error("Error loading products:", error);
  } finally {
    showLoading(false);
  }
}

function renderProducts(filteredProducts = products) {
  const grid = document.getElementById("productsGrid");
  const emptyState = document.getElementById("emptyProducts");

  if (filteredProducts.length === 0) {
    grid.innerHTML = "";
    emptyState.style.display = "block";
    return;
  }

  emptyState.style.display = "none";
  grid.innerHTML = filteredProducts
    .map(
      (product) => `
        <div class="product-card">
            <img src="${
              product.image || "https://via.placeholder.com/300x200?text=منتج"
            }" 
                 alt="${product.name}" 
                 class="product-image"
                 onerror="this.src='https://via.placeholder.com/300x200?text=منتج'">
            <div class="product-info">
                <h3 class="product-name">${product.name}</h3>
                <p class="product-description">${product.description}</p>
                <div class="product-details">
                    <span class="product-price">${product.price.toFixed(
                      2
                    )} جنيه</span>
                    <span class="product-stock">متوفر: ${product.stock}</span>
                </div>
                <button 
                    class="btn btn-primary btn-block" 
                    onclick="addToCart('${product.id}')"
                    ${product.stock <= 0 ? "disabled" : ""}>
                    <i class="fas fa-shopping-cart"></i>
                    ${product.stock > 0 ? "أضف للسلة" : "نفذت الكمية"}
                </button>
            </div>
        </div>
    `
    )
    .join("");
}

function filterProducts(searchTerm) {
  const filtered = products.filter(
    (product) =>
      product.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      product.category.toLowerCase().includes(searchTerm.toLowerCase()) ||
      product.description.toLowerCase().includes(searchTerm.toLowerCase())
  );
  renderProducts(filtered);
}

// Cart Functions
window.addToCart = function (productId) {
  if (!currentUser) {
    alert("يجب تسجيل الدخول أولاً");
    showPage("auth");
    return;
  }

  const product = products.find((p) => p.id === productId);
  if (!product || product.stock <= 0) return;

  const existingItem = cart.find((item) => item.id === productId);

  if (existingItem) {
    existingItem.quantity++;
  } else {
    cart.push({
      ...product,
      quantity: 1,
    });
  }

  updateCartBadge();
  renderCart();

  // Show notification
  const btn = event.target.closest("button");
  const originalText = btn.innerHTML;
  btn.innerHTML = '<i class="fas fa-check"></i> تمت الإضافة';
  btn.style.background = "#10B981";

  setTimeout(() => {
    btn.innerHTML = originalText;
    btn.style.background = "";
  }, 1500);
};

function renderCart() {
  const cartContent = document.getElementById("cartContent");
  const emptyCart = document.getElementById("emptyCart");
  const cartSummary = document.getElementById("cartSummary");
  const cartTotal = document.getElementById("cartTotal");

  if (cart.length === 0) {
    cartContent.innerHTML = "";
    emptyCart.style.display = "block";
    cartSummary.style.display = "none";
    return;
  }

  emptyCart.style.display = "none";
  cartSummary.style.display = "block";

  const total = cart.reduce((sum, item) => sum + item.price * item.quantity, 0);
  cartTotal.textContent = `${total.toFixed(2)} جنيه`;

  cartContent.innerHTML = cart
    .map(
      (item) => `
        <div class="cart-item">
            <img src="${item.image || "https://via.placeholder.com/100"}" 
                 alt="${item.name}" 
                 class="cart-item-image"
                 onerror="this.src='https://via.placeholder.com/100'">
            <div class="cart-item-info">
                <h3 class="cart-item-name">${item.name}</h3>
                <p class="cart-item-price">${item.price.toFixed(2)} جنيه</p>
            </div>
            <div class="cart-item-actions">
                <div class="quantity-controls">
                    <button class="quantity-btn" onclick="updateQuantity('${
                      item.id
                    }', ${item.quantity - 1})">-</button>
                    <span class="quantity-display">${item.quantity}</span>
                    <button class="quantity-btn" onclick="updateQuantity('${
                      item.id
                    }', ${item.quantity + 1})">+</button>
                </div>
                <div class="cart-item-total">${(
                  item.price * item.quantity
                ).toFixed(2)} جنيه</div>
                <button class="remove-btn" onclick="removeFromCart('${
                  item.id
                }')">
                    <i class="fas fa-trash"></i>
                </button>
            </div>
        </div>
    `
    )
    .join("");
}

window.updateQuantity = function (productId, newQuantity) {
  if (newQuantity <= 0) {
    removeFromCart(productId);
    return;
  }

  const item = cart.find((item) => item.id === productId);
  if (item) {
    item.quantity = newQuantity;
    updateCartBadge();
    renderCart();
  }
};

window.removeFromCart = function (productId) {
  cart = cart.filter((item) => item.id !== productId);
  updateCartBadge();
  renderCart();
};

function updateCartBadge() {
  const totalItems = cart.reduce((sum, item) => sum + item.quantity, 0);
  cartBadge.textContent = totalItems;

  if (totalItems > 0) {
    cartBadge.style.display = "flex";
  } else {
    cartBadge.style.display = "none";
  }
}

async function placeOrder() {
  if (!currentUser || cart.length === 0) return;

  showLoading(true);

  try {
    const total = cart.reduce(
      (sum, item) => sum + item.price * item.quantity,
      0
    );

    await addDoc(collection(db, "orders"), {
      userId: currentUser.uid,
      userEmail: currentUser.email,
      items: cart.map((item) => ({
        id: item.id,
        name: item.name,
        price: item.price,
        quantity: item.quantity,
      })),
      total: total,
      status: "pending",
      timestamp: new Date().toISOString(),
    });

    cart = [];
    updateCartBadge();
    await loadUserOrders(currentUser.uid);

    showPage("orders");
    alert("تم تأكيد طلبك بنجاح! ستصلك تحديثات على البريد الإلكتروني.");
  } catch (error) {
    console.error("Error placing order:", error);
    alert("حدث خطأ في تأكيد الطلب. حاول مرة أخرى.");
  } finally {
    showLoading(false);
  }
}

// Orders Functions
async function loadUserOrders(userId) {
  try {
    const q = query(
      collection(db, "orders"),
      where("userId", "==", userId),
      orderBy("timestamp", "desc")
    );

    const querySnapshot = await getDocs(q);
    orders = querySnapshot.docs.map((doc) => ({
      id: doc.id,
      ...doc.data(),
    }));

    renderOrders();
  } catch (error) {
    console.error("Error loading orders:", error);
  }
}

function renderOrders() {
  const ordersList = document.getElementById("ordersList");
  const emptyOrders = document.getElementById("emptyOrders");

  if (orders.length === 0) {
    ordersList.innerHTML = "";
    emptyOrders.style.display = "block";
    return;
  }

  emptyOrders.style.display = "none";

  ordersList.innerHTML = orders
    .map(
      (order) => `
        <div class="order-card">
            <div class="order-header">
                <div class="order-info">
                    <p>رقم الطلب: ${order.id.slice(0, 8).toUpperCase()}</p>
                    <p>التاريخ: ${new Date(order.timestamp).toLocaleDateString(
                      "ar-EG",
                      {
                        year: "numeric",
                        month: "long",
                        day: "numeric",
                        hour: "2-digit",
                        minute: "2-digit",
                      }
                    )}</p>
                </div>
                <span class="order-status ${getStatusClass(order.status)}">
                    ${getStatusText(order.status)}
                </span>
            </div>
            <div class="order-items">
                ${order.items
                  .map(
                    (item) => `
                    <div class="order-item">
                        <span>${item.name} × ${item.quantity}</span>
                        <span>${(item.price * item.quantity).toFixed(
                          2
                        )} جنيه</span>
                    </div>
                `
                  )
                  .join("")}
            </div>
            <div class="order-footer">
                <span>الإجمالي:</span>
                <span class="order-total">${order.total.toFixed(2)} جنيه</span>
            </div>
        </div>
    `
    )
    .join("");
}

// Admin Functions
async function handleProductSubmit(e) {
  e.preventDefault();

  showLoading(true);

  const productData = {
    name: document.getElementById("productName").value,
    price: parseFloat(document.getElementById("productPrice").value),
    description: document.getElementById("productDescription").value,
    image: document.getElementById("productImage").value,
    category: document.getElementById("productCategory").value,
    stock: parseInt(document.getElementById("productStock").value),
  };

  try {
    if (editingProductId) {
      await updateDoc(doc(db, "products", editingProductId), productData);
      alert("تم تحديث المنتج بنجاح");
    } else {
      await addDoc(collection(db, "products"), productData);
      alert("تم إضافة المنتج بنجاح");
    }

    document.getElementById("productForm").reset();
    cancelEdit();
    await loadProducts();
  } catch (error) {
    console.error("Error saving product:", error);
    alert("حدث خطأ في حفظ المنتج");
  } finally {
    showLoading(false);
  }
}

function renderAdminProducts() {
  const grid = document.getElementById("adminProductsGrid");

  grid.innerHTML = products
    .map(
      (product) => `
        <div class="admin-product-card">
            <img src="${product.image || "https://via.placeholder.com/200"}" 
                 alt="${product.name}" 
                 class="admin-product-image"
                 onerror="this.src='https://via.placeholder.com/200'">
            <div class="admin-product-info">
                <h4>${product.name}</h4>
                <p><strong>الفئة:</strong> ${product.category}</p>
                <p><strong>السعر:</strong> ${product.price.toFixed(2)} جنيه</p>
                <p><strong>المخزون:</strong> ${product.stock}</p>
            </div>
            <div class="admin-product-actions">
                <button class="btn btn-edit" onclick="editProduct('${
                  product.id
                }')">
                    <i class="fas fa-edit"></i> تعديل
                </button>
                <button class="btn btn-delete" onclick="deleteProduct('${
                  product.id
                }')">
                    <i class="fas fa-trash"></i> حذف
                </button>
            </div>
        </div>
    `
    )
    .join("");
}

window.editProduct = function (productId) {
  const product = products.find((p) => p.id === productId);
  if (!product) return;

  editingProductId = productId;

  document.getElementById("productName").value = product.name;
  document.getElementById("productPrice").value = product.price;
  document.getElementById("productDescription").value = product.description;
  document.getElementById("productImage").value = product.image;
  document.getElementById("productCategory").value = product.category;
  document.getElementById("productStock").value = product.stock;

  document.getElementById("productFormTitle").textContent = "تعديل المنتج";
  document.getElementById("productSubmitBtn").innerHTML =
    '<i class="fas fa-save"></i> تحديث المنتج';
  document.getElementById("cancelEditBtn").style.display = "block";

  window.scrollTo({ top: 0, behavior: "smooth" });
};

function cancelEdit() {
  editingProductId = null;
  document.getElementById("productForm").reset();
  document.getElementById("productFormTitle").textContent = "إضافة منتج جديد";
  document.getElementById("productSubmitBtn").innerHTML =
    '<i class="fas fa-plus"></i> إضافة المنتج';
  document.getElementById("cancelEditBtn").style.display = "none";
}

window.deleteProduct = async function (productId) {
  if (!confirm("هل أنت متأكد من حذف هذا المنتج؟")) return;

  showLoading(true);

  try {
    await deleteDoc(doc(db, "products", productId));
    await loadProducts();
    alert("تم حذف المنتج بنجاح");
  } catch (error) {
    console.error("Error deleting product:", error);
    alert("حدث خطأ في حذف المنتج");
  } finally {
    showLoading(false);
  }
};

async function loadAllOrders() {
  try {
    const q = query(collection(db, "orders"), orderBy("timestamp", "desc"));
    const querySnapshot = await getDocs(q);

    allOrders = querySnapshot.docs.map((doc) => ({
      id: doc.id,
      ...doc.data(),
    }));

    renderAdminOrders();
  } catch (error) {
    console.error("Error loading all orders:", error);
  }
}

function renderAdminOrders() {
  const ordersList = document.getElementById("adminOrdersList");

  if (allOrders.length === 0) {
    ordersList.innerHTML = '<p class="empty-state">لا توجد طلبات بعد</p>';
    return;
  }

  ordersList.innerHTML = allOrders
    .map(
      (order) => `
        <div class="admin-order-card">
            <div class="admin-order-header">
                <div>
                    <p><strong>العميل:</strong> ${order.userEmail}</p>
                    <p><strong>رقم الطلب:</strong> ${order.id
                      .slice(0, 8)
                      .toUpperCase()}</p>
                    <p><strong>التاريخ:</strong> ${new Date(
                      order.timestamp
                    ).toLocaleDateString("ar-EG")}</p>
                    <p><strong>المبلغ:</strong> ${order.total.toFixed(
                      2
                    )} جنيه</p>
                </div>
                <div class="admin-order-status">
                    <button class="status-btn status-pending" onclick="updateOrderStatus('${
                      order.id
                    }', 'pending')">
                        قيد الانتظار
                    </button>
                    <button class="status-btn status-processing" onclick="updateOrderStatus('${
                      order.id
                    }', 'processing')">
                        قيد المعالجة
                    </button>
                    <button class="status-btn status-shipped" onclick="updateOrderStatus('${
                      order.id
                    }', 'shipped')">
                        تم الشحن
                    </button>
                    <button class="status-btn status-delivered" onclick="updateOrderStatus('${
                      order.id
                    }', 'delivered')">
                        تم التوصيل
                    </button>
                </div>
            </div>
            <div class="order-items">
                ${order.items
                  .map(
                    (item) => `
                    <div class="order-item">
                        <span>${item.name} × ${item.quantity}</span>
                        <span>${(item.price * item.quantity).toFixed(
                          2
                        )} جنيه</span>
                    </div>
                `
                  )
                  .join("")}
            </div>
            <div style="margin-top: 10px;">
                <span class="order-status ${getStatusClass(order.status)}">
                    الحالة الحالية: ${getStatusText(order.status)}
                </span>
            </div>
        </div>
    `
    )
    .join("");
}

window.updateOrderStatus = async function (orderId, newStatus) {
  showLoading(true);

  try {
    await updateDoc(doc(db, "orders", orderId), {
      status: newStatus,
    });

    await loadAllOrders();

    // Refresh user orders if viewing own orders
    if (currentUser) {
      await loadUserOrders(currentUser.uid);
    }

    alert("تم تحديث حالة الطلب بنجاح");
  } catch (error) {
    console.error("Error updating order:", error);
    alert("حدث خطأ في تحديث حالة الطلب");
  } finally {
    showLoading(false);
  }
};

// Utility Functions
function showPage(pageName) {
  // Update navigation
  document.querySelectorAll(".nav-link").forEach((link) => {
    link.classList.remove("active");
    if (link.getAttribute("data-page") === pageName) {
      link.classList.add("active");
    }
  });

  // Update pages
  document.querySelectorAll(".page").forEach((page) => {
    page.classList.remove("active");
  });

  const targetPage = document.getElementById(`${pageName}Page`);
  if (targetPage) {
    targetPage.classList.add("active");

    // Render page content
    if (pageName === "cart") {
      renderCart();
    } else if (pageName === "orders") {
      renderOrders();
    } else if (pageName === "admin" && isAdmin) {
      renderAdminProducts();
      renderAdminOrders();
    }
  }
}

// Make showPage global
window.showPage = showPage;

function showLoading(show) {
  loadingOverlay.style.display = show ? "flex" : "none";
}

function getStatusClass(status) {
  return `status-${status}`;
}

function getStatusText(status) {
  const statusMap = {
    pending: "قيد الانتظار",
    processing: "قيد المعالجة",
    shipped: "تم الشحن",
    delivered: "تم التوصيل",
  };
  return statusMap[status] || status;
}

function getErrorMessage(errorCode) {
  const errorMessages = {
    "auth/email-already-in-use": "البريد الإلكتروني مستخدم بالفعل",
    "auth/invalid-email": "البريد الإلكتروني غير صحيح",
    "auth/weak-password": "كلمة المرور ضعيفة (يجب أن تكون 6 أحرف على الأقل)",
    "auth/user-not-found": "المستخدم غير موجود",
    "auth/wrong-password": "كلمة المرور غير صحيحة",
    "auth/invalid-credential": "البريد الإلكتروني أو كلمة المرور غير صحيحة",
  };

  return errorMessages[errorCode] || "حدث خطأ. حاول مرة أخرى.";
}
