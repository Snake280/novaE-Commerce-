// === 0. Toast Notification System ===
function showToast(message, type = "success") {
  const container = document.getElementById("toast-container");
  const toast = document.createElement("div");
  toast.className = `toast ${type}`;
  toast.textContent = message;

  container.appendChild(toast);

  // Show animation
  setTimeout(() => {
    toast.classList.add("show");
  }, 50);

  // Hide and remove after 5 seconds
  setTimeout(() => {
    toast.classList.remove("show");
    // FIX: Check if parent still exists before attempting to remove child
    if (container.contains(toast)) {
      toast.addEventListener("transitionend", () => {
        if (container.contains(toast)) {
          container.removeChild(toast);
        }
      });
    }
  }, 5000);
}

// === 1. Firebase Initialization and Configuration ===
const firebaseConfig = {
  apiKey: "AIzaSyCv_v6cultzZRhM3HUAfttyOA2-lDgJnB4",
  authDomain: "novaegy.firebaseapp.com",
  projectId: "novaegy",
  storageBucket: "novaegy.firebasestorage.app",
  messagingSenderId: "865997991554",
  appId: "1:865997991554:web:90a4317ff6efbefe448e9b",
};
firebase.initializeApp(firebaseConfig);
const db = firebase.firestore();
const auth = firebase.auth();

// ** Admin Paths and Constants **
const ADMIN_UID = "Mh8yzPwCrLPeprfQb3VUQswS3Af1"; // المدير الرئيسي UID
const APP_ID =
  typeof __app_id !== "undefined" ? __app_id : firebaseConfig.projectId;
const PUBLIC_DATA_ROOT = `artifacts/${APP_ID}/public/data`;
const SETTINGS_REF = db.collection("settings").doc("store_status"); // Global settings path
const HISTORY_COLLECTION = db.collection(`${PUBLIC_DATA_ROOT}/history`); // History collection
const ADMIN_USERS_REF = db.collection("settings").doc("admin_users"); // Admin users list ref
const SHIPPING_RATES_REF = db.collection("settings").doc("shipping_rates"); // Shipping rates ref
const COUNTERS_REF = db.collection("settings").doc("counters"); // Counters reference for sequential IDs
const PAYMENT_SETTINGS_REF = db.collection("settings").doc("payment_methods"); // NEW: Payment settings ref

// Cached data for autocompletion and lookups
let allProducts = [];
let allCustomers = new Map();
let allCoupons = new Map();
let globalItemIdCounter = 0;
let isStoreMaintenance = false;
let paymentSettings = {}; // NEW: Cache for payment details
let lastProductDoc = null; // For Pagination
let lastOrderDoc = null; // For Pagination

let currentModule = "products";
let authorizedAdmins = [];
let adminDetailsMap = new Map();

// Shipping Rates and Cities Data (Mock Data for Egypt)
const GOVERNORATES_AND_CITIES = {
  القاهرة: {
    rate: 50,
    cities: [
      "القاهرة الجديدة",
      "مدينة نصر",
      "المعادي",
      "مصر الجديدة",
      "الزمالك",
      "شبرا",
      "وسط البلد",
      "حلوان",
      "عين شمس",
      "المرج",
      "الخصوص",
      "مدينتي",
      "الرحاب",
      "الشروق",
      "بدر",
      "15 مايو",
      "أخرى",
    ],
  },
  الجيزة: {
    rate: 50,
    cities: [
      "6 أكتوبر",
      "الشيخ زايد",
      "المهندسين",
      "الهرم",
      "فيصل",
      "الدقي",
      "العجوزة",
      "إمبابة",
      "بولاق الدكرور",
      "أوسيم",
      "الحوامدية",
      "منشأة القناطر",
      "الصف",
      "أطفيح",
      "البدرشين",
      "أخرى",
    ],
  },
  الاسكندرية: {
    rate: 50,
    cities: [
      "سيدي جابر",
      "الرمل",
      "المنتزه",
      "سموحة",
      "العجمي",
      "العطارين",
      "المنشية",
      "برج العرب",
      "كفر عبده",
      "لوران",
      "باكوس",
      "أبو قير",
      "العامرية",
      "أخرى",
    ],
  },
  القليوبية: {
    rate: 75,
    cities: [
      "بنها",
      "شبرا الخيمة",
      "قليوب",
      "طوخ",
      "كفر شكر",
      "قها",
      "الخانكة",
      "العبور",
      "شبين القناطر",
      "الخصوص",
      "أخرى",
    ],
  },
  المنوفية: {
    rate: 75,
    cities: [
      "شبين الكوم",
      "مدينة السادات",
      "منوف",
      "أشمون",
      "سرس الليان",
      "الباجور",
      "قويسنا",
      "تلا",
      "بركة السبع",
      "أخرى",
    ],
  },
  الشرقية: {
    rate: 75,
    cities: [
      "الزقازيق",
      "بلبيس",
      "العاشر من رمضان",
      "فاقوس",
      "ههيا",
      "أبو كبير",
      "مشتول السوق",
      "ديرب نجم",
      "منيا القمح",
      "الإبراهيمية",
      "أخرى",
    ],
  },
  الغربية: {
    rate: 75,
    cities: [
      "طنطا",
      "المحلة الكبرى",
      "كفر الزيات",
      "زفتى",
      "سمنود",
      "السنطة",
      "قطور",
      "بسيون",
      "أخرى",
    ],
  },
  "كفر الشيخ": {
    rate: 75,
    cities: [
      "كفر الشيخ",
      "دسوق",
      "بلطيم",
      "مطوبس",
      "فوه",
      "بيلا",
      "الحامول",
      "قلين",
      "الرياض",
      "أخرى",
    ],
  },
  البحيرة: {
    rate: 75,
    cities: [
      "دمنهور",
      "كفر الدوار",
      "رشيد",
      "إيتاي البارود",
      "أبو حمص",
      "الدلنجات",
      "حوش عيسى",
      "المحمودية",
      "أبو المطامير",
      "كوم حمادة",
      "النوبارية",
      "وادي النطرون",
      "أخرى",
    ],
  },
  دمياط: {
    rate: 75,
    cities: [
      "دمياط",
      "دمياط الجديدة",
      "رأس البر",
      "فارسكور",
      "كفر سعد",
      "الزرقا",
      "السرو",
      "ميت أبو غالب",
      "أخرى",
    ],
  },
  الدقهلية: {
    rate: 75,
    cities: [
      "المنصورة",
      "ميت غمر",
      "طلخا",
      "شربين",
      "دكرنس",
      "السنبلاوين",
      "المنزلة",
      "بلقاس",
      "أجا",
      "المطرية",
      "جمصة",
      "أخرى",
    ],
  },
  الإسماعيلية: {
    rate: 75,
    cities: [
      "الإسماعيلية",
      "فايد",
      "التل الكبير",
      "أبو صوير",
      "القنطرة غرب",
      "القنطرة شرق",
      "أخرى",
    ],
  },
  بورسعيد: {
    rate: 75,
    cities: [
      "بورفؤاد",
      "الشرق",
      "الزهور",
      "العرب",
      "المناخ",
      "حي الضواحي",
      "أخرى",
    ],
  },
  السويس: {
    rate: 60,
    cities: ["السويس", "عتاقة", "فيصل", "الجناين", "الأربعين", "أخرى"],
  },
  الفيوم: {
    rate: 100,
    cities: [
      "الفيوم",
      "سنورس",
      "طامية",
      "إطسا",
      "يوسف الصديق",
      "إبشواي",
      "أخرى",
    ],
  },
  "بني سويف": {
    rate: 100,
    cities: [
      "بني سويف",
      "الواسطى",
      "ببا",
      "الفشن",
      "سمسطا",
      "إهناسيا",
      "ناصر",
      "أخرى",
    ],
  },
  المنيا: {
    rate: 100,
    cities: [
      "المنيا",
      "ملوي",
      "سمالوط",
      "أبو قرقاص",
      "مغاغة",
      "بني مزار",
      "مطاي",
      "دير مواس",
      "العدوة",
      "أخرى",
    ],
  },
  أسيوط: {
    rate: 100,
    cities: [
      "أسيوط",
      "منفلوط",
      "أبنوب",
      "ديروط",
      "القوصية",
      "ساحل سليم",
      "البداري",
      "أبو تيج",
      "صدفا",
      "الغنايم",
      "أخرى",
    ],
  },
  سوهاج: {
    rate: 100,
    cities: [
      "سوهاج",
      "أخميم",
      "جرجا",
      "طما",
      "دار السلام",
      "البلينا",
      "المراغة",
      "جهينة",
      "ساقلتة",
      "المنشأة",
      "أخرى",
    ],
  },
  قنا: {
    rate: 100,
    cities: [
      "قنا",
      "نجع حمادي",
      "قوص",
      "دشنا",
      "فرشوط",
      "الوقف",
      "نقادة",
      "أبو تشت",
      "قفط",
      "أخرى",
    ],
  },
  الأقصر: {
    rate: 100,
    cities: [
      "الأقصر",
      "الكرنك",
      "أرمنت",
      "إسنا",
      "القرنة",
      "الطود",
      "البياضية",
      "أخرى",
    ],
  },
  أسوان: {
    rate: 100,
    cities: [
      "أسوان",
      "كوم أمبو",
      "إدفو",
      "أبو سمبل",
      "دراو",
      "نصر النوبة",
      "كلابشة",
      "أخرى",
    ],
  },
  "البحر الأحمر": {
    rate: 120,
    cities: [
      "الغردقة",
      "سفاجا",
      "مرسى علم",
      "القصير",
      "رأس غارب",
      "حلايب وشلاتين",
      "أخرى",
    ],
  },
  "الوادي الجديد": {
    rate: 150,
    cities: [
      "الخارجة",
      "الداخلة",
      "الفرافرة",
      "باريس",
      "بلاط",
      "شرق العوينات",
      "أخرى",
    ],
  },
  مطروح: {
    rate: 120,
    cities: [
      "مرسى مطروح",
      "واحة سيوة",
      "العلمين",
      "الضبعة",
      "السلوم",
      "براني",
      "أخرى",
    ],
  },
  "شمال سيناء": {
    rate: 120,
    cities: [
      "العريش",
      "الشيخ زويد",
      "رفح",
      "بئر العبد",
      "الحسنة",
      "نخل",
      "أخرى",
    ],
  },
  "جنوب سيناء": {
    rate: 120,
    cities: [
      "شرم الشيخ",
      "دهب",
      "نويبع",
      "طابا",
      "سانت كاترين",
      "رأس سدر",
      "الطور",
      "أخرى",
    ],
  },
  أخرى: {
    rate: 60,
    cities: ["مناطق ريفية أخرى", "مواقع نائية", "خارج المحافظات الرئيسية"],
  },
};

const GOVERNORATES = Object.keys(GOVERNORATES_AND_CITIES).filter(
  (g) => g !== "أخرى"
);

function getShippingCost(governorate) {
  // Get rate from the local GOVERNORATES_AND_CITIES, which is kept in sync with Firestore
  return (
    GOVERNORATES_AND_CITIES[governorate]?.rate ||
    GOVERNORATES_AND_CITIES["أخرى"].rate
  );
}

/**
 * Utility function to generate sequential ID (e.g., INV-0001) using Firebase Transactions.
 * @param {string} counterKey - The field name in the 'counters' document (e.g., 'invoiceCounter' or 'productCounter').
 * @param {string} prefix - The prefix for the ID (e.g., 'INV-' or 'PROD-').
 * @returns {Promise<string>} - The new sequential ID.
 */
async function getNextSequentialId(counterKey, prefix) {
  const leadingZeros = 4; // INV-0001, PROD-0001
  try {
    const newId = await db.runTransaction(async (transaction) => {
      const counterDoc = await transaction.get(COUNTERS_REF);
      const currentCount = counterDoc.data()?.[counterKey] || 0;
      const newCount = currentCount + 1;

      transaction.set(
        COUNTERS_REF,
        { [counterKey]: newCount },
        { merge: true }
      );

      const paddedCount = String(newCount).padStart(leadingZeros, "0");
      return prefix + paddedCount;
    });
    return newId;
  } catch (e) {
    console.error("Transaction failed to get sequential ID:", e);
    showToast(`فشل في إنشاء رقم تسلسلي لـ ${prefix}.`, "error");
    throw new Error("Failed to generate sequential ID.");
  }
}

/**
 * NEW: Loads payment settings from Firestore
 */
async function loadPaymentSettings() {
  try {
    const doc = await PAYMENT_SETTINGS_REF.get();
    paymentSettings = doc.exists
      ? doc.data()
      : {
          VodafoneCash: "010XXXXXXXX",
          InstaPay: "yourname@instapay",
          BankTransfer: "أضف تفاصيل التحويل البنكي هنا...",
        };
  } catch (error) {
    console.error("Error loading payment settings:", error);
    // Fallback to default in case of error
    paymentSettings = {
      VodafoneCash: "010XXXXXXXX",
      InstaPay: "yourname@instapay",
      BankTransfer: "أضف تفاصيل التحويل البنكي هنا...",
    };
  }
}

/**
 * NEW: Loads shipping rates from Firestore and updates the local GOVERNORATES_AND_CITIES object.
 */
async function loadShippingRatesFromFirestore() {
  try {
    const shippingDoc = await SHIPPING_RATES_REF.get();
    if (shippingDoc.exists) {
      const storedRates = shippingDoc.data();
      // تحديث الأسعار المحلية بالبيانات المخزنة
      Object.keys(storedRates).forEach((governorate) => {
        if (GOVERNORATES_AND_CITIES[governorate]) {
          GOVERNORATES_AND_CITIES[governorate].rate = storedRates[governorate];
        }
      });
    }
  } catch (error) {
    console.error("Error loading shipping rates from Firestore:", error);
  }
}

/**
 * NEW: Fetches all coupons for client-side validation and caching
 */
async function fetchAllCouponsForLookup() {
  try {
    const snapshot = await db.collection(`${PUBLIC_DATA_ROOT}/coupons`).get();
    allCoupons.clear();
    snapshot.forEach((doc) => {
      const data = doc.data();
      allCoupons.set(data.code, {
        id: doc.id,
        discount: data.discount,
        type: data.type, // 'percentage' or 'fixed'
        expiryDate: data.expiryDate, // YYYY-MM-DD string
      });
    });
    if (currentModule === "coupons") {
      loadCouponsTable();
    }
  } catch (error) {
    console.error("Failed to fetch coupons for lookup:", error);
  }
}

// Helper function to fetch all product names/IDs for autocompletion
async function fetchAllProductsForAutocomplete() {
  try {
    const snapshot = await db.collection(`${PUBLIC_DATA_ROOT}/products`).get();
    allProducts = snapshot.docs.map((doc) => ({
      id: doc.id,
      seqId: doc.data().seqId, // NEW: Load sequential ID
      name: doc.data().name,
      // Use discount price if available, otherwise use original price
      price: doc.data().discountPrice || doc.data().price,
      originalPrice: doc.data().price,
    }));
  } catch (error) {
    console.error("Failed to fetch products for autocomplete:", error);
  }
}

// Helper function to fetch all customer data for lookup (UID -> Name/Email)
async function fetchAllCustomersForLookup() {
  try {
    // NOTE: This requires the following rule in Firestore Security Rules:
    // match /artifacts/{appId}/public/data/customers/{customerId} { allow read: if true; ... }
    const snapshot = await db.collection(`${PUBLIC_DATA_ROOT}/customers`).get();
    allCustomers.clear();
    snapshot.forEach((doc) => {
      allCustomers.set(doc.id, {
        email: doc.data().email || "",
        name: doc.data().fullName || doc.data().phone || "",
        phone: doc.data().phone || "",
        address: doc.data().address || "",
        governorate: doc.data().governorate || "أخرى", // NEW: Store governorate
        city: doc.data().city || "", // NEW: Store city/district
        uid: doc.id,
      });
    });
  } catch (error) {
    console.error("Failed to fetch customers for lookup:", error);
  }
}

