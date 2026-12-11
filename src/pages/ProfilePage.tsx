import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { useData } from '../context/DataContext';
import { useTheme } from '../context/ThemeContext';
import { ApiSync } from '../lib/apiSync';
import { PaymentStatusBadge } from '../components/common/PaymentStatusBadge';
import { IosModalSheet } from '../components/ui/IosPrimitives';
import {
  User,
  Mail,
  Hash,
  Lock,
  Camera,
  ShieldCheck,
  Smartphone,
  CheckCircle2,
  AlertCircle,
  Save,
  Upload,
  Trash2,
  Sun,
  Moon,
  Loader2,
  Edit3,
} from 'lucide-react';

export const ProfilePage: React.FC = () => {
  const { user, updateProfile, changePassword, requestMatricChangeOtp, confirmMatricChange } = useAuth();
  const { refreshData } = useData();
  const { theme, setTheme } = useTheme();

  const [fullName, setFullName] = useState(user?.fullName || '');
  const [pendingAvatar, setPendingAvatar] = useState<{
    base64: string;
    fileName: string;
    mimeType: string;
  } | null>(null);
  const [removeAvatar, setRemoveAvatar] = useState(false);

  const [currentPass, setCurrentPass] = useState('');
  const [newPass, setNewPass] = useState('');
  const [confirmPass, setConfirmPass] = useState('');

  const [isSavingProfile, setIsSavingProfile] = useState(false);
  const [profileSuccess, setProfileSuccess] = useState(false);
  const [profileError, setProfileError] = useState<string | null>(null);

  const [isSavingPassword, setIsSavingPassword] = useState(false);
  const [passwordSuccess, setPasswordSuccess] = useState(false);
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [avatarError, setAvatarError] = useState<string | null>(null);

  // Matriculation number OTP change modal state
  const [showMatricModal, setShowMatricModal] = useState(false);
  const [matricStep, setMatricStep] = useState<'ENTER_NEW' | 'VERIFY_OTP'>('ENTER_NEW');
  const [newMatricInput, setNewMatricInput] = useState('');
  const [matricOtpInput, setMatricOtpInput] = useState('');
  const [matricBusy, setMatricBusy] = useState(false);
  const [matricError, setMatricError] = useState<string | null>(null);
  const [matricInfo, setMatricInfo] = useState<string | null>(null);
  const [matricCooldown, setMatricCooldown] = useState(0);
  const [matricUpdatedBanner, setMatricUpdatedBanner] = useState<string | null>(null);

  useEffect(() => {
    if (matricCooldown <= 0) return;
    const t = setTimeout(() => setMatricCooldown((c) => Math.max(0, c - 1)), 1000);
    return () => clearTimeout(t);
  }, [matricCooldown]);

  const openMatricModal = () => {
    setShowMatricModal(true);
    setMatricStep('ENTER_NEW');
    setNewMatricInput('');
    setMatricOtpInput('');
    setMatricError(null);
    setMatricInfo(null);
  };

  const handleRequestMatricOtp = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const cleaned = newMatricInput.trim().toUpperCase();
    if (!cleaned || cleaned.length < 5) {
      setMatricError('Enter a valid matriculation/registration number (at least 5 characters).');
      return;
    }
    setMatricError(null);
    setMatricInfo(null);
    setMatricBusy(true);
    try {
      const res = await requestMatricChangeOtp(cleaned);
      if (res.success) {
        setNewMatricInput(cleaned);
        setMatricStep('VERIFY_OTP');
        setMatricCooldown(res.cooldownSeconds || 60);
        setMatricInfo(`A 6-digit verification code was sent to ${res.email || user?.email}.`);
      } else {
        if (res.retryAfterSeconds) setMatricCooldown(res.retryAfterSeconds);
        setMatricError(res.error || 'Could not send verification code.');
      }
    } finally {
      setMatricBusy(false);
    }
  };

  const handleConfirmMatricChange = async (e: React.FormEvent) => {
    e.preventDefault();
    const otpDigits = matricOtpInput.replace(/\D/g, '');
    if (otpDigits.length !== 6) {
      setMatricError('Enter the 6-digit verification code from your email.');
      return;
    }
    setMatricError(null);
    setMatricBusy(true);
    try {
      const cleaned = newMatricInput.trim().toUpperCase();
      const res = await confirmMatricChange(cleaned, otpDigits);
      if (res.success) {
        await refreshData();
        setShowMatricModal(false);
        setMatricUpdatedBanner(`Matriculation number updated to ${cleaned}.`);
        setTimeout(() => setMatricUpdatedBanner(null), 5000);
      } else {
        setMatricError(res.error || 'Verification failed. Please check the code and try again.');
      }
    } finally {
      setMatricBusy(false);
    }
  };

  const existingAvatarUrl = user?.avatarUrl
    ? user.avatarUrl.startsWith('data:')
      ? user.avatarUrl
      : ApiSync.getAuthorizedFileUrl(user.avatarUrl)
    : '';
  const displayedAvatar = removeAvatar
    ? ''
    : pendingAvatar?.base64 || existingAvatarUrl;

  const handleAvatarFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      setAvatarError('Please select a valid image file (JPG, PNG, WEBP).');
      return;
    }

    if (file.size > 3 * 1024 * 1024) {
      setAvatarError('Image file size must be less than 3MB.');
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      setPendingAvatar({
        base64: reader.result as string,
        fileName: file.name,
        mimeType: file.type || 'image/png',
      });
      setRemoveAvatar(false);
      setAvatarError(null);
    };
    reader.readAsDataURL(file);
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fullName.trim()) {
      setProfileError('Full name cannot be blank.');
      return;
    }

    setProfileError(null);
    setProfileSuccess(false);
    setIsSavingProfile(true);
    try {
      const payload: Parameters<typeof updateProfile>[0] = {
        fullName: fullName.trim(),
      };
      if (removeAvatar) {
        payload.avatarUrl = '';
      } else if (pendingAvatar) {
        payload.avatarBase64 = pendingAvatar.base64;
        payload.avatarFileName = pendingAvatar.fileName;
        payload.mimeType = pendingAvatar.mimeType;
      }

      const res = await updateProfile(payload);
      if (res.success) {
        setProfileSuccess(true);
        setPendingAvatar(null);
        setRemoveAvatar(false);
        setTimeout(() => setProfileSuccess(false), 3500);
      } else {
        setProfileError(res.error || 'Could not update profile.');
      }
    } catch (err: any) {
      setProfileError(err?.message || 'Error saving profile.');
    } finally {
      setIsSavingProfile(false);
    }
  };

  const handleUpdatePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentPass || !newPass) {
      setPasswordError('Please fill in both current and new password.');
      return;
    }
    if (newPass.length < 6) {
      setPasswordError('New password must be at least 6 characters.');
      return;
    }
    if (newPass !== confirmPass) {
      setPasswordError('Passwords do not match.');
      return;
    }

    setPasswordError(null);
    setPasswordSuccess(false);
    setIsSavingPassword(true);
    try {
      const res = await changePassword(currentPass, newPass);
      if (!res.success) {
        setPasswordError(res.error || 'Could not update password.');
        return;
      }

      setPasswordSuccess(true);
      setCurrentPass('');
      setNewPass('');
      setConfirmPass('');
      setTimeout(() => setPasswordSuccess(false), 3500);
    } finally {
      setIsSavingPassword(false);
    }
  };

  return (
    <div className="space-y-6 max-w-4xl mx-auto animate-fade-in">
      {/* Apple Account Hero Card */}
      <div className="bg-gradient-to-br from-navy-950 via-navy-900 to-royal-900 text-white rounded-[28px] p-5 sm:p-8 shadow-ios border border-white/10">
        <div className="flex flex-col sm:flex-row items-center gap-4 sm:gap-5">
          <div className="w-20 h-20 rounded-[24px] bg-royal-600 flex items-center justify-center text-white text-2xl font-black border-2 border-white/25 shadow-md overflow-hidden flex-shrink-0">
            {existingAvatarUrl ? (
              <img src={existingAvatarUrl} alt={user?.fullName || 'User'} className="w-full h-full object-cover" />
            ) : (
              user?.fullName.charAt(0) || 'U'
            )}
          </div>

          <div className="text-center sm:text-left min-w-0 w-full">
            <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight text-white break-words">{user?.fullName}</h1>
            <p className="text-xs text-slate-300 mt-1 break-words">
              Matric No: <span className="font-mono font-bold text-white">{user?.matricNumber}</span>
            </p>
            <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2 mt-2.5">
              <span className="text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-white/15 text-royal-200 border border-white/15 uppercase tracking-wider">
                {user?.role} Account
              </span>
              <PaymentStatusBadge status={user?.paymentStatus || 'UNPAID'} size="sm" />
            </div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Personal Details */}
        <div className="ios-surface p-4 sm:p-6">
          <h2 className="text-base font-bold text-slate-900 dark:text-white mb-1">Personal Details</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
            Update your display name and profile picture.
          </p>

          {profileSuccess && (
            <div className="mb-4 p-3 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/60 text-xs text-emerald-800 dark:text-emerald-200 flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 flex-shrink-0" />
              <span>Profile updated and verified on server.</span>
            </div>
          )}

          {profileError && (
            <div className="mb-4 p-3 rounded-2xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800/60 text-xs text-rose-700 dark:text-rose-300 flex items-start gap-2">
              <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5" />
              <span>{profileError}</span>
            </div>
          )}

          <form onSubmit={handleSaveProfile} className="space-y-3.5 text-xs">
            <div>
              <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">Full Name</label>
              <div className="relative">
                <User className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  required
                  className="w-full min-h-[42px] bg-slate-100/80 dark:bg-slate-800 border border-slate-200 dark:border-white/10 rounded-2xl pl-10 pr-3 py-2 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-royal-500"
                />
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="block font-semibold text-slate-700 dark:text-slate-300">
                  Matriculation Number
                </label>
                <button
                  type="button"
                  onClick={openMatricModal}
                  className="inline-flex items-center gap-1 text-[11px] font-bold text-royal-600 dark:text-royal-400 hover:underline"
                >
                  <Edit3 className="w-3 h-3" />
                  <span>Edit</span>
                </button>
              </div>
              <div className="flex items-center gap-2">
                <div className="relative flex-1">
                  <Hash className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={user?.matricNumber || ''}
                    disabled
                    className="w-full min-h-[42px] bg-slate-100 dark:bg-slate-800/40 border border-slate-200 dark:border-white/10 rounded-2xl pl-10 pr-3 py-2 text-xs text-slate-500 cursor-not-allowed font-mono"
                  />
                </div>
                <button
                  type="button"
                  onClick={openMatricModal}
                  className="min-h-[42px] px-3.5 py-2 rounded-2xl bg-royal-50 dark:bg-royal-950/60 border border-royal-200 dark:border-royal-800/60 text-royal-700 dark:text-royal-300 font-semibold text-xs inline-flex items-center gap-1.5 hover:bg-royal-100 dark:hover:bg-royal-900/60 transition ios-press flex-shrink-0"
                >
                  <Edit3 className="w-3.5 h-3.5" />
                  <span>Edit</span>
                </button>
              </div>
              {matricUpdatedBanner && (
                <p className="mt-1.5 text-[11px] font-semibold text-emerald-700 dark:text-emerald-300 flex items-center gap-1">
                  <CheckCircle2 className="w-3.5 h-3.5 flex-shrink-0" />
                  <span>{matricUpdatedBanner}</span>
                </p>
              )}
            </div>

            <div>
              <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">Email Address</label>
              <div className="relative">
                <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="email"
                  value={user?.email || ''}
                  disabled
                  className="w-full min-h-[42px] bg-slate-100 dark:bg-slate-800/40 border border-slate-200 dark:border-white/10 rounded-2xl pl-10 pr-3 py-2 text-xs text-slate-500 cursor-not-allowed"
                />
              </div>
            </div>

            <div>
              <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">Profile Picture</label>
              {avatarError && (
                <div className="mb-2 p-2.5 rounded-xl bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 text-[11px] flex items-center gap-1.5">
                  <AlertCircle className="w-3.5 h-3.5 flex-shrink-0" />
                  <span>{avatarError}</span>
                </div>
              )}
              <div className="flex flex-col sm:flex-row sm:items-center gap-3 p-3 bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-white/10 rounded-2xl">
                <div className="w-14 h-14 rounded-2xl bg-royal-600 flex items-center justify-center text-white font-bold overflow-hidden border border-white/15 flex-shrink-0">
                  {displayedAvatar ? (
                    <img src={displayedAvatar} alt="Avatar Preview" className="w-full h-full object-cover" />
                  ) : (
                    <Camera className="w-6 h-6 text-royal-200" />
                  )}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex flex-wrap gap-2">
                    <label className="cursor-pointer inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-royal-600 hover:bg-royal-500 text-white font-semibold text-xs transition ios-press">
                      <Upload className="w-3.5 h-3.5" />
                      <span>Choose Photo</span>
                      <input
                        type="file"
                        accept="image/*"
                        onChange={handleAvatarFileChange}
                        className="hidden"
                      />
                    </label>
                    {displayedAvatar && (
                      <button
                        type="button"
                        onClick={() => {
                          setPendingAvatar(null);
                          setRemoveAvatar(true);
                        }}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-semibold transition ios-press"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Remove</span>
                      </button>
                    )}
                  </div>
                  <p className="text-[10px] text-slate-400 mt-1">JPG, PNG, WEBP up to 3MB</p>
                </div>
              </div>
            </div>

            <button
              type="submit"
              disabled={isSavingProfile}
              className="w-full min-h-[44px] bg-royal-600 hover:bg-royal-500 text-white font-semibold py-2.5 px-4 rounded-2xl text-xs shadow-sm transition flex items-center justify-center gap-1.5 disabled:opacity-50 ios-press"
            >
              {isSavingProfile ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
              <span>{isSavingProfile ? 'Saving Profile…' : 'Save Profile Changes'}</span>
            </button>
          </form>
        </div>

        {/* Change Password */}
        <div className="ios-surface p-4 sm:p-6">
          <h2 className="text-base font-bold text-slate-900 dark:text-white mb-1">Security & Password</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
            Keep your portal credentials protected.
          </p>

          {passwordSuccess && (
            <div className="mb-4 p-3 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/60 text-xs text-emerald-800 dark:text-emerald-200 flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 flex-shrink-0" />
              <span>Password updated successfully.</span>
            </div>
          )}

          {passwordError && (
            <div className="mb-4 p-3 rounded-2xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800/60 text-xs text-rose-700 dark:text-rose-300 flex items-center gap-2">
              <AlertCircle className="w-4 h-4 flex-shrink-0" />
              <span>{passwordError}</span>
            </div>
          )}

          <form onSubmit={handleUpdatePassword} className="space-y-3.5 text-xs">
            <div>
              <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">Current Password</label>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="password"
                  value={currentPass}
                  onChange={(e) => setCurrentPass(e.target.value)}
                  placeholder="••••••••"
                  className="w-full min-h-[42px] bg-slate-100/80 dark:bg-slate-800 border border-slate-200 dark:border-white/10 rounded-2xl pl-10 pr-3 py-2 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-royal-500"
                />
              </div>
            </div>

            <div>
              <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">New Password</label>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="password"
                  value={newPass}
                  onChange={(e) => setNewPass(e.target.value)}
                  placeholder="At least 6 characters"
                  className="w-full min-h-[42px] bg-slate-100/80 dark:bg-slate-800 border border-slate-200 dark:border-white/10 rounded-2xl pl-10 pr-3 py-2 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-royal-500"
                />
              </div>
            </div>

            <div>
              <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">Confirm New Password</label>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="password"
                  value={confirmPass}
                  onChange={(e) => setConfirmPass(e.target.value)}
                  placeholder="Repeat new password"
                  className="w-full min-h-[42px] bg-slate-100/80 dark:bg-slate-800 border border-slate-200 dark:border-white/10 rounded-2xl pl-10 pr-3 py-2 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-royal-500"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={isSavingPassword}
              className="w-full min-h-[44px] bg-slate-800 dark:bg-slate-700 hover:bg-slate-900 dark:hover:bg-slate-600 text-white font-semibold py-2.5 px-4 rounded-2xl text-xs shadow-sm transition flex items-center justify-center gap-1.5 disabled:opacity-50 ios-press"
            >
              {isSavingPassword ? <Loader2 className="w-4 h-4 animate-spin" /> : <ShieldCheck className="w-4 h-4" />}
              <span>{isSavingPassword ? 'Updating…' : 'Update Password'}</span>
            </button>
          </form>
        </div>
      </div>

      {/* Appearance Selector */}
      <div className="ios-surface p-4 sm:p-6">
        <h3 className="text-sm font-bold text-slate-900 dark:text-white mb-1">Appearance & Interface Theme</h3>
        <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
          Choose Light or Dark appearance across UNICAL CS HUB.
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <button
            type="button"
            onClick={() => setTheme('light')}
            className={`min-h-[64px] p-4 rounded-2xl border flex items-center gap-3.5 transition text-left ios-press ${
              theme === 'light'
                ? 'bg-royal-50/90 border-royal-400 text-royal-950 shadow-xs'
                : 'bg-slate-50 dark:bg-slate-800/60 border-slate-200 dark:border-white/10 text-slate-700 dark:text-slate-300'
            }`}
          >
            <div className={`p-2.5 rounded-xl ${theme === 'light' ? 'bg-royal-600 text-white' : 'bg-slate-200 dark:bg-slate-700 text-slate-600 dark:text-slate-300'}`}>
              <Sun className="w-5 h-5" />
            </div>
            <div>
              <div className="font-bold text-xs">Light Theme</div>
              <div className="text-[11px] opacity-75">Crisp Apple system surface</div>
            </div>
          </button>

          <button
            type="button"
            onClick={() => setTheme('dark')}
            className={`min-h-[64px] p-4 rounded-2xl border flex items-center gap-3.5 transition text-left ios-press ${
              theme === 'dark'
                ? 'bg-royal-950/60 border-royal-500 text-white shadow-glow'
                : 'bg-slate-50 dark:bg-slate-800/60 border-slate-200 dark:border-white/10 text-slate-700 dark:text-slate-300'
            }`}
          >
            <div className={`p-2.5 rounded-xl ${theme === 'dark' ? 'bg-royal-600 text-white' : 'bg-slate-200 dark:bg-slate-700 text-slate-600 dark:text-slate-300'}`}>
              <Moon className="w-5 h-5" />
            </div>
            <div>
              <div className="font-bold text-xs">Dark Theme</div>
              <div className="text-[11px] opacity-75">High-contrast navy surface</div>
            </div>
          </button>
        </div>
      </div>

      {/* Active Signed Session */}
      <div className="ios-surface p-4 sm:p-6">
        <h3 className="text-sm font-bold text-slate-900 dark:text-white mb-1">Active Authenticated Session</h3>
        <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
          Current browser session verified via signed token.
        </p>

        <div className="p-4 rounded-2xl bg-slate-50/90 dark:bg-slate-800/60 border border-slate-200/70 dark:border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
          <div className="flex items-start sm:items-center gap-3 min-w-0">
            <div className="p-2.5 rounded-xl bg-royal-100 dark:bg-royal-950/70 text-royal-700 dark:text-royal-300 flex-shrink-0">
              <Smartphone className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <div className="font-bold text-slate-900 dark:text-white flex flex-wrap items-center gap-2">
                <span>This Browser</span>
                <span className="text-[10px] bg-emerald-100 dark:bg-emerald-950/70 text-emerald-700 dark:text-emerald-300 font-bold px-2 py-0.5 rounded-full">
                  Active Token
                </span>
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400 break-words mt-0.5">
                {typeof navigator !== 'undefined' ? navigator.platform : 'Web Client'} • Authenticated as <span className="break-all">{user?.email}</span>
              </div>
            </div>
          </div>
          <span className="text-emerald-600 dark:text-emerald-400 font-semibold text-[11px] flex-shrink-0 self-start sm:self-center">
            Verified
          </span>
        </div>
      </div>

      {/* Matriculation Number OTP Verification Modal */}
      <IosModalSheet
        isOpen={showMatricModal}
        onClose={() => { if (!matricBusy) setShowMatricModal(false); }}
        title="Change Matriculation Number"
        subtitle={`Email OTP verification will be sent to ${user?.email || 'your registered email'}`}
        icon={<Hash className="w-4 h-4" />}
        maxWidth="max-w-md"
      >
        <div className="space-y-4 text-xs">
          {matricError && (
            <div className="p-3 rounded-2xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800/60 text-rose-700 dark:text-rose-300 flex items-start gap-2">
              <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5" />
              <span>{matricError}</span>
            </div>
          )}

          {matricInfo && (
            <div className="p-3 rounded-2xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800/60 text-emerald-800 dark:text-emerald-200 flex items-start gap-2">
              <CheckCircle2 className="w-4 h-4 flex-shrink-0 mt-0.5" />
              <span>{matricInfo}</span>
            </div>
          )}

          {matricStep === 'ENTER_NEW' ? (
            <form onSubmit={handleRequestMatricOtp} className="space-y-3.5">
              <div>
                <label className="block font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  Current Number
                </label>
                <input
                  type="text"
                  disabled
                  value={user?.matricNumber || ''}
                  className="w-full min-h-[40px] bg-slate-100 dark:bg-slate-800/50 border border-slate-200 dark:border-white/10 rounded-xl px-3 font-mono text-slate-500"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  New Matriculation / Registration Number
                </label>
                <input
                  type="text"
                  required
                  value={newMatricInput}
                  onChange={(e) => setNewMatricInput(e.target.value)}
                  placeholder="e.g. 24/095144123"
                  className="w-full min-h-[42px] bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-white/10 rounded-xl px-3 font-mono uppercase text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-royal-500"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  disabled={matricBusy}
                  onClick={() => setShowMatricModal(false)}
                  className="min-h-[40px] px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={matricBusy}
                  className="min-h-[40px] px-4 py-2 rounded-xl bg-royal-600 hover:bg-royal-500 text-white font-bold inline-flex items-center gap-2 disabled:opacity-60 ios-press"
                >
                  {matricBusy && <Loader2 className="w-4 h-4 animate-spin" />}
                  <span>{matricBusy ? 'Sending Code…' : 'Send OTP Code'}</span>
                </button>
              </div>
            </form>
          ) : (
            <form onSubmit={handleConfirmMatricChange} className="space-y-3.5">
              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200/70 dark:border-white/10 flex items-center justify-between gap-2">
                <div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">New Matriculation Number</div>
                  <div className="font-mono font-bold text-slate-900 dark:text-white">{newMatricInput}</div>
                </div>
                <button
                  type="button"
                  disabled={matricBusy}
                  onClick={() => {
                    setMatricStep('ENTER_NEW');
                    setMatricError(null);
                  }}
                  className="text-[11px] font-semibold text-royal-600 dark:text-royal-400 hover:underline"
                >
                  Change
                </button>
              </div>

              <div>
                <label className="block font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  6-Digit Email Verification Code
                </label>
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={6}
                  required
                  value={matricOtpInput}
                  onChange={(e) => setMatricOtpInput(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  placeholder="Enter 6-digit OTP"
                  className="w-full min-h-[44px] bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-white/10 rounded-xl px-3 font-mono text-center text-base tracking-[0.35em] text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-royal-500"
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
                <button
                  type="button"
                  disabled={matricBusy || matricCooldown > 0}
                  onClick={() => handleRequestMatricOtp()}
                  className="text-xs font-semibold text-royal-600 dark:text-royal-400 hover:underline disabled:opacity-50 disabled:no-underline"
                >
                  {matricCooldown > 0 ? `Resend code in ${matricCooldown}s` : 'Resend Code'}
                </button>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={matricBusy}
                    onClick={() => setShowMatricModal(false)}
                    className="min-h-[40px] px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 font-semibold"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={matricBusy || matricOtpInput.length !== 6}
                    className="min-h-[40px] px-4 py-2 rounded-xl bg-royal-600 hover:bg-royal-500 text-white font-bold inline-flex items-center gap-2 disabled:opacity-60 ios-press"
                  >
                    {matricBusy && <Loader2 className="w-4 h-4 animate-spin" />}
                    <span>{matricBusy ? 'Verifying…' : 'Verify & Update'}</span>
                  </button>
                </div>
              </div>
            </form>
          )}
        </div>
      </IosModalSheet>
    </div>
  );
};
