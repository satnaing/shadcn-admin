import { Link } from '@tanstack/react-router'
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card'
import { AuthLayout } from '../auth-layout'
import { SignUpForm } from './components/sign-up-form'
export function SignUp() {
  return (
    <AuthLayout>
      <Card className='max-w-sm gap-4'>
        <CardHeader>
          <CardTitle className='text-lg tracking-tight'>Create owner account</CardTitle>
          <CardDescription>
            Complete the one-time initial setup for this EdgeVault instance. Already have an account?{' '}
            <Link to='/sign-in' className='underline underline-offset-4 hover:text-primary'>Sign In</Link>
          </CardDescription>
        </CardHeader>
        <CardContent><SignUpForm /></CardContent>
        <CardFooter>
          <p className='px-8 text-center text-sm text-muted-foreground'>
            Initial setup can only create the first owner account. Additional user registration is not enabled.
          </p>
        </CardFooter>
      </Card>
    </AuthLayout>
  )
}
