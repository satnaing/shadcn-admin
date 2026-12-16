import { create } from 'zustand'
import { getCookie, setCookie, removeCookie } from '@/lib/cookies'
import type { EdgeVaultUser } from '@/lib/edgevault-api'
const ACCESS_TOKEN = 'thisisjustarandomstring'
interface AuthState {
  auth: {
    user: EdgeVaultUser | null
    setUser: (user: EdgeVaultUser | null) => void
    accessToken: string
    setAccessToken: (accessToken: string, maxAge?: number) => void
    resetAccessToken: () => void
    reset: () => void
  }
}
export const useAuthStore = create<AuthState>()((set) => {
  const cookieState = getCookie(ACCESS_TOKEN)
  let initToken = ''
  try { initToken = cookieState ? (JSON.parse(cookieState) as string) : '' } catch { initToken = '' }
  return { auth: {
    user: null,
    setUser: (user) => set((state) => ({ ...state, auth: { ...state.auth, user } })),
    accessToken: initToken,
    setAccessToken: (accessToken, maxAge) => set((state) => {
      setCookie(ACCESS_TOKEN, JSON.stringify(accessToken), maxAge)
      return { ...state, auth: { ...state.auth, accessToken } }
    }),
    resetAccessToken: () => set((state) => {
      removeCookie(ACCESS_TOKEN)
      return { ...state, auth: { ...state.auth, accessToken: '' } }
    }),
    reset: () => set((state) => {
      removeCookie(ACCESS_TOKEN)
      return { ...state, auth: { ...state.auth, user: null, accessToken: '' } }
    }),
  } }
})
