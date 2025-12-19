import React, { useState, useEffect } from 'react';
import { initializeApp } from 'firebase/app';
import { getAuth, createUserWithEmailAndPassword, signInWithEmailAndPassword, signOut, onAuthStateChanged } from 'firebase/auth';
import { getFirestore, collection, addDoc, getDocs, updateDoc, deleteDoc, doc, query, where, orderBy } from 'firebase/firestore';
import { ShoppingCart, User, LogOut, Plus, Edit, Trash2, Package, Home, Search, Menu, X } from 'lucide-react';

const firebaseConfig = {
  apiKey: "AIzaSyAlgiDv9VTTdXvffXl2bwBO8XPGCfpcMhc",
  authDomain: "ssss-a45ca.firebaseapp.com",
  projectId: "ssss-a45ca",
  storageBucket: "ssss-a45ca.firebasestorage.app",
  messagingSenderId: "786687750918",
  appId: "1:786687750918:web:d194a5d86ca7ca9e6a6487",
  measurementId: "G-V5Z038RB59"
};

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);

export default function EcommerceStore() {
  const [user, setUser] = useState(null);
  const [page, setPage] = useState('home');
  const [products, setProducts] = useState([]);
  const [cart, setCart] = useState([]);
  const [orders, setOrders] = useState([]);
  const [allOrders, setAllOrders] = useState([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [isAdmin, setIsAdmin] = useState(false);
  const [showMobileMenu, setShowMobileMenu] = useState(false);
  const [loading, setLoading] = useState(false);

  // Auth forms state
  const [authMode, setAuthMode] = useState('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [authError, setAuthError] = useState('');

  // Admin form state
  const [productForm, setProductForm] = useState({
    name: '',
    price: '',
    description: '',
    image: '',
    category: '',
    stock: ''
  });
  const [editingProduct, setEditingProduct] = useState(null);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
      if (currentUser) {
        setIsAdmin(currentUser.email === 'admin@store.com');
        loadUserOrders(currentUser.uid);
      }
    });
    return unsubscribe;
  }, []);

  useEffect(() => {
    loadProducts();
    if (isAdmin) {
      loadAllOrders();
    }
  }, [isAdmin]);

  const loadProducts = async () => {
    try {
      const querySnapshot = await getDocs(collection(db, 'products'));
      const productsData = querySnapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      }));
      setProducts(productsData);
    } catch (error) {
      console.error('Error loading products:', error);
    }
  };

  const loadUserOrders = async (userId) => {
    try {
      const q = query(collection(db, 'orders'), where('userId', '==', userId), orderBy('timestamp', 'desc'));
      const querySnapshot = await getDocs(q);
      const ordersData = querySnapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      }));
      setOrders(ordersData);
    } catch (error) {
      console.error('Error loading orders:', error);
    }
  };

  const loadAllOrders = async () => {
    try {
      const q = query(collection(db, 'orders'), orderBy('timestamp', 'desc'));
      const querySnapshot = await getDocs(q);
      const ordersData = querySnapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      }));
      setAllOrders(ordersData);
    } catch (error) {
      console.error('Error loading all orders:', error);
    }
  };

  const handleAuth = async (e) => {
    e.preventDefault();
    setAuthError('');
    setLoading(true);

    try {
      if (authMode === 'signup') {
        await createUserWithEmailAndPassword(auth, email, password);
      } else {
        await signInWithEmailAndPassword(auth, email, password);
      }
      setEmail('');
      setPassword('');
      setPage('home');
    } catch (error) {
      setAuthError(error.message);
    } finally {
      setLoading(false);
    }
  };

  const handleLogout = async () => {
    await signOut(auth);
    setCart([]);
    setOrders([]);
    setPage('home');
  };

  const addToCart = (product) => {
    const existingItem = cart.find(item => item.id === product.id);
    if (existingItem) {
      setCart(cart.map(item =>
        item.id === product.id ? { ...item, quantity: item.quantity + 1 } : item
      ));
    } else {
      setCart([...cart, { ...product, quantity: 1 }]);
    }
  };

  const updateCartQuantity = (productId, quantity) => {
    if (quantity <= 0) {
      setCart(cart.filter(item => item.id !== productId));
    } else {
      setCart(cart.map(item =>
        item.id === productId ? { ...item, quantity } : item
      ));
    }
  };

  const placeOrder = async () => {
    if (!user || cart.length === 0) return;

    try {
      const total = cart.reduce((sum, item) => sum + (item.price * item.quantity), 0);
      await addDoc(collection(db, 'orders'), {
        userId: user.uid,
        userEmail: user.email,
        items: cart,
        total,
        status: 'pending',
        timestamp: new Date().toISOString()
      });
      setCart([]);
      await loadUserOrders(user.uid);
      setPage('orders');
      alert('تم تأكيد الطلب بنجاح!');
    } catch (error) {
      console.error('Error placing order:', error);
      alert('حدث خطأ في تأكيد الطلب');
    }
  };

  const handleProductSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);

    try {
      if (editingProduct) {
        await updateDoc(doc(db, 'products', editingProduct.id), {
          ...productForm,
          price: parseFloat(productForm.price),
          stock: parseInt(productForm.stock)
        });
      } else {
        await addDoc(collection(db, 'products'), {
          ...productForm,
          price: parseFloat(productForm.price),
          stock: parseInt(productForm.stock)
        });
      }
      
      setProductForm({ name: '', price: '', description: '', image: '', category: '', stock: '' });
      setEditingProduct(null);
      await loadProducts();
    } catch (error) {
      console.error('Error saving product:', error);
    } finally {
      setLoading(false);
    }
  };

  const deleteProduct = async (productId) => {
    if (window.confirm('هل تريد حذف هذا المنتج؟')) {
      try {
        await deleteDoc(doc(db, 'products', productId));
        await loadProducts();
      } catch (error) {
        console.error('Error deleting product:', error);
      }
    }
  };

  const updateOrderStatus = async (orderId, newStatus) => {
    try {
      await updateDoc(doc(db, 'orders', orderId), { status: newStatus });
      await loadAllOrders();
    } catch (error) {
      console.error('Error updating order:', error);
    }
  };

  const filteredProducts = products.filter(product =>
    product.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    product.category.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const cartTotal = cart.reduce((sum, item) => sum + (item.price * item.quantity), 0);

  return (
    <div className="min-h-screen bg-gray-50" dir="rtl">
      {/* Header */}
      <header className="bg-gradient-to-r from-blue-600 to-purple-600 text-white shadow-lg sticky top-0 z-50">
        <div className="container mx-auto px-4 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-4">
              <button onClick={() => setShowMobileMenu(!showMobileMenu)} className="lg:hidden">
                {showMobileMenu ? <X size={24} /> : <Menu size={24} />}
              </button>
              <h1 className="text-2xl font-bold">متجرنا الإلكتروني</h1>
            </div>

            <nav className={`${showMobileMenu ? 'flex' : 'hidden'} lg:flex absolute lg:relative top-16 lg:top-0 left-0 right-0 bg-blue-600 lg:bg-transparent flex-col lg:flex-row gap-4 p-4 lg:p-0`}>
              <button onClick={() => { setPage('home'); setShowMobileMenu(false); }} className="flex items-center gap-2 hover:bg-blue-700 px-4 py-2 rounded">
                <Home size={20} /> الرئيسية
              </button>
              {user && (
                <>
                  <button onClick={() => { setPage('orders'); setShowMobileMenu(false); }} className="flex items-center gap-2 hover:bg-blue-700 px-4 py-2 rounded">
                    <Package size={20} /> طلباتي
                  </button>
                  <button onClick={() => { setPage('cart'); setShowMobileMenu(false); }} className="flex items-center gap-2 hover:bg-blue-700 px-4 py-2 rounded relative">
                    <ShoppingCart size={20} /> السلة
                    {cart.length > 0 && (
                      <span className="absolute -top-2 -right-2 bg-red-500 text-white text-xs rounded-full w-5 h-5 flex items-center justify-center">
                        {cart.length}
                      </span>
                    )}
                  </button>
                </>
              )}
              {isAdmin && (
                <button onClick={() => { setPage('admin'); setShowMobileMenu(false); }} className="flex items-center gap-2 hover:bg-blue-700 px-4 py-2 rounded">
                  <Plus size={20} /> لوحة التحكم
                </button>
              )}
            </nav>

            <div className="flex items-center gap-4">
              {user ? (
                <div className="flex items-center gap-3">
                  <span className="hidden md:block text-sm">{user.email}</span>
                  <button onClick={handleLogout} className="flex items-center gap-2 bg-red-500 hover:bg-red-600 px-4 py-2 rounded">
                    <LogOut size={18} /> خروج
                  </button>
                </div>
              ) : (
                <button onClick={() => setPage('auth')} className="flex items-center gap-2 bg-green-500 hover:bg-green-600 px-4 py-2 rounded">
                  <User size={18} /> تسجيل دخول
                </button>
              )}
            </div>
          </div>
        </div>
      </header>

      <main className="container mx-auto px-4 py-8">
        {/* Auth Page */}
        {page === 'auth' && (
          <div className="max-w-md mx-auto bg-white rounded-lg shadow-lg p-8">
            <h2 className="text-2xl font-bold mb-6 text-center">
              {authMode === 'login' ? 'تسجيل الدخول' : 'إنشاء حساب جديد'}
            </h2>
            
            <form onSubmit={handleAuth} className="space-y-4">
              <input
                type="email"
                placeholder="البريد الإلكتروني"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full px-4 py-3 border rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                required
              />
              <input
                type="password"
                placeholder="كلمة المرور"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full px-4 py-3 border rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                required
              />
              
              {authError && (
                <p className="text-red-500 text-sm">{authError}</p>
              )}

              <button
                type="submit"
                disabled={loading}
                className="w-full bg-blue-600 hover:bg-blue-700 text-white py-3 rounded-lg font-semibold disabled:opacity-50"
              >
                {loading ? 'جاري التحميل...' : (authMode === 'login' ? 'دخول' : 'إنشاء حساب')}
              </button>
            </form>

            <button
              onClick={() => setAuthMode(authMode === 'login' ? 'signup' : 'login')}
              className="w-full mt-4 text-blue-600 hover:underline"
            >
              {authMode === 'login' ? 'ليس لديك حساب؟ سجل الآن' : 'لديك حساب؟ سجل دخول'}
            </button>
          </div>
        )}

        {/* Home/Products Page */}
        {page === 'home' && (
          <div>
            <div className="mb-8">
              <div className="relative max-w-xl mx-auto">
                <Search className="absolute right-3 top-1/2 transform -translate-y-1/2 text-gray-400" size={20} />
                <input
                  type="text"
                  placeholder="ابحث عن منتج..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="w-full pr-12 pl-4 py-3 border rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
              {filteredProducts.map(product => (
                <div key={product.id} className="bg-white rounded-lg shadow-lg overflow-hidden hover:shadow-xl transition-shadow">
                  <img src={product.image || 'https://via.placeholder.com/300'} alt={product.name} className="w-full h-48 object-cover" />
                  <div className="p-4">
                    <h3 className="font-bold text-lg mb-2">{product.name}</h3>
                    <p className="text-gray-600 text-sm mb-3">{product.description}</p>
                    <div className="flex items-center justify-between mb-3">
                      <span className="text-blue-600 font-bold text-xl">{product.price} جنيه</span>
                      <span className="text-sm text-gray-500">متوفر: {product.stock}</span>
                    </div>
                    <button
                      onClick={() => addToCart(product)}
                      disabled={product.stock <= 0}
                      className="w-full bg-blue-600 hover:bg-blue-700 text-white py-2 rounded-lg disabled:bg-gray-400 disabled:cursor-not-allowed"
                    >
                      {product.stock > 0 ? 'أضف للسلة' : 'نفذت الكمية'}
                    </button>
                  </div>
                </div>
              ))}
            </div>

            {filteredProducts.length === 0 && (
              <div className="text-center py-12">
                <p className="text-gray-500 text-lg">لا توجد منتجات</p>
              </div>
            )}
          </div>
        )}

        {/* Cart Page */}
        {page === 'cart' && (
          <div className="max-w-4xl mx-auto">
            <h2 className="text-3xl font-bold mb-6">سلة التسوق</h2>
            
            {cart.length === 0 ? (
              <div className="bg-white rounded-lg shadow-lg p-12 text-center">
                <ShoppingCart size={64} className="mx-auto text-gray-300 mb-4" />
                <p className="text-gray-500 text-lg">السلة فارغة</p>
              </div>
            ) : (
              <div className="space-y-4">
                {cart.map(item => (
                  <div key={item.id} className="bg-white rounded-lg shadow-lg p-6 flex items-center gap-6">
                    <img src={item.image || 'https://via.placeholder.com/100'} alt={item.name} className="w-24 h-24 object-cover rounded" />
                    <div className="flex-1">
                      <h3 className="font-bold text-lg">{item.name}</h3>
                      <p className="text-blue-600 font-semibold">{item.price} جنيه</p>
                    </div>
                    <div className="flex items-center gap-3">
                      <button onClick={() => updateCartQuantity(item.id, item.quantity - 1)} className="bg-gray-200 hover:bg-gray-300 w-8 h-8 rounded">-</button>
                      <span className="font-semibold">{item.quantity}</span>
                      <button onClick={() => updateCartQuantity(item.id, item.quantity + 1)} className="bg-gray-200 hover:bg-gray-300 w-8 h-8 rounded">+</button>
                    </div>
                    <div className="font-bold text-lg">{(item.price * item.quantity).toFixed(2)} جنيه</div>
                    <button onClick={() => updateCartQuantity(item.id, 0)} className="text-red-500 hover:text-red-700">
                      <Trash2 size={20} />
                    </button>
                  </div>
                ))}

                <div className="bg-white rounded-lg shadow-lg p-6">
                  <div className="flex justify-between items-center mb-4">
                    <span className="text-xl font-bold">الإجمالي:</span>
                    <span className="text-2xl font-bold text-blue-600">{cartTotal.toFixed(2)} جنيه</span>
                  </div>
                  <button
                    onClick={placeOrder}
                    disabled={!user}
                    className="w-full bg-green-600 hover:bg-green-700 text-white py-3 rounded-lg font-bold disabled:bg-gray-400"
                  >
                    {user ? 'تأكيد الطلب' : 'سجل دخول لإتمام الطلب'}
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Orders Page */}
        {page === 'orders' && user && (
          <div className="max-w-4xl mx-auto">
            <h2 className="text-3xl font-bold mb-6">طلباتي</h2>
            
            {orders.length === 0 ? (
              <div className="bg-white rounded-lg shadow-lg p-12 text-center">
                <Package size={64} className="mx-auto text-gray-300 mb-4" />
                <p className="text-gray-500 text-lg">لا توجد طلبات بعد</p>
              </div>
            ) : (
              <div className="space-y-4">
                {orders.map(order => (
                  <div key={order.id} className="bg-white rounded-lg shadow-lg p-6">
                    <div className="flex justify-between items-center mb-4">
                      <div>
                        <p className="text-sm text-gray-500">رقم الطلب: {order.id.slice(0, 8)}</p>
                        <p className="text-sm text-gray-500">التاريخ: {new Date(order.timestamp).toLocaleDateString('ar-EG')}</p>
                      </div>
                      <span className={`px-4 py-2 rounded-full text-sm font-semibold ${
                        order.status === 'pending' ? 'bg-yellow-100 text-yellow-800' :
                        order.status === 'processing' ? 'bg-blue-100 text-blue-800' :
                        order.status === 'shipped' ? 'bg-purple-100 text-purple-800' :
                        'bg-green-100 text-green-800'
                      }`}>
                        {order.status === 'pending' ? 'قيد الانتظار' :
                         order.status === 'processing' ? 'قيد المعالجة' :
                         order.status === 'shipped' ? 'تم الشحن' : 'تم التوصيل'}
                      </span>
                    </div>
                    <div className="space-y-2 mb-4">
                      {order.items.map((item, idx) => (
                        <div key={idx} className="flex justify-between text-sm">
                          <span>{item.name} × {item.quantity}</span>
                          <span>{(item.price * item.quantity).toFixed(2)} جنيه</span>
                        </div>
                      ))}
                    </div>
                    <div className="border-t pt-4">
                      <div className="flex justify-between font-bold">
                        <span>الإجمالي:</span>
                        <span className="text-blue-600">{order.total.toFixed(2)} جنيه</span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Admin Page */}
        {page === 'admin' && isAdmin && (
          <div className="space-y-8">
            <div className="bg-white rounded-lg shadow-lg p-6">
              <h2 className="text-2xl font-bold mb-6">
                {editingProduct ? 'تعديل منتج' : 'إضافة منتج جديد'}
              </h2>
              
              <form onSubmit={handleProductSubmit} className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <input
                  type="text"
                  placeholder="اسم المنتج"
                  value={productForm.name}
                  onChange={(e) => setProductForm({...productForm, name: e.target.value})}
                  className="px-4 py-3 border rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                  required
                />
                <input
                  type="number"
                  placeholder="السعر"
                  value={productForm.price}
                  onChange={(e) => setProductForm({...productForm, price: e.target.value})}
                  className="px-4 py-3 border rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                  required
                />
                <input
                  type="text"
                  placeholder="الفئة"
                  value={productForm.category}
                  onChange={(e) => setProductForm({...productForm, category: e.target.value})}
                  className="px-4 py-3 border rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                  required
                />
                <input
                  type="number"
                  placeholder="الكمية المتوفرة"
                  value={productForm.stock}
                  onChange={(e) => setProductForm({...productForm, stock: e.target.value})}
                  className="px-4 py-3 border rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                  required
                />
                <input
                  type="url"
                  placeholder="رابط الصورة"
                  value={productForm.image}
                  onChange={(e) => setProductForm({...productForm, image: e.target.value})}
                  className="px-4 py-3 border rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 md:col-span-2"
                />
                <textarea
                  placeholder="وصف المنتج"
                  value={productForm.description}
                  onChange={(e) => setProductForm({...productForm, description: e.target.value})}
                  className="px-4 py-3 border rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 md:col-span-2"
                  rows="3"
                  required
                />
                <div className="md:col-span-2 flex gap-4">
                  <button
                    type="submit"
                    disabled={loading}
                    className="flex-1 bg-blue-600 hover:bg-blue-700 text-white py-3 rounded-lg font-semibold disabled:opacity-50"
                  >
                    {loading ? 'جاري الحفظ...' : (editingProduct ? 'تحديث المنتج' : 'إضافة المنتج')}
                  </button>
                  {editingProduct && (
                    <button
                      type="button"
                      onClick={() => {
                        setEditingProduct(null);
                        setProductForm({ name: '', price: '', description: '', image: '', category: '', stock: '' });
                      }}
                      className="px-6 py-3 bg-gray-300 hover:bg-gray-400 rounded-lg"
                    >
                      إلغاء
                    </button>
                  )}
                </div>
              </form>
            </div>

            <div className="bg-white rounded-lg shadow-lg p-6">
              <h2 className="text-2xl font-bold mb-6">المنتجات</h2>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {products.map(product => (
                  <div key={product.id} className="border rounded-lg p-4">
                    <img src={product.image || 'https://via.placeholder.com/200'} alt={product.name} className="w-full h-32 object-cover rounded mb-3" />
                    <h3 className="font-bold mb-2">{product.name}</h3>
                    <p className="text-sm text-gray-600 mb-2">{product.category}</p>
                    <p className="text-blue-600 font-bold mb-3">{product.price} جنيه</p>
                    <div className="flex gap-2">
                      <button
                        onClick={() => {
                          setEditingProduct(product);
                          setProductForm({
                            name: product.name,
                            price: product.price.toString(),
                            description: product.description,
                            image: product.image,
                            category: product.category,
                            stock: product.stock.toString()
                          });
                        }}
                        className="flex-1 bg-yellow-500 hover:bg-yellow-600 text-white py-2 rounded flex items-center justify-center gap-2"
                      >
                        <Edit size={16} /> تعديل
                      </button>
                      <button
                        onClick={() => deleteProduct(product.id)}
                        className="flex-1 bg-red-500 hover:bg-red-600 text-white py-2 rounded flex items-center justify-center gap-2"
                      >
                        <Trash2 size={16} /> حذف
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="bg-white rounded-lg shadow-lg p-6">
              <h2 className="text-2xl font-bold mb-6">جميع الطلبات</h2>
              <div className="space-y-4">
                {allOrders.map(order => (
                  <div key={order.id} className="border rounded-lg p-4">
                    <div className="flex justify-between items-start mb-4">
                      <div>
                        <p className="font-semibold">{order.userEmail}</p>
                        <p className="text-sm text-gray-500">رقم الطلب: {order.id.slice(0, 8)}</p>
                        <p className="text-sm text-gray-500">{new Date(order.timestamp).toLocaleString('