// NEW: Fetch Admin UIDs
async function fetchAuthorizedAdmins() {
  try {
    // NOTE: This requires the following rule in Firestore Security Rules:
    // match /settings/admin_users { allow read: if isAdmin(); }
    const doc = await ADMIN_USERS_REF.get();
    const data = doc.exists ? doc.data() : {};

    // Update the array of authorized UIDs
    authorizedAdmins = data.uids ? data.uids : [ADMIN_UID];
    // Ensure the primary admin is always in the list for initial access
    if (authorizedAdmins.indexOf(ADMIN_UID) === -1) {
      authorizedAdmins.push(ADMIN_UID);
    }

    // Update the map of admin details (UID -> Name)
    adminDetailsMap.clear();
    if (data.details) {
      Object.entries(data.details).forEach(([uid, detail]) => {
        adminDetailsMap.set(uid, detail.name);
      });
    }
    // Ensure the primary admin has a name if not set
    if (!adminDetailsMap.has(ADMIN_UID)) {
      adminDetailsMap.set(ADMIN_UID, "المدير الرئيسي");
    }
  } catch (e) {
    // If fetch fails (e.g., permissions error on 'settings'), assume only the primary ADMIN_UID is allowed
    console.warn(
      "Could not fetch admin list. Falling back to default ADMIN_UID.",
      e
    );
    authorizedAdmins = [ADMIN_UID];
    adminDetailsMap.set(ADMIN_UID, "المدير الرئيسي");
  }
}

// Utility to get the current admin's name for display
function getCurrentAdminName() {
  const currentUid = auth.currentUser?.uid;
  if (currentUid && adminDetailsMap.has(currentUid)) {
    return adminDetailsMap.get(currentUid);
  }
  return "مشرف";
}

// === 2. Access Control and Maintenance ===

// NEW: Check and update maintenance status in UI
async function checkMaintenanceStatus() {
  try {
    // NOTE: This requires the following rule in Firestore Security Rules:
    // match /settings/store_status { allow read: if isAdmin(); }
    const doc = await SETTINGS_REF.get();
    const status = doc.exists ? doc.data().isMaintenance : false;
    isStoreMaintenance = status;
    updateMaintenanceUI(status);
  } catch (e) {
    console.warn("Could not fetch maintenance status (assuming active):", e);
    isStoreMaintenance = false;
    updateMaintenanceUI(false);
  }
}

// NEW: Update the toggle button and status text
function updateMaintenanceUI(isMaintenance) {
  const toggleBtn = document.getElementById("maintenance-toggle-btn");
  const statusSpan = document.getElementById("maintenance-status");

  if (isStoreMaintenance) {
    statusSpan.textContent = "في صيانة";
    statusSpan.classList.remove("text-green-500");
    statusSpan.classList.add("text-red-500");
    toggleBtn.textContent = "تفعيل وضع النشط";
  } else {
    statusSpan.textContent = "نشط";
    statusSpan.classList.remove("text-red-500");
    statusSpan.classList.add("text-green-500");
    toggleBtn.textContent = "تفعيل وضع الصيانة";
  }
}

// NEW: Toggle maintenance mode logic
async function toggleMaintenanceMode() {
  if (
    !confirm(
      `هل أنت متأكد من تغيير حالة المتجر إلى: ${
        isStoreMaintenance ? "نشط" : "في صيانة"
      }؟`
    )
  ) {
    return;
  }
  const newStatus = !isStoreMaintenance;
  try {
    // NOTE: This requires the following rule in Firestore Security Rules:
    // match /settings/store_status { allow write: if isAdmin(); }
    await SETTINGS_REF.set({ isMaintenance: newStatus }, { merge: true });
    isStoreMaintenance = newStatus;
    updateMaintenanceUI(newStatus);
    logAction(
      "System",
      `تم تغيير حالة المتجر إلى: ${newStatus ? "صيانة" : "نشط"}`
    ); // Log system action
    showToast(
      `تم تغيير حالة المتجر إلى: ${newStatus ? "صيانة" : "نشط"}`,
      "success"
    );
  } catch (error) {
    console.error("Error toggling maintenance mode:", error);
    showToast("خطأ في تغيير حالة المتجر. تحقق من صلاحيات Firebase.", "error");
  }
}

function checkAdminAccess() {
  auth.onAuthStateChanged(async (user) => {
    // Made async to await fetchAuthorizedAdmins
    const adminPanel = document.getElementById("admin-panel");

    if (user) {
      // Fetch admins list before checking access
      await fetchAuthorizedAdmins();

      // Check if user is in the authorized list
      const isAuthorized = authorizedAdmins.includes(user.uid);

      if (isAuthorized) {
        // FIX: If logged in as admin, redirect from login page to admin page
        const lastPage = localStorage.getItem("lastAdminPage") || "admin.html";
        if (window.location.pathname.includes("login.html")) {
          window.location.href = "admin.html";
          return;
        }

        renderAdminLayout(adminPanel);
        await loadShippingRatesFromFirestore(); // Load actual rates first
        await loadPaymentSettings(); // NEW: Load payment settings
        fetchAllProductsForAutocomplete(); // Pre-load data
        fetchAllCustomersForLookup(); // Pre-load data
        fetchAllCouponsForLookup(); // NEW: Pre-load coupon data

        // Initialize Modal listeners and content once access is granted
        initializeModalDependencies();
        checkMaintenanceStatus(); // Check and load status

        // FIX: Read and redirect to the last visited module
        const lastModule =
          localStorage.getItem("lastAdminModule") || "products";
        loadModule(lastModule);
      } else {
        // User is logged in but not authorized
        adminPanel.innerHTML = `
                    <div class="p-8 text-center mt-20 bg-zinc-800 mx-auto max-w-lg rounded-xl shadow-2xl">
                        <i class="fa-solid fa-user-lock text-5xl text-red-500"></i>
                        <h2 class="text-3xl font-bold mt-4 text-white">وصول محظور</h2>
                        <p class="mt-4 text-gray-400">لقد سجلت دخولك كـ ${user.uid.substring(
                          0,
                          8
                        )}...، ولكن هذا الحساب غير مصرح له بالدخول كمدير.</p>
                        <button onclick="auth.signOut()" class="mt-6 btn-secondary p-3 rounded-lg hover:bg-red-600 transition">تسجيل الخروج</button>
                    </div>
                `;
      }
    } else {
      // User is logged out

      // FIX: If not logged in, force redirect to login page immediately (if not already there)
      if (!window.location.pathname.includes("login.html")) {
        // Store the current admin page before redirecting to login
        localStorage.setItem("lastAdminPage", window.location.pathname);
        window.location.href = "login.html";
        return;
      }

      // If we are already on the login page and logged out, show the login form
      adminPanel.innerHTML = `
                <div class="p-8 text-center mt-20 bg-zinc-800 mx-auto max-w-lg rounded-xl shadow-2xl">
                    <i class="fa-regular fa-user text-5xl text-orange-500"></i>
                    <h2 class="text-3xl font-bold mt-4 text-white">تسجيل الدخول مطلوب</h2>
                    <p class="mt-4 text-gray-400">يرجى تسجيل الدخول بحساب المدير للمتابعة.</p>
                    <button onclick="window.location.href='login.html'" class="mt-6 btn-primary p-3 rounded-lg hover:bg-orange-600 transition">تسجيل الدخول</button>
                </div>
            `;
    }
  });
}

// Rendering the Admin Layout
function renderAdminLayout(container) {
  container.innerHTML = `
        <div class="admin-layout">
            <aside class="sidebar">
                <h1 class="text-3xl font-bold mb-3 text-orange-500">Nova Admin</h1>
                <p class="text-sm text-gray-400 mb-6">مرحباً، ${getCurrentAdminName()}</p>
                
                <div class="mb-8 p-3 bg-zinc-800 rounded-lg border border-zinc-700">
                    <div class="text-xs text-gray-400 mb-2 flex justify-between items-center">
                        حالة المتجر: 
                        <span id="maintenance-status" class="font-bold text-green-500">نشط</span>
                    </div>
                    <button id="maintenance-toggle-btn" onclick="toggleMaintenanceMode()" class="btn-secondary w-full text-sm">
                        تفعيل وضع الصيانة
                    </button>
                </div>

                <nav id="admin-nav">
                    <a href="#" class="nav-item" data-module="products"><i class="fa-solid fa-box-open ml-3"></i> المنتجات (خصومات)</a>
                    <a href="#" class="nav-item" data-module="orders"><i class="fa-solid fa-truck-fast ml-3"></i> الطلبات</a>
                    <a href="#" class="nav-item" data-module="invoices"><i class="fa-solid fa-receipt ml-3"></i> الفواتير</a> 
                    <a href="#" class="nav-item" data-module="customers"><i class="fa-solid fa-users ml-3"></i> العملاء</a>
                    <a href="#" class="nav-item" data-module="coupons"><i class="fa-solid fa-tags ml-3"></i> الكوبونات</a>
                    <a href="#" class="nav-item" data-module="shipping"><i class="fa-solid fa-truck ml-3"></i> إدارة أسعار الشحن</a>
                    <a href="#" class="nav-item" data-module="settings"><i class="fa-solid fa-gear ml-3"></i> الإعدادات والدفع</a> 
                    <a href="#" class="nav-item" data-module="history"><i class="fa-solid fa-clipboard-list ml-3"></i> السجل (Audit)</a> 
                    <a href="#" class="nav-item" data-module="admins"><i class="fa-solid fa-user-shield ml-3"></i> إدارة المشرفين</a> 
                    <button onclick="auth.signOut();" class="mt-10 btn-secondary w-full"><i class="fa-solid fa-right-from-bracket ml-2"></i> تسجيل الخروج</button>
                </nav>
            </aside>
            <section class="main-content">
                <h2 id="module-title" class="text-3xl font-bold mb-6 border-b border-zinc-700 pb-2"></h2>
                <div id="module-container">
                    </div>
            </section>
        </div>
    `;
  // FIX: Use delegated event listeners for navigation links
  setTimeout(() => {
    document.querySelectorAll(".nav-item").forEach((item) => {
      item.addEventListener("click", (e) => {
        e.preventDefault();
        loadModule(item.getAttribute("data-module"));
      });
    });
  }, 100);
}

// Utility to initialize governorate options (used by Modals)
function initializeGovernorateSelects() {
  // Use GOVERNATES keys for select options
  const options = GOVERNORATES.map(
    (g) => `<option value="${g}">${g}</option>`
  ).join("");

  const customerSelect = document.getElementById("customer-governorate");
  if (customerSelect)
    customerSelect.innerHTML =
      `<option value="">-- اختر المحافظة --</option>` + options;

  // Re-initialise necessary selects for order modal (guest)
  const guestGovSelect = document.getElementById("order-guest-governorate");
  if (guestGovSelect)
    guestGovSelect.innerHTML =
      `<option value="">-- اختر المحافظة --</option>` + options;
}

// Utility to render cities/districts based on selected governorate (FIXED)
function renderCitiesSelect(governorateSelectId, containerId, citySelectId) {
  const govSelect = document.getElementById(governorateSelectId);
  const container = document.getElementById(containerId);
  const citySelect = document.getElementById(citySelectId || "customer-city"); // Default for customer modal

  // NEW: Get other city input and field container IDs (depends on the context)
  const isCustomerModal = governorateSelectId === "customer-governorate";
  const otherCityFieldId = isCustomerModal
    ? "customer-other-city-field"
    : "order-guest-other-city-field";
  const otherCityInputId = isCustomerModal
    ? "customer-other-city-input"
    : "order-guest-other-city-input";

  const selectedGov = govSelect.value;

  // Hide custom input field initially
  const otherCityField = document.getElementById(otherCityFieldId);
  const otherCityInput = document.getElementById(otherCityInputId);
  if (otherCityField) otherCityField.classList.add("hidden");
  if (otherCityInput) otherCityInput.disabled = true;

  if (selectedGov && GOVERNORATES_AND_CITIES[selectedGov]) {
    // Add 'أخرى' option to the cities list
    const cities = GOVERNORATES_AND_CITIES[selectedGov].cities.filter(
      (c) => c !== "أخرى"
    );
    let options = cities
      .map((city) => `<option value="${city}">${city}</option>`)
      .join("");

    // Add 'Other' option
    options += `<option value="أخرى">أخرى (سأكتب الحي بنفسي)</option>`;

    citySelect.innerHTML =
      `<option value="">-- اختر الحي --</option>` + options;
    container.classList.remove("hidden");

    // If it's a guest order, ensure the city select is enabled
    if (citySelectId && citySelectId.includes("guest")) {
      citySelect.disabled = false;
    }
  } else {
    citySelect.innerHTML = `<option value="">-- اختر المحافظة أولاً --</option>`;
    container.classList.add("hidden");
    if (citySelectId && citySelectId.includes("guest")) {
      citySelect.disabled = true;
    }
  }
}

// NEW FUNCTION: Toggle 'Other City' Input Field
function toggleOtherCityInput(citySelectId, otherCityFieldId) {
  const citySelect = document.getElementById(citySelectId);
  const otherCityField = document.getElementById(otherCityFieldId);
  const otherCityInput = document.querySelector(`#${otherCityFieldId} input`);

  if (citySelect.value === "أخرى") {
    otherCityField.classList.remove("hidden");
    otherCityInput.disabled = false;
    otherCityInput.required = true;
    citySelect.required = false; // Make select optional when using text input
  } else {
    otherCityField.classList.add("hidden");
    otherCityInput.disabled = true;
    otherCityInput.required = false;
    citySelect.required = true;
  }
}

// Central place for form submissions and event bindings for modals
function initializeModalDependencies() {
  // Populate governorate selects
  initializeGovernorateSelects();

  // Customer Form Submission
  const customerForm = document.getElementById("customer-form");
  if (customerForm)
    customerForm.addEventListener("submit", handleCustomerSubmit);

  // Order Form Submission
  const orderForm = document.getElementById("order-form");
  if (orderForm) orderForm.addEventListener("submit", handleOrderSubmit);

  // Order Edit Form Submission
  const editOrderForm = document.getElementById("edit-order-form");
  if (editOrderForm)
    editOrderForm.addEventListener("submit", handleOrderUpdate);

  // Product Edit Form Submission
  const editForm = document.getElementById("edit-product-form");
  if (editForm) editForm.addEventListener("submit", handleProductSubmit);

  // Product Add Form Submission (NEW)
  const addProductForm = document.getElementById("add-product-form");
  if (addProductForm)
    addProductForm.addEventListener("submit", handleProductSubmit);

  // Coupon Add Form Submission (MODIFIED)
  const addCouponForm = document.getElementById("add-coupon-form");
  if (addCouponForm)
    addCouponForm.addEventListener("submit", handleCouponSubmit);

  // Admin Add Form Submission (NEW)
  const addAdminForm = document.getElementById("add-admin-form");
  if (addAdminForm) addAdminForm.addEventListener("submit", handleAdminSubmit);

  // Payment Settings Submission (NEW)
  const paymentSettingsForm = document.getElementById("payment-settings-form");
  if (paymentSettingsForm)
    paymentSettingsForm.addEventListener("submit", handlePaymentSettingsSubmit);

  // Payment Confirmation Submission (NEW)
  const paymentConfirmationForm = document.getElementById(
    "payment-confirmation-form"
  );
  if (paymentConfirmationForm)
    paymentConfirmationForm.addEventListener(
      "submit",
      handlePaymentConfirmation
    );

  // Initial check for order city selects (which might be in the modals already)
  renderCitiesSelect("customer-governorate", "customer-city-container");
  // Re-initialise necessary selects for order modal (guest)
  document.getElementById("order-guest-governorate").innerHTML =
    document.getElementById("customer-governorate").innerHTML;
  renderCitiesSelect(
    "order-guest-governorate",
    "order-guest-city-container",
    "order-guest-city"
  );
}

// NEW: Logging Function
async function logAction(
  entityType,
  actionDescription,
  entityId = null,
  userId = null
) {
  try {
    // NOTE: This requires the following rule in Firestore Security Rules:
    // match /artifacts/{appId}/public/data/history/{historyId} { allow create: if isAdmin(); ... }
    await HISTORY_COLLECTION.add({
      timestamp: firebase.firestore.FieldValue.serverTimestamp(),
      entityType: entityType, // e.g., 'Product', 'Order', 'Customer', 'System'
      entityId: entityId,
      action: actionDescription, // e.g., 'Order Created', 'Status Updated to Shipped'
      user: userId || auth.currentUser?.uid || "ADMIN",
      admin_uid: auth.currentUser?.uid || "ADMIN",
    });
  } catch (error) {
    console.error("Failed to log action:", error);
  }
}

