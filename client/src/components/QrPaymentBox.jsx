import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import QRCode from 'qrcode'
import { CheckCircle2, Clock, Copy, QrCode, RefreshCw, AlertTriangle } from 'lucide-react'
import { money, getError } from '../services/api'
import {
  createOrGetPayment,
  getPaymentStatus,
  getPaymentStatusMeta,
  simulatePayment
} from '../services/payments'
import { updateCachedOrderPayment } from '../services/orders'
import { toast } from './Toast'

const BANK_NAMES = {
  '970422': 'MB Bank'
}

function formatCountdown(ms) {
  if (ms <= 0) return '00:00'
  const totalSec = Math.floor(ms / 1000)
  const mins = Math.floor(totalSec / 60)
  const secs = totalSec % 60
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`
}

export default function QrPaymentBox({ order, payment: initialPayment, onPaymentChange, showOrderLink = false }) {
  const [payment, setPayment] = useState(initialPayment)
  const [qrDataUrl, setQrDataUrl] = useState('')
  const [remainingMs, setRemainingMs] = useState(() =>
    initialPayment?.expires_at ? Math.max(0, Date.parse(initialPayment.expires_at) - Date.now()) : 0
  )
  const [checking, setChecking] = useState(false)
  const [simulating, setSimulating] = useState(false)
  const [retrying, setRetrying] = useState(false)

  useEffect(() => {
    setPayment(initialPayment)
  }, [initialPayment])

  const syncPayment = (next) => {
    if (!next) return
    setPayment(next)
    updateCachedOrderPayment(order.id, next)
    onPaymentChange?.(next)
  }

  useEffect(() => {
    let active = true
    if (!payment?.qr?.payload || payment.status !== 'pending') {
      setQrDataUrl('')
      return
    }
    QRCode.toDataURL(payment.qr.payload, { width: 240, margin: 2 })
      .then((url) => {
        if (active) setQrDataUrl(url)
      })
      .catch(() => {
        if (active) setQrDataUrl('')
      })
    return () => {
      active = false
    }
  }, [payment?.qr?.payload, payment?.status])

  useEffect(() => {
    if (!payment?.expires_at || payment.status !== 'pending') {
      setRemainingMs(0)
      return
    }
    const tick = () => {
      const left = Math.max(0, Date.parse(payment.expires_at) - Date.now())
      setRemainingMs(left)
      if (left === 0 && payment.id) {
        getPaymentStatus(payment.id).then(syncPayment).catch(() => {})
      }
    }
    tick()
    const timer = setInterval(tick, 1000)
    return () => clearInterval(timer)
  }, [payment?.id, payment?.expires_at, payment?.status])

  useEffect(() => {
    if (!payment?.id || payment.status !== 'pending') return
    const poller = setInterval(() => {
      getPaymentStatus(payment.id)
        .then((next) => {
          if (next.status !== payment.status) {
            syncPayment(next)
            if (next.status === 'paid') toast('Thanh toán chuyển khoản đã được xác nhận!')
          }
        })
        .catch(() => {})
    }, 3000)
    return () => clearInterval(poller)
  }, [payment?.id, payment?.status])

  if (!payment) return null

  const statusMeta = getPaymentStatusMeta(payment.status)
  const qr = payment.qr
  const bankLabel = qr?.bank_name || BANK_NAMES[qr?.bank_bin] || qr?.bank_bin || 'MB Bank'

  const handleCheck = async () => {
    setChecking(true)
    try {
      const next = await getPaymentStatus(payment.id)
      syncPayment(next)
      if (next.status === 'paid') {
        toast('Đã thanh toán thành công!')
      } else if (next.status === 'expired') {
        toast('Mã QR đã hết hạn.', 'error')
      } else {
        toast('Giao dịch đang chờ thanh toán.')
      }
    } catch (err) {
      toast(getError(err), 'error')
    } finally {
      setChecking(false)
    }
  }

  const handleSimulate = async () => {
    setSimulating(true)
    try {
      const next = await simulatePayment(payment.id)
      syncPayment(next)
      toast('Giả lập thanh toán thành công!')
    } catch (err) {
      toast(getError(err), 'error')
    } finally {
      setSimulating(false)
    }
  }

  const handleRecreateQr = async () => {
    setRetrying(true)
    try {
      const next = await createOrGetPayment(order.id, 'bank_transfer')
      syncPayment(next)
      toast('Đã tạo mã QR mới.')
    } catch (err) {
      toast(getError(err), 'error')
    } finally {
      setRetrying(false)
    }
  }

  const copyText = (text, label) => {
    navigator.clipboard?.writeText(String(text))
    toast(`Đã sao chép ${label}.`)
  }

  return (
    <div className="qr-payment-card">
      <div className="qr-payment-header">
        <div>
          <span className="eyebrow">CHUYỂN KHOẢN VIETQR</span>
          <h2>Thanh toán đơn {order.id}</h2>
        </div>
        <span className={statusMeta.className}>{statusMeta.label}</span>
      </div>

      {payment.status === 'pending' && (
        <>
          <div className="qr-countdown">
            <Clock size={16} />
            <span>
              Mã QR hết hạn sau <b>{formatCountdown(remainingMs)}</b>
            </span>
          </div>

          <div className="qr-payment-body">
            <div className="qr-code-frame">
              {qrDataUrl ? (
                <img src={qrDataUrl} alt={`Mã QR thanh toán đơn ${order.id}`} />
              ) : (
                <div className="qr-placeholder">
                  <QrCode size={42} />
                  <span>Đang tạo mã QR...</span>
                </div>
              )}
              {qr?.demo && <small className="qr-demo-note">VietQR mô phỏng cục bộ</small>}
            </div>

            <div className="qr-bank-info">
              <div className="qr-info-row">
                <span>Ngân hàng</span>
                <b>{bankLabel}</b>
              </div>
              <div className="qr-info-row">
                <span>Số tài khoản</span>
                <div className="qr-copy-value">
                  <b>{qr?.account || '1234567890'}</b>
                  <button
                    type="button"
                    className="qr-copy-btn"
                    onClick={() => copyText(qr?.account || '1234567890', 'số tài khoản')}
                    aria-label="Sao chép số tài khoản"
                  >
                    <Copy size={14} />
                  </button>
                </div>
              </div>
              <div className="qr-info-row">
                <span>Chủ tài khoản</span>
                <b>{qr?.account_name || 'SWIFTSHOP DEMO'}</b>
              </div>
              <div className="qr-info-row">
                <span>Số tiền</span>
                <strong className="qr-amount">{money(payment.amount)}</strong>
              </div>
              <div className="qr-info-row">
                <span>Nội dung chuyển khoản</span>
                <div className="qr-copy-value">
                  <b>{qr?.memo || order.id}</b>
                  <button
                    type="button"
                    className="qr-copy-btn"
                    onClick={() => copyText(qr?.memo || order.id, 'mã đơn')}
                    aria-label="Sao chép nội dung chuyển khoản"
                  >
                    <Copy size={14} />
                  </button>
                </div>
              </div>
            </div>
          </div>

          <div className="qr-payment-actions">
            <button type="button" className="btn-outline" onClick={handleCheck} disabled={checking}>
              <RefreshCw size={15} /> {checking ? 'Đang kiểm tra...' : 'Kiểm tra trạng thái'}
            </button>
            {import.meta.env.DEV && (
              <button
                type="button"
                className="btn-primary"
                onClick={handleSimulate}
                disabled={simulating}
              >
                <CheckCircle2 size={16} />{' '}
                {simulating ? 'Đang xác nhận...' : 'Giả lập đã thanh toán'}
              </button>
            )}
          </div>
        </>
      )}

      {payment.status === 'paid' && (
        <div className="qr-state-box paid">
          <CheckCircle2 size={28} />
          <div>
            <b>Đã thanh toán thành công</b>
            <small>
              Số tiền {money(payment.amount)} đã được ghi nhận
              {payment.paid_at ? ` lúc ${new Date(payment.paid_at).toLocaleString('vi-VN')}` : ''}.
            </small>
          </div>
        </div>
      )}

      {(payment.status === 'expired' || payment.status === 'failed') && (
        <div className="qr-state-box expired">
          <AlertTriangle size={26} />
          <div>
            <b>
              {payment.status === 'expired'
                ? 'Mã QR thanh toán đã hết hạn'
                : 'Giao dịch thanh toán không thành công'}
            </b>
            <small>
              {order.status === 'Đã hủy'
                ? 'Đơn hàng đã bị hủy.'
                : 'Bạn có thể tạo mã QR mới để tiếp tục thanh toán đơn hàng này.'}
            </small>
            {order.status !== 'Đã hủy' && (
              <button
                type="button"
                className="btn-primary qr-retry-btn"
                onClick={handleRecreateQr}
                disabled={retrying}
              >
                <RefreshCw size={15} /> {retrying ? 'Đang tạo mã...' : 'Tạo lại mã QR'}
              </button>
            )}
          </div>
        </div>
      )}

      {showOrderLink && (
        <div className="qr-footer-links">
          <Link className="btn-primary" to={`/orders/${order.id}`}>
            Xem chi tiết đơn hàng
          </Link>
          <Link className="btn-outline" to="/orders">
            Danh sách đơn hàng
          </Link>
        </div>
      )}
    </div>
  )
}
