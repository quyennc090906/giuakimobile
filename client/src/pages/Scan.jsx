import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { BrowserMultiFormatReader } from '@zxing/browser'
import { Camera, CameraOff, ScanLine, Search, AlertCircle, RotateCcw, ChevronRight } from 'lucide-react'
import { api, getError } from '../services/api'
import { toast } from '../components/Toast'

const sampleBarcodes = [
  { code: '001000000001', label: 'Áo thun Essential' },
  { code: '002000000001', label: 'Tai nghe AirBeat' },
  { code: '003000000001', label: 'Đèn bàn Aura' },
  { code: '004000000001', label: 'Thảm yoga Flow' }
]

export default function Scan() {
  const video = useRef(null)
  const controls = useRef(null)
  const decoded = useRef(false)
  const [active, setActive] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [code, setCode] = useState('')
  const navigate = useNavigate()

  const find = async (value) => {
    const clean = String(value || '').trim()
    if (!clean) return
    setBusy(true)
    setError('')
    try {
      const { data } = await api.get(`/products/barcode/${encodeURIComponent(clean)}`)
      navigator.vibrate?.([100, 45, 100])
      toast(`Đã tìm thấy "${data.name}".`)
      controls.current?.stop()
      setActive(false)
      navigate(`/products/${data.id}`)
    } catch (e) {
      setError(
        e.response?.status === 404
          ? 'Không tìm thấy sản phẩm có mã vạch này.'
          : getError(e)
      )
      controls.current?.stop()
      setActive(false)
    } finally {
      setBusy(false)
    }
  }

  useEffect(() => {
    if (!active || !video.current) return
    let alive = true
    decoded.current = false
    const reader = new BrowserMultiFormatReader()
    reader
      .decodeFromVideoDevice(undefined, video.current, (result, _err, ctrl) => {
        controls.current = ctrl
        if (result && !decoded.current) {
          decoded.current = true
          ctrl.stop()
          setActive(false)
          find(result.getText())
        }
      })
      .then((c) => {
        controls.current = c
        if (!alive) c.stop()
      })
      .catch((e) => {
        if (!alive) return
        setActive(false)
        setError(
          e.name === 'NotAllowedError'
            ? 'Bạn đã chặn quyền camera. Hãy cho phép camera hoặc nhập mã thủ công.'
            : 'Không thể mở camera. Hãy thử nhập mã vạch thủ công.'
        )
      })
    return () => {
      alive = false
      controls.current?.stop()
      reader.reset?.()
    }
  }, [active])

  useEffect(() => () => controls.current?.stop(), [])

  return (
    <main className="container page-shell scan-page">
      <div className="breadcrumbs">
        <Link to="/">Trang chủ</Link>
        <ChevronRight size={14} />
        <b>Quét mã vạch</b>
      </div>
      <div className="scan-layout">
        <div>
          <span className="eyebrow">TÌM SẢN PHẨM NHANH</span>
          <h1>
            Quét mã.
            <br />
            <span>Tìm thấy ngay.</span>
          </h1>
          <p className="scan-lead">
            Đưa mã vạch sản phẩm vào khung camera hoặc nhập mã thủ công để tìm kiếm.
          </p>
          <div className="scan-instructions">
            <div>
              <b>01</b>
              <span>Cho phép truy cập camera</span>
            </div>
            <div>
              <b>02</b>
              <span>Đưa mã vạch vào giữa khung</span>
            </div>
            <div>
              <b>03</b>
              <span>Xem chi tiết sản phẩm</span>
            </div>
          </div>
          <div className="sample-codes">
            <small>Mã vạch mẫu để thử nhanh:</small>
            <div>
              {sampleBarcodes.map((sample) => (
                <button
                  type="button"
                  key={sample.code}
                  className="sample-chip"
                  onClick={() => {
                    setCode(sample.code)
                    find(sample.code)
                  }}
                >
                  {sample.code} · {sample.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="scanner-card">
          <div className="scanner-header">
            <span>
              <ScanLine size={18} /> TRÌNH QUÉT SWIFTSHOP
            </span>
            <span className={`camera-status ${active ? 'live' : ''}`}>
              <i />
              {active ? 'ĐANG QUÉT' : 'SẴN SÀNG'}
            </span>
          </div>
          <div className={`camera-frame ${active ? 'scanning' : ''}`}>
            {active ? (
              <>
                <video ref={video} muted playsInline />
                <div className="scan-corners" />
                <div className="scan-line" />
                <button
                  type="button"
                  className="stop-camera"
                  onClick={() => {
                    controls.current?.stop()
                    setActive(false)
                  }}
                >
                  <CameraOff size={16} /> Dừng camera
                </button>
              </>
            ) : (
              <div className="camera-placeholder">
                <div>
                  <Camera size={31} />
                </div>
                <b>Camera quét mã vạch</b>
                <span>Sử dụng camera sau của thiết bị để quét.</span>
                <button
                  type="button"
                  className="btn-primary"
                  onClick={() => {
                    setError('')
                    setActive(true)
                  }}
                >
                  <Camera size={17} /> Bật camera
                </button>
              </div>
            )}
          </div>
          <div className="scanner-bottom">
            <span>hoặc nhập mã vạch thủ công</span>
            <form
              onSubmit={(e) => {
                e.preventDefault()
                find(code)
              }}
            >
              <input
                value={code}
                onChange={(e) => setCode(e.target.value)}
                placeholder="Ví dụ: 001000000001"
                aria-label="Mã vạch sản phẩm"
              />
              <button className="btn-primary" disabled={busy || !code.trim()}>
                {busy ? <span className="spinner small" /> : <Search size={17} />} Tìm mã
              </button>
            </form>
            {error && (
              <div className="scan-error">
                <AlertCircle size={16} />
                {error}
              </div>
            )}
          </div>
        </div>
      </div>

      <div className="scan-note">
        <RotateCcw size={17} />
        <span>
          <b>Camera cần bảo mật</b> Trình duyệt yêu cầu HTTPS hoặc localhost để cấp quyền camera.
          Nếu thiết bị không hỗ trợ, bạn có thể nhập mã vạch.
        </span>
      </div>
    </main>
  )
}
