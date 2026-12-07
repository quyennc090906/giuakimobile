import { Link } from 'react-router-dom'
import { SearchX } from 'lucide-react'
export default function NotFound(){return <main className="not-found"><div>404</div><h1>Trang bạn tìm chưa có ở đây.</h1><p>Liên kết có thể đã thay đổi hoặc địa chỉ chưa chính xác.</p><Link className="btn-primary" to="/">Về trang chủ</Link><SearchX size={22}/></main>}