// Module Loader
function loadModule(moduleName) {
  // FIX: Save last visited module to local storage
  localStorage.setItem("lastAdminModule", moduleName);

  currentModule = moduleName;
  const container = document.getElementById("module-container");
  if (container) container.innerHTML = "";

  document
    .querySelectorAll(".nav-item")
    .forEach((item) => item.classList.remove("active"));
  const activeNav = document.querySelector(`[data-module="${moduleName}"]`);
  if (activeNav) activeNav.classList.add("active");

  const titleElement = document.getElementById("module-title");
  switch (moduleName) {
    case "products":
      titleElement.textContent = "إدارة المنتجات والخصومات";
      renderProductsModule();
      break;
    case "orders":
      titleElement.textContent = "إدارة الطلبات";
      renderOrdersModule();
      break;
    case "invoices": // NEW INVOICES MODULE
      titleElement.textContent = "الفواتير";
      renderInvoicesModule();
      break;
    case "customers":
      titleElement.textContent = "إدارة العملاء";
      renderCustomersModule();
      break;
    case "coupons":
      titleElement.textContent = "إدارة الكوبونات";
      renderCouponsModule();
      break;
    case "shipping": // NEW SHIPPING MODULE
      titleElement.textContent = "إدارة أسعار الشحن للمحافظات";
      renderShippingModule();
      break;
    case "settings": // NEW SETTINGS MODULE
      titleElement.textContent = "الإعدادات العامة وإدارة الدفع";
      renderSettingsModule();
      break;
    case "history": // NEW HISTORY MODULE
      titleElement.textContent = "سجل التغييرات والتدقيق";
      renderHistoryModule();
      break;
    case "admins": // NEW ADMINS MODULE
      titleElement.textContent = "إدارة المشرفين";
      renderAdminsModule();
      break;
    default:
      titleElement.textContent = "اختر وحدة";
  }
}

// --- Product Modals Functions ---
function openAddProductModal() {
  const modal = document.getElementById("add-product-modal");
  if (modal) modal.classList.add("open");
  const form = document.getElementById("add-product-form");
  if (form) form.reset();
}

function closeAddProductModal() {
  const modal = document.getElementById("add-product-modal");
  if (modal) modal.classList.remove("open");
  const form = document.getElementById("add-product-form");
  if (form) form.reset();
}

function closeEditModal() {
  const modal = document.getElementById("edit-product-modal");
  if (modal) modal.classList.remove("open");
  const form = document.getElementById("edit-product-form");
  if (form) form.reset();
  const inputId = document.getElementById("edit-product-id");
  if (inputId) inputId.value = "";
}

async function openEditModal(productId) {
  try {
    const doc = await db
      .collection(`${PUBLIC_DATA_ROOT}/products`)
      .doc(productId)
      .get();
    if (!doc.exists) {
      showToast("المنتج غير موجود.", "error");
      return;
    }
    const data = doc.data();

    document.getElementById("edit-product-id").value = productId;
    document.getElementById("edit-product-seq-id").value = data.seqId || "N/A"; // NEW
    document.getElementById("modal-product-name").textContent = data.name;
    document.getElementById("edit-product-name").value = data.name;
    document.getElementById("edit-product-description").value =
      data.description || "";
    document.getElementById("edit-product-image-url").value =
      data.imageUrl || "";
    document.getElementById("edit-product-price").value = data.price;
    document.getElementById("edit-product-discount-price").value =
      data.discountPrice || "";
    document.getElementById("edit-product-stock").value = data.stock;

    document.getElementById("edit-product-modal").classList.add("open");
  } catch (error) {
    console.error("Error opening edit modal: ", error);
    showToast("حدث خطأ أثناء تحميل بيانات المنتج.", "error");
  }
}

// --- A. Products (Discount Management) ---
function renderProductsModule() {
  const container = document.getElementById("module-container");
  // [Products Module HTML Structure is kept the same]
  container.innerHTML = `
        <div class="mb-6 flex justify-between items-center">
            <div class="w-1/3">
                <input type="text" id="product-search-input" placeholder="بحث برمز الباركود (PROD-0000)" 
                        onkeyup="if(event.key === 'Enter') loadProductsTable(this.value)" class="w-full text-sm">
            </div>
            <button class="btn-primary" onclick="openAddProductModal()">
                <i class="fa-solid fa-box-open ml-2"></i> إنشاء منتج جديد
            </button>
        </div>
        <div class="bg-zinc-800 p-6 rounded-lg shadow-lg">
            <h3 class="text-xl font-bold mb-4 border-b border-zinc-700 pb-2">قائمة المنتجات</h3>
            <div id="products-list" class="overflow-x-auto">
                <p class="text-center text-gray-500">جاري تحميل المنتجات...</p>
            </div>
        </div>
    `;
  loadProductsTable();
}

async function handleProductSubmit(e) {
  e.preventDefault();

  const isEdit = e.target.id === "edit-product-form";
  const btnId = isEdit ? "edit-product-submit-btn" : "add-product-submit-btn";
  const btn = document.getElementById(btnId);

  btn.textContent = "... جاري الإرسال";
  btn.disabled = true;

  const prefix = isEdit ? "edit-" : "add-";

  const productData = {
    name: document.getElementById(`${prefix}product-name`).value,
    description: document.getElementById(`${prefix}product-description`).value,
    imageUrl: document.getElementById(`${prefix}product-image-url`).value,
    price: parseFloat(document.getElementById(`${prefix}product-price`).value),
    discountPrice: document.getElementById(`${prefix}product-discount-price`)
      .value
      ? parseFloat(
          document.getElementById(`${prefix}product-discount-price`).value
        )
      : null,
    stock: parseInt(
      document.getElementById(`${prefix}product-stock`).value,
      10
    ),
  };

  try {
    let docId;
    if (isEdit) {
      docId = document.getElementById("edit-product-id").value;
      await db
        .collection(`${PUBLIC_DATA_ROOT}/products`)
        .doc(docId)
        .update(productData);
      logAction("Product", `تم تعديل المنتج: ${productData.name}`, docId);
      showToast("تم تعديل المنتج بنجاح!", "success");
      closeEditModal();
    } else {
      // NEW: Generate sequential ID for new product
      const seqId = await getNextSequentialId("productCounter", "PROD-");
      productData.seqId = seqId;
      productData.createdAt = firebase.firestore.FieldValue.serverTimestamp();
      const ref = await db
        .collection(`${PUBLIC_DATA_ROOT}/products`)
        .add(productData);
      docId = ref.id;
      logAction(
        "Product",
        `تم إنشاء منتج جديد: ${productData.name} (${seqId})`,
        docId
      );
      showToast("تم إضافة المنتج بنجاح!", "success");
      closeAddProductModal(); // Close the modal for Add form
    }

    fetchAllProductsForAutocomplete(); // Refresh cache
    loadProductsTable();
  } catch (error) {
    console.error("Error submitting product: ", error);
    showToast(`حدث خطأ أثناء معالجة المنتج: ${error.message}`, "error");
  } finally {
    btn.textContent = isEdit ? "حفظ التعديلات" : "إضافة المنتج";
    btn.disabled = false;
  }
}

async function loadProductsTable(searchId = null) {
  const listContainer = document.getElementById("products-list");
  listContainer.innerHTML =
    '<p class="text-center text-gray-500">جاري تحميل المنتجات...</p>';

  let query = db.collection(`${PUBLIC_DATA_ROOT}/products`);

  if (searchId) {
    // Search by Sequential ID (Barcode)
    const searchCode = searchId.toUpperCase().trim();
    query = query.where("seqId", "==", searchCode);
  } else {
    // Load all recent products (default view)
    query = query.orderBy("createdAt", "desc").limit(10);
  }

  try {
    const snapshot = await query.get();
    renderProductsTable(snapshot.docs);
  } catch (error) {
    console.error("Error loading products: ", error);
    listContainer.innerHTML = `<p class="text-center text-red-500 mt-5">خطأ في تحميل المنتجات: ${error.message}</p>`;
  }
}

function renderProductsTable(docs) {
  const listContainer = document.getElementById("products-list");

  if (docs.length === 0) {
    listContainer.innerHTML =
      '<p class="text-center text-gray-500 mt-5">لا توجد منتجات حتى الآن.</p>';
    return;
  }

  let html = `
         <table class="admin-table w-full whitespace-nowrap">
             <thead>
                 <tr>
                     <th>رمز الباركود (ID)</th>
                     <th>الاسم</th>
                     <th>السعر الأصلي</th>
                     <th>سعر الخصم</th>
                     <th>المخزون</th>
                     <th>الإجراء</th>
                 </tr>
             </thead>
             <tbody>`;

  docs.forEach((doc) => {
    const data = doc.data();
    const discountDisplay =
      data.discountPrice && data.discountPrice < data.price
        ? `<span class="text-green-400 font-bold">${data.discountPrice.toLocaleString(
            "ar-EG"
          )} ج.م</span>`
        : "—";
    const originalPriceDisplay =
      data.discountPrice && data.discountPrice < data.price
        ? `<span class="line-through text-gray-500">${data.price.toLocaleString(
            "ar-EG"
          )} ج.م</span>`
        : `${data.price.toLocaleString("ar-EG")} ج.م`;

    html += `
             <tr class="hover:bg-zinc-700">
                 <td class="text-yellow-400">${
                   data.seqId || doc.id.substring(0, 8)
                 }...</td>
                 <td>${data.name}</td>
                 <td>${originalPriceDisplay}</td>
                 <td>${discountDisplay}</td>
                 <td>${data.stock}</td>
                 <td>
                     <button class="btn-secondary text-sm bg-orange-500 hover:bg-orange-600" onclick="openEditModal('${
                       doc.id
                     }')">تعديل</button>
                     <button class="btn-secondary text-sm bg-red-600 hover:bg-red-700" onclick="deleteDocument('${
                       doc.id
                     }', 'products')">حذف</button>
                 </td>
             </tr>`;
  });

  html += `</tbody></table>`;
  listContainer.innerHTML = html;
}

// --- Customer Modal Functions ---
function openAddCustomerModal() {
  document.getElementById("add-customer-modal").classList.add("open");
  document.getElementById("customer-form").reset();
  // Reset cities display
  document.getElementById("customer-city-container").classList.add("hidden");
  // Ensure other city input is hidden and disabled on open
  document.getElementById("customer-other-city-field").classList.add("hidden");
  document.getElementById("customer-other-city-input").disabled = true;
  document.getElementById("customer-other-city-input").required = false;
  document.getElementById("customer-city").required = true;
}

function closeAddCustomerModal() {
  document.getElementById("add-customer-modal").classList.remove("open");
  document.getElementById("customer-form").reset();
}

// --- B. Customers (Updated with Button) ---
function renderCustomersModule() {
  const container = document.getElementById("module-container");
  container.innerHTML = `
         <div class="mb-6 flex justify-between items-center">
              <div class="w-1/3">
                 <input type="tel" id="customer-phone-search-input" placeholder="بحث برقم الهاتف" 
                         onkeyup="if(event.key === 'Enter') loadCustomersTable(this.value)" class="w-full text-sm">
             </div>
             <button class="btn-primary" onclick="openAddCustomerModal()">
                 <i class="fa-solid fa-user-plus ml-2"></i> إنشاء عميل جديد
             </button>
         </div>
         <div class="bg-zinc-800 p-6 rounded-lg shadow-lg">
             <h3 class="text-xl font-bold mb-4 border-b border-zinc-700 pb-2">قائمة العملاء (التعامل بالهاتف)</h3>
             <div id="customers-list" class="overflow-x-auto">
                 <p class="text-center text-gray-500">جاري تحميل العملاء...</p>
             </div>
         </div>
     `;
  loadCustomersTable();
}

async function handleCustomerSubmit(e) {
  e.preventDefault();
  const fullName = document.getElementById("customer-full-name").value;
  // تم إزالة البريد الإلكتروني هنا
  const phone = document.getElementById("customer-phone").value;
  const address = document.getElementById("customer-address").value;
  const governorate = document.getElementById("customer-governorate").value;

  // FIX: Get City value either from select or from the custom input
  const selectedCity = document.getElementById("customer-city")?.value;
  let finalCity;

  if (selectedCity === "أخرى") {
    finalCity = document
      .getElementById("customer-other-city-input")
      .value.trim();
  } else {
    finalCity = selectedCity || null;
  }

  if (!finalCity) {
    showToast('يرجى اختيار المنطقة أو كتابتها في خانة "أخرى".', "error");
    return;
  }

  const btn = document.getElementById("customer-submit-btn");
  btn.textContent = "... جاري الإنشاء";
  btn.disabled = true;

  try {
    // 1. Check if phone number already exists
    const existingCustomerSnapshot = await db
      .collection(`${PUBLIC_DATA_ROOT}/customers`)
      .where("phone", "==", phone)
      .limit(1)
      .get();

    if (!existingCustomerSnapshot.empty) {
      showToast("هذا العميل مسجل بالفعل برقم الهاتف هذا.", "error");
      return; // Stop submission
    }

    // 2. Proceed with new customer creation
    const uid = db.collection(`${PUBLIC_DATA_ROOT}/customers`).doc().id;

    await db.collection(`${PUBLIC_DATA_ROOT}/customers`).doc(uid).set({
      fullName: fullName,
      // تم إزالة حقل البريد الإلكتروني من الحفظ
      phone: phone,
      address: address,
      governorate: governorate,
      city: finalCity, // Save the finalized city/district
      createdAt: firebase.firestore.FieldValue.serverTimestamp(),
    });

    logAction("Customer", `تم إنشاء عميل جديد: ${fullName}`, uid);
    showToast(`تم إنشاء العميل ${fullName} بنجاح!`, "success");
    closeAddCustomerModal(); // Close modal on success
    fetchAllCustomersForLookup(); // Refresh cache
    loadCustomersTable();
  } catch (error) {
    console.error("Error creating customer: ", error);
    showToast("خطأ في إنشاء العميل.", "error");
  } finally {
    btn.textContent = "إنشاء عميل";
    btn.disabled = false;
  }
}

async function loadCustomersTable(searchPhone = null) {
  const listContainer = document.getElementById("customers-list");
  listContainer.innerHTML =
    '<p class="text-center text-gray-500">جاري تحميل العملاء...</p>';

  let query = db.collection(`${PUBLIC_DATA_ROOT}/customers`);

  if (searchPhone) {
    // Search by exact phone number
    query = query.where("phone", "==", searchPhone.trim());
  } else {
    // Default: Load recent customers
    query = query.orderBy("createdAt", "desc").limit(10);
  }

  try {
    const snapshot = await query.get();

    let html = `
            <table class="admin-table w-full whitespace-nowrap">
                <thead>
                    <tr>
                        <th>الاسم الكامل</th>
                        <th>رقم الهاتف</th>
                        <th>المحافظة</th>
                        <th>الحي / المنطقة</th>
                        <th>تاريخ التسجيل</th>
                        <th>الإجراء</th>
                    </tr>
                </thead>
                <tbody>`;

    if (snapshot.empty) {
      listContainer.innerHTML = `<p class="text-center text-gray-500 mt-5">لا توجد نتائج للبحث/لا توجد عملاء.</p>`;
      return;
    }

    snapshot.forEach((doc) => {
      const data = doc.data();
      html += `
                <tr class="hover:bg-zinc-700">
                    <td>${data.fullName || "—"}</td>
                    <td>${data.phone || "—"}</td>
                    <td>${data.governorate || "—"}</td>
                    <td>${data.city || "—"}</td>
                    <td>${
                      data.createdAt
                        ? new Date(data.createdAt.toDate()).toLocaleDateString(
                            "ar-EG"
                          )
                        : "—"
                    }</td>
                    <td>
                        <button class="btn-secondary text-sm bg-blue-500 hover:bg-blue-600" onclick="openCustomerDetailsModal('${
                          doc.id
                        }')">عرض</button>
                        <button class="btn-secondary text-sm bg-red-600 hover:bg-red-700" onclick="deleteDocument('${
                          doc.id
                        }', 'customers', true)">حذف</button>
                    </td>
                </tr>`;
    });

    html += `</tbody></table>`;
    listContainer.innerHTML = html;
  } catch (error) {
    console.error("Error loading customers: ", error);
    listContainer.innerHTML = `<p class="text-center text-red-500 mt-5">خطأ في تحميل العملاء: ${error.message}</p>`;
  }
}

