  // ==============================================================
  // 1. Firebase Initialization
  // ==============================================================
  const firebaseConfig = {
    apiKey: "AIzaSyCv_v6cultzZRhM3HUAfttyOA2-lDgJnB4",
    authDomain: "novaegy.firebaseapp.com",
    projectId: "novaegy",
    storageBucket: "novaegy.firebasestorage.app",
    messagingSenderId: "865997991554",
    appId: "1:865997991554:web:90a4317ff6efbefe448e9b",
  };

  if (!firebase.apps.length) {
    firebase.initializeApp(firebaseConfig);
  }
  const db = firebase.firestore();
  const auth = firebase.auth();

  // ==============================================================
  // 2. Constants & Global State
  // ==============================================================
  const APP_ID = firebaseConfig.projectId;
  const PRODUCTS_COLLECTION_PATH = `artifacts/${APP_ID}/public/data/products`;
  const LOCAL_CART_KEY = "nova_local_cart_guest";
  const ADMIN_USERS_REF = db.collection("settings").doc("admin_users");
  const FIREBASE_CARTS_COLLECTION = db.collection("carts");
  const ADMIN_UID = "Mh8yzPwCrLPeprfQb3VUQswS3Af1";

  let allLoadedProducts = [];
  let currentSort = "newest";
  let currentSearchQuery = "";
  let AUTHORIZED_ADMINS_UIDS = [];

  // DOM Elements
  const productsContainer = document.getElementById("products-container");
  const loadingSpinner = document.getElementById("loading-spinner");
  const noProductsMessage = document.getElementById("no-products");
  const cartItemsContainer = document.getElementById("cart-items-container");

  window.formatter = new Intl.NumberFormat("ar-EG", {
    style: "currency",
    currency: "EGP",
    minimumFractionDigits: 2,
  });

  // ==============================================================
  // 3. Auth & Admin Logic
  // ==============================================================

  window.fetchAuthorizedAdminsList = async function () {
    try {
      const doc = await ADMIN_USERS_REF.get();
      const data = doc.exists ? doc.data() : {};
      let uids = data.uids ? data.uids : [ADMIN_UID];
      if (uids.indexOf(ADMIN_UID) === -1) uids.push(ADMIN_UID);
      AUTHORIZED_ADMINS_UIDS = uids;
    } catch (e) {
      console.warn("Admin check failed (Guest mode).", e);
      AUTHORIZED_ADMINS_UIDS = [ADMIN_UID];
    }
  };

  function isCurrentUserAdmin(uid) {
    if (!uid) return false;
    return AUTHORIZED_ADMINS_UIDS.includes(uid);
  }

  window.updateHeaderAuth = function (user) {
    const authSection = document.getElementById("auth-section");
    const adminLinkContainer = document.getElementById("admin-link-container");

    if (adminLinkContainer) adminLinkContainer.classList.add("admin-link-hidden");
    if (!authSection) return;

    if (user) {
      const displayName = user.displayName || user.email.split("@")[0] || "عميل";
      authSection.innerHTML = `
              <button class="user-dropdown-btn" onclick="toggleUserDropdown(event)">
                  <div class="user-avatar-circle">${displayName.charAt(0)}</div>
                  <span style="font-size:0.9rem; font-weight:bold;">مرحباً، ${displayName.substring(
                    0,
                    8
                  )}</span>
                  <i class="fa-solid fa-caret-down" style="font-size:0.8rem; margin-top:2px;"></i>
              </button>
              <div class="dropdown-menu" id="userDropdown">
                  <a href="account.html"><i class="fa-solid fa-user"></i> حسابي</a>
                  <a href="#" onclick="logout()"><i class="fa-solid fa-right-from-bracket" style="color:red"></i> خروج</a>
              </div>
          `;
      if (isCurrentUserAdmin(user.uid) && adminLinkContainer) {
        adminLinkContainer.classList.remove("admin-link-hidden");
      }
    } else {
      authSection.innerHTML = `
              <a href="login.html" class="icon-box auth-icon-box" style="text-decoration:none; color:white; display:flex; flex-direction:column; align-items:center;">
                  <i class="fa-regular fa-user"></i>
                  <span>دخول / حساب</span>
              </a>
          `;
    }
  };

  window.toggleUserDropdown = function (event) {
    event.stopPropagation();
    const dropdown = document.getElementById("userDropdown");
    if (dropdown) dropdown.classList.toggle("show");
  };

  window.logout = function () {
    auth.signOut().then(() => window.location.reload());
  };

  window.addEventListener("click", function (event) {
    const dropdown = document.getElementById("userDropdown");
    const isInsideDropdown =
      dropdown && (event.target === dropdown || dropdown.contains(event.target));
    const isDropdownButton = event.target.closest(".user-dropdown-btn");
    if (
      dropdown &&
      dropdown.classList.contains("show") &&
      !isInsideDropdown &&
      !isDropdownButton
    ) {
      dropdown.classList.remove("show");
    }
  });

  // ==============================================================
  // 4. Cart Logic
  // ==============================================================

  window.getCartLocation = function () {
    const user = auth.currentUser;
    if (user)
      return { type: "firestore", ref: FIREBASE_CARTS_COLLECTION.doc(user.uid) };
    return { type: "local", key: LOCAL_CART_KEY };
  };

  function updateCartUI(cart) {
    const cartCountEl = document.getElementById("cart-count");
    const headerTotalEl = document.getElementById("headerCartTotal"); // (موجود في index.html فقط)
    const mobileTotalEl = document.getElementById("mobile-total-display"); // (موجود في cart.html فقط)

    const cartCount = cart.reduce((total, item) => total + item.quantity, 0);
    const cartTotal = cart.reduce(
      (total, item) => total + item.price * item.quantity,
      0
    );

    if (cartCountEl) cartCountEl.textContent = cartCount;
    if (headerTotalEl)
      headerTotalEl.textContent = window.formatter.format(cartTotal);

    // تحديث الشريط السفلي في الموبايل
    if (mobileTotalEl)
      mobileTotalEl.textContent = window.formatter.format(cartTotal);
    const mobileBar = document.getElementById("mobile-checkout-bar");
    if (mobileBar) {
      if (cartTotal > 0 && window.innerWidth <= 768) {
        mobileBar.style.display = "flex";
      } else {
        mobileBar.style.display = "none";
      }
    }

    // إعادة رسم صفحة العربة إذا كنا فيها
    if (document.getElementById("cart-items-container")) {
      window.renderCartPage(cart);
    }
  }

  window.loadCart = async function () {
    const location = window.getCartLocation();
    let cart = [];

    if (location.type === "local") {
      const cartJson = localStorage.getItem(location.key);
      cart = cartJson ? JSON.parse(cartJson) : [];
    } else {
      try {
        const doc = await location.ref.get();
        cart = doc.exists ? doc.data().items : [];
      } catch (e) {
        cart = [];
      }
    }
    updateCartUI(cart);
    return cart;
  };

  function saveCart(cart) {
    const location = window.getCartLocation();
    if (location.type === "local") {
      localStorage.setItem(location.key, JSON.stringify(cart));
    } else {
      location.ref
        .set(
          {
            items: cart,
            lastUpdated: firebase.firestore.FieldValue.serverTimestamp(),
          },
          { merge: true }
        )
        .catch((e) => console.error("Failed to save cart:", e));
    }
    updateCartUI(cart);
  }

  async function mergeGuestCart(userUid) {
    const guestCartJson = localStorage.getItem(LOCAL_CART_KEY);
    const guestCart = guestCartJson ? JSON.parse(guestCartJson) : [];
    if (guestCart.length === 0) return;

    const userCartRef = FIREBASE_CARTS_COLLECTION.doc(userUid);
    try {
      const doc = await userCartRef.get();
      let firebaseCart = doc.exists ? doc.data().items : [];
      const combinedCart = [...firebaseCart];
      guestCart.forEach((guestItem) => {
        const existing = combinedCart.find((item) => item.id === guestItem.id);
        if (existing) existing.quantity += guestItem.quantity;
        else combinedCart.push(guestItem);
      });
      await userCartRef.set(
        {
          items: combinedCart,
          lastUpdated: firebase.firestore.FieldValue.serverTimestamp(),
        },
        { merge: true }
      );
      localStorage.removeItem(LOCAL_CART_KEY);
    } catch (e) {
      console.error("Merge failed:", e);
    }
  }

  window.addToCart = async function (itemId, itemName, newQuantity = null) {
    let cart = await window.loadCart();
    const existingIndex = cart.findIndex((item) => item.id === itemId);

    if (newQuantity !== null) newQuantity = parseInt(newQuantity, 10);

    if (existingIndex !== -1) {
      if (newQuantity === 0 || newQuantity < 0) {
        cart.splice(existingIndex, 1);
      } else if (newQuantity > 0) {
        cart[existingIndex].quantity = newQuantity;
      } else if (newQuantity === null) {
        cart[existingIndex].quantity += 1;
      }
    } else if (newQuantity === null || newQuantity > 0) {
      // إضافة جديدة: تأكد من جلب السعر
      let price = 0;
      let imageUrl = "";

      // محاولة البحث في المنتجات المحملة (في index.html)
      if (allLoadedProducts.length > 0) {
        const p = allLoadedProducts.find((x) => x.id === itemId);
        if (p) {
          price = p.discountPrice || p.price;
          imageUrl = p.imageUrl;
        }
      }

      // إذا لم نجد المنتج في allLoadedProducts (مثلاً نحن في صفحة cart.html)،
      // السعر سيظل 0 إذا لم يتم تمريره.
      // *تحسين:* يمكن إضافة السعر كوسيط للدالة في المستقبل، ولكن حالياً نعتمد على أن الإضافة تتم من المتجر.

      cart.push({
        id: itemId,
        name: itemName,
        quantity: newQuantity || 1,
        price: price,
        imageUrl: imageUrl,
      });
    }

    saveCart(cart);
    if (newQuantity === null) window.showToast("✅ تم تحديث السلة");
  };

  window.handleCartIconClick = function () {
    window.location.href = "cart.html";
  };
  window.handleProceedToCheckout = function () {
    const user = auth.currentUser;
    if (user) window.location.href = "checkout.html";
    else {
      localStorage.setItem("redirect_after_login", "checkout.html");
      window.showToast("⚠️ يجب تسجيل الدخول أولاً", "error");
      window.location.href = "login.html";
    }
  };
  window.clearCart = async function () {
    if (confirm("هل أنت متأكد من إفراغ السلة؟")) {
      const location = window.getCartLocation();
      if (location.type === "local") localStorage.removeItem(location.key);
      else await location.ref.set({ items: [] });
      window.loadCart();
    }
  };

  // ==============================================================
  // 5. Page Renderers
  // ==============================================================

  // --- Cart Page Renderer ---
  window.renderCartPage = function (cart) {
    const container = document.getElementById("cart-items-container");
    if (!container) return;

    const loadingMsg = document.getElementById("loading-cart-message");
    const emptyMsg = document.getElementById("empty-cart-message");
    const clearBtn = document.getElementById("clear-cart-btn");
    const subTotalEl = document.getElementById("summary-subtotal");
    const totalEl = document.getElementById("summary-total");
    const checkoutBtn = document.getElementById("checkout-link");

    if (loadingMsg) loadingMsg.classList.add("hidden");

    if (cart.length === 0) {
      if (emptyMsg) emptyMsg.classList.remove("hidden");
      if (clearBtn) clearBtn.style.display = "none";
      if (subTotalEl) subTotalEl.textContent = window.formatter.format(0);
      if (totalEl) totalEl.textContent = window.formatter.format(0);
      if (checkoutBtn) {
        checkoutBtn.classList.add("disabled:opacity-50");
        checkoutBtn.onclick = null;
      }
      container.innerHTML = "";
      return;
    }

    if (emptyMsg) emptyMsg.classList.add("hidden");
    if (clearBtn) clearBtn.style.display = "flex";

    let subTotal = 0;
    container.innerHTML = "";

    cart.forEach((item) => {
      const price = item.price || 0;
      const total = price * item.quantity;
      subTotal += total;

      let imageHtml = item.imageUrl
        ? `<img src="${item.imageUrl}" alt="${item.name}" class="w-20 h-20 md:w-24 md:h-24 object-cover rounded-lg border border-zinc-700 flex-shrink-0">`
        : `<div class="w-20 h-20 md:w-24 md:h-24 bg-zinc-700 rounded-lg flex items-center justify-center text-orange-500 text-3xl border border-zinc-700 flex-shrink-0"><i class="fa-solid fa-image"></i></div>`;

      const html = `
              <div class="bg-zinc-800 p-4 rounded-xl flex flex-wrap md:flex-nowrap items-center gap-4 border-l-4 border-zinc-900 hover:border-orange-500 transition shadow-lg mb-4">
                  ${imageHtml}
                  <div class="flex-grow min-w-[140px]">
                      <h4 class="font-bold text-white text-lg leading-tight">${
                        item.name
                      }</h4>
                      <p class="text-sm text-gray-400">${window.formatter.format(
                        price
                      )}</p>
                  </div>
                  <div class="flex items-center gap-3 bg-zinc-900/50 rounded-lg p-1 border border-zinc-700">
                      <button onclick="addToCart('${item.id}', null, ${
        item.quantity - 1
      })" class="w-8 h-8 flex items-center justify-center text-gray-400 hover:text-white hover:bg-zinc-700 rounded transition"><i class="fa-solid fa-minus"></i></button>
                      <span class="font-bold text-white w-8 text-center">${
                        item.quantity
                      }</span>
                      <button onclick="addToCart('${item.id}', null, ${
        item.quantity + 1
      })" class="w-8 h-8 flex items-center justify-center text-orange-500 hover:text-white hover:bg-orange-600 rounded transition"><i class="fa-solid fa-plus"></i></button>
                  </div>
                  <div class="text-right min-w-[90px]">
                      <span class="font-bold text-lg text-yellow-400 block">${window.formatter.format(
                        total
                      )}</span>
                  </div>
                  <button onclick="addToCart('${
                    item.id
                  }', null, 0)" class="text-gray-500 hover:text-red-500 p-2 transition rounded-full hover:bg-zinc-700/50"><i class="fa-solid fa-trash-can text-lg"></i></button>
              </div>
          `;
      container.insertAdjacentHTML("beforeend", html);
    });

    const formattedTotal = window.formatter.format(subTotal);
    if (subTotalEl) subTotalEl.textContent = formattedTotal;
    if (totalEl) totalEl.textContent = formattedTotal;

    if (checkoutBtn) {
      checkoutBtn.classList.remove("disabled:opacity-50");
      checkoutBtn.onclick = window.handleProceedToCheckout;
    }
  };

  // --- Store Page Renderer ---
  window.loadProducts = async function () {
    if (!productsContainer) return;
    // ... (rest of loadProducts same as before)
    productsContainer.innerHTML =
      '<p class="text-gray-500 text-center col-span-full">جاري تحميل المنتجات...</p>';
    if (loadingSpinner) loadingSpinner.classList.remove("hidden");
    if (noProductsMessage) noProductsMessage.classList.add("hidden");

    try {
      const snapshot = await db
        .collection(PRODUCTS_COLLECTION_PATH)
        .orderBy("createdAt", "desc")
        .limit(50)
        .get();
      if (loadingSpinner) loadingSpinner.classList.add("hidden");

      if (snapshot.empty) {
        productsContainer.innerHTML = "";
        if (noProductsMessage) noProductsMessage.classList.remove("hidden");
        return;
      }

      allLoadedProducts = snapshot.docs
        .map((doc) => {
          const data = doc.data();
          return {
            id: doc.id,
            ...data,
            price: data.price || 0,
            discountPrice: data.discountPrice || null,
          };
        })
        .filter((p) => p.stock > 0);

      window.filterAndSortProducts();
    } catch (error) {
      console.error("Error loading products:", error);
      if (loadingSpinner) loadingSpinner.classList.add("hidden");
      productsContainer.innerHTML = `<p class="text-red-500 text-center col-span-full">❌ فشل تحميل المنتجات.</p>`;
    }
  };

  window.filterAndSortProducts = function () {
    if (!productsContainer) return;
    let filtered = [...allLoadedProducts];
    const query = currentSearchQuery.toLowerCase().trim();
    if (query)
      filtered = filtered.filter((p) => p.name.toLowerCase().includes(query));

    if (currentSort === "price_asc")
      filtered.sort(
        (a, b) => (a.discountPrice || a.price) - (b.discountPrice || b.price)
      );
    else if (currentSort === "price_desc")
      filtered.sort(
        (a, b) => (b.discountPrice || b.price) - (a.discountPrice || a.price)
      );
    else
      filtered.sort(
        (a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0)
      );

    productsContainer.innerHTML = "";
    filtered.forEach((product) => {
      productsContainer.insertAdjacentHTML(
        "beforeend",
        renderProductCard(product)
      );
    });
  };

  // ابحث عن هذه الدالة واستبدلها بالكامل
