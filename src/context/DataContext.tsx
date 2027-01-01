import React, { createContext, useContext, useState, useEffect } from 'react';
import {
  Course,
  CourseRepresentative,
  CourseNote,
  TimetableEntry,
  LectureVenue,
  Assignment,
  AssignmentSubmission,
  PaymentRecord,
  Complaint,
  Announcement,
  AuditLog,
  AppNotification,
  AiProposedAction,
} from '../types';
import { MockStore, MutationResult } from '../lib/mockStore';
import { ApiSync } from '../lib/apiSync';
import { isAdminUser, useAuth } from './AuthContext';

interface DataContextType {
  courses: Course[];
  courseRep: CourseRepresentative;
  notes: CourseNote[];
  timetable: TimetableEntry[];
  venues: LectureVenue[];
  assignments: Assignment[];
  submissions: AssignmentSubmission[];
  payments: PaymentRecord[];
  complaints: Complaint[];
  announcements: Announcement[];
  auditLogs: AuditLog[];
  unreadAnnouncements: Announcement[];
  readAnnouncementIds: string[];
  hasSyncedAuthenticated: boolean;
  notifications: AppNotification[];
  unreadNotifsCount: number;
  markNotificationRead: (id: string) => void;
  markAllNotificationsRead: () => void;
  markAnnouncementRead: (id: string) => Promise<MutationResult>;
  markAllAnnouncementsRead: () => Promise<MutationResult>;
  // Verified Async Mutators (never fake success before server confirmation)
  uploadNote: (
    note: Omit<CourseNote, 'id' | 'uploadDate'> & { fileBase64?: string; mimeType?: string }
  ) => Promise<MutationResult<CourseNote>>;
  updateNote: (
    id: string,
    updates: Partial<CourseNote> & { fileBase64?: string; mimeType?: string }
  ) => Promise<MutationResult<CourseNote>>;
  deleteNote: (id: string) => Promise<MutationResult>;
  addTimetableClass: (entry: Omit<TimetableEntry, 'id'>) => Promise<MutationResult<TimetableEntry>>;
  editTimetableClass: (id: string, updates: Partial<TimetableEntry>) => Promise<MutationResult<TimetableEntry>>;
  deleteTimetableClass: (id: string) => Promise<MutationResult>;
  updateVenue: (courseCode: string, venueName: string, notice: string) => Promise<MutationResult<LectureVenue>>;
  createAssignment: (assign: Omit<Assignment, 'id' | 'createdAt'>) => Promise<MutationResult<Assignment>>;
  updateAssignment: (id: string, updates: Partial<Assignment>) => Promise<MutationResult<Assignment>>;
  deleteAssignment: (id: string) => Promise<MutationResult>;
  submitAssignment: (
    sub: Omit<AssignmentSubmission, 'id' | 'submittedAt'> & { fileBase64?: string; mimeType?: string }
  ) => Promise<MutationResult<AssignmentSubmission>>;
  gradeSubmission: (id: string, grade: number, feedback: string) => Promise<MutationResult<AssignmentSubmission>>;
  submitPayment: (pay: Omit<PaymentRecord, 'id' | 'status' | 'createdAt'>) => Promise<MutationResult<PaymentRecord>>;
  approvePayment: (id: string) => Promise<MutationResult<PaymentRecord>>;
  rejectPayment: (id: string, reason: string) => Promise<MutationResult<PaymentRecord>>;
  setUserCourseAccess: (
    studentId: string,
    status: 'APPROVED' | 'UNPAID' | 'PENDING' | 'REJECTED'
  ) => Promise<MutationResult>;
  submitComplaint: (
    comp: Omit<Complaint, 'id' | 'status' | 'createdAt' | 'responses'>
  ) => Promise<MutationResult<Complaint>>;
  replyComplaint: (id: string, text: string) => Promise<MutationResult<Complaint>>;
  updateComplaintStatus: (id: string, status: 'OPEN' | 'IN_PROGRESS' | 'RESOLVED') => Promise<MutationResult<Complaint>>;
  publishAnnouncement: (ann: Omit<Announcement, 'id' | 'createdAt'>) => Promise<MutationResult<Announcement>>;
  deleteAnnouncement: (id: string) => Promise<MutationResult>;
  updateCourseRep: (
    updates: Partial<CourseRepresentative> & { photoBase64?: string; photoFileName?: string; mimeType?: string }
  ) => Promise<MutationResult<CourseRepresentative>>;
  executeAiAction: (action: AiProposedAction) => Promise<{ success: boolean; message: string }>;
  refreshData: () => Promise<void>;
}

