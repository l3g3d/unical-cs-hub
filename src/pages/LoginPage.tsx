import React, { useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import {
  GraduationCap,
  Lock,
  Mail,
  ArrowLeft,
  ArrowRight,
  ShieldCheck,
  AlertCircle,
  Loader2,
  Eye,
  EyeOff,
  Info,
  X,
  Sun,
  Moon,
  CheckCircle2,
  Smartphone,
} from 'lucide-react';

interface Props {
  onRegisterClick: () => void;
  onForgotPasswordClick: () => void;
  onLoginSuccess: () => void;
  onBackToHome: () => void;
}

export const LoginPage: React.FC<Props> = ({
  onRegisterClick,
  onForgotPasswordClick,
  onLoginSuccess,
  onBackToHome,
}) => {
  const { login, verifyDeviceOtp, resendDeviceOtp, sessionNotice, clearSessionNotice } = useAuth();
  const { theme, toggleTheme } = useTheme();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  // Bound Device OTP state when logging in from an unfamiliar browser/device
  const [deviceChallenge, setDeviceChallenge] = useState<{
    email: string;
    maskedEmail: string;
    challengeToken: string;
    message?: string;
  } | null>(null);
  const [deviceOtp, setDeviceOtp] = useState('');
  const [deviceCooldown, setDeviceCooldown] = useState(0);
  const [deviceSuccessNotice, setDeviceSuccessNotice] = useState<string | null>(null);

  useEffect(() => {
    if (deviceCooldown <= 0) return;
    const t = setTimeout(() => setDeviceCooldown((c) => Math.max(0, c - 1)), 1000);
    return () => clearTimeout(t);
  }, [deviceCooldown]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !password.trim()) {
      setError('Please provide both your email and password.');
      return;
    }

    setError(null);
    setDeviceSuccessNotice(null);
    setIsLoading(true);

    try {
      const result = await login(email, password);
      if (result.success && result.requiresDeviceVerification && result.challengeToken) {
        setDeviceChallenge({
          email: result.email || email.trim().toLowerCase(),
          maskedEmail: result.maskedEmail || email.trim(),
          challengeToken: result.challengeToken,
          message: result.message,
        });
        setDeviceOtp('');
        setDeviceCooldown(result.cooldownSeconds || 60);
      } else if (result.success) {
        onLoginSuccess();
      } else {
        if (result.retryAfterSeconds) setDeviceCooldown(result.retryAfterSeconds);
        setError(result.error || 'Authentication failed. Please check your credentials.');
      }
    } catch (err: any) {
      setError(err.message || 'An error occurred during login.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleVerifyDeviceSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!deviceChallenge) return;
    const digits = deviceOtp.replace(/\D/g, '');
    if (digits.length !== 6) {
      setError('Please enter the complete 6-digit security code sent to your email.');
      return;
    }
    setError(null);
    setIsLoading(true);
    try {
      const res = await verifyDeviceOtp(deviceChallenge.email, digits, deviceChallenge.challengeToken);
      if (res.success) {
        setDeviceSuccessNotice('New device approved and previous session signed out.');
        onLoginSuccess();
      } else {
        setError(res.error || 'Invalid security code. Please check your email and try again.');
      }
    } finally {
      setIsLoading(false);
    }
  };

  const handleResendDeviceOtp = async () => {
    if (!deviceChallenge || deviceCooldown > 0) return;
    setError(null);
    setDeviceSuccessNotice(null);
    setIsLoading(true);
    try {
      const res = await resendDeviceOtp(deviceChallenge.email, deviceChallenge.challengeToken);
      if (res.success) {
        setDeviceCooldown(res.cooldownSeconds || 60);
        setDeviceSuccessNotice(`A fresh 6-digit code was sent to ${deviceChallenge.maskedEmail}.`);
      } else {
        if (res.retryAfterSeconds) setDeviceCooldown(res.retryAfterSeconds);
        setError(res.error || 'Could not resend security code.');
      }
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen w-full overflow-x-clip bg-[#F2F2F7] dark:bg-navy-950 flex flex-col justify-center py-6 sm:py-10 px-4 sm:px-6 lg:px-8 transition-colors">
      <div className="w-full max-w-md mx-auto flex items-center justify-between gap-2 mb-6">
        <button
          type="button"
          onClick={onBackToHome}
          className="min-h-[40px] inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-white/90 dark:bg-[#0F1D32]/90 backdrop-blur-md border border-slate-200/80 dark:border-white/10 shadow-sm text-navy-900 dark:text-slate-100 hover:text-royal-600 dark:hover:text-royal-300 text-xs font-bold tracking-wide transition ios-press whitespace-nowrap"
        >
          <ArrowLeft className="w-3.5 h-3.5 flex-shrink-0" />
          <span>BACK TO HOMEPAGE</span>
        </button>

        <button
          type="button"
          onClick={toggleTheme}
          aria-label="Toggle appearance"
          className="w-10 h-10 rounded-full bg-white/90 dark:bg-slate-800/80 backdrop-blur-md border border-slate-200/80 dark:border-white/10 shadow-sm text-slate-700 dark:text-slate-200 flex items-center justify-center flex-shrink-0 ios-press"
        >
          {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
        </button>
      </div>

      <div className="sm:mx-auto sm:w-full sm:max-w-md text-center">
        <div className="w-16 h-16 rounded-[22px] bg-gradient-to-br from-navy-900 to-royal-600 flex items-center justify-center text-white mx-auto shadow-ios border border-white/15">
          <GraduationCap className="w-8 h-8" />
        </div>
        <h2 className="mt-4 text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight">
          UNICAL CS HUB
        </h2>
        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 font-medium">
          Department of Computer Science • 100 Level Portal
        </p>
      </div>

      <div className="mt-6 sm:mt-7 sm:mx-auto sm:w-full sm:max-w-md">
        <div className="ios-surface p-5 sm:p-8">
          {sessionNotice && (
            <div className="mb-4 bg-amber-50 dark:bg-amber-950/40 border border-amber-200/80 dark:border-amber-800/60 text-amber-800 dark:text-amber-200 text-xs p-3.5 rounded-2xl flex items-start gap-2.5">
              <Info className="w-4 h-4 flex-shrink-0 mt-0.5" />
              <span className="flex-1 leading-relaxed">{sessionNotice}</span>
              <button
                type="button"
                onClick={clearSessionNotice}
                aria-label="Dismiss notice"
                className="text-amber-600 dark:text-amber-300 hover:opacity-75 p-0.5"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {deviceSuccessNotice && (
            <div className="mb-4 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200/80 dark:border-emerald-800/60 text-emerald-800 dark:text-emerald-200 text-xs p-3.5 rounded-2xl flex items-center gap-2.5">
              <CheckCircle2 className="w-4 h-4 flex-shrink-0" />
              <span>{deviceSuccessNotice}</span>
            </div>
          )}

          {error && (
            <div className="mb-4 bg-rose-50 dark:bg-rose-950/40 border border-rose-200/80 dark:border-rose-800/60 text-rose-700 dark:text-rose-300 text-xs p-3.5 rounded-2xl flex items-center gap-2.5">
              <AlertCircle className="w-4 h-4 flex-shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {deviceChallenge ? (
            <form onSubmit={handleVerifyDeviceSubmit} className="space-y-4">
              <div className="p-3.5 rounded-2xl bg-royal-50/80 dark:bg-royal-950/40 border border-royal-200/80 dark:border-royal-800/60 text-xs text-slate-700 dark:text-slate-200 flex items-start gap-2.5">
                <Smartphone className="w-4 h-4 text-royal-600 dark:text-royal-400 flex-shrink-0 mt-0.5" />
                <div className="leading-relaxed">
                  <div className="font-bold text-slate-900 dark:text-white mb-0.5">New Device Security Verification</div>
                  <span>
                    {deviceChallenge.message ||
                      `Enter the 6-digit OTP sent to ${deviceChallenge.maskedEmail} to approve this device and end any prior active session.`}
                  </span>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                  6-Digit Email Verification Code
                </label>
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={6}
                  required
                  value={deviceOtp}
                  onChange={(e) => setDeviceOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  placeholder="000000"
                  className="w-full min-h-[48px] bg-slate-100/80 dark:bg-slate-800/80 border border-slate-200/80 dark:border-white/10 rounded-2xl px-4 py-2.5 font-mono text-center text-lg tracking-[0.35em] text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-royal-500 transition"
                />
              </div>

              <button
                type="submit"
                disabled={isLoading || deviceOtp.length !== 6}
                className="w-full min-h-[46px] bg-royal-600 hover:bg-royal-500 text-white font-semibold py-3 px-4 rounded-2xl text-sm shadow-sm transition flex items-center justify-center gap-2 disabled:opacity-50 ios-press"
              >
                {isLoading ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <>
                    <span>Approve Device & Sign In</span>
                    <ArrowRight className="w-4 h-4" />
                  </>
                )}
              </button>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs">
                <button
                  type="button"
                  disabled={isLoading || deviceCooldown > 0}
                  onClick={handleResendDeviceOtp}
                  className="text-royal-600 dark:text-royal-400 font-semibold hover:underline disabled:opacity-50 disabled:no-underline"
                >
                  {deviceCooldown > 0 ? `Resend code in ${deviceCooldown}s` : 'Resend Security Code'}
                </button>
                <button
                  type="button"
                  disabled={isLoading}
                  onClick={() => {
                    setDeviceChallenge(null);
                    setDeviceOtp('');
                    setError(null);
                    setDeviceSuccessNotice(null);
                  }}
                  className="text-slate-500 dark:text-slate-400 hover:underline font-medium"
                >
                  Back to password
                </button>
              </div>
            </form>
          ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                Email Address
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="e.g. name@unical.edu.ng"
                  autoComplete="email"
                  required
                  className="w-full min-h-[44px] bg-slate-100/80 dark:bg-slate-800/80 border border-slate-200/80 dark:border-white/10 rounded-2xl pl-10 pr-3.5 py-2.5 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-royal-500 focus:bg-white dark:focus:bg-slate-800 transition"
                />
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">Password</label>
                <button
                  type="button"
                  onClick={onForgotPasswordClick}
                  className="text-xs text-royal-600 dark:text-royal-400 hover:underline font-semibold py-1"
                >
                  Forgot password?
                </button>
              </div>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  autoComplete="current-password"
                  required
                  className="w-full min-h-[44px] bg-slate-100/80 dark:bg-slate-800/80 border border-slate-200/80 dark:border-white/10 rounded-2xl pl-10 pr-11 py-2.5 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-royal-500 focus:bg-white dark:focus:bg-slate-800 transition"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-1"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <div className="pt-2">
              <button
                type="submit"
                disabled={isLoading}
                className="w-full min-h-[46px] bg-royal-600 hover:bg-royal-500 text-white font-semibold py-3 px-4 rounded-2xl text-sm shadow-sm transition flex items-center justify-center gap-2 disabled:opacity-50 ios-press"
              >
                {isLoading ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <>
                    <span>Sign In to Portal</span>
                    <ArrowRight className="w-4 h-4" />
                  </>
                )}
              </button>
            </div>
          </form>
          )}

          <div className="mt-6 text-center pt-5 border-t border-slate-100 dark:border-white/10 text-xs text-slate-600 dark:text-slate-400">
            <span>New 100 level student? </span>
            <button
              onClick={onRegisterClick}
              className="text-royal-600 dark:text-royal-400 hover:underline font-bold"
            >
              Register with Email OTP
            </button>
          </div>
        </div>

        <div className="mt-6 text-center text-xs text-slate-500 dark:text-slate-400 flex items-center justify-center gap-1.5">
          <ShieldCheck className="w-4 h-4 text-royal-500" />
          <span>Signed token session • Persistent server state</span>
        </div>
      </div>
    </div>
  );
};
