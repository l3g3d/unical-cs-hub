// UNICAL CS HUB Data Store & Persistence Engine
// Supports local reactive persistence with fallback for Supabase

import {
  UserProfile,
  Course,
  CourseNote,
  TimetableEntry,
  LectureVenue,
  Assignment,
  AssignmentSubmission,
  PaymentRecord,
  Complaint,
  Announcement,
  CourseRepresentative,
  AuditLog,
  AppNotification,
  AiProposedAction,
} from '../types';
import { ApiSync } from './apiSync';

const INITIAL_COURSES: Course[] = [
  {
    code: 'COS101',
    title: 'Introduction to Computer Sciences',
    creditUnits: 3,
    lecturer: 'Dr. A. E. Effiong',
    description: 'Foundations of computing, binary arithmetic, computer architecture, algorithms, and computing history.'
  },
  {
    code: 'CSC181',
    title: 'Computer Laboratory IA',
    creditUnits: 2,
    lecturer: 'Mr. B. O. Okon',
    description: 'Practical hands-on computing laboratory, operating system utilities, basic CLI, and typing proficiencies.'
  },
  {
    code: 'GST111',
    title: 'Communication in English',
    creditUnits: 2,
    lecturer: 'Prof. M. U. Bassey',
    description: 'Grammar, sentence structures, essay writing, comprehension, and academic communication skills.'
  },
  {
    code: 'MTH101',
    title: 'Elementary Mathematics 1',
    creditUnits: 3,
    lecturer: 'Dr. P. N. Asuquo',
    description: 'Sets, relations, real number system, algebraic expressions, trigonometry, and analytical geometry.'
  },
  {
    code: 'PHY101',
    title: 'Introduction to Physics I',
    creditUnits: 3,
    lecturer: 'Dr. E. O. Akpan',
    description: 'Mechanics, properties of matter, thermal physics, waves, and fundamental harmonic oscillations.'
  },
  {
    code: 'PHY107',
    title: 'General Physics Practical I',
    creditUnits: 1,
    lecturer: 'Engr. K. I. Edet',
    description: 'Laboratory experiments in mechanics, heat, optics, and experimental uncertainty measurements.'
  },
  {
    code: 'STA111',
    title: 'Basic Statistics',
    creditUnits: 2,
    lecturer: 'Dr. Mrs. H. O. Archibong',
    description: 'Frequency distributions, measures of central tendency, dispersion, probability, and hypothesis testing.'
  }
];

const INITIAL_COURSE_REP: CourseRepresentative = {
  id: 'rep-01',
  fullName: 'Divine Christopher Inyang',
  position: '100 Level Course Representative',
  department: 'Computer Science Department, UNICAL',
  level: '100 Level',
  phone: '08139651907',
  email: 'divineinyang636@gmail.com',
  photoUrl: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=400&q=80',
  updatedAt: new Date().toISOString()
};

const INITIAL_NOTES: CourseNote[] = [
  {
    id: 'note-cos-01',
    courseCode: 'COS101',
    lectureNumber: 1,
    topic: 'History of Computing & Generational Paradigms',
    description: 'Overview of mechanical computers, ENIAC, vacuum tubes, transistors, microprocessors, and fifth-generation AI systems.',
    fileUrl: 'https://www.w3.org/WAI/ER/tests/xhtml/testfiles/resources/pdf/dummy.pdf',
    fileName: 'COS101_Lecture1_History_of_Computing.pdf',
    fileSize: '1.4 MB',
    uploadDate: '2026-11-10T10:00:00Z',
    uploadedBy: 'Course Rep Divine'
  },
  {
    id: 'note-cos-02',
    courseCode: 'COS101',
    lectureNumber: 2,
    topic: 'Binary Representation & Logic Circuits',
    description: 'Number bases conversion (Binary, Octal, Hexadecimal), two\'s complement, logic gates (AND, OR, NOT, NAND, NOR, XOR).',
    fileUrl: 'https://www.w3.org/WAI/ER/tests/xhtml/testfiles/resources/pdf/dummy.pdf',
    fileName: 'COS101_Lecture2_Binary_Arithmetic.pdf',
    fileSize: '2.1 MB',
    uploadDate: '2026-11-15T14:30:00Z',
    uploadedBy: 'Course Rep Divine'
  },
  {
    id: 'note-csc-01',
    courseCode: 'CSC181',
    lectureNumber: 1,
    topic: 'Command Line Interfaces & File Systems Navigation',
    description: 'Unix and Windows shell commands, directory traversal, file permissions, and environment variables.',
    fileUrl: 'https://www.w3.org/WAI/ER/tests/xhtml/testfiles/resources/pdf/dummy.pdf',
    fileName: 'CSC181_Lab_Manual_Week1.pdf',
    fileSize: '950 KB',
    uploadDate: '2026-11-12T09:00:00Z',
    uploadedBy: 'Course Rep Divine'
  },
  {
    id: 'note-mth-01',
    courseCode: 'MTH101',
    lectureNumber: 1,
    topic: 'Set Theory & Mathematical Induction',
    description: 'Venn diagrams, set operations, De Morgan\'s laws, and principle of mathematical induction with solved examples.',
    fileUrl: 'https://www.w3.org/WAI/ER/tests/xhtml/testfiles/resources/pdf/dummy.pdf',
    fileName: 'MTH101_Set_Theory_Module1.pdf',
    fileSize: '3.2 MB',
    uploadDate: '2026-11-08T11:00:00Z',
    uploadedBy: 'Course Rep Divine'
  },
  {
    id: 'note-phy-01',
    courseCode: 'PHY101',
    lectureNumber: 1,
    topic: 'Dimensional Analysis & Vector Mechanics',
    description: 'SI units, dimensional formulas, scalar vs vector quantities, vector resolution, and dot/cross products.',
    fileUrl: 'https://www.w3.org/WAI/ER/tests/xhtml/testfiles/resources/pdf/dummy.pdf',
    fileName: 'PHY101_Mechanics_Lectures_1_to_3.pdf',
    fileSize: '2.8 MB',
    uploadDate: '2026-11-14T08:00:00Z',
    uploadedBy: 'Course Rep Divine'
  },
  {
    id: 'note-sta-01',
    courseCode: 'STA111',
    lectureNumber: 1,
    topic: 'Measures of Central Tendency & Dispersion',
    description: 'Mean, median, mode, variance, standard deviation, quartiles, and grouped data calculations.',
    fileUrl: 'https://www.w3.org/WAI/ER/tests/xhtml/testfiles/resources/pdf/dummy.pdf',
    fileName: 'STA111_Measures_of_Dispersion.pdf',
    fileSize: '1.8 MB',
    uploadDate: '2026-11-16T12:00:00Z',
    uploadedBy: 'Course Rep Divine'
  },
  {
    id: 'note-gst-01',
    courseCode: 'GST111',
    lectureNumber: 1,
    topic: 'Academic Writing & Concord in English',
    description: 'Rules of concord, subject-verb agreement, common grammatical errors, and essay paragraph structuring.',
    fileUrl: 'https://www.w3.org/WAI/ER/tests/xhtml/testfiles/resources/pdf/dummy.pdf',
    fileName: 'GST111_English_Communication_Guide.pdf',
    fileSize: '1.1 MB',
    uploadDate: '2026-11-05T10:00:00Z',
    uploadedBy: 'Course Rep Divine'
  }
];

