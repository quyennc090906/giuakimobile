import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Alert, FlatList, Image, KeyboardAvoidingView, Platform, Pressable, ScrollView, StatusBar, StyleSheet, Text, TextInput, View } from 'react-native';
import { CameraView, useCameraPermissions } from 'expo-camera';
import * as Haptics from 'expo-haptics';
import * as Network from 'expo-network';
import { api, errorMessage, money } from './api';
import { getLocalOrders, getPendingOrders, initializeDb, markOrderSynced, saveLocalOrder } from './database';
import { useCart } from './store';

const blue = '#a45f46';
const fallbackImage = 'https://images.unsplash.com/photo-1523275335684-37898b6baf30?auto=format&fit=crop&w=700&q=80';
const tabs = [['home', '⌂', 'Trang chủ'], ['search', '⌕', 'Tìm kiếm'], ['scan', '▦', 'Quét mã'], ['cart', '🛒', 'Giỏ hàng'], ['orders', '▤', 'Đơn hàng']];

function Button({ title, onPress, secondary = false, disabled = false, style }) {
  return <Pressable onPress={onPress} disabled={disabled} style={[styles.button, secondary && styles.secondaryButton, disabled && { opacity: .55 }, style]}><Text style={[styles.buttonText, secondary && styles.secondaryButtonText]}>{title}</Text></Pressable>;
}

function ProductCard({ product, onOpen, onAdd }) {
  return <View style={styles.productCard}>
    <Pressable onPress={onOpen}>
      <Image source={{ uri: product.image || fallbackImage }} style={styles.productImage} />
      <Text numberOfLines={2} style={styles.productName}>{product.name}</Text>
      <Text style={styles.price}>{money(product.price)}</Text>
    </Pressable>
    <Button title="Xem & chọn" onPress={onOpen} secondary style={{ marginTop: 8 }} />
    <Pressable onPress={onAdd} style={styles.quickAdd}><Text style={styles.quickAddText}>+ Thêm nhanh</Text></Pressable>
  </View>;
}

