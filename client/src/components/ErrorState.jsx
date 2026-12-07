import { Link } from 'react-router-dom'
import { AlertTriangle,RefreshCw } from 'lucide-react'
export default function ErrorState({message='Có lỗi xảy ra.',onRetry}){return <div className="error-state"><AlertTriangle size={28}/><b>{message}</b><p>Vui lòng kiểm tra kết nối và thử lại.</p>{onRetry?<button className="btn-primary" onClick={onRetry}><RefreshCw size={16}/> Thử lại</button>:<Link className="btn-primary" to="/">Về trang chủ</Link>}</div>}