// NEW: Customer Detail Modal (Display only)
async function openCustomerDetailsModal(customerId) {
  const customer = allCustomers.get(customerId);
  if (!customer) {
    showToast(
      "خطأ: لم يتم العثور على بيانات العميل في الذاكرة المؤقتة.",
      "error"
    );
    return;
  }

  // Fetch customer's orders
  const ordersSnapshot = await db
    .collection(`${PUBLIC_DATA_ROOT}/orders`)
    .where("customer_uid", "==", customerId)
    .orderBy("createdAt", "desc")
    .limit(5)
    .get();

  let ordersHtml = ordersSnapshot.empty
    ? '<p class="text-gray-500 mt-2">لا توجد طلبات سابقة.</p>'
    : '<ul class="list-disc list-inside space-y-1 mt-2 text-gray-400">';

  ordersSnapshot.forEach((doc) => {
    const data = doc.data();
    const statusColor = {
      Delivered: "text-green-400",
      Shipped: "text-blue-400",
      Processing: "text-yellow-400",
      Cancelled: "text-red-400",
    };
    ordersHtml += `
            <li class="flex justify-between items-center text-sm">
                <span>#${data.seqId || doc.id.substring(0, 8)} - ${new Date(
      data.createdAt.toDate()
    ).toLocaleDateString("ar-EG")}</span>
                <span class="${
                  statusColor[data.status] || "text-gray-500"
                } font-semibold">${data.status} (${data.total.toLocaleString(
      "ar-EG"
    )} ج.م)</span>
            </li>
        `;
  });
  if (!ordersSnapshot.empty) ordersHtml += "</ul>";

  const modalContent = document.querySelector("#invoice-modal .modal-content");
  modalContent.innerHTML = `
        <div class="bg-gray-900 text-white p-6 rounded-lg">
            <h3 class="text-3xl font-bold mb-4 border-b border-orange-500 pb-2 text-orange-400">تفاصيل العميل: ${
              customer.name
            }</h3>
            
            <div class="space-y-4 text-gray-300">
                <p><i class="fa-solid fa-phone mr-2 text-orange-400"></i> <strong>الهاتف:</strong> ${
                  customer.phone || "—"
                }</p>
                <p><i class="fa-solid fa-map-marker-alt mr-2 text-orange-400"></i> <strong>العنوان:</strong> ${
                  customer.address || "—"
                }</p>
                <p><i class="fa-solid fa-city mr-2 text-orange-400"></i> <strong>المحافظة/الحي:</strong> ${
                  customer.governorate || "—"
                } / ${customer.city || "—"}</p>
                <p class="text-xs text-gray-500">UID: ${customer.uid}</p>
            </div>

            <h4 class="text-xl font-bold mt-6 mb-3 border-b border-zinc-700 pb-1 text-white">الطلبات السابقة (${
              ordersSnapshot.size
            })</h4>
            ${ordersHtml}
            
            <div class="flex justify-end gap-3 mt-8">
                <button onclick="closeInvoiceModal()" class="btn-secondary bg-gray-500 hover:bg-gray-600 text-white">إغلاق</button>
            </div>
        </div>
    `;
  document.getElementById("invoice-modal").classList.add("open");
}

// --- Order Modal Functions ---
function openAddOrderModal() {
  const modal = document.getElementById("add-order-modal");
  if (modal) modal.classList.add("open");

  const form = document.getElementById("order-form");
  if (form) form.reset();

  // Reset complex fields/displays
  const identifier = document.getElementById("order-customer-identifier");
  if (identifier) identifier.dataset.customerUid = "";

  const newFields = document.getElementById("new-customer-fields");
  if (newFields) newFields.classList.add("hidden");

  // Crucial step: Ensure allCustomers is up-to-date before showing the modal
  fetchAllCustomersForLookup();

  // Clear dynamic items and add first row
  const itemsContainer = document.getElementById("order-items-container");
  itemsContainer.innerHTML = "";
  addOrderItem();

  // Reset coupon fields
  document.getElementById("order-coupon-code").value = "";
  document.getElementById("coupon-status").textContent = "";
  document.getElementById("applied-coupon-value").value = 0;
  document.getElementById("applied-coupon-type").value = "";
  document.getElementById("order-coupon-discount-line").style.display = "none";

  // Reset payment method to COD
  document.getElementById("order-payment-method").value = "COD";

  // Re-initialize city selects for guest user
  document.getElementById("order-guest-governorate").value = "";
  renderCitiesSelect(
    "order-guest-governorate",
    "order-guest-city-container",
    "order-guest-city"
  );
  // Hide custom city input for guest user initially
  document
    .getElementById("order-guest-other-city-field")
    .classList.add("hidden");
  document.getElementById("order-guest-other-city-input").disabled = true;

  updateOrderTotal(); // Reset totals display
}

function closeAddOrderModal() {
  document.getElementById("add-order-modal").classList.remove("open");
  document.getElementById("order-form").reset();
}

// --- Order Edit Modal Functions (NEW) ---
let currentOrderToEdit = {}; // Global variable to hold current order data

function closeEditOrderModal() {
  document.getElementById("edit-order-modal").classList.remove("open");
  document.getElementById("edit-order-form").reset();
  currentOrderToEdit = {};
}

async function openEditOrderModal(orderId) {
  try {
    const doc = await db
      .collection(`${PUBLIC_DATA_ROOT}/orders`)
      .doc(orderId)
      .get();
    if (!doc.exists) {
      showToast("الطلب غير موجود.", "error");
      return;
    }
    const data = doc.data();
    currentOrderToEdit = data; // Cache data globally

    const displayId = data.seqId || orderId.substring(0, 8);

    // Populate fields
    document.getElementById("edit-order-id").value = orderId;
    document.getElementById("edit-order-id-display").textContent = displayId;
    document.getElementById("edit-payment-method").value =
      data.paymentMethod || "COD";
    document.getElementById("edit-order-status").value =
      data.status || "Processing";
    document.getElementById("edit-order-notes").value = data.notes || "";

    // Display current status info
    document.getElementById("current-status").textContent =
      data.status || "Processing";
    document.getElementById("current-payment-status").textContent =
      data.paymentStatus === "Paid" ? "تم الدفع" : "غير مدفوع";
    document
      .getElementById("current-payment-status")
      .classList.remove("text-red-400", "text-green-400");
    document
      .getElementById("current-payment-status")
      .classList.add(
        data.paymentStatus === "Paid" ? "text-green-400" : "text-red-400"
      );
    document.getElementById("current-transaction-id").textContent =
      data.transactionId || "غير موجود";

    document.getElementById("edit-order-modal").classList.add("open");
  } catch (error) {
    console.error("Error opening edit order modal: ", error);
    showToast("حدث خطأ أثناء تحميل بيانات الطلب.", "error");
  }
}

async function handleOrderUpdate(e) {
  e.preventDefault();
  const submitBtn = document.getElementById("edit-order-submit-btn");
  submitBtn.textContent = "... جاري الحفظ";
  submitBtn.disabled = true;

  const orderId = document.getElementById("edit-order-id").value;
  const newPaymentMethod = document.getElementById("edit-payment-method").value;
  const newStatus = document.getElementById("edit-order-status").value;
  const notes = document.getElementById("edit-order-notes").value;

  const currentPaymentMethod = currentOrderToEdit.paymentMethod;
  const currentPaymentStatus = currentOrderToEdit.paymentStatus;
  const currentStatus = currentOrderToEdit.status;

  let updateData = {
    paymentMethod: newPaymentMethod,
    status: newStatus,
    notes: notes,
    lastUpdated: firebase.firestore.FieldValue.serverTimestamp(),
  };

  let logMessage = `تم تعديل الطلب #${
    currentOrderToEdit.seqId || orderId.substring(0, 8)
  }:`;
  let changesMade = false;

  // Logic to reset payment status if the method changes from COD/Paid to non-COD
  if (newPaymentMethod !== currentPaymentMethod) {
    if (newPaymentMethod === "COD") {
      // COD is considered paid upon creation, so mark as Paid
      updateData.paymentStatus = "Paid";
    } else {
      // Changing to a transfer method, payment status should be reset to Unpaid
      updateData.paymentStatus = "Unpaid";
    }
    logMessage += ` طريقة الدفع تغيرت من ${currentPaymentMethod} إلى ${newPaymentMethod}.`;
    changesMade = true;
  } else {
    // If payment method didn't change, keep the existing payment status
    updateData.paymentStatus = currentPaymentStatus;
  }

  if (newStatus !== currentStatus) {
    logMessage += ` حالة الشحن تغيرت من ${currentStatus} إلى ${newStatus}.`;
    changesMade = true;
  }

  // Check if new payment status will be different from current (only relevant if method didn't change)
  if (
    updateData.paymentStatus !== currentPaymentStatus &&
    newPaymentMethod === currentPaymentMethod
  ) {
    logMessage += ` حالة الدفع تغيرت إلى ${updateData.paymentStatus}.`;
    changesMade = true;
  }

  // Check if notes changed
  if (currentOrderToEdit.notes !== notes) {
    logMessage += ` تم تحديث الملاحظات.`;
    changesMade = true;
  }

  try {
    if (!changesMade) {
      showToast("لم يتم إجراء أي تغييرات.", "error");
      return;
    }

    await db
      .collection(`${PUBLIC_DATA_ROOT}/orders`)
      .doc(orderId)
      .update(updateData);

    logAction("Order", logMessage, orderId);
    showToast("تم تحديث الطلب بنجاح!", "success");
    closeEditOrderModal();
    loadOrdersTable();
  } catch (error) {
    console.error("Error updating order: ", error);
    showToast(`خطأ في تحديث الطلب: ${error.message}`, "error");
  } finally {
    submitBtn.textContent = "حفظ التعديلات";
    submitBtn.disabled = false;
  }
}

// --- Dynamic Order Items (RE-IMPLEMENTED) ---
// FIX: The globalItemIdCounter declaration was moved to the top of the script (line 203)
// to resolve the SyntaxError.

function addOrderItem() {
  const container = document.getElementById("order-items-container");
  const itemId = globalItemIdCounter++;

  const itemHtml = `
        <div class="order-item-row p-3 mb-3 border border-zinc-700 rounded-lg relative" id="item-row-${itemId}">
            <button type="button" class="absolute top-2 left-2 text-red-500 hover:text-red-700" onclick="removeOrderItem('${itemId}')">
                <i class="fa-solid fa-times-circle"></i>
            </button>
            <div class="grid grid-cols-5 gap-3 items-center">
                <div class="col-span-3 autocomplete-container">
                    <label class="block mb-1 text-sm text-gray-400">المنتج</label>
                    <input type="text" class="order-product-name-input" id="item-product-name-${itemId}" 
                        required placeholder="اسم المنتج" 
                        oninput="handleDynamicProductAutocomplete(this, 'item-autocomplete-list-${itemId}')"
                        data-item-id="${itemId}">
                    <div id="item-autocomplete-list-${itemId}" class="autocomplete-list hidden"></div>
                </div>
                <div class="col-span-1">
                    <label class="block mb-1 text-sm text-gray-400">الكمية</label>
                    <input type="number" class="order-quantity-input" id="item-quantity-${itemId}" value="1" min="1" required oninput="updateOrderTotal()">
                </div>
                <div class="col-span-1 text-left">
                    <label class="block mb-1 text-sm text-gray-400">السعر</label>
                    <span class="text-yellow-400 font-bold" id="item-price-display-${itemId}">0.00 ج.م</span>
                    <input type="hidden" class="order-unit-price-input" id="item-unit-price-${itemId}" value="0" data-unit-price="0" data-product-id="" data-product-name="">
                </div>
            </div>
        </div>
    `;
  container.insertAdjacentHTML("beforeend", itemHtml);
  // Re-bind listener for quantity change
  document
    .getElementById(`item-quantity-${itemId}`)
    .addEventListener("input", updateOrderTotal);
}

function removeOrderItem(itemId) {
  const row = document.getElementById(`item-row-${itemId}`);
  if (row) {
    row.remove();
    updateOrderTotal(); // Recalculate after removal
  }
}

// Product Autocomplete for Dynamic Items
function handleDynamicProductAutocomplete(inputElement, listId) {
  const query = inputElement.value;
  const listContainer = document.getElementById(listId);
  listContainer.innerHTML = "";
  listContainer.classList.add("hidden");

  if (query.length < 2) return;

  const itemId = inputElement.dataset.itemId;

  const filtered = allProducts
    .filter((p) => p.name.toLowerCase().includes(query.toLowerCase()))
    .slice(0, 5);

  if (filtered.length > 0) {
    filtered.forEach((item) => {
      const displayId = item.seqId ? ` (${item.seqId})` : ""; // NEW: Display sequential ID
      const div = document.createElement("div");
      div.className = "autocomplete-item";
      div.textContent = `${
        item.name
      }${displayId} - (${item.price.toLocaleString("ar-EG")} ج.م)`;
      div.onclick = () => {
        inputElement.value = item.name;
        listContainer.classList.add("hidden");

        // Update hidden price and product ID fields
        document.getElementById(`item-unit-price-${itemId}`).value = item.price;
        document.getElementById(`item-unit-price-${itemId}`).dataset.productId =
          item.id;
        document.getElementById(
          `item-unit-price-${itemId}`
        ).dataset.productName = item.name;

        // Update visible price display
        document.getElementById(`item-price-display-${itemId}`).textContent =
          item.price.toLocaleString("ar-EG", { minimumFractionDigits: 2 }) +
          " ج.م";

        updateOrderTotal(); // Recalculate total
      };
      listContainer.appendChild(div);
    });
    listContainer.classList.remove("hidden");
  }
}

// FIX: Re-added handleCustomerAutocomplete
function handleCustomerAutocomplete(query) {
  const listContainer = document.getElementById("customer-autocomplete-list");
  const identifierInput = document.getElementById("order-customer-identifier");

  listContainer.innerHTML = "";
  listContainer.classList.add("hidden");

  // Reset customer fields/status
  identifierInput.dataset.customerUid = "";
  document.getElementById("new-customer-fields").classList.add("hidden");

  const nameInput = document.getElementById("order-customer-name");
  const addressInput = document.getElementById("order-customer-address");
  const govSelect = document.getElementById("order-guest-governorate");
  const citySelect = document.getElementById("order-guest-city");

  // Disable guest fields initially
  nameInput.disabled = true;
  addressInput.disabled = true;
  govSelect.disabled = true;
  citySelect.disabled = true;

  updateOrderTotal(); // Reset totals based on no selection

  if (query.length < 3) {
    // If query is too short, treat as no selection
    identifierInput.dataset.customerUid = "";
    return;
  }

  const filtered = Array.from(allCustomers.values())
    .filter(
      (c) =>
        (c.phone && c.phone.includes(query)) ||
        (c.email && c.email.toLowerCase().includes(query.toLowerCase()))
    )
    .slice(0, 5);

  if (filtered.length > 0) {
    filtered.forEach((customer) => {
      const div = document.createElement("div");
      div.className = "autocomplete-item";
      div.textContent = `${customer.name} | ${customer.phone}`;
      div.onclick = () => {
        // Select existing customer
        identifierInput.value = customer.phone;
        identifierInput.dataset.customerUid = customer.uid;
        listContainer.classList.add("hidden");

        // Populate guest fields with existing data (as display reference)
        nameInput.value = customer.name;
        addressInput.value = customer.address;

        // ******* FIX: Ensure shipping data is copied from cached customer *******
        // تحديث حقول الـ select للعميل المسجل (قسريًا)
        govSelect.innerHTML = `<option value="${customer.governorate}">${customer.governorate}</option>`;
        govSelect.value = customer.governorate;

        renderCitiesSelect(
          "order-guest-governorate",
          "order-guest-city-container",
          "order-guest-city"
        );
        citySelect.value = customer.city;

        // تحديث حقول الـ dataset فورا لـ updateOrderTotal
        const orderForm = document.getElementById("order-form");
        orderForm.dataset.orderGovernorate = customer.governorate;
        orderForm.dataset.orderCity = customer.city;
        // *************************************************************************

        document.getElementById("new-customer-fields").classList.add("hidden");
        updateOrderTotal(); // لإعادة الحساب على أساس الموقع الجديد
      };
      listContainer.appendChild(div);
    });
    listContainer.classList.remove("hidden");
  } else {
    // No customer found, enable guest fields for manual entry
    identifierInput.dataset.customerUid = "NEW_GUEST";

    // Enable guest fields for input
    nameInput.disabled = false;
    addressInput.disabled = false;
    govSelect.disabled = false;

    // citySelect will be enabled by renderCitiesSelect
    document.getElementById("new-customer-fields").classList.remove("hidden");
    updateOrderTotal();
  }
}

// --- Core Shipping & Total Calculation Logic ---