export default function App() {
  const [tab, setTab] = useState('home');
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [categoryId, setCategoryId] = useState(null);
  const [query, setQuery] = useState('');
  const [committedQuery, setCommittedQuery] = useState('');
  const [product, setProduct] = useState(null);
  const [color, setColor] = useState('');
  const [size, setSize] = useState('');
  const [amount, setAmount] = useState(1);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [online, setOnline] = useState(true);
  const [orders, setOrders] = useState([]);
  const [scanCode, setScanCode] = useState('');
  const [cameraPermission, requestCameraPermission] = useCameraPermissions();
  const scanned = useRef(false);
  const cartItems = useCart((state) => state.items);
  const addCart = useCart((state) => state.add);
  const removeCart = useCart((state) => state.remove);
  const setQuantity = useCart((state) => state.quantity);
  const changeVariant = useCart((state) => state.updateVariant);
  const clearCart = useCart((state) => state.clear);
  const count = useCart((state) => state.count());
  const total = useCart((state) => state.total());

  useEffect(() => {
    initializeDb().then(loadOfflineOrders).catch(() => setError('Không khởi tạo được SQLite trên thiết bị.'));
    refreshCatalog();
    refreshOrders();
    Network.getNetworkStateAsync().then((state) => setOnline(Boolean(state.isConnected))).catch(() => {});
    const subscription = Network.addNetworkStateListener((state) => {
      setOnline(Boolean(state.isConnected));
      if (state.isConnected) syncOrders();
    });
    return () => subscription.remove();
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => setCommittedQuery(query.trim()), 400);
    return () => clearTimeout(timer);
  }, [query]);

  useEffect(() => { refreshCatalog(); }, [categoryId, committedQuery]);

  async function loadOfflineOrders() {
    const local = await getLocalOrders();
    setOrders(local);
  }

  async function refreshCatalog() {
    setLoading(true); setError('');
    try {
      const [productResponse, categoryResponse] = await Promise.all([
        api.get('/products', { params: { ...(committedQuery ? { q: committedQuery } : {}), ...(categoryId ? { category: categoryId } : {}) } }),
        categories.length ? Promise.resolve({ data: categories }) : api.get('/categories')
      ]);
      setProducts(productResponse.data);
      setCategories(categoryResponse.data);
    } catch (e) { setError(errorMessage(e)); }
    finally { setLoading(false); }
  }

  async function refreshOrders() {
    try {
      const { data } = await api.get('/orders');
      for (const order of data) await saveLocalOrder(order, true);
      await loadOfflineOrders();
    } catch { await loadOfflineOrders().catch(() => {}); }
  }

  async function syncOrders() {
    try {
      const pending = await getPendingOrders();
      for (const order of pending) {
        const { data } = await api.post('/orders', order);
        await markOrderSynced(order.id, data);
      }
      await refreshOrders();
    } catch { /* Orders remain in SQLite and retry on the next online event. */ }
  }

  async function quickAdd(item) {
    const colors = item.colors || []; const sizes = item.sizes || [];
    if (colors.length || sizes.length) { openProduct(item); Alert.alert('Chọn biến thể', 'Chọn màu sắc và kích cỡ trong trang chi tiết trước khi thêm vào giỏ.'); return; }
    addCart(item, '', '', 1);
    await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    Alert.alert('Đã thêm vào giỏ', item.name);
  }

  function openProduct(item) { setProduct(item); setColor(''); setSize(''); setAmount(1); }

  async function addSelected() {
    if ((product.colors?.length && !color) || (product.sizes?.length && !size)) { Alert.alert('Thiếu lựa chọn', 'Vui lòng chọn đầy đủ màu sắc và kích cỡ.'); return; }
    addCart(product, color, size, amount);
    await Haptics.selectionAsync();
    Alert.alert('Đã thêm vào giỏ', `${product.name} đã được cập nhật.`);
    setProduct(null);
  }

  async function lookupBarcode(value) {
    if (!value?.trim() || scanned.current) return;
    scanned.current = true;
    setScanCode(value.trim());
    try {
      const { data } = await api.get(`/products/barcode/${encodeURIComponent(value.trim())}`);
      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      setProduct(data);
      setColor(''); setSize(''); setAmount(1);
    } catch (e) { await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error); Alert.alert('Không tìm thấy sản phẩm', errorMessage(e)); }
    finally { setTimeout(() => { scanned.current = false; }, 1500); }
  }

  async function placeOrder(form) {
    if (!form.name.trim() || !/^[0-9\s().-]{10,16}$/.test(form.phone.trim()) || form.phone.replace(/\D/g, '').length !== 10 || !form.address.trim()) { Alert.alert('Kiểm tra thông tin', 'Nhập họ tên, số điện thoại đúng 10 chữ số và địa chỉ giao hàng.'); return; }
    if (!cartItems.length) { Alert.alert('Giỏ hàng trống', 'Thêm sản phẩm trước khi đặt hàng.'); return; }
    const order = {
      id: `SS${Date.now().toString().slice(-8)}${Math.random().toString(36).slice(2, 5).toUpperCase()}`,
      customer_name: form.name.trim(), phone: form.phone.trim(), address: form.address.trim(), note: form.note.trim(),
      total, status: 'Chờ xác nhận', created_at: new Date().toISOString(),
      items: cartItems.map((item) => ({ product_id: item.product_id, product_name: item.name, image: item.image, price: item.price, quantity: item.quantity, color: item.color, size: item.size }))
    };
    try {
      try {
        const { data } = await api.post('/orders', order);
        await saveLocalOrder(data, true);
        await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        Alert.alert('Đặt hàng thành công', `Mã đơn hàng: ${data.id}`);
      } catch {
        await saveLocalOrder(order, false);
        Alert.alert('Đã lưu đơn ngoại tuyến', `Đơn ${order.id} đang nằm an toàn trong SQLite và sẽ đồng bộ khi có mạng.`);
      }
      clearCart(); setTab('orders'); await loadOfflineOrders(); syncOrders();
    } catch { Alert.alert('Lỗi lưu đơn', 'Không thể ghi đơn vào SQLite. Vui lòng thử lại.'); }
  }

  const rootCategories = useMemo(() => categories.filter((item) => !item.parent_id), [categories]);
  const childCategories = useMemo(() => categories.filter((item) => item.parent_id === categoryId), [categories, categoryId]);

  if (product) return <ProductDetail product={product} color={color} setColor={setColor} size={size} setSize={setSize} amount={amount} setAmount={setAmount} onBack={() => setProduct(null)} onAdd={addSelected} />;

  return <View style={styles.app}>
    <StatusBar barStyle="light-content" backgroundColor="#a45f46" />
    <View style={styles.header}>
      <View><Text style={styles.brand}>Swift<Text style={{ color: blue }}>Shop</Text></Text><Text style={styles.tagline}>Mua sắm thông minh mỗi ngày</Text></View>
      <Pressable onPress={() => setTab('cart')} style={styles.cartBadge}><Text style={{ fontSize: 21 }}>🛒</Text><Text style={styles.badge}>{count}</Text></Pressable>
    </View>
    {!online && <Text style={styles.offline}>Đang ngoại tuyến · Lịch sử đơn hàng vẫn dùng được</Text>}
    {tab === 'home' || tab === 'search' ? <>
      <View style={styles.searchWrap}><Text style={styles.searchIcon}>⌕</Text><TextInput value={query} onChangeText={setQuery} placeholder="Tìm sản phẩm, mã vạch..." style={styles.searchInput} returnKeyType="search" /></View>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <Pressable style={styles.promo} onPress={() => { setCategoryId(null); setQuery(''); }}><View><Text style={styles.promoEyebrow}>ƯU ĐÃI TUẦN NÀY</Text><Text style={styles.promoTitle}>Khám phá{ '\n' }điều bạn thích</Text><Text style={styles.promoCaption}>Sản phẩm chọn lọc · Giao hàng tận nơi</Text></View><Text style={styles.promoEmoji}>✦</Text></Pressable>
        <Text style={styles.sectionTitle}>Danh mục</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 9, paddingBottom: 12 }}>
          <Pressable onPress={() => setCategoryId(null)} style={[styles.categoryChip, !categoryId && styles.categorySelected]}><Text style={[styles.categoryText, !categoryId && styles.categoryTextSelected]}>Tất cả</Text></Pressable>
          {rootCategories.map((item) => <Pressable key={item.id} onPress={() => setCategoryId(categoryId === item.id ? null : item.id)} style={[styles.categoryChip, categoryId === item.id && styles.categorySelected]}><Text style={[styles.categoryText, categoryId === item.id && styles.categoryTextSelected]}>{item.name}</Text></Pressable>)}
        </ScrollView>
        {childCategories.length > 0 && <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingBottom: 12 }}>{childCategories.map((item) => <Pressable key={item.id} onPress={() => setCategoryId(item.id)} style={styles.subCategory}><Text style={styles.subCategoryText}>{item.name}  ›</Text></Pressable>)}</ScrollView>}
        <View style={styles.rowBetween}><Text style={styles.sectionTitle}>{committedQuery ? 'Kết quả tìm kiếm' : categoryId ? 'Sản phẩm theo danh mục' : 'Sản phẩm nổi bật'}</Text><Text style={styles.muted}>{products.length} sản phẩm</Text></View>
        {loading ? <ActivityIndicator size="large" color={blue} style={{ marginTop: 35 }} /> : error && !products.length ? <Empty title="Không tải được sản phẩm" detail={error} action={refreshCatalog} /> : products.length ? <View style={styles.grid}>{products.map((item) => <ProductCard key={item.id} product={item} onOpen={() => openProduct(item)} onAdd={() => quickAdd(item)} />)}</View> : <Empty title="Không tìm thấy sản phẩm" detail="Thử từ khóa khác hoặc chọn danh mục khác." />}
        {error && products.length > 0 && <Text style={styles.muted}>{error}</Text>}
      </ScrollView>
    </> : tab === 'cart' ? <CartScreen items={cartItems} total={total} setQuantity={setQuantity} updateVariant={changeVariant} remove={removeCart} onShop={() => setTab('home')} onPlace={placeOrder} />
      : tab === 'orders' ? <OrdersScreen orders={orders} online={online} refresh={refreshOrders} />
      : <ScannerScreen permission={cameraPermission} requestPermission={requestCameraPermission} scanCode={scanCode} setScanCode={setScanCode} lookup={lookupBarcode} />}
    <View style={styles.tabBar}>{tabs.map(([key, icon, title]) => <Pressable key={key} onPress={() => { setProduct(null); setTab(key); if (key === 'orders') refreshOrders(); }} style={styles.tabItem}><Text style={[styles.tabIcon, tab === key && { color: blue }]}>{icon}</Text><Text style={[styles.tabLabel, tab === key && { color: blue, fontWeight: '800' }]}>{key === 'cart' ? `Giỏ (${count})` : title}</Text></Pressable>)}</View>
  </View>;
}

