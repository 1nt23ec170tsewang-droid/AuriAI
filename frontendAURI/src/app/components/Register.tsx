import { useState, useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { Mail, Lock, User, Eye, EyeOff, ShieldCheck, ArrowLeft, Check, X } from 'lucide-react';
import { API_BASE } from '../utils/config';
import AuriLogo from './AuriLogo';
import SocialAuthButtons from './SocialAuthButtons';
import { useOAuthLogin } from '../utils/useOAuthLogin';

export default function Register() {
  const [step, setStep] = useState(1);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [company, setCompany] = useState('');
  const [role, setRole] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [agreedToTerms, setAgreedToTerms] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const { redirectingProvider, handleSocialLogin } = useOAuthLogin(setError);

  // Gmail prompt state
  const [showGmailPrompt, setShowGmailPrompt] = useState(false);
  const [pendingEmail, setPendingEmail] = useState('');
  const [connectingGmail, setConnectingGmail] = useState(false);

  // Email verification state
  const [isVerifying, setIsVerifying] = useState(false);
  const [isAwaitingVerification, setIsAwaitingVerification] = useState(false);
  const [verificationCode, setVerificationCode] = useState('');
  const [resendCooldown, setResendCooldown] = useState(0);
  const [verificationError, setVerificationError] = useState('');

  const { user, register, verifyEmail, resendVerification, loginWithProvider } = useAuth();
  const navigate = useNavigate();

  // Password criteria
  const hasMinLength = password.length >= 8;
  const hasUppercase = /[A-Z]/.test(password);
  const hasNumber = /[0-9]/.test(password);
  const hasSpecialChar = /[!@#$%^&*(),.?":{}|<>]/.test(password);
  const passwordsMatch = password === confirmPassword && password !== '';
  const isPasswordValid = hasMinLength && hasUppercase && hasNumber && hasSpecialChar;

  const step1Valid = name.trim() && email.trim() && email.includes('@');
  const step2Valid = isPasswordValid && passwordsMatch && agreedToTerms;

  useEffect(() => {
    if (user) navigate('/dashboard', { replace: true });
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

  const handleStep1Next = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!step1Valid) { setError('Please fill in your name and a valid email.'); return; }
    setStep(2);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!step2Valid) return;
    setLoading(true);
    const result = await register(name, email, password);
    if (result.success) {
      setLoading(false);
      setPendingEmail(email);
      setIsAwaitingVerification(true);
    } else if (result.unverified) {
      setLoading(false);
      setPendingEmail(email);
      setIsAwaitingVerification(true);
    } else {
      setLoading(false);
      setError(result.error || 'Registration failed.');
    }
  };

  const handleVerificationSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setVerificationError('');
    setLoading(true);
    if (verificationCode.length !== 6) {
      setVerificationError('Code must be exactly 6 digits.');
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
      setVerificationError(result.error || 'Invalid or expired code.');
    }
  };

  const handleResendCode = async () => {
    if (resendCooldown > 0) return;
    setVerificationError('');
    const res = await resendVerification(pendingEmail || email);
    if (res.success) setResendCooldown(60);
    else setVerificationError(res.error || 'Failed to resend.');
  };

  const handlePostLoginRedirect = (userEmail: string) => {
    if (userEmail && userEmail.toLowerCase().endsWith('@gmail.com')) {
      const token = localStorage.getItem('authToken');
      fetch(`${API_BASE}/api/gmail/status?email=${encodeURIComponent(userEmail)}`, {
        headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      })
        .then(async (statusRes) => {
          if (statusRes.ok) {
            const statusData = await statusRes.json();
            if (!statusData.connected) { setPendingEmail(userEmail); setShowGmailPrompt(true); return; }
          }
          navigate('/dashboard');
        })
        .catch(() => navigate('/dashboard'));
    } else {
      navigate('/dashboard');
    }
  };

  const CriteriaRow = ({ met, label }: { met: boolean; label: string }) => (
    <div className="flex items-center gap-2">
      {met ? <Check className="w-3.5 h-3.5 text-green-500 flex-shrink-0" /> : <X className="w-3.5 h-3.5 text-slate-300 flex-shrink-0" />}
      <span className={`text-xs ${met ? 'text-green-600' : 'text-slate-400'}`}>{label}</span>
    </div>
  );

  const renderOverlay = () => {
    if (isVerifying) {
      return (
        <div className="fixed inset-0 bg-black/70 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl shadow-2xl p-8 max-w-sm w-full">
            <div className="flex flex-col items-center mb-6">
              <div className="w-14 h-14 bg-[#FFF3EC] rounded-xl flex items-center justify-center text-[#D95D24] mb-4"><ShieldCheck className="w-8 h-8" /></div>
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
              {verificationError && <div className="bg-red-50 border border-red-200 text-red-600 p-3 rounded-xl text-sm text-center">{verificationError}</div>}
              <input type="text" maxLength={6} value={verificationCode} onChange={(e) => setVerificationCode(e.target.value.replace(/\D/g, ''))}
                placeholder="123456" className="w-full text-center tracking-[0.5em] text-xl py-3 border border-[#E7E2DA] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#D95D24]" required />
              <button type="submit" disabled={loading || verificationCode.length !== 6}
                className="w-full py-3 bg-[#D95D24] hover:bg-[#C24E1B] text-white rounded-xl font-bold transition-all disabled:opacity-50">
                {loading ? 'Verifying...' : 'Verify & Sign In'}
              </button>
              <div className="text-center">
                <button type="button" onClick={handleResendCode} disabled={resendCooldown > 0}
                  className={`text-sm ${resendCooldown > 0 ? 'text-slate-400 cursor-not-allowed' : 'text-[#D95D24] font-semibold'}`}>
                  {resendCooldown > 0 ? `Resend in ${resendCooldown}s` : 'Resend Code'}
                </button>
              </div>
              <button type="button" onClick={() => setIsVerifying(false)}
                className="w-full flex items-center justify-center gap-1 text-xs text-slate-400 hover:text-slate-600">
                <ArrowLeft className="w-3 h-3" /> Back to Register
              </button>
            </form>
          </div>
        </div>
      );
    }
    return null;
  };

  return (
    <div className="min-h-screen bg-[#FAF8F5] flex items-center justify-center p-4 font-sans">
      {renderOverlay()}

      <div className="w-full max-w-4xl bg-white rounded-3xl shadow-[0_20px_60px_-15px_rgba(17,22,37,0.08)] border border-[#E7E2DA]/80 overflow-hidden flex min-h-[580px]">

        {/* ── LEFT: Accent Panel (hidden on mobile) ─── */}
        <div className="hidden md:flex w-80 flex-col items-center justify-center bg-[#111625] px-10 py-12 text-white text-center relative overflow-hidden">
          <div className="absolute -top-16 -right-16 w-56 h-56 bg-[#D95D24]/15 rounded-full blur-2xl pointer-events-none" />
          <div className="absolute -bottom-16 -left-16 w-48 h-48 bg-[#D95D24]/10 rounded-full blur-2xl pointer-events-none" />
          <div className="relative z-10">
            <h2 className="text-3xl font-extrabold mb-4 tracking-tight">Welcome<br />Back!</h2>
            <p className="text-sm text-slate-300 leading-relaxed mb-8">
              Already have an account? Sign in to continue your journey with us.
            </p>
            <Link to="/login"
              className="inline-block px-10 py-3 border-2 border-white/80 text-white rounded-full font-bold tracking-widest text-sm hover:bg-[#D95D24] hover:border-[#D95D24] hover:text-white transition-all duration-200">
              SIGN IN
            </Link>
          </div>
        </div>

        {/* ── RIGHT: Form Panel ──────────────────────── */}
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
            {isAwaitingVerification ? (
              <div className="space-y-6 animate-fade-in">
                <div className="flex flex-col items-center text-center">
                  <div className="w-16 h-16 bg-orange-100 rounded-2xl flex items-center justify-center text-orange-600 mb-4 shadow-md shadow-orange-100/40">
                    <Mail className="w-8 h-8" />
                  </div>
                  <h2 className="text-2xl font-bold text-slate-800 tracking-tight font-sans">Verify your email</h2>
                  <p className="text-xs text-slate-500 mt-2">
                    We sent a verification link to:
                  </p>
                  <p className="text-sm font-semibold text-[#111625] mt-1 break-all bg-[#FAF8F5] px-4 py-2.5 rounded-xl border border-[#E7E2DA]">
                    {pendingEmail || email}
                  </p>
                </div>

                <div className="bg-slate-50 border border-slate-200 rounded-2xl p-5 space-y-4">
                  <div className="flex gap-3">
                    <span className="text-lg">✉️</span>
                    <div>
                      <p className="text-xs font-bold text-slate-800">Check your Inbox</p>
                      <p className="text-[11px] text-slate-500 leading-relaxed mt-0.5">
                        Look for an email sent from <span className="font-mono bg-slate-100 px-1 rounded text-orange-600 font-semibold">noreply@[project].firebaseapp.com</span>.
                      </p>
                    </div>
                  </div>

                  <div className="flex gap-3">
                    <span className="text-lg">📂</span>
                    <div>
                      <p className="text-xs font-bold text-slate-800">Spam & Promotions</p>
                      <p className="text-[11px] text-slate-500 leading-relaxed mt-0.5">
                        Sometimes notifications land in the **Spam** folder or **Promotions** tab. Mark it as "Not Spam" for future delivery.
                      </p>
                    </div>
                  </div>

                  <div className="flex gap-3">
                    <span className="text-lg">⏱️</span>
                    <div>
                      <p className="text-xs font-bold text-slate-800">Delivery Time</p>
                      <p className="text-[11px] text-slate-500 leading-relaxed mt-0.5">
                        Verification emails are dispatched instantly but may take 2-5 minutes depending on your email provider.
                      </p>
                    </div>
                  </div>
                </div>

                {verificationError && (
                  <div className="bg-red-50 border border-red-200 text-red-600 p-3 rounded-xl text-xs text-center font-medium">
                    {verificationError}
                  </div>
                )}

                <div className="space-y-3 pt-2">
                  <button
                    type="button"
                    onClick={handleResendCode}
                    disabled={resendCooldown > 0}
                    className="w-full py-3 bg-[#D95D24] hover:bg-[#C24E1B] text-white rounded-full font-bold tracking-widest text-[11px] transition-all shadow-lg shadow-[#D95D24]/25 disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
                  >
                    {resendCooldown > 0 ? (
                      `RESEND IN ${resendCooldown}S`
                    ) : (
                      <>
                        <ShieldCheck className="w-4 h-4" />
                        RESEND VERIFICATION LINK
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => handlePostLoginRedirect(pendingEmail || email)}
                    className="w-full py-3 bg-white border-2 border-slate-200 hover:border-slate-300 text-slate-700 rounded-full font-bold tracking-widest text-[11px] transition-all flex items-center justify-center gap-1.5"
                  >
                    CONTINUE TO DASHBOARD
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setIsAwaitingVerification(false);
                      setStep(1);
                    }}
                    className="w-full text-[11px] text-slate-400 hover:text-slate-600 transition-colors font-semibold text-center block pt-1"
                  >
                    Change email address
                  </button>
                </div>
              </div>
            ) : (
              <>
                <div className="flex items-center gap-2 mb-1">
                  <h1 className="text-3xl font-extrabold text-[#111625] tracking-tight">Create Account</h1>
                </div>

                {/* Step indicator */}
                <div className="flex items-center gap-2 mb-6">
                  <div className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold transition-all ${
                    step >= 1 ? 'bg-[#111625] text-white' : 'bg-[#E7E2DA] text-slate-400'
                  }`}>1</div>
                  <div className={`flex-1 h-0.5 transition-all ${step >= 2 ? 'bg-[#D95D24]' : 'bg-[#E7E2DA]'}`} />
                  <div className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold transition-all ${
                    step >= 2 ? 'bg-[#111625] text-white' : 'bg-[#E7E2DA] text-slate-500'
                  }`}>2</div>
                  <span className="text-xs text-slate-400 ml-1">Step {step} of 2</span>
                </div>

                {step === 1 ? (
                  <form onSubmit={handleStep1Next} className="space-y-4">
                    {error && <div className="bg-red-50 border border-red-200 text-red-600 p-3 rounded-xl text-sm text-center">{error}</div>}

                    {/* Social row */}
                    <SocialAuthButtons
                      mode="register"
                      redirectingProvider={redirectingProvider}
                      onSocialLogin={handleSocialLogin}
                    />

                    <div className="flex items-center gap-3">
                      <div className="flex-1 h-px bg-[#E7E2DA]" />
                      <span className="text-xs text-slate-400">or use your email for registration</span>
                      <div className="flex-1 h-px bg-[#E7E2DA]" />
                    </div>

                    {/* Name */}
                    <div className="relative">
                      <User className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                      <input type="text" value={name} onChange={(e) => setName(e.target.value)} placeholder="Full Name"
                        className="w-full pl-10 pr-4 py-3 bg-[#FAF8F5] border border-[#E7E2DA] rounded-xl text-[#111625] placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-[#D95D24] focus:border-transparent text-sm" required />
                    </div>

                    {/* Email */}
                    <div className="relative">
                      <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                      <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Work Email"
                        className="w-full pl-10 pr-4 py-3 bg-[#FAF8F5] border border-[#E7E2DA] rounded-xl text-[#111625] placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-[#D95D24] focus:border-transparent text-sm" required />
                    </div>

                    {/* Company (optional) */}
                    <div className="relative">
                      <input type="text" value={company} onChange={(e) => setCompany(e.target.value)} placeholder="Company Name (optional)"
                        className="w-full px-4 py-3 bg-[#FAF8F5] border border-[#E7E2DA] rounded-xl text-[#111625] placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-[#D95D24] focus:border-transparent text-sm" />
                    </div>

                    {/* Role */}
                    <select value={role} onChange={(e) => setRole(e.target.value)}
                      className="w-full px-4 py-3 bg-[#FAF8F5] border border-[#E7E2DA] rounded-xl text-[#111625] focus:outline-none focus:ring-2 focus:ring-[#D95D24] focus:border-transparent text-sm">
                      <option value="">Your Role (optional)</option>
                      <option value="CEO">CEO</option>
                      <option value="Owner">Owner</option>
                      <option value="Executive">Executive</option>
                      <option value="Manager">Manager</option>
                      <option value="Other">Other</option>
                    </select>

                    <button type="submit"
                      className="w-full py-3 bg-[#D95D24] hover:bg-[#C24E1B] text-white rounded-full font-bold tracking-widest text-sm transition-all shadow-lg shadow-[#D95D24]/25 active:scale-[0.98]">
                      CONTINUE
                    </button>
                  </form>
                ) : (
                  <form onSubmit={handleSubmit} className="space-y-4">
                    {error && <div className="bg-red-50 border border-red-200 text-red-600 p-3 rounded-xl text-sm text-center">{error}</div>}

                    {/* Password */}
                    <div className="relative">
                      <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                      <input type={showPassword ? 'text' : 'password'} value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Password"
                        className="w-full pl-10 pr-10 py-3 bg-[#FAF8F5] border border-[#E7E2DA] rounded-xl text-[#111625] placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-[#D95D24] focus:border-transparent text-sm" required />
                      <button type="button" onClick={() => setShowPassword(!showPassword)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600">
                        {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>

                    {/* Confirm Password */}
                    <div className="relative">
                      <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                      <input type={showConfirmPassword ? 'text' : 'password'} value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} placeholder="Confirm Password"
                        className="w-full pl-10 pr-10 py-3 bg-[#FAF8F5] border border-[#E7E2DA] rounded-xl text-[#111625] placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-[#D95D24] focus:border-transparent text-sm" required />
                      <button type="button" onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600">
                        {showConfirmPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>

                    {/* Password criteria */}
                    {password.length > 0 && (
                      <div className="bg-[#FAF8F5] border border-[#E7E2DA] rounded-xl p-3 space-y-1.5">
                        <CriteriaRow met={hasMinLength} label="At least 8 characters" />
                        <CriteriaRow met={hasUppercase} label="One uppercase letter" />
                        <CriteriaRow met={hasNumber} label="One number" />
                        <CriteriaRow met={hasSpecialChar} label="One special character" />
                        <CriteriaRow met={passwordsMatch} label="Passwords match" />
                      </div>
                    )}

                    {/* Terms */}
                    <label className="flex items-start gap-2 cursor-pointer">
                      <input type="checkbox" checked={agreedToTerms} onChange={(e) => setAgreedToTerms(e.target.checked)}
                        className="mt-0.5 w-4 h-4 rounded border-[#E7E2DA] text-[#D95D24] focus:ring-[#D95D24] accent-[#D95D24]" />
                      <span className="text-xs text-slate-500 leading-relaxed">
                        I agree to the <span className="text-[#D95D24] font-semibold cursor-pointer hover:underline">Terms of Service</span> and <span className="text-[#D95D24] font-semibold cursor-pointer hover:underline">Privacy Policy</span>
                      </span>
                    </label>

                    <div className="flex gap-2">
                      <button type="button" onClick={() => setStep(1)}
                        className="px-4 py-3 border border-[#E7E2DA] text-[#111625] rounded-full font-bold text-sm hover:border-[#D95D24]/60 transition-all">
                        <ArrowLeft className="w-4 h-4" />
                      </button>
                      <button type="submit" disabled={!step2Valid || loading}
                        className="flex-1 py-3 bg-[#D95D24] hover:bg-[#C24E1B] text-white rounded-full font-bold tracking-widest text-sm transition-all shadow-lg shadow-[#D95D24]/25 disabled:opacity-50 disabled:cursor-not-allowed active:scale-[0.98]">
                        {loading ? (
                          <span className="flex items-center justify-center gap-2">
                            <div className="w-4 h-4 border-2 border-t-transparent border-white rounded-full animate-spin" />
                            Creating...
                          </span>
                        ) : 'CREATE ACCOUNT'}
                      </button>
                    </div>
                  </form>
                )}
              </>
            )}

            <p className="mt-6 text-center text-sm text-slate-500 md:hidden">
              Already have an account?{' '}
              <Link to="/login" className="text-[#D95D24] hover:text-[#B84A18] font-semibold">Sign In</Link>
            </p>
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
              Would you like to give Auri access to read and manage your Gmail inbox?<br /><br />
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
