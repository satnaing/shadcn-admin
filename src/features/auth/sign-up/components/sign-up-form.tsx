import { useState } from 'react'
import { z } from 'zod'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { useNavigate } from '@tanstack/react-router'
import { Loader2, UserPlus } from 'lucide-react'
import { toast } from 'sonner'
import { authApi } from '@/lib/edgevault-api'
import { useAuthStore } from '@/stores/auth-store'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form'
import { Input } from '@/components/ui/input'
import { PasswordInput } from '@/components/password-input'
const formSchema = z.object({
  email: z.email({ error: (iss) => iss.input === '' ? 'Please enter your email.' : undefined }),
  setupToken: z.string().min(1, 'Enter the one-time setup token.'),
  password: z.string().min(12, 'Password must be at least 12 characters long.'),
  confirmPassword: z.string().min(1, 'Please confirm your password.'),
}).refine((data) => data.password === data.confirmPassword, { message: "Passwords don't match.", path: ['confirmPassword'] })
export function SignUpForm({ className, ...props }: React.HTMLAttributes<HTMLFormElement>) {
  const [isLoading, setIsLoading] = useState(false)
  const navigate = useNavigate()
  const { auth } = useAuthStore()
  const form = useForm<z.infer<typeof formSchema>>({ resolver: zodResolver(formSchema), defaultValues: { email: '', setupToken: '', password: '', confirmPassword: '' } })
  async function onSubmit(data: z.infer<typeof formSchema>) {
    setIsLoading(true)
    try {
      const result = await authApi.setup(data.email, data.password, data.setupToken)
      auth.setUser(result.user)
      auth.setAccessToken(result.token, result.expiresIn)
      toast.success('Your EdgeVault owner account is ready.')
      await navigate({ to: '/', replace: true })
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Unable to complete initial setup.')
    } finally { setIsLoading(false) }
  }
  return <Form {...form}><form onSubmit={form.handleSubmit(onSubmit)} className={cn('grid gap-3', className)} {...props}>
    <FormField control={form.control} name='email' render={({ field }) => <FormItem><FormLabel>Owner email</FormLabel><FormControl><Input type='email' autoComplete='email' placeholder='name@example.com' {...field} /></FormControl><FormMessage /></FormItem>} />
    <FormField control={form.control} name='setupToken' render={({ field }) => <FormItem><FormLabel>One-time setup token</FormLabel><FormControl><PasswordInput autoComplete='off' placeholder='Enter your Worker setup token' {...field} /></FormControl><FormMessage /></FormItem>} />
    <FormField control={form.control} name='password' render={({ field }) => <FormItem><FormLabel>Password</FormLabel><FormControl><PasswordInput autoComplete='new-password' placeholder='At least 12 characters' {...field} /></FormControl><FormMessage /></FormItem>} />
    <FormField control={form.control} name='confirmPassword' render={({ field }) => <FormItem><FormLabel>Confirm password</FormLabel><FormControl><PasswordInput autoComplete='new-password' placeholder='Repeat your password' {...field} /></FormControl><FormMessage /></FormItem>} />
    <p className='text-xs text-muted-foreground'>This creates the first owner account only. The setup token must already be configured as a secret on the EdgeVault Worker.</p>
    <Button className='mt-2' disabled={isLoading}>{isLoading ? <Loader2 className='animate-spin' /> : <UserPlus />}Create owner account</Button>
  </form></Form>
}