function ProductDetail({ product, color, setColor, size, setSize, amount, setAmount, onBack, onAdd }) {
  return <View style={styles.app}><View style={styles.detailTop}><Pressable onPress={onBack}><Text style={styles.backText}>‹  Quay lại</Text></Pressable><Text style={styles.detailHeader}>Chi tiết sản phẩm</Text><View style={{ width: 70 }} /></View><ScrollView contentContainerStyle={{ padding: 18, paddingBottom: 36 }}><Image source={{ uri: product.image || fallbackImage }} style={styles.detailImage} /><Text style={styles.muted}>{product.category_name}</Text><Text style={styles.detailName}>{product.name}</Text><Text style={styles.detailPrice}>{money(product.price)}</Text><Text style={styles.detailDescription}>{product.description}</Text>
    {product.colors?.length > 0 && <><Text style={styles.label}>Màu sắc {color ? `· ${color}` : '· Bắt buộc'}</Text><View style={styles.optionRow}>{product.colors.map((item) => <Pressable key={item.name} onPress={() => setColor(item.name)} style={[styles.option, color === item.name && styles.optionSelected]}><View style={[styles.colorDot, { backgroundColor: item.hex || '#dbeafe' }]} /><Text style={styles.optionText}>{item.name}</Text></Pressable>)}</View></>}
    {product.sizes?.length > 0 && <><Text style={styles.label}>Kích cỡ {size ? `· ${size}` : '· Bắt buộc'}</Text><View style={styles.optionRow}>{product.sizes.map((item) => <Pressable key={item} onPress={() => setSize(item)} style={[styles.option, size === item && styles.optionSelected]}><Text style={styles.optionText}>{item}</Text></Pressable>)}</View></>}
    <Text style={styles.label}>Số lượng</Text><View style={styles.quantityRow}><Pressable onPress={() => setAmount(Math.max(1, amount - 1))} style={styles.quantityButton}><Text style={styles.quantityText}>−</Text></Pressable><Text style={styles.qtyValue}>{amount}</Text><Pressable onPress={() => setAmount(amount + 1)} style={styles.quantityButton}><Text style={styles.quantityText}>+</Text></Pressable></View>
    <Button title="Thêm vào giỏ hàng" onPress={onAdd} style={{ marginTop: 16 }} />
  </ScrollView></View>;
}

