import { useNavigate, useLocation } from '@tanstack/react-router'
import { useAuthStore } from '@/stores/auth-store'
import { authApi } from '@/lib/edgevault-api'
import { ConfirmDialog } from '@/components/confirm-dialog'
interface SignOutDialogProps { open: boolean; onOpenChange: (open: boolean) => void }
export function SignOutDialog({ open, onOpenChange }: SignOutDialogProps) {
  const navigate = useNavigate()
  const location = useLocation()
  const { auth } = useAuthStore()
  const handleSignOut = async () => {
    const token = auth.accessToken
    try { if (token) await authApi.logout(token) } catch { /* Local sign-out must still complete. */ }
    auth.reset()
    await navigate({ to: '/sign-in', search: { redirect: location.href }, replace: true })
  }
  return <ConfirmDialog open={open} onOpenChange={onOpenChange} title='Sign out' desc='Are you sure you want to sign out? You will need to sign in again to access your account.' confirmText='Sign out' destructive handleConfirm={handleSignOut} className='sm:max-w-sm' />
}
