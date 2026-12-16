import { createFileRoute, redirect } from '@tanstack/react-router'
import { getCookie } from '@/lib/cookies'
import { authApi } from '@/lib/edgevault-api'
import { useAuthStore } from '@/stores/auth-store'
import { AuthenticatedLayout } from '@/components/layout/authenticated-layout'
const ACCESS_TOKEN = 'thisisjustarandomstring'
export const Route = createFileRoute('/_authenticated')({
  beforeLoad: async ({ location }) => {
    const token = getCookie(ACCESS_TOKEN) || ''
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
