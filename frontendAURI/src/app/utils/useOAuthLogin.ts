import { useState, useEffect, useRef, useCallback } from 'react';
import { API_BASE } from './config';
import { useToast } from '../context/ToastContext';
import { useAuth } from '../context/AuthContext';

export type OAuthProvider = 'google' | 'facebook' | 'linkedin';

const PROVIDER_LABELS: Record<OAuthProvider, string> = {
  google: 'Google',
  facebook: 'Facebook',
  linkedin: 'LinkedIn',
};

/**
 * Shared OAuth popup login hook with back/cancel/close recovery and missing-credential guards.
 */
export function useOAuthLogin(onError?: (msg: string) => void) {
  const [redirectingProvider, setRedirectingProvider] = useState<OAuthProvider | null>(null);
  const { showToast } = useToast();
  const { loginWithProvider } = useAuth();
  const popupRef = useRef<Window | null>(null);
  const pollTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const cleanupPopup = useCallback(() => {
    if (pollTimerRef.current) {
      clearInterval(pollTimerRef.current);
      pollTimerRef.current = null;
    }
    popupRef.current = null;
    setRedirectingProvider(null);
  }, []);

  // Reset stuck "Redirecting..." spinner on browser back, tab switch, or bfcache restore
  useEffect(() => {
    const handlePageShow = () => {
      if (!popupRef.current || popupRef.current.closed) {
        cleanupPopup();
      }
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        if (!popupRef.current || popupRef.current.closed) {
          cleanupPopup();
        }
      }
    };

    window.addEventListener('pageshow', handlePageShow);
    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      window.removeEventListener('pageshow', handlePageShow);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      if (pollTimerRef.current) clearInterval(pollTimerRef.current);
    };
  }, [cleanupPopup]);

  // Listen for OAuth completion from popup window
  useEffect(() => {
    const handleMessage = (event: MessageEvent) => {
      if (event.origin !== window.location.origin) return;
      if (event.data?.type !== 'AURI_OAUTH_RESULT') return;

      cleanupPopup();

      if (event.data.success) {
        showToast('Login successful!', 'success');
        window.location.href = '/dashboard';
      } else {
        const msg = event.data.error || 'OAuth login was cancelled or failed.';
        onError?.(msg);
        showToast(msg, 'error');
      }
    };

    window.addEventListener('message', handleMessage);
    return () => window.removeEventListener('message', handleMessage);
  }, [cleanupPopup, onError, showToast, loginWithProvider]);

  const handleSocialLogin = async (provider: OAuthProvider) => {
    onError?.('');
    setRedirectingProvider(provider);

    try {
      if (provider === 'google') {
        const result = await loginWithProvider('google');
        if (!result.success) throw new Error(result.error || 'Google login failed.');
        cleanupPopup();
        showToast('Login successful!', 'success');
        window.location.href = '/dashboard';
        return;
      }

      const env = (import.meta as any).env || {};
      const isUsableClientId = (value?: string) => {
        const normalized = String(value || '').trim();
        return normalized.length > 0 &&
          !/^(your_|placeholder|changeme|example|xxx)/i.test(normalized) &&
          !/not[_ -]?set/i.test(normalized);
      };
      let googleClientId = isUsableClientId(env.VITE_GOOGLE_CLIENT_ID) ? env.VITE_GOOGLE_CLIENT_ID : '';
      let facebookAppId = env.VITE_FACEBOOK_APP_ID || '';
      let linkedinClientId = env.VITE_LINKEDIN_CLIENT_ID || '';

      try {
        const configRes = await fetch(`${API_BASE}/api/auth/config`);
        if (configRes.ok) {
          const config = await configRes.json();
          googleClientId = googleClientId || config.googleClientId || '';
          facebookAppId = facebookAppId || config.facebookAppId || '';
          linkedinClientId = linkedinClientId || config.linkedinClientId || '';
        }
      } catch {
        // Fall back to Vite env vars if backend is unreachable
      }

      const redirectUri = encodeURIComponent(`${window.location.origin}/auth/callback/${provider}`);
      let url = '';

      if (provider === 'facebook') {
        if (!facebookAppId) {
          const msg = 'Facebook login is not configured yet';
          onError?.(msg);
          showToast(msg, 'error');
          setRedirectingProvider(null);
          return;
        }
        url = `https://www.facebook.com/v18.0/dialog/oauth?client_id=${facebookAppId}&redirect_uri=${redirectUri}&response_type=code&scope=email,public_profile`;
      } else if (provider === 'linkedin') {
        if (!linkedinClientId) {
          const msg = 'LinkedIn login is not configured yet';
          onError?.(msg);
          showToast(msg, 'error');
          setRedirectingProvider(null);
          return;
        }
        url = `https://www.linkedin.com/oauth/v2/authorization?response_type=code&client_id=${linkedinClientId}&redirect_uri=${redirectUri}&scope=${encodeURIComponent('openid profile email')}`;
      }

      const width = 500;
      const height = 650;
      const left = Math.round(window.screenX + (window.outerWidth - width) / 2);
      const top = Math.round(window.screenY + (window.outerHeight - height) / 2);

      const popup = window.open(
        url,
        'oauthPopup',
        `width=${width},height=${height},left=${left},top=${top},scrollbars=yes,resizable=yes`
      );

      if (!popup) {
        // Popup blocked by browser — fall back to full-page redirect
        window.location.href = url;
        return;
      }

      popupRef.current = popup;
      popup.focus();

      if (pollTimerRef.current) clearInterval(pollTimerRef.current);
      pollTimerRef.current = setInterval(() => {
        if (!popupRef.current || popupRef.current.closed) {
          cleanupPopup();
        }
      }, 400);
    } catch (err: any) {
      const msg = err?.message || `Unable to start ${PROVIDER_LABELS[provider]} login.`;
      onError?.(msg);
      showToast(msg, 'error');
      cleanupPopup();
    }
  };

  return { redirectingProvider, handleSocialLogin };
}
