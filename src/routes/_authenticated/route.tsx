import { createFileRoute, redirect } from '@tanstack/react-router'
import { getCookie } from '@/lib/cookies'
import { authApi } from '@/lib/edgevault-api'
import { useAuthStore } from '@/stores/auth-store'
import { AuthenticatedLayout } from '@/components/layout/authenticated-layout'
const ACCESS_TOKEN = 'thisisjustarandomstring'
export const Route = createFileRoute('/_authenticated')({
  beforeLoad: async ({ location }) => {
    let token = ''
    try { token = JSON.parse(getCookie(ACCESS_TOKEN) || '""') as string } catch { token = '' }
    if (!token) throw redirect({ to: '/sign-in', search: { redirect: location.href } })
    try {
      const { user } = await authApi.me(token)
      useAuthStore.getState().auth.setUser(user)
    } catch {
      useAuthStore.getState().auth.reset()
      throw redirect({ to: '/sign-in', search: { redirect: location.href } })
    }
  },
  component: AuthenticatedLayout,
})
