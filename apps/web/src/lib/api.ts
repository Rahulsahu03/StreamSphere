export const API_BASE = process.env.NEXT_PUBLIC_API_URL || '/api/v1';

export class ApiClientError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
    public details?: unknown
  ) {
    super(message);
    this.name = 'ApiClientError';
  }
}

export function getStoredToken(): string | null {
  if (typeof window === 'undefined') return null;
  return localStorage.getItem('ss_access_token');
}

export function setStoredTokens(accessToken: string | null, refreshToken?: string | null) {
  if (typeof window === 'undefined') return;
  if (accessToken) localStorage.setItem('ss_access_token', accessToken);
  else localStorage.removeItem('ss_access_token');
  if (refreshToken !== undefined) {
    if (refreshToken) localStorage.setItem('ss_refresh_token', refreshToken);
    else localStorage.removeItem('ss_refresh_token');
  }
}

export async function apiFetch<T = any>(path: string, init: RequestInit = {}): Promise<T> {
  const token = getStoredToken();
  const headers = new Headers(init.headers);
  if (token && !headers.has('Authorization')) {
    headers.set('Authorization', `Bearer ${token}`);
  }
  if (!(init.body instanceof FormData) && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  let res = await fetch(`${API_BASE}${path}`, {
    ...init,
    headers,
    credentials: 'include',
  });

  if (res.status === 401 && typeof window !== 'undefined') {
    const refreshToken = localStorage.getItem('ss_refresh_token');
    if (refreshToken && !path.startsWith('/auth/')) {
      const refRes = await fetch(`${API_BASE}/auth/refresh`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ refreshToken }),
        credentials: 'include',
      });
      if (refRes.ok) {
        const refData = await refRes.json();
        setStoredTokens(refData.accessToken, refData.refreshToken);
        headers.set('Authorization', `Bearer ${refData.accessToken}`);
        res = await fetch(`${API_BASE}${path}`, { ...init, headers, credentials: 'include' });
      } else {
        setStoredTokens(null, null);
      }
    }
  }

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new ApiClientError(
      res.status,
      data?.error?.code || 'API_ERROR',
      data?.error?.message || `Request failed (${res.status})`,
      data?.error?.details
    );
  }
  return data as T;
}