function getShippingGovernorate() {
  const uid = document.getElementById("order-customer-identifier").dataset
    .customerUid;
  const form = document.getElementById("order-form");

  if (uid === "NEW_GUEST") {
    return document.getElementById("order-guest-governorate").value || "";
  }

  // FIX: نعتمد على قيمة dataset المخزنة بعد اختيار العميل/تحديثها
  return form.dataset.orderGovernorate || "";
}

function getShippingCity() {
  const uid = document.getElementById("order-customer-identifier").dataset
    .customerUid;
  const form = document.getElementById("order-form");

  if (uid === "NEW_GUEST") {
    const citySelect = document.getElementById("order-guest-city");
    if (citySelect.value === "أخرى") {
      // Return the value from the custom input field
      return (
        document.getElementById("order-guest-other-city-input").value.trim() ||
        ""
      );
    }
    return citySelect.value || "";
  }

  // FIX: نعتمد على قيمة dataset المخزنة بعد اختيار العميل/تحديثها
  return form.dataset.orderCity || "";
}

/**
 * NEW: Function to check and apply coupon
 */
async function applyCoupon() {
  const code = document
    .getElementById("order-coupon-code")
    .value.toUpperCase()
    .trim();
  const statusDiv = document.getElementById("coupon-status");
  const couponLine = document.getElementById("order-coupon-discount-line");

  // Reset previous coupon state
  couponLine.style.display = "none";
  document.getElementById("applied-coupon-value").value = 0;
  document.getElementById("applied-coupon-type").value = "";
  statusDiv.textContent = "";

  if (code === "") {
    updateOrderTotal();
    return;
  }

  const coupon = allCoupons.get(code);

  if (!coupon) {
    statusDiv.textContent = "الكوبون غير صحيح.";
    statusDiv.className = "mt-2 text-sm font-semibold text-right text-red-500";
    updateOrderTotal();
    return;
  }

  // Check expiry date (YYYY-MM-DD)
  const expiryDate = new Date(coupon.expiryDate);
  const today = new Date();
  // Ensure comparison ignores time for a full-day expiry
  expiryDate.setHours(23, 59, 59, 999);
  today.setHours(0, 0, 0, 0);

  if (expiryDate < today) {
    statusDiv.textContent = `الكوبون منتهي الصلاحية بتاريخ: ${coupon.expiryDate}`;
    statusDiv.className = "mt-2 text-sm font-semibold text-right text-red-500";
    updateOrderTotal();
    return;
  }

  // Coupon is valid
  document.getElementById("applied-coupon-value").value = coupon.discount;
  document.getElementById("applied-coupon-type").value = coupon.type;
  statusDiv.textContent = `تم تطبيق الكوبون بنجاح! الخصم: ${coupon.discount} ${
    coupon.type === "percentage" ? "%" : "ج.م"
  }`;
  statusDiv.className = "mt-2 text-sm font-semibold text-right text-green-500";

  updateOrderTotal();
}

function updateOrderTotal() {
  let totalSubTotal = 0;

  // 1. Calculate Subtotal from items
  const itemInputs = document.querySelectorAll(".order-unit-price-input");

  itemInputs.forEach((input) => {
    const itemId = input.id.replace("item-unit-price-", "");
    const quantity =
      parseInt(document.getElementById(`item-quantity-${itemId}`)?.value, 10) ||
      0;
    const unitPrice = parseFloat(input.value) || 0;

    totalSubTotal += quantity * unitPrice;
  });

  // 2. Calculate Coupon Discount
  let finalDiscount = 0;
  const discountValue =
    parseFloat(document.getElementById("applied-coupon-value").value) || 0;
  const discountType = document.getElementById("applied-coupon-type").value;
  const couponLine = document.getElementById("order-coupon-discount-line");
  const couponDisplay = document.getElementById("order-coupon-display");

  if (discountValue > 0) {
    if (discountType === "percentage") {
      finalDiscount = totalSubTotal * (discountValue / 100);
      // Prevent discount from exceeding subtotal
      if (finalDiscount > totalSubTotal) {
        finalDiscount = totalSubTotal;
      }
      couponDisplay.value = `- ${finalDiscount.toLocaleString("ar-EG", {
        minimumFractionDigits: 2,
      })} ج.م (${discountValue}%)`;
    } else if (discountType === "fixed") {
      finalDiscount = discountValue;
      // Prevent discount from exceeding subtotal
      if (finalDiscount > totalSubTotal) {
        finalDiscount = totalSubTotal;
      }
      couponDisplay.value = `- ${finalDiscount.toLocaleString("ar-EG", {
        minimumFractionDigits: 2,
      })} ج.م`;
    }
    couponLine.style.display = "flex";
  } else {
    couponLine.style.display = "none";
  }

  // 3. Calculate Subtotal after Discount
  const discountedSubTotal = totalSubTotal - finalDiscount;

  // 4. Get shipping location and cost
  const governorate = getShippingGovernorate();
  const city = getShippingCity();

  const shippingCost = getShippingCost(governorate); // Cost depends only on GOVERNORATE

  // 5. Get Payment Method (NEW)
  const paymentMethod =
    document.getElementById("order-payment-method").value || "COD";

  // 6. Calculate Final Total
  const total = discountedSubTotal + shippingCost;

  // Update display fields
  document.getElementById("order-subtotal-display").value =
    totalSubTotal.toLocaleString("ar-EG", { minimumFractionDigits: 2 }) +
    " ج.م";
  document.getElementById("shipping-cost-display").textContent =
    shippingCost.toLocaleString("ar-EG", { minimumFractionDigits: 2 });
  document.getElementById("order-shipping-display").value =
    shippingCost.toLocaleString("ar-EG", { minimumFractionDigits: 2 }) + " ج.م";
  document.getElementById("order-total-display").value =
    total.toLocaleString("ar-EG", { minimumFractionDigits: 2 }) + " ج.م";

  // Store final values for submission
  const form = document.getElementById("order-form");
  form.dataset.orderSubtotal = totalSubTotal;
  form.dataset.orderDiscount = finalDiscount;
  form.dataset.couponCode = document
    .getElementById("order-coupon-code")
    .value.toUpperCase()
    .trim();
  form.dataset.orderShipping = shippingCost;
  form.dataset.orderTotal = total;
  form.dataset.orderGovernorate = governorate;
  form.dataset.orderCity = city;
  form.dataset.paymentMethod = paymentMethod; // NEW: Store Payment Method
}

// --- C. Orders (Updated with Button) ---
function renderOrdersModule() {
  const container = document.getElementById("module-container");
  container.innerHTML = `
         <div class="mb-6 flex justify-between items-center">
             <div class="flex items-center w-1/3 border border-gray-600 rounded-lg bg-zinc-800 focus-within:border-orange-500 transition">
                 <span class="text-gray-400 p-2 border-l border-gray-600 font-mono text-sm">INV-</span>
                 <input type="text" id="order-search-input" placeholder="0000" 
                         onkeyup="if(event.key === 'Enter') loadOrdersTable(this.value)" class="w-full text-sm bg-transparent border-none focus:ring-0 p-2">
             </div>
             <button class="btn-primary" onclick="openAddOrderModal()">
                 <i class="fa-solid fa-plus-circle ml-2"></i> إنشاء طلب يدوي
             </button>
         </div>
         <div class="bg-zinc-800 p-6 rounded-lg shadow-lg">
             <h3 class="text-xl font-bold mb-4 border-b border-zinc-700 pb-2">تتبع و قائمة الطلبات</h3>
             <div id="orders-list" class="overflow-x-auto">
                 <p class="text-center text-gray-500">جاري تحميل الطلبات...</p>
             </div>
         </div>
     `;
  loadOrdersTable();
}

// FIX: Re-added handleOrderSubmit (Now supports multiple items & coupon)
async function handleOrderSubmit(e) {
  e.preventDefault();
  const form = document.getElementById("order-form");
  const submitBtn = document.getElementById("order-submit-btn");
  submitBtn.textContent = "... جاري الإنشاء";
  submitBtn.disabled = true;

  const customerIdentifier = document.getElementById(
    "order-customer-identifier"
  ).value;
  let customerUid = form.dataset.customerUid;
  let customerName = "";
  let customerAddress = "";
  let orderRef; // Define orderRef here

  try {
    // 1. --- Extract Data and Validate Items ---
    const items = [];
    const itemUnitPrices = document.querySelectorAll(".order-unit-price-input");

    if (itemUnitPrices.length === 0) {
      showToast("يجب إضافة منتج واحد على الأقل للطلب.", "error");
      return;
    }

    itemUnitPrices.forEach((input) => {
      if (input.dataset.productId) {
        items.push({
          productId: input.dataset.productId,
          productName: input.dataset.productName,
          unitPrice: parseFloat(input.value),
          quantity: parseInt(
            document.getElementById(
              `item-quantity-${input.id.replace("item-unit-price-", "")}`
            ).value,
            10
          ),
        });
      }
    });

    if (items.length === 0) {
      showToast(
        "يرجى اختيار منتج واحد على الأقل بالنقر من قائمة الاقتراحات.",
        "error"
      );
      return;
    }

    // 3. --- Generate Sequential ID and Create Order ---

    const seqId = await getNextSequentialId("invoiceCounter", "INV-"); // NEW: Get sequential ID

    // Inventory Check and Update
    const batch = db.batch();
    let inventoryError = false;

    for (const item of items) {
      const productRef = db
        .collection(`${PUBLIC_DATA_ROOT}/products`)
        .doc(item.productId);
      const productDoc = await productRef.get();

      if (productDoc.exists) {
        const currentStock = productDoc.data().stock;
        if (currentStock >= item.quantity) {
          batch.update(productRef, { stock: currentStock - item.quantity });
        } else {
          showToast(
            `خطأ: المخزون غير كافٍ للمنتج ${item.productName}. المتبقي: ${currentStock}`,
            "error"
          );
          inventoryError = true;
          break;
        }
      } else {
        showToast(
          `خطأ: المنتج ${item.productName} غير موجود في المخزون.`,
          "error"
        );
        inventoryError = true;
        break;
      }
    }

    if (inventoryError) {
      submitBtn.textContent = "إنشاء الطلب";
      submitBtn.disabled = false;
      return;
    }

    // 2. --- Handle Customer Registration/Lookup --- (Moved here to utilize existing variables if needed)

    if (!customerUid || customerUid === "") {
      const customersArray = Array.from(allCustomers.values());
      const foundByPhone = customersArray.find(
        (c) => c.phone === customerIdentifier
      );

      if (foundByPhone) {
        customerUid = foundByPhone.uid;
      } else {
        customerUid = "NEW_GUEST";
      }
    }

    if (customerUid === "NEW_GUEST") {
      // Collect guest data from enabled fields
      customerName = document.getElementById("order-customer-name").value;
      customerAddress = document.getElementById("order-customer-address").value;
      const customerGovernorate = document.getElementById(
        "order-guest-governorate"
      ).value;

      // FIX: Get City value either from select or from the custom input
      const selectedCity = document.getElementById("order-guest-city").value;
      let customerCity;
      if (selectedCity === "أخرى") {
        customerCity = document
          .getElementById("order-guest-other-city-input")
          .value.trim();
      } else {
        customerCity = selectedCity;
      }

      if (
        !customerName ||
        !customerAddress ||
        !customerGovernorate ||
        !customerCity
      ) {
        showToast("يرجى ملء جميع حقول العميل الضيف.", "error");
        return;
      }

      // Register guest (new customer document)
      customerUid = db.collection(`${PUBLIC_DATA_ROOT}/customers`).doc().id;
      await db
        .collection(`${PUBLIC_DATA_ROOT}/customers`)
        .doc(customerUid)
        .set({
          fullName: customerName,
          phone: customerIdentifier,
          address: customerAddress,
          governorate: customerGovernorate,
          city: customerCity,
          createdAt: firebase.firestore.FieldValue.serverTimestamp(),
        });
      showToast("تم تسجيل العميل الضيف بنجاح.", "success");
      await fetchAllCustomersForLookup();
    } else {
      // Existing customer data lookup
      let existingCustomer = allCustomers.get(customerUid);
      if (!existingCustomer) {
        showToast("خطأ: فشل العثور على العميل المسجل.", "error");
        return;
      }
      customerName = existingCustomer.name;
      customerAddress = existingCustomer.address;
    }

    // 4. --- Order Data Construction ---

    const orderData = {
      seqId: seqId,
      customer_uid: customerUid,
      customer_identifier: customerIdentifier,
      customer_name: customerName,
      customer_address: customerAddress,
      customer_governorate: form.dataset.orderGovernorate || null,
      customer_city: form.dataset.orderCity || null,

      items: items,

      subTotal: parseFloat(form.dataset.orderSubtotal) || 0,
      discount: parseFloat(form.dataset.orderDiscount) || 0,
      couponCode: form.dataset.couponCode || null,
      shippingCost: parseFloat(form.dataset.orderShipping) || 0,
      total: parseFloat(form.dataset.orderTotal) || 0,

      status: "Processing",
      paymentStatus: form.dataset.paymentMethod === "COD" ? "Paid" : "Unpaid", // COD payments are considered paid upon creation to simplify flow
      paymentMethod: form.dataset.paymentMethod || "COD",
      transactionId: null,
      admin_uid: auth.currentUser.uid,
      createdAt: firebase.firestore.FieldValue.serverTimestamp(),
    };

    // Add order creation to the batch and commit
    orderRef = db.collection(`${PUBLIC_DATA_ROOT}/orders`).doc(); // Generate DOC ID first
    batch.set(orderRef, orderData);
    await batch.commit(); // Commit Inventory update and Order creation atomically

    logAction(
      "Order",
      `تم إنشاء طلب جديد للعميل: ${customerName} برقم ${seqId} وخصم المخزون.`,
      orderRef.id
    );
    showToast(`تم إنشاء الطلب (${seqId}) بنجاح!`, "success");

    // 5. --- Reset and Reload UI ---
    form.reset();
    document.getElementById("order-customer-identifier").dataset.customerUid =
      "";
    document.getElementById("new-customer-fields").classList.add("hidden");
    document.getElementById("order-items-container").innerHTML = "";
    addOrderItem();

    closeAddOrderModal();
    loadOrdersTable();
  } catch (error) {
    console.error("Error adding order: ", error);
    submitBtn.textContent = "إنشاء الطلب";
    submitBtn.disabled = false;
    showToast(`خطأ في إنشاء الطلب: ${error.message}`, "error");
  }
}

