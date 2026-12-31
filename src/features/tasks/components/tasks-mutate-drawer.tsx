import { z } from 'zod'
import { Controller, useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { showSubmittedData } from '@/lib/show-submitted-data'
import { Button } from '@/components/ui/button'
import {
  Field,
  FieldError,
  FieldGroup,
  FieldLabel,
  FieldLegend,
  FieldSet,
} from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group'
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet'
import { SelectDropdown } from '@/components/select-dropdown'
import { type Task } from '../data/schema'

type TaskMutateDrawerProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
  currentRow?: Task
}

const formSchema = z.object({
  title: z.string().min(1, 'Title is required.'),
  status: z.string().min(1, 'Please select a status.'),
  label: z.string().min(1, 'Please select a label.'),
  priority: z.string().min(1, 'Please choose a priority.'),
})
type TaskForm = z.infer<typeof formSchema>

export function TasksMutateDrawer({
  open,
  onOpenChange,
  currentRow,
}: TaskMutateDrawerProps) {
  const isUpdate = !!currentRow

  const form = useForm<TaskForm>({
    resolver: zodResolver(formSchema),
    defaultValues: currentRow ?? {
      title: '',
      status: '',
      label: '',
      priority: '',
    },
  })

  const onSubmit = (data: TaskForm) => {
    // do something with the form data
    onOpenChange(false)
    form.reset()
    showSubmittedData(data)
  }

  return (
    <Sheet
      open={open}
      onOpenChange={(v) => {
        onOpenChange(v)
        form.reset()
      }}
    >
      <SheetContent className='flex flex-col'>
        <SheetHeader className='text-start'>
          <SheetTitle>{isUpdate ? 'Update' : 'Create'} Task</SheetTitle>
          <SheetDescription>
            {isUpdate
              ? 'Update the task by providing necessary info.'
              : 'Add a new task by providing necessary info.'}
            Click save when you&apos;re done.
          </SheetDescription>
        </SheetHeader>
        <form
          id='tasks-form'
          onSubmit={form.handleSubmit(onSubmit)}
          className='flex-1 overflow-y-auto px-4'
        >
          <FieldGroup className='gap-6'>
            <Controller
              control={form.control}
              name='title'
              render={({ field, fieldState }) => (
                <Field data-invalid={fieldState.invalid}>
                  <FieldLabel htmlFor='tasks-title'>Title</FieldLabel>
                  <Input
                    {...field}
                    id='tasks-title'
                    placeholder='Enter a title'
                    aria-invalid={fieldState.invalid}
                    aria-describedby={
                      fieldState.invalid ? 'tasks-title-error' : undefined
                    }
                  />
                  {fieldState.invalid && (
                    <FieldError
                      id='tasks-title-error'
                      errors={[fieldState.error]}
                    />
                  )}
                </Field>
              )}
            />
            <Controller
              control={form.control}
              name='status'
              render={({ field, fieldState }) => (
                <Field data-invalid={fieldState.invalid}>
                  <FieldLabel htmlFor='tasks-status'>Status</FieldLabel>
                  <div>
                    <SelectDropdown
                      id='tasks-status'
                      aria-invalid={fieldState.invalid}
                      aria-describedby={
                        fieldState.invalid ? 'tasks-status-error' : undefined
                      }
                      defaultValue={field.value}
                      onValueChange={field.onChange}
                      placeholder='Select dropdown'
                      items={[
                        { label: 'In Progress', value: 'in progress' },
                        { label: 'Backlog', value: 'backlog' },
                        { label: 'Todo', value: 'todo' },
                        { label: 'Canceled', value: 'canceled' },
                        { label: 'Done', value: 'done' },
                      ]}
                    />
                  </div>
                  {fieldState.invalid && (
                    <FieldError
                      id='tasks-status-error'
                      errors={[fieldState.error]}
                    />
                  )}
                </Field>
              )}
            />
            <Controller
              control={form.control}
              name='label'
              render={({ field, fieldState }) => (
                <FieldSet
                  data-invalid={fieldState.invalid}
                  aria-describedby={
                    fieldState.invalid ? 'tasks-label-error' : undefined
                  }
                >
                  <FieldLegend variant='label'>Label</FieldLegend>
                  <RadioGroup
                    onValueChange={field.onChange}
                    defaultValue={field.value}
                    className='flex flex-col space-y-1'
                  >
                    <Field
                      orientation='horizontal'
                      data-invalid={fieldState.invalid}
                    >
                      <RadioGroupItem
                        value='documentation'
                        id='tasks-label-documentation'
                        aria-invalid={fieldState.invalid}
                        aria-describedby={
                          fieldState.invalid ? 'tasks-label-error' : undefined
                        }
                      />
                      <FieldLabel
                        htmlFor='tasks-label-documentation'
                        className='font-normal'
                      >
                        Documentation
                      </FieldLabel>
                    </Field>
                    <Field
                      orientation='horizontal'
                      data-invalid={fieldState.invalid}
                    >
                      <RadioGroupItem
                        value='feature'
                        id='tasks-label-feature'
                        aria-invalid={fieldState.invalid}
                        aria-describedby={
                          fieldState.invalid ? 'tasks-label-error' : undefined
                        }
                      />
                      <FieldLabel
                        htmlFor='tasks-label-feature'
                        className='font-normal'
                      >
                        Feature
                      </FieldLabel>
                    </Field>
                    <Field
                      orientation='horizontal'
                      data-invalid={fieldState.invalid}
                    >
                      <RadioGroupItem
                        value='bug'
                        id='tasks-label-bug'
                        aria-invalid={fieldState.invalid}
                        aria-describedby={
                          fieldState.invalid ? 'tasks-label-error' : undefined
                        }
                      />
                      <FieldLabel
                        htmlFor='tasks-label-bug'
                        className='font-normal'
                      >
                        Bug
                      </FieldLabel>
                    </Field>
                  </RadioGroup>
                  {fieldState.invalid && (
                    <FieldError
                      id='tasks-label-error'
                      errors={[fieldState.error]}
                    />
                  )}
                </FieldSet>
              )}
            />
            <Controller
              control={form.control}
              name='priority'
              render={({ field, fieldState }) => (
                <FieldSet
                  data-invalid={fieldState.invalid}
                  aria-describedby={
                    fieldState.invalid ? 'tasks-priority-error' : undefined
                  }
                >
                  <FieldLegend variant='label'>Priority</FieldLegend>
                  <RadioGroup
                    onValueChange={field.onChange}
                    defaultValue={field.value}
                    className='flex flex-col space-y-1'
                  >
                    <Field
                      orientation='horizontal'
                      data-invalid={fieldState.invalid}
                    >
                      <RadioGroupItem
                        value='high'
                        id='tasks-priority-high'
                        aria-invalid={fieldState.invalid}
                        aria-describedby={
                          fieldState.invalid
                            ? 'tasks-priority-error'
                            : undefined
                        }
                      />
                      <FieldLabel
                        htmlFor='tasks-priority-high'
                        className='font-normal'
                      >
                        High
                      </FieldLabel>
                    </Field>
                    <Field
                      orientation='horizontal'
                      data-invalid={fieldState.invalid}
                    >
                      <RadioGroupItem
                        value='medium'
                        id='tasks-priority-medium'
                        aria-invalid={fieldState.invalid}
                        aria-describedby={
                          fieldState.invalid
                            ? 'tasks-priority-error'
                            : undefined
                        }
                      />
                      <FieldLabel
                        htmlFor='tasks-priority-medium'
                        className='font-normal'
                      >
                        Medium
                      </FieldLabel>
                    </Field>
                    <Field
                      orientation='horizontal'
                      data-invalid={fieldState.invalid}
                    >
                      <RadioGroupItem
                        value='low'
                        id='tasks-priority-low'
                        aria-invalid={fieldState.invalid}
                        aria-describedby={
                          fieldState.invalid
                            ? 'tasks-priority-error'
                            : undefined
                        }
                      />
                      <FieldLabel
                        htmlFor='tasks-priority-low'
                        className='font-normal'
                      >
                        Low
                      </FieldLabel>
                    </Field>
                  </RadioGroup>
                  {fieldState.invalid && (
                    <FieldError
                      id='tasks-priority-error'
                      errors={[fieldState.error]}
                    />
                  )}
                </FieldSet>
              )}
            />
          </FieldGroup>
        </form>
        <SheetFooter className='gap-2'>
          <SheetClose asChild>
            <Button variant='outline'>Close</Button>
          </SheetClose>
          <Button form='tasks-form' type='submit'>
            Save changes
          </Button>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  )
}
