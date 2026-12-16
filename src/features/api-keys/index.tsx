import { useEffect, useState } from 'react'
import { Copy, KeyRound, Plus, RefreshCw, ShieldCheck, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import { apiKeysApi, type ApiKey, type CreatedApiKey } from '@/lib/edgevault-api'
import { useAuthStore } from '@/stores/auth-store'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Header } from '@/components/layout/header'
import { Main } from '@/components/layout/main'
import { ProfileDropdown } from '@/components/profile-dropdown'
import { Search } from '@/components/search'
import { ThemeSwitch } from '@/components/theme-switch'
import { ConfigDrawer } from '@/components/config-drawer'

export function ApiKeysPage() {
  const token = useAuthStore((state) => state.auth.accessToken)
  const [items, setItems] = useState<ApiKey[]>([])
  const [name, setName] = useState('')
  const [expiresInDays, setExpiresInDays] = useState('30')
  const [created, setCreated] = useState<CreatedApiKey | null>(null)
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)

  async function load() {
    if (!token) { setLoading(false); return }
    setLoading(true)
    try { setItems((await apiKeysApi.list(token)).items) }
    catch (error) { toast.error(error instanceof Error ? error.message : 'Unable to load API keys.') }
    finally { setLoading(false) }
  }

  useEffect(() => { void load() }, [token])

  async function createKey(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!token || !name.trim()) return
    setBusy(true)
    try {
      const expiry = expiresInDays === 'never' ? undefined : Number(expiresInDays)
      const result = await apiKeysApi.create(token, name.trim(), expiry)
      setCreated(result)
      setName('')
      toast.success('API key created. Copy it now; it will not be shown again.')
      await load()
    } catch (error) { toast.error(error instanceof Error ? error.message : 'Unable to create API key.') }
    finally { setBusy(false) }
  }

  async function revokeKey(key: ApiKey) {
    if (!token || !window.confirm(`Revoke API key "${key.name}"?`)) return
    setBusy(true)
    try {
      await apiKeysApi.revoke(token, key.id)
      toast.success('API key revoked.')
      await load()
    } catch (error) { toast.error(error instanceof Error ? error.message : 'Unable to revoke API key.') }
    finally { setBusy(false) }
  }

  async function copyKey() {
    if (!created) return
    try { await navigator.clipboard.writeText(created.apiKey); toast.success('API key copied.') }
    catch { toast.error('Clipboard access is unavailable. Select and copy the key manually.') }
  }

  return (
    <>
      <Header><Search /><ThemeSwitch /><ConfigDrawer /><ProfileDropdown /></Header>
      <Main>
        <div className='mb-6 flex flex-wrap items-center justify-between gap-3'>
          <div><h1 className='text-2xl font-bold tracking-tight'>API Keys</h1><p className='text-sm text-muted-foreground'>Create and revoke programmatic access keys.</p></div>
          <Button variant='outline' size='sm' onClick={() => void load()} disabled={loading || busy}><RefreshCw className={loading ? 'animate-spin' : ''} />Refresh</Button>
        </div>
        <Card>
          <CardHeader><CardTitle>Create API key</CardTitle><CardDescription>Use API keys for scripts and external clients. The full key is displayed only once.</CardDescription></CardHeader>
          <CardContent>
            <form onSubmit={createKey} className='grid gap-3 sm:grid-cols-[1fr_180px_auto]'>
              <Input value={name} onChange={(event) => setName(event.target.value)} placeholder='Key name, e.g. backup-server' maxLength={120} />
              <select value={expiresInDays} onChange={(event) => setExpiresInDays(event.target.value)} className='h-10 rounded-md border bg-background px-3 text-sm'>
                <option value='30'>Expires in 30 days</option><option value='90'>Expires in 90 days</option><option value='365'>Expires in 1 year</option><option value='never'>No expiration</option>
              </select>
              <Button type='submit' disabled={busy || !name.trim()}><Plus />Create key</Button>
            </form>
          </CardContent>
        </Card>
        {created && <Card className='mt-4 border-primary/40'>
          <CardHeader><CardTitle className='flex items-center gap-2'><ShieldCheck className='h-4 w-4' />New API key</CardTitle><CardDescription>{created.warning}</CardDescription></CardHeader>
          <CardContent className='flex flex-col gap-2 sm:flex-row'>
            <Input readOnly value={created.apiKey} />
            <Button onClick={() => void copyKey()}><Copy />Copy key</Button>
          </CardContent>
        </Card>}
        <Card className='mt-4'>
          <CardHeader><CardTitle>Active API keys</CardTitle><CardDescription>Revoking a key takes effect immediately.</CardDescription></CardHeader>
          <CardContent>
            {items.length === 0 && !loading ? <p className='text-sm text-muted-foreground'>No active API keys.</p> : <div className='space-y-2'>
              {items.map((key) => <div key={key.id} className='flex flex-wrap items-center justify-between gap-3 rounded-md border p-3'>
                <div className='min-w-0'><p className='text-sm font-medium'>{key.name}</p><p className='text-xs text-muted-foreground'><code>{key.key_prefix}...</code>  |  Created {new Date(key.created_at).toLocaleDateString()}  |  {key.expires_at ? `Expires ${new Date(key.expires_at).toLocaleDateString()}` : 'No expiration'}</p></div>
                <Button variant='destructive' size='sm' disabled={busy} onClick={() => void revokeKey(key)}><Trash2 />Revoke</Button>
              </div>)}
            </div>}
          </CardContent>
        </Card>
      </Main>
    </>
  )
}
