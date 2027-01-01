import { useState, useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { Mail, Lock, Eye, EyeOff, ShieldCheck, ArrowLeft, KeyRound } from 'lucide-react';
import { API_BASE } from '../utils/config';
import AuriLogo from './AuriLogo';
import SocialAuthButtons from './SocialAuthButtons';
import { useOAuthLogin } from '../utils/useOAuthLogin';

export default function Login() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const { redirectingProvider, handleSocialLogin } = useOAuthLogin(setError);

  // Gmail prompt state
  const [showGmailPrompt, setShowGmailPrompt] = useState(false);
  const [pendingEmail, setPendingEmail] = useState('');
  const [connectingGmail, setConnectingGmail] = useState(false);

  // Email verification state
  const [isVerifying, setIsVerifying] = useState(false);
  const [verificationCode, setVerificationCode] = useState('');
  const [resendCooldown, setResendCooldown] = useState(0);
  const [verificationError, setVerificationError] = useState('');

  // Forgot password state
  const [forgotMode, setForgotMode] = useState<boolean>(() => new URLSearchParams(window.location.search).get('forgot') === '1');
  const [forgotEmail, setForgotEmail] = useState('');
  const [forgotSuccess, setForgotSuccess] = useState(false);
  const [forgotCooldown, setForgotCooldown] = useState(0);

  const { user, login, verifyEmail, resendVerification, forgotPassword, loginWithProvider } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    if (user) {
      navigate('/dashboard', { replace: true });
    }
  }, [user, navigate]);

  useEffect(() => {
    fetch(`${API_BASE}/health`).catch(() => {});
  }, []);

  useEffect(() => {
    if (resendCooldown > 0) {
      const timer = setTimeout(() => setResendCooldown(resendCooldown - 1), 1000);
      return () => clearTimeout(timer);
    }
  }, [resendCooldown]);

  useEffect(() => {
    if (forgotCooldown > 0) {
      const timer = setTimeout(() => setForgotCooldown(c => c - 1), 1000);
      return () => clearTimeout(timer);
    }
  }, [forgotCooldown]);

  const handleConnectGmail = async () => {
    try {
      const res = await fetch(`${API_BASE}/api/gmail/auth`);
      const data = await res.json();
      if (!res.ok || !data.url) throw new Error(data.message || 'Unable to start Gmail OAuth.');
      window.location.href = data.url;
    } catch (err: any) {
      setError(err.message || 'Unable to start Gmail OAuth.');
    }
  };

  const getFirebaseErrorMessage = (code: string, fallback: string) => {
    switch (code) {
      case 'auth/user-not-found':
        return 'No account found with this email.';
      case 'auth/wrong-password':
        return 'Incorrect password.';
      case 'auth/invalid-credential':
        return 'Invalid email or password.';
      case 'auth/too-many-requests':
        return 'Too many attempts. Please try again later.';
      case 'auth/email-not-verified':
        return 'Please verify your email before logging in.';
      default:
        return fallback;
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    if (!email || !password) {
      setError('Please fill in all fields');
      setLoading(false);
      return;
    }
    const result = await login(email, password);
    if (result.success) {
      setLoading(false);
      handlePostLoginRedirect(email);
    } else if (result.unverified) {
      setLoading(false);
      setPendingEmail(email);
      setIsVerifying(true);
    } else {
      setLoading(false);
      const friendlyMsg = getFirebaseErrorMessage(result.error || '', result.error || 'Invalid email or password');
      setError(friendlyMsg);
    }
  };

  const handleVerificationSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setVerificationError('');
    setLoading(true);
    if (verificationCode.length !== 6) {
      setVerificationError('Verification code must be exactly 6 digits.');
      setLoading(false);
      return;
    }
    const result = await verifyEmail(pendingEmail || email, verificationCode);
    if (result.success) {
      setLoading(false);
      setIsVerifying(false);
      handlePostLoginRedirect(pendingEmail || email);
    } else {
      setLoading(false);
      setVerificationError(result.error || 'Invalid or expired verification code.');
    }
  };

  const handleResendCode = async () => {
    if (resendCooldown > 0) return;
    setVerificationError('');
    const targetEmail = pendingEmail || email;
    const res = await resendVerification(targetEmail);
    if (res.success) {
      setResendCooldown(60);
    } else {
      setVerificationError(res.error || 'Failed to resend verification code.');
    }
  };

  const handleForgotSubmit = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (forgotCooldown > 0) return;
    setError('');
    setLoading(true);
    if (!forgotEmail) {
      setError('Email is required.');
      setLoading(false);
      return;
    }
    const res = await forgotPassword(forgotEmail);
    if (res.success) {
      setForgotSuccess(true);
      setForgotCooldown(60);
    } else {
      setError(res.error || 'Failed to send password reset email.');
    }
    setLoading(false);
  };

  const handlePostLoginRedirect = (userEmail: string) => {
    if (userEmail.toLowerCase().endsWith('@gmail.com')) {
      const token = localStorage.getItem('authToken');
      fetch(`${API_BASE}/api/gmail/status?email=${encodeURIComponent(userEmail)}`, {
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {})
        },
      })
        .then(async (statusRes) => {
          if (statusRes.ok) {
            const statusData = await statusRes.json();
            if (!statusData.connected) {
              setPendingEmail(userEmail);
              setShowGmailPrompt(true);
              return;
            }
          }
          navigate('/dashboard');
        })
        .catch(() => navigate('/dashboard'));
    } else {
      navigate('/dashboard');
    }
  };

  // ── Overlay modals (verification, forgot, gmail prompt) ─────────────────────
  const renderOverlay = () => {
    if (isVerifying) {
      return (
        <div className="fixed inset-0 bg-black/70 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl shadow-2xl p-8 max-w-sm w-full">
            <div className="flex flex-col items-center mb-6">
              <div className="w-14 h-14 bg-[#FFF3EC] rounded-xl flex items-center justify-center text-[#D95D24] mb-4">
                <ShieldCheck className="w-8 h-8" />
              </div>
              <h2 className="text-xl font-bold text-[#111625]">Verify Your Email</h2>
              <div className="bg-[#FAF8F5] border border-[#E7E2DA] rounded-xl p-4 mt-4 mb-2">
                <p className="text-[#111625] font-semibold text-sm mb-1">Check your inbox</p>
                <p className="text-slate-600 text-xs leading-relaxed">
                  We sent a 6-digit code to <span className="font-bold">{pendingEmail || email}</span>. 
                  It may take 1-2 minutes to arrive. Please check your spam or junk folder if you don't see it.
                </p>
              </div>
            </div>
            <form onSubmit={handleVerificationSubmit} className="space-y-4">
              {verificationError && (
                <div className="bg-red-50 border border-red-200 text-red-600 p-3 rounded-xl text-sm text-center">{verificationError}</div>
              )}
              <input
                type="text"
                maxLength={6}
                value={verificationCode}
                onChange={(e) => setVerificationCode(e.target.value.replace(/\D/g, ''))}
                placeholder="123456"
                className="w-full text-center tracking-[0.5em] text-xl py-3 border border-[#E7E2DA] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#D95D24] focus:border-transparent"
                required
              />
              <button type="submit" disabled={loading || verificationCode.length !== 6}
                className="w-full py-3 bg-[#D95D24] hover:bg-[#C24E1B] text-white rounded-xl font-bold transition-all disabled:opacity-50 disabled:cursor-not-allowed">
                {loading ? 'Verifying...' : 'Verify & Sign In'}
              </button>
              <div className="text-center">
                <button type="button" onClick={handleResendCode} disabled={resendCooldown > 0}
                  className={`text-sm ${resendCooldown > 0 ? 'text-slate-400 cursor-not-allowed' : 'text-[#D95D24] hover:text-[#B84A18] font-semibold'}`}>
                  {resendCooldown > 0 ? `Resend code in ${resendCooldown}s` : 'Resend Code'}
                </button>
              </div>
              <button type="button" onClick={() => setIsVerifying(false)}
                className="w-full flex items-center justify-center gap-1 text-xs text-slate-400 hover:text-slate-600">
                <ArrowLeft className="w-3 h-3" /> Back to Login
              </button>
            </form>
          </div>
        </div>
      );
    }
    if (forgotMode) {
      return (
        <div className="fixed inset-0 bg-black/70 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-[#FAF8F5] rounded-2xl shadow-2xl border border-[#E7E2DA] p-8 max-w-sm w-full">
            <div className="flex flex-col items-center mb-6">
              <div className="mb-3">
                <AuriLogo size={44} variant="light" />
              </div>
              <h2 className="text-xl font-bold text-[#111625]">Forgot Password</h2>
              <p className="text-slate-500 text-sm mt-1 text-center">Enter your email address to receive a password reset link.</p>
            </div>
            {forgotSuccess ? (
              <div className="space-y-4 text-center">
                <div className="bg-white border border-[#E7E2DA] text-[#111625] p-4 rounded-xl text-sm leading-relaxed">
                  If an account exists for that email, we&apos;ve sent a password reset link. Please check your inbox and spam folder.
                </div>
                <button
                  type="button"
                  onClick={() => handleForgotSubmit()}
                  disabled={forgotCooldown > 0 || loading}
                  className="w-full py-2.5 bg-white border border-[#E7E2DA] text-[#111625] hover:border-[#D95D24]/60 rounded-xl font-semibold text-sm transition-all disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {forgotCooldown > 0 ? `Resend link in ${forgotCooldown}s` : 'Resend Reset Link'}
                </button>
                <button
                  onClick={() => { setForgotMode(false); setForgotSuccess(false); setError(''); }}
                  className="w-full py-3 bg-[#111625] hover:bg-[#1E263D] text-white rounded-full font-bold text-sm transition-all"
                >
                  Return to Sign In
                </button>
              </div>
            ) : (
              <form onSubmit={handleForgotSubmit} className="space-y-4">
                {error && <div className="bg-red-50 border border-red-200 text-red-600 p-3 rounded-xl text-sm text-center">{error}</div>}
                <div className="relative">
                  <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                  <input type="email" value={forgotEmail} onChange={(e) => setForgotEmail(e.target.value)}
                    placeholder="you@example.com"
                    className="w-full pl-10 pr-4 py-2.5 bg-white border border-[#E7E2DA] rounded-xl text-[#111625] focus:outline-none focus:ring-2 focus:ring-[#D95D24] focus:border-transparent text-sm" required />
                </div>
                <button type="submit" disabled={loading || !forgotEmail}
                  className="w-full py-3 bg-[#D95D24] hover:bg-[#C24E1B] text-white rounded-full font-bold transition-all disabled:opacity-50 flex items-center justify-center gap-2 text-sm shadow-lg shadow-[#D95D24]/25">
                  {loading ? (
                    <>
                      <div className="w-4 h-4 border-2 border-t-transparent border-white rounded-full animate-spin" />
                      Sending...
                    </>
                  ) : 'Send Reset Link'}
                </button>
                <button type="button" onClick={() => setForgotMode(false)}
                  className="w-full flex items-center justify-center gap-1 text-xs text-slate-500 hover:text-[#111625]">
                  <ArrowLeft className="w-3 h-3" /> Back to Sign In
                </button>
              </form>
            )}
          </div>
        </div>
      );
    }
    return null;
  };

  return (
    <div className="min-h-screen bg-[#FAF8F5] flex items-center justify-center p-4 font-sans">
      {renderOverlay()}

      {/* Main Card */}
      <div className="w-full max-w-4xl bg-white rounded-3xl shadow-[0_20px_60px_-15px_rgba(17,22,37,0.08)] border border-[#E7E2DA]/80 overflow-hidden flex min-h-[580px]">

        {/* ── LEFT: Form Panel ─────────────────────────────── */}
        <div className="flex-1 flex flex-col justify-center px-8 sm:px-10 py-10">
          <div className="max-w-sm mx-auto w-full">
            {/* Auri Brand Header */}
            <div className="flex items-center gap-3 mb-6">
              <AuriLogo size={42} variant="light" />
              <div>
                <p className="text-base font-bold text-[#111625] leading-tight tracking-tight">Auri</p>
                <p className="text-[11px] font-medium uppercase tracking-[0.16em] text-[#D95D24]">AI Chief of Staff</p>
              </div>
            </div>

            <h1 className="text-3xl font-extrabold text-[#111625] mb-1 tracking-tight">Sign In</h1>
            <p className="text-sm text-slate-500 mb-6">Welcome back! Please sign in to continue.</p>

            {/* Social Buttons */}
            <SocialAuthButtons
              mode="login"
              redirectingProvider={redirectingProvider}
              onSocialLogin={handleSocialLogin}
            />

            <div className="flex items-center gap-3 mb-5">
              <div className="flex-1 h-px bg-[#E7E2DA]" />
              <span className="text-xs text-slate-400 font-medium">or use your account</span>
              <div className="flex-1 h-px bg-[#E7E2DA]" />
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              {error && (
                <div className="bg-red-50 border border-red-200 text-red-600 p-3 rounded-xl text-sm text-center">{error}</div>
              )}

              {/* Email */}
              <div className="relative">
                <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                <input type="email" value={email} onChange={(e) => setEmail(e.target.value)}
                  placeholder="Email Address"
                  className="w-full pl-10 pr-4 py-3 bg-[#FAF8F5] border border-[#E7E2DA] rounded-xl text-[#111625] placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-[#D95D24] focus:border-transparent text-sm transition-all"
                  required />
              </div>

              {/* Password */}
              <div className="relative">
                <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                <input type={showPassword ? 'text' : 'password'} value={password} onChange={(e) => setPassword(e.target.value)}
                  placeholder="Password"
                  className="w-full pl-10 pr-10 py-3 bg-[#FAF8F5] border border-[#E7E2DA] rounded-xl text-[#111625] placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-[#D95D24] focus:border-transparent text-sm transition-all"
                  required />
                <button type="button" onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600">
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>

              <div className="text-right">
                <button type="button" onClick={() => setForgotMode(true)}
                  className="text-xs text-[#D95D24] hover:text-[#B84A18] font-semibold">
                  Forgot your password?
                </button>
              </div>

              <button type="submit" disabled={loading}
                className="w-full py-3 bg-[#D95D24] hover:bg-[#C24E1B] text-white rounded-full font-bold tracking-widest text-sm transition-all shadow-lg shadow-[#D95D24]/25 disabled:opacity-60 disabled:cursor-not-allowed active:scale-[0.98]">
                {loading ? (
                  <span className="flex items-center justify-center gap-2">
                    <div className="w-4 h-4 border-2 border-t-transparent border-white rounded-full animate-spin" />
                    Signing in...
                  </span>
                ) : 'SIGN IN'}
              </button>
            </form>

            <p className="mt-6 text-center text-sm text-slate-500 md:hidden">
              Don't have an account?{' '}
              <Link to="/register" className="text-[#D95D24] hover:text-[#B84A18] font-semibold">Sign Up</Link>
            </p>
          </div>
        </div>

        {/* ── RIGHT: Accent Panel (hidden on mobile) ───────── */}
        <div className="hidden md:flex w-80 flex-col items-center justify-center bg-[#111625] px-10 py-12 text-white text-center relative overflow-hidden">
          {/* Subtle warm radial glow */}
          <div className="absolute -top-16 -right-16 w-56 h-56 bg-[#D95D24]/15 rounded-full blur-2xl pointer-events-none" />
          <div className="absolute -bottom-16 -left-16 w-48 h-48 bg-[#D95D24]/10 rounded-full blur-2xl pointer-events-none" />

          <div className="relative z-10">
            <h2 className="text-3xl font-extrabold mb-4 tracking-tight">Hello,<br />Friend!</h2>
            <p className="text-sm text-slate-300 leading-relaxed mb-8">
              Enter your personal details and start your journey with us today.
            </p>
            <Link to="/register"
              className="inline-block px-10 py-3 border-2 border-white/80 text-white rounded-full font-bold tracking-widest text-sm hover:bg-[#D95D24] hover:border-[#D95D24] hover:text-white transition-all duration-200">
              SIGN UP
            </Link>
          </div>
        </div>
      </div>

      {/* Gmail Permission Prompt Modal */}
      {showGmailPrompt && (
        <div className="fixed inset-0 bg-black/70 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl shadow-2xl p-8 max-w-md w-full">
            <div className="flex justify-center mb-4">
              <div className="w-14 h-14 bg-[#FFF3EC] rounded-xl flex items-center justify-center text-[#D95D24]">
                <Mail className="w-7 h-7" />
              </div>
            </div>
            <h2 className="text-2xl font-bold text-center text-[#111625] mb-2">Connect Gmail?</h2>
            <p className="text-center text-slate-500 text-sm mb-6 leading-relaxed">
              Would you like to give Auri access to read and manage your Gmail inbox directly within the app?
              <br /><br />
              <span className="text-xs text-slate-400">You will be redirected to Google to grant permission.</span>
            </p>
            <div className="flex gap-3">
              <button onClick={() => navigate('/dashboard')}
                className="flex-1 px-4 py-2.5 bg-[#FAF8F5] text-[#111625] border border-[#E7E2DA] rounded-xl hover:bg-slate-100 transition font-bold text-sm">
                Skip for now
              </button>
              <button onClick={handleConnectGmail} disabled={connectingGmail}
                className="flex-1 px-4 py-2.5 bg-[#D95D24] text-white rounded-xl hover:bg-[#C24E1B] transition font-bold text-sm disabled:opacity-60">
                {connectingGmail ? 'Redirecting…' : 'Yes, Connect'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
