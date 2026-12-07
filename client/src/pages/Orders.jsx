import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, ChevronRight, PackageCheck, WifiOff, Search, RefreshCw, X } from 'lucide-react'
import { getOrderHistory, syncPendingOrders } from '../services/orders'
import { getPaymentMethodLabel, getPaymentStatusMeta } from '../services/payments'
import { money, imageFallback } from '../services/api'
import Loading from '../components/Loading'

export default function Orders() {
  const [state, setState] = useState({ orders: [], offline: false, loading: true })
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('')

  const load = useCallback(async (syncFirst = false) => {
    setState((s) => ({ ...s, loading: true }))
    if (syncFirst && navigator.onLine) {
      await syncPendingOrders()
    }
    const result = await getOrderHistory()
    setState({ ...result, loading: false })
  }, [])

  useEffect(() => {
    load(true)
    const onOnline = () => load(true)
    const onSynced = () => load(false)
    window.addEventListener('online', onOnline)
    window.addEventListener('swiftshop:orders-synced', onSynced)
    return () => {
      window.removeEventListener('online', onOnline)
      window.removeEventListener('swiftshop:orders-synced', onSynced)
    }
  }, [load])

  const filteredOrders = useMemo(() => {
    const q = search.trim().toLowerCase()
    return state.orders.filter((order) => {
      const label = order.sync_pending ? 'Chờ đồng bộ' : order.status
      if (statusFilter && label !== statusFilter) return false
      if (!q) return true
      return (
        order.id.toLowerCase().includes(q) ||
        (order.customer_name || '').toLowerCase().includes(q) ||
        (order.phone || '').toLowerCase().includes(q)
      )
    })
  }, [state.orders, search, statusFilter])

  return (
    <main className="container page-shell">
      <div className="breadcrumbs">
        <Link to="/">Trang chủ</Link>
        <ChevronRight size={14} />
        <b>Đơn hàng</b>
      </div>
      <div className="page-heading">
        <div>
          <span className="eyebrow">LỊCH SỬ MUA SẮM</span>
          <h1>Đơn hàng của tôi</h1>
          <p>Theo dõi và xem lại các đơn hàng của bạn.</p>
        </div>
        <div className="heading-actions">
          <button
            type="button"
            className="refresh-btn"
            onClick={() => load(true)}
            disabled={state.loading}
          >
            <RefreshCw size={15} /> Làm mới
          </button>
          <Link className="back-link" to="/products">
            <ArrowRight size={16} /> Tiếp tục mua sắm
          </Link>
        </div>
      </div>

      {state.loading ? (
        <Loading label="Đang tải đơn hàng..." />
      ) : (
        <>
          {state.offline && (
            <div className="offline-banner">
              <WifiOff size={17} /> Đang ngoại tuyến. Hiển thị lịch sử đã lưu trên thiết bị.
            </div>
          )}

          {state.orders.length > 0 && (
            <div className="orders-toolbar">
              <label className="listing-search">
                <Search size={16} />
                <input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Tìm theo mã đơn, tên hoặc số điện thoại..."
                  aria-label="Tìm kiếm đơn hàng"
                />
                {search && (
                  <button type="button" onClick={() => setSearch('')} aria-label="Xóa tìm kiếm">
                    <X size={15} />
                  </button>
                )}
              </label>
              <div className="status-pills">
                {['', 'Chờ xác nhận', 'Chờ đồng bộ', 'Đã hủy'].map((st) => (
                  <button
                    type="button"
                    key={st || 'all'}
                    className={`status-pill ${statusFilter === st ? 'active' : ''}`}
                    onClick={() => setStatusFilter(st)}
                  >
                    {st || 'Tất cả'}
                  </button>
                ))}
              </div>
            </div>
          )}

          {filteredOrders.length ? (
            <div className="orders-list">
              {filteredOrders.map((order) => {
                const statusClass = order.sync_pending
                  ? 'status pending'
                  : order.status === 'Đã hủy'
                    ? 'status cancelled'
                    : 'status'
                const paymentMethod = order.payment?.method || order.payment_method || 'cod'
                const paymentMeta = getPaymentStatusMeta(order.payment?.status || 'pending')
                return (
                  <Link className="order-card" to={`/orders/${order.id}`} key={order.id}>
                    <div className="order-card-top">
                      <div>
                        <small>MÃ ĐƠN HÀNG</small>
                        <b>{order.id}</b>
                      </div>
                      <span className={statusClass}>
                        {order.sync_pending ? 'Chờ đồng bộ' : order.status}
                      </span>
                    </div>
                    <div className="order-card-body">
                      <div className="order-thumb-stack">
                        {order.items?.slice(0, 3).map((i, n) => (
                          <img
                            src={i.image || imageFallback}
                            key={n}
                            alt={i.product_name || ''}
                            onError={(e) => {
                              if (e.currentTarget.src !== imageFallback) {
                                e.currentTarget.src = imageFallback
                              }
                            }}
                          />
                        ))}
                        <div className="order-thumb-count">{order.items?.length || 0}</div>
                      </div>
                      <div className="order-meta">
                        <span>{new Date(order.created_at).toLocaleString('vi-VN')}</span>
                        <b>
                          {order.items?.reduce((n, i) => n + i.quantity, 0) || 0} sản phẩm ·{' '}
                          {order.customer_name}
                        </b>
                        <div className="order-payment-meta">
                          <span className="payment-method-chip">
                            {getPaymentMethodLabel(paymentMethod)}
                          </span>
                          <span className={paymentMeta.className}>{paymentMeta.label}</span>
                        </div>
                      </div>
                      <div className="order-amount">
                        <small>TỔNG CỘNG</small>
                        <b>{money(order.total)}</b>
                      </div>
                      <ChevronRight className="order-chevron" size={19} />
                    </div>
                  </Link>
                )
              })}
            </div>
          ) : state.orders.length > 0 ? (
            <div className="empty-orders">
              <div>
                <Search size={28} />
              </div>
              <h2>Không tìm thấy đơn hàng phù hợp</h2>
              <p>Thử thay đổi từ khóa hoặc bộ lọc trạng thái.</p>
              <button
                type="button"
                className="btn-primary"
                onClick={() => {
                  setSearch('')
                  setStatusFilter('')
                }}
              >
                Xem tất cả đơn hàng
              </button>
            </div>
          ) : (
            <div className="empty-orders">
              <div>
                <PackageCheck size={30} />
              </div>
              <h2>Chưa có đơn hàng nào</h2>
              <p>Đơn hàng bạn đặt sẽ xuất hiện tại đây.</p>
              <Link className="btn-primary" to="/products">
                Khám phá sản phẩm
              </Link>
            </div>
          )}
        </>
      )}
    </main>
  )
}
