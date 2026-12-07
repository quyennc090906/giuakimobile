import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, Heart, PackageCheck, Save, UserRound, LogOut, MapPin, Trash2 } from 'lucide-react'
import { api, getError, isValidPhone } from '../services/api'
import { getCustomerProfile, saveCustomerProfile } from '../services/profile'
import { logoutAccount } from '../services/auth'
import { useAuthStore } from '../stores/auth'
import { toast } from '../components/Toast'

export default function Profile() {
  const user = useAuthStore((s) => s.user)
  const updateUser = useAuthStore((s) => s.updateUser)
  const [form, setForm] = useState(() => getCustomerProfile())
  const [addresses, setAddresses] = useState([])
  const [addressForm, setAddressForm] = useState({ recipient: '', phone: '', address: '', is_default: true })
  const [passwordForm, setPasswordForm] = useState({ currentPassword: '', newPassword: '' })
  const [busy, setBusy] = useState(false)

  const loadAccount = async () => {
    try {
      const { data } = await api.get('/auth/me')
      updateUser(data.user)
      setAddresses(data.addresses)
      setForm((prev) => ({
        ...prev,
        customer_name: data.user.name,
        phone: data.user.phone || '',
        avatar: data.user.avatar || ''
      }))
    } catch {
      setAddresses([])
    }
  }

  useEffect(() => {
    if (user) loadAccount()
    else setAddresses([])
  }, [Boolean(user)])

  const saveProfile = async (e) => {
    e.preventDefault()
    if ((form.customer_name || '').trim().length < 2) {
      return toast('Họ tên cần tối thiểu 2 ký tự.', 'error')
    }
    if (form.phone && !isValidPhone(form.phone)) {
      return toast('Số điện thoại cần có đúng 10 chữ số.', 'error')
    }
    setBusy(true)
    try {
      const { data } = await api.patch('/auth/me', {
        name: form.customer_name.trim(),
        phone: (form.phone || '').trim(),
        avatar: (form.avatar || '').trim()
      })
      updateUser(data.user)
      setForm((v) => ({ ...v, customer_name: data.user.name, phone: data.user.phone || '', avatar: data.user.avatar || '' }))
      saveCustomerProfile({ ...form, customer_name: data.user.name, phone: data.user.phone || '' })
      toast('Đã lưu hồ sơ cá nhân.')
    } catch (err) {
      toast(getError(err), 'error')
    } finally {
      setBusy(false)
    }
  }

  const addAddress = async (e) => {
    e.preventDefault()
    if (addressForm.recipient.trim().length < 2) return toast('Tên người nhận tối thiểu 2 ký tự.', 'error')
    if (!isValidPhone(addressForm.phone)) return toast('Số điện thoại địa chỉ cần đúng 10 chữ số.', 'error')
    if (addressForm.address.trim().length < 8) return toast('Vui lòng nhập địa chỉ đầy đủ.', 'error')
    setBusy(true)
    try {
      await api.post('/auth/addresses', {
        ...addressForm,
        recipient: addressForm.recipient.trim(),
        phone: addressForm.phone.trim(),
        address: addressForm.address.trim()
      })
      setAddressForm({ recipient: '', phone: '', address: '', is_default: false })
      await loadAccount()
      toast('Đã thêm địa chỉ.')
    } catch (err) {
      toast(getError(err), 'error')
    } finally {
      setBusy(false)
    }
  }

  const changePassword = async (e) => {
    e.preventDefault()
    if (passwordForm.newPassword.length < 8) {
      return toast('Mật khẩu mới cần tối thiểu 8 ký tự.', 'error')
    }
    setBusy(true)
    try {
      await api.patch('/auth/password', passwordForm)
      setPasswordForm({ currentPassword: '', newPassword: '' })
      toast('Đã đổi mật khẩu.')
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
        <b>Tài khoản của tôi</b>
      </div>
      <div className="page-heading">
        <div>
          <span className="eyebrow">THÔNG TIN TÀI KHOẢN</span>
          <h1>Trang cá nhân</h1>
          <p>Quản lý thông tin liên hệ và địa chỉ giao hàng.</p>
        </div>
      </div>

      {!user ? (
        <section className="profile-card auth-card">
          <div className="profile-card-heading">
            <div className="profile-avatar">
              <UserRound />
            </div>
            <div>
              <span className="eyebrow">TÀI KHOẢN SWIFTSHOP</span>
              <h2>Bạn chưa đăng nhập</h2>
              <p>Đăng nhập hoặc tạo tài khoản để đồng bộ đơn hàng và sổ địa chỉ.</p>
            </div>
          </div>
          <div className="auth-actions">
            <Link className="btn-primary" to="/login">
              Đăng nhập
            </Link>
            <Link className="btn-outline" to="/register">
              Đăng ký tài khoản
            </Link>
          </div>
        </section>
      ) : (
        <div className="profile-layout">
          <section className="profile-card">
            <div className="profile-card-heading">
              <div className="profile-avatar">
                {form.avatar ? (
                  <img
                    src={form.avatar}
                    alt="Ảnh đại diện"
                    style={{ width: '100%', height: '100%', objectFit: 'cover', borderRadius: '50%' }}
                  />
                ) : (
                  (user.name || 'U').charAt(0).toUpperCase()
                )}
              </div>
              <div>
                <span className="eyebrow">HỒ SƠ · {user.role}</span>
                <h2>{user.name}</h2>
                <p>{user.email}</p>
              </div>
              <button
                type="button"
                className="back-link"
                onClick={async () => {
                  await logoutAccount()
                  toast('Đã đăng xuất.')
                }}
              >
                <LogOut size={16} /> Đăng xuất
              </button>
            </div>

            <form className="profile-form" onSubmit={saveProfile}>
              <label className="field">
                Họ và tên <b>*</b>
                <input
                  required
                  minLength={2}
                  name="customer_name"
                  value={form.customer_name || ''}
                  onChange={(e) => setForm({ ...form, customer_name: e.target.value })}
                />
              </label>
              <label className="field">
                Số điện thoại
                <input
                  type="tel"
                  value={form.phone || ''}
                  onChange={(e) => setForm({ ...form, phone: e.target.value })}
                />
              </label>
              <label className="field full">
                Ảnh đại diện (URL)
                <input
                  type="url"
                  value={form.avatar || ''}
                  onChange={(e) => setForm({ ...form, avatar: e.target.value })}
                  placeholder="https://..."
                />
              </label>
              <div className="field full">
                <button className="btn-primary" disabled={busy}>
                  <Save size={17} /> Lưu hồ sơ
                </button>
              </div>
            </form>

            <hr />
            <h2>
              <MapPin size={18} /> Sổ địa chỉ
            </h2>
            {addresses.length === 0 ? (
              <p className="address-empty">Chưa có địa chỉ nào được lưu.</p>
            ) : (
              addresses.map((a) => (
                <div key={a.id} className="summary-line address-item-row">
                  <span>
                    <b>{a.recipient}</b> · {a.phone}
                    {a.is_default ? <span className="address-default-tag">Mặc định</span> : null}
                    <br />
                    <small>{a.address}</small>
                  </span>
                  <span className="address-item-actions">
                    {!a.is_default && (
                      <button
                        type="button"
                        className="back-link"
                        onClick={async () => {
                          await api.patch(`/auth/addresses/${a.id}/default`)
                          loadAccount()
                          toast('Đã đặt địa chỉ mặc định.')
                        }}
                      >
                        Đặt mặc định
                      </button>
                    )}
                    <button
                      type="button"
                      className="back-link"
                      aria-label="Xóa địa chỉ"
                      onClick={async () => {
                        await api.delete(`/auth/addresses/${a.id}`)
                        loadAccount()
                        toast('Đã xóa địa chỉ.')
                      }}
                    >
                      <Trash2 size={14} /> Xóa
                    </button>
                  </span>
                </div>
              ))
            )}
            <form className="profile-form" onSubmit={addAddress}>
              <label className="field">
                Người nhận <b>*</b>
                <input
                  required
                  minLength={2}
                  value={addressForm.recipient}
                  onChange={(e) => setAddressForm({ ...addressForm, recipient: e.target.value })}
                />
              </label>
              <label className="field">
                Số điện thoại <b>*</b>
                <input
                  required
                  type="tel"
                  value={addressForm.phone}
                  onChange={(e) => setAddressForm({ ...addressForm, phone: e.target.value })}
                />
              </label>
              <label className="field full">
                Địa chỉ <b>*</b>
                <input
                  required
                  minLength={8}
                  value={addressForm.address}
                  onChange={(e) => setAddressForm({ ...addressForm, address: e.target.value })}
                />
              </label>
              <label className="field full">
                <span className="checkbox-inline">
                  <input
                    type="checkbox"
                    checked={addressForm.is_default}
                    onChange={(e) => setAddressForm({ ...addressForm, is_default: e.target.checked })}
                  />{' '}
                  Đặt làm địa chỉ mặc định
                </span>
              </label>
              <div className="field full">
                <button className="btn-primary" disabled={busy}>
                  Thêm địa chỉ
                </button>
              </div>
            </form>

            <hr />
            <h2>Đổi mật khẩu</h2>
            <form className="profile-form" onSubmit={changePassword}>
              <label className="field">
                Mật khẩu hiện tại <b>*</b>
                <input
                  type="password"
                  required
                  value={passwordForm.currentPassword}
                  onChange={(e) => setPasswordForm({ ...passwordForm, currentPassword: e.target.value })}
                />
              </label>
              <label className="field">
                Mật khẩu mới <b>*</b>
                <input
                  type="password"
                  minLength={8}
                  required
                  value={passwordForm.newPassword}
                  onChange={(e) => setPasswordForm({ ...passwordForm, newPassword: e.target.value })}
                />
              </label>
              <div className="field full">
                <button className="btn-primary" disabled={busy}>
                  Cập nhật mật khẩu
                </button>
              </div>
            </form>
          </section>

          <aside className="profile-shortcuts">
            <h2>Tài khoản mua sắm</h2>
            <Link to="/orders">
              <PackageCheck size={19} />
              <span>
                <b>Đơn hàng của tôi</b>
                <small>Xem lịch sử và trạng thái đơn hàng</small>
              </span>
              <ArrowRight size={16} />
            </Link>
            <Link to="/products?favorites=true">
              <Heart size={19} />
              <span>
                <b>Sản phẩm yêu thích</b>
                <small>Các sản phẩm bạn đã lưu</small>
              </span>
              <ArrowRight size={16} />
            </Link>
          </aside>
        </div>
      )}
    </main>
  )
}
