import { useEffect, useState } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import { ArrowLeft, Check, ChevronRight, CreditCard, MapPin, PackageCheck, WifiOff, RotateCcw, XCircle } from 'lucide-react'
import { api, money, imageFallback, getError } from '../services/api'
import { cancelOrder, getCachedOrders } from '../services/orders'
import { getPaymentMethodLabel, getPaymentStatusMeta } from '../services/payments'
import { useCartStore } from '../stores/cart'
import { toast } from '../components/Toast'
import Loading from '../components/Loading'
import QrPaymentBox from '../components/QrPaymentBox'

export default function OrderDetail() {
  const { id } = useParams()
  const loc = useLocation()
  const navigate = useNavigate()
  const addItem = useCartStore((s) => s.addItem)
  const [order, setOrder] = useState(null)
  const [offline, setOffline] = useState(false)
  const [loading, setLoading] = useState(true)
  const [cancelling, setCancelling] = useState(false)

  useEffect(() => {
    let active = true
    setLoading(true)
    api
      .get(`/orders/${encodeURIComponent(id)}`)
      .then((r) => {
        if (active) {
          setOrder(r.data)
          setOffline(false)
        }
      })
      .catch((err) => {
        const saved = getCachedOrders().find((o) => o.id === id)
        if (active) {
          setOrder(saved || null)
          setOffline(!err?.response || err.response.status >= 500 || Boolean(saved?.sync_pending))
        }
      })
      .finally(() => active && setLoading(false))
    return () => {
      active = false
    }
  }, [id])

  const handleCancel = async () => {
    if (!order || !window.confirm('Bạn có chắc muốn hủy đơn hàng này?')) return
    setCancelling(true)
    try {
      const updated = await cancelOrder(order.id)
      setOrder(updated)
      toast('Đã hủy đơn hàng.')
    } catch (err) {
      toast(getError(err), 'error')
    } finally {
      setCancelling(false)
    }
  }

  const handleReorder = () => {
    if (!order?.items?.length) return
    for (const item of order.items) {
      addItem(
        {
          id: item.product_id,
          name: item.product_name || item.name,
          price: item.price,
          image: item.image,
          colors: item.color ? [{ name: item.color }] : [],
          sizes: item.size ? [item.size] : []
        },
        { color: item.color || '', size: item.size || '' },
        item.quantity || 1
      )
    }
    toast('Đã thêm các sản phẩm của đơn hàng vào giỏ.')
    navigate('/cart')
  }

  if (loading) {
    return (
      <main className="container page-shell">
        <Loading label="Đang tải đơn hàng..." />
      </main>
    )
  }

  if (!order) {
    return (
      <main className="container page-shell">
        <div className="empty-orders">
          <h2>Không tìm thấy đơn hàng</h2>
          <p>Mã đơn hàng không tồn tại hoặc chưa được lưu trên thiết bị.</p>
          <Link className="btn-primary" to="/orders">
            Về lịch sử đơn hàng
          </Link>
        </div>
      </main>
    )
  }

  const statusClass = order.sync_pending
    ? 'status pending'
    : order.status === 'Đã hủy'
      ? 'status cancelled'
      : 'status'
  const paymentMethod = order.payment?.method || order.payment_method || 'cod'
  const paymentStatus = order.payment?.status || 'pending'
  const paymentMeta = getPaymentStatusMeta(paymentStatus)

  return (
    <main className="container page-shell">
      <div className="breadcrumbs">
        <Link to="/">Trang chủ</Link>
        <ChevronRight size={14} />
        <Link to="/orders">Đơn hàng</Link>
        <ChevronRight size={14} />
        <b>{order.id}</b>
      </div>

      {loc.state?.justPlaced && (
        <div className="success-panel">
          <div>
            <Check size={25} />
          </div>
          <span>
            <b>Đặt hàng thành công!</b>
            <small>
              {offline
                ? 'Đơn hàng đã được lưu trên thiết bị và sẽ đồng bộ khi có kết nối.'
                : 'Cảm ơn bạn đã mua sắm tại SwiftShop.'}
            </small>
          </span>
        </div>
      )}

      {offline && (
        <div className="offline-banner">
          <WifiOff size={17} />{' '}
          {order.sync_pending
            ? 'Đơn hàng đang chờ đồng bộ lên máy chủ.'
            : 'Đang ngoại tuyến. Đây là bản sao đơn hàng trên thiết bị.'}
        </div>
      )}

      <div className="page-heading">
        <div>
          <span className="eyebrow">CHI TIẾT ĐƠN HÀNG</span>
          <h1>{order.id}</h1>
          <p>Đặt ngày {new Date(order.created_at).toLocaleString('vi-VN')}</p>
        </div>
        <span className={statusClass}>{order.sync_pending ? 'Chờ đồng bộ' : order.status}</span>
      </div>

      <div className="order-detail-grid">
        <section className="order-detail-box">
          <h2>Sản phẩm đã đặt</h2>
          {order.items?.map((i, n) => (
            <article className="ordered-item" key={i.id || n}>
              <img
                src={i.image || imageFallback}
                alt={i.product_name || i.name || ''}
                onError={(e) => {
                  if (e.currentTarget.src !== imageFallback) e.currentTarget.src = imageFallback
                }}
              />
              <div>
                <b>{i.product_name || i.name}</b>
                <small>
                  {[i.color, i.size].filter(Boolean).join(' · ')}
                </small>
                <small>Số lượng: {i.quantity}</small>
              </div>
              <strong>{money(i.price * i.quantity)}</strong>
            </article>
          ))}
          <div className="summary-total">
            <span>Tổng cộng</span>
            <b>{money(order.total)}</b>
          </div>
        </section>

        <aside className="order-detail-box">
          <h2>Thông tin giao hàng</h2>
          <div className="address-block">
            <MapPin size={19} />
            <div>
              <b>{order.customer_name}</b>
              <span>{order.phone}</span>
              <span>{order.address}</span>
            </div>
          </div>
          {order.note && (
            <div className="order-note">
              <b>Ghi chú</b>
              <p>{order.note}</p>
            </div>
          )}
          <div className="cod-confirm payment-info-box">
            {paymentMethod === 'bank_transfer' ? <CreditCard size={19} /> : <PackageCheck size={19} />}
            <div className="payment-info-content">
              <div className="payment-info-row">
                <b>{getPaymentMethodLabel(paymentMethod)}</b>
                <span className={paymentMeta.className}>{paymentMeta.label}</span>
              </div>
              <small>
                {paymentMethod === 'bank_transfer'
                  ? paymentStatus === 'paid' && order.payment?.paid_at
                    ? `Đã thanh toán lúc ${new Date(order.payment.paid_at).toLocaleString('vi-VN')}.`
                    : paymentStatus === 'expired'
                      ? 'Mã QR chuyển khoản đã hết hạn.'
                      : paymentStatus === 'failed'
                        ? 'Giao dịch thanh toán không thành công.'
                        : 'Quét mã VietQR để hoàn tất thanh toán.'
                  : paymentStatus === 'paid'
                    ? 'Đơn hàng COD đã được thanh toán.'
                    : 'Thanh toán tiền mặt khi đơn được giao.'}
              </small>
            </div>
          </div>
          {!offline && paymentMethod === 'bank_transfer' && order.payment && order.status !== 'Đã hủy' && paymentStatus !== 'paid' && (
            <div className="order-qr-wrapper">
              <QrPaymentBox
                order={order}
                payment={order.payment}
                onPaymentChange={(nextPayment) =>
                  setOrder((prev) => (prev ? { ...prev, payment: nextPayment } : prev))
                }
              />
            </div>
          )}
          <div className="order-detail-actions">
            <button type="button" className="btn-outline" onClick={handleReorder}>
              <RotateCcw size={15} /> Mua lại đơn này
            </button>
            {(order.status === 'Chờ xác nhận' || order.sync_pending) && (
              <button
                type="button"
                className="btn-danger-outline"
                disabled={cancelling}
                onClick={handleCancel}
              >
                <XCircle size={15} /> {cancelling ? 'Đang hủy...' : 'Hủy đơn hàng'}
              </button>
            )}
          </div>
          <Link className="back-link order-back" to="/orders">
            <ArrowLeft size={16} /> Quay lại đơn hàng
          </Link>
        </aside>
      </div>
    </main>
  )
}