const INITIAL_TIMETABLE: TimetableEntry[] = [
  {
    id: 'tt-1',
    dayOfWeek: 'Monday',
    startTime: '08:00',
    endTime: '10:00',
    courseCode: 'COS101',
    courseTitle: 'Introduction to Computer Sciences',
    lecturer: 'Dr. A. E. Effiong',
    venue: 'Science Lecture Theatre (SLT)',
    semester: 'First Semester',
    academicYear: '2026/2027'
  },
  {
    id: 'tt-2',
    dayOfWeek: 'Monday',
    startTime: '10:00',
    endTime: '12:00',
    courseCode: 'MTH101',
    courseTitle: 'Elementary Mathematics 1',
    lecturer: 'Dr. P. N. Asuquo',
    venue: 'New Science Complex Hall 1',
    semester: 'First Semester',
    academicYear: '2026/2027'
  },
  {
    id: 'tt-3',
    dayOfWeek: 'Tuesday',
    startTime: '09:00',
    endTime: '11:00',
    courseCode: 'PHY101',
    courseTitle: 'Introduction to Physics I',
    lecturer: 'Dr. E. O. Akpan',
    venue: 'Physics Lecture Theatre',
    semester: 'First Semester',
    academicYear: '2026/2027'
  },
  {
    id: 'tt-4',
    dayOfWeek: 'Tuesday',
    startTime: '12:00',
    endTime: '14:00',
    courseCode: 'GST111',
    courseTitle: 'Communication in English',
    lecturer: 'Prof. M. U. Bassey',
    venue: 'CES Hall A',
    semester: 'First Semester',
    academicYear: '2026/2027'
  },
  {
    id: 'tt-5',
    dayOfWeek: 'Wednesday',
    startTime: '10:00',
    endTime: '12:00',
    courseCode: 'CSC181',
    courseTitle: 'Computer Laboratory IA',
    lecturer: 'Mr. B. O. Okon',
    venue: 'Departmental Hardware Lab',
    semester: 'First Semester',
    academicYear: '2026/2027'
  },
  {
    id: 'tt-6',
    dayOfWeek: 'Thursday',
    startTime: '08:00',
    endTime: '10:00',
    courseCode: 'STA111',
    courseTitle: 'Basic Statistics',
    lecturer: 'Dr. Mrs. H. O. Archibong',
    venue: 'Maths & Stats Hall 2',
    semester: 'First Semester',
    academicYear: '2026/2027'
  },
  {
    id: 'tt-7',
    dayOfWeek: 'Thursday',
    startTime: '13:00',
    endTime: '16:00',
    courseCode: 'PHY107',
    courseTitle: 'General Physics Practical I',
    lecturer: 'Engr. K. I. Edet',
    venue: 'Physics Laboratory 2',
    semester: 'First Semester',
    academicYear: '2026/2027'
  }
];

const INITIAL_VENUES: LectureVenue[] = [
  {
    id: 'v-1',
    courseCode: 'COS101',
    courseName: 'Introduction to Computer Sciences',
    venueName: 'Science Lecture Theatre (SLT)',
    capacity: 250,
    dayTime: 'Mondays 8:00 AM - 10:00 AM',
    isChanged: false,
  },
  {
    id: 'v-2',
    courseCode: 'CSC181',
    courseName: 'Computer Laboratory IA',
    venueName: 'Departmental Hardware Lab',
    capacity: 90,
    dayTime: 'Wednesdays 10:00 AM - 12:00 PM',
    isChanged: false,
  },
  {
    id: 'v-3',
    courseCode: 'GST111',
    courseName: 'Communication in English',
    venueName: 'CES Hall A',
    capacity: 400,
    dayTime: 'Tuesdays 12:00 PM - 2:00 PM',
    isChanged: false,
  },
  {
    id: 'v-4',
    courseCode: 'MTH101',
    courseName: 'Elementary Mathematics 1',
    venueName: 'New Science Complex Hall 1',
    capacity: 280,
    dayTime: 'Mondays 10:00 AM - 12:00 PM',
    isChanged: false,
  },
  {
    id: 'v-5',
    courseCode: 'PHY101',
    courseName: 'Introduction to Physics I',
    venueName: 'Physics Lecture Theatre',
    capacity: 220,
    dayTime: 'Tuesdays 9:00 AM - 11:00 AM',
    isChanged: false,
  },
  {
    id: 'v-6',
    courseCode: 'PHY107',
    courseName: 'General Physics Practical I',
    venueName: 'Physics Laboratory 2',
    capacity: 65,
    dayTime: 'Thursdays 1:00 PM - 4:00 PM',
    isChanged: false,
  },
  {
    id: 'v-7',
    courseCode: 'STA111',
    courseName: 'Basic Statistics',
    venueName: 'Maths & Stats Hall 2',
    capacity: 180,
    dayTime: 'Thursdays 8:00 AM - 10:00 AM',
    isChanged: false,
  }
];

