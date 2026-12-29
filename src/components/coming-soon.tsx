import { Telescope } from 'lucide-react'
import { Main } from '@/components/layout/main'

export function ComingSoon() {
  return (
    <Main fluid className='h-svh p-0'>
      <div className='m-auto flex h-full w-full flex-col items-center justify-center gap-2'>
        <Telescope size={72} />
        <h1 className='text-4xl leading-tight font-bold'>Coming Soon!</h1>
        <p className='text-center text-muted-foreground'>
          This page has not been created yet. <br />
          Stay tuned though!
        </p>
      </div>
    </Main>
  )
}
