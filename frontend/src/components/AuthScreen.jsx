import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Eye,
  EyeOff,
  HelpCircle,
  Loader2,
  ShieldCheck,
  Sparkles,
  UserRound,
  XCircle,
} from 'lucide-react';
import { BriefReadyLogo } from './Logo';
import { api, GUEST_MAX_ANALYSES } from '../services/api';

const COOLDOWN_SECONDS = 3;
const RATE_LIMIT_COOLDOWN_SECONDS = 8;

export function AuthScreen({
  initialTab = 'login',
  onAuthenticated,
  onContinueAsGuest,
  onBackToApp,
  onToast,
  isReturningFromGuest = false,
}) {
  const [tab, setTab] = useState(initialTab); // 'login' | 'signup'
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [cooldown, setCooldown] = useState(0);

  useEffect(() => {
    setTab(initialTab);
  }, [initialTab]);

  // Cooldown timer to respect backend rate limiting
  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = setInterval(() => {
      setCooldown((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => clearInterval(timer);
  }, [cooldown]);

  const handleLogin = async (e) => {
    e.preventDefault();
    if (loading || cooldown > 0) return;
    setError('');
    setSuccessMsg('');

    if (!email.trim() || !password.trim()) {
      setError('Please provide email and password.');
      return;
    }

    setLoading(true);
    try {
      const user = await api.login({ email: email.trim(), password });
      setCooldown(COOLDOWN_SECONDS);
      onToast?.(`Welcome back, ${user?.username || 'developer'}!`, 'success');
      onAuthenticated(user);
    } catch (err) {
      setError(err.message || 'Login failed.');
      setCooldown(err.status === 429 ? RATE_LIMIT_COOLDOWN_SECONDS : COOLDOWN_SECONDS);
    } finally {
      setLoading(false);
    }
  };

  const handleSignup = async (e) => {
    e.preventDefault();
    if (loading || cooldown > 0) return;
    setError('');
    setSuccessMsg('');

    if (!username.trim() || !email.trim() || !password.trim()) {
      setError('Please provide username, email, and password.');
      return;
    }
    if (password.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }

    setLoading(true);
    try {
      const res = await api.register({
        username: username.trim(),
        email: email.trim(),
        password,
      });
      // Backend returns 201 with NO JWT — redirect user to Login page
      setCooldown(COOLDOWN_SECONDS);
      setPassword('');
      setTab('login');
      const registeredName = res?.user?.username || username.trim();
      setSuccessMsg(
        `Account "${registeredName}" created successfully! Please sign in below to continue.`
      );
      onToast?.('Account registered — please sign in!', 'success');
    } catch (err) {
      setError(err.message || 'Registration failed.');
      setCooldown(err.status === 429 ? RATE_LIMIT_COOLDOWN_SECONDS : COOLDOWN_SECONDS);
    } finally {
      setLoading(false);
    }
  };

  const isDisabled = loading || cooldown > 0;

  return (
    <div className="min-h-screen flex items-center justify-center p-4 sm:p-8 relative overflow-hidden bg-[var(--br-bg)]">
      {/* Subtle organic background waves */}
      <svg
        viewBox="0 0 1440 420"
        className="pointer-events-none fixed bottom-0 left-0 right-0 w-full h-64 opacity-70"
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        <path
          d="M0,210 C320,100 620,330 980,200 C1220,115 1350,235 1440,180 L1440,420 L0,420 Z"
          fill="#d7aa7b"
          fillOpacity="0.22"
        />
        <path
          d="M0,295 C300,220 580,380 910,275 C1180,190 1320,315 1440,260 L1440,420 L0,420 Z"
          fill="#9d5321"
          fillOpacity="0.2"
        />
      </svg>

      <div className="relative z-10 w-full max-w-5xl grid grid-cols-1 lg:grid-cols-12 rounded-[28px] overflow-hidden br-card-elevated animate-fade-up">
        {/* Left warm mocha panel */}
        <div
          className="lg:col-span-5 p-8 sm:p-10 flex flex-col justify-between text-[#fff8ef] relative overflow-hidden"
          style={{
            background:
              'linear-gradient(155deg, #6f4e37 0%, #4e3424 58%, #342218 100%)',
          }}
        >
          <div
            className="pointer-events-none absolute -right-20 -bottom-20 w-72 h-72 rounded-full blur-3xl opacity-30"
            style={{ background: '#e0bc96' }}
          />
          <div className="relative z-10">
            <BriefReadyLogo variant="light" showTagline />
            <h2 className="mt-9 font-display text-2xl sm:text-3xl font-extrabold leading-tight">
              Turn vague client emails into{' '}
              <span className="text-[#f0cda5]">clear technical scopes.</span>
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-[#f2e2ce]/85">
              Zero-assumption AI parsing cites exact client phrases, catches missing specs before you quote, and drafts your follow-up email in seconds.
            </p>
          </div>

          <div className="relative z-10 mt-8 space-y-2.5">
            <div className="flex items-center gap-3 rounded-2xl px-3.5 py-2.5 bg-[#fff8ef]/10 border border-[#f5d5b0]/15">
              <span className="w-7 h-7 rounded-full flex items-center justify-center bg-[#5e8f50] text-white shrink-0">
                <CheckCircle2 className="w-4 h-4" />
              </span>
              <div className="text-xs">
                <p className="font-semibold text-[#fff8ef]">Confirmed Requirements</p>
                <p className="text-[#f0dec8]/80">Exact cited phrases from the client brief</p>
              </div>
            </div>
            <div className="flex items-center gap-3 rounded-2xl px-3.5 py-2.5 bg-[#fff8ef]/10 border border-[#f5d5b0]/15">
              <span className="w-7 h-7 rounded-full flex items-center justify-center bg-[#d48b35] text-white shrink-0">
                <HelpCircle className="w-4 h-4" />
              </span>
              <div className="text-xs">
                <p className="font-semibold text-[#fff8ef]">Unclear Phrases Flagged</p>
                <p className="text-[#f0dec8]/80">Catches subjective words like “fast” or “clean”</p>
              </div>
            </div>
            <div className="flex items-center gap-3 rounded-2xl px-3.5 py-2.5 bg-[#fff8ef]/10 border border-[#f5d5b0]/15">
              <span className="w-7 h-7 rounded-full flex items-center justify-center bg-[#c8614e] text-white shrink-0">
                <XCircle className="w-4 h-4" />
              </span>
              <div className="text-xs">
                <p className="font-semibold text-[#fff8ef]">Missing Details Exposed</p>
                <p className="text-[#f0dec8]/80">Spots absent budget, tax, roles, or hosting</p>
              </div>
            </div>
          </div>

          <div className="relative z-10 mt-7 pt-5 border-t border-[#f5d5b0]/15 flex items-center gap-2 text-[11px] text-[#f0dec8]/80">
            <ShieldCheck className="w-4 h-4 text-[#f0cda5]" />
            <span>Zero-assumption scoping secured with JWT</span>
          </div>
        </div>

        {/* Right form panel */}
        <div className="lg:col-span-7 p-7 sm:p-11 flex flex-col justify-center bg-[var(--br-surface)]">
          <div className="max-w-md mx-auto w-full">
            {isReturningFromGuest && onBackToApp && (
              <button
                type="button"
                onClick={onBackToApp}
                className="mb-5 inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--br-text-muted)] hover:text-[var(--br-primary)] cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" /> Back to Guest Workspace
              </button>
            )}

            {/* Segmented tab switcher */}
            <div className="inline-flex p-1 rounded-full bg-[var(--br-surface-soft)] border border-[var(--br-border)] mb-7">
              <button
                type="button"
                onClick={() => {
                  setTab('login');
                  setError('');
                  setSuccessMsg('');
                }}
                className={`px-5 py-1.5 rounded-full text-xs font-semibold transition cursor-pointer ${
                  tab === 'login'
                    ? 'bg-[var(--br-primary)] text-[#fffaf4] dark:text-[#211913] shadow-sm'
                    : 'text-[var(--br-text-secondary)] hover:text-[var(--br-text)]'
                }`}
              >
                Sign In
              </button>
              <button
                type="button"
                onClick={() => {
                  setTab('signup');
                  setError('');
                  setSuccessMsg('');
                }}
                className={`px-5 py-1.5 rounded-full text-xs font-semibold transition cursor-pointer ${
                  tab === 'signup'
                    ? 'bg-[var(--br-primary)] text-[#fffaf4] dark:text-[#211913] shadow-sm'
                    : 'text-[var(--br-text-secondary)] hover:text-[var(--br-text)]'
                }`}
              >
                Create Account
              </button>
            </div>

            <h3 className="font-display text-2xl sm:text-3xl font-extrabold text-[var(--br-text)]">
              {tab === 'login' ? 'Welcome back' : 'Create your account'}
            </h3>
            <p className="mt-1.5 text-sm text-[var(--br-text-secondary)]">
              {tab === 'login'
                ? 'Sign in to access your persistent project history and unlimited scoping.'
                : 'Register to save briefs permanently. You will be redirected to sign in next.'}
            </p>

            {/* Post-registration success banner */}
            {successMsg && (
              <div className="mt-4 flex items-start gap-2.5 text-xs font-medium text-[var(--br-confirmed-text)] bg-[var(--br-confirmed-bg)] border border-[var(--br-confirmed-border)] rounded-2xl px-3.5 py-3">
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-[var(--br-confirmed-badge)]" />
                <span>{successMsg}</span>
              </div>
            )}

            <form
              onSubmit={tab === 'login' ? handleLogin : handleSignup}
              className="mt-6 space-y-4"
            >
              {tab === 'signup' && (
                <div>
                  <label className="block text-xs font-semibold text-[var(--br-text-secondary)] mb-1.5">
                    Username
                  </label>
                  <input
                    type="text"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder="jiya_dev"
                    autoComplete="username"
                    className="w-full rounded-2xl px-4 py-3 text-sm br-input"
                  />
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-[var(--br-text-secondary)] mb-1.5">
                  Email
                </label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="jiya@briefready.com"
                  autoComplete="email"
                  className="w-full rounded-2xl px-4 py-3 text-sm br-input"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[var(--br-text-secondary)] mb-1.5">
                  Password
                </label>
                <div className="relative">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder={tab === 'signup' ? 'At least 6 characters' : '••••••••'}
                    autoComplete={tab === 'signup' ? 'new-password' : 'current-password'}
                    className="w-full rounded-2xl px-4 py-3 pr-11 text-sm br-input"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-3.5 top-1/2 -translate-y-1/2 text-[var(--br-text-muted)] hover:text-[var(--br-text)] cursor-pointer"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              {error && (
                <p className="text-xs font-medium text-[var(--br-missing-text)] bg-[var(--br-missing-bg)] border border-[var(--br-missing-border)] rounded-xl px-3.5 py-2.5">
                  {error}
                </p>
              )}

              <button
                type="submit"
                disabled={isDisabled}
                className="w-full inline-flex items-center justify-center gap-2 rounded-full py-3 px-6 text-sm font-semibold br-btn-primary cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
              >
                {loading ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    {tab === 'login' ? 'Signing in...' : 'Creating account...'}
                  </>
                ) : cooldown > 0 ? (
                  <span>Please wait {cooldown}s...</span>
                ) : (
                  <>
                    <ArrowRight className="w-4 h-4" />
                    {tab === 'login' ? 'Sign In' : 'Create Account'}
                  </>
                )}
              </button>
            </form>

            {/* Guest Mode divider & button */}
            <div className="my-5 flex items-center gap-3 text-[11px] text-[var(--br-text-muted)]">
              <div className="h-px flex-1 bg-[var(--br-border)]" />
              <span>or use without an account</span>
              <div className="h-px flex-1 bg-[var(--br-border)]" />
            </div>

            <button
              type="button"
              onClick={onContinueAsGuest}
              className="w-full inline-flex items-center justify-center gap-2 rounded-full py-2.5 px-5 text-xs font-semibold br-btn-secondary cursor-pointer"
            >
              <UserRound className="w-3.5 h-3.5 text-[var(--br-primary)]" />
              Continue as Guest
            </button>

            <p className="mt-2.5 text-center text-[11px] text-[var(--br-text-muted)] flex items-center justify-center gap-1.5">
              <Sparkles className="w-3 h-3 text-[var(--br-accent)]" />
              Up to {GUEST_MAX_ANALYSES} analyses per session · No history saved
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