const INITIAL_ASSIGNMENTS: Assignment[] = [
  {
    id: 'assign-1',
    courseCode: 'COS101',
    title: 'Assignment 1: Number Systems Conversion & Logic Circuit Simulation',
    instructions: '1. Convert (11010110.101)_2 to decimal, octal, and hexadecimal.\n2. Design a circuit that implements a 2-bit full adder using only NAND gates.\n3. Type your solution or clearly write and scan to PDF.',
    dueDate: '2026-11-28T23:59:00Z',
    maxScore: 20,
    createdBy: 'Dr. A. E. Effiong',
    createdAt: '2026-11-18T10:00:00Z'
  },
  {
    id: 'assign-2',
    courseCode: 'STA111',
    title: 'Assignment 1: Calculation of Mean, Variance & Standard Deviation',
    instructions: 'Given the frequency table of test scores uploaded in lecture note 1, calculate the Mean, Variance, Standard Deviation, and semi-interquartile range. Show all step-by-step working.',
    dueDate: '2026-11-30T17:00:00Z',
    maxScore: 15,
    createdBy: 'Dr. Mrs. H. O. Archibong',
    createdAt: '2026-11-19T14:00:00Z'
  }
];

const INITIAL_ANNOUNCEMENTS: Announcement[] = [
  {
    id: 'ann-1',
    title: 'Welcome to Department of Computer Science (100 Level)',
    content: 'All fresh 100 level students are warmly welcomed to the 2026/2027 Academic Session. Please ensure you make your ₦500 departmental access payment via OPay and submit your transaction reference to unlock all course lecture notes and materials.',
    priority: 'URGENT',
    targetLevel: '100',
    authorName: 'Divine Christopher Inyang (Course Rep)',
    createdAt: '2026-11-15T08:00:00Z'
  },
  {
    id: 'ann-2',
    title: 'CSC181 Practical Lab Guidelines & Software Setup',
    content: 'Please come to the Departmental Hardware Lab with your student ID card this Wednesday. Check the CSC181 syllabus inside the course notes tab.',
    priority: 'NORMAL',
    targetLevel: '100',
    authorName: 'Course Rep Desk',
    createdAt: '2026-11-18T12:00:00Z'
  }
];

const INITIAL_PAYMENTS: PaymentRecord[] = [];

const INITIAL_COMPLAINTS: Complaint[] = [];

const INITIAL_AUDIT_LOGS: AuditLog[] = [
  {
    id: 'log-1',
    adminName: 'Divine Christopher Inyang',
    action: 'PORTAL_INITIALIZATION',
    details: 'Initialized UNICAL CS HUB portal with 7 initial 100L courses and official timetable.',
    timestamp: '2026-11-15T08:00:00Z'
  }
];

// Sanitizers to eliminate fake / mock demo accounts
const sanitizePayments = (list: PaymentRecord[]): PaymentRecord[] => {
  if (!Array.isArray(list)) return [];
  return list.filter(
    (p) =>
      p &&
      p.studentId !== 'student-emeka' &&
      p.studentId !== 'student-blessing' &&
      p.id !== 'pay-01' &&
      p.id !== 'pay-02'
  );
};

const sanitizeComplaints = (list: Complaint[]): Complaint[] => {
  if (!Array.isArray(list)) return [];
  return list.filter(
    (c) => c && c.id !== 'comp-1' && c.studentId !== 'student-blessing'
  );
};

const sanitizeAuditLogs = (list: AuditLog[]): AuditLog[] => {
  if (!Array.isArray(list)) return [];
  return list.filter(
    (l) => l && !l.details.includes('Emeka Christian Okon') && !l.details.includes('Blessing Effiong Bassey')
  );
};

// Helper to get or set localStorage
function getLocal<T>(key: string, defaultVal: T): T {
  if (typeof window === 'undefined') return defaultVal;
  try {
    const raw = localStorage.getItem('unical_hub_' + key);
    return raw ? JSON.parse(raw) : defaultVal;
  } catch {
    return defaultVal;
  }
}

function setLocal<T>(key: string, val: T): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem('unical_hub_' + key, JSON.stringify(val));
  } catch (err) {
    console.error('Storage write error:', err);
  }
}

function getActiveUserEmail(): string {
  const cur = getLocal<UserProfile | null>('current_user', null);
  return cur?.email ? cur.email.trim().toLowerCase() : '';
}

function getUserReadAnnouncements(email: string): string[] {
  if (!email) return [];
  const cached = getLocal<string[]>(`read_ann_${email}`, []);
  return Array.isArray(cached) ? cached : [];
}

