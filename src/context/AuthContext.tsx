import React, { createContext, useContext, useState, useEffect } from 'react';
import { UserProfile, PaymentStatus, AdminPermission } from '../types';
import { EmailService } from '../lib/emailService';
import { ApiSync } from '../lib/apiSync';
import { MockStore } from '../lib/mockStore';

// ============================================================
// IMPORTANT: Custom Email OTP Auth + Server HMAC Token Session
// Strictly rejects unverified accounts & zombie tokenless sessions.
// ============================================================

export const ADMIN_EMAIL = 'divineinyang636@gmail.com';
const DEVICE_CHALLENGE_KEY = 'unical_hub_device_challenge';

export interface PendingDeviceChallenge {
  email: string;
  maskedEmail: string;
  challengeToken: string;
  message?: string;
  expiresAt: number;
  cooldownUntil?: number;
}

export const isSuperAdminUser = (user: UserProfile | null): boolean => {
  if (!user) return false;
  return user.email.trim().toLowerCase() === ADMIN_EMAIL;
};

export const isAdminUser = (user: UserProfile | null): boolean => {
  if (!user) return false;
  return isSuperAdminUser(user) || user.role === 'admin' || user.adminRole === 'ADMIN';
};

export const hasPermissionForUser = (user: UserProfile | null, perm: AdminPermission): boolean => {
  if (!user) return false;
  if (isSuperAdminUser(user) || user.adminRole === 'SUPER_ADMIN') return true;
  if (user.role !== 'admin') return false;
  return Array.isArray(user.adminPermissions) && user.adminPermissions.includes(perm);
};

