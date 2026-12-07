import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { Heart, Search, Share2, Store } from 'lucide-react'
import { api, getError } from '../services/api'
import ProductCard from '../components/ProductCard'
import Loading from '../components/Loading'
import { toast } from '../components/Toast'

export default function Shop() {
  const { slug } = useParams()
  const [shop, setShop] = useState(null)
  const [query, setQuery] = useState('')
  const [sort, setSort] = useState('newest')
  const [tab, setTab] = useState('products')
  const [error, setError] = useState('')
  const load = () => api.get(`/shops/${slug}`, { params: { q: query, sort } }).then(({ data }) => { setShop(data); setError('') }).catch((e) => setError(getError(e)))
  useEffect(() => { load() }, [slug, query, sort])
  if (error) return <main className="container page-shell"><h1>{error}</h1><Link to="/products">Quay lại mua sắm</Link></main>
  if (!shop) return <main className="container page-shell"><Loading /></main>
  const follow = async () => {
    if (!localStorage.getItem('swiftshop-token')) return toast('Vui lòng đăng nhập để theo dõi shop.', 'error')
    try { const { data } = shop.following ? await api.delete(`/shops/${slug}/follow`) : await api.post(`/shops/${slug}/follow`); setShop({ ...shop, following: data.following, follower_count: Math.max(0, shop.follower_count + (data.following ? 1 : -1)) }); toast(data.following ? 'Đã theo dõi shop.' : 'Đã bỏ theo dõi shop.') } catch (e) { toast(getError(e), 'error') }
  }
  return <main className="container page-shell">
    <div className="breadcrumbs"><Link to="/">Trang chủ</Link><span>/</span><Link to="/products">Gian hàng</Link><span>/</span><b>{shop.name}</b></div>
    <section style={{ background: '#f4e9df', borderRadius: 20, overflow: 'hidden', marginBottom: 28 }}>
      <div style={{ height: 180, background: shop.cover_image ? `center/cover url("${shop.cover_image}")` : 'linear-gradient(120deg,#c98462,#6f4335)' }} />
      <div style={{ display: 'flex', alignItems: 'center', gap: 18, padding: 24, flexWrap: 'wrap' }}>
        <div className="profile-avatar" style={{ width: 76, height: 76, background: '#fff', marginTop: -52, border: '4px solid white' }}>{shop.logo ? <img src={shop.logo} alt="Logo shop" style={{ width:'100%',height:'100%',objectFit:'cover',borderRadius:'50%' }} /> : <Store />}</div>
        <div style={{ flex: 1, minWidth: 230 }}><span className="eyebrow">GIAN HÀNG SWIFTSHOP</span><h1 style={{ margin: '4px 0' }}>{shop.name}</h1><p>{shop.description || 'Chào mừng bạn đến với gian hàng.'}</p><small>{shop.product_count} sản phẩm · {shop.follower_count} người theo dõi · Tham gia {new Date(shop.created_at).toLocaleDateString('vi-VN')}</small></div>
        <button className="btn-primary" onClick={follow}><Heart size={17} /> {shop.following ? 'Đang theo dõi' : 'Theo dõi'}</button>
        <button className="btn-outline" onClick={async () => { await navigator.clipboard?.writeText(location.href); toast('Đã sao chép liên kết shop.') }}><Share2 size={17} /> Chia sẻ</button>
      </div>
    </section>
    <nav className="category-inner" style={{ marginBottom: 20 }}><button className={tab==='products'?'active':''} onClick={()=>setTab('products')}>Sản phẩm</button><button className={tab==='reviews'?'active':''} onClick={()=>setTab('reviews')}>Đánh giá</button><button className={tab==='about'?'active':''} onClick={()=>setTab('about')}>Giới thiệu</button></nav>
    {tab === 'products' && <><div style={{display:'flex',gap:12,marginBottom:20,flexWrap:'wrap'}}><label className="searchbar" style={{flex:1}}><Search size={17}/><input value={query} onChange={(e)=>setQuery(e.target.value)} placeholder="Tìm trong shop" /></label><select className="field-select" value={sort} onChange={(e)=>setSort(e.target.value)}><option value="newest">Mới nhất</option><option value="price_asc">Giá thấp đến cao</option><option value="price_desc">Giá cao đến thấp</option></select></div><div className="product-grid">{shop.products.map((product)=><ProductCard key={product.id} product={product}/>)}</div>{!shop.products.length&&<p>Shop chưa có sản phẩm phù hợp.</p>}</>}
    {tab === 'reviews' && <section className="form-section"><h2>Đánh giá shop</h2><p>Đánh giá của khách mua hàng sẽ hiển thị tại đây.</p></section>}
    {tab === 'about' && <section className="form-section"><h2>Thông tin shop</h2><p>{shop.description}</p><p>Địa chỉ: {shop.address}</p><p>Liên hệ: {shop.phone}</p><p>Ngày tham gia: {new Date(shop.created_at).toLocaleDateString('vi-VN')}</p></section>}
  </main>
}