function setUserReadAnnouncements(email: string, ids: string[]): void {
  if (!email) return;
  setLocal(`read_ann_${email}`, ids);
}

const DEFAULT_LOCAL_NOTIFICATIONS: AppNotification[] = [];

function sanitizeLocalNotifications(list: AppNotification[]): AppNotification[] {
  if (!Array.isArray(list)) return DEFAULT_LOCAL_NOTIFICATIONS;
  return list.filter(
    (n) =>
      n &&
      n.id !== 'notif-1' &&
      !String(n.id || '').startsWith('notif-ann-') &&
      !String(n.title || '').startsWith('Announcement:')
  );
}

export interface MutationResult<T = any> {
  success: boolean;
  record?: T;
  error?: string;
}

export class MockStore {
  // Store collections
  private static courses: Course[] = getLocal('courses', INITIAL_COURSES);
  private static courseRep: CourseRepresentative = getLocal('courseRep', INITIAL_COURSE_REP);
  private static notes: CourseNote[] = getLocal('notes', INITIAL_NOTES);
  private static timetable: TimetableEntry[] = getLocal('timetable', INITIAL_TIMETABLE);
  private static venues: LectureVenue[] = getLocal('venues', INITIAL_VENUES);
  private static assignments: Assignment[] = getLocal('assignments', INITIAL_ASSIGNMENTS);
  private static submissions: AssignmentSubmission[] = getLocal('submissions', []);
  private static payments: PaymentRecord[] = sanitizePayments(getLocal('payments', INITIAL_PAYMENTS));
  private static complaints: Complaint[] = sanitizeComplaints(getLocal('complaints', INITIAL_COMPLAINTS));
  private static announcements: Announcement[] = getLocal('announcements', INITIAL_ANNOUNCEMENTS);
  private static auditLogs: AuditLog[] = sanitizeAuditLogs(getLocal('auditLogs', INITIAL_AUDIT_LOGS));
  private static readAnnouncementIds: string[] = getUserReadAnnouncements(getActiveUserEmail());
  private static pendingReadAnnouncementIds: Set<string> = new Set();
  private static hasSyncedAuthenticated: boolean = false;
  private static localNotifications: AppNotification[] = sanitizeLocalNotifications(
    getLocal('notifications', DEFAULT_LOCAL_NOTIFICATIONS)
  );
  private static notifications: AppNotification[] = MockStore.computeMergedNotifications();

  private static computeMergedNotifications(): AppNotification[] {
    const annNotifs: AppNotification[] = (this.announcements || []).map((ann) => ({
      id: `notif-ann-${ann.id}`,
      title: `${ann.priority === 'URGENT' ? 'Urgent Notice' : 'Departmental Notice'}: ${ann.title}`,
      message: ann.content,
      type: 'system',
      isRead: this.readAnnouncementIds.includes(ann.id),
      link: '/dashboard',
      createdAt: ann.createdAt,
    }));
    return [...annNotifs, ...(this.localNotifications || [])].sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
  }

  private static rebuildNotifications() {
    this.notifications = this.computeMergedNotifications();
  }

  // Reactive listeners
  private static listeners: Set<() => void> = new Set();

  static subscribe(fn: () => void) {
    this.listeners.add(fn);
    return () => {
      this.listeners.delete(fn);
    };
  }

  private static notify() {
    this.listeners.forEach((fn) => fn());
  }

  // --- Central Cloud Synchronization Engine ---
  static async initCloudSync() {
    try {
      const remote = await ApiSync.fetchHubState();
      if (!remote || typeof remote !== 'object') return;

      let changed = false;
      if (Array.isArray(remote.courses)) {
        this.courses = remote.courses;
        setLocal('courses', this.courses);
        changed = true;
      }
      if (remote.courseRep && remote.courseRep.fullName) {
        this.courseRep = remote.courseRep;
        setLocal('courseRep', this.courseRep);
        changed = true;
      }

      // Only overwrite departmental & personal collections from authenticated sessions
      if (!remote._authenticated) {
        if (changed) this.notify();
        return;
      }

      if (Array.isArray(remote.notes)) {
        this.notes = remote.notes;
        setLocal('notes', this.notes);
        changed = true;
      }
      if (Array.isArray(remote.timetable)) {
        this.timetable = remote.timetable;
        setLocal('timetable', this.timetable);
        changed = true;
      }
      if (Array.isArray(remote.venues)) {
        this.venues = remote.venues;
        setLocal('venues', this.venues);
        changed = true;
      }
      if (Array.isArray(remote.assignments)) {
        this.assignments = remote.assignments;
        setLocal('assignments', this.assignments);
        changed = true;
      }
      if (Array.isArray(remote.submissions)) {
        this.submissions = remote.submissions;
        setLocal('submissions', this.submissions);
        changed = true;
      }
      if (Array.isArray(remote.payments)) {
        this.payments = sanitizePayments(remote.payments);
        setLocal('payments', this.payments);
        changed = true;
      }
      if (Array.isArray(remote.complaints)) {
        this.complaints = sanitizeComplaints(remote.complaints);
        setLocal('complaints', this.complaints);
        changed = true;
      }
      if (Array.isArray(remote.announcements)) {
        this.announcements = remote.announcements;
        setLocal('announcements', this.announcements);
        changed = true;
      }
      if (Array.isArray(remote.readAnnouncementIds)) {
        const merged = new Set<string>([
          ...remote.readAnnouncementIds,
          ...Array.from(this.pendingReadAnnouncementIds),
        ]);
        this.readAnnouncementIds = Array.from(merged);
        const email = getActiveUserEmail();
        if (email) setUserReadAnnouncements(email, this.readAnnouncementIds);
        changed = true;
      }
      if (Array.isArray(remote.auditLogs)) {
        this.auditLogs = sanitizeAuditLogs(remote.auditLogs);
        setLocal('auditLogs', this.auditLogs);
        changed = true;
      }

      if (!this.hasSyncedAuthenticated) {
        this.hasSyncedAuthenticated = true;
        changed = true;
      }

      this.rebuildNotifications();

      if (changed) {
        this.notify();
      }
    } catch (err) {
      console.warn('[MockStore] Cloud sync notice:', err);
    }
  }

