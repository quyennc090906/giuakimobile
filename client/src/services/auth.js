import { api } from './api'
import { useAuthStore } from '../stores/auth'

export const getSession = () => useAuthStore.getState().user

export async function registerAccount(form) {
  const { data } = await api.post('/auth/register', form)
  useAuthStore.getState().setSession(data)
  return data.user
}

export async function loginAccount(form) {
  const { data } = await api.post('/auth/login', form)
  useAuthStore.getState().setSession(data)
  return data.user
}

export async function logoutAccount() {
  try {
    if (useAuthStore.getState().token) {
      await api.post('/auth/logout')
    }
  } catch {
    /* ignore network/token errors during logout */
  } finally {
    useAuthStore.getState().clearSession()
  }
}
