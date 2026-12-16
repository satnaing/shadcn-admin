import { useEffect, useState } from 'react'
import { Database, File, HardDrive, RefreshCw } from 'lucide-react'
import type { DashboardSummary } from '@/lib/edgevault-api'
import { dashboardApi } from '@/lib/edgevault-api'
import { useAuthStore } from '@/stores/auth-store'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Header } from '@/components/layout/header'
import { Main } from '@/components/layout/main'
import { TopNav } from '@/components/layout/top-nav'
import { ProfileDropdown } from '@/components/profile-dropdown'
import { Search } from '@/components/search'
import { ThemeSwitch } from '@/components/theme-switch'
import { ConfigDrawer } from '@/components/config-drawer'

function formatBytes(bytes: number) {
  if (bytes < 1024) return `${bytes} B`
  const units = ['KB', 'MB', 'GB', 'TB']
  let value = bytes / 1024
  let unit = 0
  while (value >= 1024 && unit < units.length - 1) {
    value /= 1024
    unit += 1
  }
  return `${value.toFixed(2)} ${units[unit]}`
}

export function Dashboard() {
  const token = useAuthStore((state) => state.auth.accessToken)
  const [summary, setSummary] = useState<DashboardSummary | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  async function loadSummary() {
    if (!token) {
      setLoading(false)
      return
    }
    setLoading(true)
    setError('')
    try {
      setSummary(await dashboardApi.summary(token))
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Unable to load dashboard data.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void loadSummary()
  }, [token])

  const cards = [
    { title: 'Buckets', value: summary?.buckets ?? 0, description: 'Storage buckets in your account', icon: Database },
    { title: 'Uploaded files', value: summary?.files ?? 0, description: 'Files successfully stored', icon: File },
    { title: 'Storage used', value: formatBytes(summary?.storageBytes ?? 0), description: 'Total uploaded object size', icon: HardDrive },
    { title: 'Storage provider', value: 'Backblaze B2', description: 'Primary region: us-east-005', icon: Database },
  ]

  return (
    <>
      <Header>
        <TopNav links={topNav} className='me-auto' />
        <Search />
        <ThemeSwitch />
        <ConfigDrawer />
        <ProfileDropdown />
      </Header>
      <Main>
        <div className='mb-6 flex flex-wrap items-center justify-between gap-3'>
          <div>
            <h1 className='text-2xl font-bold tracking-tight'>EdgeVault</h1>
            <p className='text-sm text-muted-foreground'>Your storage overview and account activity.</p>
          </div>
          <Button variant='outline' size='sm' onClick={() => void loadSummary()} disabled={loading}>
            <RefreshCw className={loading ? 'animate-spin' : ''} />
            Refresh
          </Button>
        </div>
        {error && <p role='alert' className='mb-4 text-sm text-destructive'>{error}</p>}
        <div className='grid gap-4 sm:grid-cols-2 xl:grid-cols-4'>
          {cards.map(({ title, value, description, icon: Icon }) => (
            <Card key={title}>
              <CardHeader className='flex flex-row items-center justify-between space-y-0 pb-2'>
                <CardTitle className='text-sm font-medium'>{title}</CardTitle>
                <Icon className='h-4 w-4 text-muted-foreground' />
              </CardHeader>
              <CardContent>
                <div className='text-2xl font-bold'>{loading ? '...' : value}</div>
                <CardDescription className='mt-1'>{description}</CardDescription>
              </CardContent>
            </Card>
          ))}
        </div>
        <Card className='mt-4'>
          <CardHeader>
            <CardTitle>Getting started</CardTitle>
            <CardDescription>Manage your storage from one place.</CardDescription>
          </CardHeader>
          <CardContent className='space-y-2 text-sm text-muted-foreground'>
            {summary && summary.buckets === 0
              ? <p>Create your first bucket to start organizing files.</p>
              : <p>Your account summary is loaded from the EdgeVault API.</p>}
            <p>File uploads use short-lived signed URLs so file contents move directly between your browser and Backblaze B2.</p>
          </CardContent>
        </Card>
      </Main>
    </>
  )
}

const topNav = [
  { title: 'Overview', href: '/', isActive: true, disabled: false },
  { title: 'Buckets', href: '/buckets', isActive: false, disabled: true },
  { title: 'Files', href: '/files', isActive: false, disabled: true },
  { title: 'API Keys', href: '/api-keys', isActive: false, disabled: true },
]
