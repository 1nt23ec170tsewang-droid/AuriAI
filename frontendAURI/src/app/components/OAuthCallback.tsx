import React, { useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useToast } from '../context/ToastContext';
import AuriSplashScreen from './AuriSplashScreen';
import { API_BASE } from '../utils/config';
import { saveAuthSession } from '../utils/pwaAuth';

export default function OAuthCallback() {
  const navigate = useNavigate();
  const location = useLocation();
  const { showToast } = useToast();
  
  // Find which provider it is based on the URL path
  const provider = location.pathname.split('/').pop() || ''; // 'google' | 'facebook' | 'linkedin'
  
  useEffect(() => {
    const searchParams = new URLSearchParams(location.search);
    const code = searchParams.get('code');
    const error = searchParams.get('error');
    const isPopup = !!(window.opener && !window.opener.closed);

    const finishWithError = (message: string) => {
      if (isPopup) {
        window.opener.postMessage(
          { type: 'AURI_OAUTH_RESULT', success: false, error: message },
          window.location.origin
        );
        window.close();
        return;
      }
      showToast(message, 'error');
      navigate('/login', { replace: true });
    };

    if (error) {
      console.error(`${provider} OAuth error:`, error);
      finishWithError('Permission denied. Try again.');
      return;
    }

    if (!code) {
      finishWithError('Login failed. Please retry.');
      return;
    }

    // Call backend to exchange code for token
    const exchangeCode = async () => {
      try {
        const res = await fetch(`${API_BASE}/api/auth/${provider}/callback`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({
            code,
            redirectUri: `${window.location.origin}/auth/callback/${provider}`
          })
        });

        if (!res.ok) {
          throw new Error('Code exchange failed');
        }

        const data = await res.json();
        if (data.accessToken && data.user) {
          const expiry = Date.now() + 90 * 24 * 60 * 60 * 1000; // 90 days
          const backupRefreshToken = data.refreshToken || `mock_rtr_${Date.now()}`;
          
          await saveAuthSession(data.accessToken, backupRefreshToken, data.user, expiry);

          if (isPopup) {
            window.opener.postMessage(
              { type: 'AURI_OAUTH_RESULT', success: true, user: data.user },
              window.location.origin
            );
            window.close();
            return;
          }

          showToast('Login successful!', 'success');
          window.location.href = '/dashboard';
        } else {
          throw new Error('No token returned');
        }
      } catch (err) {
        console.error(`${provider} callback error:`, err);
        finishWithError('Login failed. Please retry.');
      }
    };

    exchangeCode();
  }, [location, provider, navigate, showToast]);

  return <AuriSplashScreen />;
}
