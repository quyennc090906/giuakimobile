import { useEffect, useState } from 'react'
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import { ShoppingBag, Search, ScanLine, Menu, X, Store, Heart, UserRound } from 'lucide-react'
import { useCartStore } from '../stores/cart'
import { useFavoritesStore } from '../stores/favorites'

const categories = [
  ['Thời trang', 1],
  ['Điện tử', 5],
  ['Nhà cửa', 8],
  ['Thể thao', 11]
]

export default function Header() {
  const count = useCartStore((s) => s.items.reduce((n, i) => n + i.quantity, 0))
  const favCount = useFavoritesStore((s) => s.ids.length)
  const [params] = useSearchParams()
  const location = useLocation()
  const [query, setQuery] = useState(params.get('q') || '')
  const [open, setOpen] = useState(false)
  const navigate = useNavigate()

  useEffect(() => {
    setQuery(params.get('q') || '')
  }, [params])

  useEffect(() => {
    setOpen(false)
  }, [location.pathname, location.search])

  const search = (e) => {
    e.preventDefault()
    const trimmed = query.trim()
    navigate(trimmed ? `/products?q=${encodeURIComponent(trimmed)}` : '/products')
    setOpen(false)
  }

  const activeCategory = location.pathname === '/products' ? params.get('category') : null
  const isAllProducts =
    location.pathname === '/products' && !activeCategory && params.get('favorites') !== 'true'
  const isFav = location.pathname === '/products' && params.get('favorites') === 'true'

  return (
    <>
      <div className="topline">
        Miễn phí giao hàng toàn quốc <span>·</span> Thanh toán COD an toàn khi nhận hàng
      </div>
      <header className="site-header">
        <div className="container header-main">
          <button
            className="icon-button mobile-menu"
            aria-label={open ? 'Đóng menu' : 'Mở menu'}
            aria-expanded={open}
            onClick={() => setOpen(!open)}
          >
            {open ? <X /> : <Menu />}
          </button>
          <Link className="brand" to="/">
            <span className="brand-mark">
              <Store size={21} />
            </span>
            <span>
              swift<span>shop</span>
              <small>SHOP SMART. LIVE BETTER.</small>
            </span>
          </Link>
          <form className="searchbar" onSubmit={search}>
            <Search size={18} />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Tìm sản phẩm, mã vạch..."
              aria-label="Tìm sản phẩm"
            />
            <button type="submit">Tìm kiếm</button>
          </form>
          <div className="header-actions">
            <Link
              className={`scan-link ${location.pathname === '/account' ? 'active' : ''}`}
              to="/account"
              aria-label="Trang cá nhân"
            >
              <UserRound size={19} />
              <span>Tài khoản</span>
            </Link>
            <Link
              className={`scan-link ${location.pathname === '/scan' ? 'active' : ''}`}
              to="/scan"
            >
              <ScanLine size={19} />
              <span>Quét mã</span>
            </Link>
            <Link
              className={`scan-link ${location.pathname === '/sell' ? 'active' : ''}`}
              to="/sell"
            >
              <Store size={19} />
              <span>Bán hàng</span>
            </Link>
            <Link
              className={`fav-link ${isFav ? 'active' : ''}`}
              to="/products?favorites=true"
              aria-label={`Yêu thích, ${favCount} sản phẩm`}
            >
              <Heart size={20} />
              <span className="fav-label">Yêu thích</span>
              {favCount > 0 && <b className="fav-count">{favCount}</b>}
            </Link>
            <Link
              className={`cart-link ${location.pathname === '/cart' ? 'active' : ''}`}
              to="/cart"
              aria-label={`Giỏ hàng, ${count} sản phẩm`}
            >
              <ShoppingBag size={22} />
              <span className="cart-label">Giỏ hàng</span>
              <b className="cart-count">{count}</b>
            </Link>
          </div>
        </div>
        <div className={`category-bar ${open ? 'is-open' : ''}`}>
          <nav className="container category-inner" aria-label="Điều hướng danh mục">
            <Link className={`all-cats ${isAllProducts ? 'active' : ''}`} to="/products">
              Tất cả sản phẩm
            </Link>
            {categories.map(([name, id]) => (
              <Link
                key={id}
                className={activeCategory === String(id) ? 'active' : ''}
                to={`/products?category=${id}`}
              >
                {name}
              </Link>
            ))}
            <Link className={location.pathname.startsWith('/orders') ? 'active' : ''} to="/orders">
              Đơn hàng của tôi
            </Link>
            <Link
              className={`mobile-only-nav ${location.pathname === '/scan' ? 'active' : ''}`}
              to="/scan"
            >
              Quét mã vạch
            </Link>
            <Link
              className={`mobile-only-nav ${location.pathname === '/sell' ? 'active' : ''}`}
              to="/sell"
            >
              Đăng ký bán hàng
            </Link>
            <Link
              className={`mobile-only-nav ${location.pathname === '/account' ? 'active' : ''}`}
              to="/account"
            >
              Trang cá nhân
            </Link>
            <Link className={`mobile-only-nav ${isFav ? 'active' : ''}`} to="/products?favorites=true">
              Sản phẩm yêu thích ({favCount})
            </Link>
          </nav>
        </div>
      </header>
      {open && (
        <button className="mobile-backdrop" aria-label="Đóng menu" onClick={() => setOpen(false)} />
      )}
    </>
  )
}
