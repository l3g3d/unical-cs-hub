import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { MailCheck, CheckCircle2, AlertCircle, Loader2, RefreshCw, AlertTriangle, Lock } from 'lucide-react';

interface Props {
  email: string;
  password: string;
  onVerificationSuccess: () => void;
  onBack: () => void;
}

export const VerifyOtpPage: React.FC<Props> = ({
  email,
  password,
  onVerificationSuccess,
  onBack,
}) => {
  const { verifyRegistrationOtp, sendRegistrationOtp, getOtpInfo } = useAuth();
  const [targetEmail, setTargetEmail] = useState(email);
  const [fallbackPassword, setFallbackPassword] = useState(password);

  useEffect(() => {
    if (email) setTargetEmail(email);
  }, [email]);

  useEffect(() => {
    if (password) setFallbackPassword(password);
  }, [password]);

  const effectiveEmail = targetEmail.trim().toLowerCase();
  const effectivePassword = password || fallbackPassword;
  const otpInfo = getOtpInfo(effectiveEmail);
  const isDelivered = otpInfo?.delivered === true || Boolean(effectiveEmail);

  const [otp, setOtp] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [resendSuccess, setResendSuccess] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [resending, setResending] = useState(false);
  const [resendCooldown, setResendCooldown] = useState(0);
  const [attempts, setAttempts] = useState(0);

  // 10-minute countdown timer synced with server OTP TTL
  const [timeLeft, setTimeLeft] = useState(() => {
    if (otpInfo?.expiresAt) {
      return Math.max(0, Math.floor((otpInfo.expiresAt - Date.now()) / 1000));
    }
    return 600;
  });

  useEffect(() => {
    if (timeLeft <= 0) return;
    const timer = setInterval(() => {
      setTimeLeft((t) => (t > 0 ? t - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [timeLeft]);

  useEffect(() => {
    if (resendCooldown <= 0) return;
    const cooldownTimer = setInterval(() => {
      setResendCooldown((c) => c - 1);
    }, 1000);
    return () => clearInterval(cooldownTimer);
  }, [resendCooldown]);

  const formatTimer = () => {
    const mins = Math.floor(timeLeft / 60);
    const secs = timeLeft % 60;
    return `${mins}:${secs < 10 ? '0' : ''}${secs}`;
  };

  const handleVerify = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!effectiveEmail) {
      setError('Please enter the email address you used to register.');
      return;
    }

    if (!effectivePassword || effectivePassword.length < 6) {
      setError('Please enter your chosen password (at least 6 characters) to activate your account.');
      return;
    }

    if (attempts >= 5) {
      setError('Too many incorrect attempts. Please click "Resend 6-Digit Code" below.');
      return;
    }

    const cleanOtp = otp.replace(/\D/g, '');
    if (cleanOtp.length !== 6) {
      setError('Please enter the complete 6-digit code sent to your email.');
      return;
    }

    setError(null);
    setResendSuccess(null);
    setIsLoading(true);

    try {
      const res = await verifyRegistrationOtp(effectiveEmail, cleanOtp, effectivePassword);
      if (res.success) {
        onVerificationSuccess();
      } else {
        setAttempts((a) => a + 1);
        setError(res.error || 'Verification failed. Incorrect code.');
      }
    } catch (err: any) {
      setError(err.message || 'Verification error.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleResend = async () => {
    if (resendCooldown > 0 || resending || !effectiveEmail) return;
    setResending(true);
    setError(null);
    setResendSuccess(null);
    try {
      const savedName = otpInfo?.meta?.fullName || '';
      const savedMatric = otpInfo?.meta?.matricNumber || '';
      const res = await sendRegistrationOtp(effectiveEmail, savedName, savedMatric);
      if (res.success) {
        setTimeLeft(600);
        setResendCooldown(60);
        setAttempts(0);
        setResendSuccess('A new 6-digit verification code has been sent to your email.');
      } else {
        setError(res.error || 'Failed to resend verification email.');
      }
    } catch {
      setError('Failed to resend verification code.');
    } finally {
      setResending(false);
    }
  };

  return (
    <div className="min-h-screen w-full overflow-x-clip bg-[#F2F2F7] dark:bg-navy-950 flex flex-col justify-center py-6 sm:py-10 px-4 sm:px-6 lg:px-8 transition-colors">
      <div className="sm:mx-auto sm:w-full sm:max-w-md text-center">
        <div className="w-16 h-16 rounded-[22px] bg-royal-600 flex items-center justify-center text-white mx-auto shadow-ios">
          <MailCheck className="w-8 h-8" />
        </div>
        <h2 className="mt-4 text-2xl font-extrabold text-slate-900 dark:text-white tracking-tight">
          Verify Your Email Address
        </h2>
        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 break-words">
          Enter the 6-digit OTP for{' '}
          <span className="font-semibold text-slate-800 dark:text-slate-200 break-all">{effectiveEmail || 'your email'}</span>
        </p>
      </div>

      <div className="mt-6 sm:mt-7 sm:mx-auto sm:w-full sm:max-w-md">
        <div className="ios-surface p-5 sm:p-8">
          {isDelivered ? (
            <div className="mb-5 p-3.5 rounded-2xl bg-royal-50/80 dark:bg-royal-950/40 border border-royal-200/80 dark:border-royal-800/50 text-xs text-royal-950 dark:text-royal-100 flex items-start gap-3">
              <MailCheck className="w-5 h-5 text-royal-600 dark:text-royal-400 flex-shrink-0 mt-0.5" />
              <div className="min-w-0">
                <div className="font-bold mb-0.5">Verification Code Sent</div>
                <p className="text-slate-600 dark:text-slate-300 leading-relaxed text-[11px] break-words">
                  Enter the 6-digit code sent to <strong className="break-all">{effectiveEmail}</strong> (valid for 10 minutes). Check your inbox and Spam/Junk folder.
                </p>
              </div>
            </div>
          ) : (
            <div className="mb-5 p-3.5 rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200/80 dark:border-amber-800/50 text-xs text-amber-900 dark:text-amber-200 flex items-start gap-3">
              <AlertTriangle className="w-5 h-5 text-amber-600 dark:text-amber-400 flex-shrink-0 mt-0.5" />
              <div>
                <div className="font-bold mb-0.5">Confirm Registration Details</div>
                <p className="leading-relaxed text-[11px] opacity-90">
                  Enter your registration email and the 6-digit code from your inbox, or click <strong>Resend 6-Digit Code</strong>.
                </p>
              </div>
            </div>
          )}

          {resendSuccess && (
            <div className="mb-4 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200/80 dark:border-emerald-800/60 text-emerald-700 dark:text-emerald-300 text-xs p-3.5 rounded-2xl flex items-start gap-2.5">
              <CheckCircle2 className="w-4 h-4 flex-shrink-0 mt-0.5" />
              <span>{resendSuccess}</span>
            </div>
          )}

          {error && (
            <div className="mb-4 bg-rose-50 dark:bg-rose-950/40 border border-rose-200/80 dark:border-rose-800/60 text-rose-700 dark:text-rose-300 text-xs p-3.5 rounded-2xl flex items-start gap-2.5">
              <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleVerify} className="space-y-4">
            {!email && (
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                  Registration Email
                </label>
                <input
                  type="email"
                  value={targetEmail}
                  onChange={(e) => setTargetEmail(e.target.value)}
                  placeholder="yourname@gmail.com"
                  required
                  className="w-full min-h-[44px] bg-slate-100/80 dark:bg-slate-800/80 border border-slate-200/80 dark:border-white/10 rounded-2xl px-3.5 py-2.5 text-sm text-slate-900 dark:text-white"
                />
              </div>
            )}

            {!password && (
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                  Confirm Your Chosen Password
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="password"
                    value={fallbackPassword}
                    onChange={(e) => setFallbackPassword(e.target.value)}
                    placeholder="Re-enter your registration password"
                    required
                    className="w-full min-h-[44px] bg-slate-100/80 dark:bg-slate-800/80 border border-slate-200/80 dark:border-white/10 rounded-2xl pl-10 pr-3.5 py-2.5 text-sm text-slate-900 dark:text-white"
                  />
                </div>
              </div>
            )}

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Six-Digit Verification Code
                </label>
                <span className={`text-xs font-mono font-bold ${timeLeft < 60 ? 'text-rose-600 animate-pulse' : 'text-slate-500 dark:text-slate-400'}`}>
                  {formatTimer()}
                </span>
              </div>
              <input
                type="text"
                inputMode="numeric"
                autoComplete="one-time-code"
                maxLength={6}
                value={otp}
                onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
                placeholder="000000"
                required
                className="w-full min-h-[54px] tracking-[0.22em] sm:tracking-[0.35em] text-center font-mono text-xl sm:text-2xl font-bold bg-slate-100/80 dark:bg-slate-800/80 border border-slate-200/80 dark:border-white/10 rounded-2xl py-3 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-royal-500 focus:bg-white dark:focus:bg-slate-800 transition"
              />
            </div>

            <button
              type="submit"
              disabled={isLoading || otp.length !== 6}
              className="w-full min-h-[46px] bg-royal-600 hover:bg-royal-500 text-white font-semibold py-3 px-4 rounded-2xl text-sm shadow-sm transition flex items-center justify-center gap-2 disabled:opacity-50 ios-press"
            >
              {isLoading ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <>
                  <CheckCircle2 className="w-4 h-4" />
                  <span>Verify Code & Activate Account</span>
                </>
              )}
            </button>
          </form>

          <div className="mt-6 flex flex-wrap items-center justify-between gap-2 pt-5 border-t border-slate-100 dark:border-white/10 text-xs">
            <button
              type="button"
              onClick={onBack}
              className="min-h-[36px] text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 font-medium"
            >
              ← Back to registration
            </button>
            <button
              type="button"
              onClick={handleResend}
              disabled={resending || resendCooldown > 0}
              className="min-h-[36px] text-royal-600 dark:text-royal-400 hover:underline font-bold disabled:text-slate-400 flex items-center gap-1.5 transition"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${resending ? 'animate-spin' : ''}`} />
              <span>
                {resending
                  ? 'Sending…'
                  : resendCooldown > 0
                  ? `Resend in ${resendCooldown}s`
                  : 'Resend 6-Digit Code'}
              </span>
            </button>
          </div>

          <div className="mt-4 pt-4 border-t border-slate-100 dark:border-white/10 text-center">
            <a
              href={`https://wa.me/2348139651907?text=${encodeURIComponent(`Hello LEGEND, I am registering on UNICAL CS HUB (${email}). Please assist me with my verification code.`)}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 text-[11px] text-emerald-600 dark:text-emerald-400 hover:underline font-semibold transition"
            >
              <span>Message LEGEND on WhatsApp for help</span>
            </a>
          </div>
        </div>
      </div>
    </div>
  );
};
