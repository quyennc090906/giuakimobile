import { api } from './api'

export const getSession = () => {
  try { return JSON.parse(localStorage.getItem('swiftshop-session') || 'null') } catch { return null }
}

const saveSession = (data) => {
  localStorage.setItem('swiftshop-token', data.token)
  localStorage.setItem('swiftshop-session', JSON.stringify(data.user))
  window.dispatchEvent(new Event('swiftshop:session'))
  return data.user
}

export async function registerAccount(form) {
  const { data } = await api.post('/auth/register', form)
  return saveSession(data)
}
export async function loginAccount(form) {
  const { data } = await api.post('/auth/login', form)
  return saveSession(data)
}
export async function logoutAccount() {
  localStorage.removeItem('swiftshop-token')
  localStorage.removeItem('swiftshop-session')
  window.dispatchEvent(new Event('swiftshop:session'))
}
