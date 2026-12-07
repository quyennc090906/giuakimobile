const PROFILE_KEY = 'swiftshop-customer-profile'

export function getCustomerProfile() {
  try {
    return JSON.parse(localStorage.getItem(PROFILE_KEY) || '{}')
  } catch {
    return {}
  }
}

export function saveCustomerProfile(profile) {
  const cleaned = {
    customer_name: String(profile.customer_name || '').trim(),
    phone: String(profile.phone || '').trim(),
    address: String(profile.address || '').trim()
  }
  localStorage.setItem(PROFILE_KEY, JSON.stringify(cleaned))
  return cleaned
}
