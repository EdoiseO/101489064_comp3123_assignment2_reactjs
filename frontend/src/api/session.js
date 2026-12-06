import { useSyncExternalStore } from 'react'

const key = 'roster.session'
const changed = 'roster-session-changed'
function subscribe(notify) {
  window.addEventListener(changed, notify)
  window.addEventListener('storage', notify)
  return () => {
    window.removeEventListener(changed, notify)
    window.removeEventListener('storage', notify)
  }
}
function decode(raw) {
  try {
    const session = JSON.parse(raw)
    return typeof session?.token === 'string' &&
      session.token &&
      session.user?.username
      ? session
      : null
  } catch {
    return null
  }
}
export const currentSession = () => decode(localStorage.getItem(key))
export function useSession() {
  const raw = useSyncExternalStore(subscribe, () => localStorage.getItem(key))
  return decode(raw)
}
export function saveSession(session) {
  localStorage.setItem(
    key,
    JSON.stringify({
      token: session.token,
      user: { username: session.user.username },
    })
  )
  sessionStorage.removeItem('roster.expired')
  window.dispatchEvent(new Event(changed))
}
export function clearSession(expired = false) {
  if (expired) sessionStorage.setItem('roster.expired', 'yes')
  else sessionStorage.removeItem('roster.expired')
  localStorage.removeItem(key)
  window.dispatchEvent(new Event(changed))
}
