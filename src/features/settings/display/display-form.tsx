import { z } from 'zod'
import { Controller, useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { showSubmittedData } from '@/lib/show-submitted-data'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import {
  Field,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
  FieldLegend,
  FieldSet,
} from '@/components/ui/field'

const items = [
  {
    id: 'recents',
    label: 'Recents',
  },
  {
    id: 'home',
    label: 'Home',
  },
  {
    id: 'applications',
    label: 'Applications',
  },
  {
    id: 'desktop',
    label: 'Desktop',
  },
  {
    id: 'downloads',
    label: 'Downloads',
  },
  {
    id: 'documents',
    label: 'Documents',
  },
] as const

const displayFormSchema = z.object({
  items: z.array(z.string()).refine((value) => value.some((item) => item), {
    message: 'You have to select at least one item.',
  }),
})

type DisplayFormValues = z.infer<typeof displayFormSchema>

// This can come from your database or API.
const defaultValues: Partial<DisplayFormValues> = {
  items: ['recents', 'home'],
}

export function DisplayForm() {
  const form = useForm<DisplayFormValues>({
    resolver: zodResolver(displayFormSchema),
    defaultValues,
  })

  return (
    <form onSubmit={form.handleSubmit((data) => showSubmittedData(data))}>
      <FieldGroup className='gap-8'>
        <Controller
          control={form.control}
          name='items'
          render={({ field, fieldState }) => (
            <FieldSet
              data-invalid={fieldState.invalid}
              aria-describedby={
                fieldState.invalid
                  ? 'display-items-description display-items-error'
                  : 'display-items-description'
              }
            >
              <FieldLegend
                variant='label'
                className='data-[variant=label]:mb-0 data-[variant=label]:text-base'
              >
                Sidebar
              </FieldLegend>
              <FieldDescription id='display-items-description'>
                Select the items you want to display in the sidebar.
              </FieldDescription>
              <FieldGroup data-slot='checkbox-group' className='pt-4'>
                {items.map((item) => (
                  <Field
                    key={item.id}
                    orientation='horizontal'
                    data-invalid={fieldState.invalid}
                  >
                    <Checkbox
                      id={`display-item-${item.id}`}
                      aria-invalid={fieldState.invalid}
                      aria-describedby={
                        fieldState.invalid
                          ? 'display-items-description display-items-error'
                          : 'display-items-description'
                      }
                      checked={field.value?.includes(item.id)}
                      onCheckedChange={(checked) => {
                        return checked
                          ? field.onChange([...field.value, item.id])
                          : field.onChange(
                              field.value?.filter((value) => value !== item.id)
                            )
                      }}
                    />
                    <FieldLabel
                      htmlFor={`display-item-${item.id}`}
                      className='font-normal'
                    >
                      {item.label}
                    </FieldLabel>
                  </Field>
                ))}
              </FieldGroup>
              {fieldState.invalid && (
                <FieldError
                  id='display-items-error'
                  errors={[fieldState.error]}
                />
              )}
            </FieldSet>
          )}
        />
        <div>
          <Button type='submit'>Update display</Button>
        </div>
      </FieldGroup>
    </form>
  )
}
