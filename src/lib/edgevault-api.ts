const API_BASE = import.meta.env.VITE_API_BASE_URL || '';
export type EdgeVaultUser = { id: string; email: string; role: 'owner' | 'admin' | 'user' };
export type AuthResponse = { user: EdgeVaultUser; token: string; expiresIn: number };
export type DashboardSummary = { buckets: number; files: number; storageBytes: number };
export type StorageBucket = { id: string; name: string; provider: string; status: string; created_at: string };
export type StoredFile = { id: string; bucket_id: string; name: string; object_key: string; size_bytes: number; content_type: string; status: string; created_at: string };
export type PresignedUpload = { file: { id: string; name: string; sizeBytes: number; status: string }; upload: { url: string; method: string; headers: Record<string, string>; expiresIn: number } };
export type ApiKey = { id: string; name: string; key_prefix: string; last_used_at: string | null; expires_at: string | null; created_at: string };
export type CreatedApiKey = { id: string; name: string; prefix: string; apiKey: string; expiresAt: string | null; warning: string };
export async function edgeVaultRequest<T>(path: string, options: RequestInit & { token?: string } = {}): Promise<T> {
  const headers = new Headers(options.headers);
  headers.set('Accept', 'application/json');
  if (options.body && !headers.has('Content-Type')) headers.set('Content-Type', 'application/json');
  if (options.token) headers.set('Authorization', `Bearer ${options.token}`);
  const response = await fetch(`${API_BASE}${path}`, { ...options, headers, credentials: 'same-origin' });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(payload?.error?.message || `Request failed (${response.status})`);
  return payload as T;
}
export const authApi = {
  setup: (email: string, password: string, setupToken: string) => edgeVaultRequest<AuthResponse>('/v1/auth/setup', { method: 'POST', headers: { 'x-setup-token': setupToken }, body: JSON.stringify({ email, password }) }),
  login: (email: string, password: string) => edgeVaultRequest<AuthResponse>('/v1/auth/login', { method: 'POST', body: JSON.stringify({ email, password }) }),
  me: (token: string) => edgeVaultRequest<{ user: EdgeVaultUser }>('/v1/auth/me', { token }),
  logout: (token: string) => edgeVaultRequest<{ ok: boolean }>('/v1/auth/logout', { method: 'POST', token }),
};
export const dashboardApi = {
  summary: (token: string) => edgeVaultRequest<DashboardSummary>('/v1/dashboard/summary', { token }),
};
export const storageApi = {
  buckets: (token: string) => edgeVaultRequest<{ items: StorageBucket[] }>('/v1/buckets', { token }),
  createBucket: (token: string, name: string) => edgeVaultRequest<StorageBucket>('/v1/buckets', { method: 'POST', token, body: JSON.stringify({ name }) }),
  files: (token: string, bucketId?: string) => edgeVaultRequest<{ items: StoredFile[] }>(`/v1/files${bucketId ? `?bucketId=${encodeURIComponent(bucketId)}` : ''}`, { token }),
  presignUpload: (token: string, bucketId: string, file: File) => edgeVaultRequest<PresignedUpload>('/v1/files/presign-upload', { method: 'POST', token, body: JSON.stringify({ bucketId, name: file.name, contentType: file.type || 'application/octet-stream', sizeBytes: file.size }) }),
  uploadFile: (token: string, fileId: string, file: File) => edgeVaultRequest<{ ok: boolean; status: string }>(`/v1/files/${encodeURIComponent(fileId)}/upload`, { method: 'PUT', token, headers: { 'Content-Type': file.type || 'application/octet-stream' }, body: file }),
  completeUpload: (token: string, fileId: string) => edgeVaultRequest<{ id: string; status: string; sizeBytes: number }>(`/v1/files/${encodeURIComponent(fileId)}/complete`, { method: 'POST', token }),
  createShareLink: (token: string, fileId: string) => edgeVaultRequest<{ shareUrl: string; expiresAt: string }>(`/v1/files/${encodeURIComponent(fileId)}/share`, { method: 'POST', token }),
  presignDownload: (token: string, fileId: string) => edgeVaultRequest<{ file: { id: string; name: string }; download: { url: string; method: string; expiresIn: number } }>(`/v1/files/${encodeURIComponent(fileId)}/presign-download`, { method: 'POST', token }),
  presignPreview: (token: string, fileId: string) => edgeVaultRequest<{ preview: { url: string; method: string; expiresIn: number } }>(`/v1/files/${encodeURIComponent(fileId)}/presign-preview`, { method: 'POST', token }),
  deleteFile: (token: string, fileId: string) => edgeVaultRequest<{ ok: boolean }>(`/v1/files/${encodeURIComponent(fileId)}`, { method: 'DELETE', token }),
};
export const apiKeysApi = {
  list: (token: string) => edgeVaultRequest<{ items: ApiKey[] }>('/v1/api-keys', { token }),
  create: (token: string, name: string, expiresInDays?: number) => edgeVaultRequest<CreatedApiKey>('/v1/api-keys', { method: 'POST', token, body: JSON.stringify({ name, ...(expiresInDays ? { expiresInDays } : {}) }) }),
  revoke: (token: string, id: string) => edgeVaultRequest<{ ok: boolean }>(`/v1/api-keys/${encodeURIComponent(id)}`, { method: 'DELETE', token }),
};
