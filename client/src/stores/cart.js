import { create } from 'zustand'
import { persist, createJSONStorage } from 'zustand/middleware'

const clampQty = (n) => Math.min(99, Math.max(1, Number(n) || 1))

export const useCartStore = create(
  persist(
    (set, get) => ({
      items: [],
      addItem: (product, variant = {}, quantity = 1) =>
        set((state) => {
          const color = variant.color || ''
          const size = variant.size || ''
          const key = `${product.id}:${color}:${size}`
          const found = state.items.find((i) => i.key === key)
          const item = {
            key,
            product_id: product.id,
            name: product.name,
            price: Number(product.price),
            image: product.image,
            barcode: product.barcode,
            color,
            size,
            color_options: product.colors || [],
            size_options: product.sizes || [],
            quantity: clampQty(quantity)
          }
          return {
            items: found
              ? state.items.map((i) =>
                  i.key === key ? { ...i, quantity: clampQty(i.quantity + quantity) } : i
                )
              : [...state.items, item]
          }
        }),
      removeItem: (key) => set((s) => ({ items: s.items.filter((i) => i.key !== key) })),
      setQuantity: (key, quantity) =>
        set((s) => ({
          items:
            quantity < 1
              ? s.items.filter((i) => i.key !== key)
              : s.items.map((i) => (i.key === key ? { ...i, quantity: clampQty(quantity) } : i))
        })),
      updateVariant: (key, variant) =>
        set((state) => {
          const item = state.items.find((i) => i.key === key)
          if (!item) return state
          const nextColor = variant.color ?? item.color
          const nextSize = variant.size ?? item.size
          const nextKey = `${item.product_id}:${nextColor}:${nextSize}`
          const duplicate = state.items.find((i) => i.key === nextKey)
          if (duplicate && duplicate.key !== key) {
            return {
              items: state.items
                .filter((i) => i.key !== key)
                .map((i) =>
                  i.key === nextKey
                    ? { ...i, quantity: clampQty(i.quantity + item.quantity) }
                    : i
                )
            }
          }
          return {
            items: state.items.map((i) =>
              i.key === key ? { ...i, key: nextKey, color: nextColor, size: nextSize } : i
            )
          }
        }),
      clear: () => set({ items: [] }),
      count: () => get().items.reduce((n, i) => n + i.quantity, 0),
      total: () => get().items.reduce((n, i) => n + i.price * i.quantity, 0)
    }),
    { name: 'swiftshop-cart', storage: createJSONStorage(() => localStorage) }
  )
)