const DataContext = createContext<DataContextType | undefined>(undefined);

export const DataProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user } = useAuth();
  const adminName = user?.fullName || 'Course Rep LEGEND';

  const [courses, setCourses] = useState<Course[]>(MockStore.getCourses());
  const [courseRep, setCourseRep] = useState<CourseRepresentative>(MockStore.getCourseRep());
  const [notes, setNotes] = useState<CourseNote[]>(MockStore.getNotes());
  const [timetable, setTimetable] = useState<TimetableEntry[]>(MockStore.getTimetable());
  const [venues, setVenues] = useState<LectureVenue[]>(MockStore.getVenues());
  const [assignments, setAssignments] = useState<Assignment[]>(MockStore.getAssignments());
  const [submissions, setSubmissions] = useState<AssignmentSubmission[]>(MockStore.getSubmissions());
  const [payments, setPayments] = useState<PaymentRecord[]>(MockStore.getPayments());
  const [complaints, setComplaints] = useState<Complaint[]>(MockStore.getComplaints());
  const [announcements, setAnnouncements] = useState<Announcement[]>(MockStore.getAnnouncements());
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>(MockStore.getAuditLogs());
  const [notifications, setNotifications] = useState<AppNotification[]>(MockStore.getNotifications());
  const [readAnnouncementIds, setReadAnnouncementIds] = useState<string[]>(MockStore.getReadAnnouncementIds());
  const [hasSyncedAuthenticated, setHasSyncedAuthenticated] = useState<boolean>(MockStore.hasSyncedAuthenticatedState());

  const syncState = () => {
    setCourses(MockStore.getCourses());
    setCourseRep(MockStore.getCourseRep());
    setNotes(MockStore.getNotes());
    setTimetable(MockStore.getTimetable());
    setVenues(MockStore.getVenues());
    setAssignments(MockStore.getAssignments());
    setSubmissions(MockStore.getSubmissions());
    setPayments(MockStore.getPayments());
    setComplaints(MockStore.getComplaints());
    setAnnouncements(MockStore.getAnnouncements());
    setAuditLogs(MockStore.getAuditLogs());
    setNotifications(MockStore.getNotifications());
    setReadAnnouncementIds(MockStore.getReadAnnouncementIds());
    setHasSyncedAuthenticated(MockStore.hasSyncedAuthenticatedState());
  };

  const refreshData = async () => {
    await MockStore.forceSync();
  };

  useEffect(() => {
    MockStore.forceSync();
    const unsubscribe = MockStore.subscribe(syncState);
    const poll = () => {
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
      MockStore.initCloudSync();
    };
    const interval = setInterval(poll, 10000);
    const onVisibility = () => {
      if (document.visibilityState === 'visible') {
        MockStore.initCloudSync();
      }
    };
    document.addEventListener('visibilitychange', onVisibility);

    return () => {
      unsubscribe();
      clearInterval(interval);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [user?.id, user?.role, user?.paymentStatus]);

  const unreadNotifsCount = notifications.filter((n) => !n.isRead).length;
  const unreadAnnouncements = announcements.filter((a) => !readAnnouncementIds.includes(a.id));

  const markNotificationRead = (id: string) => MockStore.markNotificationRead(id);
  const markAllNotificationsRead = () => MockStore.markAllNotificationsRead();
  const markAnnouncementRead = (id: string) => MockStore.markAnnouncementRead(id);
  const markAllAnnouncementsRead = () => MockStore.markAllAnnouncementsRead();

  const uploadNote = (note: Omit<CourseNote, 'id' | 'uploadDate'> & { fileBase64?: string; mimeType?: string }) =>
    MockStore.addNote(note, adminName);

  const updateNote = (
    id: string,
    updates: Partial<CourseNote> & { fileBase64?: string; mimeType?: string }
  ) => MockStore.updateNote(id, updates, adminName);

  const deleteNote = (id: string) => MockStore.deleteNote(id, adminName);
  const addTimetableClass = (entry: Omit<TimetableEntry, 'id'>) => MockStore.addTimetableEntry(entry, adminName);
  const editTimetableClass = (id: string, updates: Partial<TimetableEntry>) =>
    MockStore.editTimetableEntry(id, updates, adminName);
  const deleteTimetableClass = (id: string) => MockStore.deleteTimetableEntry(id, adminName);
  const updateVenue = (courseCode: string, venueName: string, notice: string) =>
    MockStore.updateVenue(courseCode, venueName, notice, adminName);
  const createAssignment = (assign: Omit<Assignment, 'id' | 'createdAt'>) =>
    MockStore.addAssignment(assign, adminName);
  const updateAssignment = (id: string, updates: Partial<Assignment>) =>
    MockStore.updateAssignment(id, updates, adminName);
  const deleteAssignment = (id: string) => MockStore.deleteAssignment(id, adminName);
  const submitAssignment = (
    sub: Omit<AssignmentSubmission, 'id' | 'submittedAt'> & { fileBase64?: string; mimeType?: string }
  ) => MockStore.submitAssignment(sub);
  const gradeSubmission = (id: string, grade: number, feedback: string) =>
    MockStore.gradeSubmission(id, grade, feedback, adminName);
  const submitPayment = (pay: Omit<PaymentRecord, 'id' | 'status' | 'createdAt'>) => MockStore.submitPayment(pay);
  const approvePayment = (id: string) => MockStore.approvePayment(id, adminName);
  const rejectPayment = (id: string, reason: string) => MockStore.rejectPayment(id, reason, adminName);
  const setUserCourseAccess = (studentId: string, status: 'APPROVED' | 'UNPAID' | 'PENDING' | 'REJECTED') =>
    MockStore.setUserCourseAccess(studentId, status, adminName);
  const submitComplaint = (comp: Omit<Complaint, 'id' | 'status' | 'createdAt' | 'responses'>) =>
    MockStore.submitComplaint(comp);
  const replyComplaint = (id: string, text: string) => MockStore.respondToComplaint(id, text, adminName);
  const updateComplaintStatus = (id: string, status: 'OPEN' | 'IN_PROGRESS' | 'RESOLVED') =>
    MockStore.updateComplaintStatus(id, status, adminName);
  const publishAnnouncement = (ann: Omit<Announcement, 'id' | 'createdAt'>) =>
    MockStore.addAnnouncement(ann, adminName);
  const deleteAnnouncement = (id: string) => MockStore.deleteAnnouncement(id, adminName);
  const updateCourseRep = (
    updates: Partial<CourseRepresentative> & { photoBase64?: string; photoFileName?: string; mimeType?: string }
  ) => MockStore.updateCourseRep(updates, adminName);

  // Execute AI proposed action after explicit Admin confirmation
  const executeAiAction = async (action: AiProposedAction): Promise<{ success: boolean; message: string }> => {
    if (!isAdminUser(user)) {
      return { success: false, message: 'Unauthorized: Only Super Administrator divineinyang636@gmail.com can execute AI commands.' };
    }

    try {
      const details = action.details || {};

      if (
        action.type === 'DELETE_ASSIGNMENT' ||
        action.type === 'DELETE_NOTE' ||
        action.type === 'DELETE_TIMETABLE_CLASS' ||
        action.type === 'DELETE_ANNOUNCEMENT'
      ) {
        const res = await ApiSync.callAiAssistant({ confirmAction: action });
        if (res && res.success) {
          await MockStore.forceSync();
          return { success: true, message: res.message || `Confirmed and completed: ${action.summary}` };
        }
        return { success: false, message: res?.error || `Failed to complete deletion: ${action.summary}` };
      }

      switch (action.type) {
        case 'ADD_TIMETABLE_CLASS': {
          const r = await addTimetableClass({
            dayOfWeek: details.dayOfWeek || 'Monday',
            startTime: details.startTime || '08:00',
            endTime: details.endTime || '10:00',
            courseCode: details.courseCode || 'COS101',
            courseTitle: details.courseTitle || 'Introduction to Computer Sciences',
            lecturer: details.lecturer || 'Course Lecturer',
            venue: details.venue || 'Science Lecture Theatre (SLT)',
            semester: 'First Semester',
            academicYear: '2026/2027',
          });
          return r.success
            ? { success: true, message: `Added ${details.courseCode} to timetable for ${details.dayOfWeek} at ${details.startTime}.` }
            : { success: false, message: r.error || 'Failed to add class to timetable.' };
        }

        case 'CHANGE_VENUE': {
          const r = await updateVenue(
            details.courseCode || 'COS101',
            details.venueName || 'Computing Lecture Hall',
            details.changeNotice || `Venue changed to ${details.venueName}`
          );
          return r.success
            ? { success: true, message: `Updated venue for ${details.courseCode} to ${details.venueName}.` }
            : { success: false, message: r.error || 'Failed to update venue.' };
        }

        case 'CREATE_ASSIGNMENT': {
          const r = await createAssignment({
            courseCode: details.courseCode || 'COS101',
            title: details.title || 'Continuous Assessment 1',
            instructions: details.instructions || 'Follow instructions given in class.',
            dueDate: details.dueDate || new Date(Date.now() + 7 * 86400000).toISOString(),
            maxScore: details.maxScore || 20,
            createdBy: adminName,
          });
          return r.success
            ? { success: true, message: `Created assignment for ${details.courseCode}: "${details.title}".` }
            : { success: false, message: r.error || 'Failed to create assignment.' };
        }

        case 'PUBLISH_ANNOUNCEMENT': {
          const r = await publishAnnouncement({
            title: details.title || 'Departmental Notice',
            content: details.content || 'Please check the department portal regularly.',
            priority: details.priority || 'NORMAL',
            targetLevel: '100',
            authorName: adminName,
          });
          return r.success
            ? { success: true, message: `Published announcement: "${details.title}".` }
            : { success: false, message: r.error || 'Failed to publish announcement.' };
        }

        case 'UPLOAD_NOTE': {
          const r = await uploadNote({
            courseCode: details.courseCode || 'COS101',
            lectureNumber: Number(details.lectureNumber) || 1,
            topic: details.topic || 'Lecture Note',
            description: details.description || `Lecture notes for ${details.courseCode}`,
            fileUrl: '',
            fileName: details.fileName || `${details.courseCode}_Lecture${details.lectureNumber || 1}.pdf`,
            fileSize: details.fileSize || 'Generated PDF',
            fileBase64: details.fileBase64,
            mimeType: details.mimeType,
          });
          return r.success
            ? { success: true, message: `Uploaded note for ${details.courseCode}: Lecture ${details.lectureNumber || 1} - "${details.topic}".` }
            : { success: false, message: r.error || 'Failed to upload note.' };
        }

        case 'UPDATE_COURSE_REP': {
          const r = await updateCourseRep({
            ...(details.fullName ? { fullName: details.fullName } : {}),
            ...(details.phone ? { phone: details.phone } : {}),
            ...(details.email ? { email: details.email } : {}),
            ...(details.photoUrl ? { photoUrl: details.photoUrl } : {}),
          });
          return r.success
            ? { success: true, message: `Updated Course Representative details successfully.` }
            : { success: false, message: r.error || 'Failed to update Course Rep.' };
        }

        default:
          return { success: false, message: `Action type ${action.type} is not supported.` };
      }
    } catch (err: any) {
      return { success: false, message: err.message || 'Execution error.' };
    }
  };

  return (
    <DataContext.Provider
      value={{
        courses,
        courseRep,
        notes,
        timetable,
        venues,
        assignments,
        submissions,
        payments,
        complaints,
        announcements,
        auditLogs,
        unreadAnnouncements,
        readAnnouncementIds,
        hasSyncedAuthenticated,
        notifications,
        unreadNotifsCount,
        markNotificationRead,
        markAllNotificationsRead,
        markAnnouncementRead,
        markAllAnnouncementsRead,
        uploadNote,
        updateNote,
        deleteNote,
        addTimetableClass,
        editTimetableClass,
        deleteTimetableClass,
        updateVenue,
        createAssignment,
        updateAssignment,
        deleteAssignment,
        submitAssignment,
        gradeSubmission,
        submitPayment,
        approvePayment,
        rejectPayment,
        setUserCourseAccess,
        submitComplaint,
        replyComplaint,
        updateComplaintStatus,
        publishAnnouncement,
        deleteAnnouncement,
        updateCourseRep,
        executeAiAction,
        refreshData,
      }}
    >
      {children}
    </DataContext.Provider>
  );
};

export const useData = () => {
  const context = useContext(DataContext);
  if (!context) {
    throw new Error('useData must be used within a DataProvider');
  }
  return context;
};