async function loadOrdersTable(searchId = null, isInvoiceMode = false) {
  const listContainer = document.getElementById("orders-list");
  listContainer.innerHTML =
    '<p class="text-center text-gray-500">جاري تحميل الطلبات...</p>';

  let query = db.collection(`${PUBLIC_DATA_ROOT}/orders`);

  if (searchId) {
    const trimmedSearch = searchId.trim();

    // NEW LOGIC: بناء الرمز التسلسلي الكامل (INV-0001) من الرقم
    if (!isNaN(trimmedSearch) && trimmedSearch !== "") {
      // يجب أن يتطابق هذا مع عدد الخانات المستخدم في getNextSequentialId
      const leadingZeros = 4;
      const paddedCount = String(parseInt(trimmedSearch, 10)).padStart(
        leadingZeros,
        "0"
      );
      const finalSearchCode = "INV-" + paddedCount; // بناء الرمز الكامل: INV-0001

      query = query.where("seqId", "==", finalSearchCode);
    } else {
      // إذا أدخل المستخدم قيمة غير رقمية، نعتبرها بحث غير فعال
      listContainer.innerHTML =
        '<p class="text-center text-gray-500 mt-5">يرجى إدخال رقم تسلسلي صحيح للبحث.</p>';
      return;
    }
  } else {
    // Default: Load recent orders
    query = query.orderBy("createdAt", "desc").limit(10);
  }

  try {
    const snapshot = await query.get();
    renderOrdersTable(snapshot.docs);
  } catch (error) {
    console.error("Error loading orders: ", error);
    listContainer.innerHTML = `<p class="text-center text-red-500 mt-5">خطأ في تحميل الطلبات: ${error.message}</p>`;
  }
}
function renderOrdersTable(docs) {
  const listContainer = document.getElementById("orders-list");

  if (docs.length === 0) {
    listContainer.innerHTML =
      '<p class="text-center text-gray-500 mt-5">لا توجد طلبات/فواتير حتى الآن.</p>';
    return;
  }

  let html = `
         <table class="admin-table w-full whitespace-nowrap">
             <thead>
                 <tr>
                     <th>رقم الطلب / الفاتورة</th>
                     <th>العميل (الاسم)</th>
                     <th>المحافظة/الحي</th>
                     <th>الإجمالي</th>
                     <th>حالة الشحن</th>
                     <th>حالة الدفع</th>
                     <th>الإجراء</th>
                 </tr>
             </thead>
             <tbody>`;

  docs.forEach((doc) => {
    const data = doc.data();

    // 1️⃣ إصلاح استخراج اسم العميل (يدعم الهيكل الجديد والقديم)
    let customerName = "غير معروف";
    if (data.customer && data.customer.name) {
      customerName = data.customer.name; // الهيكل الجديد
    } else if (data.customer_name) {
      customerName = data.customer_name; // الهيكل القديم
    } else if (data.customer_uid && allCustomers.has(data.customer_uid)) {
      customerName = allCustomers.get(data.customer_uid).name;
    }

    // 2️⃣ إصلاح استخراج الموقع (المحافظة/المدينة)
    let locationDisplay = "— / —";
    if (data.customer && data.customer.governorate) {
      locationDisplay = `${data.customer.governorate} / ${
        data.customer.city || "—"
      }`;
    } else if (data.customer_governorate) {
      locationDisplay = `${data.customer_governorate} / ${
        data.customer_city || "—"
      }`;
    }

    // 3️⃣ إصلاح الخطأ الرئيسي: استخراج السعر (الإجمالي)
    let displayTotal = 0;
    if (data.financials && data.financials.total !== undefined) {
      displayTotal = data.financials.total; // الهيكل الجديد
    } else if (data.total !== undefined) {
      displayTotal = data.total; // الهيكل القديم
    } else if (data.totalAmount !== undefined) {
      displayTotal = data.totalAmount; // احتمال آخر
    }

    const displayId = data.seqId || doc.id.substring(0, 8);

    const statusColor = {
      Delivered: "text-green-500",
      Shipped: "text-blue-400",
      Processing: "text-yellow-500",
      Cancel: "text-red-500",
      Cancelled: "text-red-500",
    };

    // تحديد حالة الدفع
    const paymentDisplay =
      data.paymentStatus === "Paid"
        ? "تم الدفع"
        : data.paymentMethod === "COD" || data.paymentMethod === "Cash"
        ? "عند الاستلام"
        : "غير مدفوع";

    const paymentColor =
      data.paymentStatus === "Paid"
        ? "text-green-500"
        : data.paymentMethod === "COD" || data.paymentMethod === "Cash"
        ? "text-blue-300"
        : "text-red-500";

    html += `
             <tr class="hover:bg-zinc-700">
                 <td class="text-xs text-yellow-400 font-bold">${displayId}</td>
                 <td>${customerName}</td>
                 <td>${locationDisplay}</td>
                 
                 <td class="font-bold">${Number(displayTotal).toLocaleString(
                   "ar-EG"
                 )} ج.م</td>
                 
                 <td class="${statusColor[data.status] || "text-gray-400"}">${
      data.status || "Pending"
    }</td>
                 <td class="${paymentColor}">${paymentDisplay}</td>
                 <td>
                     <button class="btn-secondary text-sm bg-blue-500 hover:bg-blue-600" onclick="showInvoice('${
                       doc.id
                     }', ${JSON.stringify(data).replace(
      /"/g,
      "&quot;"
    )})">عرض الفاتورة</button>
                     <button class="btn-secondary text-sm bg-orange-500 hover:bg-orange-600" onclick="openEditOrderModal('${
                       doc.id
                     }')">تعديل</button>
                 </td>
             </tr>`;
  });

  html += `</tbody></table>`;
  listContainer.innerHTML = html;
}
// --- Invoice Modal Functions ---
function renderInvoicesModule() {
  const container = document.getElementById("module-container");
  container.innerHTML = `
         <div class="mb-6 flex justify-between items-center">
             <div class="flex items-center w-1/3 border border-gray-600 rounded-lg bg-zinc-800 focus-within:border-orange-500 transition">
                 <span class="text-gray-400 p-2 border-l border-gray-600 font-mono text-sm">INV-</span>
                 <input type="text" id="invoice-search-input" placeholder="0000" 
                         onkeyup="if(event.key === 'Enter') loadOrdersTable(this.value, true)" class="w-full text-sm bg-transparent border-none focus:ring-0 p-2">
             </div>
             <div></div>
         </div>
         <div class="bg-zinc-800 p-6 rounded-lg shadow-lg">
             <h3 class="text-xl font-bold mb-4 border-b border-zinc-700 pb-2">قائمة الفواتير الصادرة (الطلبات)</h3>
             <div id="orders-list" class="overflow-x-auto">
                 <p class="text-center text-gray-500">جاري تحميل الفواتير...</p>
             </div>
         </div>
     `;
  // Re-use the loadOrdersTable function as the data structure is identical
  loadOrdersTable(null, true); // Pass true to indicate 'Invoices' mode
}

function closeInvoiceModal() {
  document.getElementById("invoice-modal").classList.remove("open");
}

/**
 * Renders the detailed invoice within the modal and generates the barcode.
 */
function showInvoice(docId, orderData) {
  const modalContent = document.querySelector("#invoice-modal .modal-content");

  // Re-parse orderData safely
  if (typeof orderData === "string") {
    try {
      orderData = JSON.parse(orderData);
    } catch (e) {
      console.error("Failed to parse order data for invoice:", e);
      return;
    }
  }

  const couponDiscount = orderData.discount || 0;
  const couponCode = orderData.couponCode || null;
  const paymentMethod = orderData.paymentMethod || "COD";

  // Use sequential ID for display and barcode value
  const displayId = orderData.seqId || docId;

  // FIX: معالجة Timestamp أو String للحصول على كائن Date سليم
  let orderDate;
  if (orderData.createdAt && typeof orderData.createdAt.toDate === "function") {
    // الحالة 1: القيمة هي Firebase Timestamp (الطبيعي والمفضل)
    orderDate = orderData.createdAt.toDate();
  } else if (orderData.createdAt && typeof orderData.createdAt === "string") {
    // الحالة 2: القيمة هي سلسلة نصية (نادراً ما تحدث إذا كان التخزين سليمًا)
    orderDate = new Date(orderData.createdAt);
  } else {
    // الحالة 3: القيمة غير صالحة أو غير موجودة
    orderDate = null;
  }

  const date = orderDate
    ? orderDate.toLocaleDateString("ar-EG", {
        year: "numeric",
        month: "long",
        day: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      })
    : "— / —";

  // NEW: Payment status details for display
  const paymentStatusText =
    orderData.paymentStatus === "Paid"
      ? "تم الدفع بنجاح"
      : paymentMethod === "COD"
      ? "مطلوب تحصيل"
      : "في انتظار التحويل";
  const paymentStatusColor =
    orderData.paymentStatus === "Paid" ? "text-green-700" : "text-red-600";

  const paymentDetailsHtml = orderData.transactionId
    ? `<p class="text-xs mt-2"><strong>رقم العملية:</strong> <span class="font-mono text-blue-600">${orderData.transactionId}</span></p>`
    : "";

  let itemsHtml = `
        <table class="invoice-table w-full text-black mb-6 border-collapse border border-gray-300">
            <thead>
                <tr class="bg-gray-200 border-b border-gray-400 font-extrabold text-sm">
                    <th class="py-3 px-2 text-right w-1/2">المنتج</th>
                    <th class="py-3 px-2 text-center">الكمية</th>
                    <th class="py-3 px-2 text-center">سعر الوحدة</th>
                    <th class="py-3 px-2 text-left">الإجمالي</th>
                </tr>
            </thead>
            <tbody>`;

  orderData.items.forEach((item) => {
    const itemTotal = item.unitPrice * item.quantity;
    itemsHtml += `
            <tr class="border-b border-gray-300 hover:bg-gray-50">
                <td class="py-2 px-2 text-right">${item.productName}</td>
                <td class="py-2 px-2 text-center">${item.quantity}</td>
                <td class="py-2 px-2 text-center">${item.unitPrice.toLocaleString(
                  "ar-EG",
                  { minimumFractionDigits: 2 }
                )} ج.م</td>
                <td class="py-2 px-2 text-left font-semibold">${itemTotal.toLocaleString(
                  "ar-EG",
                  { minimumFractionDigits: 2 }
                )} ج.م</td>
            </tr>
        `;
  });

  itemsHtml += `</tbody></table>`;

  const fullContent = `
        <div class="invoice-container bg-white p-2 text-black invoice-box">
            <div class="invoice-header mb-6 p-4 bg-orange-100 rounded-t-lg border-b-4 border-orange-600 flex justify-between items-center print:block">
                <div class="text-right">
                    <h3 class="text-4xl font-black text-orange-700 mb-1">Nova.eg</h3>
                    <p class="text-xs text-gray-600">القاهرة، مصر | هاتف: 01xxxxxxxxx</p>
                    <p class="text-xs text-gray-600">رقم الفاتورة: ${displayId}</p>
                </div>
                <div class="text-center bg-red-500 text-white p-3 rounded-lg -mt-10 -mb-10 transform rotate-3 print:hidden">
                    <p class="text-xl font-extrabold">مطلوب: ${orderData.total.toLocaleString(
                      "ar-EG",
                      { minimumFractionDigits: 2 }
                    )} ج.م</p>
                    <p class="text-sm">طريقة الدفع: ${paymentMethod}</p>
                </div>
            </div>

            <div class="grid grid-cols-3 gap-4 mb-6 text-sm text-gray-800 border-b border-gray-300 pb-4">
                <div>
                    <p class="font-bold text-orange-600">بيانات العميل:</p>
                    <p>${orderData.customer_name || "ضيف"}</p>
                    <p>${orderData.customer_identifier || "—"}</p>
                </div>
                <div>
                    <p class="font-bold text-orange-600">عنوان الشحن:</p>
                    <p>${orderData.customer_governorate || "—"} / ${
    orderData.customer_city || "—"
  }</p>
                    <p class="text-sm text-gray-700">${
                      orderData.customer_address || "—"
                    }</p> 
                </div>
                <div class="text-left">
                    <p class="font-bold text-orange-600">تاريخ ووقت الطلب:</p>
                    <p class="text-blue-600">${date}</p>
                    
                    <p class="font-bold mt-3 text-orange-600">حالة الدفع:</p>
                    <p class="font-semibold ${paymentStatusColor}">${paymentStatusText}</p>
                    ${paymentDetailsHtml}

                    <p class="font-bold mt-3 text-orange-600">حالة الشحن:</p>
                    <p class="font-semibold text-green-600">${
                      orderData.status
                    }</p>
                </div>
            </div>
            
            <h4 class="text-xl font-bold mb-3 text-gray-700 border-b pb-1">تفاصيل المنتجات</h4>
            ${itemsHtml}
            
            <div class="mt-8 pt-4 text-sm text-gray-800 flex justify-end">
                <div class="w-full max-w-sm">
                    <div class="flex justify-between py-1">
                        <p>الإجمالي الفرعي:</p><p class="font-semibold text-right">${(
                          orderData.subTotal || 0
                        ).toLocaleString("ar-EG", {
                          minimumFractionDigits: 2,
                        })} ج.م</p>
                    </div>
                    ${
                      couponDiscount > 0
                        ? `
                        <div class="flex justify-between py-1 text-red-600 font-bold border-b border-gray-300">
                            <p>خصم الكوبون ${
                              couponCode ? `(${couponCode})` : ""
                            }:</p><p class="text-right">-${couponDiscount.toLocaleString(
                            "ar-EG",
                            { minimumFractionDigits: 2 }
                          )} ج.م</p>
                        </div>
                    `
                        : ""
                    }
                    <div class="flex justify-between py-1 border-b-2 border-gray-500">
                        <p>تكلفة الشحن:</p><p class="font-semibold text-right">${(
                          orderData.shippingCost || 0
                        ).toLocaleString("ar-EG", {
                          minimumFractionDigits: 2,
                        })} ج.م</p>
                    </div>
                    <div class="flex justify-between items-center mt-3 p-2 bg-orange-100 rounded-lg">
                        <h4 class="text-2xl font-extrabold text-black">الإجمالي المطلوب:</h4>
                        <h4 class="text-2xl font-extrabold text-orange-700 text-right">${orderData.total.toLocaleString(
                          "ar-EG",
                          { minimumFractionDigits: 2 }
                        )} ج.م</h4>
                    </div>
                </div>
            </div>
            
            <div class="invoice-footer mt-10 pt-4 border-t-2 border-dashed border-gray-400 text-center">
                <p class="text-xs text-gray-500 mb-4">نشكركم على ثقتكم في نوفا. لخدمة العملاء يرجى التواصل على الرقم أعلاه.</p>
                <svg id="barcode-svg-${docId}" class="mx-auto mt-4"></svg> 
                <p class="text-xs font-mono mt-1 text-gray-500">${displayId}</p>
            </div>

            <div class="flex justify-center gap-3 mt-8 print:hidden">
                <button onclick="window.print()" class="btn-primary bg-blue-500 hover:bg-blue-600 text-white">طباعة الفاتورة</button>
                <button onclick="closeInvoiceModal()" class="btn-secondary bg-gray-500 hover:bg-gray-600 text-white">إغلاق</button>
            </div>
        </div>
    `;

  modalContent.innerHTML = fullContent;
  document.getElementById("invoice-modal").classList.add("open");

  // --- Barcode Generation Logic ---
  const barcodeElementId = `barcode-svg-${docId}`;

  // نستخدم setTimeout لضمان أن الـ SVG تم تحميله في الـ DOM قبل محاولة رسم الباركود
  setTimeout(() => {
    JsBarcode(`#${barcodeElementId}`, displayId, {
      // Use displayId (sequential ID) for barcode value
      format: "CODE128", // Standard professional barcode format
      displayValue: false, // Hide text below barcode, as we print it separately
      width: 2, // Bar width
      height: 50, // Bar height
      margin: 10, // Margin around the barcode
    });
  }, 100);
}

// --- History Module (NEW) ---
function renderHistoryModule() {
  const container = document.getElementById("module-container");
  container.innerHTML = `
         <div class="bg-zinc-800 p-6 rounded-lg shadow-lg">
             <h3 class="text-xl font-bold mb-4 border-b border-zinc-700 pb-2">سجل التغييرات والتدقيق</h3>
             <div id="history-list" class="overflow-x-auto">
                 <p class="text-center text-gray-500">جاري تحميل السجل...</p>
             </div>
         </div>
     `;
  loadHistoryTable();
}

async function loadHistoryTable() {
  const listContainer = document.getElementById("history-list");
  listContainer.innerHTML =
    '<p class="text-center text-gray-500">جاري تحميل السجل...</p>';
  try {
    // Fetch history records
    const snapshot = await HISTORY_COLLECTION.orderBy("timestamp", "desc")
      .limit(25)
      .get();

    let html = `
            <table class="admin-table w-full whitespace-nowrap">
                <thead>
                    <tr>
                        <th>التاريخ والوقت</th>
                        <th>الحدث</th>
                        <th>الكيان</th>
                        <th>المسؤول</th>
                    </tr>
                </thead>
                <tbody>`;

    snapshot.forEach((doc) => {
      const data = doc.data();
      const timestamp = data.timestamp?.toDate
        ? new Date(data.timestamp.toDate()).toLocaleString("ar-EG", {
            day: "2-digit",
            month: "short",
            year: "numeric",
            hour: "2-digit",
            minute: "2-digit",
          })
        : "—";
      const userDisplay = adminDetailsMap.has(data.admin_uid)
        ? adminDetailsMap.get(data.admin_uid)
        : data.admin_uid.substring(0, 8) + "...";

      html += `
                <tr class="hover:bg-zinc-700">
                    <td class="text-xs">${timestamp}</td>
                    <td>${data.action}</td>
                    <td>${data.entityType} #${
        data.entityId?.substring(0, 8) || "—"
      }</td>
                    <td>${userDisplay}</td>
                </tr>`;
    });

    html += `</tbody></table>`;
    listContainer.innerHTML = html;

    if (snapshot.empty) {
      listContainer.innerHTML =
        '<p class="text-center text-gray-500 mt-5">لا توجد سجلات حتى الآن.</p>';
    }
  } catch (error) {
    console.error("Error loading history:", error);
    listContainer.innerHTML = `<p class="text-center text-red-500 mt-5">خطأ في تحميل السجل: ${error.message}</p>`;
  }
}

// --- D. Coupons (MODIFIED) ---
function openAddCouponModal() {
  document.getElementById("add-coupon-modal").classList.add("open");
  document.getElementById("add-coupon-form").reset();
}

