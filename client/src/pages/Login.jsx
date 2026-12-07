import { useEffect, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { LogIn, UserRound } from 'lucide-react'
import { getError } from '../services/api'
import { loginAccount } from '../services/auth'
import { useAuthStore } from '../stores/auth'
import { toast } from '../components/Toast'

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export default function Login() {
  const user = useAuthStore((s) => s.user)
  const navigate = useNavigate()
  const location = useLocation()
  const [form, setForm] = useState({ email: '', password: '' })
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
    if (!EMAIL_RE.test(form.email.trim())) {
      next.email = 'Vui lòng nhập email hợp lệ.'
    }
    if (form.password.length < 8) {
      next.password = 'Mật khẩu phải có tối thiểu 8 ký tự.'
    }
    setErrors(next)
    if (Object.keys(next).length) return

    setBusy(true)
    try {
      await loginAccount({ email: form.email.trim(), password: form.password })
      toast('Đăng nhập thành công.')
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
        <b>Đăng nhập</b>
      </div>
      <section className="profile-card auth-card">
        <div className="profile-card-heading">
          <div className="profile-avatar">
            <UserRound />
          </div>
          <div>
            <span className="eyebrow">TÀI KHOẢN SWIFTSHOP</span>
            <h1>Đăng nhập</h1>
            <p>Đăng nhập để đồng bộ đơn hàng và sổ địa chỉ giao hàng.</p>
          </div>
        </div>
        <form className="profile-form" onSubmit={submit} noValidate>
          <label className="field full">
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
          <label className="field full">
            Mật khẩu <b>*</b>
            <input
              name="password"
              type="password"
              required
              minLength={8}
              autoComplete="current-password"
              placeholder="Tối thiểu 8 ký tự"
              value={form.password}
              onChange={update}
            />
            {errors.password && <small>{errors.password}</small>}
          </label>
          <div className="field full auth-actions">
            <button className="btn-primary" disabled={busy}>
              <LogIn size={16} /> {busy ? 'Đang đăng nhập...' : 'Đăng nhập'}
            </button>
            <Link className="back-link" to="/register" state={location.state}>
              Chưa có tài khoản? Đăng ký
            </Link>
          </div>
        </form>
      </section>
    </main>
  )
}
