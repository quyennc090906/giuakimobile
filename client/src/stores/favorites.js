import { create } from 'zustand'
import { persist, createJSONStorage } from 'zustand/middleware'

export const useFavoritesStore = create(
  persist(
    (set, get) => ({
      ids: [],
      toggle: (id) =>
        set((state) => {
          const numId = Number(id)
          const exists = state.ids.includes(numId)
          return {
            ids: exists ? state.ids.filter((x) => x !== numId) : [...state.ids, numId]
          }
        }),
      has: (id) => get().ids.includes(Number(id)),
      clear: () => set({ ids: [] })
    }),
    { name: 'swiftshop-favorites', storage: createJSONStorage(() => localStorage) }
  )
)
