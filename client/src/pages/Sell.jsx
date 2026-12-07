import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Store } from 'lucide-react'
import { api, getError } from '../services/api'
import { useAuthStore } from '../stores/auth'
import { toast } from '../components/Toast'

export default function Sell() {
  const user = useAuthStore((s) => s.user)
  const updateUser = useAuthStore((s) => s.updateUser)
  const navigate = useNavigate(); const [saving,setSaving]=useState(false)
  const [form,setForm]=useState({name:'',description:'',address:'',phone:user?.phone||'',cover_image:'',logo:'',bank_info:''})
  const submit=async(e)=>{e.preventDefault();if(!user)return;setSaving(true);try{const {data}=await api.post('/shops',form);updateUser({...user,role:'seller'});toast(`Đã tạo hồ sơ shop ${data.name}.`);navigate('/seller')}catch(e){toast(getError(e),'error')}finally{setSaving(false)}}
  return <main className="container page-shell"><div className="breadcrumbs"><Link to="/">Trang chủ</Link><span>/</span><b>Đăng ký bán hàng</b></div><div className="page-heading"><div><span className="eyebrow">TRỞ THÀNH ĐỐI TÁC</span><h1>Mở gian hàng SwiftShop</h1><p>Hoàn thiện thông tin shop, sau đó quản lý sản phẩm và đơn hàng trong kênh người bán.</p></div></div>
    {!user?<section className="profile-card" style={{maxWidth:680,margin:'0 auto'}}><div className="profile-card-heading"><div className="profile-avatar"><Store/></div><div><h2>Cần đăng nhập trước</h2><p>Hồ sơ shop sẽ được gắn với tài khoản của bạn.</p></div></div><Link to="/login" state={{from:'/sell'}} className="btn-primary">Đăng nhập hoặc tạo tài khoản</Link></section>:<section className="profile-card" style={{maxWidth:820,margin:'0 auto'}}><form className="profile-form" onSubmit={submit}><label className="field full">Tên shop *<input required minLength="2" maxLength="100" value={form.name} onChange={e=>setForm({...form,name:e.target.value})}/></label><label className="field">Số điện thoại *<input required value={form.phone} onChange={e=>setForm({...form,phone:e.target.value})}/></label><label className="field">Địa chỉ lấy hàng *<input required minLength="5" value={form.address} onChange={e=>setForm({...form,address:e.target.value})}/></label><label className="field full">Mô tả shop<textarea maxLength="2000" value={form.description} onChange={e=>setForm({...form,description:e.target.value})}/></label><label className="field">Ảnh bìa URL<input type="url" value={form.cover_image} onChange={e=>setForm({...form,cover_image:e.target.value})}/></label><label className="field">Logo URL<input type="url" value={form.logo} onChange={e=>setForm({...form,logo:e.target.value})}/></label><label className="field full">Thông tin ngân hàng nhận tiền<input value={form.bank_info} onChange={e=>setForm({...form,bank_info:e.target.value})} placeholder="Tên ngân hàng · Số tài khoản · Chủ tài khoản"/></label><div className="field full"><small>Hồ sơ được tạo với trạng thái chờ duyệt. Bạn có thể đăng sản phẩm và chuẩn bị gian hàng trong lúc chờ.</small></div><div className="field full"><button className="btn-primary" disabled={saving}>{saving?'Đang tạo shop…':'Tạo gian hàng'}</button></div></form></section>}
  </main>
}