function CartScreen({ items, total, setQuantity, updateVariant, remove, onShop, onPlace }) {
  const [checkout, setCheckout] = useState(false);
  const [form, setForm] = useState({ name: '', phone: '', address: '', note: '' });
  if (!items.length) return <View style={styles.flex}><Empty title="Giỏ hàng đang trống" detail="Thêm vài món bạn yêu thích nhé." action={onShop} actionTitle="Tiếp tục mua sắm" /></View>;
  return <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}><ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled"><Text style={styles.sectionTitle}>{checkout ? 'Thông tin giao hàng' : `Giỏ hàng · ${items.reduce((sum, i) => sum + i.quantity, 0)} sản phẩm`}</Text>
    {!checkout ? <>{items.map((item) => <View key={item.key} style={styles.cartItem}><Image source={{ uri: item.image || fallbackImage }} style={styles.cartImage} /><View style={{ flex: 1 }}><Text style={styles.productName}>{item.name}</Text><Text style={styles.muted}>{[item.color, item.size].filter(Boolean).join(' · ')}</Text>{(item.color_options?.length > 0 || item.size_options?.length > 0) && <><Text style={{ color: '#8391a5', fontSize: 10, marginTop: 4, marginBottom: 4 }}>Nhấn để đổi biến thể</Text><View style={styles.optionRow}>{item.color_options?.map((option) => <Pressable key={option.name} onPress={() => updateVariant(item.key, { color: option.name })} style={[styles.option, item.color === option.name && styles.optionSelected]}><Text style={styles.optionText}>{option.name}</Text></Pressable>)}{item.size_options?.map((option) => <Pressable key={option} onPress={() => updateVariant(item.key, { size: option })} style={[styles.option, item.size === option && styles.optionSelected]}><Text style={styles.optionText}>{option}</Text></Pressable>)}</View></>}<Text style={styles.price}>{money(item.price)}</Text><View style={styles.rowBetween}><View style={styles.quantityRow}><Pressable onPress={() => setQuantity(item.key, item.quantity - 1)} style={styles.quantityButton}><Text style={styles.quantityText}>−</Text></Pressable><Text style={styles.qtyValue}>{item.quantity}</Text><Pressable onPress={() => setQuantity(item.key, item.quantity + 1)} style={styles.quantityButton}><Text style={styles.quantityText}>+</Text></Pressable></View><Pressable onPress={() => Alert.alert('Xóa sản phẩm?', `Xóa ${item.name} khỏi giỏ hàng?`, [{ text: 'Hủy', style: 'cancel' }, { text: 'Xóa', style: 'destructive', onPress: () => remove(item.key) }])}><Text style={styles.removeText}>Xóa</Text></Pressable></View></View></View>)}<View style={styles.totalRow}><Text style={styles.label}>Tổng cộng</Text><Text style={styles.detailPrice}>{money(total)}</Text></View><Button title="Tiến hành đặt hàng · COD" onPress={() => setCheckout(true)} style={{ marginTop: 14 }} /><Button title="Tiếp tục mua sắm" onPress={onShop} secondary style={{ marginTop: 10 }} /></>
      : <><Text style={styles.muted}>Thanh toán khi nhận hàng (COD)</Text>{[['name','Họ và tên người nhận'],['phone','Số điện thoại'],['address','Địa chỉ giao hàng'],['note','Ghi chú đơn hàng']].map(([key, label]) => <TextInput key={key} value={form[key]} onChangeText={(value) => setForm((old) => ({ ...old, [key]: value }))} placeholder={label} style={[styles.input, key === 'address' || key === 'note' ? { height: 76, textAlignVertical: 'top' } : {}]} multiline={key === 'address' || key === 'note'} keyboardType={key === 'phone' ? 'phone-pad' : 'default'} />)}<View style={styles.totalRow}><Text style={styles.label}>Cần thanh toán</Text><Text style={styles.detailPrice}>{money(total)}</Text></View><Button title="Xác nhận đặt hàng" onPress={() => onPlace(form)} style={{ marginTop: 15 }} /><Button title="Quay lại giỏ hàng" onPress={() => setCheckout(false)} secondary style={{ marginTop: 10 }} /></>}
  </ScrollView></KeyboardAvoidingView>;
}