  static async forceSync() {
    return this.initCloudSync();
  }

  static resetSessionForUser(email?: string) {
    const norm = String(email || '').trim().toLowerCase();
    this.pendingReadAnnouncementIds.clear();
    this.readAnnouncementIds = norm ? getUserReadAnnouncements(norm) : [];
    this.hasSyncedAuthenticated = false;
    this.rebuildNotifications();
    this.notify();
  }

  static clearPersonalDataOnLogout() {
    this.submissions = [];
    this.payments = [];
    this.complaints = [];
    this.auditLogs = [];
    this.readAnnouncementIds = [];
    this.pendingReadAnnouncementIds.clear();
    this.hasSyncedAuthenticated = false;
    setLocal('submissions', []);
    setLocal('payments', []);
    setLocal('complaints', []);
    setLocal('auditLogs', []);
    this.rebuildNotifications();
    this.notify();
  }

  // --- Getters ---
  static getCourses(): Course[] {
    return this.courses;
  }

  static getCourseRep(): CourseRepresentative {
    return this.courseRep;
  }

  static getNotes(): CourseNote[] {
    return this.notes;
  }

  static getTimetable(): TimetableEntry[] {
    return this.timetable;
  }

  static getVenues(): LectureVenue[] {
    return this.venues;
  }

  static getAssignments(): Assignment[] {
    return this.assignments;
  }

  static getSubmissions(): AssignmentSubmission[] {
    return this.submissions;
  }

  static getPayments(): PaymentRecord[] {
    return this.payments;
  }

  static getComplaints(): Complaint[] {
    return this.complaints;
  }

  static getAnnouncements(): Announcement[] {
    return this.announcements;
  }

  static getReadAnnouncementIds(): string[] {
    return this.readAnnouncementIds;
  }

  static getUnreadAnnouncements(): Announcement[] {
    return (this.announcements || []).filter((a) => !this.readAnnouncementIds.includes(a.id));
  }

  static hasSyncedAuthenticatedState(): boolean {
    return this.hasSyncedAuthenticated;
  }

  static getAuditLogs(): AuditLog[] {
    return this.auditLogs;
  }

  static getNotifications(): AppNotification[] {
    return this.notifications;
  }

  // --- Confirmed Sequential Server-Verified Mutators ---
  static async updateCourseRep(
    updates: Partial<CourseRepresentative> & { photoBase64?: string; photoFileName?: string; mimeType?: string },
    _adminName: string
  ): Promise<MutationResult<CourseRepresentative>> {
    const res = await ApiSync.updateCourseRepRemotely(updates);
    if (!res.success) {
      return { success: false, error: res.error || 'Failed to save Course Representative update.' };
    }
    if (res.record) {
      this.courseRep = res.record;
      setLocal('courseRep', this.courseRep);
    }
    this.notify();
    await this.forceSync();
    return { success: true, record: this.courseRep };
  }

  static async addNote(
    note: Omit<CourseNote, 'id' | 'uploadDate'> & { fileBase64?: string; mimeType?: string },
    adminName: string
  ): Promise<MutationResult<CourseNote>> {
    const res = await ApiSync.uploadNoteRemotely({
      courseCode: note.courseCode,
      lectureNumber: note.lectureNumber,
      topic: note.topic,
      description: note.description,
      fileName: note.fileName,
      fileSize: note.fileSize,
      fileBase64: note.fileBase64,
      mimeType: note.mimeType,
      uploadedBy: adminName,
    });

    if (!res.success || !res.record) {
      return { success: false, error: res.error || 'Server rejected lecture note upload.' };
    }

    const savedNote: CourseNote = res.record;
    this.notes = [savedNote, ...this.notes.filter((n) => n.id !== savedNote.id)];
    setLocal('notes', this.notes);
    this.broadcastNotification({
      title: `New Note: ${savedNote.courseCode}`,
      message: `Lecture ${savedNote.lectureNumber}: "${savedNote.topic}" has been published.`,
      type: 'notes',
      link: `/notes/${savedNote.courseCode}`
    });
    this.notify();
    await this.forceSync();
    return { success: true, record: savedNote };
  }

  static async updateNote(
    id: string,
    updates: Partial<CourseNote> & { fileBase64?: string; mimeType?: string },
    _adminName: string
  ): Promise<MutationResult<CourseNote>> {
    const res = await ApiSync.updateNoteRemotely({ id, ...updates });
    if (!res.success || !res.record) {
      return { success: false, error: res.error || 'Failed to update lecture note on server.' };
    }
    const savedNote: CourseNote = res.record;
    this.notes = this.notes.map((n) => (n.id === id ? savedNote : n));
    setLocal('notes', this.notes);
    this.notify();
    await this.forceSync();
    return { success: true, record: savedNote };
  }

  static async deleteNote(id: string, _adminName: string): Promise<MutationResult> {
    const res = await ApiSync.deleteNoteRemotely(id);
    if (!res.success) {
      return { success: false, error: res.error || 'Failed to delete lecture note on server.' };
    }
    this.notes = this.notes.filter((n) => n.id !== id);
    setLocal('notes', this.notes);
    this.notify();
    await this.forceSync();
    return { success: true };
  }

