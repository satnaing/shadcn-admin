import { useState } from 'react'
import { z } from 'zod'
import { Controller, useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { useNavigate } from '@tanstack/react-router'
import { ArrowRight, Loader2 } from 'lucide-react'
import { toast } from 'sonner'
import { sleep, cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { Field, FieldError, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'

const formSchema = z.object({
  email: z.email({
    error: (iss) => (iss.input === '' ? 'Please enter your email.' : undefined),
  }),
})

export function ForgotPasswordForm({
  className,
  ...props
}: React.HTMLAttributes<HTMLFormElement>) {
  const navigate = useNavigate()
  const [isLoading, setIsLoading] = useState(false)

  const form = useForm<z.infer<typeof formSchema>>({
    resolver: zodResolver(formSchema),
    defaultValues: { email: '' },
  })

  function onSubmit(data: z.infer<typeof formSchema>) {
    setIsLoading(true)

    toast.promise(sleep(2000), {
      loading: 'Sending email...',
      success: () => {
        setIsLoading(false)
        form.reset()
        navigate({ to: '/otp' })
        return `Email sent to ${data.email}`
      },
      error: 'Error',
    })
  }

  return (
    <form
      onSubmit={form.handleSubmit(onSubmit)}
      className={cn('grid gap-2', className)}
      {...props}
    >
      <Controller
        control={form.control}
        name='email'
        render={({ field, fieldState }) => (
          <Field data-invalid={fieldState.invalid}>
            <FieldLabel htmlFor='forgot-password-email'>Email</FieldLabel>
            <Input
              {...field}
              id='forgot-password-email'
              placeholder='name@example.com'
              aria-invalid={fieldState.invalid}
              aria-describedby={
                fieldState.invalid ? 'forgot-password-email-error' : undefined
              }
            />
            {fieldState.invalid && (
              <FieldError
                id='forgot-password-email-error'
                errors={[fieldState.error]}
              />
            )}
          </Field>
        )}
      />
      <Button className='mt-2' disabled={isLoading}>
        Continue
        {isLoading ? <Loader2 className='animate-spin' /> : <ArrowRight />}
      </Button>
    </form>
  )
}