function closeAddCouponModal() {
  document.getElementById("add-coupon-modal").classList.remove("open");
  document.getElementById("add-coupon-form").reset();
}

function renderCouponsModule() {
  const container = document.getElementById("module-container");
  container.innerHTML = `
        <div class="mb-6 flex justify-end">
            <button class="btn-primary" onclick="openAddCouponModal()">
                <i class="fa-solid fa-tags ml-2"></i> إضافة كوبون جديد
            </button>
        </div>
        <div class="bg-zinc-800 p-6 rounded-lg shadow-lg">
            <h3 class="text-xl font-bold mb-4 border-b border-zinc-700 pb-2">قائمة الكوبونات النشطة والمنتهية</h3>
            <div id="coupons-list" class="overflow-x-auto">
                <p class="text-center text-gray-500">جاري تحميل الكوبونات...</p>
            </div>
        </div>
    `;
  loadCouponsTable();
}

async function handleCouponSubmit(e) {
  e.preventDefault();
  const btn = document.getElementById("coupon-submit-btn");
  btn.textContent = "... جاري الإضافة";
  btn.disabled = true;

  const couponData = {
    code: document.getElementById("coupon-code").value.toUpperCase().trim(),
    type: document.getElementById("coupon-type").value, // 'percentage' or 'fixed'
    discount: parseFloat(document.getElementById("coupon-discount").value),
    expiryDate: document.getElementById("coupon-expiry").value,
    createdAt: firebase.firestore.FieldValue.serverTimestamp(),
  };

  // Check if coupon code already exists
  if (allCoupons.has(couponData.code)) {
    showToast("رمز الكوبون موجود بالفعل.", "error");
    btn.textContent = "إضافة الكوبون";
    btn.disabled = false;
    return;
  }

  try {
    const ref = await db
      .collection(`${PUBLIC_DATA_ROOT}/coupons`)
      .add(couponData);
    logAction(
      "Coupon",
      `تم إضافة كوبون جديد: ${couponData.code} (${couponData.type})`,
      ref.id
    );
    showToast("تم إضافة الكوبون بنجاح!", "success");
    closeAddCouponModal();
    await fetchAllCouponsForLookup(); // <--- هذا يضمن تحديث الـ Map وعرض البيانات الصحيحة
  } catch (error) {
    console.error("Error adding coupon: ", error);
    showToast("خطأ في إضافة الكوبون.", "error");
  } finally {
    btn.textContent = "إضافة الكوبون";
    btn.disabled = false;
  }
}

async function loadCouponsTable() {
  // Data is loaded from cache (allCoupons) by fetchAllCouponsForLookup, which is called on login/module load
  const listContainer = document.getElementById("coupons-list");
  listContainer.innerHTML =
    '<p class="text-center text-gray-500">جاري تحميل الكوبونات...</p>';

  if (allCoupons.size === 0) {
    listContainer.innerHTML =
      '<p class="text-center text-gray-500 mt-5">لا توجد كوبونات متاحة.</p>';
    return;
  }

  const today = new Date();
  today.setHours(0, 0, 0, 0);

  let html = `
        <table class="admin-table w-full whitespace-nowrap">
            <thead>
                <tr>
                    <th>الرمز</th>
                    <th>الخصم</th>
                    <th>تاريخ الانتهاء</th>
                    <th>الحالة</th>
                    <th>الإجراء</th>
                </tr>
            </thead>
            <tbody>`;

  allCoupons.forEach((data, code) => {
    // استخدام (data, code) لتجنب مشكلة الـ UNDEFINED
    // Find Firestore Document ID from cached data
    const docId = data.id;

    const expiryDate = new Date(data.expiryDate);
    // Adjust expiry date check for a full-day validity
    expiryDate.setHours(23, 59, 59, 999);

    const isExpired = expiryDate < today;
    const statusDisplay = isExpired
      ? `<span class="text-red-500 font-bold">منتهي</span>`
      : `<span class="text-green-500 font-bold">شغال</span>`;

    const discountValueDisplay =
      data.type === "percentage"
        ? `${data.discount}% (من إجمالي المنتجات)`
        : `${data.discount.toLocaleString("ar-EG", {
            minimumFractionDigits: 2,
          })} ج.م (ثابت)`;

    html += `
            <tr class="hover:bg-zinc-700 ${isExpired ? "opacity-60" : ""}">
                <td class="font-mono text-orange-400">${code}</td> 
                <td>${discountValueDisplay}</td>
                <td>${data.expiryDate || "—"}</td>
                <td>${statusDisplay}</td>
                <td>
                    <button class="btn-secondary text-sm bg-red-600 hover:bg-red-700" onclick="deleteDocument('${docId}', 'coupons', false, 'Coupon')">حذف</button>
                </td>
            </tr>`;
  });

  html += `</tbody></table>`;
  listContainer.innerHTML = html;
}

// --- SHIPPING MODULE IMPLEMENTATION ---
function renderShippingModule() {
  const container = document.getElementById("module-container");
  container.innerHTML = `
        <div class="mb-6">
            <p class="text-gray-400 mb-4">من هنا يمكنك تعديل أسعار الشحن للمحافظات المختلفة. سيتم تطبيق السعر الجديد على الطلبات اليدوية والآلية فور حفظه.</p>
        </div>
        <div class="bg-zinc-800 p-6 rounded-lg shadow-lg">
            <h3 class="text-xl font-bold mb-4 border-b border-zinc-700 pb-2">أسعار الشحن حسب المحافظة</h3>
            <div id="shipping-rates-list" class="overflow-x-auto">
                <p class="text-center text-gray-500">جاري تحميل أسعار الشحن...</p>
            </div>
        </div>
    `;
  loadShippingRates();
}

async function loadShippingRates() {
  const listContainer = document.getElementById("shipping-rates-list");
  listContainer.innerHTML =
    '<p class="text-center text-gray-500">جاري تحميل أسعار الشحن...</p>';

  try {
    // نستخدم الدالة التي تم استدعاؤها بالفعل في checkAdminAccess لتحديث GOVERNORATES_AND_CITIES
    // ولكن نستدعيها هنا مرة أخرى للتأكد من أحدث البيانات (أو نعتمد على البيانات المحملة حديثاً)
    await loadShippingRatesFromFirestore();

    let html = `
            <table class="admin-table w-full whitespace-nowrap">
                <thead>
                    <tr>
                        <th>المحافظة</th>
                        <th>المدن والمناطق (مثال)</th>
                        <th>سعر الشحن الحالي (ج.م)</th>
                        <th>السعر الجديد</th>
                        <th>الإجراء</th>
                    </tr>
                </thead>
                <tbody>`;

    // استخدام البيانات المحلية المحدثة
    Object.keys(GOVERNORATES_AND_CITIES).forEach((governorate) => {
      const currentRate = GOVERNORATES_AND_CITIES[governorate].rate;
      // عرض أول 5 مدن فقط
      const cities =
        GOVERNORATES_AND_CITIES[governorate].cities.slice(0, 5).join("، ") +
        (GOVERNORATES_AND_CITIES[governorate].cities.length > 5 ? "..." : "");

      // استخدام governorate.replace(/\s+/g, '-') لإنشاء معرّف صحيح
      const inputId = `shipping-rate-${governorate.replace(/\s+/g, "-")}`;

      html += `
                <tr class="hover:bg-zinc-700">
                    <td class="font-bold">${governorate}</td>
                    <td class="text-sm text-gray-400 max-w-xs truncate" title="${GOVERNORATES_AND_CITIES[
                      governorate
                    ].cities.join("، ")}">${cities}</td>
                    <td class="text-yellow-400 font-bold">${currentRate.toLocaleString(
                      "ar-EG"
                    )} ج.م</td>
                    <td>
                        <input type="number" id="${inputId}" 
                                         value="${currentRate}" min="0" step="5" 
                                         class="w-24 bg-zinc-700 border border-zinc-600 rounded p-2 text-white">
                    </td>
                    <td>
                        <button class="btn-primary text-sm" onclick="updateShippingRate('${governorate}')">
                            تحديث السعر
                        </button>
                    </td>
                </tr>`;
    });

    html += `</tbody></table>`;
    listContainer.innerHTML = html;
  } catch (error) {
    console.error("Error loading shipping rates:", error);
    listContainer.innerHTML = `<p class="text-center text-red-500 mt-5">خطأ في تحميل أسعار الشحن: ${error.message}</p>`;
  }
}

async function updateShippingRate(governorate) {
  const inputId = `shipping-rate-${governorate.replace(/\s+/g, "-")}`;
  const inputElement = document.getElementById(inputId);
  const newRate = parseInt(inputElement.value, 10);

  if (isNaN(newRate) || newRate < 0) {
    showToast("يرجى إدخال سعر شحن صحيح.", "error");
    return;
  }

  // منع التحديث إذا لم يتغير السعر
  if (GOVERNORATES_AND_CITIES[governorate].rate === newRate) {
    showToast("لم يتم تغيير السعر.", "error");
    return;
  }

  try {
    // حفظ السعر الجديد في قاعدة البيانات
    await SHIPPING_RATES_REF.set(
      {
        [governorate]: newRate,
      },
      { merge: true }
    );

    // تحديث البيانات المحلية
    GOVERNORATES_AND_CITIES[governorate].rate = newRate;

    logAction("Shipping", `تم تحديث سعر شحن ${governorate} إلى ${newRate} ج.م`);
    showToast(`تم تحديث سعر شحن ${governorate} بنجاح!`, "success");

    // إعادة تحميل الجدول لعرض التحديث
    loadShippingRates();
  } catch (error) {
    console.error("Error updating shipping rate:", error);
    showToast(
      `خطأ في تحديث سعر الشحن: ${error.message}. تأكد من صلاحيات Firebase.`,
      "error"
    );
  }
}

// --- NEW SETTINGS MODULE ---
function renderSettingsModule() {
  const container = document.getElementById("module-container");
  container.innerHTML = `
         <div class="mb-6 flex justify-end">
             <button class="btn-primary" onclick="openPaymentSettingsModal()">
                 <i class="fa-solid fa-credit-card ml-2"></i> تعديل خيارات الدفع
             </button>
         </div>
         <div class="bg-zinc-800 p-6 rounded-lg shadow-lg">
             <h3 class="text-xl font-bold mb-4 border-b border-zinc-700 pb-2">خيارات الدفع الحالية</h3>
             <div class="space-y-4">
                 <p><strong>فودافون كاش:</strong> <span class="text-green-400 font-mono">${
                   paymentSettings.VodafoneCash || "غير مُعين"
                 }</span></p>
                 <p><strong>إنستا باي:</strong> <span class="text-green-400 font-mono">${
                   paymentSettings.InstaPay || "غير مُعين"
                 }</span></p>
                 <p><strong>تحويل بنكي:</strong> <span class="text-gray-400">${
                   paymentSettings.BankTransfer || "غير مُعين"
                 }</span></p>
             </div>
         </div>
     `;
}

function openPaymentSettingsModal() {
  document.getElementById("vodafone-cash-number").value =
    paymentSettings.VodafoneCash || "";
  document.getElementById("instapay-id").value = paymentSettings.InstaPay || "";
  document.getElementById("bank-transfer-details").value =
    paymentSettings.BankTransfer || "";
  document.getElementById("payment-settings-modal").classList.add("open");
}

function closePaymentSettingsModal() {
  document.getElementById("payment-settings-modal").classList.remove("open");
}

async function handlePaymentSettingsSubmit(e) {
  e.preventDefault();
  const submitBtn = document.getElementById("payment-settings-submit-btn");
  submitBtn.textContent = "... جاري الحفظ";
  submitBtn.disabled = true;

  const newSettings = {
    VodafoneCash: document.getElementById("vodafone-cash-number").value.trim(),
    InstaPay: document.getElementById("instapay-id").value.trim(),
    BankTransfer: document.getElementById("bank-transfer-details").value.trim(),
  };

  try {
    await PAYMENT_SETTINGS_REF.set(newSettings);
    paymentSettings = newSettings;
    logAction("System", `تم تحديث إعدادات الدفع`);
    showToast("تم حفظ إعدادات الدفع بنجاح!", "success");
    closePaymentSettingsModal();
    renderSettingsModule();
  } catch (error) {
    console.error("Error saving payment settings:", error);
    showToast(`خطأ في حفظ الإعدادات: ${error.message}`, "error");
  } finally {
    submitBtn.textContent = "حفظ الإعدادات";
    submitBtn.disabled = false;
  }
}

// --- NEW PAYMENT CONFIRMATION LOGIC ---
let currentOrderDataForPayment = {};

async function openAddPaymentModal() {
  const orderId = document.getElementById("edit-order-id").value;
  const doc = await db
    .collection(`${PUBLIC_DATA_ROOT}/orders`)
    .doc(orderId)
    .get();
  if (!doc.exists) return;
  currentOrderDataForPayment = doc.data(); // Cache the data

  const displayId = currentOrderDataForPayment.seqId || orderId.substring(0, 8);
  const paymentMethod = currentOrderDataForPayment.paymentMethod || "COD";

  document.getElementById("payment-order-id").value = orderId;
  document.getElementById("payment-order-id-display").textContent = displayId;
  document.getElementById("payment-method-display").textContent = paymentMethod;
  document.getElementById("payment-required-amount").textContent =
    currentOrderDataForPayment.total.toLocaleString("ar-EG", {
      minimumFractionDigits: 2,
    }) + " ج.م";

  // Prefill with existing data if payment was attempted or recorded
  document.getElementById("payment-amount").value =
    currentOrderDataForPayment.amountPaid ||
    currentOrderDataForPayment.total ||
    "";
  document.getElementById("payment-transaction-id").value =
    currentOrderDataForPayment.transactionId || "";
  document.getElementById("payment-notes").value =
    currentOrderDataForPayment.paymentNotes || "";

  // Toggle Transaction ID field visibility based on payment method
  const transactionField = document.getElementById("transaction-id-field");
  if (paymentMethod === "COD") {
    transactionField.classList.add("hidden");
    document
      .getElementById("payment-transaction-id")
      .removeAttribute("required");
  } else {
    transactionField.classList.remove("hidden");
    document
      .getElementById("payment-transaction-id")
      .setAttribute("required", "required");
  }

  document.getElementById("add-payment-modal").classList.add("open");
}

function closeAddPaymentModal() {
  document.getElementById("add-payment-modal").classList.remove("open");
  document.getElementById("payment-confirmation-form").reset();
  currentOrderDataForPayment = {};
}

async function handlePaymentConfirmation(e) {
  e.preventDefault();
  const submitBtn = document.getElementById("payment-confirm-btn");
  submitBtn.textContent = "... جاري التأكيد";
  submitBtn.disabled = true;

  const orderId = document.getElementById("payment-order-id").value;
  const amount = parseFloat(document.getElementById("payment-amount").value);
  const transactionIdInput = document.getElementById("payment-transaction-id");
  const transactionId = transactionIdInput.value.trim();
  const notes = document.getElementById("payment-notes").value.trim();
  const requiredAmount = currentOrderDataForPayment.total;
  const paymentMethod = currentOrderDataForPayment.paymentMethod || "COD";

  // Validate Transaction ID for non-COD payments
  if (paymentMethod !== "COD" && !transactionId) {
    showToast(
      "يجب إدخال رقم العملية لإتمام الدفع الإلكتروني/التحويل.",
      "error"
    );
    submitBtn.textContent = "تأكيد الدفع الآن";
    submitBtn.disabled = false;
    return;
  }

  if (amount < requiredAmount) {
    if (
      !confirm(
        `المبلغ المدفوع ${amount} ج.م أقل من الإجمالي المطلوب ${requiredAmount} ج.م. هل تريد التأكيد رغم ذلك؟`
      )
    ) {
      submitBtn.textContent = "تأكيد الدفع الآن";
      submitBtn.disabled = false;
      return;
    }
  }

  const updateData = {
    paymentStatus: "Paid",
    amountPaid: amount,
    // Only save transactionId if it's not COD (COD payments don't require TID)
    transactionId: paymentMethod === "COD" ? null : transactionId,
    paymentNotes: notes,
    paymentConfirmedAt: firebase.firestore.FieldValue.serverTimestamp(),
    lastUpdated: firebase.firestore.FieldValue.serverTimestamp(),
  };

  try {
    await db
      .collection(`${PUBLIC_DATA_ROOT}/orders`)
      .doc(orderId)
      .update(updateData);

    const logId = currentOrderDataForPayment.seqId || orderId.substring(0, 8);
    logAction(
      "Order",
      `تم تأكيد الدفع للطلب #${logId}. رقم العملية: ${
        updateData.transactionId || "N/A"
      }`,
      orderId
    );

    showToast(`تم تأكيد الدفع للطلب #${logId} بنجاح!`, "success");
    closeAddPaymentModal();
    closeEditOrderModal(); // Close the edit modal as well
    loadOrdersTable(); // Refresh the list
  } catch (error) {
    console.error("Error confirming payment:", error);
    showToast(`خطأ في تأكيد الدفع: ${error.message}`, "error");
  } finally {
    submitBtn.textContent = "تأكيد الدفع الآن";
    submitBtn.disabled = false;
  }
}