  static async addTimetableEntry(entry: Omit<TimetableEntry, 'id'>, _adminName: string): Promise<MutationResult<TimetableEntry>> {
    const res = await ApiSync.addTimetableClassRemotely(entry);
    if (!res.success || !res.record) {
      return { success: false, error: res.error || 'Failed to save timetable class on server.' };
    }
    const saved: TimetableEntry = res.record;
    this.timetable = [...this.timetable.filter((t) => t.id !== saved.id), saved];
    setLocal('timetable', this.timetable);
    this.broadcastNotification({
      title: `Timetable Updated: ${saved.courseCode}`,
      message: `${saved.courseCode} scheduled for ${saved.dayOfWeek} at ${saved.startTime} in ${saved.venue}.`,
      type: 'timetable',
      link: '/timetable'
    });
    this.notify();
    await this.forceSync();
    return { success: true, record: saved };
  }

  static async editTimetableEntry(id: string, updates: Partial<TimetableEntry>, _adminName: string): Promise<MutationResult<TimetableEntry>> {
    const res = await ApiSync.editTimetableClassRemotely(id, updates);
    if (!res.success) {
      return { success: false, error: res.error || 'Failed to update timetable class.' };
    }
    this.timetable = this.timetable.map((tt) => (tt.id === id ? (res.record || { ...tt, ...updates }) : tt));
    setLocal('timetable', this.timetable);
    this.notify();
    await this.forceSync();
    return { success: true, record: res.record };
  }

  static async deleteTimetableEntry(id: string, _adminName: string): Promise<MutationResult> {
    const res = await ApiSync.deleteTimetableClassRemotely(id);
    if (!res.success) {
      return { success: false, error: res.error || 'Failed to delete timetable class.' };
    }
    this.timetable = this.timetable.filter((tt) => tt.id !== id);
    setLocal('timetable', this.timetable);
    this.notify();
    await this.forceSync();
    return { success: true };
  }

  static async updateVenue(courseCode: string, venueName: string, changeNotice: string, _adminName: string): Promise<MutationResult<LectureVenue>> {
    const res = await ApiSync.updateVenueRemotely(courseCode, venueName, changeNotice);
    if (!res.success) {
      return { success: false, error: res.error || 'Failed to update lecture venue.' };
    }
    this.venues = this.venues.map((v) =>
      v.courseCode === courseCode ? (res.record || { ...v, venueName, isChanged: true, changeNotice }) : v
    );
    this.timetable = this.timetable.map((t) =>
      t.courseCode === courseCode ? { ...t, venue: venueName } : t
    );
    setLocal('venues', this.venues);
    setLocal('timetable', this.timetable);
    this.broadcastNotification({
      title: `Venue Alert: ${courseCode}`,
      message: `Lecture venue changed to ${venueName}. ${changeNotice || ''}`,
      type: 'venue',
      link: '/venues'
    });
    this.notify();
    await this.forceSync();
    return { success: true, record: res.record };
  }

  static async addAssignment(assign: Omit<Assignment, 'id' | 'createdAt'>, _adminName: string): Promise<MutationResult<Assignment>> {
    const res = await ApiSync.createAssignmentRemotely(assign);
    if (!res.success || !res.record) {
      return { success: false, error: res.error || 'Failed to publish assignment on server.' };
    }
    const saved: Assignment = res.record;
    this.assignments = [saved, ...this.assignments.filter((a) => a.id !== saved.id)];
    setLocal('assignments', this.assignments);
    this.broadcastNotification({
      title: `New Assignment: ${saved.courseCode}`,
      message: `"${saved.title}" posted. Due: ${new Date(saved.dueDate).toLocaleDateString()}.`,
      type: 'assignment',
      link: '/assignments'
    });
    this.notify();
    await this.forceSync();
    return { success: true, record: saved };
  }

  static async updateAssignment(
    id: string,
    updates: Partial<Assignment>,
    _adminName: string
  ): Promise<MutationResult<Assignment>> {
    const res = await ApiSync.updateAssignmentRemotely(id, updates);
    if (!res.success || !res.record) {
      return { success: false, error: res.error || 'Failed to update assignment on server.' };
    }
    const saved: Assignment = res.record;
    this.assignments = this.assignments.map((a) => (a.id === id ? saved : a));
    setLocal('assignments', this.assignments);
    this.notify();
    await this.forceSync();
    return { success: true, record: saved };
  }

  static async deleteAssignment(id: string, _adminName: string): Promise<MutationResult> {
    const res = await ApiSync.deleteAssignmentRemotely(id);
    if (!res.success) {
      return { success: false, error: res.error || 'Failed to delete assignment on server.' };
    }
    this.assignments = this.assignments.filter((a) => a.id !== id);
    setLocal('assignments', this.assignments);
    this.notify();
    await this.forceSync();
    return { success: true };
  }

  static async submitAssignment(_submission: Omit<AssignmentSubmission, 'id' | 'submittedAt'> & { fileBase64?: string; mimeType?: string }): Promise<MutationResult<AssignmentSubmission>> {
    return {
      success: false,
      error: 'Online assignment submission through the website has been disabled. Please review the assignment instructions and submit as directed by your lecturer.',
    };
  }

  static async gradeSubmission(id: string, grade: number, feedback: string, _adminName: string): Promise<MutationResult<AssignmentSubmission>> {
    const res = await ApiSync.gradeSubmissionRemotely(id, grade, feedback);
    if (!res.success) {
      return { success: false, error: res.error || 'Failed to save grade.' };
    }
    this.submissions = this.submissions.map((s) => (s.id === id ? (res.record || { ...s, grade, feedback }) : s));
    setLocal('submissions', this.submissions);
    this.notify();
    await this.forceSync();
    return { success: true, record: res.record };
  }

