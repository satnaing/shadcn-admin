import { useEffect, useState } from 'react'
import { CloudUpload, Download, Eye, HardDrive, Plus, RefreshCw, Share2, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import { storageApi, type StorageBucket, type StoredFile } from '@/lib/edgevault-api'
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

function formatBytes(bytes: number) {
  if (bytes < 1024) return `${bytes} B`
  const units = ['KB', 'MB', 'GB', 'TB']
  let value = bytes / 1024
  let unit = 0
  while (value >= 1024 && unit < units.length - 1) { value /= 1024; unit += 1 }
  return `${value.toFixed(2)} ${units[unit]}`
}

export function StoragePage() {
  const token = useAuthStore((state) => state.auth.accessToken)
  const [buckets, setBuckets] = useState<StorageBucket[]>([])
  const [files, setFiles] = useState<StoredFile[]>([])
  const [bucketName, setBucketName] = useState('')
  const [selectedBucket, setSelectedBucket] = useState('')
  const [selectedFile, setSelectedFile] = useState<File | null>(null)
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)

  async function load() {
    if (!token) { setLoading(false); return }
    setLoading(true)
    try {
      const [bucketResult, fileResult] = await Promise.all([storageApi.buckets(token), storageApi.files(token)])
      setBuckets(bucketResult.items)
      // Recover uploads that reached B2 but whose browser-side PUT response was blocked by CORS.
      const pendingFiles = fileResult.items.filter((file) => file.status === 'pending')
      if (pendingFiles.length) {
        const checks = await Promise.allSettled(pendingFiles.map((file) => storageApi.completeUpload(token, file.id)))
        if (checks.some((result) => result.status === 'fulfilled')) {
          const refreshedFiles = await storageApi.files(token)
          setFiles(refreshedFiles.items)
        } else {
          setFiles(fileResult.items)
        }
      } else {
        setFiles(fileResult.items)
      }
      if (!selectedBucket && bucketResult.items.length) setSelectedBucket(bucketResult.items[0].id)
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Unable to load storage.')
    } finally { setLoading(false) }
  }

  useEffect(() => { void load() }, [token])

  async function createBucket(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!token || !bucketName.trim()) return
    setBusy(true)
    try {
      const created = await storageApi.createBucket(token, bucketName.trim().toLowerCase())
      setBucketName('')
      setSelectedBucket(created.id)
      toast.success('Bucket created.')
      await load()
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Unable to create bucket.')
    } finally { setBusy(false) }
  }

  async function uploadFile(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!token || !selectedBucket || !selectedFile) return
    setBusy(true)
    try {
      const prepared = await storageApi.presignUpload(token, selectedBucket, selectedFile)
      let uploadResponseError: string | null = null
      try {
        if (selectedFile.size <= 50 * 1024 * 1024) {
          // Proxy small/medium uploads through the Worker to avoid browser-to-B2 CORS failures.
          await storageApi.uploadFile(token, prepared.file.id, selectedFile)
        } else {
          const uploaded = await fetch(prepared.upload.url, { method: prepared.upload.method, headers: prepared.upload.headers, body: selectedFile })
          if (!uploaded.ok) uploadResponseError = `B2 returned HTTP ${uploaded.status}`
        }
      } catch (error) {
        uploadResponseError = error instanceof Error ? error.message : 'Upload request failed'
      }
      // Verify the object server-side regardless of the browser's PUT response.
      // This avoids leaving successfully uploaded objects stuck in "pending" on CORS response failures.
      try {
        await storageApi.completeUpload(token, prepared.file.id)
      } catch (verificationError) {
        const detail = verificationError instanceof Error ? verificationError.message : 'Storage verification failed'
        throw new Error(uploadResponseError
          ? `Upload could not be confirmed (${uploadResponseError}). ${detail}`
          : detail)
      }
      setSelectedFile(null)
      toast.success('File uploaded and verified.')
      await load()
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Unable to upload file.')
    } finally { setBusy(false) }
  }

  async function downloadFile(fileId: string) {
    if (!token) return
    try {
      const result = await storageApi.presignDownload(token, fileId)
      window.location.assign(result.download.url)
    } catch (error) { toast.error(error instanceof Error ? error.message : 'Unable to download file.') }
  }

  async function previewFile(fileId: string) {
    if (!token) return
    try {
      const result = await storageApi.presignPreview(token, fileId)
      const opened = window.open(result.preview.url, '_blank', 'noopener,noreferrer')
      if (!opened) window.location.assign(result.preview.url)
    } catch (error) { toast.error(error instanceof Error ? error.message : 'Unable to preview file.') }
  }

  async function shareFile(fileId: string) {
    if (!token) return
    try {
      const result = await storageApi.createShareLink(token, fileId)
      try {
        await navigator.clipboard.writeText(result.shareUrl)
        toast.success('Share link copied. It expires in 7 days.')
      } catch {
        // Clipboard access can be denied by browser permissions; still expose the created link.
        window.prompt('Copy this share link (valid for 7 days):', result.shareUrl)
        toast.success('Share link created. Copy it from the dialog.')
      }
    } catch (error) { toast.error(error instanceof Error ? error.message : 'Unable to create share link.') }
  }

  async function removeFile(fileId: string) {
    if (!token || !window.confirm('Delete this file from storage?')) return
    setBusy(true)
    try {
      await storageApi.deleteFile(token, fileId)
      toast.success('File deleted.')
      await load()
    } catch (error) { toast.error(error instanceof Error ? error.message : 'Unable to delete file.') }
    finally { setBusy(false) }
  }

  const bucketNames = new Map(buckets.map((bucket) => [bucket.id, bucket.name]))

  return (
    <>
      <Header>
        <Search />
        <ThemeSwitch />
        <ConfigDrawer />
        <ProfileDropdown />
      </Header>
      <Main>
        <div className='mb-6 flex flex-wrap items-center justify-between gap-3'>
          <div>
            <h1 className='text-2xl font-bold tracking-tight'>Storage</h1>
            <p className='text-sm text-muted-foreground'>Manage buckets and files stored in Backblaze B2.</p>
          </div>
          <Button variant='outline' size='sm' onClick={() => void load()} disabled={loading || busy}><RefreshCw className={loading ? 'animate-spin' : ''} />Refresh</Button>
        </div>
        <div className='grid gap-4 lg:grid-cols-2'>
          <Card>
            <CardHeader><CardTitle>Buckets</CardTitle><CardDescription>Create and organize your storage buckets.</CardDescription></CardHeader>
            <CardContent className='space-y-4'>
              <form onSubmit={createBucket} className='flex gap-2'>
                <Input value={bucketName} onChange={(event) => setBucketName(event.target.value)} placeholder='my-bucket-name' maxLength={63} />
                <Button type='submit' disabled={busy || !bucketName.trim()}><Plus />Create</Button>
              </form>
              {buckets.length === 0 && !loading && <p className='text-sm text-muted-foreground'>No buckets yet. Create your first bucket above.</p>}
              <div className='space-y-2'>
                {buckets.map((bucket) => (
                  <button key={bucket.id} type='button' onClick={() => setSelectedBucket(bucket.id)} className={`flex w-full items-center justify-between rounded-md border p-3 text-left ${selectedBucket === bucket.id ? 'border-primary bg-accent' : 'hover:bg-accent/50'}`}>
                    <span className='flex items-center gap-2'><HardDrive className='h-4 w-4 text-muted-foreground' /><span><span className='block text-sm font-medium'>{bucket.name}</span><span className='text-xs text-muted-foreground'>{bucket.provider}  |  {bucket.status}</span></span></span>
                    <span className='text-xs text-muted-foreground'>{new Date(bucket.created_at).toLocaleDateString()}</span>
                  </button>
                ))}
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader><CardTitle>Upload a file</CardTitle><CardDescription>Files upload directly from your browser to B2 using a short-lived signed URL.</CardDescription></CardHeader>
            <CardContent>
              <form onSubmit={uploadFile} className='space-y-3'>
                <label className='block space-y-1 text-sm font-medium'>Destination bucket
                  <select value={selectedBucket} onChange={(event) => setSelectedBucket(event.target.value)} className='h-10 w-full rounded-md border bg-background px-3 text-sm' required>
                    <option value=''>Select a bucket</option>
                    {buckets.map((bucket) => <option key={bucket.id} value={bucket.id}>{bucket.name}</option>)}
                  </select>
                </label>
                <label className='block space-y-1 text-sm font-medium'>File
                  <Input type='file' onChange={(event) => setSelectedFile(event.target.files?.[0] || null)} />
                </label>
                {selectedFile && <p className='text-xs text-muted-foreground'>{selectedFile.name}  |  {formatBytes(selectedFile.size)}</p>}
                <Button type='submit' disabled={busy || !selectedBucket || !selectedFile}><CloudUpload />{busy ? 'Working...' : 'Upload file'}</Button>
              </form>
            </CardContent>
          </Card>
        </div>
        <Card className='mt-4'>
          <CardHeader><CardTitle>Files</CardTitle><CardDescription>Files registered in your EdgeVault account.</CardDescription></CardHeader>
          <CardContent>
            {files.length === 0 && !loading ? <p className='text-sm text-muted-foreground'>No files have been uploaded yet.</p> : (
              <div className='space-y-2'>
                {files.map((file) => (
                  <div key={file.id} className='flex flex-wrap items-center justify-between gap-3 rounded-md border p-3'>
                    <div className='min-w-0'>
                      <p className='truncate text-sm font-medium'>{file.name}</p>
                      <p className='text-xs text-muted-foreground'>{bucketNames.get(file.bucket_id) || 'Bucket'}  |  {formatBytes(file.size_bytes)}  |  {file.status}</p>
                    </div>
                    <div className='flex gap-2'>
                      <Button variant='outline' size='sm' onClick={() => void previewFile(file.id)} disabled={file.status !== 'uploaded'}><Eye />Open / Preview</Button>
                      <Button variant='outline' size='sm' onClick={() => void downloadFile(file.id)} disabled={file.status !== 'uploaded'}><Download />Download</Button>
                      <Button variant='outline' size='sm' onClick={() => void shareFile(file.id)} disabled={file.status !== 'uploaded' || busy}><Share2 />Share link</Button>
                      <Button variant='destructive' size='sm' onClick={() => void removeFile(file.id)} disabled={busy}><Trash2 />Delete</Button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </Main>
    </>
  )
}