function OrdersScreen({ orders, online, refresh }) {
  const [selected, setSelected] = useState(null);
  if (selected) return <ScrollView contentContainerStyle={styles.content}><Pressable onPress={() => setSelected(null)}><Text style={styles.backText}>‹  Tất cả đơn hàng</Text></Pressable><Text style={styles.sectionTitle}>Đơn {selected.id}</Text><Text style={styles.muted}>{new Date(selected.created_at).toLocaleString('vi-VN')} · {selected.status}</Text><Text style={styles.label}>Giao đến: {selected.customer_name}</Text><Text style={styles.muted}>{selected.phone} · {selected.address}</Text>{(selected.items || []).map((item, i) => <View key={`${item.product_id}-${i}`} style={styles.orderLine}><Text style={styles.orderLineName}>{item.product_name} × {item.quantity}</Text><Text style={styles.muted}>{[item.color, item.size].filter(Boolean).join(' · ')}</Text><Text style={styles.price}>{money(item.price * item.quantity)}</Text></View>)}<View style={styles.totalRow}><Text style={styles.label}>Tổng cộng</Text><Text style={styles.detailPrice}>{money(selected.total)}</Text></View></ScrollView>;
  return <ScrollView contentContainerStyle={styles.content}><View style={styles.rowBetween}><Text style={styles.sectionTitle}>Lịch sử đơn hàng</Text><Pressable onPress={refresh}><Text style={{ color: blue, fontWeight: '700' }}>{online ? '↻ Làm mới' : 'Ngoại tuyến'}</Text></Pressable></View>{orders.length ? orders.map((order) => <Pressable key={order.id} onPress={() => setSelected(order)} style={styles.orderCard}><View style={styles.rowBetween}><Text style={styles.orderId}>{order.id}</Text><Text style={styles.status}>{order.status}</Text></View><Text style={styles.muted}>{new Date(order.created_at).toLocaleString('vi-VN')}</Text><Text style={styles.orderLineName}>{(order.items || []).length} sản phẩm · {order.customer_name}</Text><View style={styles.rowBetween}><Text numberOfLines={1} style={[styles.muted, { flex: 1 }]}>{order.address}</Text><Text style={styles.price}>{money(order.total)}</Text></View>{order.synced === false && <Text style={styles.pending}>Đang chờ đồng bộ</Text>}</Pressable>) : <Empty title="Chưa có đơn hàng" detail="Các đơn hàng đã đặt sẽ xuất hiện ở đây và được lưu trong SQLite trên máy." />}</ScrollView>;
}

