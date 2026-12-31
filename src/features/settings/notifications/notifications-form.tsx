import { z } from 'zod'
import { Controller, useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { Link } from '@tanstack/react-router'
import { showSubmittedData } from '@/lib/show-submitted-data'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import {
  Field,
  FieldContent,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
  FieldLegend,
  FieldSet,
} from '@/components/ui/field'
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group'
import { Switch } from '@/components/ui/switch'

const notificationsFormSchema = z.object({
  type: z.enum(['all', 'mentions', 'none'], {
    error: (iss) =>
      iss.input === undefined
        ? 'Please select a notification type.'
        : undefined,
  }),
  mobile: z.boolean().default(false).optional(),
  communication_emails: z.boolean().default(false).optional(),
  social_emails: z.boolean().default(false).optional(),
  marketing_emails: z.boolean().default(false).optional(),
  security_emails: z.boolean(),
})

type NotificationsFormValues = z.infer<typeof notificationsFormSchema>

// This can come from your database or API.
const defaultValues: Partial<NotificationsFormValues> = {
  communication_emails: false,
  marketing_emails: false,
  social_emails: true,
  security_emails: true,
}

export function NotificationsForm() {
  const form = useForm<NotificationsFormValues>({
    resolver: zodResolver(notificationsFormSchema),
    defaultValues,
  })

  return (
    <form onSubmit={form.handleSubmit((data) => showSubmittedData(data))}>
      <FieldGroup className='gap-8'>
        <Controller
          control={form.control}
          name='type'
          render={({ field, fieldState }) => (
            <FieldSet
              data-invalid={fieldState.invalid}
              className='has-[>[data-slot=radio-group]]:gap-5'
              aria-describedby={
                fieldState.invalid ? 'notifications-type-error' : undefined
              }
            >
              <FieldLegend
                variant='label'
                className='data-[variant=label]:mb-5'
              >
                Notify me about...
              </FieldLegend>
              <RadioGroup
                onValueChange={field.onChange}
                defaultValue={field.value}
                className='flex flex-col gap-2'
              >
                <Field
                  orientation='horizontal'
                  data-invalid={fieldState.invalid}
                >
                  <RadioGroupItem
                    value='all'
                    id='notifications-type-all'
                    aria-invalid={fieldState.invalid}
                    aria-describedby={
                      fieldState.invalid
                        ? 'notifications-type-error'
                        : undefined
                    }
                  />
                  <FieldLabel
                    htmlFor='notifications-type-all'
                    className='font-normal'
                  >
                    All new messages
                  </FieldLabel>
                </Field>
                <Field
                  orientation='horizontal'
                  data-invalid={fieldState.invalid}
                >
                  <RadioGroupItem
                    value='mentions'
                    id='notifications-type-mentions'
                    aria-invalid={fieldState.invalid}
                    aria-describedby={
                      fieldState.invalid
                        ? 'notifications-type-error'
                        : undefined
                    }
                  />
                  <FieldLabel
                    htmlFor='notifications-type-mentions'
                    className='font-normal'
                  >
                    Direct messages and mentions
                  </FieldLabel>
                </Field>
                <Field
                  orientation='horizontal'
                  data-invalid={fieldState.invalid}
                >
                  <RadioGroupItem
                    value='none'
                    id='notifications-type-none'
                    aria-invalid={fieldState.invalid}
                    aria-describedby={
                      fieldState.invalid
                        ? 'notifications-type-error'
                        : undefined
                    }
                  />
                  <FieldLabel
                    htmlFor='notifications-type-none'
                    className='font-normal'
                  >
                    Nothing
                  </FieldLabel>
                </Field>
              </RadioGroup>
              {fieldState.invalid && (
                <FieldError
                  id='notifications-type-error'
                  errors={[fieldState.error]}
                />
              )}
            </FieldSet>
          )}
        />
        <div className='relative'>
          <h3 className='mb-4 text-lg font-medium'>Email Notifications</h3>
          <div className='space-y-4'>
            <Controller
              control={form.control}
              name='communication_emails'
              render={({ field, fieldState }) => (
                <Field
                  orientation='horizontal'
                  data-invalid={fieldState.invalid}
                  className='justify-between rounded-lg border p-4 has-[>[data-slot=field-content]]:items-center'
                >
                  <FieldContent className='gap-0.5'>
                    <FieldLabel
                      htmlFor='notifications-communication-emails'
                      className='text-base'
                    >
                      Communication emails
                    </FieldLabel>
                    <FieldDescription id='notifications-communication-emails-description'>
                      Receive emails about your account activity.
                    </FieldDescription>
                  </FieldContent>
                  <Switch
                    id='notifications-communication-emails'
                    checked={field.value}
                    onCheckedChange={field.onChange}
                    aria-invalid={fieldState.invalid}
                    aria-describedby='notifications-communication-emails-description'
                  />
                </Field>
              )}
            />
            <Controller
              control={form.control}
              name='marketing_emails'
              render={({ field, fieldState }) => (
                <Field
                  orientation='horizontal'
                  data-invalid={fieldState.invalid}
                  className='justify-between rounded-lg border p-4 has-[>[data-slot=field-content]]:items-center'
                >
                  <FieldContent className='gap-0.5'>
                    <FieldLabel
                      htmlFor='notifications-marketing-emails'
                      className='text-base'
                    >
                      Marketing emails
                    </FieldLabel>
                    <FieldDescription id='notifications-marketing-emails-description'>
                      Receive emails about new products, features, and more.
                    </FieldDescription>
                  </FieldContent>
                  <Switch
                    id='notifications-marketing-emails'
                    checked={field.value}
                    onCheckedChange={field.onChange}
                    aria-invalid={fieldState.invalid}
                    aria-describedby='notifications-marketing-emails-description'
                  />
                </Field>
              )}
            />
            <Controller
              control={form.control}
              name='social_emails'
              render={({ field, fieldState }) => (
                <Field
                  orientation='horizontal'
                  data-invalid={fieldState.invalid}
                  className='justify-between rounded-lg border p-4 has-[>[data-slot=field-content]]:items-center'
                >
                  <FieldContent className='gap-0.5'>
                    <FieldLabel
                      htmlFor='notifications-social-emails'
                      className='text-base'
                    >
                      Social emails
                    </FieldLabel>
                    <FieldDescription id='notifications-social-emails-description'>
                      Receive emails for friend requests, follows, and more.
                    </FieldDescription>
                  </FieldContent>
                  <Switch
                    id='notifications-social-emails'
                    checked={field.value}
                    onCheckedChange={field.onChange}
                    aria-invalid={fieldState.invalid}
                    aria-describedby='notifications-social-emails-description'
                  />
                </Field>
              )}
            />
            <Controller
              control={form.control}
              name='security_emails'
              render={({ field, fieldState }) => (
                <Field
                  orientation='horizontal'
                  data-invalid={fieldState.invalid}
                  className='justify-between rounded-lg border p-4 has-[>[data-slot=field-content]]:items-center'
                >
                  <FieldContent className='gap-0.5'>
                    <FieldLabel
                      htmlFor='notifications-security-emails'
                      className='text-base'
                    >
                      Security emails
                    </FieldLabel>
                    <FieldDescription id='notifications-security-emails-description'>
                      Receive emails about your account activity and security.
                    </FieldDescription>
                  </FieldContent>
                  <Switch
                    id='notifications-security-emails'
                    checked={field.value}
                    onCheckedChange={field.onChange}
                    aria-invalid={fieldState.invalid}
                    aria-describedby='notifications-security-emails-description'
                    disabled
                    aria-readonly
                  />
                </Field>
              )}
            />
          </div>
        </div>
        <Controller
          control={form.control}
          name='mobile'
          render={({ field, fieldState }) => (
            <Field orientation='horizontal' data-invalid={fieldState.invalid}>
              <Checkbox
                id='notifications-mobile'
                checked={field.value}
                onCheckedChange={field.onChange}
                aria-invalid={fieldState.invalid}
                aria-describedby='notifications-mobile-description'
              />
              <FieldContent className='gap-1'>
                <FieldLabel htmlFor='notifications-mobile'>
                  Use different settings for my mobile devices
                </FieldLabel>
                <FieldDescription id='notifications-mobile-description'>
                  You can manage your mobile notifications in the{' '}
                  <Link
                    to='/settings'
                    className='underline decoration-dashed underline-offset-4 hover:decoration-solid'
                  >
                    mobile settings
                  </Link>{' '}
                  page.
                </FieldDescription>
              </FieldContent>
            </Field>
          )}
        />
        <div>
          <Button type='submit'>Update notifications</Button>
        </div>
      </FieldGroup>
    </form>
  )
}
