// Netlify Serverless Function: Authoritative Central Hub Database & Sync Engine
// Enforces server-side HMAC token authentication, strict Admin vs Student RBAC,
// isolated student personal records, real binary file storage, and no-cache headers.

import {
  ADMIN_EMAIL,
  hasAdminPermission,
  verifySessionToken,
  getScopedHubState,
  getUploadedFile,
  checkEmailOrMatricExists,
  loginUser,
  verifyNewDeviceOtp,
  resendNewDeviceOtp,
  clearDeviceVerificationOtp,
  logoutUserSession,
  verifyAndRegisterStudent,
  resetPasswordWithServerOtp,
  changeUserPassword,
  updateServerSecrets,
  getPlatformStats,
  getActivityLogsForAdmin,
  recordNoteFileAccess,
  updateCourse,
  uploadNoteRecord,
  updateNoteRecord,
  deleteNoteRecord,
  addTimetableClassRecord,
  updateTimetableClassRecord,
  deleteTimetableClassRecord,
  updateVenueRecord,
  createAssignmentRecord,
  updateAssignmentRecord,
  deleteAssignmentRecord,
  publishAnnouncementRecord,
  updateAnnouncementRecord,
  deleteAnnouncementRecord,
  listScheduledAnnouncements,
  createScheduledAnnouncementRecord,
  updateScheduledAnnouncementRecord,
  cancelScheduledAnnouncementRecord,
  deleteScheduledAnnouncementRecord,
  markAnnouncementsReadRecord,
  listAdminRecords,
  addAdminRecord,
  updateAdminPermissionsRecord,
  revokeAdminRecord,
  updateCourseRepRecord,
  submitPaymentRecord,
  updatePaymentStatusRecord,
  updateUserAccessRecord,
  updateUserBanRecord,
  updateOwnProfileRecord,
  requestMatricChangeOtpRecord,
  confirmMatricChangeRecord,
  clearMatricChangeOtp,
  submitAssignmentWorkRecord,
  gradeSubmissionRecord,
  submitComplaintRecord,
  replyComplaintRecord,
  updateComplaintStatusRecord,
  setFullKey,
} from './lib/hubDb.js';
import { toNetlifyV2 } from './lib/v2Adapter.js';
import { deliverOtpEmail } from './send-email.js';

const NO_CACHE_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Cache-Control': 'no-store, no-cache, must-revalidate, proxy-revalidate',
  Pragma: 'no-cache',
  Expires: '0',
};

