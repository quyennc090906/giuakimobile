import { create } from 'zustand'

const TOKEN_KEY = 'swiftshop-token'
const SESSION_KEY = 'swiftshop-session'
const ORDERS_KEY = 'swiftshop-order-history'

function readStoredUser() {
  try {
    return JSON.parse(localStorage.getItem(SESSION_KEY) || 'null')
  } catch {
    return null
  }
}

function readStoredToken() {
  try {
    return localStorage.getItem(TOKEN_KEY) || null
  } catch {
    return null
  }
}

export const useAuthStore = create((set) => ({
  user: readStoredUser(),
  token: readStoredToken(),

  setSession: ({ token, user }) => {
    if (token) localStorage.setItem(TOKEN_KEY, token)
    if (user) localStorage.setItem(SESSION_KEY, JSON.stringify(user))
    window.dispatchEvent(new Event('swiftshop:session'))
    set({ token: token || null, user: user || null })
  },

  updateUser: (user) => {
    if (user) localStorage.setItem(SESSION_KEY, JSON.stringify(user))
    window.dispatchEvent(new Event('swiftshop:session'))
    set({ user: user || null })
  },

  clearSession: () => {
    localStorage.removeItem(TOKEN_KEY)
    localStorage.removeItem(SESSION_KEY)
    try {
      const cached = JSON.parse(localStorage.getItem(ORDERS_KEY) || '[]')
      const kept = cached.filter((o) => o.sync_pending || !o.user_id)
      localStorage.setItem(ORDERS_KEY, JSON.stringify(kept))
    } catch {
      /* ignore cache parse error */
    }
    window.dispatchEvent(new Event('swiftshop:session'))
    set({ token: null, user: null })
  }
}))
