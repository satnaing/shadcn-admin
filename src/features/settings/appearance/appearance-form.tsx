import { z } from 'zod'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { fonts } from '@/config/fonts'
import { ChevronDown } from 'lucide-react'
import { showSubmittedData } from '@/lib/show-submitted-data'
import { cn } from '@/lib/utils'
import { useFont } from '@/context/font-provider'
import { useTheme } from '@/context/theme-provider'
import { Button, buttonVariants } from '@/components/ui/button'
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form'
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group'

const appearanceFormSchema = z.object({
  theme: z.enum(['light', 'dark', 'system']),
  font: z.enum(fonts),
})

type AppearanceFormValues = z.infer<typeof appearanceFormSchema>

export function AppearanceForm() {
  const { font, setFont } = useFont()
  const { theme, setTheme } = useTheme()

  // This can come from your database or API.
  const defaultValues: Partial<AppearanceFormValues> = {
    theme,
    font,
  }

  const form = useForm<AppearanceFormValues>({
    resolver: zodResolver(appearanceFormSchema),
    defaultValues,
  })

  function onSubmit(data: AppearanceFormValues) {
    if (data.font != font) setFont(data.font)
    if (data.theme != theme) setTheme(data.theme)

    showSubmittedData(data)
  }

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className='space-y-8'>
        <FormField
          control={form.control}
          name='font'
          render={({ field }) => (
            <FormItem>
              <FormLabel>Font</FormLabel>
              <div className='relative w-max'>
                <FormControl>
                  <select
                    className={cn(
                      buttonVariants({ variant: 'outline' }),
                      'w-50 appearance-none font-normal capitalize',
                      'dark:bg-background dark:hover:bg-background'
                    )}
                    {...field}
                  >
                    {fonts.map((font) => (
                      <option key={font} value={font}>
                        {font}
                      </option>
                    ))}
                  </select>
                </FormControl>
                <ChevronDown className='absolute inset-e-3 top-2.5 h-4 w-4 opacity-50' />
              </div>
              <FormDescription className='font-manrope'>
                Set the font you want to use in the dashboard.
              </FormDescription>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name='theme'
          render={({ field }) => (
            <FormItem>
              <FormLabel>Theme</FormLabel>
              <FormDescription>
                Select the theme for the dashboard.
              </FormDescription>
              <FormMessage />
              <RadioGroup
                onValueChange={field.onChange}
                defaultValue={field.value}
                className='grid max-w-md grid-cols-2 gap-8 pt-2'
              >
                <FormItem>
                  <FormLabel className='w-full max-w-42 flex-col [&:has(:focus-visible)>div]:ring-[3px] [&:has(:focus-visible)>div]:ring-ring/50 [&:has([data-state=checked])>div]:border-primary'>
                    <FormControl>
                      <RadioGroupItem value='light' className='sr-only' />
                    </FormControl>
                    <div className='w-full items-center rounded-md border-2 border-muted p-1 hover:border-accent'>
                      <div className='space-y-2 rounded-sm bg-[#ecedef] p-2'>
                        <div className='space-y-2 rounded-md bg-white p-2 shadow-xs'>
                          <div className='h-2 w-20/31 rounded-lg bg-[#ecedef]' />
                          <div className='h-2 w-25/31 rounded-lg bg-[#ecedef]' />
                        </div>
                        <div className='flex items-center space-x-2 rounded-md bg-white p-2 shadow-xs'>
                          <div className='h-4 w-4 shrink-0 rounded-full bg-[#ecedef]' />
                          <div className='h-2 flex-1 rounded-lg bg-[#ecedef]' />
                        </div>
                        <div className='flex items-center space-x-2 rounded-md bg-white p-2 shadow-xs'>
                          <div className='h-4 w-4 shrink-0 rounded-full bg-[#ecedef]' />
                          <div className='h-2 flex-1 rounded-lg bg-[#ecedef]' />
                        </div>
                      </div>
                    </div>
                    <span className='block w-full p-2 text-center font-normal'>
                      Light
                    </span>
                  </FormLabel>
                </FormItem>
                <FormItem>
                  <FormLabel className='w-full max-w-42 flex-col [&:has(:focus-visible)>div]:ring-[3px] [&:has(:focus-visible)>div]:ring-ring/50 [&:has([data-state=checked])>div]:border-primary'>
                    <FormControl>
                      <RadioGroupItem value='dark' className='sr-only' />
                    </FormControl>
                    <div className='w-full items-center rounded-md border-2 border-muted bg-popover p-1 hover:bg-accent hover:text-accent-foreground'>
                      <div className='space-y-2 rounded-sm bg-slate-950 p-2'>
                        <div className='space-y-2 rounded-md bg-slate-800 p-2 shadow-xs'>
                          <div className='h-2 w-20/31 rounded-lg bg-slate-400' />
                          <div className='h-2 w-25/31 rounded-lg bg-slate-400' />
                        </div>
                        <div className='flex items-center space-x-2 rounded-md bg-slate-800 p-2 shadow-xs'>
                          <div className='h-4 w-4 shrink-0 rounded-full bg-slate-400' />
                          <div className='h-2 flex-1 rounded-lg bg-slate-400' />
                        </div>
                        <div className='flex items-center space-x-2 rounded-md bg-slate-800 p-2 shadow-xs'>
                          <div className='h-4 w-4 shrink-0 rounded-full bg-slate-400' />
                          <div className='h-2 flex-1 rounded-lg bg-slate-400' />
                        </div>
                      </div>
                    </div>
                    <span className='block w-full p-2 text-center font-normal'>
                      Dark
                    </span>
                  </FormLabel>
                </FormItem>
                <FormItem>
                  <FormLabel className='w-full max-w-42 flex-col [&:has(:focus-visible)>div]:ring-[3px] [&:has(:focus-visible)>div]:ring-ring/50 [&:has([data-state=checked])>div]:border-primary'>
                    <FormControl>
                      <RadioGroupItem value='system' className='sr-only' />
                    </FormControl>
                    <div className='w-full items-center rounded-md border-2 border-muted p-1 hover:border-accent'>
                      <div className='grid w-full grid-cols-2 overflow-hidden rounded-sm'>
                        <div className='space-y-2 bg-[#ecedef] py-2 ps-2'>
                          <div className='space-y-2 rounded-s-md bg-white py-2 ps-2 shadow-xs'>
                            <div className='h-2 w-full rounded-s-lg bg-[#ecedef]' />
                            <div className='h-2 w-full rounded-s-lg bg-[#ecedef]' />
                          </div>
                          <div className='flex h-8 items-center space-x-2 rounded-s-md bg-white ps-2 shadow-xs'>
                            <div className='h-4 w-4 shrink-0 rounded-full bg-[#ecedef]' />
                            <div className='h-2 w-full rounded-s-lg bg-[#ecedef]' />
                          </div>
                          <div className='flex h-8 items-center space-x-2 rounded-s-md bg-white ps-2 shadow-xs'>
                            <div className='h-4 w-4 shrink-0 rounded-full bg-[#ecedef]' />
                            <div className='h-2 w-full rounded-s-lg bg-[#ecedef]' />
                          </div>
                        </div>
                        <div className='space-y-2 bg-slate-950 py-2 pe-2'>
                          <div className='space-y-2 rounded-e-md bg-slate-800 py-2 pe-2 shadow-xs'>
                            <div className='h-2 w-1/2 rounded-e-lg bg-slate-400' />
                            <div className='h-2 w-3/4 rounded-e-lg bg-slate-400' />
                          </div>
                          <div className='flex h-8 items-center rounded-e-md bg-slate-800 pe-2 shadow-xs'>
                            <div className='h-2 w-3/4 rounded-e-lg bg-slate-400' />
                          </div>
                          <div className='flex h-8 items-center rounded-e-md bg-slate-800 pe-2 shadow-xs'>
                            <div className='h-2 w-3/4 rounded-e-lg bg-slate-400' />
                          </div>
                        </div>
                      </div>
                    </div>
                    <span className='block w-full p-2 text-center font-normal'>
                      System
                    </span>
                  </FormLabel>
                </FormItem>
              </RadioGroup>
            </FormItem>
          )}
        />

        <Button type='submit'>Update preferences</Button>
      </form>
    </Form>
  )
}
