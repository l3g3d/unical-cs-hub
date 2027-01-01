import React, { useState, useEffect, useRef } from 'react';
import { useAuth } from '../context/AuthContext';
import { useData } from '../context/DataContext';
import { DayOfWeek, CourseNote, Assignment, Announcement, ActivityLogEntry, ActivitySummary, AdminPermission, AdminRecord, ScheduledAnnouncement } from '../types';
import { CourseRepCard } from '../components/common/CourseRepCard';
import { PaymentStatusBadge } from '../components/common/PaymentStatusBadge';
import { PdfViewerModal } from '../components/common/PdfViewerModal';
import { EmailService, EmailLogEntry } from '../lib/emailService';
import { getGeminiApiKey, saveGeminiApiKey } from '../lib/gemini';
import { ApiSync } from '../lib/apiSync';
import { PageHeroBanner, IosModalSheet, EmptyState } from '../components/ui/IosPrimitives';
import {
  Shield,
  CreditCard,
  BookOpen,
  Calendar,
  FileCheck2,
  Users,
  HelpCircle,
  Award,
  Activity,
  Bot,
  Plus,
  Trash2,
  Check,
  X,
  Search,
  Upload,
  Download,
  AlertTriangle,
  Sparkles,
  RefreshCw,
  Mail,
  Send,
  Eye,
  Image as ImageIcon,
  Camera,
  CheckCircle2,
  Ban,
  ShieldAlert,
  ShieldCheck,
  FileText,
  UserCheck,
  UserX,
  Loader2,
  Megaphone,
  MapPin,
  Edit3,
} from 'lucide-react';

interface Props {
  onOpenAi: () => void;
}

const DAYS: DayOfWeek[] = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'];

function resolveAuthorizedUrl(url?: string): string {
  if (!url) return '';
  if (url.startsWith('data:') || url.startsWith('blob:')) return url;
  return ApiSync.getAuthorizedFileUrl(url);
}

async function readFileForUpload(file: File): Promise<{
  fileBase64: string;
  mimeType: string;
  fileName: string;
  fileSize: string;
}> {
  if (file.size > 4 * 1024 * 1024) {
    throw new Error('Selected file exceeds 4 MB upload limit. Your selection was preserved.');
  }
  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Failed to read selected file from disk.'));
    reader.readAsDataURL(file);
  });
  return {
    fileBase64: dataUrl.includes(',') ? dataUrl.split(',')[1] : dataUrl,
    mimeType: file.type || 'application/pdf',
    fileName: file.name,
    fileSize:
      file.size >= 1024 * 1024
        ? `${(file.size / (1024 * 1024)).toFixed(2)} MB`
        : `${Math.max(1, Math.round(file.size / 1024))} KB`,
  };
}

