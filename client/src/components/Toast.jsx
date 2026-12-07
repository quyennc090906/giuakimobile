import { useEffect,useState } from 'react'
import { CheckCircle2,AlertCircle,X } from 'lucide-react'
let sendToast=()=>{}
export const toast=(message,type='success')=>sendToast({id:Date.now()+Math.random(),message,type})
export default function ToastHost(){const [items,setItems]=useState([]);useEffect(()=>{sendToast=item=>{setItems(s=>[...s,item]);setTimeout(()=>setItems(s=>s.filter(t=>t.id!==item.id)),3400)};return()=>{sendToast=()=>{}}},[]);return <div className="toast-host" aria-live="polite">{items.map(t=><div className={`toast ${t.type}`} key={t.id}>{t.type==='error'?<AlertCircle size={19}/>:<CheckCircle2 size={19}/>}<span>{t.message}</span><button aria-label="Đóng" onClick={()=>setItems(s=>s.filter(x=>x.id!==t.id))}><X size={16}/></button></div>)}</div>}
