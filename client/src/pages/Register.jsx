import { useEffect, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { UserPlus, UserRound } from 'lucide-react'
import { getError, isValidPhone } from '../services/api'
import { registerAccount } from '../services/auth'
import { useAuthStore } from '../stores/auth'
import { toast } from '../components/Toast'

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export default function Register() {
  const user = useAuthStore((s) => s.user)
  const navigate = useNavigate()
  const location = useLocation()
  const [form, setForm] = useState({
    name: '',
    email: '',
    phone: '',
    password: '',
    confirmPassword: ''
  })
  const [errors, setErrors] = useState({})
  const [busy, setBusy] = useState(false)

  const redirectTo = location.state?.from || '/account'

  useEffect(() => {
    if (user) navigate(redirectTo, { replace: true })
  }, [user, navigate, redirectTo])

  const update = (e) => {
    setForm({ ...form, [e.target.name]: e.target.value })
    setErrors({ ...errors, [e.target.name]: '' })
  }

  const submit = async (e) => {
    e.preventDefault()
    const next = {}
    if (form.name.trim().length < 2) {
      next.name = 'Vui lòng nhập họ tên (tối thiểu 2 ký tự).'
    }
    if (!EMAIL_RE.test(form.email.trim())) {
      next.email = 'Vui lòng nhập email hợp lệ.'
    }
    if (form.phone.trim() && !isValidPhone(form.phone)) {
      next.phone = 'Số điện thoại cần có đúng 10 chữ số.'
    }
    if (form.password.length < 8) {
      next.password = 'Mật khẩu phải có tối thiểu 8 ký tự.'
    }
    if (form.confirmPassword !== form.password) {
      next.confirmPassword = 'Mật khẩu xác nhận không khớp.'
    }
    setErrors(next)
    if (Object.keys(next).length) return

    setBusy(true)
    try {
      await registerAccount({
        name: form.name.trim(),
        email: form.email.trim(),
        phone: form.phone.trim(),
        password: form.password
      })
      toast('Tạo tài khoản thành công.')
      navigate(redirectTo, { replace: true })
    } catch (err) {
      toast(getError(err), 'error')
    } finally {
      setBusy(false)
    }
  }

  return (
    <main className="container page-shell">
      <div className="breadcrumbs">
        <Link to="/">Trang chủ</Link>
        <span>/</span>
        <b>Đăng ký</b>
      </div>
      <section className="profile-card auth-card">
        <div className="profile-card-heading">
          <div className="profile-avatar">
            <UserRound />
          </div>
          <div>
            <span className="eyebrow">TÀI KHOẢN MỚI</span>
            <h1>Đăng ký SwiftShop</h1>
            <p>Tạo tài khoản để lưu nhiều địa chỉ và theo dõi đơn hàng.</p>
          </div>
        </div>
        <form className="profile-form" onSubmit={submit} noValidate>
          <label className="field full">
            Họ và tên <b>*</b>
            <input
              name="name"
              required
              minLength={2}
              placeholder="Ví dụ: Nguyễn Minh Anh"
              value={form.name}
              onChange={update}
            />
            {errors.name && <small>{errors.name}</small>}
          </label>
          <label className="field">
            Email <b>*</b>
            <input
              name="email"
              type="email"
              required
              autoComplete="email"
              placeholder="name@example.com"
              value={form.email}
              onChange={update}
            />
            {errors.email && <small>{errors.email}</small>}
          </label>
          <label className="field">
            Số điện thoại
            <input
              name="phone"
              type="tel"
              placeholder="09xx xxx xxx"
              value={form.phone}
              onChange={update}
            />
            {errors.phone && <small>{errors.phone}</small>}
          </label>
          <label className="field">
            Mật khẩu <b>*</b>
            <input
              name="password"
              type="password"
              required
              minLength={8}
              autoComplete="new-password"
              placeholder="Tối thiểu 8 ký tự"
              value={form.password}
              onChange={update}
            />
            {errors.password && <small>{errors.password}</small>}
          </label>
          <label className="field">
            Xác nhận mật khẩu <b>*</b>
            <input
              name="confirmPassword"
              type="password"
              required
              minLength={8}
              autoComplete="new-password"
              placeholder="Nhập lại mật khẩu"
              value={form.confirmPassword}
              onChange={update}
            />
            {errors.confirmPassword && <small>{errors.confirmPassword}</small>}
          </label>
          <div className="field full auth-actions">
            <button className="btn-primary" disabled={busy}>
              <UserPlus size={16} /> {busy ? 'Đang tạo tài khoản...' : 'Đăng ký'}
            </button>
            <Link className="back-link" to="/login" state={location.state}>
              Đã có tài khoản? Đăng nhập
            </Link>
          </div>
        </form>
      </section>
    </main>
  )
}
