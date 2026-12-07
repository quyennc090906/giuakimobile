import { useCallback, useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { ChevronRight, Minus, Plus, ShoppingBag, Truck, ShieldCheck, Heart, Barcode, Store } from 'lucide-react'
import { api, money, imageFallback, getError } from '../services/api'
import { useCartStore } from '../stores/cart'
import { useFavoritesStore } from '../stores/favorites'
import { toast } from '../components/Toast'
import Loading from '../components/Loading'
import ErrorState from '../components/ErrorState'
import ProductCard from '../components/ProductCard'

export default function ProductDetail() {
  const { id } = useParams()
  const [product, setProduct] = useState(null)
  const [related, setRelated] = useState([])
  const [error, setError] = useState('')
  const [color, setColor] = useState('')
  const [size, setSize] = useState('')
  const [qty, setQty] = useState(1)
  const add = useCartStore((s) => s.addItem)
  const favorite = useFavoritesStore((s) => s.ids.includes(Number(id)))
  const toggleFavorite = useFavoritesStore((s) => s.toggle)
  const navigate = useNavigate()

  const load = useCallback(() => {
    setProduct(null)
    setRelated([])
    setError('')
    setColor('')
    setSize('')
    setQty(1)
    api
      .get(`/products/${id}`)
      .then((r) => {
        setProduct(r.data)
        api
          .get('/products', { params: { category: r.data.category_id } })
          .then((res) => {
            setRelated(res.data.filter((item) => item.id !== r.data.id).slice(0, 4))
          })
          .catch(() => {})
      })
      .catch((e) => setError(getError(e)))
  }, [id])

  useEffect(() => {
    load()
  }, [load])

  if (error) {
    return (
      <div className="container page-shell">
        <ErrorState message={error} onRetry={load} />
      </div>
    )
  }

  if (!product) {
    return (
      <div className="container page-shell">
        <Loading />
      </div>
    )
  }

  const selectedVariant = product.variants?.find((variant) => variant.color === color && variant.size === size)

  const addToCart = () => {
    if (product.colors?.length && !color) {
      toast('Vui lòng chọn màu sắc.', 'error')
      return false
    }
    if (product.sizes?.length && !size) {
      toast('Vui lòng chọn kích cỡ.', 'error')
      return false
    }
    if (product.variants?.length && (!selectedVariant || selectedVariant.stock < qty)) {
      toast(selectedVariant ? 'Số lượng vượt quá tồn kho.' : 'Biến thể này hiện không có hàng.', 'error')
      return false
    }
    add(product, { color, size }, qty)
    toast(`${product.name} đã được thêm vào giỏ hàng.`)
    return true
  }

  return (
    <main className="container page-shell">
      <div className="breadcrumbs">
        <Link to="/">Trang chủ</Link>
        <ChevronRight size={14} />
        <Link to="/products">Sản phẩm</Link>
        {product.category_name && (
          <>
            <ChevronRight size={14} />
            <Link to={`/products?category=${product.category_id}`}>{product.category_name}</Link>
          </>
        )}
        <ChevronRight size={14} />
        <span>{product.name}</span>
      </div>

      <div className="detail-grid">
        <div className="detail-image">
          <img
            src={product.image}
            alt={product.name}
            onError={(e) => {
              if (e.currentTarget.src !== imageFallback) e.currentTarget.src = imageFallback
            }}
          />
          <span>{product.is_new ? 'HÀNG MỚI' : 'SWIFTSHOP SELECT'}</span>
          <button
            type="button"
            className={`favorite detail-fav ${favorite ? 'active' : ''}`}
            aria-label={favorite ? 'Bỏ yêu thích' : 'Yêu thích'}
            onClick={() => {
              toggleFavorite(product.id)
              toast(
                favorite
                  ? `Đã bỏ "${product.name}" khỏi yêu thích.`
                  : `Đã lưu "${product.name}" vào yêu thích.`
              )
            }}
          >
            <Heart size={19} fill={favorite ? 'currentColor' : 'none'} />
          </button>
        </div>

        <div className="detail-info">
          <span className="eyebrow">{product.category_name}</span>
          <h1>{product.name}</h1>
          <div className="detail-rating">
            ★★★★★ <span>4.8</span>
            <i>·</i>
            <span>Đã bán {36 + product.id * 4}+</span>
          </div>
          <div className="detail-price">{money(product.price)}</div>
          <p className="detail-description">{product.description}</p>
          <div className="detail-sku">
            <Barcode size={15} />
            <span>Mã sản phẩm: {product.barcode}</span>
          </div>
          {product.shop_slug && <Link to={`/shop/${product.shop_slug}`} className="profile-note" style={{ display: 'flex', alignItems: 'center', gap: 12, margin: '18px 0' }}>
            {product.shop_logo ? <img src={product.shop_logo} alt="" style={{ width: 42, height: 42, borderRadius: '50%', objectFit: 'cover' }} /> : <Store size={20} />}
            <span><b>{product.seller_name}</b><br /><small>Xem gian hàng và các sản phẩm khác</small></span><ChevronRight size={16} />
          </Link>}

          {product.colors?.length > 0 && (
            <div className="variant-block">
              <div className="variant-label">
                Màu sắc <b>{color || 'Chưa chọn'}</b>
              </div>
              <div className="swatches">
                {product.colors.map((c) => (
                  <button
                    type="button"
                    className={`swatch ${color === c.name ? 'chosen' : ''}`}
                    key={c.name}
                    style={{ '--swatch': c.hex }}
                    title={c.name}
                    aria-label={c.name}
                    onClick={() => setColor(c.name)}
                  >
                    <span />
                  </button>
                ))}
              </div>
            </div>
          )}

          {product.sizes?.length > 0 && (
            <div className="variant-block">
              <div className="variant-label">
                Kích cỡ <b>{size || 'Chưa chọn'}</b>
              </div>
              <div className="sizes">
                {product.sizes.map((s) => (
                  <button
                    type="button"
                    className={size === s ? 'chosen' : ''}
                    key={s}
                    onClick={() => setSize(s)}
                  >
                    {s}
                  </button>
                ))}
              </div>
            </div>
          )}

          {product.variants?.length > 0 && <p className="profile-note">{selectedVariant ? `Còn ${selectedVariant.stock} sản phẩm cho lựa chọn này.` : 'Chọn màu và kích cỡ để xem tồn kho.'}</p>}

          <div className="variant-block">
            <div className="variant-label">Số lượng</div>
            <div className="quantity-control">
              <button
                type="button"
                onClick={() => setQty((q) => Math.max(1, q - 1))}
                aria-label="Giảm số lượng"
              >
                <Minus size={15} />
              </button>
              <span>{qty}</span>
              <button
                type="button"
                onClick={() => setQty((q) => Math.min(99, selectedVariant?.stock || 99, q + 1))}
                aria-label="Tăng số lượng"
              >
                <Plus size={15} />
              </button>
            </div>
          </div>

          <div className="detail-actions">
            <button type="button" className="btn-primary" onClick={addToCart}>
              <ShoppingBag size={18} /> Thêm vào giỏ hàng
            </button>
            <button
              type="button"
              className="btn-outline"
              onClick={() => {
                if (addToCart()) navigate('/cart')
              }}
            >
              Mua ngay
            </button>
          </div>

          <div className="detail-promises">
            <span>
              <Truck size={17} /> Giao hàng tận nơi
            </span>
            <span>
              <ShieldCheck size={17} /> Thanh toán COD
            </span>
          </div>
        </div>
      </div>

      {related.length > 0 && (
        <section className="related-section">
          <div className="section-title">
            <div>
              <span className="eyebrow">CÙNG DANH MỤC</span>
              <h2>Sản phẩm liên quan</h2>
            </div>
            <Link to={`/products?category=${product.category_id}`}>Xem thêm</Link>
          </div>
          <div className="product-grid">
            {related.map((p, i) => (
              <ProductCard key={p.id} product={p} index={i} />
            ))}
          </div>
        </section>
      )}
    </main>
  )
}
