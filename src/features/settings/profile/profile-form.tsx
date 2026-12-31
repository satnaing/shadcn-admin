import { z } from 'zod'
import { Controller, useFieldArray, useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { Link } from '@tanstack/react-router'
import { showSubmittedData } from '@/lib/show-submitted-data'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import {
  Field,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
} from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Textarea } from '@/components/ui/textarea'

const profileFormSchema = z.object({
  username: z
    .string('Please enter your username.')
    .min(2, 'Username must be at least 2 characters.')
    .max(30, 'Username must not be longer than 30 characters.'),
  email: z.email({
    error: (iss) =>
      iss.input === undefined
        ? 'Please select an email to display.'
        : undefined,
  }),
  bio: z.string().max(160).min(4),
  urls: z
    .array(
      z.object({
        value: z.url('Please enter a valid URL.'),
      })
    )
    .optional(),
})

type ProfileFormValues = z.infer<typeof profileFormSchema>

// This can come from your database or API.
const defaultValues: Partial<ProfileFormValues> = {
  bio: 'I own a computer.',
  urls: [
    { value: 'https://shadcn.com' },
    { value: 'http://twitter.com/shadcn' },
  ],
}

export function ProfileForm() {
  const form = useForm<ProfileFormValues>({
    resolver: zodResolver(profileFormSchema),
    defaultValues,
    mode: 'onChange',
  })

  const { fields, append } = useFieldArray({
    name: 'urls',
    control: form.control,
  })

  return (
    <form onSubmit={form.handleSubmit((data) => showSubmittedData(data))}>
      <FieldGroup className='gap-8'>
        <Controller
          control={form.control}
          name='username'
          render={({ field, fieldState }) => (
            <Field data-invalid={fieldState.invalid}>
              <FieldLabel htmlFor='profile-username'>Username</FieldLabel>
              <Input
                {...field}
                id='profile-username'
                placeholder='shadcn'
                aria-invalid={fieldState.invalid}
                aria-describedby={
                  fieldState.invalid
                    ? 'profile-username-description profile-username-error'
                    : 'profile-username-description'
                }
              />
              <FieldDescription id='profile-username-description'>
                This is your public display name. It can be your real name or a
                pseudonym. You can only change this once every 30 days.
              </FieldDescription>
              {fieldState.invalid && (
                <FieldError
                  id='profile-username-error'
                  errors={[fieldState.error]}
                />
              )}
            </Field>
          )}
        />
        <Controller
          control={form.control}
          name='email'
          render={({ field, fieldState }) => (
            <Field data-invalid={fieldState.invalid}>
              <FieldLabel htmlFor='profile-email'>Email</FieldLabel>
              <div>
                <Select
                  onValueChange={field.onChange}
                  defaultValue={field.value}
                >
                  <SelectTrigger
                    id='profile-email'
                    aria-invalid={fieldState.invalid}
                    aria-describedby={
                      fieldState.invalid
                        ? 'profile-email-description profile-email-error'
                        : 'profile-email-description'
                    }
                  >
                    <SelectValue placeholder='Select a verified email to display' />
                  </SelectTrigger>
                  <SelectContent position='popper' align='start'>
                    <SelectItem value='m@example.com'>m@example.com</SelectItem>
                    <SelectItem value='m@google.com'>m@google.com</SelectItem>
                    <SelectItem value='m@support.com'>m@support.com</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <FieldDescription id='profile-email-description'>
                You can manage verified email addresses in your{' '}
                <Link to='/'>email settings</Link>.
              </FieldDescription>
              {fieldState.invalid && (
                <FieldError
                  id='profile-email-error'
                  errors={[fieldState.error]}
                />
              )}
            </Field>
          )}
        />
        <Controller
          control={form.control}
          name='bio'
          render={({ field, fieldState }) => (
            <Field data-invalid={fieldState.invalid}>
              <FieldLabel htmlFor='profile-bio'>Bio</FieldLabel>
              <Textarea
                {...field}
                id='profile-bio'
                placeholder='Tell us a little bit about yourself'
                className='resize-none'
                aria-invalid={fieldState.invalid}
                aria-describedby={
                  fieldState.invalid
                    ? 'profile-bio-description profile-bio-error'
                    : 'profile-bio-description'
                }
              />
              <FieldDescription id='profile-bio-description'>
                You can <span>@mention</span> other users and organizations to
                link to them.
              </FieldDescription>
              {fieldState.invalid && (
                <FieldError
                  id='profile-bio-error'
                  errors={[fieldState.error]}
                />
              )}
            </Field>
          )}
        />
        <div>
          {fields.map((item, index) => (
            <Controller
              control={form.control}
              key={item.id}
              name={`urls.${index}.value`}
              render={({ field, fieldState }) => (
                <Field data-invalid={fieldState.invalid}>
                  <FieldLabel
                    htmlFor={`profile-urls-${index}`}
                    className={cn(index !== 0 && 'sr-only')}
                  >
                    URLs
                  </FieldLabel>
                  {index === 0 && (
                    <FieldDescription id='profile-urls-description'>
                      Add links to your website, blog, or social media profiles.
                    </FieldDescription>
                  )}
                  <Input
                    {...field}
                    id={`profile-urls-${index}`}
                    className={cn(index !== 0 && 'mt-1.5')}
                    aria-invalid={fieldState.invalid}
                    aria-describedby={
                      fieldState.invalid
                        ? `profile-urls-description profile-urls-${index}-error`
                        : 'profile-urls-description'
                    }
                  />
                  {fieldState.invalid && (
                    <FieldError
                      id={`profile-urls-${index}-error`}
                      errors={[fieldState.error]}
                    />
                  )}
                </Field>
              )}
            />
          ))}
          <Button
            type='button'
            variant='outline'
            size='sm'
            className='mt-2'
            onClick={() => append({ value: '' })}
          >
            Add URL
          </Button>
        </div>
        <div>
          <Button type='submit'>Update profile</Button>
        </div>
      </FieldGroup>
    </form>
  )
}