function ScannerScreen({ permission, requestPermission, scanCode, setScanCode, lookup }) {
  const [manual, setManual] = useState('');
  if (!permission) return <View style={styles.flex}><ActivityIndicator color={blue} /></View>;
  if (!permission.granted) return <View style={[styles.content, { flex: 1, justifyContent: 'center' }]}><Text style={styles.sectionTitle}>Quét mã vạch</Text><Text style={styles.detailDescription}>Cho phép camera để tìm nhanh sản phẩm theo mã vạch. Bạn cũng có thể nhập mã thủ công.</Text><Button title="Cho phép camera" onPress={requestPermission} /><ManualCode value={manual} setValue={setManual} lookup={lookup} /></View>;
  return <ScrollView contentContainerStyle={styles.content}><Text style={styles.sectionTitle}>Quét mã vạch</Text><Text style={styles.muted}>Đưa mã vạch vào khung hình để tra cứu.</Text><View style={styles.cameraFrame}><CameraView style={StyleSheet.absoluteFill} facing="back" onBarcodeScanned={({ data }) => { setScanCode(data); lookup(data); }} barcodeScannerSettings={{ barcodeTypes: ['ean13', 'ean8', 'upc_a', 'upc_e', 'code128', 'qr'] }} /><View pointerEvents="none" style={styles.scanMarker} /></View>{Boolean(scanCode) && <Text style={styles.muted}>Mã vừa quét: {scanCode}</Text>}<ManualCode value={manual} setValue={setManual} lookup={lookup} /></ScrollView>;
}

function ManualCode({ value, setValue, lookup }) {
  return <View style={{ marginTop: 22 }}><Text style={styles.label}>Hoặc nhập mã vạch</Text><TextInput value={value} onChangeText={setValue} placeholder="Ví dụ: 001000000001" style={styles.input} autoCapitalize="none" /><Button title="Tra cứu sản phẩm" onPress={() => lookup(value)} /></View>;
}

function Empty({ title, detail, action, actionTitle = 'Thử lại' }) {
  return <View style={styles.empty}><Text style={styles.emptyIcon}>⌕</Text><Text style={styles.sectionTitle}>{title}</Text><Text style={styles.muted}>{detail}</Text>{action && <Button title={actionTitle} onPress={action} style={{ marginTop: 16 }} />}</View>;
}