// --- Admin Module Functions ---
function openAddAdminModal() {
  document.getElementById("add-admin-modal").classList.add("open");
  document.getElementById("add-admin-form").reset();
}

function closeAddAdminModal() {
  document.getElementById("add-admin-modal").classList.remove("open");
  document.getElementById("add-admin-form").reset();
}

function renderAdminsModule() {
  const container = document.getElementById("module-container");
  container.innerHTML = `
        <div class="mb-6 flex justify-end">
            <button class="btn-primary" onclick="openAddAdminModal()">
                <i class="fa-solid fa-user-plus ml-2"></i> إضافة مشرف
            </button>
        </div>
        <div class="bg-zinc-800 p-6 rounded-lg shadow-lg">
            <h3 class="text-xl font-bold mb-4 border-b border-zinc-700 pb-2">قائمة المشرفين المصرح لهم</h3>
            <div id="admins-list" class="overflow-x-auto">
                <p class="text-center text-gray-500">جاري تحميل المشرفين...</p>
            </div>
        </div>
    `;
  loadAdminsTable();
}

async function handleAdminSubmit(e) {
  e.preventDefault();
  const adminName = document.getElementById("admin-name").value.trim();
  const identifier = document.getElementById("admin-identifier").value.trim();
  const submitBtn = document.getElementById("admin-submit-btn");
  submitBtn.textContent = "... جاري الإضافة";
  submitBtn.disabled = true;

  try {
    let uidToAdd = identifier;

    // If it looks like an email, prompt the user that they should enter UID
    if (identifier.includes("@") && identifier.includes(".")) {
      showToast(
        "يرجى إدخال الـ UID الخاص بالمستخدم مباشرةً لضمان الدقة (لا يمكن البحث عن البريد من هنا).",
        "error"
      );
      submitBtn.textContent = "إضافة كمشرف";
      submitBtn.disabled = false;
      return;
    }

    if (authorizedAdmins.indexOf(uidToAdd) !== -1) {
      showToast("هذا المستخدم هو بالفعل مشرف!", "error");
      submitBtn.textContent = "إضافة كمشرف";
      submitBtn.disabled = false;
      return;
    }

    const newUids = [...authorizedAdmins, uidToAdd];
    const newDetails = { ...Object.fromEntries(adminDetailsMap) }; // Convert Map to object for update
    newDetails[uidToAdd] = { name: adminName }; // Store the name corresponding to the UID

    // 2. Perform atomic update in Firestore
    // NOTE: This requires the following rule in Firestore Security Rules:
    // match /settings/admin_users { allow write: if request.auth.uid == 'Mh8yzPwCrLPeprfQb3VUQswS3Af1'; }
    await ADMIN_USERS_REF.set({ uids: newUids, details: newDetails });

    logAction(
      "Admin Management",
      `تم إضافة مشرف جديد: ${adminName} (${uidToAdd.substring(0, 8)}...)`,
      uidToAdd
    );
    showToast(
      "تم إضافة المشرف بنجاح! سيتم تطبيق الصلاحيات بعد تحديث قواعد الأمان.",
      "success"
    );

    await fetchAuthorizedAdmins(); // Refresh local state and UI
    closeAddAdminModal();
    loadAdminsTable();
  } catch (error) {
    console.error("Error adding admin:", error);
    showToast(
      `خطأ في الإضافة: ${error.message}. تأكد من قواعد الأمان.`,
      "error"
    );
  } finally {
    submitBtn.textContent = "إضافة كمشرف";
    submitBtn.disabled = false;
  }
}

async function loadAdminsTable() {
  const listContainer = document.getElementById("admins-list");
  listContainer.innerHTML =
    '<p class="text-center text-gray-500">جاري تحميل المشرفين...</p>';

  await fetchAuthorizedAdmins();

  let html = `
        <table class="admin-table w-full whitespace-nowrap">
            <thead>
                <tr>
                    <th>الاسم</th>
                    <th>UID (المعرف)</th>
                    <th>الحالة</th>
                    <th>الإجراء</th>
                </tr>
            </thead>
            <tbody>`;

  if (authorizedAdmins.length === 0) {
    html += `<tr><td colspan="4" class="text-center text-gray-500">لا يوجد مشرفون مسجلون.</td></tr>`;
  } else {
    authorizedAdmins.forEach((uid) => {
      const isPrimaryAdmin = uid === ADMIN_UID;
      const name = adminDetailsMap.has(uid)
        ? adminDetailsMap.get(uid)
        : "غير معروف";

      // Logic to mask the UID for security
      const displayUid =
        uid.substring(0, 4) + "****" + uid.substring(uid.length - 4);
      const isCurrentUser = uid === auth.currentUser?.uid;

      html += `
                <tr class="hover:bg-zinc-700">
                    <td class="font-bold">${name}</td>
                    <td class="font-mono text-xs text-gray-500">${displayUid}</td>
                    <td>${
                      isPrimaryAdmin
                        ? '<span class="text-orange-400">المدير الرئيسي</span>'
                        : "مشرف عادي"
                    }</td>
                    <td>
                        ${
                          isCurrentUser || isPrimaryAdmin
                            ? '<span class="text-gray-500 text-sm">لا يمكن إزالة الحساب الحالي/الرئيسي</span>'
                            : `<button class="btn-secondary text-sm bg-red-600 hover:bg-red-700" onclick="removeAdminUser('${uid}')">إزالة</button>`
                        }
                    </td>
                </tr>`;
    });
  }

  html += `</tbody></table>`;
  listContainer.innerHTML = html;
}

async function removeAdminUser(uid) {
  // NEW FIX: Prevent self-deletion
  if (uid === auth.currentUser?.uid) {
    showToast("لا يمكنك حذف حسابك الحالي من قائمة المشرفين.", "error");
    return;
  }
  // Original logic for preventing primary admin deletion
  if (uid === ADMIN_UID) {
    showToast("لا يمكن حذف المدير الرئيسي.", "error");
    return;
  }

  if (
    confirm(`هل أنت متأكد من إزالة المشرف بالـ UID: ${uid.substring(0, 8)}؟`)
  ) {
    try {
      const newUids = authorizedAdmins.filter((id) => id !== uid);

      const newDetails = { ...Object.fromEntries(adminDetailsMap) };
      delete newDetails[uid]; // Remove details of the removed admin

      await ADMIN_USERS_REF.set({ uids: newUids, details: newDetails });

      logAction(
        "Admin Management",
        `تم إزالة المشرف: ${uid.substring(0, 8)}`,
        uid
      );
      showToast("تمت إزالة المشرف بنجاح.", "success");

      await fetchAuthorizedAdmins();
      loadAdminsTable();
    } catch (error) {
      console.error("Error removing admin:", error);
      showToast(`خطأ في الإزالة: ${error.message}.`, "error");
    }
  }
}

// --- General Delete Function ---
async function deleteDocument(
  docId,
  collectionName,
  isCustomer = false,
  entityType = null
) {
  if (confirm(`هل أنت متأكد من حذف هذا المستند من ${collectionName}؟`)) {
    try {
      await db
        .collection(`${PUBLIC_DATA_ROOT}/${collectionName}`)
        .doc(docId)
        .delete();

      const logEntity = entityType || (isCustomer ? "Customer" : "Document");
      logAction(logEntity, `تم حذف المستند: ${docId.substring(0, 8)}`, docId);

      if (isCustomer) {
        console.warn(
          "Auth user deletion requires Firebase Admin SDK. Only Firestore record deleted."
        );
        fetchAllCustomersForLookup(); // Refresh customers cache after deletion
      }

      showToast("تم الحذف بنجاح!", "success");
      // Reload the active module
      if (collectionName === "coupons") {
        await fetchAllCouponsForLookup(); // Refresh coupon cache after deletion
      }
      loadModule(currentModule);
    } catch (error) {
      console.error("Error deleting document: ", error);
      showToast("خطأ في عملية الحذف.", "error");
    }
  }
}

// Close Autocomplete List when clicking outside
window.onclick = function (event) {
  // FIX: Ensure checks for nested product autocompletes are correct
  if (
    !event.target.matches(".order-product-name-input") &&
    !event.target.matches("#order-customer-identifier") &&
    !event.target.closest(".autocomplete-container")
  ) {
    document.querySelectorAll(".autocomplete-list").forEach((list) => {
      list.classList.add("hidden");
    });
  }
};

// Run access check on load
window.onload = checkAdminAccess;
// --- E. Returns Management ---

function renderReturnsModule() {
    const container = document.getElementById('module-container');
    container.innerHTML = `
        <div class="bg-zinc-800 p-6 rounded-lg shadow-lg">
            <h3 class="text-xl font-bold mb-4 border-b border-zinc-700 pb-2">طلبات الاسترجاع المقدمة</h3>
            <div id="returns-list" class="overflow-x-auto">
                <p class="text-center text-gray-500">جاري تحميل الطلبات...</p>
            </div>
        </div>
    `;
    loadReturnsTable();
}

async function loadReturnsTable() {
    const listContainer = document.getElementById('returns-list');
    listContainer.innerHTML = '<p class="text-center text-gray-500">جاري التحميل...</p>';

    try {
        // جلب البيانات من المسار الصحيح
        const snapshot = await db.collection('artifacts').doc('novaegy')
                                 .collection('public').doc('data')
                                 .collection('returns')
                                 .orderBy('date', 'desc')
                                 .get();

        if (snapshot.empty) {
            listContainer.innerHTML = '<p class="text-center text-gray-500 mt-5">لا توجد طلبات استرجاع حالياً.</p>';
            return;
        }

        let html = `
            <table class="admin-table w-full whitespace-nowrap text-sm">
                <thead>
                    <tr>
                        <th>التاريخ</th>
                        <th>رقم الطلب</th>
                        <th>المنتج</th>
                        <th>السبب</th>
                        <th>الحالة</th>
                        <th>الإجراءات</th>
                    </tr>
                </thead>
                <tbody>`;

        snapshot.forEach(doc => {
            const data = doc.data();
            const date = data.date ? new Date(data.date.toDate()).toLocaleDateString('ar-EG') : '---';
            
            // تحديد لون الحالة
            let statusColor = 'text-yellow-500'; // Pending
            let statusText = 'قيد الانتظار';
            
            if(data.status === 'Approved') { statusColor = 'text-green-500'; statusText = 'تم الموافقة'; }
            else if(data.status === 'Rejected') { statusColor = 'text-red-500'; statusText = 'مرفوض'; }

            html += `
                <tr class="hover:bg-zinc-700 border-b border-zinc-700">
                    <td>${date}</td>
                    <td class="font-mono font-bold text-orange-400">${data.orderId}</td>
                    <td>${data.product || 'كل الطلب'}</td>
                    <td class="max-w-xs truncate" title="${data.reason}">${data.reason}</td>
                    <td class="${statusColor} font-bold">${statusText}</td>
                    <td>
                        ${data.status === 'Pending' ? `
                            <button onclick="updateReturnStatus('${doc.id}', 'Approved')" class="bg-green-600 hover:bg-green-700 text-white px-3 py-1 rounded text-xs ml-2">قبول</button>
                            <button onclick="updateReturnStatus('${doc.id}', 'Rejected')" class="bg-red-600 hover:bg-red-700 text-white px-3 py-1 rounded text-xs">رفض</button>
                        ` : `<span class="text-gray-500 text-xs">مكتمل</span>`}
                    </td>
                </tr>
            `;
        });

        html += `</tbody></table>`;
        listContainer.innerHTML = html;

    } catch (error) {
        console.error("Error loading returns:", error);
        listContainer.innerHTML = `<p class="text-center text-red-500">حدث خطأ في التحميل.</p>`;
    }
}

// دالة لتحديث الحالة (قبول أو رفض)
async function updateReturnStatus(docId, newStatus) {
    if(!confirm(`هل أنت متأكد من تغيير حالة الطلب إلى ${newStatus === 'Approved' ? 'مقبول' : 'مرفوض'}؟`)) return;

    try {
        await db.collection('artifacts').doc('novaegy')
                .collection('public').doc('data')
                .collection('returns')
                .doc(docId)
                .update({ status: newStatus });
        
        showToast(`تم تحديث الحالة إلى ${newStatus}`, 'success');
        loadReturnsTable(); // تحديث الجدول
    } catch (error) {
        console.error(error);
        showToast('فشل التحديث', 'error');
    }
}
// --- دالة جلب المرتجعات ---
function loadReturns() {
    const tableBody = document.getElementById('returns-table-body');
    
    // إظهار علامة تحميل
    tableBody.innerHTML = '<tr><td colspan="7" class="text-center p-4"><i class="fa-solid fa-spinner fa-spin text-orange-500"></i> جاري تحميل الطلبات...</td></tr>';

    // الاستماع للمسار الصحيح في Firestore
    db.collection('artifacts').doc('novaegy').collection('public').doc('data').collection('returns')
        .orderBy('date', 'desc') // الأحدث أولاً
        .onSnapshot((snapshot) => {
            
            if (snapshot.empty) {
                tableBody.innerHTML = '<tr><td colspan="7" class="text-center p-4 text-gray-500">لا توجد طلبات استرجاع حالياً.</td></tr>';
                return;
            }

            tableBody.innerHTML = ''; // تفريغ الجدول

            snapshot.forEach(async (doc) => {
                const data = doc.data();
                const returnId = doc.id;
                
                // تنسيق التاريخ
                const dateStr = data.date ? new Date(data.date.toDate()).toLocaleDateString('ar-EG') : 'غير محدد';

                // تحديد لون الحالة
                let statusBadge = '';
                if(data.status === 'Pending') statusBadge = '<span class="px-2 py-1 rounded bg-yellow-500/20 text-yellow-500 text-xs font-bold">قيد المراجعة</span>';
                else if(data.status === 'Approved') statusBadge = '<span class="px-2 py-1 rounded bg-green-500/20 text-green-500 text-xs font-bold">مقبول</span>';
                else if(data.status === 'Rejected') statusBadge = '<span class="px-2 py-1 rounded bg-red-500/20 text-red-500 text-xs font-bold">مرفوض</span>';

                // إنشاء صف الجدول
                // ملاحظة: نضع "جاري التحميل" مكان اسم العميل حتى نجلبه بالـ UID
                const rowHTML = `
                    <tr class="hover:bg-zinc-700 transition" id="row-${returnId}">
                        <td class="font-mono text-orange-300">${data.orderId}</td>
                        <td id="customer-name-${returnId}" class="text-gray-400 text-sm">...</td>
                        <td>${data.product || 'غير محدد'}</td>
                        <td class="max-w-xs truncate" title="${data.reason}">${data.reason}</td>
                        <td>${statusBadge}</td>
                        <td class="text-xs text-gray-400">${dateStr}</td>
                        <td>
                            ${data.status === 'Pending' ? `
                                <button onclick="updateReturnStatus('${returnId}', 'Approved')" class="bg-green-600 hover:bg-green-700 text-white px-3 py-1 rounded ml-2 text-xs">قبول</button>
                                <button onclick="updateReturnStatus('${returnId}', 'Rejected')" class="bg-red-600 hover:bg-red-700 text-white px-3 py-1 rounded text-xs">رفض</button>
                            ` : '<span class="text-gray-500 text-xs">تم الإجراء</span>'}
                        </td>
                    </tr>
                `;
                tableBody.innerHTML += rowHTML;

                // جلب اسم العميل باستخدام UID المخزن في طلب المرتجع
                if (data.uid) {
                    db.collection('users').doc(data.uid).get().then(userDoc => {
                        const nameCell = document.getElementById(`customer-name-${returnId}`);
                        if (userDoc.exists) {
                            nameCell.innerHTML = `<i class="fa-solid fa-user ml-1"></i> ${userDoc.data().name}`;
                            nameCell.classList.add('text-white');
                        } else {
                            nameCell.textContent = 'مستخدم غير موجود';
                        }
                    });
                }
            });
        });
}