function renderProductCard(product) {
    const isDiscounted =
        product.discountPrice && product.discountPrice < product.price;
    const finalPrice = isDiscounted ? product.discountPrice : product.price;
    const saleBadge = isDiscounted
        ? `<span class="absolute top-2 left-2 bg-red-600 text-white text-xs font-bold px-3 py-1 rounded-full shadow-lg z-10">SALE</span>`
        : "";

    // 1. استخدام رابط (<a>) لصفحة تفاصيل المنتج وتمرير ID المنتج كـ Query Parameter
    return `
        <a href="product_details.html?id=${product.id}" class="product-card relative bg-zinc-800 rounded-xl overflow-hidden shadow-lg hover:shadow-2xl transition border border-zinc-700">
            ${saleBadge}
            <div class="h-48 bg-white/5 flex items-center justify-center overflow-hidden">
                <img src="${product.imageUrl}" class="object-cover w-full h-full" loading="lazy" alt="${product.name}">
            </div>
            <div class="p-4">
                <h3 class="text-lg font-bold text-white mb-2">${product.name}</h3>
                <div class="flex justify-between items-center mb-3">
                    <div class="text-xl font-bold text-orange-500">${window.formatter.format(
                        finalPrice
                    )}</div>
                    ${
                        isDiscounted
                            ? `<div class="text-sm text-gray-400 line-through">${window.formatter.format(
                                  product.price
                              )}</div>`
                            : ""
                    }
                </div>
                <button class="w-full bg-orange-600 hover:bg-orange-700 text-white font-bold py-2 px-4 rounded transition"
                    onclick="event.stopPropagation(); event.preventDefault(); addToCart('${product.id}', '${
                    product.name
                }', null);">
                    <i class="fa-solid fa-cart-plus ml-2"></i> أضف للسلة
                </button>
            </div>
        </a>
    `;
}
  window.handleSearch = (q) => {
    currentSearchQuery = q;
    window.filterAndSortProducts();
  };
  window.handleSort = (s) => {
    currentSort = s;
    window.filterAndSortProducts();
  };

  // ==============================================================
  // 6. Initialization & Utils
  // ==============================================================

  window.showToast = function (msg, type = "success") {
    const c = document.getElementById("toast-container");
    if (!c) return;
    const t = document.createElement("div");
    t.className = `toast ${type} bg-green-600 text-white px-6 py-3 rounded shadow-lg mb-2`;
    t.textContent = msg;
    c.appendChild(t);
    setTimeout(() => t.classList.add("show"), 50);
    setTimeout(() => {
      t.classList.remove("show");
      t.addEventListener("transitionend", () => t.remove());
    }, 4000);
  };

  window.initCartPage = function () {
    window.loadCart();
  };

  document.addEventListener("DOMContentLoaded", async () => {
    await window.fetchAuthorizedAdminsList();

    auth.onAuthStateChanged(async (user) => {
      window.updateHeaderAuth(user);
      if (user) await mergeGuestCart(user.uid);
      await window.loadCart();
    });

    if (productsContainer) {
      await window.loadProducts();
    }
    
  });
  // مثال لما يجب أن يكون عليه الكود في store.js
  function updateAuthUI(user) {
      const authSection = document.getElementById('auth-section');
      
      if (user) {
          // المستخدم مسجل دخول -> اعرض زر القائمة المنسدلة
          authSection.innerHTML = `
              <button onclick="toggleDropdown()" class="user-dropdown-btn">
                  <i class="fa-solid fa-user-circle text-2xl text-orange-500"></i>
                  <span class="text-xs mt-1">${user.email ? user.email.split('@')[0] : 'حسابي'}</span>
              </button>
              <div id="user-dropdown" class="dropdown-menu">
                  <a href="account.html"><i class="fa-solid fa-user-pen"></i> الملف الشخصي</a>
                  <a href="orders.html"><i class="fa-solid fa-box-open"></i> </a>
                  <a href="#" onclick="handleLogout()"><i class="fa-solid fa-right-from-bracket text-red-400"></i> تسجيل خروج</a>
              </div>
          `;
      } else {
          // غير مسجل -> اعرض رابط الدخول
          authSection.innerHTML = `
              <a href="login.html" style="text-decoration:none; color:white; text-align:center;">
                  <i class="fa-regular fa-user text-xl"></i><br><span>حسابي</span>
              </a>
          `;
      }
  }