  // Payments (₦500 OPay Transfer)
  static async submitPayment(record: Omit<PaymentRecord, 'id' | 'status' | 'createdAt'>): Promise<MutationResult<PaymentRecord>> {
    const res = await ApiSync.submitPaymentRemotely(record);
    if (!res.success || !res.record) {
      return { success: false, error: res.error || 'Failed to submit payment proof to server.' };
    }
    const saved: PaymentRecord = res.record;
    this.payments = [saved, ...this.payments.filter((p) => p.id !== saved.id)];
    setLocal('payments', this.payments);
    this.notify();
    await this.forceSync();
    return { success: true, record: saved };
  }

  static async approvePayment(paymentId: string, adminName: string): Promise<MutationResult<PaymentRecord>> {
    const target = this.payments.find((p) => p.id === paymentId);
    const ok = await ApiSync.updatePaymentStatusRemotely({
      id: paymentId,
      status: 'APPROVED',
      approvedBy: adminName,
      studentId: target?.studentId,
      studentEmail: target?.studentEmail,
    });
    if (!ok) {
      return { success: false, error: 'Server failed to approve payment.' };
    }
    let updatedRec: PaymentRecord | undefined;
    this.payments = this.payments.map((p) => {
      if (p.id === paymentId) {
        updatedRec = { ...p, status: 'APPROVED', approvedBy: adminName, approvedAt: new Date().toISOString() };
        return updatedRec;
      }
      return p;
    });
    setLocal('payments', this.payments);
    if (target?.studentId) this.updateStudentPaymentStatus(target.studentId, 'APPROVED');
    this.notify();
    await this.forceSync();
    return { success: true, record: updatedRec };
  }

  static async rejectPayment(paymentId: string, reason: string, _adminName: string): Promise<MutationResult<PaymentRecord>> {
    const target = this.payments.find((p) => p.id === paymentId);
    const ok = await ApiSync.updatePaymentStatusRemotely({
      id: paymentId,
      status: 'REJECTED',
      rejectionReason: reason,
      studentId: target?.studentId,
      studentEmail: target?.studentEmail,
    });
    if (!ok) {
      return { success: false, error: 'Server failed to reject payment.' };
    }
    let updatedRec: PaymentRecord | undefined;
    this.payments = this.payments.map((p) => {
      if (p.id === paymentId) {
        updatedRec = { ...p, status: 'REJECTED', rejectionReason: reason || 'Transaction could not be verified in OPay history.' };
        return updatedRec;
      }
      return p;
    });
    setLocal('payments', this.payments);
    if (target?.studentId) this.updateStudentPaymentStatus(target.studentId, 'REJECTED');
    this.notify();
    await this.forceSync();
    return { success: true, record: updatedRec };
  }

  static async setUserCourseAccess(studentId: string, status: 'APPROVED' | 'UNPAID' | 'PENDING' | 'REJECTED', _adminName: string): Promise<MutationResult> {
    const ok = await ApiSync.updateUserAccessRemotely(studentId, status);
    if (!ok) {
      return { success: false, error: 'Failed to update student course access on server.' };
    }
    this.updateStudentPaymentStatus(studentId, status);
    this.notify();
    await this.forceSync();
    return { success: true };
  }

  private static updateStudentPaymentStatus(studentId: string, status: 'APPROVED' | 'REJECTED' | 'PENDING' | 'UNPAID') {
    const users = getLocal<UserProfile[]>('registered_users', []);
    const updated = users.map((u) => (u.id === studentId ? { ...u, paymentStatus: status as any } : u));
    setLocal('registered_users', updated);

    const current = getLocal<UserProfile | null>('current_user', null);
    if (current && current.id === studentId) {
      current.paymentStatus = status as any;
      setLocal('current_user', current);
    }
  }

  // Complaints & Customer Service
  static async submitComplaint(complaint: Omit<Complaint, 'id' | 'status' | 'createdAt' | 'responses'>): Promise<MutationResult<Complaint>> {
    const res = await ApiSync.submitComplaintRemotely(complaint);
    if (!res.success || !res.record) {
      return { success: false, error: res.error || 'Failed to submit support ticket.' };
    }
    const saved: Complaint = res.record;
    this.complaints = [saved, ...this.complaints.filter((c) => c.id !== saved.id)];
    setLocal('complaints', this.complaints);
    this.notify();
    await this.forceSync();
    return { success: true, record: saved };
  }

  static async respondToComplaint(complaintId: string, responseText: string, adminName: string): Promise<MutationResult<Complaint>> {
    const res = await ApiSync.replyComplaintRemotely(complaintId, responseText);
    if (!res.success) {
      return { success: false, error: res.error || 'Failed to send complaint reply.' };
    }
    this.complaints = this.complaints.map((c) => {
      if (c.id === complaintId) {
        return res.record || {
          ...c,
          status: 'IN_PROGRESS' as const,
          responses: [
            ...c.responses,
            {
              id: 'resp-' + Date.now(),
              complaintId,
              responderName: adminName,
              responderRole: 'Admin / Course Rep',
              message: responseText,
              createdAt: new Date().toISOString()
            }
          ]
        };
      }
      return c;
    });
    setLocal('complaints', this.complaints);
    this.notify();
    await this.forceSync();
    return { success: true, record: res.record };
  }

