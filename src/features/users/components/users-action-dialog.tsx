'use client'

import { z } from 'zod'
import { Controller, useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { showSubmittedData } from '@/lib/show-submitted-data'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import {
  Field,
  FieldError,
  FieldGroup,
  FieldLabel,
} from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { PasswordInput } from '@/components/password-input'
import { SelectDropdown } from '@/components/select-dropdown'
import { roles } from '../data/data'
import { type User } from '../data/schema'

const formSchema = z
  .object({
    firstName: z.string().min(1, 'First Name is required.'),
    lastName: z.string().min(1, 'Last Name is required.'),
    username: z.string().min(1, 'Username is required.'),
    phoneNumber: z.string().min(1, 'Phone number is required.'),
    email: z.email({
      error: (iss) => (iss.input === '' ? 'Email is required.' : undefined),
    }),
    password: z.string().transform((pwd) => pwd.trim()),
    role: z.string().min(1, 'Role is required.'),
    confirmPassword: z.string().transform((pwd) => pwd.trim()),
    isEdit: z.boolean(),
  })
  .refine(
    (data) => {
      if (data.isEdit && !data.password) return true
      return data.password.length > 0
    },
    {
      message: 'Password is required.',
      path: ['password'],
    }
  )
  .refine(
    ({ isEdit, password }) => {
      if (isEdit && !password) return true
      return password.length >= 8
    },
    {
      message: 'Password must be at least 8 characters long.',
      path: ['password'],
    }
  )
  .refine(
    ({ isEdit, password }) => {
      if (isEdit && !password) return true
      return /[a-z]/.test(password)
    },
    {
      message: 'Password must contain at least one lowercase letter.',
      path: ['password'],
    }
  )
  .refine(
    ({ isEdit, password }) => {
      if (isEdit && !password) return true
      return /\d/.test(password)
    },
    {
      message: 'Password must contain at least one number.',
      path: ['password'],
    }
  )
  .refine(
    ({ isEdit, password, confirmPassword }) => {
      if (isEdit && !password) return true
      return password === confirmPassword
    },
    {
      message: "Passwords don't match.",
      path: ['confirmPassword'],
    }
  )
type UserForm = z.infer<typeof formSchema>

type UserActionDialogProps = {
  currentRow?: User
  open: boolean
  onOpenChange: (open: boolean) => void
}

export function UsersActionDialog({
  currentRow,
  open,
  onOpenChange,
}: UserActionDialogProps) {
  const isEdit = !!currentRow
  const form = useForm<UserForm>({
    resolver: zodResolver(formSchema),
    defaultValues: isEdit
      ? {
          ...currentRow,
          password: '',
          confirmPassword: '',
          isEdit,
        }
      : {
          firstName: '',
          lastName: '',
          username: '',
          email: '',
          role: '',
          phoneNumber: '',
          password: '',
          confirmPassword: '',
          isEdit,
        },
  })

  const onSubmit = (values: UserForm) => {
    form.reset()
    showSubmittedData(values)
    onOpenChange(false)
  }

  const isPasswordTouched = !!form.formState.dirtyFields.password

  return (
    <Dialog
      open={open}
      onOpenChange={(state) => {
        form.reset()
        onOpenChange(state)
      }}
    >
      <DialogContent className='sm:max-w-lg'>
        <DialogHeader className='text-start'>
          <DialogTitle>{isEdit ? 'Edit User' : 'Add New User'}</DialogTitle>
          <DialogDescription>
            {isEdit ? 'Update the user here. ' : 'Create new user here. '}
            Click save when you&apos;re done.
          </DialogDescription>
        </DialogHeader>
        <div className='h-105 w-[calc(100%+0.75rem)] overflow-y-auto py-1 pe-3'>
          <form
            id='user-form'
            onSubmit={form.handleSubmit(onSubmit)}
            className='px-0.5'
          >
            <FieldGroup className='gap-4'>
              <Controller
                control={form.control}
                name='firstName'
                render={({ field, fieldState }) => (
                  <Field
                    data-invalid={fieldState.invalid}
                    className='grid grid-cols-6 items-center gap-x-4 gap-y-1'
                  >
                    <FieldLabel
                      htmlFor='user-first-name'
                      className='col-span-2 text-end'
                    >
                      First Name
                    </FieldLabel>
                    <Input
                      {...field}
                      id='user-first-name'
                      placeholder='John'
                      autoComplete='off'
                      className='col-span-4'
                      aria-invalid={fieldState.invalid}
                      aria-describedby={
                        fieldState.invalid ? 'user-first-name-error' : undefined
                      }
                    />
                    {fieldState.invalid && (
                      <FieldError
                        id='user-first-name-error'
                        errors={[fieldState.error]}
                        className='col-span-4 col-start-3'
                      />
                    )}
                  </Field>
                )}
              />
              <Controller
                control={form.control}
                name='lastName'
                render={({ field, fieldState }) => (
                  <Field
                    data-invalid={fieldState.invalid}
                    className='grid grid-cols-6 items-center gap-x-4 gap-y-1'
                  >
                    <FieldLabel
                      htmlFor='user-last-name'
                      className='col-span-2 text-end'
                    >
                      Last Name
                    </FieldLabel>
                    <Input
                      {...field}
                      id='user-last-name'
                      placeholder='Doe'
                      autoComplete='off'
                      className='col-span-4'
                      aria-invalid={fieldState.invalid}
                      aria-describedby={
                        fieldState.invalid ? 'user-last-name-error' : undefined
                      }
                    />
                    {fieldState.invalid && (
                      <FieldError
                        id='user-last-name-error'
                        errors={[fieldState.error]}
                        className='col-span-4 col-start-3'
                      />
                    )}
                  </Field>
                )}
              />
              <Controller
                control={form.control}
                name='username'
                render={({ field, fieldState }) => (
                  <Field
                    data-invalid={fieldState.invalid}
                    className='grid grid-cols-6 items-center gap-x-4 gap-y-1'
                  >
                    <FieldLabel
                      htmlFor='user-username'
                      className='col-span-2 text-end'
                    >
                      Username
                    </FieldLabel>
                    <Input
                      {...field}
                      id='user-username'
                      placeholder='john_doe'
                      className='col-span-4'
                      aria-invalid={fieldState.invalid}
                      aria-describedby={
                        fieldState.invalid ? 'user-username-error' : undefined
                      }
                    />
                    {fieldState.invalid && (
                      <FieldError
                        id='user-username-error'
                        errors={[fieldState.error]}
                        className='col-span-4 col-start-3'
                      />
                    )}
                  </Field>
                )}
              />
              <Controller
                control={form.control}
                name='email'
                render={({ field, fieldState }) => (
                  <Field
                    data-invalid={fieldState.invalid}
                    className='grid grid-cols-6 items-center gap-x-4 gap-y-1'
                  >
                    <FieldLabel
                      htmlFor='user-email'
                      className='col-span-2 text-end'
                    >
                      Email
                    </FieldLabel>
                    <Input
                      {...field}
                      id='user-email'
                      placeholder='john.doe@gmail.com'
                      className='col-span-4'
                      aria-invalid={fieldState.invalid}
                      aria-describedby={
                        fieldState.invalid ? 'user-email-error' : undefined
                      }
                    />
                    {fieldState.invalid && (
                      <FieldError
                        id='user-email-error'
                        errors={[fieldState.error]}
                        className='col-span-4 col-start-3'
                      />
                    )}
                  </Field>
                )}
              />
              <Controller
                control={form.control}
                name='phoneNumber'
                render={({ field, fieldState }) => (
                  <Field
                    data-invalid={fieldState.invalid}
                    className='grid grid-cols-6 items-center gap-x-4 gap-y-1'
                  >
                    <FieldLabel
                      htmlFor='user-phone-number'
                      className='col-span-2 text-end'
                    >
                      Phone Number
                    </FieldLabel>
                    <Input
                      {...field}
                      id='user-phone-number'
                      placeholder='+123456789'
                      className='col-span-4'
                      aria-invalid={fieldState.invalid}
                      aria-describedby={
                        fieldState.invalid
                          ? 'user-phone-number-error'
                          : undefined
                      }
                    />
                    {fieldState.invalid && (
                      <FieldError
                        id='user-phone-number-error'
                        errors={[fieldState.error]}
                        className='col-span-4 col-start-3'
                      />
                    )}
                  </Field>
                )}
              />
              <Controller
                control={form.control}
                name='role'
                render={({ field, fieldState }) => (
                  <Field
                    data-invalid={fieldState.invalid}
                    className='grid grid-cols-6 items-center gap-x-4 gap-y-1'
                  >
                    <FieldLabel
                      htmlFor='user-role'
                      className='col-span-2 text-end'
                    >
                      Role
                    </FieldLabel>
                    <div className='col-span-4'>
                      <SelectDropdown
                        id='user-role'
                        aria-invalid={fieldState.invalid}
                        aria-describedby={
                          fieldState.invalid ? 'user-role-error' : undefined
                        }
                        defaultValue={field.value}
                        onValueChange={field.onChange}
                        placeholder='Select a role'
                        items={roles.map(({ label, value }) => ({
                          label,
                          value,
                        }))}
                      />
                    </div>
                    {fieldState.invalid && (
                      <FieldError
                        id='user-role-error'
                        errors={[fieldState.error]}
                        className='col-span-4 col-start-3'
                      />
                    )}
                  </Field>
                )}
              />
              <Controller
                control={form.control}
                name='password'
                render={({ field, fieldState }) => (
                  <Field
                    data-invalid={fieldState.invalid}
                    className='grid grid-cols-6 items-center gap-x-4 gap-y-1'
                  >
                    <FieldLabel
                      htmlFor='user-password'
                      className='col-span-2 text-end'
                    >
                      Password
                    </FieldLabel>
                    <PasswordInput
                      {...field}
                      id='user-password'
                      placeholder='e.g., S3cur3P@ssw0rd'
                      className='col-span-4'
                      aria-invalid={fieldState.invalid}
                      aria-describedby={
                        fieldState.invalid ? 'user-password-error' : undefined
                      }
                    />
                    {fieldState.invalid && (
                      <FieldError
                        id='user-password-error'
                        errors={[fieldState.error]}
                        className='col-span-4 col-start-3'
                      />
                    )}
                  </Field>
                )}
              />
              <Controller
                control={form.control}
                name='confirmPassword'
                render={({ field, fieldState }) => (
                  <Field
                    data-invalid={fieldState.invalid}
                    className='grid grid-cols-6 items-center gap-x-4 gap-y-1'
                  >
                    <FieldLabel
                      htmlFor='user-confirm-password'
                      className='col-span-2 text-end'
                    >
                      Confirm Password
                    </FieldLabel>
                    <PasswordInput
                      {...field}
                      id='user-confirm-password'
                      disabled={!isPasswordTouched}
                      placeholder='e.g., S3cur3P@ssw0rd'
                      className='col-span-4'
                      aria-invalid={fieldState.invalid}
                      aria-describedby={
                        fieldState.invalid
                          ? 'user-confirm-password-error'
                          : undefined
                      }
                    />
                    {fieldState.invalid && (
                      <FieldError
                        id='user-confirm-password-error'
                        errors={[fieldState.error]}
                        className='col-span-4 col-start-3'
                      />
                    )}
                  </Field>
                )}
              />
            </FieldGroup>
          </form>
        </div>
        <DialogFooter>
          <Button type='submit' form='user-form'>
            Save changes
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
