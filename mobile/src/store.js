import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

export const useCart = create(persist((set, get) => ({
  items: [],
  add: (product, color, size, quantity = 1) => set((state) => {
    const key = `${product.id}:${color || ''}:${size || ''}`;
    const found = state.items.find((item) => item.key === key);
    if (found) return { items: state.items.map((item) => item.key === key ? { ...item, quantity: item.quantity + quantity } : item) };
    return { items: [...state.items, { key, product_id: product.id, name: product.name, price: Number(product.price), image: product.image, color: color || '', size: size || '', color_options: product.colors || [], size_options: product.sizes || [], quantity }] };
  }),
  remove: (key) => set((state) => ({ items: state.items.filter((item) => item.key !== key) })),
  quantity: (key, amount) => set((state) => ({ items: amount < 1 ? state.items.filter((i) => i.key !== key) : state.items.map((i) => i.key === key ? { ...i, quantity: amount } : i) })),
  updateVariant: (key, variant) => set((state) => {
    const item = state.items.find((entry) => entry.key === key);
    if (!item) return state;
    const color = variant.color ?? item.color; const size = variant.size ?? item.size;
    const nextKey = `${item.product_id}:${color || ''}:${size || ''}`;
    const duplicate = state.items.find((entry) => entry.key === nextKey);
    if (duplicate && duplicate.key !== key) return { items: state.items.filter((entry) => entry.key !== key).map((entry) => entry.key === nextKey ? { ...entry, quantity: entry.quantity + item.quantity } : entry) };
    return { items: state.items.map((entry) => entry.key === key ? { ...entry, key: nextKey, color, size } : entry) };
  }),
  clear: () => set({ items: [] }),
  count: () => get().items.reduce((sum, item) => sum + item.quantity, 0),
  total: () => get().items.reduce((sum, item) => sum + item.price * item.quantity, 0)
}), { name: 'swiftshop-mobile-cart', storage: createJSONStorage(() => AsyncStorage) }));