  static async updateComplaintStatus(complaintId: string, status: 'OPEN' | 'IN_PROGRESS' | 'RESOLVED', _adminName: string): Promise<MutationResult<Complaint>> {
    const res = await ApiSync.updateComplaintStatusRemotely(complaintId, status);
    if (!res.success) {
      return { success: false, error: res.error || 'Failed to update complaint status.' };
    }
    this.complaints = this.complaints.map((c) => (c.id === complaintId ? { ...c, status } : c));
    setLocal('complaints', this.complaints);
    this.notify();
    await this.forceSync();
    return { success: true, record: res.record };
  }

  // Announcements
  static async addAnnouncement(ann: Omit<Announcement, 'id' | 'createdAt'>, _adminName: string): Promise<MutationResult<Announcement>> {
    const res = await ApiSync.publishAnnouncementRemotely(ann);
    if (!res.success || !res.record) {
      return { success: false, error: res.error || 'Failed to publish announcement on server.' };
    }
    const saved: Announcement = res.record;
    this.announcements = [saved, ...this.announcements.filter((a) => a.id !== saved.id)];
    setLocal('announcements', this.announcements);
    this.rebuildNotifications();
    this.notify();
    await this.forceSync();
    return { success: true, record: saved };
  }

  static async deleteAnnouncement(id: string, _adminName: string): Promise<MutationResult> {
    const res = await ApiSync.deleteAnnouncementRemotely(id);
    if (!res.success) {
      return { success: false, error: res.error || 'Failed to delete announcement on server.' };
    }
    this.announcements = this.announcements.filter((a) => a.id !== id);
    this.readAnnouncementIds = this.readAnnouncementIds.filter((rid) => rid !== id);
    setLocal('announcements', this.announcements);
    this.rebuildNotifications();
    this.notify();
    await this.forceSync();
    return { success: true };
  }

  static async markAnnouncementRead(id: string): Promise<MutationResult> {
    if (!id) return { success: false, error: 'Announcement ID is required.' };
    this.pendingReadAnnouncementIds.add(id);
    if (!this.readAnnouncementIds.includes(id)) {
      this.readAnnouncementIds = [...this.readAnnouncementIds, id];
    }
    const email = getActiveUserEmail();
    if (email) setUserReadAnnouncements(email, this.readAnnouncementIds);
    this.rebuildNotifications();
    this.notify();

    try {
      const res = await ApiSync.markAnnouncementsReadRemotely({ id });
      if (res.success && Array.isArray(res.readAnnouncementIds)) {
        const merged = new Set<string>([
          ...res.readAnnouncementIds,
          ...Array.from(this.pendingReadAnnouncementIds),
        ]);
        this.readAnnouncementIds = Array.from(merged);
        if (email) setUserReadAnnouncements(email, this.readAnnouncementIds);
        this.rebuildNotifications();
        this.notify();
      }
      return { success: res.success, error: res.error };
    } catch (err: any) {
      return { success: false, error: err?.message || 'Failed to mark announcement read.' };
    } finally {
      this.pendingReadAnnouncementIds.delete(id);
    }
  }

  static async markAllAnnouncementsRead(): Promise<MutationResult> {
    const allIds = (this.announcements || []).map((a) => a.id);
    allIds.forEach((id) => this.pendingReadAnnouncementIds.add(id));
    this.readAnnouncementIds = Array.from(new Set([...this.readAnnouncementIds, ...allIds]));
    const email = getActiveUserEmail();
    if (email) setUserReadAnnouncements(email, this.readAnnouncementIds);
    this.rebuildNotifications();
    this.notify();

    try {
      const res = await ApiSync.markAnnouncementsReadRemotely({
        markAll: true,
        announcementIds: allIds,
      });
      if (res.success && Array.isArray(res.readAnnouncementIds)) {
        const merged = new Set<string>([
          ...res.readAnnouncementIds,
          ...Array.from(this.pendingReadAnnouncementIds),
        ]);
        this.readAnnouncementIds = Array.from(merged);
        if (email) setUserReadAnnouncements(email, this.readAnnouncementIds);
        this.rebuildNotifications();
        this.notify();
      }
      return { success: res.success, error: res.error };
    } catch (err: any) {
      return { success: false, error: err?.message || 'Failed to clear announcements.' };
    } finally {
      allIds.forEach((id) => this.pendingReadAnnouncementIds.delete(id));
    }
  }

  // Notifications
  static broadcastNotification(notif: Omit<AppNotification, 'id' | 'createdAt' | 'isRead'>) {
    const newNotif: AppNotification = {
      ...notif,
      id: 'notif-' + Date.now(),
      isRead: false,
      createdAt: new Date().toISOString()
    };
    this.localNotifications = [newNotif, ...this.localNotifications];
    setLocal('notifications', this.localNotifications);
    this.rebuildNotifications();
    this.notify();
  }

  static markNotificationRead(id: string) {
    if (id.startsWith('notif-ann-')) {
      const annId = id.slice('notif-ann-'.length);
      void this.markAnnouncementRead(annId);
      return;
    }
    this.localNotifications = this.localNotifications.map((n) => (n.id === id ? { ...n, isRead: true } : n));
    setLocal('notifications', this.localNotifications);
    this.rebuildNotifications();
    this.notify();
  }

  static markAllNotificationsRead() {
    this.localNotifications = this.localNotifications.map((n) => ({ ...n, isRead: true }));
    setLocal('notifications', this.localNotifications);
    void this.markAllAnnouncementsRead();
  }

  // Audit Logs
  static logAction(adminName: string, action: string, details: string) {
    const log: AuditLog = {
      id: 'log-' + Date.now(),
      adminName,
      action,
      details,
      timestamp: new Date().toISOString()
    };
    this.auditLogs = [log, ...this.auditLogs];
    setLocal('auditLogs', this.auditLogs);
  }
}