interface AuthContextType {
  user: UserProfile | null;
  isAdmin: boolean;
  isSuperAdmin: boolean;
  hasPermission: (perm: AdminPermission) => boolean;
  isLoading: boolean;
  sessionNotice: string | null;
  clearSessionNotice: () => void;
  pendingDeviceChallenge: PendingDeviceChallenge | null;
  clearDeviceChallenge: () => void;
  registeredUsers: UserProfile[];
  login: (
    email: string,
    pass: string
  ) => Promise<{
    success: boolean;
    error?: string;
    requiresDeviceVerification?: boolean;
    email?: string;
    maskedEmail?: string;
    challengeToken?: string;
    cooldownSeconds?: number;
    retryAfterSeconds?: number;
    message?: string;
  }>;
  verifyDeviceOtp: (
    email: string,
    otp: string,
    challengeToken: string
  ) => Promise<{ success: boolean; deviceApproved?: boolean; error?: string }>;
  resendDeviceOtp: (
    email: string,
    challengeToken: string
  ) => Promise<{ success: boolean; cooldownSeconds?: number; retryAfterSeconds?: number; error?: string }>;
  logout: () => void;
  sendRegistrationOtp: (
    email: string,
    fullName: string,
    matricNumber: string
  ) => Promise<{ success: boolean; delivered?: boolean; error?: string }>;
  verifyRegistrationOtp: (email: string, otp: string, password: string) => Promise<{ success: boolean; error?: string }>;
  sendForgotPasswordOtp: (email: string) => Promise<{ success: boolean; delivered?: boolean; error?: string }>;
  resetPasswordWithOtp: (email: string, otp: string, newPass: string) => Promise<{ success: boolean; error?: string }>;
  changePassword: (currentPassword: string, newPassword: string) => Promise<{ success: boolean; error?: string }>;
  markPaymentPending: () => void;
  getOtpInfo: (email: string) => { code?: string; expiresAt?: number; delivered?: boolean; meta?: { fullName?: string; matricNumber?: string } } | null;
  updateProfile: (
    updates: Partial<UserProfile> & { avatarBase64?: string; avatarFileName?: string; mimeType?: string }
  ) => Promise<{ success: boolean; error?: string }>;
  requestMatricChangeOtp: (
    newMatricNumber: string
  ) => Promise<{ success: boolean; email?: string; cooldownSeconds?: number; retryAfterSeconds?: number; error?: string }>;
  confirmMatricChange: (
    newMatricNumber: string,
    otp: string
  ) => Promise<{ success: boolean; error?: string }>;
  banUser: (studentId: string, reason?: string) => Promise<{ success: boolean; error?: string }>;
  unbanUser: (studentId: string) => Promise<{ success: boolean; error?: string }>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

const DEFAULT_USERS: UserProfile[] = [
  {
    id: 'user-admin-divine',
    email: ADMIN_EMAIL,
    fullName: 'LEGEND',
    matricNumber: '23/095144000',
    role: 'admin',
    isEmailVerified: true,
    paymentStatus: 'APPROVED',
    avatarUrl: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=300&q=80',
    createdAt: '2026-11-01T08:00:00Z',
  },
];

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [registeredUsers, setRegisteredUsers] = useState<UserProfile[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [sessionNotice, setSessionNotice] = useState<string | null>(null);
  const [pendingDeviceChallenge, setPendingDeviceChallenge] = useState<PendingDeviceChallenge | null>(() => {
    try {
      const raw = sessionStorage.getItem(DEVICE_CHALLENGE_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw) as PendingDeviceChallenge;
      if (parsed?.challengeToken && parsed?.expiresAt && parsed.expiresAt > Date.now()) {
        return parsed;
      }
      sessionStorage.removeItem(DEVICE_CHALLENGE_KEY);
    } catch {}
    return null;
  });

  const saveDeviceChallenge = (challenge: PendingDeviceChallenge | null) => {
    setPendingDeviceChallenge(challenge);
    try {
      if (challenge) {
        sessionStorage.setItem(DEVICE_CHALLENGE_KEY, JSON.stringify(challenge));
      } else {
        sessionStorage.removeItem(DEVICE_CHALLENGE_KEY);
      }
    } catch {}
  };

  const clearDeviceChallenge = () => saveDeviceChallenge(null);

  const [otpStore, setOtpStore] = useState<
    Record<string, { expiresAt: number; delivered?: boolean; meta?: { fullName?: string; matricNumber?: string } }>
  >(() => {
    try {
      const saved =
        sessionStorage.getItem('unical_hub_otp_store') ||
        localStorage.getItem('unical_hub_otp_store');
      if (saved) return JSON.parse(saved);
    } catch {}
    return {};
  });

  const saveOtpStore = (
    newStore: Record<string, { expiresAt: number; delivered?: boolean; meta?: { fullName?: string; matricNumber?: string } }>
  ) => {
    setOtpStore(newStore);
    const serialized = JSON.stringify(newStore);
    try {
      sessionStorage.setItem('unical_hub_otp_store', serialized);
    } catch {}
    try {
      localStorage.setItem('unical_hub_otp_store', serialized);
    } catch {}
  };

  const savePassword = (_email: string, _password: string) => {
    // Do not store plaintext passwords in browser storage
    try {
      localStorage.removeItem('unical_hub_passwords');
    } catch {}
  };

  const sanitizeUsers = (list: UserProfile[]): UserProfile[] => {
    if (!Array.isArray(list)) return DEFAULT_USERS;
    return list.filter((u) => {
      if (!u || !u.email) return false;
      const em = u.email.trim().toLowerCase();
      return (
        em !== 'emeka@example.com' &&
        em !== 'blessing@example.com' &&
        u.id !== 'student-emeka' &&
        u.id !== 'student-blessing'
      );
    });
  };

  const syncRemoteUsers = async () => {
    try {
      const hub = await ApiSync.fetchHubState();
      if (!hub) return;

      const activeSessionRaw = localStorage.getItem('unical_hub_current_user');
      const cur: UserProfile | null = activeSessionRaw ? JSON.parse(activeSessionRaw) : null;

      // Prevent zombie tokenless sessions that would fail server mutations silently
      if (!hub._authenticated) {
        if (cur && ApiSync.getAuthToken()) {
          ApiSync.setAuthToken(null);
          setUser(null);
          localStorage.removeItem('unical_hub_current_user');
          MockStore.clearPersonalDataOnLogout();
          setSessionNotice('Your session expired. Please sign in again to continue.');
        }
        return;
      }

      if (!Array.isArray(hub.users)) return;

      const isCurAdmin = Boolean(cur && (cur.email?.trim().toLowerCase() === ADMIN_EMAIL || cur.role === 'admin'));
      const remoteUsers: UserProfile[] = sanitizeUsers(hub.users);

      if (isCurAdmin && remoteUsers.length > 1) {
        setRegisteredUsers(remoteUsers);
        localStorage.setItem('unical_hub_registered_users', JSON.stringify(remoteUsers));
      } else if (cur) {
        const updatedList = sanitizeUsers(
          remoteUsers.filter((u) => u.id === cur.id || u.email.toLowerCase() === cur.email?.toLowerCase())
        );
        if (updatedList.length > 0) setRegisteredUsers(updatedList);
      }

      if (cur) {
        const match = remoteUsers.find((u) => u.id === cur.id || u.email.toLowerCase() === cur.email?.toLowerCase());
        if (match) {
          const matchIsSuper = match.email?.trim().toLowerCase() === ADMIN_EMAIL;
          if (match.isBanned && !matchIsSuper) {
            ApiSync.setAuthToken(null);
            setUser(null);
            localStorage.removeItem('unical_hub_current_user');
            MockStore.clearPersonalDataOnLogout();
            setSessionNotice(`Account suspended (${match.banReason || 'Contact administrator'}).`);
          } else {
            const nextRole = matchIsSuper ? 'admin' : (match.role || cur.role);
            const nextAdminRole = matchIsSuper ? 'SUPER_ADMIN' : (match.adminRole ?? cur.adminRole ?? null);
            const nextPerms = matchIsSuper ? cur.adminPermissions : (match.adminPermissions ?? cur.adminPermissions ?? []);
            const permsChanged = JSON.stringify(nextPerms || []) !== JSON.stringify(cur.adminPermissions || []);
            if (
              match.paymentStatus !== cur.paymentStatus ||
              match.isBanned !== cur.isBanned ||
              match.fullName !== cur.fullName ||
              match.avatarUrl !== cur.avatarUrl ||
              nextRole !== cur.role ||
              nextAdminRole !== cur.adminRole ||
              permsChanged
            ) {
              const updatedCur: UserProfile = {
                ...cur,
                fullName: match.fullName,
                avatarUrl: match.avatarUrl,
                paymentStatus: match.paymentStatus,
                isBanned: match.isBanned,
                role: nextRole,
                adminRole: nextAdminRole,
                adminPermissions: nextPerms,
              };
              setUser(updatedCur);
              localStorage.setItem('unical_hub_current_user', JSON.stringify(updatedCur));
            }
          }
        }
      }
    } catch (err) {
      console.warn('Sync remote users notice:', err);
    }
  };

  useEffect(() => {
    try {
      localStorage.removeItem('unical_hub_passwords');
    } catch {}

    const unsubInvalidSession = ApiSync.onSessionInvalidated((payload) => {
      ApiSync.setAuthToken(null);
      setUser(null);
      localStorage.removeItem('unical_hub_current_user');
      MockStore.clearPersonalDataOnLogout();
      setSessionNotice(
        payload.displaced
          ? 'Your account was signed in on another device. For your security, this session has ended.'
          : payload.message || 'Your session expired. Please sign in again to continue.'
      );
    });

    try {
      const storedUsersRaw = localStorage.getItem('unical_hub_registered_users');
      let usersList: UserProfile[] = storedUsersRaw ? JSON.parse(storedUsersRaw) : [];
      usersList = sanitizeUsers(usersList);
      if (usersList.length === 0) {
        usersList = DEFAULT_USERS;
        localStorage.setItem('unical_hub_registered_users', JSON.stringify(DEFAULT_USERS));
      }
      setRegisteredUsers(usersList);

      const activeSessionRaw = localStorage.getItem('unical_hub_current_user');
      const token = ApiSync.getAuthToken();
      if (activeSessionRaw && token) {
        const parsed = JSON.parse(activeSessionRaw);
        if (parsed.email && parsed.email.trim().toLowerCase() === ADMIN_EMAIL) {
          parsed.role = 'admin';
          parsed.adminRole = 'SUPER_ADMIN';
        } else if (parsed.role === 'admin' && parsed.adminRole === 'ADMIN') {
          parsed.role = 'admin';
        } else {
          parsed.role = 'student';
          parsed.adminRole = null;
          parsed.adminPermissions = [];
        }
        setUser(parsed);
      } else {
        if (activeSessionRaw && !token) {
          localStorage.removeItem('unical_hub_current_user');
          setSessionNotice('Please sign in again to activate secure server synchronization.');
        }
        setUser(null);
      }
    } catch (e) {
      console.error('Auth initialization error:', e);
      setUser(null);
    } finally {
      setIsLoading(false);
    }

    syncRemoteUsers();
    const interval = setInterval(syncRemoteUsers, 15000);
    return () => {
      clearInterval(interval);
      unsubInvalidSession();
    };
  }, []);

  const completeAuthenticatedSession = async (rawUser: any, emailForAdminCheck: string) => {
    const isOwner = emailForAdminCheck.trim().toLowerCase() === ADMIN_EMAIL;
    const isDelegated = !isOwner && (rawUser?.role === 'admin' || rawUser?.adminRole === 'ADMIN');
    const authedUser: UserProfile = {
      ...rawUser,
      role: isOwner || isDelegated ? 'admin' : 'student',
      adminRole: isOwner ? 'SUPER_ADMIN' : isDelegated ? 'ADMIN' : null,
      adminPermissions: Array.isArray(rawUser?.adminPermissions) ? rawUser.adminPermissions : [],
    };
    saveDeviceChallenge(null);
    setSessionNotice(null);
    localStorage.setItem('unical_hub_current_user', JSON.stringify(authedUser));
    MockStore.resetSessionForUser(authedUser.email);
    setUser(authedUser);
    await syncRemoteUsers();
    await MockStore.forceSync();
  };

  const login = async (email: string, pass: string) => {
    // CRITICAL FIX: Never toggle global `isLoading` during login(), because App.tsx unmounts
    // LoginPage while isLoading=true — wiping the new-device OTP challenge state!
    try {
      const normalizedEmail = email.trim().toLowerCase();
      const serverLogin = await ApiSync.login(normalizedEmail, pass);

      if (serverLogin.success && serverLogin.requiresDeviceVerification && serverLogin.challengeToken) {
        const challenge: PendingDeviceChallenge = {
          email: serverLogin.email || normalizedEmail,
          maskedEmail: serverLogin.maskedEmail || normalizedEmail,
          challengeToken: serverLogin.challengeToken,
          message: serverLogin.message,
          expiresAt: Date.now() + 10 * 60 * 1000,
          cooldownUntil: Date.now() + (serverLogin.cooldownSeconds || 60) * 1000,
        };
        saveDeviceChallenge(challenge);
        return {
          success: true,
          requiresDeviceVerification: true,
          email: challenge.email,
          maskedEmail: challenge.maskedEmail,
          challengeToken: challenge.challengeToken,
          cooldownSeconds: serverLogin.cooldownSeconds || 60,
          message: challenge.message,
        };
      }

      if (serverLogin.success && serverLogin.user) {
        await completeAuthenticatedSession(serverLogin.user, normalizedEmail);
        savePassword(normalizedEmail, pass);
        return { success: true };
      }

      if (
        serverLogin &&
        serverLogin.error &&
        !serverLogin.error.includes('Network error') &&
        !serverLogin.error.includes('Failed to fetch')
      ) {
        return {
          success: false,
          retryAfterSeconds: serverLogin.retryAfterSeconds,
          error: serverLogin.error,
        };
      }

      return {
        success: false,
        error: serverLogin?.error || 'Could not reach authentication server. Check your internet connection.',
      };
    } catch (err: any) {
      return { success: false, error: err.message || 'Login failed.' };
    }
  };

  const verifyDeviceOtp = async (email: string, otp: string, challengeToken: string) => {
    try {
      const normalizedEmail = email.trim().toLowerCase();
      const res = await ApiSync.verifyDeviceOtp(normalizedEmail, otp, challengeToken);
      if (res.success && res.user) {
        await completeAuthenticatedSession(res.user, normalizedEmail);
        return { success: true, deviceApproved: Boolean(res.deviceApproved) };
      }
      return { success: false, error: res.error || 'Could not verify new device code.' };
    } catch (err: any) {
      return { success: false, error: err?.message || 'Device verification failed.' };
    }
  };

  const resendDeviceOtp = async (email: string, challengeToken: string) => {
    const res = await ApiSync.resendDeviceOtp(email.trim().toLowerCase(), challengeToken);
    if (!res.success) {
      return {
        success: false,
        retryAfterSeconds: res.retryAfterSeconds,
        error: res.error || 'Could not resend security code.',
      };
    }
    if (pendingDeviceChallenge) {
      saveDeviceChallenge({
        ...pendingDeviceChallenge,
        expiresAt: Date.now() + 10 * 60 * 1000,
        cooldownUntil: Date.now() + (res.cooldownSeconds || 60) * 1000,
      });
    }
    return { success: true, cooldownSeconds: res.cooldownSeconds || 60 };
  };

  const logout = () => {
    ApiSync.logoutRemotely().finally(() => {
      ApiSync.setAuthToken(null);
    });
    setUser(null);
    localStorage.removeItem('unical_hub_current_user');
    MockStore.clearPersonalDataOnLogout();
  };

  const banUser = async (studentId: string, reason?: string): Promise<{ success: boolean; error?: string }> => {
    const target = registeredUsers.find((u) => u.id === studentId);
    const ok = await ApiSync.updateUserBanStatus(studentId, true, reason, target?.email);
    if (!ok) {
      return { success: false, error: 'Failed to suspend user on server.' };
    }

    const updated = registeredUsers.map((u) => {
      if (u.id === studentId && u.role !== 'admin') {
        return {
          ...u,
          isBanned: true,
          bannedAt: new Date().toISOString(),
          banReason: reason || 'Suspended by Super Administrator',
        };
      }
      return u;
    });
    setRegisteredUsers(updated);
    localStorage.setItem('unical_hub_registered_users', JSON.stringify(updated));

    if (user && user.id === studentId && user.role !== 'admin') {
      logout();
    }
    return { success: true };
  };

  const unbanUser = async (studentId: string): Promise<{ success: boolean; error?: string }> => {
    const target = registeredUsers.find((u) => u.id === studentId);
    const ok = await ApiSync.updateUserBanStatus(studentId, false, undefined, target?.email);
    if (!ok) {
      return { success: false, error: 'Failed to lift user suspension on server.' };
    }

    const updated = registeredUsers.map((u) => {
      if (u.id === studentId) {
        return {
          ...u,
          isBanned: false,
          bannedAt: undefined,
          banReason: undefined,
        };
      }
      return u;
    });
    setRegisteredUsers(updated);
    localStorage.setItem('unical_hub_registered_users', JSON.stringify(updated));
    return { success: true };
  };

  const sendRegistrationOtp = async (
    email: string,
    fullName: string,
    matricNumber: string
  ): Promise<{ success: boolean; delivered?: boolean; error?: string }> => {
    const normalizedEmail = email.trim().toLowerCase();
    const trimmedMatric = matricNumber.trim().toUpperCase();

    const existsCheck = await ApiSync.pushUpdate('CHECK_USER_EXISTS', {
      email: normalizedEmail,
      matricNumber: trimmedMatric,
    });
    if (existsCheck?.success) {
      if ((existsCheck as any).exists) {
        return {
          success: false,
          error: 'An account with this email or matriculation number already exists. Please log in.',
        };
      }
    } else {
      const existsLocal = registeredUsers.some(
        (u) =>
          u.email.toLowerCase() === normalizedEmail ||
          (trimmedMatric && u.matricNumber.toUpperCase() === trimmedMatric)
      );
      if (existsLocal) {
        return {
          success: false,
          error: 'An account with this email or matriculation number already exists. Please log in.',
        };
      }
    }

    const existingMeta = otpStore[normalizedEmail]?.meta;
    const trimmedName = fullName.trim();
    const finalFullName =
      trimmedName && trimmedName.toLowerCase() !== 'student'
        ? trimmedName
        : existingMeta?.fullName || trimmedName || 'Student';
    const finalMatricNumber = trimmedMatric || existingMeta?.matricNumber || '';

    const expiresAt = Date.now() + 10 * 60 * 1000;

    const dispatchResult = await EmailService.dispatchOtpEmail({
      to: normalizedEmail,
      fullName: finalFullName,
      matricNumber: finalMatricNumber,
      type: 'REGISTRATION_OTP',
    });

    if (!dispatchResult.delivered) {
      return {
        success: false,
        delivered: false,
        error:
          dispatchResult.error ||
          'Verification email could not be delivered. Please verify your email address or contact the Course Representative.',
      };
    }

    saveOtpStore({
      ...otpStore,
      [normalizedEmail]: {
        expiresAt,
        delivered: true,
        meta: { fullName: finalFullName, matricNumber: finalMatricNumber },
      },
    });

    return { success: true, delivered: true };
  };

  const verifyRegistrationOtp = async (
    email: string,
    otp: string,
    password: string
  ): Promise<{ success: boolean; error?: string }> => {
    const normalizedEmail = email.trim().toLowerCase();
    const cleanOtp = otp.replace(/\D/g, '');
    if (!normalizedEmail) {
      return { success: false, error: 'Email address is missing. Please restart registration.' };
    }
    if (cleanOtp.length !== 6) {
      return { success: false, error: 'Please enter the complete 6-digit verification code.' };
    }
    if (!password || password.length < 6) {
      return { success: false, error: 'Please enter your password (at least 6 characters) to complete activation.' };
    }

    const record = otpStore[normalizedEmail];

    const serverReg = await ApiSync.registerUser({
      email: normalizedEmail,
      otp: cleanOtp,
      password,
      fullName: record?.meta?.fullName || 'Student',
      matricNumber: record?.meta?.matricNumber || undefined,
    });

    if (!serverReg || !serverReg.success || !serverReg.user) {
      return {
        success: false,
        error: serverReg?.error || 'Verification failed. Please check the 6-digit code or request a new one.',
      };
    }

    const newUser: UserProfile = {
      ...serverReg.user,
      isEmailVerified: true,
    };
    const deduped = registeredUsers.filter((u) => u.email.toLowerCase() !== normalizedEmail && u.id !== newUser.id);
    const updated = [newUser, ...deduped];
    setRegisteredUsers(updated);
    localStorage.setItem('unical_hub_registered_users', JSON.stringify(updated));
    savePassword(normalizedEmail, password);

    setSessionNotice(null);
    localStorage.setItem('unical_hub_current_user', JSON.stringify(newUser));
    MockStore.resetSessionForUser(newUser.email);
    setUser(newUser);

    const nextOtpStore = { ...otpStore };
    delete nextOtpStore[normalizedEmail];
    saveOtpStore(nextOtpStore);

    await MockStore.forceSync();
    return { success: true };
  };

  const sendForgotPasswordOtp = async (
    email: string
  ): Promise<{ success: boolean; delivered?: boolean; error?: string }> => {
    const normalizedEmail = email.trim().toLowerCase();
    const localMatch = registeredUsers.find((u) => u.email.toLowerCase() === normalizedEmail);
    let accountExists = Boolean(localMatch);
    if (!accountExists) {
      const check = await ApiSync.pushUpdate('CHECK_USER_EXISTS', { email: normalizedEmail });
      accountExists = Boolean(check?.success && (check as any).emailMatch);
    }

    if (!accountExists) {
      return { success: false, error: 'No account is registered with this email address.' };
    }

    const expiresAt = Date.now() + 10 * 60 * 1000;

    const dispatchResult = await EmailService.dispatchOtpEmail({
      to: normalizedEmail,
      fullName: localMatch?.fullName || 'Student',
      type: 'PASSWORD_RESET_OTP',
    });

    if (!dispatchResult.delivered) {
      return {
        success: false,
        delivered: false,
        error:
          dispatchResult.error ||
          'Password reset email could not be delivered. Please contact Course Representative LEGEND.',
      };
    }

    saveOtpStore({
      ...otpStore,
      ['reset_' + normalizedEmail]: {
        expiresAt,
        delivered: true,
      },
    });

    return { success: true, delivered: true };
  };

  const getOtpInfo = (email: string) => {
    const normalizedEmail = email.trim().toLowerCase();
    return otpStore[normalizedEmail] || otpStore['reset_' + normalizedEmail] || null;
  };

  const resetPasswordWithOtp = async (
    email: string,
    otp: string,
    newPass: string
  ): Promise<{ success: boolean; error?: string }> => {
    const normalizedEmail = email.trim().toLowerCase();
    const cleanOtp = otp.replace(/\D/g, '');
    if (cleanOtp.length !== 6) {
      return { success: false, error: 'Please enter the complete 6-digit recovery code.' };
    }
    if (!newPass || newPass.length < 6) {
      return { success: false, error: 'Password must be at least 6 characters.' };
    }

    const serverRes = await ApiSync.resetPassword({
      email: normalizedEmail,
      otp: cleanOtp,
      newPassword: newPass,
    });
    if (!serverRes || !serverRes.success) {
      return { success: false, error: serverRes?.error || 'Failed to reset password on server.' };
    }
    savePassword(normalizedEmail, newPass);

    const nextOtpStore = { ...otpStore };
    delete nextOtpStore['reset_' + normalizedEmail];
    saveOtpStore(nextOtpStore);

    return { success: true };
  };

  const changePassword = async (
    currentPassword: string,
    newPassword: string
  ): Promise<{ success: boolean; error?: string }> => {
    if (!user) return { success: false, error: 'Not signed in.' };
    const res = await ApiSync.changePasswordRemotely(currentPassword, newPassword);
    if (!res || !res.success) {
      return { success: false, error: res?.error || 'Could not update password on server.' };
    }
    savePassword(user.email.trim().toLowerCase(), newPassword);
    return { success: true };
  };

  const markPaymentPending = () => {
    if (!user || user.paymentStatus === 'APPROVED') return;
    const updated = { ...user, paymentStatus: 'PENDING' as PaymentStatus };
    setUser(updated);
    localStorage.setItem('unical_hub_current_user', JSON.stringify(updated));
  };

  const updateProfile = async (
    updates: Partial<UserProfile> & { avatarBase64?: string; avatarFileName?: string; mimeType?: string }
  ): Promise<{ success: boolean; error?: string }> => {
    if (!user) return { success: false, error: 'Not signed in.' };

    const res = await ApiSync.updateOwnProfileRemotely({
      fullName: updates.fullName,
      avatarUrl: updates.avatarUrl,
      avatarBase64: updates.avatarBase64,
      avatarFileName: updates.avatarFileName,
      mimeType: updates.mimeType,
    });

    if (!res.success || !res.record) {
      return { success: false, error: res.error || 'Failed to save profile changes on server.' };
    }

    const updated: UserProfile = {
      ...user,
      fullName: res.record.fullName,
      avatarUrl: res.record.avatarUrl,
    };
    setUser(updated);
    localStorage.setItem('unical_hub_current_user', JSON.stringify(updated));

    const all = registeredUsers.map((u) => (u.id === user.id ? updated : u));
    setRegisteredUsers(all);
    localStorage.setItem('unical_hub_registered_users', JSON.stringify(all));
    return { success: true };
  };

  const requestMatricChangeOtp = async (newMatricNumber: string) => {
    if (!user) return { success: false, error: 'Not signed in.' };
    const res = await ApiSync.requestMatricChangeOtpRemotely(newMatricNumber);
    if (!res.success) {
      return {
        success: false,
        retryAfterSeconds: res.retryAfterSeconds,
        error: res.error || 'Could not send verification code.',
      };
    }
    return {
      success: true,
      email: res.email || user.email,
      cooldownSeconds: res.cooldownSeconds || 60,
    };
  };

  const confirmMatricChange = async (newMatricNumber: string, otp: string) => {
    if (!user) return { success: false, error: 'Not signed in.' };
    const res = await ApiSync.confirmMatricChangeRemotely(newMatricNumber, otp);
    if (!res.success || !res.record) {
      return { success: false, error: res.error || 'Could not verify code or update matriculation number.' };
    }
    const updated: UserProfile = {
      ...user,
      matricNumber: res.record.matricNumber,
      matricUpdatedAt: res.record.matricUpdatedAt,
      matricHistory: res.record.matricHistory,
    };
    setUser(updated);
    localStorage.setItem('unical_hub_current_user', JSON.stringify(updated));

    const all = registeredUsers.map((u) => (u.id === user.id ? updated : u));
    setRegisteredUsers(all);
    localStorage.setItem('unical_hub_registered_users', JSON.stringify(all));
    return { success: true };
  };

  const isSuperAdmin = isSuperAdminUser(user);
  const isAdmin = isAdminUser(user);
  const hasPermission = (perm: AdminPermission) => hasPermissionForUser(user, perm);

  return (
    <AuthContext.Provider
      value={{
        user,
        isAdmin,
        isSuperAdmin,
        hasPermission,
        isLoading,
        sessionNotice,
        clearSessionNotice: () => setSessionNotice(null),
        pendingDeviceChallenge,
        clearDeviceChallenge,
        registeredUsers,
        login,
        verifyDeviceOtp,
        resendDeviceOtp,
        logout,
        sendRegistrationOtp,
        verifyRegistrationOtp,
        sendForgotPasswordOtp,
        resetPasswordWithOtp,
        changePassword,
        markPaymentPending,
        getOtpInfo,
        updateProfile,
        requestMatricChangeOtp,
        confirmMatricChange,
        banUser,
        unbanUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
