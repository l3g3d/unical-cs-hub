// UNICAL CS HUB - Central Database & Cloud Sync Service
// Keeps all registered students, assignments, notes, payments,
// and timetable synchronized across all devices and accounts.

import { getOrCreateDeviceId } from './deviceIdentity';

const AUTH_TOKEN_KEY = 'unical_hub_auth_token';

type SessionInvalidatedPayload = {
  displaced: boolean;
  loggedOut?: boolean;
  message: string;
};

type SessionInvalidatedListener = (payload: SessionInvalidatedPayload) => void;
const sessionListeners = new Set<SessionInvalidatedListener>();

/**
 * Resolves a Netlify Function URL across local dev servers, Netlify deploys,
 * custom domains, and static remote mirrors (GitHub Pages / native wrappers).
 */
export function resolveFunctionEndpoint(functionName: string): string {
  if (typeof window === 'undefined') return `/.netlify/functions/${functionName}`;
  const isRemoteStaticHost =
    window.location.protocol === 'file:' ||
    window.location.protocol === 'capacitor:' ||
    window.location.protocol === 'ionic:' ||
    window.location.hostname.endsWith('github.io');
  return isRemoteStaticHost
    ? `https://unicalcshub.netlify.app/.netlify/functions/${functionName}`
    : `/.netlify/functions/${functionName}`;
}

export interface HubResponse<T = any> {
  success: boolean;
  data?: T;
  record?: any;
  user?: any;
  token?: string;
  error?: string;
  banned?: boolean;
  email?: string;
  cooldownSeconds?: number;
  retryAfterSeconds?: number;
  sessionExpired?: boolean;
  authenticated?: boolean;
  role?: string;
  mutated?: boolean;
  message?: string;
  code?: string;
  model?: string;
  reply?: string;
  configured?: boolean;
  source?: string;
  maskedKey?: string;
  executedTools?: any[];
  proposedAction?: any;
  readAnnouncementIds?: string[];
  requiresDeviceVerification?: boolean;
  challengeToken?: string;
  maskedEmail?: string;
  deviceApproved?: boolean;
  sessionDisplaced?: boolean;
  loggedOut?: boolean;
  logs?: any[];
  totalFiltered?: number;
  page?: number;
  pageSize?: number;
  totalPages?: number;
  summary?: any;
}

