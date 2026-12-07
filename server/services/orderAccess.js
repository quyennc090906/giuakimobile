import { db } from '../database/db.js'

/**
 * Check whether `user` may read an order (and its payment):
 * - Guest orders (user_id IS NULL) remain readable by guest flow.
 * - User orders are readable by the order owner, an admin, or a shop whose product is in the order.
 */
export function canAccessOrder(user, order) {
  if (!order) return { allowed: false, status: 404, error: 'Không tìm thấy đơn hàng.' }
  if (order.user_id == null) return { allowed: true }
  if (!user) return { allowed: false, status: 401, error: 'Vui lòng đăng nhập để xem đơn hàng này.' }
  if (user.role === 'admin' || user.id === order.user_id) return { allowed: true }
  const relatedShop = db
    .prepare(
      `SELECT 1 FROM OrderItems oi
       JOIN Products p ON p.id = oi.product_id
       JOIN Shops s ON s.id = p.shop_id
       WHERE oi.order_id = ? AND s.owner_id = ?
       LIMIT 1`
    )
    .get(order.id, user.id)
  if (relatedShop) return { allowed: true }
  return { allowed: false, status: 403, error: 'Bạn không có quyền truy cập đơn hàng này.' }
}
