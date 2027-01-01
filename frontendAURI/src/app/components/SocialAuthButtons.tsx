import React from 'react';

interface SocialAuthButtonsProps {
  mode: 'login' | 'register';
  redirectingProvider: 'google' | 'facebook' | 'linkedin' | null;
  onSocialLogin: (provider: 'google' | 'facebook' | 'linkedin') => void;
}

/**
 * Shared social login button row with crisp SVG brand icons for Facebook, Google, and LinkedIn.
 */
export default function SocialAuthButtons({
  mode,
  redirectingProvider,
  onSocialLogin,
}: SocialAuthButtonsProps) {
  const actionLabel = mode === 'login' ? 'Sign in with' : 'Continue with';
  const env = (import.meta as any).env || {};
  const isConfigured = (value?: string) => {
    const normalized = String(value || '').trim();
    return normalized.length > 0 &&
      !/^(your_|placeholder|changeme|example|xxx)/i.test(normalized) &&
      !/not[_ -]?set/i.test(normalized);
  };
  const facebookConfigured = isConfigured(env.VITE_FACEBOOK_APP_ID);
  const linkedinConfigured = isConfigured(env.VITE_LINKEDIN_CLIENT_ID);

  if (redirectingProvider) {
    return (
      <div className="flex flex-col items-center justify-center py-2.5 space-y-2 mb-4 bg-[#FAF8F5] border border-[#E7E2DA] rounded-xl">
        <div className="w-5 h-5 border-2 border-[#D95D24] border-t-transparent rounded-full animate-spin" />
        <span className="text-xs font-semibold text-[#111625] animate-pulse">
          {redirectingProvider === 'google' && 'Redirecting to Google...'}
          {redirectingProvider === 'facebook' && 'Redirecting to Facebook...'}
          {redirectingProvider === 'linkedin' && 'Redirecting to LinkedIn...'}
        </span>
      </div>
    );
  }

  return (
    <div className="mb-5">
      {/* Google */}
      <button
        type="button"
        title={`${actionLabel} Google`}
        aria-label={`${actionLabel} Google`}
        onClick={() => onSocialLogin('google')}
        disabled={!!redirectingProvider}
        className="w-full h-11 rounded-xl border border-[#E7E2DA] bg-white hover:bg-[#FAF8F5] hover:border-[#D95D24]/60 flex items-center justify-center gap-3 transition-all shadow-xs disabled:opacity-50"
      >
        <svg viewBox="0 0 24 24" className="w-5 h-5" aria-hidden="true">
          <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
          <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
          <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" />
          <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" />
        </svg>
        <span className="text-sm font-semibold text-[#111625]">{actionLabel} Google</span>
      </button>

      {(facebookConfigured || linkedinConfigured) && (
        <div className="flex items-center justify-center gap-4 mt-3">
          {facebookConfigured && (
            <button type="button" title={`${actionLabel} Facebook`} aria-label={`${actionLabel} Facebook`}
              onClick={() => onSocialLogin('facebook')} disabled={!!redirectingProvider}
              className="w-11 h-11 rounded-full border border-[#E7E2DA] bg-[#FAF8F5]/60 hover:bg-white hover:border-[#D95D24]/60 flex items-center justify-center transition-all shadow-xs disabled:opacity-50">
              <svg viewBox="0 0 24 24" className="w-5 h-5" aria-hidden="true">
                <path fill="#1877F2" d="M24 12.073C24 5.405 18.627 0 12 0S0 5.405 0 12.073C0 18.1 4.388 23.094 10.125 24v-8.437H7.078v-3.49h3.047V9.41c0-3.025 1.792-4.697 4.533-4.697 1.312 0 2.686.236 2.686.236v2.971H15.83c-1.491 0-1.956.93-1.956 1.886v2.267h3.328l-.532 3.49h-2.796V24C19.612 23.094 24 18.1 24 12.073z" />
              </svg>
            </button>
          )}
          {linkedinConfigured && (
            <button type="button" title={`${actionLabel} LinkedIn`} aria-label={`${actionLabel} LinkedIn`}
              onClick={() => onSocialLogin('linkedin')} disabled={!!redirectingProvider}
              className="w-11 h-11 rounded-full border border-[#E7E2DA] bg-[#FAF8F5]/60 hover:bg-white hover:border-[#D95D24]/60 flex items-center justify-center transition-all shadow-xs disabled:opacity-50">
              <svg viewBox="0 0 24 24" className="w-5 h-5" aria-hidden="true">
                <path fill="#0A66C2" d="M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433a2.062 2.062 0 01-2.063-2.065 2.064 2.064 0 112.063 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z" />
              </svg>
            </button>
          )}
        </div>
      )}
    </div>
  );
}
