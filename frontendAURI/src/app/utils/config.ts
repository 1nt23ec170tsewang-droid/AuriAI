/**
 * Central API base URL.
 * In production (Vercel) → reads VITE_API_URL env var set in Vercel dashboard.
 * In local dev         → falls back to http://localhost:5000
 */
export const API_BASE: string =
  (import.meta as any).env?.VITE_API_URL || 'http://localhost:5000';

let activeToken: string | null = null;

export const getActiveToken = (): string | null => activeToken;
export const setActiveToken = (token: string | null): void => {
  activeToken = token;
};

export const installFreshFirebaseTokenFetch = async (): Promise<void> => {
  if (typeof window === 'undefined' || (window.fetch as any).__auriFirebaseTokenWrapper) return;
  const { auth } = await import('./firebase');
  const originalFetch = window.fetch.bind(window);
  const wrappedFetch = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const url = input instanceof Request ? input.url : String(input);
    if (!url.startsWith(API_BASE) || !auth?.currentUser) {
      return originalFetch(input, init);
    }
    const token = await auth.currentUser.getIdToken(true);
    const headers = new Headers(input instanceof Request ? input.headers : init?.headers);
    headers.set('Authorization', `Bearer ${token}`);
    if (input instanceof Request) {
      return originalFetch(new Request(input, { ...init, headers }));
    }
    return originalFetch(input, { ...init, headers });
  };
  (wrappedFetch as any).__auriFirebaseTokenWrapper = true;
  window.fetch = wrappedFetch;
};
