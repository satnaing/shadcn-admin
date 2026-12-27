import { useState } from 'react'
import { z } from 'zod'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { Link, useNavigate } from '@tanstack/react-router'
import { Loader2, LogIn } from 'lucide-react'
import { toast } from 'sonner'
import { useAuthStore } from '@/stores/auth-store'
import { authApi } from '@/lib/edgevault-api'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form'
import { Input } from '@/components/ui/input'
import { PasswordInput } from '@/components/password-input'
const formSchema = z.object({
  email: z.email({ error: (iss) => (iss.input === '' ? 'Please enter your email.' : undefined) }),
  password: z.string().min(1, 'Please enter your password.'),
})
interface UserAuthFormProps extends React.HTMLAttributes<HTMLFormElement> { redirectTo?: string }
export function UserAuthForm({ className, redirectTo, ...props }: UserAuthFormProps) {
  const [isLoading, setIsLoading] = useState(false)
  const navigate = useNavigate()
  const { auth } = useAuthStore()
  const form = useForm<z.infer<typeof formSchema>>({ resolver: zodResolver(formSchema), defaultValues: { email: '', password: '' } })
  async function onSubmit(data: z.infer<typeof formSchema>) {
    setIsLoading(true)
    try {
      const result = await authApi.login(data.email, data.password)
      auth.setUser(result.user)
      auth.setAccessToken(result.token, result.expiresIn)
      toast.success(`Welcome back, ${result.user.email}!`)
      await navigate({ to: redirectTo || '/', replace: true })
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Unable to sign in.')
    } finally { setIsLoading(false) }
  }
  return <Form {...form}><form onSubmit={form.handleSubmit(onSubmit)} className={cn('grid gap-3', className)} {...props}>
    <FormField control={form.control} name='email' render={({ field }) => <FormItem><FormLabel>Email</FormLabel><FormControl><Input type='email' autoComplete='email' placeholder='name@example.com' {...field} /></FormControl><FormMessage /></FormItem>} />
    <FormField control={form.control} name='password' render={({ field }) => <FormItem className='relative'><FormLabel>Password</FormLabel><FormControl><PasswordInput autoComplete='current-password' placeholder='********' {...field} /></FormControl><FormMessage /><Link to='/forgot-password' className='absolute inset-e-0 -top-0.5 text-sm font-medium text-muted-foreground hover:opacity-75'>Forgot password?</Link></FormItem>} />
    <Button className='mt-2' disabled={isLoading}>{isLoading ? <Loader2 className='animate-spin' /> : <LogIn />}Sign in</Button>
  </form></Form>
}
