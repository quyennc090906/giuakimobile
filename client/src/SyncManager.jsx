import { useEffect } from 'react'
import { syncPendingOrders } from './services/orders'
import { toast } from './components/Toast'

export default function SyncManager() {
  useEffect(() => {
    const sync = async () => {
      if (!navigator.onLine) return
      const result = await syncPendingOrders()
      if (result?.syncedCount > 0) {
        toast(`Đã đồng bộ ${result.syncedCount} đơn hàng lên hệ thống.`)
      }
    }
    window.addEventListener('online', sync)
    sync()
    return () => window.removeEventListener('online', sync)
  }, [])
  return null
}