const styles = StyleSheet.create({
  app: { flex: 1, backgroundColor: '#f5f5f5', paddingTop: Platform.OS === 'android' ? StatusBar.currentHeight || 8 : 54 },
  flex: { flex: 1 }, header: { paddingHorizontal: 18, paddingTop: 10, paddingBottom: 14, backgroundColor: '#a45f46', flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }, brand: { fontSize: 24, fontWeight: '900', color: 'white', letterSpacing: -.7 }, tagline: { fontSize: 11, color: '#f6e9e2', marginTop: 1 }, cartBadge: { height: 44, width: 48, backgroundColor: 'white', borderRadius: 15, alignItems: 'center', justifyContent: 'center' }, badge: { position: 'absolute', right: -4, top: -5, minWidth: 18, height: 18, overflow: 'hidden', borderRadius: 9, textAlign: 'center', color: 'white', backgroundColor: blue, fontSize: 11, fontWeight: '800' },
  offline: { backgroundColor: '#fff1cd', color: '#8b5d00', paddingVertical: 7, paddingHorizontal: 16, fontSize: 12, fontWeight: '700' }, searchWrap: { marginHorizontal: 16, marginBottom: 10, paddingHorizontal: 14, height: 46, borderRadius: 14, backgroundColor: 'white', flexDirection: 'row', alignItems: 'center' }, searchIcon: { fontSize: 24, color: '#8794a9', marginRight: 8 }, searchInput: { flex: 1, fontSize: 14, color: '#1b2c47' }, content: { paddingHorizontal: 16, paddingTop: 12, paddingBottom: 24 }, promo: { minHeight: 146, borderRadius: 22, backgroundColor: '#a45f46', padding: 20, flexDirection: 'row', justifyContent: 'space-between', overflow: 'hidden' }, promoEyebrow: { color: '#ffe0d6', fontWeight: '800', fontSize: 10, letterSpacing: 1.3 }, promoTitle: { marginTop: 8, color: 'white', fontWeight: '900', fontSize: 24, lineHeight: 28 }, promoCaption: { color: '#fff2ec', marginTop: 7, fontSize: 11 }, promoEmoji: { fontSize: 75, color: '#ffb6a2', alignSelf: 'center', marginRight: 7 }, sectionTitle: { fontSize: 18, color: '#162844', fontWeight: '800', marginTop: 18, marginBottom: 12 }, categoryChip: { paddingHorizontal: 14, paddingVertical: 10, backgroundColor: 'white', borderRadius: 13 }, categorySelected: { backgroundColor: '#a45f46' }, categoryText: { fontSize: 12, color: '#586983', fontWeight: '700' }, categoryTextSelected: { color: 'white' }, subCategory: { backgroundColor: '#f6e9e2', borderRadius: 10, paddingHorizontal: 11, paddingVertical: 8 }, subCategoryText: { color: '#c43c20', fontSize: 12, fontWeight: '700' }, rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 }, muted: { color: '#8290a6', fontSize: 12, marginBottom: 5 }, grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between' }, productCard: { width: '48.3%', backgroundColor: 'white', borderRadius: 17, padding: 9, marginBottom: 12 }, productImage: { width: '100%', height: 130, borderRadius: 12, backgroundColor: '#edf2fa' }, productName: { fontSize: 13, color: '#20314e', fontWeight: '700', lineHeight: 18, marginTop: 8, minHeight: 36 }, price: { color: '#a45f46', fontSize: 13, fontWeight: '800', marginTop: 4 }, button: { backgroundColor: blue, borderRadius: 13, paddingHorizontal: 16, paddingVertical: 12, alignItems: 'center', justifyContent: 'center' }, buttonText: { color: 'white', fontWeight: '800', fontSize: 13 }, secondaryButton: { backgroundColor: '#f6e9e2' }, secondaryButtonText: { color: blue }, quickAdd: { marginTop: 8, alignItems: 'center', paddingVertical: 4 }, quickAddText: { color: blue, fontSize: 12, fontWeight: '700' }, tabBar: { height: 66, backgroundColor: 'white', flexDirection: 'row', justifyContent: 'space-around', alignItems: 'center', borderTopWidth: 1, borderTopColor: '#edf1f6', paddingBottom: Platform.OS === 'ios' ? 8 : 0 }, tabItem: { alignItems: 'center', minWidth: 55 }, tabIcon: { fontSize: 20, color: '#8794a9' }, tabLabel: { fontSize: 9, color: '#8996aa', marginTop: 2 }, detailTop: { paddingHorizontal: 16, paddingVertical: 12, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }, backText: { color: blue, fontWeight: '800', fontSize: 14 }, detailHeader: { fontSize: 16, fontWeight: '800', color: '#1b2d48' }, detailImage: { width: '100%', height: 300, borderRadius: 22, backgroundColor: '#edf2fa', marginBottom: 15 }, detailName: { color: '#162844', fontSize: 24, fontWeight: '900', marginTop: 6 }, detailPrice: { color: blue, fontSize: 21, fontWeight: '900', marginTop: 7 }, detailDescription: { color: '#687993', fontSize: 14, lineHeight: 22, marginTop: 12, marginBottom: 8 }, label: { color: '#20314e', fontSize: 13, fontWeight: '800', marginTop: 15, marginBottom: 8 }, optionRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 }, option: { borderWidth: 1, borderColor: '#dce4f0', paddingHorizontal: 12, paddingVertical: 9, borderRadius: 12, flexDirection: 'row', alignItems: 'center', gap: 7, backgroundColor: 'white' }, optionSelected: { borderColor: blue, backgroundColor: '#f6e9e2' }, optionText: { color: '#354865', fontSize: 12, fontWeight: '700' }, colorDot: { width: 14, height: 14, borderRadius: 7, borderWidth: 1, borderColor: '#d5dbe4' }, quantityRow: { flexDirection: 'row', alignItems: 'center', gap: 12 }, quantityButton: { width: 31, height: 31, borderRadius: 10, backgroundColor: '#f6e9e2', alignItems: 'center', justifyContent: 'center' }, quantityText: { color: blue, fontSize: 19, fontWeight: '600', lineHeight: 22 }, qtyValue: { color: '#1e304d', fontWeight: '800', minWidth: 20, textAlign: 'center' }, cartItem: { flexDirection: 'row', gap: 12, backgroundColor: 'white', borderRadius: 17, padding: 11, marginBottom: 10 }, cartImage: { width: 82, height: 92, borderRadius: 12, backgroundColor: '#edf2fa' }, removeText: { color: '#d84a4a', fontSize: 12, fontWeight: '700' }, totalRow: { borderTopColor: '#e5eaf2', borderTopWidth: 1, paddingTop: 15, marginTop: 14, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }, input: { backgroundColor: 'white', borderRadius: 13, paddingHorizontal: 14, paddingVertical: 12, color: '#20314e', marginTop: 9, borderWidth: 1, borderColor: '#e7ecf4', fontSize: 14 }, orderCard: { backgroundColor: 'white', padding: 15, borderRadius: 16, marginBottom: 11 }, orderId: { color: '#1c3150', fontWeight: '900', fontSize: 14 }, status: { color: '#a45f46', backgroundColor: '#f6e9e2', borderRadius: 10, overflow: 'hidden', paddingHorizontal: 9, paddingVertical: 5, fontSize: 10, fontWeight: '800' }, orderLineName: { color: '#283c5c', fontWeight: '700', fontSize: 13, marginTop: 10 }, pending: { color: '#9b6900', fontSize: 11, fontWeight: '800', marginTop: 9 }, orderLine: { paddingVertical: 11, borderBottomWidth: 1, borderBottomColor: '#e9edf3' }, cameraFrame: { height: 330, borderRadius: 22, overflow: 'hidden', backgroundColor: '#121926', marginTop: 15, justifyContent: 'center', alignItems: 'center' }, scanMarker: { width: 235, height: 125, borderColor: '#52e4ad', borderWidth: 2, borderRadius: 14 }, empty: { alignItems: 'center', justifyContent: 'center', paddingHorizontal: 24, paddingVertical: 45 }, emptyIcon: { fontSize: 36, color: '#aac3eb', marginBottom: 3 }
});