export const AdminDashboardPage: React.FC<Props> = ({ onOpenAi }) => {
  const { registeredUsers, banUser, unbanUser, isSuperAdmin, hasPermission } = useAuth();
  const {
    courses,
    courseRep,
    updateCourseRep,
    notes,
    uploadNote,
    updateNote,
    deleteNote,
    timetable,
    addTimetableClass,
    deleteTimetableClass,
    venues,
    updateVenue,
    assignments,
    createAssignment,
    updateAssignment,
    deleteAssignment,
    submissions,
    gradeSubmission,
    payments,
    approvePayment,
    rejectPayment,
    setUserCourseAccess,
    complaints,
    replyComplaint,
    updateComplaintStatus,
    announcements,
    publishAnnouncement,
    deleteAnnouncement,
    auditLogs,
    refreshData,
  } = useData();

  // Global feedback toast for non-form actions (approve, ban, delete, etc.)
  const [actionFeedback, setActionFeedback] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const notifyAction = (type: 'success' | 'error', text: string) => {
    setActionFeedback({ type, text });
    if (type === 'success') {
      setTimeout(() => {
        setActionFeedback((cur) => (cur?.text === text ? null : cur));
      }, 4000);
    }
  };

  // Modals
  const [inspectingStudentId, setInspectingStudentId] = useState<string | null>(null);
  const [banModalStudentId, setBanModalStudentId] = useState<string | null>(null);
  const [banReasonInput, setBanReasonInput] = useState('');
  const [banSubmitting, setBanSubmitting] = useState(false);

  const [viewingReceiptUrl, setViewingReceiptUrl] = useState<string | null>(null);

  type AdminTab =
    | 'overview'
    | 'payments'
    | 'notes'
    | 'timetable'
    | 'assignments'
    | 'students'
    | 'complaints'
    | 'scheduled'
    | 'admins'
    | 'rep'
    | 'activity'
    | 'audit'
    | 'email';

  const [activeAdminTab, setActiveAdminTab] = useState<AdminTab>(() => {
    try {
      const saved = localStorage.getItem('unical_hub_active_admin_tab');
      const valid: AdminTab[] = [
        'overview',
        'payments',
        'notes',
        'timetable',
        'assignments',
        'students',
        'complaints',
        'scheduled',
        'admins',
        'rep',
        'activity',
        'audit',
        'email',
      ];
      if (saved && valid.includes(saved as AdminTab)) return saved as AdminTab;
    } catch {}
    return 'overview';
  });

  useEffect(() => {
    try {
      localStorage.setItem('unical_hub_active_admin_tab', activeAdminTab);
    } catch {}
  }, [activeAdminTab]);

  // Overview quick Announcement state (+ Schedule for Later / WAT UTC+1)
  const [annTitle, setAnnTitle] = useState('');
  const [annContent, setAnnContent] = useState('');
  const [annPriority, setAnnPriority] = useState<'NORMAL' | 'URGENT'>('NORMAL');
  const [annMode, setAnnMode] = useState<'NOW' | 'SCHEDULE'>('NOW');
  const [annScheduleAt, setAnnScheduleAt] = useState('');
  const [annSubmitting, setAnnSubmitting] = useState(false);
  const [annError, setAnnError] = useState<string | null>(null);
  const [annSuccess, setAnnSuccess] = useState(false);
  const [annSuccessMsg, setAnnSuccessMsg] = useState('Announcement broadcast and verified on server.');
  const [viewingAnnouncement, setViewingAnnouncement] = useState<Announcement | null>(null);

  // Scheduled Announcements Management state
  const [scheduledList, setScheduledList] = useState<ScheduledAnnouncement[]>([]);
  const [scheduledLoading, setScheduledLoading] = useState(false);
  const [scheduledError, setScheduledError] = useState<string | null>(null);
  const [editingSched, setEditingSched] = useState<ScheduledAnnouncement | null>(null);
  const [editSchedTitle, setEditSchedTitle] = useState('');
  const [editSchedContent, setEditSchedContent] = useState('');
  const [editSchedPriority, setEditSchedPriority] = useState<'NORMAL' | 'URGENT'>('NORMAL');
  const [editSchedAt, setEditSchedAt] = useState('');
  const [editSchedSaving, setEditSchedSaving] = useState(false);

  // Super Admin Multi-Admin Management state
  const ALL_PERM_OPTIONS: { id: AdminPermission; label: string }[] = [
    { id: 'MANAGE_STUDENTS', label: 'Student Management' },
    { id: 'MANAGE_NOTES', label: 'Notes Management' },
    { id: 'MANAGE_ASSIGNMENTS', label: 'Assignments & Timetable' },
    { id: 'VERIFY_PAYMENTS', label: 'Payment Verification' },
    { id: 'MANAGE_ANNOUNCEMENTS', label: 'Announcements & Scheduling' },
    { id: 'MANAGE_NOTIFICATIONS', label: 'Notifications' },
    { id: 'VIEW_ACTIVITY', label: 'Activity Monitoring' },
    { id: 'MANAGE_COMPLAINTS', label: 'Support & Complaints' },
  ];
  const [adminRecords, setAdminRecords] = useState<AdminRecord[]>([]);
  const [adminsLoading, setAdminsLoading] = useState(false);
  const [adminsError, setAdminsError] = useState<string | null>(null);
  const [newAdminSearch, setNewAdminSearch] = useState('');
  const [selectedStudentForAdmin, setSelectedStudentForAdmin] = useState<string>('');
  const [newAdminPerms, setNewAdminPerms] = useState<AdminPermission[]>(['MANAGE_NOTES', 'MANAGE_ANNOUNCEMENTS']);
  const [editingAdminEmail, setEditingAdminEmail] = useState<string | null>(null);
  const [editingAdminPerms, setEditingAdminPerms] = useState<AdminPermission[]>([]);
  const [adminActionBusy, setAdminActionBusy] = useState(false);

  const loadScheduledAnnouncements = async () => {
    setScheduledLoading(true);
    setScheduledError(null);
    try {
      const res = await ApiSync.fetchScheduledAnnouncements();
      if (res.success) {
        setScheduledList(Array.isArray(res.records) ? res.records : []);
      } else {
        setScheduledError(res.error || 'Could not load scheduled announcements.');
      }
    } catch (err: any) {
      setScheduledError(err?.message || 'Network error loading scheduled announcements.');
    } finally {
      setScheduledLoading(false);
    }
  };

  const loadAdminRecords = async () => {
    if (!isSuperAdmin) return;
    setAdminsLoading(true);
    setAdminsError(null);
    try {
      const res = await ApiSync.fetchAdmins();
      if (res.success) {
        setAdminRecords(Array.isArray(res.admins) ? res.admins : []);
      } else {
        setAdminsError(res.error || 'Could not load administrator roster.');
      }
    } catch (err: any) {
      setAdminsError(err?.message || 'Network error loading administrators.');
    } finally {
      setAdminsLoading(false);
    }
  };

  useEffect(() => {
    if (activeAdminTab === 'scheduled') {
      loadScheduledAnnouncements();
    } else if (activeAdminTab === 'admins' && isSuperAdmin) {
      loadAdminRecords();
    }
  }, [activeAdminTab, isSuperAdmin]);

  const toWatInputValue = (utcIso: string) => {
    const d = new Date(utcIso);
    if (Number.isNaN(d.getTime())) return '';
    const wat = new Date(d.getTime() + 60 * 60 * 1000);
    return `${wat.getUTCFullYear()}-${String(wat.getUTCMonth() + 1).padStart(2, '0')}-${String(wat.getUTCDate()).padStart(2, '0')}T${String(wat.getUTCHours()).padStart(2, '0')}:${String(wat.getUTCMinutes()).padStart(2, '0')}`;
  };

  const previewWatLabel = (localInput: string) => {
    if (!localInput) return '';
    const d = new Date(localInput.length === 16 ? `${localInput}:00+01:00` : `${localInput}+01:00`);
    if (Number.isNaN(d.getTime())) return '';
    return d.toLocaleString('en-NG', {
      timeZone: 'Africa/Lagos',
      dateStyle: 'medium',
      timeStyle: 'short',
    }) + ' WAT (UTC+1)';
  };

  // Admin Activity Monitoring state
  const [activityLogs, setActivityLogs] = useState<ActivityLogEntry[]>([]);
  const [activitySummary, setActivitySummary] = useState<ActivitySummary | null>(null);
  const [activityLoading, setActivityLoading] = useState(false);
  const [activityError, setActivityError] = useState<string | null>(null);
  const [activitySearch, setActivitySearch] = useState('');
  const [activityCategory, setActivityCategory] = useState('ALL');
  const [activityDateFilter, setActivityDateFilter] = useState('ALL');
  const [activityPage, setActivityPage] = useState(1);
  const [activityTotalPages, setActivityTotalPages] = useState(1);
  const [activityTotalFiltered, setActivityTotalFiltered] = useState(0);

  const loadActivityLogs = async (pageOverride?: number) => {
    const targetPage = pageOverride ?? activityPage;
    setActivityLoading(true);
    setActivityError(null);
    try {
      const res: any = await ApiSync.fetchActivityLogs({
        search: activitySearch.trim(),
        category: activityCategory,
        dateFilter: activityDateFilter,
        page: targetPage,
        pageSize: 20,
      });
      if (res.success) {
        setActivityLogs(Array.isArray(res.logs) ? res.logs : []);
        setActivitySummary(res.summary || null);
        setActivityPage(Number(res.page || targetPage));
        setActivityTotalPages(Math.max(1, Number(res.totalPages || 1)));
        setActivityTotalFiltered(Number(res.totalFiltered || 0));
      } else {
        setActivityError(res.error || 'Could not load activity monitoring logs.');
      }
    } catch (err: any) {
      setActivityError(err?.message || 'Network error loading activity logs.');
    } finally {
      setActivityLoading(false);
    }
  };

  useEffect(() => {
    if (activeAdminTab === 'activity') {
      loadActivityLogs(activityPage);
    }
  }, [activeAdminTab, activityCategory, activityDateFilter, activityPage]);

  // Admin AI Automation state (receipt scanner, ticket drafter, note summary, digest)
  const [receiptAiMap, setReceiptAiMap] = useState<
    Record<string, { loading?: boolean; verdict?: string; summary?: string; error?: string }>
  >({});
  const [draftingTicketId, setDraftingTicketId] = useState<string | null>(null);
  const [generatingNoteDesc, setGeneratingNoteDesc] = useState<'upload' | 'edit' | null>(null);
  const [postingDeadlineReminder, setPostingDeadlineReminder] = useState(false);

  // Notes Upload state (Strict validated pipeline)
  const noteFileRef = useRef<HTMLInputElement>(null);
  const [noteCourse, setNoteCourse] = useState('COS101');
  const [noteLectureNum, setNoteLectureNum] = useState(1);
  const [noteTopic, setNoteTopic] = useState('');
  const [noteDesc, setNoteDesc] = useState('');
  const [noteFile, setNoteFile] = useState<File | null>(null);
  const [noteUploading, setNoteUploading] = useState(false);
  const [noteUploadStep, setNoteUploadStep] = useState<string | null>(null);
  const [noteUploadedSuccess, setNoteUploadedSuccess] = useState(false);
  const [noteError, setNoteError] = useState<string | null>(null);

  // Notes View & Edit Modal state
  const [viewingNote, setViewingNote] = useState<CourseNote | null>(null);
  const [editingNote, setEditingNote] = useState<CourseNote | null>(null);
  const [editNoteCourse, setEditNoteCourse] = useState('COS101');
  const [editNoteLectureNum, setEditNoteLectureNum] = useState(1);
  const [editNoteTopic, setEditNoteTopic] = useState('');
  const [editNoteDesc, setEditNoteDesc] = useState('');
  const [editNoteContentType, setEditNoteContentType] = useState<'LECTURE_NOTE' | 'SLIDES' | 'PAST_QUESTION' | 'LAB_MANUAL'>('LECTURE_NOTE');
  const [editNoteFile, setEditNoteFile] = useState<File | null>(null);
  const editNoteFileRef = useRef<HTMLInputElement>(null);
  const [editNoteSaving, setEditNoteSaving] = useState(false);
  const [editNoteError, setEditNoteError] = useState<string | null>(null);

  // Timetable & Venues inline admin state
  const [ttCourse, setTtCourse] = useState('COS101');
  const [ttDay, setTtDay] = useState<DayOfWeek>('Monday');
  const [ttStart, setTtStart] = useState('08:00');
  const [ttEnd, setTtEnd] = useState('10:00');
  const [ttVenue, setTtVenue] = useState('Science Lecture Theatre (SLT)');
  const [ttLecturer, setTtLecturer] = useState('Dr. A. E. Effiong');
  const [ttSaving, setTtSaving] = useState(false);
  const [ttError, setTtError] = useState<string | null>(null);

  const [editingVenueCode, setEditingVenueCode] = useState<string | null>(null);
  const [venueNameDraft, setVenueNameDraft] = useState('');
  const [venueNoticeDraft, setVenueNoticeDraft] = useState('');
  const [venueSaving, setVenueSaving] = useState(false);

  // Assignments creation & grading state
  const [assignCourse, setAssignCourse] = useState('COS101');
  const [assignTitle, setAssignTitle] = useState('');
  const [assignInstructions, setAssignInstructions] = useState('');
  const [assignDueDate, setAssignDueDate] = useState('');
  const [assignMaxScore, setAssignMaxScore] = useState(20);
  const [assignSaving, setAssignSaving] = useState(false);
  const [assignError, setAssignError] = useState<string | null>(null);
  const [assignSuccess, setAssignSuccess] = useState(false);

  // Assignment View & Edit Modal state
  const [viewingAssignment, setViewingAssignment] = useState<Assignment | null>(null);
  const [editingAssignment, setEditingAssignment] = useState<Assignment | null>(null);
  const [editAssignCourse, setEditAssignCourse] = useState('COS101');
  const [editAssignTitle, setEditAssignTitle] = useState('');
  const [editAssignInstructions, setEditAssignInstructions] = useState('');
  const [editAssignDueDate, setEditAssignDueDate] = useState('');
  const [editAssignMaxScore, setEditAssignMaxScore] = useState(20);
  const [editAssignSaving, setEditAssignSaving] = useState(false);
  const [editAssignError, setEditAssignError] = useState<string | null>(null);

  const [gradeMap, setGradeMap] = useState<Record<string, { grade: string; feedback: string }>>({});

  // Course Rep Profile state (keeps existing photo intact if replacement fails)
  const [repName, setRepName] = useState(courseRep.fullName);
  const [repPhone, setRepPhone] = useState(courseRep.phone);
  const [repEmail, setRepEmail] = useState(courseRep.email);
  const [pendingRepPhoto, setPendingRepPhoto] = useState<{
    base64: string;
    fileName: string;
    mimeType: string;
  } | null>(null);
  const [repPhotoFileError, setRepPhotoFileError] = useState<string | null>(null);
  const [repSaving, setRepSaving] = useState(false);
  const [repSaved, setRepSaved] = useState(false);
  const [repSaveError, setRepSaveError] = useState<string | null>(null);

  useEffect(() => {
    setRepName(courseRep.fullName);
    setRepPhone(courseRep.phone);
    setRepEmail(courseRep.email);
  }, [courseRep.fullName, courseRep.phone, courseRep.email]);

  // Payments & Students state
  const [paymentFilter, setPaymentFilter] = useState<'ALL' | 'PENDING' | 'APPROVED' | 'REJECTED'>('PENDING');
  const [rejectionModalId, setRejectionModalId] = useState<string | null>(null);
  const [rejectionReason, setRejectionReason] = useState('Transaction reference not found in OPay statement.');
  const [studentSearch, setStudentSearch] = useState('');
  const [complaintReplyMap, setComplaintReplyMap] = useState<Record<string, string>>({});

  // Gemini & Brevo Server Configuration state
  const [geminiKeyInput, setGeminiKeyInput] = useState(getGeminiApiKey());
  const [geminiKeySaved, setGeminiKeySaved] = useState(false);
  const [geminiError, setGeminiError] = useState<string | null>(null);
  const [aiServerStatus, setAiServerStatus] = useState<{
    configured: boolean;
    model?: string;
    source?: string;
    maskedKey?: string;
  } | null>(null);
  const [aiTestLoading, setAiTestLoading] = useState(false);
  const [aiTestResult, setAiTestResult] = useState<string | null>(null);

  const [emailConfig, setEmailConfig] = useState(EmailService.getConfig());
  const [apiKeyInput, setApiKeyInput] = useState(emailConfig.apiKey || '');
  const [brevoConfiguredOnServer, setBrevoConfiguredOnServer] = useState(false);
  const [emailLogs, setEmailLogs] = useState<EmailLogEntry[]>(EmailService.getLogs());
  const [testEmailLoading, setTestEmailLoading] = useState(false);
  const [testEmailStatus, setTestEmailStatus] = useState<string | null>(null);

  useEffect(() => {
    ApiSync.getAiAssistantStatus().then((status) => {
      if (status?.success) {
        setAiServerStatus({
          configured: Boolean(status.configured),
          model: status.model,
          source: status.source,
          maskedKey: status.maskedKey,
        });
      }
    });
    ApiSync.fetchHubState().then((state) => {
      if (state?.serverConfigStatus) {
        setBrevoConfiguredOnServer(Boolean(state.serverConfigStatus.brevoConfigured));
      }
    });
  }, []);

  // Metrics
  const studentUsers = registeredUsers.filter((u) => u.role === 'student');
  const totalStudents = studentUsers.length;
  const approvedPayments = payments.filter((p) => p.status === 'APPROVED').length;
  const pendingPayments = payments.filter((p) => p.status === 'PENDING').length;
  const totalRevenue = approvedPayments * 500;
  const openComplaintsCount = complaints.filter((c) => c.status === 'OPEN').length;

  const filteredPayments = payments.filter((p) =>
    paymentFilter === 'ALL' ? true : p.status === paymentFilter
  );

  const filteredStudents = registeredUsers.filter(
    (u) =>
      u.fullName.toLowerCase().includes(studentSearch.toLowerCase()) ||
      u.matricNumber.toLowerCase().includes(studentSearch.toLowerCase()) ||
      u.email.toLowerCase().includes(studentSearch.toLowerCase())
  );

  // Verified Sequential Note Upload Handler
  const handleUploadNoteSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setNoteError(null);
    setNoteUploadedSuccess(false);

    if (!noteTopic.trim()) {
      setNoteError('Please provide a lecture title or topic.');
      return;
    }

    if (!noteFile) {
      setNoteError('Please choose a PDF, document, or image file to upload.');
      return;
    }

    setNoteUploading(true);
    setNoteUploadStep('Validating file & encoding…');

    try {
      const encoded = await readFileForUpload(noteFile);
      setNoteUploadStep('Uploading to storage & saving database record…');

      const res = await uploadNote({
        courseCode: noteCourse,
        lectureNumber: Number(noteLectureNum) || 1,
        topic: noteTopic.trim(),
        description: noteDesc.trim() || `Lecture ${noteLectureNum} materials for ${noteCourse}.`,
        fileUrl: '',
        fileName: encoded.fileName,
        fileSize: encoded.fileSize,
        fileBase64: encoded.fileBase64,
        mimeType: encoded.mimeType,
      });

      if (res.success && res.record) {
        setNoteUploadStep(null);
        setNoteUploadedSuccess(true);
        setNoteTopic('');
        setNoteDesc('');
        setNoteFile(null);
        if (noteFileRef.current) noteFileRef.current.value = '';
        await refreshData();
        setTimeout(() => setNoteUploadedSuccess(false), 4000);
      } else {
        setNoteUploadStep(null);
        setNoteError(res.error || 'Upload failed before confirmation. Your selected file and fields were kept intact.');
      }
    } catch (err: any) {
      setNoteUploadStep(null);
      setNoteError(err?.message || 'Unexpected error uploading note.');
    } finally {
      setNoteUploading(false);
    }
  };

  const openNoteEditModal = (note: CourseNote) => {
    setEditingNote(note);
    setEditNoteCourse(note.courseCode);
    setEditNoteLectureNum(note.lectureNumber || 1);
    setEditNoteTopic(note.topic || note.title || '');
    setEditNoteDesc(note.description || '');
    setEditNoteContentType((note.contentType as 'LECTURE_NOTE' | 'SLIDES' | 'PAST_QUESTION' | 'LAB_MANUAL') || 'LECTURE_NOTE');
    setEditNoteFile(null);
    setEditNoteError(null);
    if (editNoteFileRef.current) editNoteFileRef.current.value = '';
  };

  const handleSaveNoteEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingNote) return;
    if (!editNoteTopic.trim()) {
      setEditNoteError('Please provide a lecture title or topic.');
      return;
    }

    setEditNoteError(null);
    setEditNoteSaving(true);
    try {
      let filePayload: { fileBase64?: string; mimeType?: string; fileName?: string; fileSize?: string } = {};
      if (editNoteFile) {
        filePayload = await readFileForUpload(editNoteFile);
      }

      const res = await updateNote(editingNote.id, {
        courseCode: editNoteCourse,
        lectureNumber: Number(editNoteLectureNum) || 1,
        topic: editNoteTopic.trim(),
        title: editNoteTopic.trim(),
        description: editNoteDesc.trim(),
        contentType: editNoteContentType,
        ...filePayload,
      });

      if (res.success) {
        setEditingNote(null);
        setEditNoteFile(null);
        notifyAction(
          'success',
          editNoteFile
            ? `Updated "${editNoteTopic.trim()}" and replaced document.`
            : `Updated "${editNoteTopic.trim()}".`
        );
      } else {
        setEditNoteError(res.error || 'Could not update note. Please try again.');
      }
    } catch (err: any) {
      setEditNoteError(err?.message || 'Unexpected error updating note.');
    } finally {
      setEditNoteSaving(false);
    }
  };

  const openAssignEditModal = (assign: Assignment) => {
    setEditingAssignment(assign);
    setEditAssignCourse(assign.courseCode);
    setEditAssignTitle(assign.title);
    setEditAssignInstructions(assign.instructions);
    setEditAssignDueDate(assign.dueDate ? assign.dueDate.slice(0, 10) : '');
    setEditAssignMaxScore(assign.maxScore || 20);
    setEditAssignError(null);
  };

  const handleSaveAssignEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingAssignment) return;
    if (!editAssignTitle.trim() || !editAssignInstructions.trim() || !editAssignDueDate) {
      setEditAssignError('Title, due date, and instructions are required.');
      return;
    }

    setEditAssignError(null);
    setEditAssignSaving(true);
    try {
      const res = await updateAssignment(editingAssignment.id, {
        courseCode: editAssignCourse,
        title: editAssignTitle.trim(),
        instructions: editAssignInstructions.trim(),
        dueDate: editAssignDueDate,
        maxScore: Number(editAssignMaxScore) || 20,
      });
      if (res.success) {
        setEditingAssignment(null);
        notifyAction('success', `Updated assignment "${editAssignTitle.trim()}".`);
      } else {
        setEditAssignError(res.error || 'Could not update assignment.');
      }
    } catch (err: any) {
      setEditAssignError(err?.message || 'Unexpected error updating assignment.');
    } finally {
      setEditAssignSaving(false);
    }
  };

  const handleAiVerifyReceipt = async (payment: any) => {
    const proof = payment.proofReceiptUrl || payment.proofImageUrl;
    if (!proof) return;
    setReceiptAiMap((prev) => ({ ...prev, [payment.id]: { loading: true } }));
    const res = await ApiSync.runAdminAiAction('AI_VERIFY_PAYMENT_RECEIPT', {
      proofUrl: proof,
      amount: payment.amount || 1000,
      senderName: payment.senderName,
      bankName: payment.bankName,
      transactionReference: payment.transactionReference,
    });
    if (res.success) {
      setReceiptAiMap((prev) => ({
        ...prev,
        [payment.id]: {
          loading: false,
          verdict: res.verdict || 'MISMATCH',
          summary: res.summary || 'Scan complete.',
        },
      }));
    } else {
      setReceiptAiMap((prev) => ({
        ...prev,
        [payment.id]: { loading: false, error: res.error || 'AI receipt check failed.' },
      }));
    }
  };

  const handleAiGenerateNoteDesc = async (mode: 'upload' | 'edit') => {
    const courseCode = mode === 'upload' ? noteCourse : editNoteCourse;
    const lectureNumber = mode === 'upload' ? noteLectureNum : editNoteLectureNum;
    const topic = (mode === 'upload' ? noteTopic : editNoteTopic).trim();
    if (!topic) {
      notifyAction('error', 'Enter a Material Title / Topic first so AI can summarize it.');
      return;
    }
    setGeneratingNoteDesc(mode);
    const res = await ApiSync.runAdminAiAction('AI_GENERATE_NOTE_DESCRIPTION', {
      courseCode,
      lectureNumber,
      topic,
    });
    setGeneratingNoteDesc(null);
    if (res.success && res.description) {
      if (mode === 'upload') setNoteDesc(res.description);
      else setEditNoteDesc(res.description);
    } else {
      notifyAction('error', res.error || 'Could not generate description.');
    }
  };

  const handleAiDraftTicketReply = async (c: any) => {
    setDraftingTicketId(c.id);
    const res = await ApiSync.runAdminAiAction('AI_DRAFT_COMPLAINT_REPLY', {
      studentName: c.studentName,
      category: c.category,
      subject: c.subject,
      message: c.message,
    });
    setDraftingTicketId(null);
    if (res.success && res.draft) {
      setComplaintReplyMap((prev) => ({ ...prev, [c.id]: res.draft }));
    } else {
      notifyAction('error', res.error || 'Could not draft reply.');
    }
  };

  // Publish or Schedule Announcement (WAT / UTC+1)
  const handlePublishAnnouncement = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!annTitle.trim() || !annContent.trim()) return;
    setAnnError(null);
    setAnnSuccess(false);
    setAnnSubmitting(true);
    try {
      if (annMode === 'SCHEDULE') {
        if (!annScheduleAt) {
          setAnnError('Please choose a future publication date and time (WAT).');
          setAnnSubmitting(false);
          return;
        }
        const res = await ApiSync.createScheduledAnnouncement({
          title: annTitle.trim(),
          content: annContent.trim(),
          priority: annPriority,
          targetLevel: '100',
          scheduledFor: annScheduleAt,
          status: 'SCHEDULED',
        });
        if (res.success) {
          setAnnTitle('');
          setAnnContent('');
          setAnnPriority('NORMAL');
          setAnnScheduleAt('');
          setAnnSuccessMsg(`Scheduled for ${res.record?.scheduledForWat || 'selected time (WAT)'}.`);
          setAnnSuccess(true);
          setTimeout(() => setAnnSuccess(false), 4500);
          loadScheduledAnnouncements();
        } else {
          setAnnError(res.error || 'Failed to schedule announcement.');
        }
      } else {
        const res = await publishAnnouncement({
          title: annTitle.trim(),
          content: annContent.trim(),
          priority: annPriority,
          targetLevel: '100L',
          authorName: 'LEGEND',
        });
        if (res.success) {
          setAnnTitle('');
          setAnnContent('');
          setAnnPriority('NORMAL');
          setAnnSuccessMsg('Announcement broadcast and verified on server.');
          setAnnSuccess(true);
          setTimeout(() => setAnnSuccess(false), 3500);
        } else {
          setAnnError(res.error || 'Failed to broadcast announcement.');
        }
      }
    } catch (err: any) {
      setAnnError(err?.message || 'Error saving announcement.');
    } finally {
      setAnnSubmitting(false);
    }
  };

  // Add Timetable Class
  const handleAddTimetableSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setTtError(null);
    setTtSaving(true);
    try {
      const courseObj = courses.find((c) => c.code === ttCourse);
      const res = await addTimetableClass({
        dayOfWeek: ttDay,
        startTime: ttStart,
        endTime: ttEnd,
        courseCode: ttCourse,
        courseTitle: courseObj?.title || ttCourse,
        lecturer: ttLecturer.trim(),
        venue: ttVenue.trim(),
        semester: 'First Semester',
        academicYear: '2026/2027',
      });
      if (res.success) {
        notifyAction('success', `${ttCourse} added to ${ttDay} (${ttStart}–${ttEnd}).`);
      } else {
        setTtError(res.error || 'Could not add class.');
      }
    } catch (err: any) {
      setTtError(err?.message || 'Error saving timetable class.');
    } finally {
      setTtSaving(false);
    }
  };

  // Assignment Create
  const handleCreateAssignmentSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!assignTitle.trim() || !assignInstructions.trim()) {
      setAssignError('Please fill in assignment title and instructions.');
      return;
    }

    setAssignError(null);
    setAssignSuccess(false);
    setAssignSaving(true);
    try {
      const res = await createAssignment({
        courseCode: assignCourse,
        title: assignTitle.trim(),
        instructions: assignInstructions.trim(),
        dueDate: assignDueDate.trim() || new Date(Date.now() + 7 * 86400000).toISOString(),
        maxScore: Number(assignMaxScore) || 20,
        createdBy: courseRep.fullName || 'Course Representative',
      });
      if (res.success) {
        setAssignSuccess(true);
        setAssignTitle('');
        setAssignInstructions('');
        setAssignDueDate('');
        setTimeout(() => setAssignSuccess(false), 3500);
      } else {
        setAssignError(res.error || 'Failed to publish assignment.');
      }
    } catch (err: any) {
      setAssignError(err?.message || 'Error publishing assignment.');
    } finally {
      setAssignSaving(false);
    }
  };

  // Course Rep Photo Selection & Save
  const handleRepPhotoFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      setRepPhotoFileError('Please select a valid image file (PNG, JPG, WEBP).');
      return;
    }

    if (file.size > 3 * 1024 * 1024) {
      setRepPhotoFileError('Image file size must be less than 3MB.');
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      setPendingRepPhoto({
        base64: reader.result as string,
        fileName: file.name,
        mimeType: file.type || 'image/png',
      });
      setRepPhotoFileError(null);
    };
    reader.readAsDataURL(file);
  };

  const handleSaveCourseRep = async (e: React.FormEvent) => {
    e.preventDefault();
    setRepSaveError(null);
    setRepSaved(false);
    setRepSaving(true);
    try {
      const res = await updateCourseRep({
        fullName: repName.trim(),
        phone: repPhone.trim(),
        email: repEmail.trim(),
        ...(pendingRepPhoto
          ? {
              photoBase64: pendingRepPhoto.base64,
              photoFileName: pendingRepPhoto.fileName,
              mimeType: pendingRepPhoto.mimeType,
            }
          : {}),
      });
      if (res.success) {
        setRepSaved(true);
        setPendingRepPhoto(null);
        setTimeout(() => setRepSaved(false), 3500);
      } else {
        setRepSaveError(res.error || 'Failed to update Course Rep profile. Existing photo was preserved.');
      }
    } catch (err: any) {
      setRepSaveError(err?.message || 'Error saving Course Rep profile.');
    } finally {
      setRepSaving(false);
    }
  };

  // Verified Admin Action Wrappers
  const runPaymentApprove = async (id: string) => {
    setBusyId(id);
    const res = await approvePayment(id);
    setBusyId(null);
    if (res.success) {
      notifyAction('success', 'Payment approved and student access unlocked.');
    } else {
      notifyAction('error', res.error || 'Could not approve payment.');
    }
  };

  const handleConfirmReject = async (id: string) => {
    setBusyId(id);
    const res = await rejectPayment(id, rejectionReason);
    setBusyId(null);
    if (res.success) {
      setRejectionModalId(null);
      notifyAction('success', 'Payment rejected and student notified.');
    } else {
      notifyAction('error', res.error || 'Could not reject payment.');
    }
  };

  const runAccessChange = async (studentId: string, status: 'APPROVED' | 'UNPAID') => {
    setBusyId(`access-${studentId}`);
    const res = await setUserCourseAccess(studentId, status);
    setBusyId(null);
    if (res.success) {
      notifyAction('success', status === 'APPROVED' ? 'Course access granted.' : 'Course access revoked.');
    } else {
      notifyAction('error', res.error || 'Failed to update student access.');
    }
  };

  const handleSaveGeminiKey = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = geminiKeyInput.trim();
    if (!cleaned) {
      setGeminiError('Please paste your Google AI Studio Gemini API key first.');
      return;
    }
    setGeminiError(null);
    setAiTestResult(null);
    saveGeminiApiKey(cleaned);
    const res = await ApiSync.saveAiKeyRemotely(cleaned);
    if (res.success) {
      setGeminiKeySaved(true);
      const status = await ApiSync.getAiAssistantStatus();
      if (status?.success) {
        setAiServerStatus({
          configured: Boolean(status.configured),
          model: status.model,
          source: status.source,
          maskedKey: status.maskedKey,
        });
      }
      setTimeout(() => setGeminiKeySaved(false), 4000);
    } else {
      setGeminiError(res.error || 'Failed to persist Gemini key on server.');
    }
  };

  const handleTestAiConnection = async () => {
    setAiTestLoading(true);
    setAiTestResult(null);
    setGeminiError(null);
    try {
      const res = await ApiSync.testAiConnection();
      if (res.success) {
        setAiTestResult(`Connected: ${res.model || 'gemini-3.1-flash-lite'} • "${res.reply || 'ONLINE'}"`);
      } else {
        setGeminiError(res.error || 'AI Assistant probe failed.');
      }
    } catch (err: any) {
      setGeminiError(err?.message || 'Network error testing AI Assistant.');
    } finally {
      setAiTestLoading(false);
    }
  };

  const handleSendTestEmail = async () => {
    setTestEmailLoading(true);
    setTestEmailStatus(null);
    try {
      const testCode = Math.floor(100000 + Math.random() * 900000).toString();
      const res = await EmailService.dispatchOtpEmail({
        to: 'divineinyang636@gmail.com',
        fullName: 'LEGEND',
        type: 'TEST_EMAIL',
        code: testCode,
      });
      setEmailLogs(EmailService.getLogs());
      if (res.success && res.delivered) {
        setTestEmailStatus(`Live test verification email sent via Brevo to divineinyang636@gmail.com.`);
      } else {
        setTestEmailStatus(`Dispatch failed: ${res.error || 'Check BREVO_API_KEY configuration.'}`);
      }
    } catch (e: any) {
      setTestEmailStatus(`Error sending test email: ${e.message}`);
    } finally {
      setTestEmailLoading(false);
    }
  };

  const handleSaveEmailConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    const key = apiKeyInput.trim();
    const newCfg = { ...emailConfig, apiKey: key, provider: 'brevo' as const };
    EmailService.saveConfig(newCfg);
    setEmailConfig(newCfg);
    if (!key) {
      setTestEmailStatus('Please enter your Brevo API key (starts with xkeysib-...).');
      return;
    }
    const res = await ApiSync.updateServerSecrets({ brevoApiKey: key });
    if (res.success) {
      setBrevoConfiguredOnServer(true);
      setTestEmailStatus('Brevo API key securely stored on central server.');
    } else {
      setTestEmailStatus(`Server secret sync error: ${res.error || 'Failed'}`);
    }
  };

  const repPreviewSrc =
    pendingRepPhoto?.base64 || resolveAuthorizedUrl(courseRep.photoUrl);

  const ALL_ADMIN_TABS: { id: AdminTab; label: string; badge?: number; icon: React.ReactNode; visible: boolean }[] = [
    { id: 'overview', label: 'Overview', icon: <Activity className="w-3.5 h-3.5" />, visible: true },
    { id: 'payments', label: 'Payments', badge: pendingPayments || undefined, icon: <CreditCard className="w-3.5 h-3.5" />, visible: isSuperAdmin || hasPermission('VERIFY_PAYMENTS') },
    { id: 'notes', label: `Notes (${notes.length})`, icon: <BookOpen className="w-3.5 h-3.5" />, visible: isSuperAdmin || hasPermission('MANAGE_NOTES') },
    { id: 'timetable', label: 'Schedule & Venues', icon: <Calendar className="w-3.5 h-3.5" />, visible: isSuperAdmin || hasPermission('MANAGE_ASSIGNMENTS') },
    { id: 'assignments', label: `Assignments (${assignments.length})`, icon: <FileCheck2 className="w-3.5 h-3.5" />, visible: isSuperAdmin || hasPermission('MANAGE_ASSIGNMENTS') },
    { id: 'scheduled', label: 'Scheduled Notices', icon: <Megaphone className="w-3.5 h-3.5" />, visible: isSuperAdmin || hasPermission('MANAGE_ANNOUNCEMENTS') || hasPermission('MANAGE_NOTIFICATIONS') },
    { id: 'students', label: `Students (${totalStudents})`, icon: <Users className="w-3.5 h-3.5" />, visible: isSuperAdmin || hasPermission('MANAGE_STUDENTS') },
    { id: 'complaints', label: 'Tickets', badge: openComplaintsCount || undefined, icon: <HelpCircle className="w-3.5 h-3.5" />, visible: isSuperAdmin || hasPermission('MANAGE_COMPLAINTS') },
    { id: 'activity', label: 'Activity Monitor', icon: <Activity className="w-3.5 h-3.5" />, visible: isSuperAdmin || hasPermission('VIEW_ACTIVITY') },
    { id: 'admins', label: 'Admin Team', icon: <ShieldCheck className="w-3.5 h-3.5" />, visible: isSuperAdmin },
    { id: 'rep', label: 'Course Rep', icon: <Award className="w-3.5 h-3.5" />, visible: isSuperAdmin },
    { id: 'email', label: 'AI & Brevo', icon: <Mail className="w-3.5 h-3.5" />, visible: isSuperAdmin },
    { id: 'audit', label: 'Audit Logs', icon: <Shield className="w-3.5 h-3.5" />, visible: isSuperAdmin },
  ];
  const ADMIN_TABS = ALL_ADMIN_TABS.filter((t) => t.visible);

  return (
    <div className="space-y-6 max-w-7xl mx-auto animate-fade-in pb-12">
      <PageHeroBanner
        badge={
          <>
            <Shield className="w-3.5 h-3.5 text-royal-300" />
            <span>{isSuperAdmin ? 'Super Administrator Control Console' : 'Delegated Administrator Console'}</span>
          </>
        }
        title="Departmental Admin Portal"
        subtitle={
          isSuperAdmin
            ? 'Manage academic uploads, student approvals, scheduled announcements, admin team permissions, and system tools.'
            : 'Manage your assigned departmental responsibilities with real-time synchronized data.'
        }
        rightSlot={
          isSuperAdmin ? (
            <button
              onClick={onOpenAi}
              className="w-full md:w-auto min-h-[46px] inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-2xl bg-royal-600 hover:bg-royal-500 text-white font-bold text-xs shadow-sm transition ios-press"
            >
              <Bot className="w-4 h-4 text-royal-200" />
              <span>Launch AI Agent</span>
            </button>
          ) : undefined
        }
      />

      {actionFeedback && (
        <div
          className={`p-3.5 rounded-2xl text-xs flex items-center justify-between gap-2 border ${
            actionFeedback.type === 'success'
              ? 'bg-emerald-50 dark:bg-emerald-950/50 border-emerald-200 dark:border-emerald-800/60 text-emerald-800 dark:text-emerald-200'
              : 'bg-rose-50 dark:bg-rose-950/50 border-rose-200 dark:border-rose-800/60 text-rose-700 dark:text-rose-300'
          }`}
        >
          <span className="flex items-center gap-2 font-medium">
            {actionFeedback.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 flex-shrink-0" />
            ) : (
              <AlertTriangle className="w-4 h-4 flex-shrink-0" />
            )}
            <span>{actionFeedback.text}</span>
          </span>
          <button
            onClick={() => setActionFeedback(null)}
            className="p-1 rounded-lg hover:bg-black/5 dark:hover:bg-white/10"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Apple Settings Pill Navigation */}
      <div className="ios-surface p-2 overflow-x-auto md:overflow-visible scrollbar-none flex md:flex-wrap gap-1.5">
        {ADMIN_TABS.map((t) => {
          const isSelected = activeAdminTab === t.id;
          return (
            <button
              key={t.id}
              onClick={() => setActiveAdminTab(t.id)}
              className={`min-h-[42px] flex items-center gap-2 px-3.5 py-2 rounded-2xl text-xs font-bold whitespace-nowrap transition ios-press ${
                isSelected
                  ? 'bg-royal-600 text-white shadow-sm'
                  : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              {t.icon}
              <span>{t.label}</span>
              {t.badge ? (
                <span
                  className={`text-[10px] px-1.5 py-0.5 rounded-full font-black ${
                    isSelected ? 'bg-white/25 text-white' : 'bg-amber-400 text-navy-950'
                  }`}
                >
                  {t.badge}
                </span>
              ) : null}
            </button>
          );
        })}
      </div>

      {/* TAB 1: OVERVIEW */}
      {activeAdminTab === 'overview' && (() => {
        const nowMs = Date.now();
        const dueSoonAssignments = assignments.filter((a) => {
          const dueMs = new Date(a.dueDate).getTime();
          return Number.isFinite(dueMs) && dueMs >= nowMs && dueMs - nowMs <= 48 * 60 * 60 * 1000;
        });

        return (
        <div className="space-y-6">
          {/* Admin Daily Digest & Automation Bar */}
          <div className="ios-surface p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-3 border-l-4 border-l-royal-600">
            <div className="space-y-1">
              <div className="flex items-center gap-2 text-xs font-bold text-royal-600 dark:text-royal-400">
                <Sparkles className="w-4 h-4" />
                <span>Daily Admin Digest</span>
              </div>
              <p className="text-xs text-slate-600 dark:text-slate-300">
                <strong>{pendingPayments}</strong> pending payment{pendingPayments === 1 ? '' : 's'} to verify •{' '}
                <strong>{openComplaintsCount}</strong> open ticket{openComplaintsCount === 1 ? '' : 's'} •{' '}
                <strong>{dueSoonAssignments.length}</strong> assignment{dueSoonAssignments.length === 1 ? '' : 's'} due within 48h
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {pendingPayments > 0 && (
                <button
                  type="button"
                  onClick={() => setActiveAdminTab('payments')}
                  className="min-h-[36px] px-3 py-1.5 rounded-xl bg-amber-50 dark:bg-amber-950/50 border border-amber-200 dark:border-amber-800/60 text-amber-800 dark:text-amber-300 text-xs font-semibold ios-press"
                >
                  Review Payments ({pendingPayments})
                </button>
              )}
              {openComplaintsCount > 0 && (
                <button
                  type="button"
                  onClick={() => setActiveAdminTab('complaints')}
                  className="min-h-[36px] px-3 py-1.5 rounded-xl bg-royal-50 dark:bg-royal-950/50 border border-royal-200 dark:border-royal-800/60 text-royal-700 dark:text-royal-300 text-xs font-semibold ios-press"
                >
                  Open Tickets ({openComplaintsCount})
                </button>
              )}
              {dueSoonAssignments.length > 0 && (
                <button
                  type="button"
                  disabled={postingDeadlineReminder}
                  onClick={async () => {
                    setPostingDeadlineReminder(true);
                    const summaryList = dueSoonAssignments
                      .map((a) => `• ${a.courseCode}: ${a.title} (Due ${new Date(a.dueDate).toLocaleDateString()})`)
                      .join('\n');
                    const r = await publishAnnouncement({
                      title: `Upcoming Assignment Deadline Reminder (${dueSoonAssignments.length})`,
                      content: `Reminder for all 100L Computer Science students:\n\n${summaryList}\n\nPlease complete and submit as instructed by your lecturer.`,
                      priority: 'URGENT',
                      targetLevel: '100L',
                      authorName: 'LEGEND',
                    });
                    setPostingDeadlineReminder(false);
                    if (r.success) notifyAction('success', '48h assignment deadline reminder posted.');
                    else notifyAction('error', r.error || 'Could not post reminder.');
                  }}
                  className="min-h-[36px] px-3 py-1.5 rounded-xl bg-royal-600 hover:bg-royal-500 text-white text-xs font-semibold inline-flex items-center gap-1.5 disabled:opacity-60 ios-press"
                >
                  {postingDeadlineReminder && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>Post 48h Deadline Reminder</span>
                </button>
              )}
            </div>
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
            <div className="ios-surface p-3.5 sm:p-5">
              <div className="text-[10px] sm:text-[11px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-1">
                Total Students
              </div>
              <div className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white">{totalStudents}</div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">100L Computer Science</div>
            </div>

            <div className="ios-surface p-3.5 sm:p-5">
              <div className="text-[10px] sm:text-[11px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-1">
                Approved Access
              </div>
              <div className="text-xl sm:text-2xl font-black text-emerald-600 dark:text-emerald-400">{approvedPayments}</div>
              <div className="text-[11px] text-emerald-700 dark:text-emerald-300 mt-1">
                ₦{totalRevenue.toLocaleString()} Collected
              </div>
            </div>

            <div className="ios-surface p-3.5 sm:p-5">
              <div className="text-[10px] sm:text-[11px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-1">
                Pending Proofs
              </div>
              <div className="text-xl sm:text-2xl font-black text-amber-600 dark:text-amber-400">{pendingPayments}</div>
              <div className="text-[11px] text-amber-700 dark:text-amber-300 mt-1">Awaiting verification</div>
            </div>

            <div className="ios-surface p-3.5 sm:p-5">
              <div className="text-[10px] sm:text-[11px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-1">
                Open Tickets
              </div>
              <div className="text-xl sm:text-2xl font-black text-royal-600 dark:text-royal-400">{openComplaintsCount}</div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">Support desk queue</div>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Quick Broadcast Announcement */}
            <div className="ios-surface p-4 sm:p-6 space-y-4">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-royal-50 dark:bg-royal-950/60 text-royal-600 dark:text-royal-400 flex items-center justify-center">
                  <Megaphone className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">Broadcast Departmental Notice</h3>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    Saved permanently and shown on all student dashboards.
                  </p>
                </div>
              </div>

              {annSuccess && (
                <div className="p-3 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/60 text-xs text-emerald-800 dark:text-emerald-200 flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 flex-shrink-0" />
                  <span>{annSuccessMsg}</span>
                </div>
              )}
              {annError && (
                <div className="p-3 rounded-2xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800/60 text-xs text-rose-700 dark:text-rose-300 flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 flex-shrink-0" />
                  <span>{annError}</span>
                </div>
              )}

              <form onSubmit={handlePublishAnnouncement} className="space-y-3 text-xs">
                <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-slate-100 dark:bg-slate-800/80">
                  <button
                    type="button"
                    onClick={() => setAnnMode('NOW')}
                    className={`min-h-[34px] rounded-lg font-semibold transition ${
                      annMode === 'NOW' ? 'bg-royal-600 text-white shadow-xs' : 'text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    Publish Now
                  </button>
                  <button
                    type="button"
                    onClick={() => setAnnMode('SCHEDULE')}
                    className={`min-h-[34px] rounded-lg font-semibold transition ${
                      annMode === 'SCHEDULE' ? 'bg-royal-600 text-white shadow-xs' : 'text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    Schedule for Later
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <input
                    type="text"
                    value={annTitle}
                    onChange={(e) => setAnnTitle(e.target.value)}
                    placeholder="Announcement title…"
                    required
                    className="sm:col-span-2 min-h-[42px] bg-slate-100/80 dark:bg-slate-800 border border-slate-200 dark:border-white/10 rounded-2xl px-3 py-2 text-slate-900 dark:text-white"
                  />
                  <select
                    value={annPriority}
                    onChange={(e) => setAnnPriority(e.target.value as 'NORMAL' | 'URGENT')}
                    className="min-h-[42px] bg-slate-100/80 dark:bg-slate-800 border border-slate-200 dark:border-white/10 rounded-2xl px-2.5 py-2 text-slate-900 dark:text-white"
                  >
                    <option value="NORMAL">Normal</option>
                    <option value="URGENT">Urgent</option>
                  </select>
                </div>
                <textarea
                  rows={2}
                  value={annContent}
                  onChange={(e) => setAnnContent(e.target.value)}
                  placeholder="Write announcement details…"
                  required
                  className="w-full bg-slate-100/80 dark:bg-slate-800 border border-slate-200 dark:border-white/10 rounded-2xl p-3 text-slate-900 dark:text-white"
                />

                {annMode === 'SCHEDULE' && (
                  <div className="p-3 rounded-2xl bg-royal-50/70 dark:bg-royal-950/35 border border-royal-200/80 dark:border-royal-800/60 space-y-1.5">
                    <label className="block text-[11px] font-semibold text-royal-800 dark:text-royal-200">
                      Publication Date & Time — West Africa Time (WAT, UTC+1)
                    </label>
                    <input
                      type="datetime-local"
                      value={annScheduleAt}
                      onChange={(e) => setAnnScheduleAt(e.target.value)}
                      required
                      className="w-full min-h-[40px] bg-white dark:bg-slate-900 border border-slate-200 dark:border-white/10 rounded-xl px-3 py-2 text-xs text-slate-900 dark:text-white"
                    />
                    {annScheduleAt && (
                      <div className="text-[11px] text-royal-700 dark:text-royal-300 font-medium">
                        Will publish automatically on: <strong>{previewWatLabel(annScheduleAt)}</strong>
                      </div>
                    )}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={annSubmitting}
                  className="w-full min-h-[42px] rounded-2xl bg-royal-600 hover:bg-royal-500 text-white font-semibold flex items-center justify-center gap-1.5 disabled:opacity-50 ios-press"
                >
                  {annSubmitting ? <Loader2 className="w-4 h-4 animate-spin" /> : annMode === 'SCHEDULE' ? <Calendar className="w-3.5 h-3.5" /> : <Send className="w-3.5 h-3.5" />}
                  <span>
                    {annSubmitting
                      ? 'Saving…'
                      : annMode === 'SCHEDULE'
                        ? 'Schedule Announcement (WAT)'
                        : 'Publish Announcement'}
                  </span>
                </button>
              </form>

              {announcements.length > 0 && (
                <div className="pt-3 border-t border-slate-100 dark:border-white/10 space-y-2 max-h-48 overflow-y-auto">
                  {announcements.map((a) => (
                    <div
                      key={a.id}
                      className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/70 dark:border-white/10 flex items-start justify-between gap-2 text-xs hover:border-royal-400/60 transition"
                    >
                      <button
                        type="button"
                        onClick={() => setViewingAnnouncement(a)}
                        className="min-w-0 flex-1 text-left"
                      >
                        <div className="font-bold text-slate-900 dark:text-white truncate">{a.title}</div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400 line-clamp-1">{a.content}</div>
                        <div className="text-[10px] text-royal-600 dark:text-royal-400 font-semibold mt-0.5">
                          Posted by {a.authorName} • Click to review
                        </div>
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          const r = await deleteAnnouncement(a.id);
                          if (!r.success) notifyAction('error', r.error || 'Could not delete announcement.');
                        }}
                        className="p-1.5 rounded-xl text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40 flex-shrink-0"
                        title="Remove Announcement"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Recent Audit Logs */}
            <div className="ios-surface p-4 sm:p-6">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white mb-3.5">
                Recent Administrative Activity
              </h3>
              <div className="space-y-2.5 text-xs max-h-96 overflow-y-auto">
                {auditLogs.slice(0, 8).map((log) => (
                  <div
                    key={log.id}
                    className="p-3.5 rounded-2xl bg-slate-50/90 dark:bg-slate-800/60 border border-slate-200/70 dark:border-white/10 flex flex-col sm:flex-row sm:items-start justify-between gap-1.5 sm:gap-3"
                  >
                    <div className="min-w-0">
                      <span className="font-bold text-royal-700 dark:text-royal-400">
                        {log.action.replace(/_/g, ' ')}
                      </span>
                      <p className="text-slate-600 dark:text-slate-300 mt-0.5 break-words">{log.details}</p>
                    </div>
                    <span className="text-[10px] text-slate-400 whitespace-nowrap flex-shrink-0">
                      {new Date(log.timestamp).toLocaleString()}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
        );
      })()}

      {/* TAB 2: VERIFY PAYMENTS */}
      {activeAdminTab === 'payments' && (
        <div className="space-y-4">
          <div className="ios-surface p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                ₦1,000 OPay Transfer Verification
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Inspect submitted receipts and approve/reject student course access.
              </p>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {(['PENDING', 'APPROVED', 'REJECTED', 'ALL'] as const).map((status) => (
                <button
                  key={status}
                  onClick={() => setPaymentFilter(status)}
                  className={`min-h-[38px] px-3.5 py-1.5 rounded-xl text-xs font-bold transition ios-press ${
                    paymentFilter === status
                      ? 'bg-royal-600 text-white'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                  }`}
                >
                  {status}
                </button>
              ))}
            </div>
          </div>

          <div className="ios-surface overflow-hidden">
            {filteredPayments.length === 0 ? (
              <div className="p-12 text-center text-xs text-slate-500 dark:text-slate-400">
                No {paymentFilter === 'ALL' ? '' : paymentFilter.toLowerCase()} payment submissions found.
              </div>
            ) : (
              <>
                {/* Mobile stacked payment verification cards */}
                <div className="md:hidden divide-y divide-slate-100 dark:divide-white/10">
                  {filteredPayments.map((p) => {
                    const proof = p.proofReceiptUrl || p.proofImageUrl;
                    return (
                      <div key={p.id} className="p-4 space-y-2.5 text-xs">
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <div className="font-bold text-slate-900 dark:text-white break-words">{p.studentName}</div>
                            <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400">{p.matricNumber}</div>
                          </div>
                          <PaymentStatusBadge status={p.status} size="sm" />
                        </div>

                        <div className="text-[11px] text-slate-600 dark:text-slate-300 space-y-0.5">
                          <div>
                            <span className="font-semibold">{p.bankName}</span> • {p.senderName}
                          </div>
                          <div className="font-mono break-all text-slate-500 dark:text-slate-400">
                            Ref: {p.transactionReference}
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-2 pt-1">
                          {proof ? (
                            <>
                              <button
                                type="button"
                                onClick={() => setViewingReceiptUrl(resolveAuthorizedUrl(proof))}
                                className="min-h-[38px] inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-royal-50 dark:bg-royal-950/60 text-royal-700 dark:text-royal-300 font-semibold border border-royal-200/70 dark:border-royal-800/60 ios-press"
                              >
                                <Eye className="w-3.5 h-3.5" />
                                <span>Receipt</span>
                              </button>
                              <button
                                type="button"
                                disabled={receiptAiMap[p.id]?.loading}
                                onClick={() => handleAiVerifyReceipt(p)}
                                className="min-h-[38px] inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 font-semibold border border-indigo-200/70 dark:border-indigo-800/60 disabled:opacity-50 ios-press"
                              >
                                {receiptAiMap[p.id]?.loading ? (
                                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                ) : (
                                  <Sparkles className="w-3.5 h-3.5" />
                                )}
                                <span>AI Verify</span>
                              </button>
                            </>
                          ) : (
                            <span className="text-slate-400 text-[11px]">No file</span>
                          )}

                          <div className="flex items-center gap-1.5 ml-auto">
                            {p.status !== 'APPROVED' && (
                              <button
                                type="button"
                                disabled={busyId === p.id}
                                onClick={() => runPaymentApprove(p.id)}
                                className="min-h-[38px] px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold inline-flex items-center gap-1 disabled:opacity-50 ios-press"
                              >
                                {busyId === p.id ? (
                                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                ) : (
                                  <Check className="w-3.5 h-3.5" />
                                )}
                                <span>Approve</span>
                              </button>
                            )}
                            {p.status === 'PENDING' && (
                              <button
                                type="button"
                                disabled={busyId === p.id}
                                onClick={() => setRejectionModalId(p.id)}
                                className="min-h-[38px] px-3 py-1.5 rounded-xl bg-rose-100 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 font-bold inline-flex items-center gap-1 ios-press"
                              >
                                <X className="w-3.5 h-3.5" />
                                <span>Reject</span>
                              </button>
                            )}
                          </div>
                        </div>

                        {receiptAiMap[p.id] && !receiptAiMap[p.id].loading && (
                          <div
                            className={`p-2.5 rounded-xl text-[11px] border ${
                              receiptAiMap[p.id].verdict === 'LIKELY_VALID'
                                ? 'bg-emerald-50 dark:bg-emerald-950/50 border-emerald-200 dark:border-emerald-800/60 text-emerald-800 dark:text-emerald-200'
                                : 'bg-amber-50 dark:bg-amber-950/50 border-amber-200 dark:border-amber-800/60 text-amber-800 dark:text-amber-200'
                            }`}
                          >
                            <strong>AI Scan ({receiptAiMap[p.id].verdict || 'ERROR'}):</strong>{' '}
                            {receiptAiMap[p.id].error || receiptAiMap[p.id].summary}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>

                <div className="hidden md:block overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 dark:bg-slate-800/80 text-slate-500 dark:text-slate-400 uppercase font-bold text-[10px] border-b border-slate-200 dark:border-white/10">
                      <tr>
                        <th className="py-3 px-4">Student</th>
                        <th className="py-3 px-4">Bank / Sender</th>
                        <th className="py-3 px-4">Reference</th>
                        <th className="py-3 px-4">Receipt</th>
                        <th className="py-3 px-4">Status</th>
                        <th className="py-3 px-4 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-white/10">
                      {filteredPayments.map((p) => {
                        const proof = p.proofReceiptUrl || p.proofImageUrl;
                        return (
                          <tr key={p.id}>
                            <td className="py-3 px-4">
                              <div className="font-bold text-slate-900 dark:text-white">{p.studentName}</div>
                              <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                                {p.matricNumber}
                              </div>
                            </td>
                            <td className="py-3 px-4">
                              <div className="font-semibold text-slate-800 dark:text-slate-200">{p.bankName}</div>
                              <div className="text-[11px] text-slate-500 dark:text-slate-400">{p.senderName}</div>
                            </td>
                            <td className="py-3 px-4 font-mono text-[11px] text-slate-700 dark:text-slate-300">
                              {p.transactionReference}
                            </td>
                            <td className="py-3 px-4">
                              {proof ? (
                                <div className="space-y-1">
                                  <div className="flex items-center gap-1.5">
                                    <button
                                      type="button"
                                      onClick={() => setViewingReceiptUrl(resolveAuthorizedUrl(proof))}
                                      className="min-h-[34px] inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-royal-50 dark:bg-royal-950/60 text-royal-700 dark:text-royal-300 font-semibold border border-royal-200/70 dark:border-royal-800/60 ios-press"
                                    >
                                      <Eye className="w-3.5 h-3.5" />
                                      <span>Receipt</span>
                                    </button>
                                    <button
                                      type="button"
                                      disabled={receiptAiMap[p.id]?.loading}
                                      onClick={() => handleAiVerifyReceipt(p)}
                                      className="min-h-[34px] inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 font-semibold border border-indigo-200/70 dark:border-indigo-800/60 disabled:opacity-50 ios-press"
                                      title="Scan receipt with Gemini Vision"
                                    >
                                      {receiptAiMap[p.id]?.loading ? (
                                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                      ) : (
                                        <Sparkles className="w-3.5 h-3.5" />
                                      )}
                                      <span>AI Verify</span>
                                    </button>
                                  </div>
                                  {receiptAiMap[p.id] && !receiptAiMap[p.id].loading && (
                                    <div className="text-[10px] max-w-[220px] text-slate-600 dark:text-slate-300">
                                      <strong
                                        className={
                                          receiptAiMap[p.id].verdict === 'LIKELY_VALID'
                                            ? 'text-emerald-600 dark:text-emerald-400'
                                            : 'text-amber-600 dark:text-amber-400'
                                        }
                                      >
                                        {receiptAiMap[p.id].verdict || 'SCAN'}:
                                      </strong>{' '}
                                      {receiptAiMap[p.id].error || receiptAiMap[p.id].summary}
                                    </div>
                                  )}
                                </div>
                              ) : (
                                <span className="text-slate-400 text-[11px]">No file</span>
                              )}
                            </td>
                            <td className="py-3 px-4">
                              <PaymentStatusBadge status={p.status} size="sm" />
                            </td>
                            <td className="py-3 px-4 text-right">
                              <div className="inline-flex items-center gap-1.5">
                                {p.status !== 'APPROVED' && (
                                  <button
                                    type="button"
                                    disabled={busyId === p.id}
                                    onClick={() => runPaymentApprove(p.id)}
                                    className="min-h-[36px] px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold inline-flex items-center gap-1 disabled:opacity-50 ios-press"
                                  >
                                    {busyId === p.id ? (
                                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                    ) : (
                                      <Check className="w-3.5 h-3.5" />
                                    )}
                                    <span>Approve</span>
                                  </button>
                                )}
                                {p.status === 'PENDING' && (
                                  <button
                                    type="button"
                                    disabled={busyId === p.id}
                                    onClick={() => setRejectionModalId(p.id)}
                                    className="min-h-[36px] px-3 py-1.5 rounded-xl bg-rose-100 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 font-bold inline-flex items-center gap-1 ios-press"
                                  >
                                    <X className="w-3.5 h-3.5" />
                                    <span>Reject</span>
                                  </button>
                                )}
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* TAB 3: COURSE NOTES (VERIFIED PERMANENT UPLOAD PIPELINE) */}
      {activeAdminTab === 'notes' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Verified Sequential Upload Card */}
          <div className="ios-surface p-4 sm:p-6 h-fit">
            <div className="flex items-center gap-2.5 mb-3 pb-3 border-b border-slate-100 dark:border-white/10">
              <Upload className="w-5 h-5 text-royal-600 dark:text-royal-400" />
              <h3 className="text-base font-bold text-slate-900 dark:text-white">Upload Academic Material</h3>
            </div>

            <p className="text-[11px] text-slate-500 dark:text-slate-400 mb-4 leading-relaxed">
              Verified sequence: File Validation → Storage Bucket Upload → Database Insert Confirmation → Live Refresh.
            </p>

            {noteUploadedSuccess && (
              <div className="mb-4 p-3.5 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/60 text-xs text-emerald-800 dark:text-emerald-200 flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 flex-shrink-0" />
                <span>File stored & permanent database record confirmed!</span>
              </div>
            )}

            {noteError && (
              <div className="mb-4 p-3.5 rounded-2xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800/60 text-xs text-rose-700 dark:text-rose-300 flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 flex-shrink-0 mt-0.5" />
                <span>{noteError}</span>
              </div>
            )}

            <form onSubmit={handleUploadNoteSubmit} className="space-y-3.5 text-xs">
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">Course</label>
                  <select
                    value={noteCourse}
                    onChange={(e) => setNoteCourse(e.target.value)}
                    className="w-full min-h-[42px] bg-slate-100/80 dark:bg-slate-800 border border-slate-200 dark:border-white/10 rounded-2xl px-3 py-2 text-slate-900 dark:text-white"
                  >
                    {courses.map((c) => (
                      <option key={c.code} value={c.code}>
                        {c.code}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">Lecture #</label>
                  <input
                    type="number"
                    min={1}
                    max={30}
                    value={noteLectureNum}
                    onChange={(e) => setNoteLectureNum(Number(e.target.value))}
                    className="w-full min-h-[42px] bg-slate-100/80 dark:bg-slate-800 border border-slate-200 dark:border-white/10 rounded-2xl px-3 py-2 text-slate-900 dark:text-white"
                  />
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">Material Title / Topic</label>
                <input
                  type="text"
                  value={noteTopic}
                  onChange={(e) => setNoteTopic(e.target.value)}
                  placeholder="e.g. Set Theory & Mathematical Induction"
                  required
                  className="w-full min-h-[42px] bg-slate-100/80 dark:bg-slate-800 border border-slate-200 dark:border-white/10 rounded-2xl px-3.5 py-2 text-slate-900 dark:text-white"
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block font-semibold text-slate-700 dark:text-slate-300">Summary / Notes</label>
                  <button
                    type="button"
                    disabled={generatingNoteDesc === 'upload'}
                    onClick={() => handleAiGenerateNoteDesc('upload')}
                    className="inline-flex items-center gap-1 text-[11px] font-bold text-indigo-600 dark:text-indigo-400 hover:underline disabled:opacity-50"
                  >
                    {generatingNoteDesc === 'upload' ? (
                      <Loader2 className="w-3 h-3 animate-spin" />
                    ) : (
                      <Sparkles className="w-3 h-3" />
                    )}
                    <span>AI Generate</span>
                  </button>
                </div>
                <textarea
                  rows={2}
                  value={noteDesc}
                  onChange={(e) => setNoteDesc(e.target.value)}
                  placeholder="Optional topic description…"
                  className="w-full bg-slate-100/80 dark:bg-slate-800 border border-slate-200 dark:border-white/10 rounded-2xl p-3 text-slate-900 dark:text-white"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Document File (PDF, DOCX, Image — Max 4MB)
                </label>
                <label className="cursor-pointer block p-4 rounded-2xl border-2 border-dashed border-slate-300 dark:border-slate-700 hover:border-royal-500 bg-slate-50/70 dark:bg-slate-800/40 text-center transition">
                  <FileText className="w-5 h-5 text-royal-600 dark:text-royal-400 mx-auto mb-1" />
                  <div className="font-semibold text-slate-800 dark:text-slate-200 truncate">
                    {noteFile ? noteFile.name : 'Choose PDF or document file…'}
                  </div>
                  <div className="text-[10px] text-slate-400 mt-0.5">
                    {noteFile ? `${Math.max(1, Math.round(noteFile.size / 1024))} KB selected` : 'Required before publishing'}
                  </div>
                  <input
                    ref={noteFileRef}
                    type="file"
                    accept=".pdf,.doc,.docx,.txt,.png,.jpg,.jpeg"
                    onChange={(e) => {
                      const f = e.target.files?.[0] || null;
                      setNoteFile(f);
                      setNoteError(null);
                    }}
                    className="hidden"
                  />
                </label>
              </div>

              <button
                type="submit"
                disabled={noteUploading}
                className="w-full min-h-[46px] bg-royal-600 hover:bg-royal-500 text-white font-bold py-2.5 px-4 rounded-2xl shadow-sm transition flex items-center justify-center gap-2 disabled:opacity-60 ios-press"
              >
                {noteUploading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4" />}
                <span>{noteUploading ? noteUploadStep || 'Uploading & Confirming…' : 'Upload & Publish Permanently'}</span>
              </button>
            </form>
          </div>

          {/* Permanent Published Notes Table/List */}
          <div className="lg:col-span-2 ios-surface p-4 sm:p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                Published Course Notes ({notes.length})
              </h3>
              <button
                type="button"
                onClick={() => refreshData()}
                className="min-h-[36px] px-3 py-1 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 text-xs font-semibold flex items-center gap-1.5 ios-press"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Sync</span>
              </button>
            </div>

            {notes.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-400">No lecture notes uploaded yet.</div>
            ) : (
              <div className="space-y-2.5">
                {notes.map((n) => (
                  <div
                    key={n.id}
                    className="p-4 rounded-2xl bg-slate-50/90 dark:bg-slate-800/60 border border-slate-200/70 dark:border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2 mb-1">
                        <span className="font-bold bg-royal-100 dark:bg-royal-950/70 text-royal-800 dark:text-royal-300 px-2 py-0.5 rounded-lg">
                          {n.courseCode} • Lec {n.lectureNumber}
                        </span>
                        <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400">{n.fileSize}</span>
                        {n.storagePath && (
                          <span className="text-[10px] font-semibold bg-emerald-100 dark:bg-emerald-950/70 text-emerald-700 dark:text-emerald-300 px-2 py-0.5 rounded-full">
                            Stored
                          </span>
                        )}
                      </div>
                      <div className="font-bold text-slate-900 dark:text-white text-sm truncate">{n.topic}</div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate mt-0.5">
                        {n.fileName} • {new Date(n.uploadDate).toLocaleDateString()}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 flex-shrink-0">
                      <button
                        type="button"
                        onClick={() => setViewingNote(n)}
                        className="min-h-[38px] px-3 py-1.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-white/10 text-slate-700 dark:text-slate-200 font-semibold inline-flex items-center gap-1.5 hover:bg-slate-100 dark:hover:bg-slate-800 ios-press"
                        title="View Material"
                      >
                        <Eye className="w-3.5 h-3.5 text-royal-600 dark:text-royal-400" />
                        <span>View</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => openNoteEditModal(n)}
                        className="min-h-[38px] px-3 py-1.5 rounded-xl bg-royal-50 dark:bg-royal-950/60 border border-royal-200 dark:border-royal-800/60 text-royal-700 dark:text-royal-300 font-semibold inline-flex items-center gap-1.5 hover:bg-royal-100 dark:hover:bg-royal-900/60 ios-press"
                        title="Edit Material"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                        <span>Edit</span>
                      </button>
                      {n.fileUrl && (
                        <a
                          href={resolveAuthorizedUrl(n.fileUrl)}
                          target="_blank"
                          rel="noreferrer"
                          className="min-h-[38px] px-3 py-1.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-white/10 text-royal-600 dark:text-royal-400 font-semibold inline-flex items-center gap-1 ios-press"
                          title="Download File"
                        >
                          <Download className="w-3.5 h-3.5" />
                          <span>File</span>
                        </a>
                      )}
                      <button
                        type="button"
                        disabled={busyId === `del-note-${n.id}`}
                        onClick={async () => {
                          if (!window.confirm(`Delete "${n.topic}" (${n.courseCode})? This cannot be undone.`)) return;
                          setBusyId(`del-note-${n.id}`);
                          const r = await deleteNote(n.id);
                          setBusyId(null);
                          if (r.success) notifyAction('success', `Removed "${n.topic}".`);
                          else notifyAction('error', r.error || 'Could not delete note.');
                        }}
                        className="w-9 h-9 rounded-xl text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/50 flex items-center justify-center ios-press"
                        title="Delete Material"
                      >
                        {busyId === `del-note-${n.id}` ? (
                          <Loader2 className="w-4 h-4 animate-spin" />
                        ) : (
                          <Trash2 className="w-4 h-4" />
                        )}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 4: TIMETABLE & VENUES */}
      {activeAdminTab === 'timetable' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Quick Add Class */}
            <div className="ios-surface p-4 sm:p-6 h-fit">
              <h3 className="text-base font-bold text-slate-900 dark:text-white mb-3">Add Weekly Class</h3>
              {ttError && (
                <div className="mb-3 p-3 rounded-2xl bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 text-xs flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 flex-shrink-0" />
                  <span>{ttError}</span>
                </div>
              )}
              <form onSubmit={handleAddTimetableSubmit} className="space-y-3 text-xs">
                <select
                  value={ttCourse}
                  onChange={(e) => {
                    setTtCourse(e.target.value);
                    const found = courses.find((c) => c.code === e.target.value);
                    if (found) setTtLecturer(found.lecturer);
                  }}
                  className="w-full min-h-[42px] bg-slate-100/80 dark:bg-slate-800 border border-slate-200 dark:border-white/10 rounded-2xl px-3 py-2 text-slate-900 dark:text-white"
                >
                  {courses.map((c) => (
                    <option key={c.code} value={c.code}>
                      {c.code} — {c.title}
                    </option>
                  ))}
                </select>
                <select
                  value={ttDay}
                  onChange={(e) => setTtDay(e.target.value as DayOfWeek)}
                  className="w-full min-h-[42px] bg-slate-100/80 dark:bg-slate-800 border border-slate-200 dark:border-white/10 rounded-2xl px-3 py-2 text-slate-900 dark:text-white"
                >
                  {DAYS.map((d) => (
                    <option key={d} value={d}>
                      {d}
                    </option>
                  ))}
                </select>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <input
                    type="time"
                    value={ttStart}
                    onChange={(e) => setTtStart(e.target.value)}
                    required
                    className="min-h-[42px] bg-slate-100/80 dark:bg-slate-800 border border-slate-200 dark:border-white/10 rounded-2xl px-3 py-2 text-slate-900 dark:text-white"
                  />
                  <input
                    type="time"
                    value={ttEnd}
                    onChange={(e) => setTtEnd(e.target.value)}
                    required
                    className="min-h-[42px] bg-slate-100/80 dark:bg-slate-800 border border-slate-200 dark:border-white/10 rounded-2xl px-3 py-2 text-slate-900 dark:text-white"
                  />
                </div>
                <input
                  type="text"
                  value={ttVenue}
                  onChange={(e) => setTtVenue(e.target.value)}
                  placeholder="Lecture venue"
                  required
                  className="w-full min-h-[42px] bg-slate-100/80 dark:bg-slate-800 border border-slate-200 dark:border-white/10 rounded-2xl px-3 py-2 text-slate-900 dark:text-white"
                />
                <input
                  type="text"
                  value={ttLecturer}
                  onChange={(e) => setTtLecturer(e.target.value)}
                  placeholder="Lecturer name"
                  required
                  className="w-full min-h-[42px] bg-slate-100/80 dark:bg-slate-800 border border-slate-200 dark:border-white/10 rounded-2xl px-3 py-2 text-slate-900 dark:text-white"
                />
                <button
                  type="submit"
                  disabled={ttSaving}
                  className="w-full min-h-[44px] bg-royal-600 hover:bg-royal-500 text-white font-semibold rounded-2xl flex items-center justify-center gap-1.5 disabled:opacity-50 ios-press"
                >
                  {ttSaving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
                  <span>{ttSaving ? 'Saving…' : 'Add to Timetable'}</span>
                </button>
              </form>
            </div>

            {/* Existing Classes */}
            <div className="lg:col-span-2 ios-surface p-4 sm:p-6">
              <h3 className="text-base font-bold text-slate-900 dark:text-white mb-3">
                Weekly Timetable ({timetable.length})
              </h3>
              <div className="space-y-2 text-xs">
                {timetable.map((tt) => (
                  <div
                    key={tt.id}
                    className="p-3.5 bg-slate-50/90 dark:bg-slate-800/60 border border-slate-200/70 dark:border-white/10 rounded-2xl flex items-center justify-between gap-3"
                  >
                    <div className="flex flex-wrap items-center gap-2 min-w-0 flex-1">
                      <span className="font-bold text-royal-700 dark:text-royal-300 sm:w-20">{tt.dayOfWeek}</span>
                      <span className="font-mono bg-white dark:bg-slate-900 px-2.5 py-1 rounded-xl border border-slate-200 dark:border-white/10">
                        {tt.startTime}–{tt.endTime}
                      </span>
                      <span className="font-bold text-slate-900 dark:text-white">{tt.courseCode}</span>
                      <span className="text-slate-500 dark:text-slate-400 break-words">• {tt.venue}</span>
                    </div>
                    <button
                      type="button"
                      disabled={busyId === `del-tt-${tt.id}`}
                      onClick={async () => {
                        setBusyId(`del-tt-${tt.id}`);
                        const r = await deleteTimetableClass(tt.id);
                        setBusyId(null);
                        if (!r.success) notifyAction('error', r.error || 'Could not remove class.');
                      }}
                      className="w-9 h-9 rounded-xl text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/50 flex items-center justify-center flex-shrink-0"
                    >
                      {busyId === `del-tt-${tt.id}` ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <Trash2 className="w-4 h-4" />
                      )}
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Lecture Venues Management */}
          <div className="ios-surface p-4 sm:p-6">
            <h3 className="text-base font-bold text-slate-900 dark:text-white mb-4">
              Lecture Venues & Relocations
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5 text-xs">
              {venues.map((v) => {
                const isEditing = editingVenueCode === v.courseCode;
                return (
                  <div
                    key={v.id}
                    className="p-4 bg-slate-50/90 dark:bg-slate-800/60 border border-slate-200/70 dark:border-white/10 rounded-2xl space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-royal-700 dark:text-royal-300">{v.courseCode}</span>
                      <div className="flex flex-wrap items-center gap-2">
                        {v.isChanged && (
                          <span className="text-[10px] bg-amber-100 dark:bg-amber-950/70 text-amber-800 dark:text-amber-300 font-bold px-2 py-0.5 rounded-full">
                            Relocated
                          </span>
                        )}
                        {!isEditing && (
                          <button
                            type="button"
                            onClick={() => {
                              setEditingVenueCode(v.courseCode);
                              setVenueNameDraft(v.venueName);
                              setVenueNoticeDraft(v.changeNotice || 'Relocated for upcoming lecture.');
                            }}
                            className="inline-flex items-center gap-1 text-royal-600 dark:text-royal-400 font-semibold hover:underline"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                            <span>Edit</span>
                          </button>
                        )}
                      </div>
                    </div>

                    {isEditing ? (
                      <div className="space-y-2 pt-1">
                        <input
                          type="text"
                          value={venueNameDraft}
                          onChange={(e) => setVenueNameDraft(e.target.value)}
                          placeholder="New hall"
                          className="w-full min-h-[38px] bg-white dark:bg-slate-900 border border-slate-200 dark:border-white/10 rounded-xl px-3 py-1.5 text-slate-900 dark:text-white"
                        />
                        <input
                          type="text"
                          value={venueNoticeDraft}
                          onChange={(e) => setVenueNoticeDraft(e.target.value)}
                          placeholder="Relocation notice"
                          className="w-full min-h-[38px] bg-white dark:bg-slate-900 border border-slate-200 dark:border-white/10 rounded-xl px-3 py-1.5 text-slate-900 dark:text-white"
                        />
                        <div className="flex justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => setEditingVenueCode(null)}
                            className="px-3 py-1.5 rounded-xl bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-200"
                          >
                            Cancel
                          </button>
                          <button
                            type="button"
                            disabled={venueSaving}
                            onClick={async () => {
                              setVenueSaving(true);
                              const r = await updateVenue(v.courseCode, venueNameDraft.trim(), venueNoticeDraft.trim());
                              setVenueSaving(false);
                              if (r.success) {
                                setEditingVenueCode(null);
                                notifyAction('success', `Updated ${v.courseCode} venue.`);
                              } else {
                                notifyAction('error', r.error || 'Could not update venue.');
                              }
                            }}
                            className="px-3 py-1.5 rounded-xl bg-royal-600 text-white font-semibold"
                          >
                            {venueSaving ? 'Saving…' : 'Save'}
                          </button>
                        </div>
                      </div>
                    ) : (
                      <>
                        <div className="font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                          <MapPin className="w-3.5 h-3.5 text-royal-600 dark:text-royal-400" />
                          <span>{v.venueName}</span>
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400">{v.dayTime}</div>
                      </>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* TAB 5: ASSIGNMENTS & SUBMISSIONS */}
      {activeAdminTab === 'assignments' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="ios-surface p-4 sm:p-6 h-fit">
              <div className="flex items-center gap-2 mb-4 pb-3 border-b border-slate-100 dark:border-white/10">
                <FileCheck2 className="w-5 h-5 text-royal-600 dark:text-royal-400" />
                <h3 className="text-base font-bold text-slate-900 dark:text-white">Post Course Assignment</h3>
              </div>

              {assignSuccess && (
                <div className="mb-3 p-3 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/60 text-xs text-emerald-800 dark:text-emerald-200 flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 flex-shrink-0" />
                  <span>Assignment saved permanently for students!</span>
                </div>
              )}

              {assignError && (
                <div className="mb-3 p-3 rounded-2xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800/60 text-xs text-rose-700 dark:text-rose-300 flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 flex-shrink-0" />
                  <span>{assignError}</span>
                </div>
              )}

              <form onSubmit={handleCreateAssignmentSubmit} className="space-y-3 text-xs">
                <select
                  value={assignCourse}
                  onChange={(e) => setAssignCourse(e.target.value)}
                  className="w-full min-h-[42px] bg-slate-100/80 dark:bg-slate-800 border border-slate-200 dark:border-white/10 rounded-2xl px-3 py-2 text-slate-900 dark:text-white"
                >
                  {courses.map((c) => (
                    <option key={c.code} value={c.code}>
                      {c.code} — {c.title}
                    </option>
                  ))}
                </select>

                <input
                  type="text"
                  value={assignTitle}
                  onChange={(e) => setAssignTitle(e.target.value)}
                  placeholder="Assignment title…"
                  required
                  className="w-full min-h-[42px] bg-slate-100/80 dark:bg-slate-800 border border-slate-200 dark:border-white/10 rounded-2xl px-3 py-2 text-slate-900 dark:text-white"
                />

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <input
                    type="datetime-local"
                    value={assignDueDate}
                    onChange={(e) => setAssignDueDate(e.target.value)}
                    className="min-h-[42px] bg-slate-100/80 dark:bg-slate-800 border border-slate-200 dark:border-white/10 rounded-2xl px-2.5 py-2 text-slate-900 dark:text-white"
                  />
                  <input
                    type="number"
                    min={5}
                    max={100}
                    value={assignMaxScore}
                    onChange={(e) => setAssignMaxScore(Number(e.target.value))}
                    placeholder="Max score"
                    className="min-h-[42px] bg-slate-100/80 dark:bg-slate-800 border border-slate-200 dark:border-white/10 rounded-2xl px-3 py-2 text-slate-900 dark:text-white"
                  />
                </div>

                <textarea
                  rows={4}
                  value={assignInstructions}
                  onChange={(e) => setAssignInstructions(e.target.value)}
                  placeholder="Assignment questions and lecturer instructions…"
                  required
                  className="w-full bg-slate-100/80 dark:bg-slate-800 border border-slate-200 dark:border-white/10 rounded-2xl p-3 text-slate-900 dark:text-white"
                />

                <button
                  type="submit"
                  disabled={assignSaving}
                  className="w-full min-h-[44px] bg-royal-600 hover:bg-royal-500 text-white font-semibold rounded-2xl flex items-center justify-center gap-2 disabled:opacity-50 ios-press"
                >
                  {assignSaving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
                  <span>{assignSaving ? 'Publishing…' : 'Publish Assignment'}</span>
                </button>
              </form>
            </div>

            <div className="lg:col-span-2 space-y-3">
            {assignments.length === 0 ? (
              <EmptyState
                icon={<FileCheck2 className="w-6 h-6" />}
                title="No assignments posted yet"
                description="Create an assignment using the form on the left to publish coursework for 100L students."
              />
            ) : (
                assignments.map((assign) => {
                  const assignSubs = submissions.filter((s) => s.assignmentId === assign.id);
                  const missingCount = Math.max(0, totalStudents - assignSubs.length);

                  return (
                    <div key={assign.id} className="ios-surface p-5 space-y-3 text-xs">
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <div className="flex flex-wrap items-center gap-2 mb-1">
                            <span className="font-bold text-royal-800 dark:text-royal-300 bg-royal-100 dark:bg-royal-950/70 px-2.5 py-0.5 rounded-lg">
                              {assign.courseCode}
                            </span>
                            <span className="text-[11px] text-slate-500 dark:text-slate-400">
                              Due {new Date(assign.dueDate).toLocaleDateString()}
                            </span>
                            {assignSubs.length > 0 ? (
                              <span className="text-[11px] font-bold text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/60 px-2 py-0.5 rounded-lg">
                                {assignSubs.length} Historical Submission{assignSubs.length === 1 ? '' : 's'} • {missingCount} Other
                              </span>
                            ) : (
                              <span className="text-[11px] font-bold text-slate-600 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 px-2 py-0.5 rounded-lg">
                                Student View-Only (Online Submission Disabled)
                              </span>
                            )}
                          </div>
                          <h4 className="text-sm font-bold text-slate-900 dark:text-white">{assign.title}</h4>
                        </div>

                        <div className="flex items-center gap-1.5 flex-shrink-0">
                          <button
                            type="button"
                            onClick={() => setViewingAssignment(assign)}
                            className="min-h-[36px] px-2.5 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 font-semibold inline-flex items-center gap-1 hover:bg-slate-200 dark:hover:bg-slate-700 ios-press"
                            title="View Assignment"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            <span className="hidden sm:inline">View</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => openAssignEditModal(assign)}
                            className="min-h-[36px] px-2.5 py-1.5 rounded-xl bg-royal-50 dark:bg-royal-950/60 border border-royal-200 dark:border-royal-800/60 text-royal-700 dark:text-royal-300 font-semibold inline-flex items-center gap-1 hover:bg-royal-100 dark:hover:bg-royal-900/60 ios-press"
                            title="Edit Assignment"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                            <span>Edit</span>
                          </button>
                          <button
                            type="button"
                            disabled={busyId === `del-assign-${assign.id}`}
                            onClick={async () => {
                              if (!window.confirm(`Delete assignment "${assign.title}"?`)) return;
                              setBusyId(`del-assign-${assign.id}`);
                              const r = await deleteAssignment(assign.id);
                              setBusyId(null);
                              if (r.success) notifyAction('success', 'Assignment deleted.');
                              else notifyAction('error', r.error || 'Could not delete assignment.');
                            }}
                            className="w-9 h-9 rounded-xl text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/50 flex items-center justify-center flex-shrink-0"
                            title="Delete Assignment"
                          >
                            {busyId === `del-assign-${assign.id}` ? (
                              <Loader2 className="w-4 h-4 animate-spin" />
                            ) : (
                              <Trash2 className="w-4 h-4" />
                            )}
                          </button>
                        </div>
                      </div>

                      <p className="bg-slate-50/90 dark:bg-slate-800/60 border border-slate-200/70 dark:border-white/10 rounded-2xl p-3 text-slate-700 dark:text-slate-300 whitespace-pre-line">
                        {assign.instructions}
                      </p>

                      {assignSubs.length > 0 && (
                        <div className="pt-2 border-t border-slate-100 dark:border-white/10 space-y-2">
                          <div className="font-bold text-[11px] text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                            Submitted Scripts ({assignSubs.length})
                          </div>
                          {assignSubs.map((sub) => {
                            const draft = gradeMap[sub.id] || {
                              grade: sub.grade !== undefined ? String(sub.grade) : '',
                              feedback: sub.feedback || '',
                            };
                            return (
                              <div
                                key={sub.id}
                                className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/70 dark:border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                              >
                                <div className="min-w-0">
                                  <div className="font-bold text-slate-900 dark:text-white">
                                    {sub.studentName} ({sub.matricNumber})
                                  </div>
                                  <div className="flex items-center gap-2 text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                                    <span className="truncate">{sub.fileName}</span>
                                    {sub.fileUrl && (
                                      <a
                                        href={resolveAuthorizedUrl(sub.fileUrl)}
                                        target="_blank"
                                        rel="noreferrer"
                                        className="text-royal-600 dark:text-royal-400 font-semibold hover:underline"
                                      >
                                        Open File
                                      </a>
                                    )}
                                  </div>
                                </div>

                                <div className="flex flex-wrap items-center gap-1.5 w-full sm:w-auto flex-shrink-0">
                                  <input
                                    type="number"
                                    min={0}
                                    max={assign.maxScore}
                                    value={draft.grade}
                                    onChange={(e) =>
                                      setGradeMap((prev) => ({
                                        ...prev,
                                        [sub.id]: { ...draft, grade: e.target.value },
                                      }))
                                    }
                                    placeholder={`/${assign.maxScore}`}
                                    className="w-16 min-h-[36px] bg-white dark:bg-slate-900 border border-slate-200 dark:border-white/10 rounded-xl px-2 text-slate-900 dark:text-white"
                                  />
                                  <input
                                    type="text"
                                    value={draft.feedback}
                                    onChange={(e) =>
                                      setGradeMap((prev) => ({
                                        ...prev,
                                        [sub.id]: { ...draft, feedback: e.target.value },
                                      }))
                                    }
                                    placeholder="Feedback"
                                    className="flex-1 sm:flex-none min-w-[100px] sm:w-28 min-h-[36px] bg-white dark:bg-slate-900 border border-slate-200 dark:border-white/10 rounded-xl px-2 text-slate-900 dark:text-white"
                                  />
                                  <button
                                    type="button"
                                    onClick={async () => {
                                      const g = Number(draft.grade);
                                      if (Number.isNaN(g)) return;
                                      const r = await gradeSubmission(sub.id, g, draft.feedback);
                                      if (r.success) notifyAction('success', `Graded ${sub.studentName}.`);
                                      else notifyAction('error', r.error || 'Failed to save grade.');
                                    }}
                                    className="min-h-[36px] px-3 rounded-xl bg-royal-600 text-white font-semibold ios-press"
                                  >
                                    Save
                                  </button>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}

      {/* TAB 6: STUDENTS MANAGEMENT */}
      {activeAdminTab === 'students' && (
        <div className="space-y-4">
          <div className="ios-surface p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                Registered 100L Students ({studentUsers.length})
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Inspect student dossiers, email verification status, payment approvals, and suspensions.
              </p>
            </div>
            <div className="relative w-full sm:w-72">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={studentSearch}
                onChange={(e) => setStudentSearch(e.target.value)}
                placeholder="Search name, matric, email…"
                className="w-full min-h-[42px] bg-slate-100/80 dark:bg-slate-800 border border-slate-200 dark:border-white/10 rounded-2xl pl-10 pr-3 py-2 text-xs text-slate-900 dark:text-white"
              />
            </div>
          </div>

          <div className="ios-surface overflow-hidden">
            {/* Mobile stacked student cards */}
            <div className="md:hidden divide-y divide-slate-100 dark:divide-white/10">
              {filteredStudents
                .filter((u) => u.role === 'student')
                .map((st) => (
                  <div key={st.id} className="p-4 space-y-2.5 text-xs">
                    <div className="min-w-0">
                      <div className="font-bold text-slate-900 dark:text-white break-words">{st.fullName}</div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400 font-mono break-all">
                        {st.matricNumber} • {st.email}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
                      {st.isEmailVerified ? (
                        <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-950/70 text-emerald-700 dark:text-emerald-300">
                          <CheckCircle2 className="w-3 h-3" /> Verified
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-amber-100 dark:bg-amber-950/70 text-amber-800 dark:text-amber-300">
                          Unverified
                        </span>
                      )}
                      <PaymentStatusBadge status={st.paymentStatus || 'UNPAID'} size="sm" />
                      {st.isBanned ? (
                        <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-rose-100 dark:bg-rose-950/70 text-rose-700 dark:text-rose-300">
                          <UserX className="w-3 h-3" /> Banned
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                          <UserCheck className="w-3 h-3" /> Active
                        </span>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5 pt-1">
                      <button
                        type="button"
                        onClick={() => setInspectingStudentId(st.id)}
                        className="min-h-[38px] px-3 py-1.5 rounded-xl bg-royal-50 dark:bg-royal-950/60 text-royal-700 dark:text-royal-300 font-semibold border border-royal-200/70 dark:border-royal-800/60 ios-press"
                      >
                        Dossier
                      </button>
                      {st.paymentStatus !== 'APPROVED' ? (
                        <button
                          type="button"
                          disabled={busyId === `access-${st.id}`}
                          onClick={() => runAccessChange(st.id, 'APPROVED')}
                          className="min-h-[38px] px-3 py-1.5 rounded-xl bg-emerald-600 text-white font-semibold ios-press"
                        >
                          Unlock
                        </button>
                      ) : (
                        <button
                          type="button"
                          disabled={busyId === `access-${st.id}`}
                          onClick={() => runAccessChange(st.id, 'UNPAID')}
                          className="min-h-[38px] px-3 py-1.5 rounded-xl bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-200 font-semibold ios-press"
                        >
                          Revoke
                        </button>
                      )}
                      {st.isBanned ? (
                        <button
                          type="button"
                          onClick={async () => {
                            const r = await unbanUser(st.id);
                            if (r.success) notifyAction('success', `${st.fullName} unbanned.`);
                            else notifyAction('error', r.error || 'Could not unban.');
                          }}
                          className="min-h-[38px] px-3 py-1.5 rounded-xl bg-emerald-100 dark:bg-emerald-950/70 text-emerald-700 dark:text-emerald-300 font-semibold ios-press"
                        >
                          Unban
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => {
                            setBanModalStudentId(st.id);
                            setBanReasonInput('');
                          }}
                          className="min-h-[38px] px-3 py-1.5 rounded-xl bg-rose-100 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 font-semibold ios-press"
                        >
                          Ban
                        </button>
                      )}
                    </div>
                  </div>
                ))}
            </div>

            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 dark:bg-slate-800/80 text-slate-500 dark:text-slate-400 uppercase font-bold text-[10px] border-b border-slate-200 dark:border-white/10">
                  <tr>
                    <th className="py-3 px-4">Student</th>
                    <th className="py-3 px-4">Email Verified</th>
                    <th className="py-3 px-4">Access</th>
                    <th className="py-3 px-4">Account</th>
                    <th className="py-3 px-4 text-right">Controls</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-white/10">
                  {filteredStudents
                    .filter((u) => u.role === 'student')
                    .map((st) => (
                      <tr key={st.id}>
                        <td className="py-3 px-4">
                          <div className="font-bold text-slate-900 dark:text-white">{st.fullName}</div>
                          <div className="text-[11px] text-slate-500 dark:text-slate-400 font-mono">
                            {st.matricNumber} • {st.email}
                          </div>
                        </td>
                        <td className="py-3 px-4">
                          {st.isEmailVerified ? (
                            <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-950/70 text-emerald-700 dark:text-emerald-300">
                              <CheckCircle2 className="w-3 h-3" /> Verified
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-amber-100 dark:bg-amber-950/70 text-amber-800 dark:text-amber-300">
                              Unverified
                            </span>
                          )}
                        </td>
                        <td className="py-3 px-4">
                          <PaymentStatusBadge status={st.paymentStatus || 'UNPAID'} size="sm" />
                        </td>
                        <td className="py-3 px-4">
                          {st.isBanned ? (
                            <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-rose-100 dark:bg-rose-950/70 text-rose-700 dark:text-rose-300">
                              <UserX className="w-3 h-3" /> Banned
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                              <UserCheck className="w-3 h-3" /> Active
                            </span>
                          )}
                        </td>
                        <td className="py-3 px-4 text-right">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => setInspectingStudentId(st.id)}
                              className="min-h-[34px] px-2.5 py-1 rounded-xl bg-royal-50 dark:bg-royal-950/60 text-royal-700 dark:text-royal-300 font-semibold border border-royal-200/70 dark:border-royal-800/60 ios-press"
                            >
                              Dossier
                            </button>
                            {st.paymentStatus !== 'APPROVED' ? (
                              <button
                                type="button"
                                disabled={busyId === `access-${st.id}`}
                                onClick={() => runAccessChange(st.id, 'APPROVED')}
                                className="min-h-[34px] px-2.5 py-1 rounded-xl bg-emerald-600 text-white font-semibold ios-press"
                              >
                                Unlock
                              </button>
                            ) : (
                              <button
                                type="button"
                                disabled={busyId === `access-${st.id}`}
                                onClick={() => runAccessChange(st.id, 'UNPAID')}
                                className="min-h-[34px] px-2.5 py-1 rounded-xl bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-200 font-semibold ios-press"
                              >
                                Revoke
                              </button>
                            )}
                            {st.isBanned ? (
                              <button
                                type="button"
                                onClick={async () => {
                                  const r = await unbanUser(st.id);
                                  if (r.success) notifyAction('success', `${st.fullName} unbanned.`);
                                  else notifyAction('error', r.error || 'Could not unban.');
                                }}
                                className="min-h-[34px] px-2.5 py-1 rounded-xl bg-emerald-100 dark:bg-emerald-950/70 text-emerald-700 dark:text-emerald-300 font-semibold ios-press"
                              >
                                Unban
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={() => {
                                  setBanModalStudentId(st.id);
                                  setBanReasonInput('');
                                }}
                                className="min-h-[34px] px-2.5 py-1 rounded-xl bg-rose-100 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 font-semibold ios-press"
                              >
                                Ban
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 7: COMPLAINTS */}
      {activeAdminTab === 'complaints' && (
        <div className="space-y-4">
          {complaints.length === 0 ? (
            <EmptyState
              icon={<HelpCircle className="w-6 h-6" />}
              title="No support tickets filed yet"
              description="Student helpdesk inquiries and payment issues will appear here for review."
            />
          ) : (
            complaints.map((c) => (
              <div key={c.id} className="ios-surface p-4 sm:p-5 space-y-3 text-xs">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 dark:border-white/10 pb-3">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2 mb-1">
                      <span className="font-bold bg-royal-100 dark:bg-royal-950/70 text-royal-800 dark:text-royal-300 px-2 py-0.5 rounded-lg">
                        {c.category}
                      </span>
                      <span className="text-slate-400">•</span>
                      <span className="text-slate-500 dark:text-slate-400 break-words">
                        {c.studentName} ({c.matricNumber})
                      </span>
                    </div>
                    <h4 className="font-bold text-sm text-slate-900 dark:text-white break-words">{c.subject}</h4>
                  </div>

                  <select
                    value={c.status}
                    onChange={async (e) => {
                      const r = await updateComplaintStatus(
                        c.id,
                        e.target.value as 'OPEN' | 'IN_PROGRESS' | 'RESOLVED'
                      );
                      if (!r.success) notifyAction('error', r.error || 'Could not update ticket.');
                    }}
                    className="min-h-[38px] bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-white/10 rounded-xl px-3 py-1.5 text-slate-800 dark:text-white"
                  >
                    <option value="OPEN">Open</option>
                    <option value="IN_PROGRESS">In Progress</option>
                    <option value="RESOLVED">Resolved</option>
                  </select>
                </div>

                <p className="p-3.5 rounded-2xl bg-slate-50/90 dark:bg-slate-800/60 text-slate-700 dark:text-slate-300">
                  {c.message}
                </p>

                {c.responses && c.responses.length > 0 && (
                  <div className="space-y-2">
                    {c.responses.map((r) => (
                      <div
                        key={r.id}
                        className="p-3 rounded-2xl bg-royal-50/70 dark:bg-royal-950/40 border border-royal-100 dark:border-royal-800/50"
                      >
                        <div className="font-bold text-royal-900 dark:text-royal-200 mb-0.5">{r.responderName}</div>
                        <p className="text-slate-700 dark:text-slate-300">{r.message}</p>
                      </div>
                    ))}
                  </div>
                )}

                <div className="flex flex-col sm:flex-row gap-2">
                  <input
                    type="text"
                    value={complaintReplyMap[c.id] || ''}
                    onChange={(e) =>
                      setComplaintReplyMap((prev) => ({ ...prev, [c.id]: e.target.value }))
                    }
                    placeholder="Write official reply…"
                    className="flex-1 min-w-0 min-h-[40px] bg-slate-100/80 dark:bg-slate-800 border border-slate-200 dark:border-white/10 rounded-2xl px-3.5 text-slate-900 dark:text-white"
                  />
                  <button
                    type="button"
                    disabled={draftingTicketId === c.id}
                    onClick={() => handleAiDraftTicketReply(c)}
                    className="min-h-[40px] px-3.5 rounded-2xl bg-indigo-50 dark:bg-indigo-950/60 border border-indigo-200 dark:border-indigo-800/60 text-indigo-700 dark:text-indigo-300 font-semibold inline-flex items-center justify-center gap-1.5 disabled:opacity-50 ios-press"
                  >
                    {draftingTicketId === c.id ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Sparkles className="w-3.5 h-3.5" />
                    )}
                    <span>AI Draft</span>
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      const txt = complaintReplyMap[c.id]?.trim();
                      if (!txt) return;
                      const r = await replyComplaint(c.id, txt);
                      if (r.success) {
                        setComplaintReplyMap((prev) => ({ ...prev, [c.id]: '' }));
                        notifyAction('success', 'Reply posted.');
                      } else {
                        notifyAction('error', r.error || 'Could not post reply.');
                      }
                    }}
                    className="min-h-[40px] px-4 rounded-2xl bg-royal-600 text-white font-semibold ios-press"
                  >
                    Send
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* TAB 8: COURSE REP PROFILE & PICTURE UPLOAD */}
      {activeAdminTab === 'rep' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="ios-surface p-4 sm:p-6">
            <h3 className="text-base font-bold text-slate-900 dark:text-white mb-1">
              Update Course Representative Profile
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
              Photo uploads to dedicated Course Rep storage bucket before updating database. Existing photo stays safe on error.
            </p>

            {repSaved && (
              <div className="mb-4 p-3 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/60 text-xs text-emerald-800 dark:text-emerald-200 flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 flex-shrink-0" />
                <span>Course Representative profile and photo saved!</span>
              </div>
            )}

            {repSaveError && (
              <div className="mb-4 p-3 rounded-2xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800/60 text-xs text-rose-700 dark:text-rose-300 flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 flex-shrink-0 mt-0.5" />
                <span>{repSaveError}</span>
              </div>
            )}

            <form onSubmit={handleSaveCourseRep} className="space-y-3.5 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">Full Name</label>
                <input
                  type="text"
                  value={repName}
                  onChange={(e) => setRepName(e.target.value)}
                  required
                  className="w-full min-h-[42px] bg-slate-100/80 dark:bg-slate-800 border border-slate-200 dark:border-white/10 rounded-2xl px-3.5 py-2 text-slate-900 dark:text-white"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">Phone Number</label>
                <input
                  type="text"
                  value={repPhone}
                  onChange={(e) => setRepPhone(e.target.value)}
                  required
                  className="w-full min-h-[42px] bg-slate-100/80 dark:bg-slate-800 border border-slate-200 dark:border-white/10 rounded-2xl px-3.5 py-2 text-slate-900 dark:text-white"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">Email Address</label>
                <input
                  type="email"
                  value={repEmail}
                  onChange={(e) => setRepEmail(e.target.value)}
                  required
                  className="w-full min-h-[42px] bg-slate-100/80 dark:bg-slate-800 border border-slate-200 dark:border-white/10 rounded-2xl px-3.5 py-2 text-slate-900 dark:text-white"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Course Representative Picture
                </label>
                {repPhotoFileError && (
                  <div className="mb-2 p-2.5 rounded-xl bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 text-[11px] flex items-center gap-1.5">
                    <AlertTriangle className="w-3.5 h-3.5 flex-shrink-0" />
                    <span>{repPhotoFileError}</span>
                  </div>
                )}
                <div className="flex flex-col sm:flex-row sm:items-center gap-3 p-3 bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-white/10 rounded-2xl">
                  <div className="w-16 h-16 rounded-2xl bg-royal-600 overflow-hidden border border-white/20 flex-shrink-0">
                    {repPreviewSrc ? (
                      <img src={repPreviewSrc} alt="Rep Preview" className="w-full h-full object-cover" />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-white">
                        <Camera className="w-6 h-6" />
                      </div>
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <label className="cursor-pointer inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-royal-600 hover:bg-royal-500 text-white font-semibold transition ios-press">
                      <Upload className="w-3.5 h-3.5" />
                      <span>{pendingRepPhoto ? 'Photo Ready' : 'Choose Picture'}</span>
                      <input
                        type="file"
                        accept="image/*"
                        onChange={handleRepPhotoFileChange}
                        className="hidden"
                      />
                    </label>
                    <p className="text-[10px] text-slate-400 mt-1 truncate">
                      {pendingRepPhoto ? pendingRepPhoto.fileName : 'PNG, JPG, WEBP up to 3MB'}
                    </p>
                  </div>
                </div>
              </div>

              <button
                type="submit"
                disabled={repSaving}
                className="w-full min-h-[44px] bg-royal-600 hover:bg-royal-500 text-white font-semibold py-2.5 px-4 rounded-2xl shadow-sm transition flex items-center justify-center gap-1.5 disabled:opacity-50 ios-press"
              >
                {repSaving && <Loader2 className="w-4 h-4 animate-spin" />}
                <span>{repSaving ? 'Uploading & Saving…' : 'Save Representative Info'}</span>
              </button>
            </form>
          </div>

          <div>
            <div className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-widest mb-2.5 px-1">
              Live Card Preview
            </div>
            <CourseRepCard rep={courseRep} />
          </div>
        </div>
      )}

      {/* TAB 9: AI & BREVO EMAIL CONFIG */}
      {activeAdminTab === 'email' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="ios-surface p-4 sm:p-6 space-y-4 h-fit">
              <div className="flex items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <Mail className="w-5 h-5 text-royal-600 dark:text-royal-400" />
                  <h3 className="text-base font-bold text-slate-900 dark:text-white">Brevo Email OTP</h3>
                </div>
                <span
                  className={`text-[10px] font-bold px-2.5 py-0.5 rounded-full border ${
                    brevoConfiguredOnServer
                      ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800/60'
                      : 'bg-amber-50 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 border-amber-200 dark:border-amber-800/60'
                  }`}
                >
                  {brevoConfiguredOnServer ? 'Active' : 'Key Missing'}
                </span>
              </div>

              {testEmailStatus && (
                <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-white/10 text-xs text-slate-800 dark:text-slate-200">
                  {testEmailStatus}
                </div>
              )}

              <form onSubmit={handleSaveEmailConfig} className="space-y-3 text-xs">
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Brevo API Key (xkeysib-...)
                  </label>
                  <input
                    type="password"
                    value={apiKeyInput}
                    onChange={(e) => setApiKeyInput(e.target.value)}
                    placeholder="xkeysib-..."
                    className="w-full min-h-[42px] bg-slate-100/80 dark:bg-slate-800 border border-slate-200 dark:border-white/10 rounded-2xl px-3 py-2 font-mono text-slate-900 dark:text-white"
                  />
                </div>
                <button
                  type="submit"
                  className="w-full min-h-[42px] bg-slate-900 dark:bg-slate-700 hover:bg-slate-800 text-white font-semibold rounded-2xl transition ios-press"
                >
                  Save Brevo Key on Server
                </button>
              </form>

              <button
                type="button"
                onClick={handleSendTestEmail}
                disabled={testEmailLoading}
                className="w-full min-h-[42px] bg-royal-600 hover:bg-royal-500 text-white font-semibold rounded-2xl text-xs flex items-center justify-center gap-2 disabled:opacity-50 ios-press"
              >
                {testEmailLoading ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
                <span>Send Test OTP Email</span>
              </button>
            </div>

            <div className="lg:col-span-2 ios-surface p-4 sm:p-6 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-base font-bold text-slate-900 dark:text-white">OTP Dispatch History</h3>
                <span className="text-xs font-bold text-royal-700 dark:text-royal-300 bg-royal-50 dark:bg-royal-950/60 px-3 py-1 rounded-full">
                  {emailLogs.length} Logs
                </span>
              </div>

              {emailLogs.length === 0 ? (
                <p className="text-xs text-slate-400 text-center py-8">No OTP email dispatches recorded yet.</p>
              ) : (
                <>
                  <div className="md:hidden space-y-2.5">
                    {emailLogs.map((log) => (
                      <div
                        key={log.id}
                        className="p-3 rounded-2xl bg-slate-50/90 dark:bg-slate-800/60 border border-slate-200/70 dark:border-white/10 text-xs space-y-1"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-semibold text-slate-900 dark:text-white break-all">{log.to}</span>
                          <span className="font-bold text-emerald-600 dark:text-emerald-400 flex-shrink-0">{log.status}</span>
                        </div>
                        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400">
                          <span className="font-mono">{log.type} • {log.provider}</span>
                          <span className="font-mono">{new Date(log.timestamp).toLocaleTimeString()}</span>
                        </div>
                      </div>
                    ))}
                  </div>

                  <div className="hidden md:block overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-slate-50 dark:bg-slate-800/80 text-slate-500 dark:text-slate-400 uppercase font-bold text-[10px]">
                        <tr>
                          <th className="py-2.5 px-3">Recipient</th>
                          <th className="py-2.5 px-3">Type</th>
                          <th className="py-2.5 px-3">Provider</th>
                          <th className="py-2.5 px-3">Status</th>
                          <th className="py-2.5 px-3 text-right">Time</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-white/10">
                        {emailLogs.map((log) => (
                          <tr key={log.id}>
                            <td className="py-2.5 px-3 font-semibold text-slate-900 dark:text-white">{log.to}</td>
                            <td className="py-2.5 px-3 font-mono text-[11px]">{log.type}</td>
                            <td className="py-2.5 px-3 text-slate-500 dark:text-slate-400">{log.provider}</td>
                            <td className="py-2.5 px-3 font-bold text-emerald-600 dark:text-emerald-400">{log.status}</td>
                            <td className="py-2.5 px-3 text-right font-mono text-[11px] text-slate-400">
                              {new Date(log.timestamp).toLocaleTimeString()}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </>
              )}
            </div>
          </div>

          {/* Gemini AI Engine */}
          <div className="ios-surface p-4 sm:p-6 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-amber-500 to-royal-600 text-white flex items-center justify-center">
                  <Sparkles className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2 flex-wrap">
                    <span>Google Gemini AI Engine</span>
                    <span
                      className={`text-[10px] font-bold px-2.5 py-0.5 rounded-full border ${
                        aiServerStatus?.configured
                          ? 'text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/60 border-emerald-200 dark:border-emerald-800/60'
                          : 'text-amber-800 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/60 border-amber-200 dark:border-amber-800/60'
                      }`}
                    >
                      {aiServerStatus?.configured ? `Active (${aiServerStatus.model || 'gemini-3.1-flash-lite'})` : 'Key Required'}
                    </span>
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Native server-side Gemini function calling for real CRUD & database analytics.
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleTestAiConnection}
                  disabled={aiTestLoading}
                  className="min-h-[40px] px-4 py-2 rounded-2xl bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-white font-bold text-xs flex items-center gap-1.5 ios-press"
                >
                  {aiTestLoading ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Activity className="w-3.5 h-3.5 text-royal-600" />}
                  <span>Test Engine</span>
                </button>
                <button
                  type="button"
                  onClick={onOpenAi}
                  className="min-h-[40px] px-4 py-2 rounded-2xl bg-royal-600 text-white font-bold text-xs flex items-center gap-1.5 ios-press"
                >
                  <Bot className="w-4 h-4" />
                  <span>Open Agent</span>
                </button>
              </div>
            </div>

            {geminiKeySaved && (
              <div className="p-3 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-200 text-xs">
                Gemini API Key securely saved on server.
              </div>
            )}
            {aiTestResult && (
              <div className="p-3 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-200 text-xs">
                {aiTestResult}
              </div>
            )}
            {geminiError && (
              <div className="p-3 rounded-2xl bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 text-xs">
                {geminiError}
              </div>
            )}

            <form onSubmit={handleSaveGeminiKey} className="flex flex-col sm:flex-row gap-2 text-xs">
              <input
                type="password"
                value={geminiKeyInput}
                onChange={(e) => setGeminiKeyInput(e.target.value)}
                placeholder="Paste Google AI Studio key (AIza...)"
                className="flex-1 min-h-[42px] bg-slate-100/80 dark:bg-slate-800 border border-slate-200 dark:border-white/10 rounded-2xl px-3.5 py-2 font-mono text-slate-900 dark:text-white"
              />
              <button
                type="submit"
                className="min-h-[42px] px-5 py-2 rounded-2xl bg-navy-900 dark:bg-slate-700 text-white font-bold ios-press"
              >
                Save Key to Server
              </button>
            </form>
          </div>
        </div>
      )}

      {/* TAB: SCHEDULED ANNOUNCEMENTS */}
      {activeAdminTab === 'scheduled' && (
        <div className="space-y-5">
          <div className="ios-surface p-4 sm:p-6 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-white">Scheduled Announcements</h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Announcements publish automatically in West Africa Time (WAT, UTC+1). Students cannot see them before publication.
                </p>
              </div>
              <button
                type="button"
                onClick={loadScheduledAnnouncements}
                disabled={scheduledLoading}
                className="min-h-[40px] inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-semibold transition"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${scheduledLoading ? 'animate-spin' : ''}`} />
                <span>Refresh</span>
              </button>
            </div>

            {scheduledError && (
              <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800/60 text-xs text-rose-700 dark:text-rose-300">
                {scheduledError}
              </div>
            )}

            {scheduledLoading && scheduledList.length === 0 ? (
              <div className="py-12 flex items-center justify-center gap-2 text-xs text-slate-500">
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Loading scheduled announcements…</span>
              </div>
            ) : scheduledList.length === 0 ? (
              <EmptyState
                icon={<Calendar className="w-6 h-6" />}
                title="No scheduled announcements yet"
                description="Use the Overview tab announcement box and select Schedule for Later to queue an automatic post in WAT (UTC+1)."
              />
            ) : (
              <div className="space-y-3 text-xs">
                {scheduledList.map((s) => {
                  const statusTone =
                    s.status === 'PUBLISHED'
                      ? 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300'
                      : s.status === 'SCHEDULED'
                        ? 'bg-royal-100 dark:bg-royal-950/60 text-royal-800 dark:text-royal-300'
                        : s.status === 'CANCELLED'
                          ? 'bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-400'
                          : s.status === 'FAILED'
                            ? 'bg-rose-100 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300'
                            : 'bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300';
                  return (
                    <div key={s.id} className="p-4 rounded-2xl bg-slate-50/90 dark:bg-slate-800/55 border border-slate-200/70 dark:border-white/10 space-y-2.5">
                      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2">
                        <div className="min-w-0 space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-md ${statusTone}`}>
                              {s.status}
                            </span>
                            {s.priority === 'URGENT' && (
                              <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-rose-100 dark:bg-rose-950/70 text-rose-700 dark:text-rose-300">
                                URGENT
                              </span>
                            )}
                            <span className="font-mono text-[11px] font-semibold text-royal-700 dark:text-royal-300">
                              {s.scheduledForWat}
                            </span>
                          </div>
                          <h4 className="text-sm font-bold text-slate-900 dark:text-white break-words">{s.title}</h4>
                          <p className="text-slate-600 dark:text-slate-300 line-clamp-2 break-words">{s.content}</p>
                          <div className="text-[10px] text-slate-500 dark:text-slate-400">
                            Created by {s.createdBy}
                            {s.lastEditedBy ? ` • Edited by ${s.lastEditedBy}` : ''}
                            {s.cancelledBy ? ` • Cancelled by ${s.cancelledBy}` : ''}
                          </div>
                        </div>
                        <div className="flex flex-wrap gap-1.5 flex-shrink-0">
                          {s.status !== 'PUBLISHED' && (
                            <button
                              type="button"
                              onClick={() => {
                                setEditingSched(s);
                                setEditSchedTitle(s.title);
                                setEditSchedContent(s.content);
                                setEditSchedPriority(s.priority);
                                setEditSchedAt(toWatInputValue(s.scheduledForUtc));
                              }}
                              className="min-h-[34px] px-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-white/10 font-semibold hover:border-royal-500"
                            >
                              Edit / Reschedule
                            </button>
                          )}
                          {s.status === 'SCHEDULED' && (
                            <button
                              type="button"
                              onClick={async () => {
                                const r = await ApiSync.cancelScheduledAnnouncement(s.id, s.version);
                                if (r.success) {
                                  notifyAction('success', 'Scheduled announcement cancelled.');
                                  loadScheduledAnnouncements();
                                } else {
                                  notifyAction('error', r.error || 'Could not cancel announcement.');
                                }
                              }}
                              className="min-h-[34px] px-3 rounded-xl bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 font-semibold"
                            >
                              Cancel
                            </button>
                          )}
                          {s.status !== 'PUBLISHED' && (
                            <button
                              type="button"
                              onClick={async () => {
                                const r = await ApiSync.deleteScheduledAnnouncement(s.id);
                                if (r.success) {
                                  notifyAction('success', 'Scheduled draft removed.');
                                  loadScheduledAnnouncements();
                                } else {
                                  notifyAction('error', r.error || 'Could not delete.');
                                }
                              }}
                              className="min-h-[34px] px-2.5 rounded-xl bg-rose-100 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300"
                              title="Delete"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <IosModalSheet
            isOpen={Boolean(editingSched)}
            onClose={() => setEditingSched(null)}
            title="Edit / Reschedule Announcement"
            subtitle="Changes sync across administrators (WAT / UTC+1)"
            icon={<Calendar className="w-4 h-4" />}
          >
            {editingSched && (
              <form
                className="space-y-3 text-xs"
                onSubmit={async (e) => {
                  e.preventDefault();
                  setEditSchedSaving(true);
                  const r = await ApiSync.updateScheduledAnnouncement({
                    id: editingSched.id,
                    title: editSchedTitle.trim(),
                    content: editSchedContent.trim(),
                    priority: editSchedPriority,
                    scheduledFor: editSchedAt,
                    status: 'SCHEDULED',
                    expectedVersion: editingSched.version,
                  });
                  setEditSchedSaving(false);
                  if (r.success) {
                    notifyAction('success', 'Scheduled announcement updated.');
                    setEditingSched(null);
                    loadScheduledAnnouncements();
                  } else {
                    notifyAction('error', r.error || 'Update failed.');
                  }
                }}
              >
                <input
                  type="text"
                  value={editSchedTitle}
                  onChange={(e) => setEditSchedTitle(e.target.value)}
                  required
                  className="w-full min-h-[42px] bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-white/10 rounded-xl px-3 py-2 text-slate-900 dark:text-white"
                />
                <select
                  value={editSchedPriority}
                  onChange={(e) => setEditSchedPriority(e.target.value as 'NORMAL' | 'URGENT')}
                  className="w-full min-h-[42px] bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-white/10 rounded-xl px-3 py-2 text-slate-900 dark:text-white"
                >
                  <option value="NORMAL">Normal</option>
                  <option value="URGENT">Urgent</option>
                </select>
                <textarea
                  rows={4}
                  value={editSchedContent}
                  onChange={(e) => setEditSchedContent(e.target.value)}
                  required
                  className="w-full bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-white/10 rounded-xl p-3 text-slate-900 dark:text-white"
                />
                <input
                  type="datetime-local"
                  value={editSchedAt}
                  onChange={(e) => setEditSchedAt(e.target.value)}
                  required
                  className="w-full min-h-[42px] bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-white/10 rounded-xl px-3 py-2 text-slate-900 dark:text-white"
                />
                {editSchedAt && (
                  <p className="text-[11px] text-royal-600 dark:text-royal-300">
                    New publication time: <strong>{previewWatLabel(editSchedAt)}</strong>
                  </p>
                )}
                <button
                  type="submit"
                  disabled={editSchedSaving}
                  className="w-full min-h-[44px] rounded-xl bg-royal-600 hover:bg-royal-500 text-white font-semibold disabled:opacity-60"
                >
                  {editSchedSaving ? 'Saving…' : 'Save Changes'}
                </button>
              </form>
            )}
          </IosModalSheet>
        </div>
      )}

      {/* TAB: ADMINISTRATOR MANAGEMENT (SUPER ADMIN ONLY) */}
      {activeAdminTab === 'admins' && isSuperAdmin && (
        <div className="space-y-5">
          <div className="ios-surface p-4 sm:p-6 space-y-4">
            <div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white">Administrator Team (Super Admin Controls)</h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Promote trusted students to delegated administrators with specific permissions. Revoking access only removes admin privileges — their student account, matric number, and payment history stay intact.
              </p>
            </div>

            {adminsError && (
              <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800/60 text-xs text-rose-700 dark:text-rose-300">
                {adminsError}
              </div>
            )}

            {/* Appoint Student Form */}
            <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/70 dark:border-white/10 space-y-3 text-xs">
              <div className="font-bold text-slate-900 dark:text-white">Appoint Existing Student as Administrator</div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                <input
                  type="text"
                  value={newAdminSearch}
                  onChange={(e) => setNewAdminSearch(e.target.value)}
                  placeholder="Filter students by name, email, or matric…"
                  className="min-h-[40px] bg-white dark:bg-slate-900 border border-slate-200 dark:border-white/10 rounded-xl px-3 py-2 text-slate-900 dark:text-white"
                />
                <select
                  value={selectedStudentForAdmin}
                  onChange={(e) => setSelectedStudentForAdmin(e.target.value)}
                  className="min-h-[40px] bg-white dark:bg-slate-900 border border-slate-200 dark:border-white/10 rounded-xl px-3 py-2 text-slate-900 dark:text-white"
                >
                  <option value="">Select student account…</option>
                  {registeredUsers
                    .filter((u) => u.email?.toLowerCase() !== 'divineinyang636@gmail.com')
                    .filter((u) => {
                      const q = newAdminSearch.trim().toLowerCase();
                      if (!q) return true;
                      return `${u.fullName} ${u.email} ${u.matricNumber}`.toLowerCase().includes(q);
                    })
                    .map((u) => (
                      <option key={u.id} value={u.email}>
                        {u.fullName} ({u.matricNumber || u.email})
                      </option>
                    ))}
                </select>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
                {ALL_PERM_OPTIONS.map((p) => {
                  const checked = newAdminPerms.includes(p.id);
                  return (
                    <label key={p.id} className="flex items-center gap-2 p-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-white/10 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() =>
                          setNewAdminPerms((prev) =>
                            prev.includes(p.id) ? prev.filter((x) => x !== p.id) : [...prev, p.id]
                          )
                        }
                      />
                      <span className="text-[11px] font-medium text-slate-700 dark:text-slate-200">{p.label}</span>
                    </label>
                  );
                })}
              </div>
              <button
                type="button"
                disabled={adminActionBusy || !selectedStudentForAdmin || newAdminPerms.length === 0}
                onClick={async () => {
                  setAdminActionBusy(true);
                  const res = await ApiSync.addAdmin({ email: selectedStudentForAdmin, permissions: newAdminPerms });
                  setAdminActionBusy(false);
                  if (res.success) {
                    setAdminRecords(Array.isArray(res.admins) ? res.admins : []);
                    setSelectedStudentForAdmin('');
                    notifyAction('success', 'Administrator appointed with selected permissions.');
                  } else {
                    notifyAction('error', res.error || 'Could not appoint administrator.');
                  }
                }}
                className="min-h-[40px] px-4 rounded-xl bg-royal-600 hover:bg-royal-500 text-white font-semibold disabled:opacity-50"
              >
                {adminActionBusy ? 'Saving…' : 'Appoint Administrator'}
              </button>
            </div>

            {/* Roster */}
            <div className="space-y-2.5 text-xs">
              {adminsLoading && adminRecords.length === 0 ? (
                <div className="py-8 text-center text-slate-500">Loading administrator roster…</div>
              ) : (
                adminRecords.map((adm) => (
                  <div
                    key={adm.email}
                    className="p-4 rounded-2xl bg-slate-50/90 dark:bg-slate-800/55 border border-slate-200/70 dark:border-white/10 flex flex-col sm:flex-row sm:items-start justify-between gap-3"
                  >
                    <div className="min-w-0 space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-bold text-sm text-slate-900 dark:text-white">{adm.fullName}</span>
                        <span className={`text-[10px] font-bold px-2 py-0.5 rounded-md ${adm.role === 'SUPER_ADMIN' ? 'bg-royal-600 text-white' : adm.status === 'ACTIVE' ? 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300' : 'bg-slate-200 dark:bg-slate-700 text-slate-600 dark:text-slate-300'}`}>
                          {adm.role === 'SUPER_ADMIN' ? 'SUPER ADMIN' : adm.status}
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400 break-all">
                        {adm.email}
                        {adm.lastActiveAt ? ` • Last active ${new Date(adm.lastActiveAt).toLocaleString()}` : ''}
                      </div>
                      <div className="flex flex-wrap gap-1.5 pt-1">
                        {adm.permissions.length === 0 ? (
                          <span className="text-[10px] text-slate-400">No active permissions</span>
                        ) : (
                          adm.permissions.map((perm) => (
                            <span key={perm} className="text-[10px] font-semibold px-2 py-0.5 rounded-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-white/10 text-slate-700 dark:text-slate-200">
                              {ALL_PERM_OPTIONS.find((o) => o.id === perm)?.label || perm}
                            </span>
                          ))
                        )}
                      </div>
                    </div>
                    {adm.role !== 'SUPER_ADMIN' && (
                      <div className="flex flex-wrap gap-1.5 flex-shrink-0">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingAdminEmail(adm.email);
                            setEditingAdminPerms(adm.permissions || []);
                          }}
                          className="min-h-[34px] px-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-white/10 font-semibold"
                        >
                          Edit Permissions
                        </button>
                        {adm.status === 'ACTIVE' && (
                          <button
                            type="button"
                            onClick={async () => {
                              const r = await ApiSync.revokeAdmin(adm.email);
                              if (r.success) {
                                setAdminRecords(Array.isArray(r.admins) ? r.admins : []);
                                notifyAction('success', `Admin access revoked for ${adm.email}. Student account preserved.`);
                              } else {
                                notifyAction('error', r.error || 'Could not revoke access.');
                              }
                            }}
                            className="min-h-[34px] px-3 rounded-xl bg-rose-100 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 font-semibold"
                          >
                            Revoke Access
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                ))
              )}
            </div>
          </div>

          <IosModalSheet
            isOpen={Boolean(editingAdminEmail)}
            onClose={() => setEditingAdminEmail(null)}
            title="Edit Administrator Permissions"
            subtitle={editingAdminEmail || ''}
            icon={<ShieldCheck className="w-4 h-4" />}
          >
            <div className="space-y-3 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {ALL_PERM_OPTIONS.map((p) => (
                  <label key={p.id} className="flex items-center gap-2 p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-white/10 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={editingAdminPerms.includes(p.id)}
                      onChange={() =>
                        setEditingAdminPerms((prev) =>
                          prev.includes(p.id) ? prev.filter((x) => x !== p.id) : [...prev, p.id]
                        )
                      }
                    />
                    <span className="font-medium text-slate-800 dark:text-slate-100">{p.label}</span>
                  </label>
                ))}
              </div>
              <button
                type="button"
                disabled={editingAdminPerms.length === 0}
                onClick={async () => {
                  if (!editingAdminEmail) return;
                  const r = await ApiSync.updateAdminPermissions({ email: editingAdminEmail, permissions: editingAdminPerms });
                  if (r.success) {
                    setAdminRecords(Array.isArray(r.admins) ? r.admins : []);
                    setEditingAdminEmail(null);
                    notifyAction('success', 'Administrator permissions updated.');
                  } else {
                    notifyAction('error', r.error || 'Could not update permissions.');
                  }
                }}
                className="w-full min-h-[42px] rounded-xl bg-royal-600 hover:bg-royal-500 text-white font-semibold disabled:opacity-50"
              >
                Save Permissions
              </button>
            </div>
          </IosModalSheet>
        </div>
      )}

      {/* TAB: ACTIVITY MONITOR */}
      {activeAdminTab === 'activity' && (
        <div className="space-y-5">
          {/* Summary Stats */}
          <div className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-3">
            <div className="ios-surface p-4 space-y-1">
              <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Total Events
              </div>
              <div className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white tabular-nums">
                {activitySummary?.totalEvents ?? 0}
              </div>
            </div>
            <div className="ios-surface p-4 space-y-1">
              <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Active Students (24h)
              </div>
              <div className="text-xl sm:text-2xl font-black text-emerald-600 dark:text-emerald-400 tabular-nums">
                {activitySummary?.activeStudents24h ?? 0}
              </div>
            </div>
            <div className="ios-surface p-4 space-y-1">
              <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Logins Today
              </div>
              <div className="text-xl sm:text-2xl font-black text-royal-600 dark:text-royal-400 tabular-nums">
                {activitySummary?.loginsToday ?? 0}
              </div>
            </div>
            <div className="ios-surface p-4 space-y-1">
              <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Security Alerts
              </div>
              <div className="text-xl sm:text-2xl font-black text-amber-600 dark:text-amber-400 tabular-nums">
                {activitySummary?.securityAlerts ?? 0}
              </div>
            </div>
            <div className="ios-surface p-4 space-y-1">
              <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Failed Logins Today
              </div>
              <div className="text-xl sm:text-2xl font-black text-rose-600 dark:text-rose-400 tabular-nums">
                {activitySummary?.failedLoginsToday ?? 0}
              </div>
            </div>
            <div className="ios-surface p-4 space-y-1">
              <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Note Accesses
              </div>
              <div className="text-xl sm:text-2xl font-black text-indigo-600 dark:text-indigo-400 tabular-nums">
                {activitySummary?.noteAccessCount ?? 0}
              </div>
            </div>
          </div>

          <div className="ios-surface p-4 sm:p-6 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  Activity Monitoring Timeline
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Server-side trace of student logins, logouts, security events, device checks, note downloads, and profile updates.
                </p>
              </div>
              <button
                type="button"
                onClick={() => loadActivityLogs(activityPage)}
                disabled={activityLoading}
                className="min-h-[40px] inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-semibold transition disabled:opacity-60"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${activityLoading ? 'animate-spin' : ''}`} />
                <span>Refresh</span>
              </button>
            </div>

            {/* Filters */}
            <div className="grid grid-cols-1 md:grid-cols-12 gap-2.5">
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  setActivityPage(1);
                  loadActivityLogs(1);
                }}
                className="md:col-span-5 flex gap-2"
              >
                <div className="relative flex-1">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={activitySearch}
                    onChange={(e) => setActivitySearch(e.target.value)}
                    placeholder="Search student, matric, email, or event..."
                    className="w-full min-h-[40px] pl-9 pr-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-white/10 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-royal-500/40"
                  />
                </div>
                <button
                  type="submit"
                  className="min-h-[40px] px-3.5 rounded-xl bg-royal-600 hover:bg-royal-500 text-white text-xs font-semibold transition"
                >
                  Search
                </button>
              </form>

              <select
                value={activityCategory}
                onChange={(e) => {
                  setActivityPage(1);
                  setActivityCategory(e.target.value);
                }}
                className="md:col-span-4 min-h-[40px] px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-white/10 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-royal-500/40"
              >
                <option value="ALL">All Categories</option>
                <option value="LOGIN">Logins</option>
                <option value="LOGOUT">Logouts</option>
                <option value="FAILED_LOGIN">Failed Logins</option>
                <option value="REGISTRATION">Registrations</option>
                <option value="SECURITY">Security & Devices</option>
                <option value="PROFILE">Profile Updates</option>
                <option value="MATRIC">Matric Changes</option>
                <option value="NOTES">Notes Access & Downloads</option>
                <option value="PAYMENTS">Payments & Approvals</option>
                <option value="SYSTEM">System</option>
              </select>

              <select
                value={activityDateFilter}
                onChange={(e) => {
                  setActivityPage(1);
                  setActivityDateFilter(e.target.value);
                }}
                className="md:col-span-3 min-h-[40px] px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-white/10 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-royal-500/40"
              >
                <option value="ALL">All Time</option>
                <option value="TODAY">Today</option>
                <option value="7D">Last 7 Days</option>
                <option value="30D">Last 30 Days</option>
              </select>
            </div>

            {activityError && (
              <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800/60 text-rose-700 dark:text-rose-300 text-xs flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 flex-shrink-0" />
                <span>{activityError}</span>
              </div>
            )}

            {/* Timeline */}
            <div className="space-y-2 text-xs">
              {activityLoading && activityLogs.length === 0 ? (
                <div className="py-12 flex items-center justify-center gap-2 text-slate-500 dark:text-slate-400">
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Loading activity logs...</span>
                </div>
              ) : activityLogs.length === 0 ? (
                <EmptyState
                  icon={<Activity className="w-6 h-6" />}
                  title="No matching activity logs"
                  description="Try adjusting your search query, category filter, or date range."
                />
              ) : (
                activityLogs.map((entry) => {
                  const severityClass =
                    entry.severity === 'security'
                      ? 'bg-rose-100 dark:bg-rose-950/70 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-800/60'
                      : entry.severity === 'warning'
                        ? 'bg-amber-100 dark:bg-amber-950/70 text-amber-800 dark:text-amber-300 border-amber-200 dark:border-amber-800/60'
                        : 'bg-slate-100 dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-white/10';
                  return (
                    <div
                      key={entry.id}
                      className="p-3.5 bg-slate-50/90 dark:bg-slate-800/55 border border-slate-200/70 dark:border-white/10 rounded-2xl flex flex-col sm:flex-row sm:items-start justify-between gap-2 sm:gap-4"
                    >
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-md border ${severityClass}`}>
                            {entry.category}
                          </span>
                          <span className="font-mono text-[11px] font-bold text-slate-800 dark:text-slate-100">
                            {entry.type}
                          </span>
                          {entry.matricNumber && (
                            <span className="font-mono text-[10px] px-2 py-0.5 rounded-md bg-royal-50 dark:bg-royal-950/60 text-royal-700 dark:text-royal-300 border border-royal-200/60 dark:border-royal-800/50">
                              {entry.matricNumber}
                            </span>
                          )}
                        </div>
                        <div className="text-slate-700 dark:text-slate-200 font-medium break-words">
                          {entry.actorName || 'System'}
                          {entry.actorEmail ? (
                            <span className="text-slate-400 font-normal"> ({entry.actorEmail})</span>
                          ) : null}
                        </div>
                        <p className="text-slate-600 dark:text-slate-300 break-words leading-relaxed">
                          {entry.summary}
                        </p>
                      </div>
                      <span className="text-[10px] text-slate-400 whitespace-nowrap flex-shrink-0 font-mono">
                        {new Date(entry.timestamp).toLocaleString()}
                      </span>
                    </div>
                  );
                })
              )}
            </div>

            {/* Pagination */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pt-3 border-t border-slate-100 dark:border-white/10 text-xs text-slate-500 dark:text-slate-400">
              <span>
                Showing {activityLogs.length} of {activityTotalFiltered} event{activityTotalFiltered === 1 ? '' : 's'}
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={activityPage <= 1 || activityLoading}
                  onClick={() => setActivityPage((p) => Math.max(1, p - 1))}
                  className="min-h-[36px] px-3 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 font-semibold disabled:opacity-40"
                >
                  Previous
                </button>
                <span className="font-mono text-[11px]">
                  Page {activityPage} / {activityTotalPages}
                </span>
                <button
                  type="button"
                  disabled={activityPage >= activityTotalPages || activityLoading}
                  onClick={() => setActivityPage((p) => Math.min(activityTotalPages, p + 1))}
                  className="min-h-[36px] px-3 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 font-semibold disabled:opacity-40"
                >
                  Next
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 10: AUDIT LOGS */}
      {activeAdminTab === 'audit' && (
        <div className="ios-surface p-4 sm:p-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white">Administrative Audit Logs</h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Immutable trace of admin updates, uploads, AI actions, and approvals.
              </p>
            </div>
            <button
              onClick={() => {
                const exportPayload = {
                  exportedAt: new Date().toISOString(),
                  courses,
                  notes,
                  timetable,
                  venues,
                  assignments,
                  announcements,
                  auditLogs,
                };
                const dataStr =
                  'data:text/json;charset=utf-8,' +
                  encodeURIComponent(JSON.stringify(exportPayload, null, 2));
                const dlAnchor = document.createElement('a');
                dlAnchor.setAttribute('href', dataStr);
                dlAnchor.setAttribute('download', 'unical_cs_hub_sanitized_backup.json');
                dlAnchor.click();
              }}
              className="min-h-[40px] inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-2xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-semibold ios-press"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export Hub JSON</span>
            </button>
          </div>

          <div className="space-y-2 text-xs max-h-[28rem] overflow-y-auto">
            {auditLogs.map((log) => (
              <div
                key={log.id}
                className="p-3.5 bg-slate-50/90 dark:bg-slate-800/60 border border-slate-200/70 dark:border-white/10 rounded-2xl flex flex-col sm:flex-row sm:items-start justify-between gap-1.5 sm:gap-3"
              >
                <div className="min-w-0">
                  <span className="font-bold text-royal-700 dark:text-royal-400">{log.adminName}</span>
                  <span className="text-slate-400 mx-1.5">•</span>
                  <span className="font-mono text-[11px] bg-white dark:bg-slate-900 px-2 py-0.5 rounded-lg border border-slate-200 dark:border-white/10 font-bold">
                    {log.action}
                  </span>
                  <p className="text-slate-600 dark:text-slate-300 mt-1 break-words">{log.details}</p>
                </div>
                <span className="text-[10px] text-slate-400 whitespace-nowrap flex-shrink-0">
                  {new Date(log.timestamp).toLocaleString()}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Payment Rejection Sheet */}
      <IosModalSheet
        isOpen={Boolean(rejectionModalId)}
        onClose={() => setRejectionModalId(null)}
        title="Reject Payment Submission"
        subtitle="Provide a clear reason so the student can resubmit accurately"
      >
        {rejectionModalId && (
          <div className="space-y-4 text-xs">
            <textarea
              rows={3}
              value={rejectionReason}
              onChange={(e) => setRejectionReason(e.target.value)}
              className="w-full bg-slate-100/80 dark:bg-slate-800 border border-slate-200 dark:border-white/10 rounded-2xl p-3 text-slate-900 dark:text-white"
            />
            <div className="flex justify-end gap-2">
              <button
                onClick={() => setRejectionModalId(null)}
                className="min-h-[42px] px-4 rounded-2xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 font-semibold"
              >
                Cancel
              </button>
              <button
                onClick={() => handleConfirmReject(rejectionModalId)}
                className="min-h-[42px] px-4 rounded-2xl bg-rose-600 text-white font-bold ios-press"
              >
                Confirm Rejection
              </button>
            </div>
          </div>
        )}
      </IosModalSheet>

      {/* Receipt Lightbox Sheet */}
      <IosModalSheet
        isOpen={Boolean(viewingReceiptUrl)}
        onClose={() => setViewingReceiptUrl(null)}
        title="Student Transfer Receipt"
        maxWidth="max-w-lg"
      >
        {viewingReceiptUrl && (
          <div className="space-y-4">
            <div className="p-3 bg-slate-900 rounded-2xl flex items-center justify-center max-h-[65vh] overflow-auto">
              <img
                src={viewingReceiptUrl}
                alt="Transfer Receipt"
                className="max-w-full max-h-[60vh] object-contain rounded-xl"
              />
            </div>
            <div className="flex items-center justify-between gap-3 text-xs text-slate-500 dark:text-slate-400">
              <span>Verify ₦1,000 amount and OPay reference match credit alert.</span>
              <button
                onClick={() => setViewingReceiptUrl(null)}
                className="min-h-[40px] px-4 bg-navy-900 text-white font-semibold rounded-2xl ios-press"
              >
                Done
              </button>
            </div>
          </div>
        )}
      </IosModalSheet>

      {/* Ban Confirmation Sheet */}
      <IosModalSheet
        isOpen={Boolean(banModalStudentId)}
        onClose={() => !banSubmitting && setBanModalStudentId(null)}
        title="Suspend Student Account"
      >
        {banModalStudentId && (() => {
          const target = registeredUsers.find((u) => u.id === banModalStudentId);
          return (
            <div className="space-y-4 text-xs">
              <div className="flex items-center gap-2 text-rose-600 dark:text-rose-400 font-semibold">
                <ShieldAlert className="w-5 h-5" />
                <span>Suspending {target?.fullName} ({target?.matricNumber})</span>
              </div>
              <input
                type="text"
                value={banReasonInput}
                onChange={(e) => setBanReasonInput(e.target.value)}
                placeholder="Reason for suspension (optional)…"
                className="w-full min-h-[42px] bg-slate-100/80 dark:bg-slate-800 border border-slate-200 dark:border-white/10 rounded-2xl px-3.5 text-slate-900 dark:text-white"
              />
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  disabled={banSubmitting}
                  onClick={() => setBanModalStudentId(null)}
                  className="min-h-[42px] px-4 rounded-2xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={banSubmitting}
                  onClick={async () => {
                    setBanSubmitting(true);
                    const r = await banUser(banModalStudentId, banReasonInput.trim() || undefined);
                    setBanSubmitting(false);
                    if (r.success) {
                      setBanModalStudentId(null);
                      notifyAction('success', 'Student account suspended.');
                    } else {
                      notifyAction('error', r.error || 'Could not suspend account.');
                    }
                  }}
                  className="min-h-[42px] px-4 rounded-2xl bg-rose-600 text-white font-bold flex items-center gap-1.5 ios-press"
                >
                  {banSubmitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>Confirm Suspension</span>
                </button>
              </div>
            </div>
          );
        })()}
      </IosModalSheet>

      {/* Student Dossier Sheet */}
      <IosModalSheet
        isOpen={Boolean(inspectingStudentId)}
        onClose={() => setInspectingStudentId(null)}
        title="Student Dossier & Records"
        maxWidth="max-w-2xl"
      >
        {inspectingStudentId && (() => {
          const student = registeredUsers.find((u) => u.id === inspectingStudentId);
          if (!student) return null;

          const studentPayment = payments.find(
            (p) =>
              p.studentId === student.id ||
              (student.email && p.studentEmail?.toLowerCase() === student.email.toLowerCase())
          );
          const studentSubmissions = submissions.filter(
            (s) =>
              s.studentId === student.id ||
              (student.email && s.studentEmail?.toLowerCase() === student.email.toLowerCase())
          );
          const studentComplaints = complaints.filter(
            (c) =>
              c.studentId === student.id ||
              (student.matricNumber && c.matricNumber?.toUpperCase() === student.matricNumber.toUpperCase())
          );

          const avatarSrc = resolveAuthorizedUrl(student.avatarUrl);
          const payProof = studentPayment?.proofReceiptUrl || studentPayment?.proofImageUrl;

          return (
            <div className="space-y-4 text-xs">
              <div className="flex flex-col sm:flex-row sm:items-center gap-3.5 sm:gap-4 p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200/70 dark:border-white/10">
                <div className="w-14 h-14 rounded-2xl bg-royal-600 text-white font-black text-xl flex items-center justify-center overflow-hidden flex-shrink-0">
                  {avatarSrc ? (
                    <img src={avatarSrc} alt={student.fullName} className="w-full h-full object-cover" />
                  ) : (
                    student.fullName?.charAt(0) || 'S'
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <h4 className="font-extrabold text-sm text-slate-900 dark:text-white break-words">{student.fullName}</h4>
                  <div className="font-mono text-slate-500 dark:text-slate-400 break-all">
                    {student.matricNumber} • {student.email}
                  </div>
                  <div className="mt-1.5 flex flex-wrap items-center gap-2">
                    <PaymentStatusBadge status={student.paymentStatus || 'UNPAID'} size="sm" />
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-200">
                      {student.isEmailVerified ? 'Email Verified' : 'Unverified Email'}
                    </span>
                  </div>
                </div>
              </div>

              {studentPayment && (
                <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/70 dark:border-white/10 space-y-2">
                  <div className="font-bold text-slate-900 dark:text-white flex flex-wrap items-center justify-between gap-2">
                    <span className="break-all">Latest Payment Proof ({studentPayment.transactionReference})</span>
                    {payProof && (
                      <button
                        type="button"
                        onClick={() => setViewingReceiptUrl(resolveAuthorizedUrl(payProof))}
                        className="text-royal-600 dark:text-royal-400 hover:underline font-semibold"
                      >
                        Inspect Screenshot
                      </button>
                    )}
                  </div>
                  <div className="text-slate-500 dark:text-slate-400">
                    Bank: {studentPayment.bankName} • Sender: {studentPayment.senderName} • ₦{studentPayment.amount}
                  </div>
                </div>
              )}

              <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/70 dark:border-white/10 space-y-2">
                <div className="font-bold text-slate-900 dark:text-white">
                  Assignment Submissions ({studentSubmissions.length})
                </div>
                {studentSubmissions.length === 0 ? (
                  <p className="text-slate-400">No assignments submitted yet.</p>
                ) : (
                  studentSubmissions.map((s) => (
                    <div key={s.id} className="flex items-center justify-between gap-2">
                      <span className="truncate">{s.fileName}</span>
                      {s.fileUrl && (
                        <a
                          href={resolveAuthorizedUrl(s.fileUrl)}
                          target="_blank"
                          rel="noreferrer"
                          className="text-royal-600 dark:text-royal-400 hover:underline font-semibold"
                        >
                          Open
                        </a>
                      )}
                    </div>
                  ))
                )}
              </div>

              <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/70 dark:border-white/10 space-y-2">
                <div className="font-bold text-slate-900 dark:text-white">
                  Support Complaints ({studentComplaints.length})
                </div>
                {studentComplaints.length === 0 ? (
                  <p className="text-slate-400">No support tickets filed.</p>
                ) : (
                  studentComplaints.map((c) => (
                    <div key={c.id} className="flex items-center justify-between gap-2">
                      <span className="font-medium truncate">{c.subject}</span>
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-200 dark:bg-slate-700">
                        {c.status}
                      </span>
                    </div>
                  ))
                )}
              </div>

              {Array.isArray(student.matricHistory) && student.matricHistory.length > 0 && (
                <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200/70 dark:border-white/10 space-y-1.5">
                  <div className="font-bold text-[11px] uppercase tracking-wider text-slate-500">
                    Matriculation Number Change History ({student.matricHistory.length})
                  </div>
                  {student.matricHistory.map((h, idx) => (
                    <div key={`${h.changedAt}-${idx}`} className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                      <span className="font-mono text-slate-700 dark:text-slate-200">
                        {h.previousMatric || 'N/A'} → <strong className="text-royal-600 dark:text-royal-400">{h.newMatric}</strong>
                      </span>
                      <span className="text-slate-400">{new Date(h.changedAt).toLocaleString()}</span>
                    </div>
                  ))}
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-slate-100 dark:border-white/10">
                <div className="flex flex-wrap items-center gap-2">
                  {student.role !== 'admin' && (
                    <>
                      {student.paymentStatus !== 'APPROVED' ? (
                        <button
                          type="button"
                          onClick={() => runAccessChange(student.id, 'APPROVED')}
                          className="min-h-[40px] px-3.5 py-2 rounded-2xl bg-emerald-600 text-white font-bold ios-press"
                        >
                          Grant Access
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => runAccessChange(student.id, 'UNPAID')}
                          className="min-h-[40px] px-3.5 py-2 rounded-2xl bg-rose-100 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 font-semibold ios-press"
                        >
                          Revoke Access
                        </button>
                      )}
                      {student.isBanned ? (
                        <button
                          type="button"
                          onClick={async () => {
                            const r = await unbanUser(student.id);
                            if (r.success) notifyAction('success', 'Suspension lifted.');
                            else notifyAction('error', r.error || 'Failed.');
                          }}
                          className="min-h-[40px] px-3.5 py-2 rounded-2xl bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 font-bold ios-press"
                        >
                          Lift Suspension
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => {
                            setBanModalStudentId(student.id);
                            setBanReasonInput('');
                          }}
                          className="min-h-[40px] px-3.5 py-2 rounded-2xl bg-rose-600 text-white font-bold ios-press"
                        >
                          Suspend Account
                        </button>
                      )}
                    </>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => setInspectingStudentId(null)}
                  className="min-h-[40px] px-4 py-2 bg-navy-900 text-white font-semibold rounded-2xl ios-press"
                >
                  Close Dossier
                </button>
              </div>
            </div>
          );
        })()}
      </IosModalSheet>

      {/* Edit Note Modal */}
      <IosModalSheet
        isOpen={Boolean(editingNote)}
        onClose={() => { if (!editNoteSaving) setEditingNote(null); }}
        title="Edit Course Note"
        subtitle={editingNote ? `${editingNote.courseCode} • Current file: ${editingNote.fileName}` : undefined}
        maxWidth="max-w-lg"
      >
        <form onSubmit={handleSaveNoteEdit} className="space-y-4 text-xs">
          {editNoteError && (
            <div className="p-3 rounded-2xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800/60 text-rose-700 dark:text-rose-300 flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 flex-shrink-0" />
              <span>{editNoteError}</span>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-slate-600 dark:text-slate-300 mb-1">Course</label>
              <select
                value={editNoteCourse}
                onChange={(e) => setEditNoteCourse(e.target.value)}
                className="w-full min-h-[42px] bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-white/10 rounded-xl px-3 text-slate-900 dark:text-white"
              >
                {courses.map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.code} — {c.title}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-semibold text-slate-600 dark:text-slate-300 mb-1">Category</label>
              <select
                value={editNoteContentType}
                onChange={(e) => setEditNoteContentType(e.target.value as any)}
                className="w-full min-h-[42px] bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-white/10 rounded-xl px-3 text-slate-900 dark:text-white"
              >
                <option value="LECTURE_NOTE">Lecture Note</option>
                <option value="SLIDES">Lecture Slides</option>
                <option value="PAST_QUESTION">Past Question</option>
                <option value="LAB_MANUAL">Lab Manual</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block font-semibold text-slate-600 dark:text-slate-300 mb-1">Lecture #</label>
              <input
                type="number"
                min={1}
                max={40}
                value={editNoteLectureNum}
                onChange={(e) => setEditNoteLectureNum(Number(e.target.value))}
                className="w-full min-h-[42px] bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-white/10 rounded-xl px-3 text-slate-900 dark:text-white"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block font-semibold text-slate-600 dark:text-slate-300 mb-1">Title / Topic</label>
              <input
                type="text"
                required
                value={editNoteTopic}
                onChange={(e) => setEditNoteTopic(e.target.value)}
                placeholder="e.g. Introduction to Algorithms"
                className="w-full min-h-[42px] bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-white/10 rounded-xl px-3 text-slate-900 dark:text-white"
              />
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="block font-semibold text-slate-600 dark:text-slate-300">Description</label>
              <button
                type="button"
                disabled={generatingNoteDesc === 'edit'}
                onClick={() => handleAiGenerateNoteDesc('edit')}
                className="inline-flex items-center gap-1 text-[11px] font-bold text-indigo-600 dark:text-indigo-400 hover:underline disabled:opacity-50"
              >
                {generatingNoteDesc === 'edit' ? (
                  <Loader2 className="w-3 h-3 animate-spin" />
                ) : (
                  <Sparkles className="w-3 h-3" />
                )}
                <span>AI Generate</span>
              </button>
            </div>
            <textarea
              rows={3}
              value={editNoteDesc}
              onChange={(e) => setEditNoteDesc(e.target.value)}
              placeholder="Brief summary of topics covered in this document..."
              className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-white/10 rounded-xl p-3 text-slate-900 dark:text-white"
            />
          </div>

          <div>
            <label className="block font-semibold text-slate-600 dark:text-slate-300 mb-1">
              Replace PDF / Document (Optional)
            </label>
            <input
              ref={editNoteFileRef}
              type="file"
              accept=".pdf,.doc,.docx,.ppt,.pptx,.png,.jpg,.jpeg"
              onChange={(e) => {
                setEditNoteError(null);
                setEditNoteFile(e.target.files?.[0] || null);
              }}
              className="w-full text-xs text-slate-600 dark:text-slate-300 file:mr-3 file:py-2 file:px-3 file:rounded-xl file:border-0 file:font-semibold file:bg-royal-50 dark:file:bg-royal-950/70 file:text-royal-700 dark:file:text-royal-300 hover:file:bg-royal-100"
            />
            <p className="text-[11px] text-slate-400 mt-1">
              {editNoteFile
                ? `New file selected: ${editNoteFile.name} (replaces existing file only after upload succeeds).`
                : 'Leave empty to keep the current uploaded document intact.'}
            </p>
          </div>

          <div className="flex flex-wrap justify-end gap-2 pt-2 border-t border-slate-100 dark:border-white/10">
            <button
              type="button"
              disabled={editNoteSaving}
              onClick={() => setEditingNote(null)}
              className="min-h-[42px] px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 font-semibold"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={editNoteSaving}
              className="min-h-[42px] px-5 py-2 rounded-xl bg-royal-600 hover:bg-royal-500 text-white font-bold inline-flex items-center gap-2 disabled:opacity-60 ios-press"
            >
              {editNoteSaving && <Loader2 className="w-4 h-4 animate-spin" />}
              <span>{editNoteSaving ? 'Saving Changes…' : 'Save Changes'}</span>
            </button>
          </div>
        </form>
      </IosModalSheet>

      {/* Edit Assignment Modal */}
      <IosModalSheet
        isOpen={Boolean(editingAssignment)}
        onClose={() => { if (!editAssignSaving) setEditingAssignment(null); }}
        title="Edit Assignment"
        subtitle={editingAssignment ? `${editingAssignment.courseCode} • Preserves existing submissions` : undefined}
        maxWidth="max-w-lg"
      >
        <form onSubmit={handleSaveAssignEdit} className="space-y-4 text-xs">
          {editAssignError && (
            <div className="p-3 rounded-2xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800/60 text-rose-700 dark:text-rose-300 flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 flex-shrink-0" />
              <span>{editAssignError}</span>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block font-semibold text-slate-600 dark:text-slate-300 mb-1">Course</label>
              <select
                value={editAssignCourse}
                onChange={(e) => setEditAssignCourse(e.target.value)}
                className="w-full min-h-[42px] bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-white/10 rounded-xl px-3 text-slate-900 dark:text-white"
              >
                {courses.map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.code}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-semibold text-slate-600 dark:text-slate-300 mb-1">Due Date</label>
              <input
                type="date"
                required
                value={editAssignDueDate}
                onChange={(e) => setEditAssignDueDate(e.target.value)}
                className="w-full min-h-[42px] bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-white/10 rounded-xl px-3 text-slate-900 dark:text-white"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-600 dark:text-slate-300 mb-1">Max Score</label>
              <input
                type="number"
                min={1}
                max={100}
                value={editAssignMaxScore}
                onChange={(e) => setEditAssignMaxScore(Number(e.target.value))}
                className="w-full min-h-[42px] bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-white/10 rounded-xl px-3 text-slate-900 dark:text-white"
              />
            </div>
          </div>

          <div>
            <label className="block font-semibold text-slate-600 dark:text-slate-300 mb-1">Assignment Title</label>
            <input
              type="text"
              required
              value={editAssignTitle}
              onChange={(e) => setEditAssignTitle(e.target.value)}
              className="w-full min-h-[42px] bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-white/10 rounded-xl px-3 text-slate-900 dark:text-white"
            />
          </div>

          <div>
            <label className="block font-semibold text-slate-600 dark:text-slate-300 mb-1">Instructions</label>
            <textarea
              rows={4}
              required
              value={editAssignInstructions}
              onChange={(e) => setEditAssignInstructions(e.target.value)}
              className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-white/10 rounded-xl p-3 text-slate-900 dark:text-white"
            />
          </div>

          <div className="flex flex-wrap justify-end gap-2 pt-2 border-t border-slate-100 dark:border-white/10">
            <button
              type="button"
              disabled={editAssignSaving}
              onClick={() => setEditingAssignment(null)}
              className="min-h-[42px] px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 font-semibold"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={editAssignSaving}
              className="min-h-[42px] px-5 py-2 rounded-xl bg-royal-600 hover:bg-royal-500 text-white font-bold inline-flex items-center gap-2 disabled:opacity-60 ios-press"
            >
              {editAssignSaving && <Loader2 className="w-4 h-4 animate-spin" />}
              <span>{editAssignSaving ? 'Saving…' : 'Save Assignment'}</span>
            </button>
          </div>
        </form>
      </IosModalSheet>

      {/* View Assignment Modal */}
      <IosModalSheet
        isOpen={Boolean(viewingAssignment)}
        onClose={() => setViewingAssignment(null)}
        title={viewingAssignment?.title || 'Assignment Details'}
        subtitle={
          viewingAssignment
            ? `${viewingAssignment.courseCode} • Due ${new Date(viewingAssignment.dueDate).toLocaleDateString()} • Max ${viewingAssignment.maxScore} pts`
            : undefined
        }
        maxWidth="max-w-lg"
      >
        {viewingAssignment && (
          <div className="space-y-4 text-xs">
            <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200/70 dark:border-white/10 text-slate-700 dark:text-slate-200 whitespace-pre-line leading-relaxed">
              {viewingAssignment.instructions}
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  const target = viewingAssignment;
                  setViewingAssignment(null);
                  openAssignEditModal(target);
                }}
                className="min-h-[40px] px-4 py-2 rounded-xl bg-royal-600 text-white font-semibold inline-flex items-center gap-1.5"
              >
                <Edit3 className="w-3.5 h-3.5" />
                <span>Edit Assignment</span>
              </button>
              <button
                type="button"
                onClick={() => setViewingAssignment(null)}
                className="min-h-[40px] px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 font-semibold"
              >
                Close
              </button>
            </div>
          </div>
        )}
      </IosModalSheet>

      {/* View Announcement Modal */}
      <IosModalSheet
        isOpen={Boolean(viewingAnnouncement)}
        onClose={() => setViewingAnnouncement(null)}
        title={viewingAnnouncement?.title || 'Announcement'}
        subtitle={
          viewingAnnouncement
            ? `Posted by ${viewingAnnouncement.authorName} • ${new Date(viewingAnnouncement.createdAt).toLocaleString()}`
            : undefined
        }
        icon={<Megaphone className="w-4 h-4" />}
        maxWidth="max-w-lg"
      >
        {viewingAnnouncement && (
          <div className="space-y-4 text-xs">
            <div className="flex items-center gap-2">
              <span
                className={`text-[10px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full ${
                  viewingAnnouncement.priority === 'URGENT'
                    ? 'bg-rose-600 text-white'
                    : 'bg-royal-100 dark:bg-royal-950/80 text-royal-800 dark:text-royal-300'
                }`}
              >
                {viewingAnnouncement.priority === 'URGENT' ? 'Urgent Notice' : 'Departmental Notice'}
              </span>
              <span className="text-[11px] text-slate-500 dark:text-slate-400">
                {viewingAnnouncement.targetLevel ? `${viewingAnnouncement.targetLevel} Level` : '100 Level'}
              </span>
            </div>
            <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200/70 dark:border-white/10 text-slate-700 dark:text-slate-200 whitespace-pre-line leading-relaxed text-xs sm:text-sm">
              {viewingAnnouncement.content}
            </div>
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => setViewingAnnouncement(null)}
                className="min-h-[40px] px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 font-semibold"
              >
                Close
              </button>
            </div>
          </div>
        )}
      </IosModalSheet>

      {/* View Note PDF / Document Modal */}
      <PdfViewerModal
        note={viewingNote}
        isOpen={Boolean(viewingNote)}
        onClose={() => setViewingNote(null)}
        canAccess={true}
      />
    </div>
  );
};
