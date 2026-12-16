const API_BASE = import.meta.env.VITE_API_BASE_URL || '';
export type EdgeVaultUser = { id: string; email: string; role: 'owner' | 'admin' | 'user' };
export type AuthResponse = { user: EdgeVaultUser; token: string; expiresIn: number };
export type DashboardSummary = { buckets: number; files: number; storageBytes: number };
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
