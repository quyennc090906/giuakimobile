import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ArrowLeft, ArrowRight, ShieldCheck, ShoppingBag, Check, WifiOff } from 'lucide-react'
import { useCartStore } from '../stores/cart'
import { useAuthStore } from '../stores/auth'
import { api, money, imageFallback, getError, isValidPhone } from '../services/api'
import { createOrderPayload, placeOrder } from '../services/orders'
import { toast } from '../components/Toast'
import { getCustomerProfile, saveCustomerProfile } from '../services/profile'
import QrPaymentBox from '../components/QrPaymentBox'

export default function Checkout() {
  const token = useAuthStore((s) => s.token)
  const items = useCartStore((s) => s.items)
  const clear = useCartStore((s) => s.clear)
  const total = items.reduce((n, i) => n + i.price * i.quantity, 0)
  const [form, setForm] = useState(() => ({ ...getCustomerProfile(), note: '' }))
  const [errors, setErrors] = useState({})
  const [saving, setSaving] = useState(false)
  const [paymentMethod, setPaymentMethod] = useState('cod')
  const [activeQrOrder, setActiveQrOrder] = useState(null)
  const [isOnline, setIsOnline] = useState(() => (typeof navigator !== 'undefined' ? navigator.onLine : true))
  const navigate = useNavigate()

  useEffect(() => {
    const syncOnline = () => setIsOnline(navigator.onLine)
    window.addEventListener('online', syncOnline)
    window.addEventListener('offline', syncOnline)
    return () => {
      window.removeEventListener('online', syncOnline)
      window.removeEventListener('offline', syncOnline)
    }
  }, [])

  useEffect(() => {
    if (!token) return
    api.get('/auth/me').then(({ data }) => {
      const address = data.addresses.find((item) => item.is_default) || data.addresses[0]
      setForm((current) => ({ ...current, customer_name: address?.recipient || data.user.name || current.customer_name, phone: address?.phone || data.user.phone || current.phone, address: address?.address || current.address }))
    }).catch(() => {})
  }, [token])

  const update = (e) => {
    setForm({ ...form, [e.target.name]: e.target.value })
    setErrors({ ...errors, [e.target.name]: '' })
  }

  const submit = async (e) => {
    e.preventDefault()
    const next = {}
    if (form.customer_name.trim().length < 2) {
      next.customer_name = 'Vui lòng nhập họ tên người nhận (tối thiểu 2 ký tự).'
    }
    if (!isValidPhone(form.phone)) {
      next.phone = 'Số điện thoại cần có đúng 10 chữ số.'
    }
    if (form.address.trim().length < 8) {
      next.address = 'Vui lòng nhập địa chỉ giao hàng đầy đủ.'
    }
    setErrors(next)
    if (Object.keys(next).length || !items.length) {
      if (!items.length) toast('Giỏ hàng của bạn đang trống.', 'error')
      return
    }
    if (paymentMethod === 'bank_transfer' && !navigator.onLine) {
      toast('Thanh toán QR cần kết nối mạng. Hãy chọn COD để đặt hàng ngoại tuyến.', 'error')
      return
    }

    setSaving(true)
    try {
      const payload = createOrderPayload(form, items, total)
      payload.payment_method = paymentMethod
      const result = await placeOrder(payload)
      saveCustomerProfile(form)
      clear()
      if (paymentMethod === 'bank_transfer') {
        toast('Đã tạo đơn hàng. Vui lòng quét mã QR để thanh toán.')
        setActiveQrOrder(result)
        return
      }
      if (result.offline) {
        toast('Đơn đã lưu trên thiết bị, sẽ đồng bộ khi có mạng.')
      } else {
        toast('Đặt hàng thành công!')
      }
      navigate(`/orders/${result.id}`, {
        state: { justPlaced: true, offline: result.offline }
      })
    } catch (err) {
      toast(getError(err), 'error')
    } finally {
      setSaving(false)
    }
  }

  if (activeQrOrder) {
    return (
      <main className="container page-shell">
        <div className="breadcrumbs">
          <Link to="/">Trang chủ</Link>
          <span>/</span>
          <Link to="/orders">Đơn hàng</Link>
          <span>/</span>
          <b>Thanh toán QR</b>
        </div>
        <div className="page-heading">
          <div>
            <span className="eyebrow">CHỜ THANH TOÁN</span>
            <h1>Quét mã QR để hoàn tất đơn hàng</h1>
          </div>
          <Link to={`/orders/${activeQrOrder.id}`} className="back-link">
            Xem đơn hàng <ArrowRight size={16} />
          </Link>
        </div>
        <QrPaymentBox
          order={activeQrOrder}
          payment={activeQrOrder.payment}
          onPaymentChange={(nextPayment) =>
            setActiveQrOrder((prev) => (prev ? { ...prev, payment: nextPayment } : prev))
          }
          showOrderLink
        />
      </main>
    )
  }

  if (!items.length) {
    return (
      <main className="container page-shell">
        <div className="empty-cart">
          <div>
            <ShoppingBag />
          </div>
          <h2>Chưa có sản phẩm để thanh toán</h2>
          <p>Hãy thêm sản phẩm vào giỏ trước khi đặt hàng.</p>
          <Link className="btn-primary" to="/products">
            Quay lại mua sắm
          </Link>
        </div>
      </main>
    )
  }

  return (
    <main className="container page-shell">
      <div className="breadcrumbs">
        <Link to="/">Trang chủ</Link>
        <span>/</span>
        <Link to="/cart">Giỏ hàng</Link>
        <span>/</span>
        <b>Thanh toán</b>
      </div>
      <div className="page-heading">
        <div>
          <span className="eyebrow">BƯỚC CUỐI</span>
          <h1>Thông tin giao hàng</h1>
        </div>
        <Link to="/cart" className="back-link">
          <ArrowLeft size={16} /> Quay lại giỏ hàng
        </Link>
      </div>

      <form className="checkout-layout" onSubmit={submit} noValidate>
        <div className="checkout-form">
          <div className="form-section">
            <div className="form-section-title">
              <span>01</span>
              <div>
                <h2>Người nhận hàng</h2>
                <p>Vui lòng nhập thông tin để chúng tôi giao hàng đến bạn.</p>
              </div>
            </div>
            <div className="form-fields">
              <label className="field">
                Họ và tên <b>*</b>
                <input
                  name="customer_name"
                  value={form.customer_name}
                  onChange={update}
                  placeholder="Ví dụ: Nguyễn Minh Anh"
                  autoComplete="name"
                  required
                />
                {errors.customer_name && <small>{errors.customer_name}</small>}
              </label>
              <label className="field">
                Số điện thoại <b>*</b>
                <input
                  name="phone"
                  type="tel"
                  value={form.phone}
                  onChange={update}
                  placeholder="09xx xxx xxx"
                  autoComplete="tel"
                  required
                />
                {errors.phone && <small>{errors.phone}</small>}
              </label>
              <label className="field full">
                Địa chỉ giao hàng <b>*</b>
                <input
                  name="address"
                  value={form.address}
                  onChange={update}
                  placeholder="Số nhà, đường, phường/xã, quận/huyện, tỉnh/thành"
                  autoComplete="street-address"
                  required
                />
                {errors.address && <small>{errors.address}</small>}
              </label>
              <label className="field full">
                Ghi chú đơn hàng <span>(không bắt buộc)</span>
                <textarea
                  name="note"
                  value={form.note}
                  onChange={update}
                  rows="3"
                  placeholder="Lưu ý khi giao hàng..."
                />
              </label>
            </div>
          </div>

          <div className="form-section payment-section">
            <div className="form-section-title">
              <span>02</span>
              <div>
                <h2>Phương thức thanh toán</h2>
                <p>{paymentMethod === 'cod' ? 'Thanh toán khi nhận hàng (COD)' : 'Quét QR để chuyển khoản cho SwiftShop'}</p>
              </div>
            </div>
            <label className={`payment-option ${paymentMethod === 'cod' ? 'selected' : ''}`}>
              <input type="radio" name="payment_method" value="cod" checked={paymentMethod === 'cod'} onChange={() => setPaymentMethod('cod')} />
              <span className="cod-icon">₫</span>
              <span>
                <b>Thanh toán khi nhận hàng</b>
                <small>Trả tiền mặt cho nhân viên giao hàng.</small>
              </span>
              <b className="cod-tag">COD</b>
            </label>
            <label className={`payment-option ${paymentMethod === 'bank_transfer' ? 'selected' : ''}`}>
              <input type="radio" name="payment_method" value="bank_transfer" checked={paymentMethod === 'bank_transfer'} onChange={() => setPaymentMethod('bank_transfer')} />
              <span className="cod-icon">▦</span>
              <span><b>Chuyển khoản QR</b><small>Quét VietQR để thanh toán. Đơn chờ thanh toán tối đa 15 phút.</small></span>
              <b className="cod-tag">QR</b>
            </label>
            {paymentMethod === 'bank_transfer' && !isOnline && (
              <div className="offline-banner qr-offline-note">
                <WifiOff size={16} /> Thanh toán QR cần kết nối mạng. Hãy chọn COD nếu muốn đặt hàng ngoại tuyến.
              </div>
            )}
          </div>
          <p className="terms-copy">
            Bằng cách đặt hàng, bạn xác nhận thông tin giao hàng là chính xác.
          </p>
        </div>

        <aside className="summary order-summary">
          <h2>Đơn hàng của bạn</h2>
          <div className="mini-products">
            {items.map((i) => (
              <div className="mini-product" key={i.key}>
                <div className="mini-img">
                  <img
                    src={i.image}
                    alt={i.name}
                    onError={(e) => {
                      if (e.currentTarget.src !== imageFallback) e.currentTarget.src = imageFallback
                    }}
                  />
                  <span>{i.quantity}</span>
                </div>
                <div>
                  <b>{i.name}</b>
                  <small>
                    {[i.color, i.size].filter(Boolean).join(' · ') || 'Mặc định'}
                  </small>
                </div>
                <strong>{money(i.price * i.quantity)}</strong>
              </div>
            ))}
          </div>
          <div className="summary-line">
            <span>Tạm tính</span>
            <b>{money(total)}</b>
          </div>
          <div className="summary-line">
            <span>Giao hàng</span>
            <b>Miễn phí</b>
          </div>
          <div className="summary-total">
            <span>Tổng cộng</span>
            <b>{money(total)}</b>
          </div>
          <button disabled={saving} className="btn-primary checkout-btn">
            {saving ? 'Đang xử lý...' : 'Xác nhận đặt hàng'} <ArrowRight size={17} />
          </button>
          <div className="secure">
            <ShieldCheck size={16} /> Thông tin của bạn được bảo vệ
          </div>
        </aside>
      </form>
    </main>
  )
}

