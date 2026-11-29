import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { MailCheck, CheckCircle2, AlertCircle, Loader2, RefreshCw, AlertTriangle } from 'lucide-react';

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
  const otpInfo = getOtpInfo(email);
  const isDelivered = otpInfo?.delivered === true;

  const [otp, setOtp] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [resending, setResending] = useState(false);
  const [resendCooldown, setResendCooldown] = useState(0);
  const [attempts, setAttempts] = useState(0);

  // 5-minute countdown timer
  const [timeLeft, setTimeLeft] = useState(300);

  useEffect(() => {
    if (timeLeft <= 0) return;
    const timer = setInterval(() => {
      setTimeLeft((t) => t - 1);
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

    if (attempts >= 5) {
      setError('Too many incorrect attempts. Please request a new verification code.');
      return;
    }

    if (timeLeft <= 0) {
      setError('This verification code has expired (5-minute limit). Please request a new one.');
      return;
    }

    if (otp.trim().length !== 6) {
      setError('Please enter the complete 6-digit code sent to your email.');
      return;
    }

    setError(null);
    setIsLoading(true);

    try {
      const res = await verifyRegistrationOtp(email, otp.trim(), password);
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
    if (resendCooldown > 0 || resending) return;
    setResending(true);
    setError(null);
    try {
      const res = await sendRegistrationOtp(email, 'Student', '23/095144');
      if (res.success) {
        setTimeLeft(300);
        setResendCooldown(60);
        setAttempts(0);
      } else {
        setError(res.error || 'Failed to resend verification email via Brevo.');
      }
    } catch {
      setError('Failed to resend verification code.');
    } finally {
      setResending(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F2F2F7] dark:bg-navy-950 flex flex-col justify-center py-10 px-4 sm:px-6 lg:px-8 transition-colors">
      <div className="sm:mx-auto sm:w-full sm:max-w-md text-center">
        <div className="w-16 h-16 rounded-[22px] bg-royal-600 flex items-center justify-center text-white mx-auto shadow-ios">
          <MailCheck className="w-8 h-8" />
        </div>
        <h2 className="mt-4 text-2xl font-extrabold text-slate-900 dark:text-white tracking-tight">
          Verify Your Email Address
        </h2>
        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
          Enter the 6-digit OTP for <span className="font-semibold text-slate-800 dark:text-slate-200">{email}</span>
        </p>
      </div>

      <div className="mt-7 sm:mx-auto sm:w-full sm:max-w-md">
        <div className="ios-surface py-7 px-6 sm:px-9">
          {isDelivered ? (
            <div className="mb-5 p-3.5 rounded-2xl bg-royal-50/80 dark:bg-royal-950/40 border border-royal-200/80 dark:border-royal-800/50 text-xs text-royal-950 dark:text-royal-100 flex items-start gap-3">
              <MailCheck className="w-5 h-5 text-royal-600 dark:text-royal-400 flex-shrink-0 mt-0.5" />
              <div>
                <div className="font-bold mb-0.5">Verification Code Dispatched via Brevo</div>
                <p className="text-slate-600 dark:text-slate-300 leading-relaxed text-[11px]">
                  A 6-digit one-time verification code was dispatched to <strong>{email}</strong>. Please check your inbox and Spam/Junk folder.
                </p>
              </div>
            </div>
          ) : (
            <div className="mb-5 p-3.5 rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200/80 dark:border-amber-800/50 text-xs text-amber-900 dark:text-amber-200 flex items-start gap-3">
              <AlertTriangle className="w-5 h-5 text-amber-600 dark:text-amber-400 flex-shrink-0 mt-0.5" />
              <div>
                <div className="font-bold mb-0.5">Email Delivery Not Confirmed</div>
                <p className="leading-relaxed text-[11px] opacity-90">
                  We could not confirm Brevo delivery to <strong>{email}</strong>. Click <strong>Resend 6-Digit Code</strong> below or verify your address.
                </p>
              </div>
            </div>
          )}

          {error && (
            <div className="mb-4 bg-rose-50 dark:bg-rose-950/40 border border-rose-200/80 dark:border-rose-800/60 text-rose-700 dark:text-rose-300 text-xs p-3.5 rounded-2xl flex items-start gap-2.5">
              <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleVerify} className="space-y-4">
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
                maxLength={6}
                value={otp}
                onChange={(e) => setOtp(e.target.value.replace(/\D/g, ''))}
                placeholder="000000"
                required
                className="w-full min-h-[54px] tracking-[0.35em] text-center font-mono text-2xl font-bold bg-slate-100/80 dark:bg-slate-800/80 border border-slate-200/80 dark:border-white/10 rounded-2xl py-3 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-royal-500 focus:bg-white dark:focus:bg-slate-800 transition"
              />
            </div>

            <button
              type="submit"
              disabled={isLoading || timeLeft <= 0 || otp.length !== 6}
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

          <div className="mt-6 flex items-center justify-between pt-5 border-t border-slate-100 dark:border-white/10 text-xs">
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
              href={`https://wa.me/2348139651907?text=${encodeURIComponent(`Hello Divine, I am registering on UNICAL CS HUB (${email}). Please assist me with my verification code.`)}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 text-[11px] text-emerald-600 dark:text-emerald-400 hover:underline font-semibold transition"
            >
              <span>Message Course Rep on WhatsApp for help</span>
            </a>
          </div>
        </div>
      </div>
    </div>
  );
};