function jsonResponse(statusCode, bodyObj) {
  return {
    statusCode,
    headers: {
      ...NO_CACHE_HEADERS,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(bodyObj),
  };
}

async function handleEvent(event) {
  if (event.httpMethod === 'OPTIONS') {
    return { statusCode: 204, headers: NO_CACHE_HEADERS, body: '' };
  }

  try {
    const query = event.queryStringParameters || {};
    const rawAuth = event.headers?.authorization || event.headers?.Authorization || query.token || '';
    const authResult = rawAuth ? await verifySessionToken(rawAuth) : null;

    if (authResult?.banned) {
      return jsonResponse(403, {
        success: false,
        banned: true,
        error: `Account suspended (${authResult.banReason || 'Contact administrator'}).`,
      });
    }

    const callerUser = authResult?.user || null;
    const isSuperAdmin = Boolean(
      callerUser && callerUser.email?.toLowerCase() === ADMIN_EMAIL
    );
    const isAdmin = Boolean(callerUser && (isSuperAdmin || callerUser.role === 'admin'));

    // --------------------------------------------------------
    // GET: File Download OR Scoped Central State Sync
    // --------------------------------------------------------
    if (event.httpMethod === 'GET') {
      if (authResult?.sessionDisplaced) {
        return jsonResponse(401, {
          success: false,
          sessionDisplaced: true,
          sessionExpired: true,
          code: 'SESSION_DISPLACED',
          error: 'Your account was signed in on another device. For your security, this session has ended.',
        });
      }
      if (authResult?.loggedOut) {
        return jsonResponse(401, {
          success: false,
          sessionExpired: true,
          loggedOut: true,
          code: 'SESSION_ENDED',
          error: 'Your session has ended. Please sign in again.',
        });
      }

      // 1. Binary file download / preview (notes, submissions, payment receipts, rep photos, avatars)
      if (query.fileId) {
        const fileRecord = await getUploadedFile(query.fileId);
        if (!fileRecord) {
          return jsonResponse(404, { success: false, error: 'Requested document not found.' });
        }

        if (!fileRecord.isPublic) {
          if (!callerUser) {
            return jsonResponse(401, { success: false, error: 'Authentication required to download course files.' });
          }

          const isOwnUpload = fileRecord.uploadedBy?.toLowerCase() === callerUser.email?.toLowerCase();
          const bucket = fileRecord.bucketId || 'academic-materials';

          if (bucket === 'payment-proofs' || bucket === 'assignment-attachments') {
            if (!isAdmin && !isOwnUpload) {
              return jsonResponse(403, {
                success: false,
                error: 'Access denied: You can only view your own uploaded proof or submission.',
              });
            }
          } else {
            const canAccessFiles = isAdmin || callerUser.paymentStatus === 'APPROVED';
            if (!canAccessFiles && !isOwnUpload) {
              return jsonResponse(403, {
                success: false,
                error: 'Access denied: Complete and verify your ₦1,000 departmental dues to access lecture notes.',
              });
            }
          }
          await recordNoteFileAccess(callerUser, fileRecord);
        }

        const safeName = String(fileRecord.fileName || 'document.pdf').replace(/["\r\n]/g, '');
        return {
          statusCode: 200,
          headers: {
            ...NO_CACHE_HEADERS,
            'Content-Type': fileRecord.mimeType || 'application/pdf',
            'Content-Disposition': `inline; filename="${safeName}"`,
          },
          body: fileRecord.base64,
          isBase64Encoded: true,
        };
      }

      // 2. Central Hub Sync (strictly role-scoped & personal-data-isolated)
      const sinceVersion = query.sinceVersion ? Number(query.sinceVersion) : 0;
      const scoped = await getScopedHubState(callerUser, sinceVersion);
      return jsonResponse(200, {
        success: true,
        authenticated: Boolean(callerUser),
        role: callerUser?.role || 'public',
        data: scoped,
        timestamp: new Date().toISOString(),
      });
    }

    // --------------------------------------------------------
    // POST: Auth & Domain Mutations (Strictly Role-Verified)
    // --------------------------------------------------------
    if (event.httpMethod !== 'POST') {
      return jsonResponse(405, { success: false, error: 'Method Not Allowed' });
    }

    let payload = {};
    try {
      payload = JSON.parse(event.body || '{}');
    } catch {
      return jsonResponse(400, { success: false, error: 'Invalid JSON request body.' });
    }

    const { action, data = {} } = payload;

    // --- PUBLIC / AUTH ENDPOINTS ---
    if (action === 'CHECK_USER_EXISTS') {
      const check = await checkEmailOrMatricExists(data);
      return jsonResponse(200, { success: true, ...check });
    }

    if (action === 'LOGIN') {
      const res = await loginUser(data);
      if (res.error) {
        return jsonResponse(res.status || 401, {
          success: false,
          error: res.error,
          ...(res.retryAfterSeconds ? { retryAfterSeconds: res.retryAfterSeconds } : {}),
        });
      }
      if (res.requiresDeviceVerification) {
        const delivery = await deliverOtpEmail({
          to: res.email,
          fullName: res.fullName,
          type: 'DEVICE_VERIFICATION_OTP',
          code: res.otpCode,
        });
        if (!delivery.delivered) {
          await clearDeviceVerificationOtp(res.email);
          return jsonResponse(502, {
            success: false,
            error: delivery.error || 'Could not send new-device security code to your email. Please try again.',
          });
        }
        return jsonResponse(200, {
          success: true,
          requiresDeviceVerification: true,
          email: res.email,
          maskedEmail: res.maskedEmail,
          challengeToken: res.challengeToken,
          cooldownSeconds: res.cooldownSeconds || 60,
          message: res.message,
        });
      }
      return jsonResponse(200, { success: true, user: res.user, token: res.token, meta: res.meta });
    }

    if (action === 'VERIFY_DEVICE_OTP') {
      const res = await verifyNewDeviceOtp(data);
      if (res.error) return jsonResponse(res.status || 400, { success: false, error: res.error });
      return jsonResponse(200, {
        success: true,
        deviceApproved: Boolean(res.deviceApproved),
        user: res.user,
        token: res.token,
        meta: res.meta,
      });
    }

    if (action === 'RESEND_DEVICE_OTP') {
      const prep = await resendNewDeviceOtp(data);
      if (!prep.success) {
        return jsonResponse(prep.status || 400, {
          success: false,
          error: prep.error,
          ...(prep.retryAfterSeconds ? { retryAfterSeconds: prep.retryAfterSeconds } : {}),
        });
      }
      const delivery = await deliverOtpEmail({
        to: prep.email,
        fullName: prep.fullName,
        type: 'DEVICE_VERIFICATION_OTP',
        code: prep.otpCode,
      });
      if (!delivery.delivered) {
        await clearDeviceVerificationOtp(prep.email);
        return jsonResponse(502, {
          success: false,
          error: delivery.error || 'Could not resend security code. Please try again.',
        });
      }
      return jsonResponse(200, {
        success: true,
        cooldownSeconds: prep.cooldownSeconds || 60,
        message: 'A new 6-digit security code has been sent to your registered email.',
      });
    }

    if (action === 'REGISTER_USER' || action === 'VERIFY_OTP_REGISTER') {
      const res = await verifyAndRegisterStudent(data);
      if (res.error) return jsonResponse(res.status || 400, { success: false, error: res.error });
      return jsonResponse(200, { success: true, user: res.user, token: res.token, meta: res.meta });
    }

    if (action === 'RESET_PASSWORD' || action === 'RESET_PASSWORD_WITH_OTP') {
      const res = await resetPasswordWithServerOtp(data);
      if (res.error) return jsonResponse(res.status || 400, { success: false, error: res.error });
      return jsonResponse(200, { success: true });
    }

    // --- REQUIRE AUTHENTICATED USER FROM HERE DOWN ---
    if (authResult?.sessionDisplaced) {
      return jsonResponse(401, {
        success: false,
        sessionDisplaced: true,
        sessionExpired: true,
        code: 'SESSION_DISPLACED',
        error: 'Your account was signed in on another device. For your security, this session has ended.',
      });
    }
    if (authResult?.loggedOut) {
      return jsonResponse(401, {
        success: false,
        sessionExpired: true,
        loggedOut: true,
        code: 'SESSION_ENDED',
        error: 'Your session has ended. Please sign in again.',
      });
    }
    if (!callerUser) {
      return jsonResponse(401, {
        success: false,
        sessionExpired: Boolean(rawAuth),
        error: 'Session expired or missing authentication token. Please sign in again.',
      });
    }

    if (action === 'LOGOUT') {
      const res = await logoutUserSession(callerUser);
      return jsonResponse(200, res);
    }

    // --- STUDENT + ADMIN SELF-SERVICE ACTIONS ---
    if (action === 'CHANGE_PASSWORD') {
      const res = await changeUserPassword(callerUser, data);
      if (res.error) return jsonResponse(res.status || 400, { success: false, error: res.error });
      return jsonResponse(200, { success: true });
    }

    if (action === 'UPDATE_OWN_PROFILE') {
      const res = await updateOwnProfileRecord(data, callerUser);
      return jsonResponse(res.success ? 200 : 400, res);
    }

    if (action === 'REQUEST_MATRIC_CHANGE_OTP') {
      const prep = await requestMatricChangeOtpRecord(data, callerUser);
      if (!prep.success) {
        return jsonResponse(prep.retryAfterSeconds ? 429 : 400, prep);
      }
      const delivery = await deliverOtpEmail({
        to: prep.email,
        fullName: prep.fullName,
        type: 'MATRIC_CHANGE_OTP',
        code: prep.code,
        newMatricNumber: prep.newMatricNumber,
      });
      if (!delivery.delivered) {
        await clearMatricChangeOtp(prep.email);
        return jsonResponse(502, {
          success: false,
          error: delivery.error || 'Could not send verification email. Please try again shortly.',
        });
      }
      return jsonResponse(200, {
        success: true,
        email: prep.email,
        newMatricNumber: prep.newMatricNumber,
        cooldownSeconds: 60,
        message: `A 6-digit verification code has been sent to ${prep.email}.`,
      });
    }

    if (action === 'CONFIRM_MATRIC_CHANGE') {
      const res = await confirmMatricChangeRecord(data, callerUser);
      return jsonResponse(res.success ? 200 : 400, res);
    }

    if (action === 'SUBMIT_PAYMENT') {
      const res = await submitPaymentRecord(data, callerUser);
      return jsonResponse(res.success ? 200 : 400, res);
    }

    if (action === 'SUBMIT_ASSIGNMENT') {
      const res = await submitAssignmentWorkRecord(data, callerUser);
      return jsonResponse(res.disabled ? 403 : res.success ? 200 : 400, res);
    }

    if (action === 'MARK_ANNOUNCEMENT_READ') {
      const res = await markAnnouncementsReadRecord(data || {}, callerUser);
      return jsonResponse(res.success ? 200 : 400, res);
    }

    if (action === 'SUBMIT_COMPLAINT') {
      const res = await submitComplaintRecord(data, callerUser);
      return jsonResponse(res.success ? 200 : 400, res);
    }

    // --- STRICT ADMIN-ONLY ENDPOINTS WITH GRANULAR PERMISSIONS ---
    if (!isAdmin) {
      return jsonResponse(403, {
        success: false,
        error: 'Forbidden: Departmental administrator privileges are required for this action.',
      });
    }

    const requirePerm = (perm) => {
      if (!isSuperAdmin && !hasAdminPermission(callerUser, perm)) {
        return jsonResponse(403, {
          success: false,
          error: `Forbidden: Your admin account lacks the "${perm}" permission.`,
        });
      }
      return null;
    };

    const requireSuperAdmin = () => {
      if (!isSuperAdmin) {
        return jsonResponse(403, {
          success: false,
          error: 'Forbidden: Only the Super Admin can perform this action.',
        });
      }
      return null;
    };

    let result;
    let denied;
    switch (action) {
      // --- SUPER ADMIN ONLY: MULTI-ADMIN TEAM MANAGEMENT ---
      case 'GET_ADMINS':
        if ((denied = requireSuperAdmin())) return denied;
        result = await listAdminRecords(callerUser);
        break;
      case 'ADD_ADMIN':
        if ((denied = requireSuperAdmin())) return denied;
        result = await addAdminRecord(data, callerUser);
        break;
      case 'UPDATE_ADMIN_PERMISSIONS':
        if ((denied = requireSuperAdmin())) return denied;
        result = await updateAdminPermissionsRecord(data, callerUser);
        break;
      case 'REVOKE_ADMIN':
        if ((denied = requireSuperAdmin())) return denied;
        result = await revokeAdminRecord(data, callerUser);
        break;

      // --- ACTIVITY & STATS ---
      case 'GET_STATS':
        if ((denied = requirePerm('VIEW_ACTIVITY'))) return denied;
        result = { success: true, stats: await getPlatformStats() };
        break;
      case 'GET_ACTIVITY_LOGS':
        if ((denied = requirePerm('VIEW_ACTIVITY'))) return denied;
        result = await getActivityLogsForAdmin(data || {});
        break;

      // --- NOTES & COURSES ---
      case 'UPDATE_COURSE':
        if ((denied = requirePerm('MANAGE_NOTES'))) return denied;
        result = await updateCourse(data, callerUser);
        break;
      case 'UPLOAD_NOTE':
      case 'ADD_NOTE':
        if ((denied = requirePerm('MANAGE_NOTES'))) return denied;
        result = await uploadNoteRecord(data, callerUser);
        break;
      case 'UPDATE_NOTE':
        if ((denied = requirePerm('MANAGE_NOTES'))) return denied;
        result = await updateNoteRecord(data, callerUser);
        break;
      case 'DELETE_NOTE':
        if ((denied = requirePerm('MANAGE_NOTES'))) return denied;
        result = await deleteNoteRecord(data.id, callerUser);
        break;

      // --- ASSIGNMENTS, TIMETABLE & VENUES ---
      case 'ADD_TIMETABLE':
      case 'ADD_TIMETABLE_CLASS':
        if ((denied = requirePerm('MANAGE_ASSIGNMENTS'))) return denied;
        result = await addTimetableClassRecord(data, callerUser);
        break;
      case 'EDIT_TIMETABLE':
      case 'UPDATE_TIMETABLE_CLASS':
        if ((denied = requirePerm('MANAGE_ASSIGNMENTS'))) return denied;
        result = await updateTimetableClassRecord(data, callerUser);
        break;
      case 'DELETE_TIMETABLE':
      case 'DELETE_TIMETABLE_CLASS':
        if ((denied = requirePerm('MANAGE_ASSIGNMENTS'))) return denied;
        result = await deleteTimetableClassRecord(data.id, callerUser);
        break;
      case 'UPDATE_VENUE':
      case 'CHANGE_VENUE':
        if ((denied = requirePerm('MANAGE_ASSIGNMENTS'))) return denied;
        result = await updateVenueRecord(data, callerUser);
        break;
      case 'CREATE_ASSIGNMENT':
      case 'ADD_ASSIGNMENT':
        if ((denied = requirePerm('MANAGE_ASSIGNMENTS'))) return denied;
        result = await createAssignmentRecord(data, callerUser);
        break;
      case 'UPDATE_ASSIGNMENT':
        if ((denied = requirePerm('MANAGE_ASSIGNMENTS'))) return denied;
        result = await updateAssignmentRecord(data, callerUser);
        break;
      case 'DELETE_ASSIGNMENT':
        if ((denied = requirePerm('MANAGE_ASSIGNMENTS'))) return denied;
        result = await deleteAssignmentRecord(data.id, callerUser);
        break;
      case 'GRADE_SUBMISSION':
        if ((denied = requirePerm('MANAGE_ASSIGNMENTS'))) return denied;
        result = await gradeSubmissionRecord(data, callerUser);
        break;

      // --- ANNOUNCEMENTS & SCHEDULED ANNOUNCEMENTS ---
      case 'PUBLISH_ANNOUNCEMENT':
      case 'ADD_ANNOUNCEMENT':
        if ((denied = requirePerm('MANAGE_ANNOUNCEMENTS'))) return denied;
        result = await publishAnnouncementRecord(data, callerUser);
        break;
      case 'UPDATE_ANNOUNCEMENT':
        if ((denied = requirePerm('MANAGE_ANNOUNCEMENTS'))) return denied;
        result = await updateAnnouncementRecord(data, callerUser);
        break;
      case 'DELETE_ANNOUNCEMENT':
        if ((denied = requirePerm('MANAGE_ANNOUNCEMENTS'))) return denied;
        result = await deleteAnnouncementRecord(data.id, callerUser);
        break;
      case 'GET_SCHEDULED_ANNOUNCEMENTS':
        if (!isSuperAdmin && !hasAdminPermission(callerUser, 'MANAGE_ANNOUNCEMENTS') && !hasAdminPermission(callerUser, 'MANAGE_NOTIFICATIONS')) {
          return jsonResponse(403, { success: false, error: 'Forbidden: Missing announcement management permission.' });
        }
        result = await listScheduledAnnouncements();
        break;
      case 'CREATE_SCHEDULED_ANNOUNCEMENT':
        if ((denied = requirePerm('MANAGE_ANNOUNCEMENTS'))) return denied;
        result = await createScheduledAnnouncementRecord(data, callerUser);
        break;
      case 'UPDATE_SCHEDULED_ANNOUNCEMENT':
        if ((denied = requirePerm('MANAGE_ANNOUNCEMENTS'))) return denied;
        result = await updateScheduledAnnouncementRecord(data, callerUser);
        break;
      case 'CANCEL_SCHEDULED_ANNOUNCEMENT':
        if ((denied = requirePerm('MANAGE_ANNOUNCEMENTS'))) return denied;
        result = await cancelScheduledAnnouncementRecord(data, callerUser);
        break;
      case 'DELETE_SCHEDULED_ANNOUNCEMENT':
        if ((denied = requirePerm('MANAGE_ANNOUNCEMENTS'))) return denied;
        result = await deleteScheduledAnnouncementRecord(data.id, callerUser);
        break;

      // --- PAYMENTS ---
      case 'UPDATE_PAYMENT_STATUS':
        if ((denied = requirePerm('VERIFY_PAYMENTS'))) return denied;
        result = await updatePaymentStatusRecord(data, callerUser);
        break;

      // --- STUDENTS ---
      case 'UPDATE_USER_ACCESS':
        if ((denied = requirePerm('MANAGE_STUDENTS'))) return denied;
        result = await updateUserAccessRecord(data, callerUser);
        break;
      case 'UPDATE_USER_BAN':
        if ((denied = requirePerm('MANAGE_STUDENTS'))) return denied;
        result = await updateUserBanRecord(data, callerUser);
        break;

      // --- COMPLAINTS / HELPDESK ---
      case 'REPLY_COMPLAINT':
        if ((denied = requirePerm('MANAGE_COMPLAINTS'))) return denied;
        result = await replyComplaintRecord(data, callerUser);
        break;
      case 'UPDATE_COMPLAINT_STATUS':
        if ((denied = requirePerm('MANAGE_COMPLAINTS'))) return denied;
        result = await updateComplaintStatusRecord(data, callerUser);
        break;

      // --- SUPER ADMIN ONLY: CRITICAL SETTINGS ---
      case 'UPDATE_COURSE_REP':
        if ((denied = requireSuperAdmin())) return denied;
        result = await updateCourseRepRecord(data, callerUser);
        break;
      case 'UPDATE_SERVER_SECRETS':
        if ((denied = requireSuperAdmin())) return denied;
        result = await updateServerSecrets(data, callerUser);
        break;
      case 'SET_KEY': {
        if ((denied = requireSuperAdmin())) return denied;
        const targetKey = payload.key || data.key;
        const targetVal = data.data !== undefined ? data.data : data;
        result = await setFullKey(targetKey, targetVal, callerUser);
        break;
      }
      case 'FULL_SYNC': {
        if ((denied = requireSuperAdmin())) return denied;
        for (const [k, v] of Object.entries(data)) {
          await setFullKey(k, v, callerUser);
        }
        result = { success: true };
        break;
      }
      default:
        return jsonResponse(400, { success: false, error: `Unsupported action: "${action}"` });
    }

    return jsonResponse(result?.status || (result?.success ? 200 : result?.conflict ? 409 : 400), result);
  } catch (err) {
    console.error('[hub-sync] Internal error:', err);
    return jsonResponse(500, {
      success: false,
      error: err.message || 'Internal synchronization server error.',
    });
  }
}

export default toNetlifyV2(handleEvent);