export const ApiSync = {
  onSessionInvalidated(listener: SessionInvalidatedListener): () => void {
    sessionListeners.add(listener);
    return () => {
      sessionListeners.delete(listener);
    };
  },

  _notifySessionInvalidated(payload: SessionInvalidatedPayload) {
    sessionListeners.forEach((cb) => {
      try {
        cb(payload);
      } catch {}
    });
  },
  getAuthToken(): string | null {
    if (typeof window === 'undefined') return null;
    return localStorage.getItem(AUTH_TOKEN_KEY);
  },

  setAuthToken(token: string | null): void {
    if (typeof window === 'undefined') return;
    if (token && token.trim()) {
      localStorage.setItem(AUTH_TOKEN_KEY, token.trim());
    } else {
      localStorage.removeItem(AUTH_TOKEN_KEY);
    }
  },

  getEndpoint(): string {
    return resolveFunctionEndpoint('hub-sync');
  },

  getAiEndpoint(): string {
    return resolveFunctionEndpoint('ai-assistant');
  },

  getAuthorizedFileUrl(fileUrl?: string): string {
    if (!fileUrl) return '';
    const trimmed = fileUrl.trim();
    if (!trimmed) return '';

    const isHubFile = trimmed.includes('/.netlify/functions/hub-sync') && trimmed.includes('fileId=');
    if (!isHubFile) return trimmed;

    const baseEndpoint = this.getEndpoint();
    let resolved = trimmed;
    if (trimmed.startsWith('/.netlify/functions/hub-sync')) {
      const qIdx = trimmed.indexOf('?');
      resolved = qIdx >= 0 ? `${baseEndpoint}${trimmed.slice(qIdx)}` : baseEndpoint;
    }

    const token = this.getAuthToken();
    if (token && !resolved.includes('token=')) {
      resolved += (resolved.includes('?') ? '&' : '?') + `token=${encodeURIComponent(token)}`;
    }
    return resolved;
  },

  getHeaders(customHeaders: Record<string, string> = {}): Record<string, string> {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      ...customHeaders,
    };
    const token = this.getAuthToken();
    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
    }
    return headers;
  },

  async fetchHubState(sinceVersion?: number): Promise<any | null> {
    try {
      const origin = typeof window !== 'undefined' ? window.location.origin : 'https://unicalcshub.netlify.app';
      const url = new URL(this.getEndpoint(), origin);
      if (sinceVersion && sinceVersion > 0) {
        url.searchParams.set('sinceVersion', String(sinceVersion));
      }
      const res = await fetch(url.toString(), {
        method: 'GET',
        headers: this.getHeaders(),
      });
      if (!res.ok) {
        if (res.status === 401 && this.getAuthToken()) {
          const json = await res.json().catch(() => null);
          this._notifySessionInvalidated({
            displaced: Boolean(json?.sessionDisplaced),
            loggedOut: Boolean(json?.loggedOut),
            message:
              json?.error ||
              (json?.sessionDisplaced
                ? 'Your account was signed in on another device. For your security, this session has ended.'
                : 'Your session expired. Please sign in again to continue.'),
          });
        }
        return null;
      }
      const json = await res.json();
      if (!json?.data) return null;
      return {
        ...json.data,
        _authenticated: Boolean(json.authenticated),
        _role: json.role || 'public',
      };
    } catch (e) {
      console.warn('[ApiSync] Remote fetch notice:', e);
      return null;
    }
  },

  async pushUpdate(action: string, data: any, key?: string): Promise<HubResponse> {
    try {
      const res = await fetch(this.getEndpoint(), {
        method: 'POST',
        headers: this.getHeaders(),
        body: JSON.stringify({ action, data, key }),
      });
      const json = await res.json().catch(() => ({ success: res.ok }));
      if (res.status === 401 && this.getAuthToken() && (json?.sessionDisplaced || json?.loggedOut || json?.sessionExpired)) {
        this._notifySessionInvalidated({
          displaced: Boolean(json?.sessionDisplaced),
          loggedOut: Boolean(json?.loggedOut),
          message:
            json?.error ||
            'Your account was signed in on another device. For your security, this session has ended.',
        });
      }
      return {
        success: res.ok && json?.success !== false,
        ...json,
      };
    } catch (e: any) {
      console.warn('[ApiSync] Remote push notice:', e);
      return { success: false, error: e?.message || 'Network error connecting to sync server' };
    }
  },

  // ------------------------------------------------------------
  // AUTHENTICATION & SESSIONS
  // ------------------------------------------------------------
  async login(email: string, password: string): Promise<HubResponse> {
    const res = await this.pushUpdate('LOGIN', {
      email,
      password,
      deviceId: getOrCreateDeviceId(),
    });
    if (res.success && res.token && !res.requiresDeviceVerification) {
      this.setAuthToken(res.token);
    }
    return res;
  },

  async verifyDeviceOtp(email: string, otp: string, challengeToken: string): Promise<HubResponse> {
    const res = await this.pushUpdate('VERIFY_DEVICE_OTP', {
      email,
      otp,
      challengeToken,
      deviceId: getOrCreateDeviceId(),
    });
    if (res.success && res.token) {
      this.setAuthToken(res.token);
    }
    return res;
  },

  async resendDeviceOtp(email: string, challengeToken: string): Promise<HubResponse> {
    return this.pushUpdate('RESEND_DEVICE_OTP', {
      email,
      challengeToken,
      deviceId: getOrCreateDeviceId(),
    });
  },

  async logoutRemotely(): Promise<void> {
    if (!this.getAuthToken()) return;
    try {
      await fetch(this.getEndpoint(), {
        method: 'POST',
        headers: this.getHeaders(),
        body: JSON.stringify({ action: 'LOGOUT', data: {} }),
      });
    } catch {}
  },

  async registerUser(data: {
    email: string;
    otp: string;
    password: string;
    fullName?: string;
    matricNumber?: string;
  }): Promise<HubResponse> {
    const res = await this.pushUpdate('REGISTER_USER', {
      ...data,
      deviceId: getOrCreateDeviceId(),
    });
    if (res.success && res.token) {
      this.setAuthToken(res.token);
    }
    return res;
  },

  async resetPassword(data: {
    email: string;
    otp: string;
    newPassword: string;
  }): Promise<HubResponse> {
    return this.pushUpdate('RESET_PASSWORD', data);
  },

  async changePasswordRemotely(currentPassword: string, newPassword: string): Promise<HubResponse> {
    return this.pushUpdate('CHANGE_PASSWORD', { currentPassword, newPassword });
  },

  async updateOwnProfileRemotely(updates: {
    fullName?: string;
    avatarUrl?: string;
    avatarBase64?: string;
    avatarFileName?: string;
    mimeType?: string;
  }): Promise<HubResponse> {
    return this.pushUpdate('UPDATE_OWN_PROFILE', updates);
  },

  async registerUserRemotely(user: any): Promise<boolean> {
    const res = await this.pushUpdate('REGISTER_USER', user);
    return res.success;
  },

  // ------------------------------------------------------------
  // AI ASSISTANT ENDPOINT & SERVER SECRETS
  // ------------------------------------------------------------
  async callAiAssistant(payload: {
    message?: string;
    history?: any[];
    attachment?: { fileName: string; mimeType: string; base64Data: string } | null;
    confirmAction?: any;
  }): Promise<HubResponse> {
    try {
      const res = await fetch(this.getAiEndpoint(), {
        method: 'POST',
        headers: this.getHeaders(),
        body: JSON.stringify(payload),
      });
      const json = await res.json().catch(() => ({ success: res.ok }));
      return {
        success: res.ok && json?.success !== false,
        ...json,
      };
    } catch (e: any) {
      console.warn('[ApiSync] AI Assistant call error:', e);
      return {
        success: false,
        error: e?.message || 'Failed to communicate with AI Assistant service',
      };
    }
  },

  async getAiAssistantStatus(): Promise<HubResponse> {
    try {
      const res = await fetch(`${this.getAiEndpoint()}?action=STATUS`, {
        method: 'GET',
        headers: this.getHeaders(),
      });
      const json = await res.json().catch(() => ({ success: false }));
      return { success: res.ok && json?.success !== false, ...json };
    } catch {
      return { success: false };
    }
  },

  async saveAiKeyRemotely(apiKey: string): Promise<HubResponse> {
    try {
      const res = await fetch(this.getAiEndpoint(), {
        method: 'POST',
        headers: this.getHeaders(),
        body: JSON.stringify({ action: 'SAVE_AI_KEY', apiKey }),
      });
      const json = await res.json().catch(() => ({ success: res.ok }));
      return { success: res.ok && json?.success !== false, ...json };
    } catch (e: any) {
      return { success: false, error: e?.message || 'Failed to save AI API key to server' };
    }
  },

  async testAiConnection(): Promise<HubResponse> {
    try {
      const res = await fetch(this.getAiEndpoint(), {
        method: 'POST',
        headers: this.getHeaders(),
        body: JSON.stringify({ action: 'TEST_AI' }),
      });
      const json = await res.json().catch(() => ({ success: res.ok }));
      return { success: res.ok && json?.success !== false, ...json };
    } catch (e: any) {
      return { success: false, error: e?.message || 'Failed to reach AI Assistant endpoint' };
    }
  },

  async updateServerSecrets(secrets: { brevoApiKey?: string; geminiApiKey?: string }): Promise<HubResponse> {
    return this.pushUpdate('UPDATE_SERVER_SECRETS', secrets);
  },

  // ------------------------------------------------------------
  // DEPARTMENTAL DOMAIN CRUD OPERATIONS
  // ------------------------------------------------------------
  async uploadNoteRemotely(data: any): Promise<HubResponse> {
    return this.pushUpdate('UPLOAD_NOTE', data);
  },

  async updateNoteRemotely(data: any): Promise<HubResponse> {
    return this.pushUpdate('UPDATE_NOTE', data);
  },

  async deleteNoteRemotely(id: string): Promise<HubResponse> {
    return this.pushUpdate('DELETE_NOTE', { id });
  },

  async addTimetableClassRemotely(data: any): Promise<HubResponse> {
    return this.pushUpdate('ADD_TIMETABLE_CLASS', data);
  },

  async editTimetableClassRemotely(id: string, updates: any): Promise<HubResponse> {
    return this.pushUpdate('UPDATE_TIMETABLE_CLASS', { id, ...updates });
  },

  async deleteTimetableClassRemotely(id: string): Promise<HubResponse> {
    return this.pushUpdate('DELETE_TIMETABLE_CLASS', { id });
  },

  async updateVenueRemotely(courseCode: string, venueName: string, notice?: string): Promise<HubResponse> {
    return this.pushUpdate('UPDATE_VENUE', { courseCode, venueName, changeNotice: notice });
  },

  async createAssignmentRemotely(data: any): Promise<HubResponse> {
    return this.pushUpdate('CREATE_ASSIGNMENT', data);
  },

  async updateAssignmentRemotely(id: string, updates: any): Promise<HubResponse> {
    return this.pushUpdate('UPDATE_ASSIGNMENT', { id, ...updates });
  },

  async deleteAssignmentRemotely(id: string): Promise<HubResponse> {
    return this.pushUpdate('DELETE_ASSIGNMENT', { id });
  },

  async submitAssignmentRemotely(data: any): Promise<HubResponse> {
    return this.pushUpdate('SUBMIT_ASSIGNMENT', data);
  },

  async gradeSubmissionRemotely(id: string, grade: number, feedback: string): Promise<HubResponse> {
    return this.pushUpdate('GRADE_SUBMISSION', { id, grade, feedback });
  },

  async publishAnnouncementRemotely(data: any): Promise<HubResponse> {
    return this.pushUpdate('PUBLISH_ANNOUNCEMENT', data);
  },

  async deleteAnnouncementRemotely(id: string): Promise<HubResponse> {
    return this.pushUpdate('DELETE_ANNOUNCEMENT', { id });
  },

  async markAnnouncementsReadRemotely(params: {
    id?: string;
    announcementIds?: string[];
    markAll?: boolean;
  }): Promise<HubResponse> {
    return this.pushUpdate('MARK_ANNOUNCEMENT_READ', params);
  },

  async updateCourseRepRemotely(data: any): Promise<HubResponse> {
    return this.pushUpdate('UPDATE_COURSE_REP', data);
  },

  async submitPaymentRemotely(payment: any): Promise<HubResponse> {
    return this.pushUpdate('SUBMIT_PAYMENT', payment);
  },

  async updatePaymentStatusRemotely(data: {
    id: string;
    status: string;
    rejectionReason?: string;
    approvedBy?: string;
    studentId?: string;
    studentEmail?: string;
  }): Promise<boolean> {
    const res = await this.pushUpdate('UPDATE_PAYMENT_STATUS', data);
    return res.success;
  },

  async updateUserAccessRemotely(
    studentId: string,
    paymentStatus: 'APPROVED' | 'UNPAID' | 'PENDING' | 'REJECTED'
  ): Promise<boolean> {
    const res = await this.pushUpdate('UPDATE_USER_ACCESS', { studentId, paymentStatus });
    return res.success;
  },

  async updateUserBanStatus(
    studentId: string,
    isBanned: boolean,
    reason?: string,
    studentEmail?: string
  ): Promise<boolean> {
    const res = await this.pushUpdate('UPDATE_USER_BAN', { studentId, isBanned, reason, studentEmail });
    return res.success;
  },

  async submitComplaintRemotely(data: any): Promise<HubResponse> {
    return this.pushUpdate('SUBMIT_COMPLAINT', data);
  },

  async replyComplaintRemotely(id: string, text: string): Promise<HubResponse> {
    return this.pushUpdate('REPLY_COMPLAINT', { id, text });
  },

  async updateComplaintStatusRemotely(id: string, status: 'OPEN' | 'IN_PROGRESS' | 'RESOLVED'): Promise<HubResponse> {
    return this.pushUpdate('UPDATE_COMPLAINT_STATUS', { id, status });
  },

  async requestMatricChangeOtpRemotely(newMatricNumber: string): Promise<HubResponse> {
    return this.pushUpdate('REQUEST_MATRIC_CHANGE_OTP', { newMatricNumber });
  },

  async confirmMatricChangeRemotely(newMatricNumber: string, otp: string): Promise<HubResponse> {
    return this.pushUpdate('CONFIRM_MATRIC_CHANGE', { newMatricNumber, otp });
  },

  async fetchActivityLogs(filters: {
    search?: string;
    category?: string;
    dateFilter?: string;
    page?: number;
    pageSize?: number;
  } = {}): Promise<HubResponse> {
    return this.pushUpdate('GET_ACTIVITY_LOGS', filters);
  },

  // ------------------------------------------------------------
  // SUPER ADMIN: MULTI-ADMIN TEAM MANAGEMENT
  // ------------------------------------------------------------
  async fetchAdmins(): Promise<HubResponse & { admins?: any[] }> {
    return this.pushUpdate('GET_ADMINS', {}) as any;
  },

  async addAdmin(payload: { userId?: string; email?: string; permissions: string[] }): Promise<HubResponse & { admins?: any[] }> {
    return this.pushUpdate('ADD_ADMIN', payload) as any;
  },

  async updateAdminPermissions(payload: { email: string; permissions: string[] }): Promise<HubResponse & { admins?: any[] }> {
    return this.pushUpdate('UPDATE_ADMIN_PERMISSIONS', payload) as any;
  },

  async revokeAdmin(email: string): Promise<HubResponse & { admins?: any[] }> {
    return this.pushUpdate('REVOKE_ADMIN', { email }) as any;
  },

  // ------------------------------------------------------------
  // SCHEDULED ANNOUNCEMENTS (WAT / UTC+1)
  // ------------------------------------------------------------
  async fetchScheduledAnnouncements(): Promise<HubResponse & { records?: any[] }> {
    return this.pushUpdate('GET_SCHEDULED_ANNOUNCEMENTS', {}) as any;
  },

  async createScheduledAnnouncement(payload: {
    title: string;
    content: string;
    priority: 'NORMAL' | 'URGENT';
    targetLevel?: string;
    scheduledFor: string;
    status?: 'DRAFT' | 'SCHEDULED';
  }): Promise<HubResponse> {
    return this.pushUpdate('CREATE_SCHEDULED_ANNOUNCEMENT', payload);
  },

  async updateScheduledAnnouncement(payload: {
    id: string;
    title?: string;
    content?: string;
    priority?: 'NORMAL' | 'URGENT';
    targetLevel?: string;
    scheduledFor?: string;
    status?: 'DRAFT' | 'SCHEDULED';
    expectedVersion?: number;
  }): Promise<HubResponse> {
    return this.pushUpdate('UPDATE_SCHEDULED_ANNOUNCEMENT', payload);
  },

  async cancelScheduledAnnouncement(id: string, expectedVersion?: number): Promise<HubResponse> {
    return this.pushUpdate('CANCEL_SCHEDULED_ANNOUNCEMENT', { id, expectedVersion });
  },

  async deleteScheduledAnnouncement(id: string): Promise<HubResponse> {
    return this.pushUpdate('DELETE_SCHEDULED_ANNOUNCEMENT', { id });
  },

  async runAdminAiAction<T = any>(action: string, payload: Record<string, any>): Promise<HubResponse<T> & Record<string, any>> {
    try {
      const token = this.getAuthToken();
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (token) headers['Authorization'] = `Bearer ${token}`;
      const res = await fetch(resolveFunctionEndpoint('ai-assistant'), {
        method: 'POST',
        headers,
        body: JSON.stringify({ action, ...payload }),
      });
      const json = await res.json();
      if (res.status === 401 && (json?.sessionDisplaced || json?.loggedOut || json?.sessionInvalidated)) {
        this._notifySessionInvalidated({
          displaced: Boolean(json?.sessionDisplaced),
          loggedOut: Boolean(json?.loggedOut),
          message:
            json?.error ||
            'Your account was signed in on another device. For your security, this session has ended.',
        });
      }
      if (!res.ok) {
        return { success: false, error: json?.error || `AI request failed (${res.status}).` };
      }
      return json;
    } catch (err: any) {
      return { success: false, error: err?.message || 'Network error calling AI assistant.' };
    }
  },

  async recordUserLogin(_email: string): Promise<boolean> {
    return true;
  },

  async syncKeyRemotely(key: string, data: any): Promise<boolean> {
    const res = await this.pushUpdate('SET_KEY', data, key);
    return res.success;
  },

  async syncFullState(state: {
    notes?: any[];
    timetable?: any[];
    venues?: any[];
    assignments?: any[];
    submissions?: any[];
    payments?: any[];
    complaints?: any[];
    announcements?: any[];
    courseRep?: any;
    users?: any[];
  }): Promise<boolean> {
    const res = await this.pushUpdate('FULL_SYNC', state);
    return res.success;
  },
};
