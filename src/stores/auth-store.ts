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
export const useAuthStore = create<AuthState>()((set) => ({
  auth: {
    user: null,
    setUser: (user) => set((state) => ({ ...state, auth: { ...state.auth, user } })),
    accessToken: getCookie(ACCESS_TOKEN) || '',
    setAccessToken: (accessToken, maxAge) => set((state) => {
      setCookie(ACCESS_TOKEN, accessToken, maxAge)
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
  },
}))
