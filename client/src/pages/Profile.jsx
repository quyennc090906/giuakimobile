import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, Heart, PackageCheck, Save, UserRound, LogOut, MapPin } from 'lucide-react'
import { api, getError, isValidPhone } from '../services/api'
import { getCustomerProfile, saveCustomerProfile } from '../services/profile'
import { getSession, loginAccount, logoutAccount, registerAccount } from '../services/auth'
import { toast } from '../components/Toast'

export default function Profile() {
  const [user, setUser] = useState(getSession())
  const [mode, setMode] = useState('login')
  const [authForm, setAuthForm] = useState({ name: '', email: '', phone: '', password: '' })
  const [form, setForm] = useState(() => getCustomerProfile())
  const [addresses, setAddresses] = useState([])
  const [addressForm, setAddressForm] = useState({ recipient: '', phone: '', address: '', is_default: true })
  const [passwordForm, setPasswordForm] = useState({ currentPassword: '', newPassword: '' })
  const [busy, setBusy] = useState(false)

  const loadAccount = async () => {
    try {
      const { data } = await api.get('/auth/me')
      setUser(data.user); setAddresses(data.addresses)
      setForm((prev) => ({ ...prev, customer_name: data.user.name, phone: data.user.phone, avatar: data.user.avatar }))
    } catch { setAddresses([]) }
  }
  useEffect(() => { if (user) loadAccount() }, [])
  useEffect(() => {
    const sync = () => setUser(getSession())
    window.addEventListener('swiftshop:session', sync)
    return () => window.removeEventListener('swiftshop:session', sync)
  }, [])

  const submitAuth = async (e) => {
    e.preventDefault(); setBusy(true)
    try {
      const account = mode === 'register' ? await registerAccount(authForm) : await loginAccount(authForm)
      setUser(account); toast(mode === 'register' ? 'Tạo tài khoản thành công.' : 'Đăng nhập thành công.')
      setForm({ ...getCustomerProfile(), customer_name: account.name, phone: account.phone || '' })
      await loadAccount()
    } catch (err) { toast(getError(err), 'error') } finally { setBusy(false) }
  }
  const saveProfile = async (e) => {
    e.preventDefault()
    if (form.phone && !isValidPhone(form.phone)) return toast('Số điện thoại cần có 10 chữ số.', 'error')
    setBusy(true)
    try {
      const { data } = await api.patch('/auth/me', { name: form.customer_name, phone: form.phone || '', avatar: form.avatar || '' })
      setUser(data.user); setForm((v) => ({ ...v, customer_name: data.user.name })); saveCustomerProfile(form)
      localStorage.setItem('swiftshop-session', JSON.stringify(data.user)); toast('Đã lưu hồ sơ cá nhân.')
    } catch (err) { toast(getError(err), 'error') } finally { setBusy(false) }
  }
  const addAddress = async (e) => {
    e.preventDefault(); setBusy(true)
    try { await api.post('/auth/addresses', addressForm); setAddressForm({ recipient: '', phone: '', address: '', is_default: false }); await loadAccount(); toast('Đã thêm địa chỉ.') }
    catch (err) { toast(getError(err), 'error') } finally { setBusy(false) }
  }
  const changePassword = async (e) => {
    e.preventDefault(); setBusy(true)
    try { await api.patch('/auth/password', passwordForm); setPasswordForm({ currentPassword: '', newPassword: '' }); toast('Đã đổi mật khẩu.') }
    catch (err) { toast(getError(err), 'error') } finally { setBusy(false) }
  }

  return <main className="container page-shell">
    <div className="breadcrumbs"><Link to="/">Trang chủ</Link><span>/</span><b>Tài khoản của tôi</b></div>
    <div className="page-heading"><div><span className="eyebrow">THÔNG TIN TÀI KHOẢN</span><h1>Trang cá nhân</h1><p>Quản lý thông tin liên hệ và địa chỉ giao hàng.</p></div></div>
    {!user ? <section className="profile-card" style={{ maxWidth: 680, margin: '0 auto' }}>
      <div className="profile-card-heading"><div className="profile-avatar"><UserRound /></div><div><span className="eyebrow">TÀI KHOẢN SWIFTSHOP</span><h2>{mode === 'register' ? 'Tạo tài khoản' : 'Chào mừng trở lại'}</h2><p>Đăng nhập để đồng bộ đơn hàng và địa chỉ giữa các thiết bị.</p></div></div>
      <form className="profile-form" onSubmit={submitAuth}>
        {mode === 'register' && <label className="field full">Họ và tên *<input required minLength="2" value={authForm.name} onChange={(e) => setAuthForm({ ...authForm, name: e.target.value })} /></label>}
        <label className="field full">Email *<input type="email" required autoComplete="email" value={authForm.email} onChange={(e) => setAuthForm({ ...authForm, email: e.target.value })} /></label>
        {mode === 'register' && <label className="field full">Số điện thoại<input type="tel" value={authForm.phone} onChange={(e) => setAuthForm({ ...authForm, phone: e.target.value })} /></label>}
        <label className="field full">Mật khẩu *<input type="password" required minLength="8" autoComplete={mode === 'register' ? 'new-password' : 'current-password'} value={authForm.password} onChange={(e) => setAuthForm({ ...authForm, password: e.target.value })} /></label>
        <div className="field full"><button className="btn-primary" disabled={busy}>{busy ? 'Đang xử lý…' : mode === 'register' ? 'Đăng ký' : 'Đăng nhập'}</button> <button type="button" className="back-link" onClick={() => setMode(mode === 'login' ? 'register' : 'login')}>{mode === 'login' ? 'Tạo tài khoản mới' : 'Đã có tài khoản? Đăng nhập'}</button></div>
      </form>
    </section> : <div className="profile-layout">
      <section className="profile-card">
        <div className="profile-card-heading"><div className="profile-avatar">{form.avatar ? <img src={form.avatar} alt="Ảnh đại diện" style={{ width: '100%', height: '100%', objectFit: 'cover', borderRadius: '50%' }} /> : (user.name || 'U').charAt(0).toUpperCase()}</div><div><span className="eyebrow">HỒ SƠ NGƯỜI MUA · {user.role}</span><h2>{user.name}</h2><p>{user.email}</p></div><button className="back-link" onClick={async () => { await logoutAccount(); setUser(null); toast('Đã đăng xuất.') }}><LogOut size={16} /> Đăng xuất</button></div>
        <form className="profile-form" onSubmit={saveProfile}>
          <label className="field">Họ và tên *<input required name="customer_name" value={form.customer_name || ''} onChange={(e) => setForm({ ...form, customer_name: e.target.value })} /></label>
          <label className="field">Số điện thoại<input type="tel" value={form.phone || ''} onChange={(e) => setForm({ ...form, phone: e.target.value })} /></label>
          <label className="field full">Ảnh đại diện (URL)<input type="url" value={form.avatar || ''} onChange={(e) => setForm({ ...form, avatar: e.target.value })} placeholder="https://…" /></label>
          <div className="field full"><button className="btn-primary" disabled={busy}><Save size={17} /> Lưu hồ sơ</button></div>
        </form>
        <hr /><h2><MapPin size={18} /> Sổ địa chỉ</h2>
        {addresses.map((a) => <div key={a.id} className="summary-line"><span><b>{a.recipient}</b> · {a.phone}<br />{a.address} {a.is_default ? ' · Mặc định' : ''}</span><span>{!a.is_default && <button className="back-link" onClick={async () => { await api.patch(`/auth/addresses/${a.id}/default`); loadAccount() }}>Đặt mặc định</button>} <button className="back-link" onClick={async () => { await api.delete(`/auth/addresses/${a.id}`); loadAccount() }}>Xóa</button></span></div>)}
        <form className="profile-form" onSubmit={addAddress}>
          <label className="field">Người nhận<input required value={addressForm.recipient} onChange={(e) => setAddressForm({ ...addressForm, recipient: e.target.value })} /></label>
          <label className="field">Số điện thoại<input required value={addressForm.phone} onChange={(e) => setAddressForm({ ...addressForm, phone: e.target.value })} /></label>
          <label className="field full">Địa chỉ<input required minLength="8" value={addressForm.address} onChange={(e) => setAddressForm({ ...addressForm, address: e.target.value })} /></label>
          <label className="field full"><span><input type="checkbox" checked={addressForm.is_default} onChange={(e) => setAddressForm({ ...addressForm, is_default: e.target.checked })} /> Đặt làm địa chỉ mặc định</span></label>
          <div className="field full"><button className="btn-primary" disabled={busy}>Thêm địa chỉ</button></div>
        </form>
        <hr /><h2>Đổi mật khẩu</h2>
        <form className="profile-form" onSubmit={changePassword}><label className="field">Mật khẩu hiện tại<input type="password" required value={passwordForm.currentPassword} onChange={(e) => setPasswordForm({ ...passwordForm, currentPassword: e.target.value })} /></label><label className="field">Mật khẩu mới<input type="password" minLength="8" required value={passwordForm.newPassword} onChange={(e) => setPasswordForm({ ...passwordForm, newPassword: e.target.value })} /></label><div className="field full"><button className="btn-primary" disabled={busy}>Cập nhật mật khẩu</button></div></form>
      </section>
      <aside className="profile-shortcuts"><h2>Tài khoản mua sắm</h2><Link to="/orders"><PackageCheck size={19} /><span><b>Đơn hàng của tôi</b><small>Xem lịch sử và trạng thái đơn hàng</small></span><ArrowRight size={16} /></Link><Link to="/products?favorites=true"><Heart size={19} /><span><b>Sản phẩm yêu thích</b><small>Các sản phẩm bạn đã lưu</small></span><ArrowRight size={16} /></Link></aside>
    </div>}
  </main>
}
