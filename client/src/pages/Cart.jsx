import { Link, useNavigate } from 'react-router-dom'
import { ArrowLeft, ArrowRight, Minus, Plus, Trash2, ShoppingBag, ShieldCheck, Tag } from 'lucide-react'
import { useCartStore } from '../stores/cart'
import { money, imageFallback } from '../services/api'
import { toast } from '../components/Toast'

export default function Cart() {
  const items = useCartStore((s) => s.items)
  const setQuantity = useCartStore((s) => s.setQuantity)
  const removeItem = useCartStore((s) => s.removeItem)
  const updateVariant = useCartStore((s) => s.updateVariant)
  const clear = useCartStore((s) => s.clear)

  const totalQty = items.reduce((n, i) => n + i.quantity, 0)
  const total = items.reduce((n, i) => n + i.price * i.quantity, 0)
  const navigate = useNavigate()

  const remove = (key) => {
    if (window.confirm('Bạn có chắc muốn xóa sản phẩm này khỏi giỏ hàng?')) {
      removeItem(key)
      toast('Đã xóa sản phẩm khỏi giỏ hàng.')
    }
  }

  const clearAll = () => {
    if (window.confirm('Bạn có chắc muốn xóa toàn bộ giỏ hàng?')) {
      clear()
      toast('Đã làm trống giỏ hàng.')
    }
  }

  const decrease = (item) =>
    item.quantity === 1 ? remove(item.key) : setQuantity(item.key, item.quantity - 1)

  return (
    <main className="container page-shell">
      <div className="breadcrumbs">
        <Link to="/">Trang chủ</Link>
        <span>/</span>
        <b>Giỏ hàng</b>
      </div>
      <div className="page-heading">
        <div>
          <span className="eyebrow">GIỎ HÀNG CỦA BẠN</span>
          <h1>
            Giỏ hàng <span>({totalQty})</span>
          </h1>
        </div>
        <div className="heading-actions">
          {items.length > 0 && (
            <button type="button" className="clear-cart-btn" onClick={clearAll}>
              <Trash2 size={14} /> Xóa tất cả
            </button>
          )}
          <Link to="/products" className="back-link">
            <ArrowLeft size={16} /> Tiếp tục mua sắm
          </Link>
        </div>
      </div>

      {!items.length ? (
        <div className="empty-cart">
          <div>
            <ShoppingBag size={31} />
          </div>
          <h2>Giỏ hàng đang trống</h2>
          <p>Hãy khám phá bộ sưu tập và tìm món đồ dành cho bạn.</p>
          <Link to="/products" className="btn-primary">
            Khám phá sản phẩm <ArrowRight size={17} />
          </Link>
        </div>
      ) : (
        <div className="cart-layout">
          <div className="cart-items">
            <div className="cart-table-head">
              <span>Sản phẩm</span>
              <span>Số lượng</span>
              <span>Tạm tính</span>
            </div>
            {items.map((i) => (
              <article className="cart-item" key={i.key}>
                <Link className="cart-item-img" to={`/products/${i.product_id}`}>
                  <img
                    src={i.image}
                    alt={i.name}
                    onError={(e) => {
                      if (e.currentTarget.src !== imageFallback) e.currentTarget.src = imageFallback
                    }}
                  />
                </Link>
                <div className="cart-item-info">
                  <span>SWIFTSHOP SELECT</span>
                  <Link to={`/products/${i.product_id}`}>
                    <h3>{i.name}</h3>
                  </Link>
                  <div className="cart-variants">
                    {i.color_options?.length > 1 ? (
                      <label>
                        Màu{' '}
                        <select
                          aria-label={`Màu ${i.name}`}
                          value={i.color}
                          onChange={(e) => updateVariant(i.key, { color: e.target.value })}
                        >
                          {i.color_options.map((c) => (
                            <option value={c.name} key={c.name}>
                              {c.name}
                            </option>
                          ))}
                        </select>
                      </label>
                    ) : (
                      i.color && <span className="variant-pill">Màu: {i.color}</span>
                    )}
                    {i.size_options?.length > 1 ? (
                      <label>
                        Cỡ{' '}
                        <select
                          aria-label={`Cỡ ${i.name}`}
                          value={i.size}
                          onChange={(e) => updateVariant(i.key, { size: e.target.value })}
                        >
                          {i.size_options.map((s) => (
                            <option value={s} key={s}>
                              {s}
                            </option>
                          ))}
                        </select>
                      </label>
                    ) : (
                      i.size && <span className="variant-pill">Cỡ: {i.size}</span>
                    )}
                  </div>
                  <p>{money(i.price)} / sản phẩm</p>
                  <button type="button" className="remove-mobile" onClick={() => remove(i.key)}>
                    <Trash2 size={14} /> Xóa
                  </button>
                </div>
                <div className="quantity-control">
                  <button
                    type="button"
                    onClick={() => decrease(i)}
                    aria-label="Giảm số lượng"
                  >
                    <Minus size={14} />
                  </button>
                  <span>{i.quantity}</span>
                  <button
                    type="button"
                    disabled={i.quantity >= 99}
                    onClick={() => setQuantity(i.key, i.quantity + 1)}
                    aria-label="Tăng số lượng"
                  >
                    <Plus size={14} />
                  </button>
                </div>
                <strong className="line-total">{money(i.price * i.quantity)}</strong>
                <button
                  type="button"
                  className="remove-desktop"
                  onClick={() => remove(i.key)}
                  title="Xóa sản phẩm"
                  aria-label="Xóa sản phẩm"
                >
                  <Trash2 size={17} />
                </button>
              </article>
            ))}
            <div className="cart-note">
              <Tag size={17} />
              <span>Phí giao hàng được miễn phí cho đơn hàng trong chương trình SwiftShop.</span>
            </div>
          </div>

          <aside className="summary">
            <h2>Tóm tắt đơn hàng</h2>
            <div className="summary-line">
              <span>Tạm tính ({totalQty} sản phẩm)</span>
              <b>{money(total)}</b>
            </div>
            <div className="summary-line">
              <span>Phí giao hàng</span>
              <b>Miễn phí</b>
            </div>
            <div className="summary-total">
              <span>Tổng cộng</span>
              <b>{money(total)}</b>
            </div>
            <small>Thuế đã bao gồm trong giá sản phẩm.</small>
            <button
              type="button"
              className="btn-primary checkout-btn"
              onClick={() => navigate('/checkout')}
            >
              Tiến hành đặt hàng <ArrowRight size={17} />
            </button>
            <div className="secure">
              <ShieldCheck size={16} /> Thanh toán an toàn với COD
            </div>
            <div className="summary-promo">
              ✳ Thanh toán khi nhận hàng. Không cần thẻ ngân hàng.
            </div>
          </aside>
        </div>
      )}
    </main>
  )
}
