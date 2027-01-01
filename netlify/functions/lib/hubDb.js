// Central Database, Authentication, RBAC & File Store Engine for UNICAL CS HUB
// Works seamlessly across Netlify Blobs (production), local file store (testing/dev),
// and optional Supabase PostgreSQL synchronization when service credentials are provided.

import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { getStore } from '@netlify/blobs';
import {
  getSupabaseServerConfig,
  uploadFileToSupabaseStorage,
  downloadFileFromSupabaseStorage,
  deleteFileFromSupabaseStorage,
  writeInternalJsonToSupabase,
  readInternalJsonFromSupabase,
  deleteInternalJsonFromSupabase,
} from './supabaseAdmin.js';

export const ADMIN_EMAIL = 'divineinyang636@gmail.com';
export const ALL_ADMIN_PERMISSIONS = [
  'MANAGE_STUDENTS',
  'MANAGE_NOTES',
  'MANAGE_ASSIGNMENTS',
  'VERIFY_PAYMENTS',
  'MANAGE_ANNOUNCEMENTS',
  'MANAGE_NOTIFICATIONS',
  'VIEW_ACTIVITY',
  'MANAGE_COMPLAINTS',
];
const STORE_NAME = 'unical_hub_global_db';
const FILE_STORE_NAME = 'unical_hub_files';
const TOKEN_TTL_MS = 1000 * 60 * 60 * 24 * 14; // 14 days
const OTP_TTL_MS = 1000 * 60 * 10; // 10 minutes

// Process-level memory fallback (when neither Blobs nor disk dir is available)
const memoryStores = new Map();

function getMemoryStore(name) {
  if (!memoryStores.has(name)) memoryStores.set(name, new Map());
  const map = memoryStores.get(name);
  return {
    async get(key, opts = {}) {
      const val = map.get(key);
      if (val === undefined) return null;
      if (opts.type === 'json') return typeof val === 'string' ? JSON.parse(val) : val;
      return val;
    },
    async setJSON(key, value) {
      map.set(key, JSON.parse(JSON.stringify(value)));
    },
    async delete(key) {
      map.delete(key);
    },
  };
}

function getDiskStore(dir, name) {
  const storeDir = path.join(dir, name);
  fs.mkdirSync(storeDir, { recursive: true });
  const keyToPath = (key) => path.join(storeDir, encodeURIComponent(key) + '.json');
  return {
    async get(key, opts = {}) {
      const p = keyToPath(key);
      if (!fs.existsSync(p)) return null;
      const raw = fs.readFileSync(p, 'utf8');
      return opts.type === 'json' ? JSON.parse(raw) : raw;
    },
    async setJSON(key, value) {
      fs.writeFileSync(keyToPath(key), JSON.stringify(value, null, 2), 'utf8');
    },
    async delete(key) {
      const p = keyToPath(key);
      if (fs.existsSync(p)) fs.unlinkSync(p);
    },
  };
}

function openBlobStore(name) {
  const localDir = process.env.HUB_LOCAL_STORE_DIR;
  if (localDir) {
    return getDiskStore(localDir, name);
  }
  try {
    return getStore({ name, consistency: 'strong' });
  } catch (err) {
    const inProd = Boolean(process.env.NETLIFY || process.env.CONTEXT || process.env.SITE_ID);
    if (inProd) {
      console.error(`[hubDb] CRITICAL: Netlify Blobs unavailable for "${name}":`, err.message);
    } else {
      console.warn(`[hubDb] Blobs store "${name}" fallback notice:`, err.message);
    }
    const mem = getMemoryStore(name);
    mem._isMemory = true;
    return mem;
  }
}

async function readKey(store, key, fallback = null) {
  try {
    const val = await store.get(key, { type: 'json', consistency: 'strong' });
    return val === null || val === undefined ? fallback : val;
  } catch (err) {
    if (err?.name === 'BlobsConsistencyError' || String(err?.message || '').includes('uncachedEdgeURL')) {
      try {
        const val = await store.get(key, { type: 'json' });
        return val === null || val === undefined ? fallback : val;
      } catch {
        return fallback;
      }
    }
    return fallback;
  }
}

async function writeKey(store, key, value) {
  await store.setJSON(key, value);
}

// ============================================================
// DEFAULT DEPARTMENTAL SEED DATA (Initialized ONLY if absent)
// ============================================================
export const INITIAL_COURSES = [
  {
    code: 'COS101',
    title: 'Introduction to Computer Sciences',
    creditUnits: 3,
    lecturer: 'Dr. A. E. Effiong',
    description: 'Foundations of computing, binary arithmetic, computer architecture, algorithms, and computing history.',
  },
  {
    code: 'CSC181',
    title: 'Computer Laboratory IA',
    creditUnits: 2,
    lecturer: 'Mr. B. O. Okon',
    description: 'Practical hands-on computing laboratory, operating system utilities, basic CLI, and typing proficiencies.',
  },
  {
    code: 'GST111',
    title: 'Communication in English',
    creditUnits: 2,
    lecturer: 'Prof. M. U. Bassey',
    description: 'Grammar, sentence structures, essay writing, comprehension, and academic communication skills.',
  },
  {
    code: 'MTH101',
    title: 'Elementary Mathematics 1',
    creditUnits: 3,
    lecturer: 'Dr. P. N. Asuquo',
    description: 'Sets, relations, real number system, algebraic expressions, trigonometry, and analytical geometry.',
  },
  {
    code: 'PHY101',
    title: 'Introduction to Physics I',
    creditUnits: 3,
    lecturer: 'Dr. E. O. Akpan',
    description: 'Mechanics, properties of matter, thermal physics, waves, and fundamental harmonic oscillations.',
  },
  {
    code: 'PHY107',
    title: 'General Physics Practical I',
    creditUnits: 1,
    lecturer: 'Engr. K. I. Edet',
    description: 'Laboratory experiments in mechanics, heat, optics, and experimental uncertainty measurements.',
  },
  {
    code: 'STA111',
    title: 'Basic Statistics',
    creditUnits: 2,
    lecturer: 'Dr. Mrs. H. O. Archibong',
    description: 'Frequency distributions, measures of central tendency, dispersion, probability, and hypothesis testing.',
  },
];

export const INITIAL_COURSE_REP = {
  id: 'rep-01',
  fullName: 'LEGEND',
  position: '100 Level Course Representative',
  department: 'Computer Science Department, UNICAL',
  level: '100 Level',
  phone: '08139651907',
  email: ADMIN_EMAIL,
  photoUrl: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=400&q=80',
  updatedAt: '2026-11-15T08:00:00Z',
};

export const INITIAL_ADMIN_USER = {
  id: 'user-admin-divine',
  email: ADMIN_EMAIL,
  fullName: 'LEGEND',
  matricNumber: '23/095144000',
  role: 'admin',
  isEmailVerified: true,
  paymentStatus: 'APPROVED',
  avatarUrl: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=300&q=80',
  createdAt: '2026-11-01T08:00:00Z',
};

export const INITIAL_NOTES = [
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
    uploadedBy: 'Course Rep LEGEND',
  },
  {
    id: 'note-cos-02',
    courseCode: 'COS101',
    lectureNumber: 2,
    topic: 'Binary Representation & Logic Circuits',
    description: "Number bases conversion (Binary, Octal, Hexadecimal), two's complement, logic gates (AND, OR, NOT, NAND, NOR, XOR).",
    fileUrl: 'https://www.w3.org/WAI/ER/tests/xhtml/testfiles/resources/pdf/dummy.pdf',
    fileName: 'COS101_Lecture2_Binary_Arithmetic.pdf',
    fileSize: '2.1 MB',
    uploadDate: '2026-11-15T14:30:00Z',
    uploadedBy: 'Course Rep LEGEND',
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
    uploadedBy: 'Course Rep LEGEND',
  },
  {
    id: 'note-mth-01',
    courseCode: 'MTH101',
    lectureNumber: 1,
    topic: 'Set Theory & Mathematical Induction',
    description: "Venn diagrams, set operations, De Morgan's laws, and principle of mathematical induction with solved examples.",
    fileUrl: 'https://www.w3.org/WAI/ER/tests/xhtml/testfiles/resources/pdf/dummy.pdf',
    fileName: 'MTH101_Set_Theory_Module1.pdf',
    fileSize: '3.2 MB',
    uploadDate: '2026-11-08T11:00:00Z',
    uploadedBy: 'Course Rep LEGEND',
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
    uploadedBy: 'Course Rep LEGEND',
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
    uploadedBy: 'Course Rep LEGEND',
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
    uploadedBy: 'Course Rep LEGEND',
  },
];

export const INITIAL_TIMETABLE = [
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
    academicYear: '2026/2027',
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
    academicYear: '2026/2027',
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
    academicYear: '2026/2027',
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
    academicYear: '2026/2027',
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
    academicYear: '2026/2027',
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
    academicYear: '2026/2027',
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
    academicYear: '2026/2027',
  },
];

export const INITIAL_VENUES = [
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
  },
];

export const INITIAL_ASSIGNMENTS = [
  {
    id: 'assign-1',
    courseCode: 'COS101',
    title: 'Assignment 1: Number Systems Conversion & Logic Circuit Simulation',
    instructions: '1. Convert (11010110.101)_2 to decimal, octal, and hexadecimal.\n2. Design a circuit that implements a 2-bit full adder using only NAND gates.\n3. Type your solution or clearly write and scan to PDF.',
    dueDate: '2026-11-28T23:59:00Z',
    maxScore: 20,
    createdBy: 'Dr. A. E. Effiong',
    createdAt: '2026-11-18T10:00:00Z',
  },
  {
    id: 'assign-2',
    courseCode: 'STA111',
    title: 'Assignment 1: Calculation of Mean, Variance & Standard Deviation',
    instructions: 'Given the frequency table of test scores uploaded in lecture note 1, calculate the Mean, Variance, Standard Deviation, and semi-interquartile range. Show all step-by-step working.',
    dueDate: '2026-11-30T17:00:00Z',
    maxScore: 15,
    createdBy: 'Dr. Mrs. H. O. Archibong',
    createdAt: '2026-11-19T14:00:00Z',
  },
];

export const INITIAL_ANNOUNCEMENTS = [
  {
    id: 'ann-1',
    title: 'Welcome to Department of Computer Science (100 Level)',
    content: 'All fresh 100 level students are warmly welcomed to the 2026/2027 Academic Session. Please ensure you make your ₦1,000 departmental access payment via OPay and submit your transaction reference to unlock all course lecture notes and materials.',
    priority: 'URGENT',
    targetLevel: '100',
    authorName: 'LEGEND (Course Rep)',
    createdAt: '2026-11-15T08:00:00Z',
  },
  {
    id: 'ann-2',
    title: 'CSC181 Practical Lab Guidelines & Software Setup',
    content: 'Please come to the Departmental Hardware Lab with your student ID card this Wednesday. Check the CSC181 syllabus inside the course notes tab.',
    priority: 'NORMAL',
    targetLevel: '100',
    authorName: 'Course Rep Desk',
    createdAt: '2026-11-18T12:00:00Z',
  },
];

// ============================================================
// MIGRATION & COLLECTION INITIALIZATION
// ============================================================
function sanitizeUsersList(list) {
  if (!Array.isArray(list)) return [INITIAL_ADMIN_USER];
  const filtered = list.filter((u) => {
    if (!u || !u.email) return false;
    const em = u.email.trim().toLowerCase();
    return (
      em !== 'emeka@example.com' &&
      em !== 'blessing@example.com' &&
      u.id !== 'student-emeka' &&
      u.id !== 'student-blessing'
    );
  });
  const map = new Map();
  for (const u of filtered) {
    const em = u.email.trim().toLowerCase();
    const role = em === ADMIN_EMAIL ? 'admin' : 'student';
    map.set(em, { ...u, email: em, role });
  }
  if (!map.has(ADMIN_EMAIL)) {
    map.set(ADMIN_EMAIL, INITIAL_ADMIN_USER);
  }
  return Array.from(map.values());
}

export async function ensureInitialized() {
  const store = openBlobStore(STORE_NAME);
  let meta = await readKey(store, 'meta', null);
  if (meta && meta.initialized) {
    return store;
  }

  // Check if legacy monolithic 'hub_state' exists and migrate without data loss
  const legacy = await readKey(store, 'hub_state', null);

  const courses = (legacy && Array.isArray(legacy.courses) && legacy.courses.length > 0)
    ? legacy.courses
    : INITIAL_COURSES;
  const courseRep = (legacy && legacy.courseRep && legacy.courseRep.fullName)
    ? legacy.courseRep
    : INITIAL_COURSE_REP;
  const notes = (legacy && Array.isArray(legacy.notes))
    ? legacy.notes
    : INITIAL_NOTES;
  const timetable = (legacy && Array.isArray(legacy.timetable))
    ? legacy.timetable
    : INITIAL_TIMETABLE;
  const venues = (legacy && Array.isArray(legacy.venues))
    ? legacy.venues
    : INITIAL_VENUES;
  const assignments = (legacy && Array.isArray(legacy.assignments))
    ? legacy.assignments
    : INITIAL_ASSIGNMENTS;
  const announcements = (legacy && Array.isArray(legacy.announcements))
    ? legacy.announcements
    : INITIAL_ANNOUNCEMENTS;
  const users = sanitizeUsersList(legacy?.users);
  const payments = Array.isArray(legacy?.payments) ? legacy.payments : [];
  const submissions = Array.isArray(legacy?.submissions) ? legacy.submissions : [];
  const complaints = Array.isArray(legacy?.complaints) ? legacy.complaints : [];
  const auditLogs = Array.isArray(legacy?.auditLogs) ? legacy.auditLogs : [
    {
      id: 'log-1',
      adminName: 'LEGEND',
      action: 'PORTAL_CENTRAL_INIT',
      details: 'Initialized UNICAL CS HUB centralized database store.',
      timestamp: new Date().toISOString(),
    },
  ];

  // Move any legacy brevoApiKey / emailConfig into private_secrets
  const existingSecrets = await readKey(store, 'private_secrets', {});
  const signingSecret = existingSecrets.signingSecret || crypto.randomBytes(32).toString('hex');
  const brevoApiKey = existingSecrets.brevoApiKey || legacy?.emailConfig?.apiKey || legacy?.brevoApiKey || '';
  const geminiApiKey = existingSecrets.geminiApiKey || '';

  await writeKey(store, 'private_secrets', { signingSecret, brevoApiKey, geminiApiKey });
  await writeKey(store, 'courses', courses);
  await writeKey(store, 'courseRep', courseRep);
  await writeKey(store, 'notes', notes);
  await writeKey(store, 'timetable', timetable);
  await writeKey(store, 'venues', venues);
  await writeKey(store, 'assignments', assignments);
  await writeKey(store, 'announcements', announcements);
  await writeKey(store, 'users', users);
  await writeKey(store, 'payments', payments);
  await writeKey(store, 'submissions', submissions);
  await writeKey(store, 'complaints', complaints);
  await writeKey(store, 'auditLogs', auditLogs);

  meta = {
    initialized: true,
    version: Date.now(),
    updatedAt: new Date().toISOString(),
    migratedFromLegacy: Boolean(legacy),
  };
  await writeKey(store, 'meta', meta);
  return store;
}

async function bumpVersion(store) {
  const cur = await readKey(store, 'meta', { initialized: true, version: 1 });
  const next = {
    initialized: true,
    version: Math.max((cur?.version || 0) + 1, Date.now()),
    updatedAt: new Date().toISOString(),
  };
  await writeKey(store, 'meta', next);
  return next;
}

async function appendAuditLog(store, adminName, action, details) {
  const logs = await readKey(store, 'auditLogs', []);
  const entry = {
    id: 'log-' + Date.now() + '-' + crypto.randomBytes(2).toString('hex'),
    adminName: adminName || 'LEGEND',
    action,
    details,
    timestamp: new Date().toISOString(),
  };
  await writeKey(store, 'auditLogs', [entry, ...logs.slice(0, 199)]);
  return entry;
}

// ============================================================
// SERVER-SIDE ACTIVITY MONITORING LOGS (ADMIN ONLY)
// ============================================================
const LAST_SEEN_THROTTLE_MS = 60 * 1000;
const DISPLACED_LOG_THROTTLE_MS = 30 * 1000;
const lastSeenMap = new Map();
const displacedLogMap = new Map();

function sanitizeActivitySummary(text) {
  return String(text || '')
    .replace(/\b\d{6}\b/g, '******')
    .slice(0, 320);
}

async function appendActivityLog(
  store,
  {
    type,
    category = 'SYSTEM',
    severity = 'info',
    actorId = '',
    actorName = 'System',
    matricNumber = '',
    actorEmail = '',
    actorRole = 'student',
    summary = '',
  }
) {
  try {
    const logs = await readKey(store, 'private_activity_logs', []);
    const entry = {
      id: 'act-' + Date.now() + '-' + crypto.randomBytes(3).toString('hex'),
      type: String(type || 'EVENT').toUpperCase(),
      category: String(category || 'SYSTEM').toUpperCase(),
      severity: ['info', 'warning', 'security'].includes(severity) ? severity : 'info',
      ...(actorId ? { actorId: String(actorId) } : {}),
      actorName: String(actorName || 'Student').trim() || 'Student',
      ...(matricNumber ? { matricNumber: String(matricNumber).trim().toUpperCase() } : {}),
      ...(actorEmail ? { actorEmail: String(actorEmail).trim().toLowerCase() } : {}),
      actorRole: actorRole === 'admin' ? 'admin' : actorRole === 'public' ? 'public' : 'student',
      summary: sanitizeActivitySummary(summary),
      timestamp: new Date().toISOString(),
    };
    const next = [entry, ...(Array.isArray(logs) ? logs.slice(0, 999) : [])];
    await writeKey(store, 'private_activity_logs', next);
    return entry;
  } catch (err) {
    console.warn('[hubDb] Activity log write notice:', err.message);
    return null;
  }
}

export async function getActivityLogsForAdmin({ search = '', category = 'ALL', dateFilter = 'ALL', page = 1, pageSize = 25 } = {}) {
  const store = await ensureInitialized();
  const [logsRaw, usersRaw] = await Promise.all([
    readKey(store, 'private_activity_logs', []),
    readKey(store, 'users', []),
  ]);
  const logs = Array.isArray(logsRaw) ? logsRaw : [];
  const users = Array.isArray(usersRaw) ? usersRaw : [];

  const now = Date.now();
  const startOfToday = new Date();
  startOfToday.setHours(0, 0, 0, 0);
  const todayMs = startOfToday.getTime();
  const dayAgoMs = now - 24 * 60 * 60 * 1000;

  let loginsToday = 0;
  let failedLoginsToday = 0;
  let securityAlerts = 0;
  let noteAccessCount = 0;

  for (const log of logs) {
    const ts = new Date(log.timestamp).getTime();
    if (log.category === 'LOGIN' && ts >= todayMs) loginsToday++;
    if (log.category === 'FAILED_LOGIN' && ts >= todayMs) failedLoginsToday++;
    if (log.category === 'SECURITY' || log.severity === 'security') securityAlerts++;
    if (log.category === 'NOTES') noteAccessCount++;
  }

  const activeStudents24h = users.filter((u) => {
    if (u.role === 'admin') return false;
    const lastTs = new Date(u.lastActiveAt || u.lastLoginAt || 0).getTime();
    return Number.isFinite(lastTs) && lastTs >= dayAgoMs;
  }).length;

  const summary = {
    totalEvents: logs.length,
    loginsToday,
    failedLoginsToday,
    securityAlerts,
    noteAccessCount,
    activeStudents24h,
  };

  const normSearch = String(search || '').trim().toLowerCase();
  const normCat = String(category || 'ALL').trim().toUpperCase();
  const normDate = String(dateFilter || 'ALL').trim().toUpperCase();

  let minTs = 0;
  let exactDayPrefix = '';
  if (normDate === 'TODAY') minTs = todayMs;
  else if (normDate === '7D') minTs = now - 7 * 24 * 60 * 60 * 1000;
  else if (normDate === '30D') minTs = now - 30 * 24 * 60 * 60 * 1000;
  else if (/^\d{4}-\d{2}-\d{2}$/.test(normDate)) exactDayPrefix = normDate;

  const filtered = logs.filter((item) => {
    if (normCat !== 'ALL' && item.category !== normCat && item.type !== normCat) return false;
    if (minTs > 0) {
      const ts = new Date(item.timestamp).getTime();
      if (!Number.isFinite(ts) || ts < minTs) return false;
    }
    if (exactDayPrefix && !String(item.timestamp || '').startsWith(exactDayPrefix)) return false;
    if (normSearch) {
      const hay = `${item.actorName || ''} ${item.matricNumber || ''} ${item.actorEmail || ''} ${item.summary || ''} ${item.type || ''}`.toLowerCase();
      if (!hay.includes(normSearch)) return false;
    }
    return true;
  });

  const safePageSize = Math.max(5, Math.min(100, Number(pageSize) || 25));
  const totalFiltered = filtered.length;
  const totalPages = Math.max(1, Math.ceil(totalFiltered / safePageSize));
  const safePage = Math.max(1, Math.min(totalPages, Number(page) || 1));
  const start = (safePage - 1) * safePageSize;

  return {
    success: true,
    logs: filtered.slice(start, start + safePageSize),
    totalFiltered,
    page: safePage,
    pageSize: safePageSize,
    totalPages,
    summary,
  };
}

export async function recordNoteFileAccess(callerUser, fileRecord) {
  if (!callerUser || !fileRecord) return;
  const store = await ensureInitialized();
  const bucket = fileRecord.bucketId || 'academic-materials';
  if (bucket !== 'academic-materials') return;

  const notes = await readKey(store, 'notes', []);
  const matched = Array.isArray(notes)
    ? notes.find(
        (n) =>
          (n.fileUrl && n.fileUrl.includes(fileRecord.fileId)) ||
          (fileRecord.fileName && n.fileName === fileRecord.fileName)
      )
    : null;

  await appendActivityLog(store, {
    type: 'NOTE_ACCESSED',
    category: 'NOTES',
    severity: 'info',
    actorId: callerUser.id,
    actorName: callerUser.fullName,
    matricNumber: callerUser.matricNumber,
    actorEmail: callerUser.email,
    actorRole: callerUser.role,
    summary: matched
      ? `Accessed/downloaded ${matched.courseCode} Lec ${matched.lectureNumber}: "${matched.topic}"`
      : `Accessed/downloaded academic file "${fileRecord.fileName || fileRecord.fileId}"`,
  });
}

function hmacDigestHex(secret, value) {
  return crypto.createHmac('sha256', String(secret)).update(String(value)).digest('hex');
}

function hashDeviceIdentifier(secret, deviceId) {
  const clean = String(deviceId || '').trim();
  if (!clean) return '';
  return hmacDigestHex(secret, `device:${clean}`);
}

function hashOtpSecret(secret, normEmail, otpDigits) {
  return hmacDigestHex(secret, `otp:${normEmail}:${normalizeOtpDigits(otpDigits)}`);
}

async function signDeviceChallengeToken(store, normEmail, deviceHash) {
  const secret = await getSigningSecret(store);
  const now = Date.now();
  const payload = {
    typ: 'DEV_CHALLENGE',
    email: normEmail,
    dh: deviceHash,
    iat: now,
    exp: now + 15 * 60 * 1000,
  };
  const headerB64 = base64UrlEncode(JSON.stringify({ alg: 'HS256', typ: 'CHLG' }));
  const payloadB64 = base64UrlEncode(JSON.stringify(payload));
  const data = `${headerB64}.${payloadB64}`;
  const sig = crypto.createHmac('sha256', secret).update(data).digest();
  return `${data}.${base64UrlEncode(sig)}`;
}

async function verifyDeviceChallengeToken(store, rawToken, expectedEmail, expectedDeviceHash) {
  if (!rawToken || typeof rawToken !== 'string') return false;
  const parts = rawToken.trim().split('.');
  if (parts.length !== 3) return false;
  const secret = await getSigningSecret(store);
  const [headerB64, payloadB64, sigB64] = parts;
  const expectedSig = base64UrlEncode(
    crypto.createHmac('sha256', secret).update(`${headerB64}.${payloadB64}`).digest()
  );
  const bufA = Buffer.from(sigB64);
  const bufB = Buffer.from(expectedSig);
  if (bufA.length !== bufB.length || !crypto.timingSafeEqual(bufA, bufB)) return false;
  try {
    const payload = JSON.parse(base64UrlDecode(payloadB64));
    if (!payload || payload.typ !== 'DEV_CHALLENGE') return false;
    if (!payload.exp || Date.now() > payload.exp) return false;
    if (payload.email !== expectedEmail || payload.dh !== expectedDeviceHash) return false;
    return true;
  } catch {
    return false;
  }
}

// ============================================================
// CRYPTOGRAPHY: PASSWORD HASHING & HMAC SESSION TOKENS
// ============================================================
export function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(String(password), salt, 64).toString('hex');
  return { salt, hash, updatedAt: new Date().toISOString() };
}

export function verifyPasswordHash(password, entry) {
  if (!entry || !entry.salt || !entry.hash) return false;
  const candidate = crypto.scryptSync(String(password), entry.salt, 64);
  const stored = Buffer.from(entry.hash, 'hex');
  if (candidate.length !== stored.length) return false;
  return crypto.timingSafeEqual(candidate, stored);
}

async function getSigningSecret(store) {
  const envSecret = (process.env.HUB_AUTH_SECRET || process.env.SESSION_SECRET || '').trim();
  if (envSecret.length >= 16) {
    return envSecret;
  }
  const secrets = await readKey(store, 'private_secrets', {});
  if (secrets?.signingSecret) return secrets.signingSecret;
  const fresh = crypto.randomBytes(32).toString('hex');
  await writeKey(store, 'private_secrets', { ...secrets, signingSecret: fresh });
  return fresh;
}

function base64UrlEncode(input) {
  return Buffer.from(input)
    .toString('base64')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
}

function base64UrlDecode(str) {
  const padded = str.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((str.length + 3) % 4);
  return Buffer.from(padded, 'base64').toString('utf8');
}

async function getAdminAccessForEmail(store, email) {
  const norm = String(email || '').trim().toLowerCase();
  if (!norm) return { isAdmin: false, isSuperAdmin: false, adminRole: null, adminPermissions: [] };
  if (norm === ADMIN_EMAIL) {
    return {
      isAdmin: true,
      isSuperAdmin: true,
      adminRole: 'SUPER_ADMIN',
      adminPermissions: [...ALL_ADMIN_PERMISSIONS],
    };
  }
  const adminsMap = await readKey(store, 'private_admins', {});
  const rec = adminsMap?.[norm];
  if (rec && rec.status === 'ACTIVE') {
    const perms = Array.isArray(rec.permissions)
      ? rec.permissions.filter((p) => ALL_ADMIN_PERMISSIONS.includes(p))
      : [];
    return {
      isAdmin: true,
      isSuperAdmin: false,
      adminRole: 'ADMIN',
      adminPermissions: perms,
    };
  }
  return { isAdmin: false, isSuperAdmin: false, adminRole: null, adminPermissions: [] };
}

export function hasAdminPermission(user, perm) {
  if (!user) return false;
  const norm = String(user.email || '').trim().toLowerCase();
  if (norm === ADMIN_EMAIL || user.adminRole === 'SUPER_ADMIN') return true;
  if (user.role !== 'admin') return false;
  if (!perm) return true;
  const perms = Array.isArray(user.adminPermissions) ? user.adminPermissions : [];
  return perms.includes(perm);
}

export async function signSessionToken(user, sessionId) {
  const store = await ensureInitialized();
  const secret = await getSigningSecret(store);
  const now = Date.now();
  const normEmail = user.email.trim().toLowerCase();
  const access = await getAdminAccessForEmail(store, normEmail);
  const payload = {
    sub: user.id,
    email: normEmail,
    role: access.isAdmin ? 'admin' : 'student',
    adminRole: access.adminRole,
    ...(sessionId ? { sid: sessionId } : {}),
    iat: now,
    exp: now + TOKEN_TTL_MS,
  };
  const headerB64 = base64UrlEncode(JSON.stringify({ alg: 'HS256', typ: 'HUB' }));
  const payloadB64 = base64UrlEncode(JSON.stringify(payload));
  const data = `${headerB64}.${payloadB64}`;
  const sig = crypto.createHmac('sha256', secret).update(data).digest();
  return `${data}.${base64UrlEncode(sig)}`;
}

export async function verifySessionToken(rawHeaderOrToken) {
  if (!rawHeaderOrToken || typeof rawHeaderOrToken !== 'string') return null;
  const token = rawHeaderOrToken.startsWith('Bearer ')
    ? rawHeaderOrToken.slice(7).trim()
    : rawHeaderOrToken.trim();
  const parts = token.split('.');
  if (parts.length !== 3) return null;

  const store = await ensureInitialized();
  const secret = await getSigningSecret(store);
  const [headerB64, payloadB64, sigB64] = parts;
  const expectedSig = base64UrlEncode(
    crypto.createHmac('sha256', secret).update(`${headerB64}.${payloadB64}`).digest()
  );

  const bufA = Buffer.from(sigB64);
  const bufB = Buffer.from(expectedSig);
  if (bufA.length !== bufB.length || !crypto.timingSafeEqual(bufA, bufB)) {
    return null;
  }

  let payload;
  try {
    payload = JSON.parse(base64UrlDecode(payloadB64));
  } catch {
    return null;
  }

  if (!payload?.email || !payload?.exp || Date.now() > payload.exp) {
    return null;
  }

  const [users, securityMap] = await Promise.all([
    readKey(store, 'users', []),
    readKey(store, 'private_security', {}),
  ]);
  const normEmail = payload.email.trim().toLowerCase();
  const access = await getAdminAccessForEmail(store, normEmail);
  const isSuperAdmin = access.isSuperAdmin;
  const isAdmin = access.isAdmin;
  let user = users.find((u) => u.email?.trim().toLowerCase() === normEmail);
  if (!user && isSuperAdmin) {
    user = { ...INITIAL_ADMIN_USER };
  }
  if (!user) return null;

  if (user.isBanned && !isSuperAdmin) {
    return { banned: true, banReason: user.banReason || 'Account suspended', user: null };
  }

  const secEntry = securityMap?.[normEmail];
  if (secEntry && Object.prototype.hasOwnProperty.call(secEntry, 'activeSessionId')) {
    if (!payload.sid || !secEntry.activeSessionId || payload.sid !== secEntry.activeSessionId) {
      const isLoggedOut = secEntry.activeSessionId === null;
      const lastLogged = displacedLogMap.get(normEmail) || 0;
      if (!isLoggedOut && Date.now() - lastLogged > DISPLACED_LOG_THROTTLE_MS) {
        displacedLogMap.set(normEmail, Date.now());
        await appendActivityLog(store, {
          type: 'SESSION_DISPLACED',
          category: 'SECURITY',
          severity: 'security',
          actorId: user.id,
          actorName: user.fullName,
          matricNumber: user.matricNumber,
          actorEmail: normEmail,
          actorRole: isAdmin ? 'admin' : 'student',
          summary: `Blocked access from an invalidated session for ${user.fullName} because another device signed in.`,
        });
      }
      return {
        banned: false,
        sessionDisplaced: !isLoggedOut,
        loggedOut: isLoggedOut,
        user: null,
      };
    }
  }

  const nowMs = Date.now();
  const lastWrite = lastSeenMap.get(normEmail) || 0;
  if (nowMs - lastWrite > LAST_SEEN_THROTTLE_MS) {
    lastSeenMap.set(normEmail, nowMs);
    const nextUsers = users.map((u) =>
      u.email?.trim().toLowerCase() === normEmail ? { ...u, lastActiveAt: new Date(nowMs).toISOString() } : u
    );
    writeKey(store, 'users', nextUsers).catch(() => {});
  }

  return {
    banned: false,
    user: {
      ...user,
      role: isAdmin ? 'admin' : 'student',
      adminRole: access.adminRole,
      adminPermissions: access.adminPermissions,
    },
  };
}

// ============================================================
// SECRETS MANAGEMENT (PRIVATE BLOB ONLY)
// ============================================================
export async function getServerSecrets() {
  const store = await ensureInitialized();
  const secrets = await readKey(store, 'private_secrets', {});
  return {
    brevoApiKey: process.env.BREVO_API_KEY || secrets?.brevoApiKey || '',
    geminiApiKey: process.env.GEMINI_API_KEY || process.env.VITE_GEMINI_API_KEY || secrets?.geminiApiKey || '',
    geminiSource: process.env.GEMINI_API_KEY
      ? 'env:GEMINI_API_KEY'
      : process.env.VITE_GEMINI_API_KEY
      ? 'env:VITE_GEMINI_API_KEY'
      : secrets?.geminiApiKey
      ? 'server_blob'
      : 'none',
    brevoSource: process.env.BREVO_API_KEY
      ? 'env:BREVO_API_KEY'
      : secrets?.brevoApiKey
      ? 'server_blob'
      : 'none',
  };
}

export async function updateServerSecrets(partialSecrets, adminUser) {
  const store = await ensureInitialized();
  const current = await readKey(store, 'private_secrets', {});
  const next = { ...current };
  if (typeof partialSecrets.brevoApiKey === 'string') {
    next.brevoApiKey = partialSecrets.brevoApiKey.trim();
  }
  if (typeof partialSecrets.geminiApiKey === 'string') {
    next.geminiApiKey = partialSecrets.geminiApiKey.trim();
  }
  await writeKey(store, 'private_secrets', next);
  await appendAuditLog(store, adminUser?.fullName, 'UPDATE_SERVER_SECRETS', 'Updated server-side API credentials securely.');
  await bumpVersion(store);
  return { success: true };
}

// ============================================================
// AUTHENTICATION HANDLERS (LOGIN / OTP / REGISTER / PASSWORD)
// ============================================================
function otpStorageMeta(normEmail, type) {
  const emailHash = crypto.createHash('sha256').update(normEmail).digest('hex').slice(0, 32);
  let kind = 'reg';
  let legacyKey = normEmail;
  if (type === 'PASSWORD_RESET_OTP') {
    kind = 'reset';
    legacyKey = `reset_${normEmail}`;
  } else if (type === 'MATRIC_CHANGE_OTP') {
    kind = 'matric';
    legacyKey = `matric_${normEmail}`;
  } else if (type === 'DEVICE_VERIFICATION_OTP') {
    kind = 'device';
    legacyKey = `device_${normEmail}`;
  }
  const blobKey = `private_otp_${kind}_${emailHash}`;
  const supaPath = `otps/${blobKey}.json`;
  return { blobKey, legacyKey, supaPath };
}

function normalizeOtpDigits(code) {
  const raw = String(code || '').trim();
  const digits = raw.replace(/\D/g, '');
  return digits || raw;
}

async function readServerOtpRecord(store, normEmail, type) {
  const { blobKey, legacyKey, supaPath } = otpStorageMeta(normEmail, type);
  const candidates = [];

  const dedicated = await readKey(store, blobKey, null);
  if (dedicated && (dedicated.code || dedicated.codeHash)) candidates.push(dedicated);

  const legacyMap = await readKey(store, 'private_otps', {});
  const legacyRec = legacyMap?.[legacyKey];
  if (legacyRec && (legacyRec.code || legacyRec.codeHash)) candidates.push(legacyRec);

  if (candidates.length === 0) {
    const supaRec = await readInternalJsonFromSupabase(supaPath);
    if (supaRec && (supaRec.code || supaRec.codeHash)) candidates.push(supaRec);
  }

  if (candidates.length === 0) return null;
  candidates.sort((a, b) => (b.createdAt || b.expiresAt || 0) - (a.createdAt || a.expiresAt || 0));
  return candidates[0];
}

async function deleteServerOtpRecord(store, normEmail, type) {
  const { blobKey, legacyKey, supaPath } = otpStorageMeta(normEmail, type);
  try {
    await store.delete(blobKey);
  } catch {}
  try {
    const legacyMap = await readKey(store, 'private_otps', {});
    if (legacyMap && Object.prototype.hasOwnProperty.call(legacyMap, legacyKey)) {
      delete legacyMap[legacyKey];
      await writeKey(store, 'private_otps', legacyMap);
    }
  } catch {}
  await deleteInternalJsonFromSupabase(supaPath);
}

export async function storeServerOtp({ email, code, type, meta }) {
  const store = await ensureInitialized();
  const normEmail = String(email || '').trim().toLowerCase();
  const cleanCode = normalizeOtpDigits(code);
  if (!normEmail || !cleanCode) {
    throw new Error('Valid email and verification code are required.');
  }

  const { blobKey, legacyKey, supaPath } = otpStorageMeta(normEmail, type);
  const existing = await readServerOtpRecord(store, normEmail, type);

  const incomingName = String(meta?.fullName || '').trim();
  const incomingMatric = String(meta?.matricNumber || '').trim().toUpperCase();
  const mergedMeta = {
    fullName:
      incomingName && incomingName.toLowerCase() !== 'student'
        ? incomingName
        : existing?.meta?.fullName || incomingName || '',
    matricNumber: incomingMatric || existing?.meta?.matricNumber || '',
    ...(meta?.userId ? { userId: meta.userId } : {}),
    ...(meta?.newMatricNumber ? { newMatricNumber: String(meta.newMatricNumber).trim().toUpperCase() } : {}),
    ...(meta?.deviceHash ? { deviceHash: String(meta.deviceHash) } : {}),
    ...(typeof meta?.attempts === 'number' ? { attempts: meta.attempts } : {}),
  };

  const secret = await getSigningSecret(store);
  const record = {
    email: normEmail,
    codeHash: hashOtpSecret(secret, normEmail, cleanCode),
    expiresAt: Date.now() + OTP_TTL_MS,
    createdAt: Date.now(),
    meta: mergedMeta,
  };

  let blobSaved = false;
  if (!store._isMemory || !process.env.NETLIFY) {
    await writeKey(store, blobKey, record);
    try {
      const legacyMap = await readKey(store, 'private_otps', {});
      legacyMap[legacyKey] = record;
      await writeKey(store, 'private_otps', legacyMap);
    } catch {}
    blobSaved = true;
  }

  const supaRes = await writeInternalJsonToSupabase(supaPath, record);
  if (!blobSaved && !supaRes?.success) {
    throw new Error('Server OTP storage unavailable. Verify Netlify Blobs / Supabase configuration.');
  }

  return { success: true };
}

async function incrementServerOtpAttempts(store, normEmail, type, existingRecord, nextAttempts) {
  const { blobKey, legacyKey, supaPath } = otpStorageMeta(normEmail, type);
  const updated = {
    ...existingRecord,
    meta: { ...(existingRecord.meta || {}), attempts: nextAttempts },
  };
  await writeKey(store, blobKey, updated);
  try {
    const legacyMap = await readKey(store, 'private_otps', {});
    legacyMap[legacyKey] = updated;
    await writeKey(store, 'private_otps', legacyMap);
  } catch {}
  await writeInternalJsonToSupabase(supaPath, updated).catch(() => {});
}

export async function verifyAndRegisterStudent({ email, otp, password, fullName, matricNumber, deviceId }) {
  const store = await ensureInitialized();
  const normEmail = String(email || '').trim().toLowerCase();
  if (!normEmail || !password || String(password).length < 6) {
    return { status: 400, error: 'Valid email and password (min 6 chars) are required.' };
  }

  const cleanOtp = normalizeOtpDigits(otp);
  if (!cleanOtp || cleanOtp.length !== 6) {
    return { status: 400, error: 'Please enter a valid 6-digit verification code.' };
  }

  const users = await readKey(store, 'users', []);
  const normMatric = String(matricNumber || '').trim().toUpperCase();
  const otpRecord = await readServerOtpRecord(store, normEmail, 'REGISTRATION_OTP');

  if (!otpRecord) {
    return { status: 400, error: 'No active verification session found on server. Please request a new OTP code.' };
  }
  if (Date.now() > otpRecord.expiresAt) {
    return { status: 400, error: 'The 6-digit verification code has expired. Please request a new one.' };
  }
  const regSecret = await getSigningSecret(store);
  const regMatches = otpRecord.codeHash
    ? otpRecord.codeHash === hashOtpSecret(regSecret, normEmail, cleanOtp)
    : normalizeOtpDigits(otpRecord.code) === cleanOtp;
  if (!regMatches) {
    return { status: 400, error: 'Invalid verification code. Please check your email and try again.' };
  }

  const incomingName = String(fullName || '').trim();
  const resolvedFullName = (
    incomingName && incomingName.toLowerCase() !== 'student'
      ? incomingName
      : otpRecord?.meta?.fullName || incomingName || 'Student'
  ).trim();
  const resolvedMatric = (normMatric || otpRecord?.meta?.matricNumber || '').trim().toUpperCase();

  const duplicate = users.find(
    (u) =>
      u.email?.trim().toLowerCase() === normEmail ||
      (resolvedMatric && u.matricNumber?.trim().toUpperCase() === resolvedMatric)
  );
  if (duplicate) {
    return { status: 409, error: 'An account with this email or matriculation number already exists. Please log in.' };
  }

  if (normEmail === ADMIN_EMAIL) {
    return { status: 403, error: 'Cannot register the reserved administrator account.' };
  }

  const newUser = {
    id: 'student-' + Date.now(),
    email: normEmail,
    fullName: resolvedFullName,
    matricNumber: resolvedMatric || '23/095144' + Math.floor(100 + Math.random() * 900),
    role: 'student',
    isEmailVerified: true,
    paymentStatus: 'UNPAID',
    createdAt: new Date().toISOString(),
    lastLoginAt: new Date().toISOString(),
    lastActiveAt: new Date().toISOString(),
    loginCount: 1,
  };

  const authMap = await readKey(store, 'private_auth', {});
  authMap[normEmail] = hashPassword(password);
  await writeKey(store, 'private_auth', authMap);

  const nextUsers = [newUser, ...users];
  await writeKey(store, 'users', nextUsers);

  await deleteServerOtpRecord(store, normEmail, 'REGISTRATION_OTP');

  const secret = await getSigningSecret(store);
  const sessionId = crypto.randomBytes(24).toString('hex');
  const deviceHash = deviceId ? hashDeviceIdentifier(secret, deviceId) : null;
  const securityMap = await readKey(store, 'private_security', {});
  securityMap[normEmail] = {
    activeSessionId: sessionId,
    sessionUpdatedAt: Date.now(),
    approvedDeviceHash: deviceHash,
    deviceApprovedAt: deviceHash ? Date.now() : null,
    deviceOtpTimestamps: [],
  };
  await writeKey(store, 'private_security', securityMap);

  await appendActivityLog(store, {
    type: 'USER_REGISTER',
    category: 'REGISTRATION',
    severity: 'info',
    actorId: newUser.id,
    actorName: newUser.fullName,
    matricNumber: newUser.matricNumber,
    actorEmail: normEmail,
    actorRole: 'student',
    summary: `New student registered: ${newUser.fullName} (${newUser.matricNumber})`,
  });

  const meta = await bumpVersion(store);
  const token = await signSessionToken(newUser, sessionId);
  return { status: 200, user: newUser, token, meta };
}

function maskEmailAddress(email) {
  const [local, domain] = String(email || '').split('@');
  if (!domain) return email;
  const prefix = local.length <= 2 ? local[0] || '*' : local.slice(0, 2);
  return `${prefix}${'*'.repeat(Math.max(2, local.length - 2))}@${domain}`;
}

export async function loginUser({ email, password, deviceId }) {
  const store = await ensureInitialized();
  const normEmail = String(email || '').trim().toLowerCase();
  const passStr = String(password || '');

  if (!normEmail || !passStr) {
    return { status: 400, error: 'Email and password are required.' };
  }

  let users = await readKey(store, 'users', []);
  const isAdminEmail = normEmail === ADMIN_EMAIL;
  let target = users.find((u) => u.email?.trim().toLowerCase() === normEmail);

  if (!target && isAdminEmail) {
    target = { ...INITIAL_ADMIN_USER };
    users = [target, ...users];
  }

  if (!target) {
    await appendActivityLog(store, {
      type: 'FAILED_LOGIN',
      category: 'FAILED_LOGIN',
      severity: 'warning',
      actorName: normEmail,
      actorEmail: normEmail,
      actorRole: 'public',
      summary: `Failed login attempt for unregistered email (${normEmail}).`,
    });
    return { status: 404, error: 'No student account found with this email. Please register first.' };
  }

  if (target.isBanned && !isAdminEmail) {
    await appendActivityLog(store, {
      type: 'FAILED_LOGIN',
      category: 'FAILED_LOGIN',
      severity: 'security',
      actorId: target.id,
      actorName: target.fullName,
      matricNumber: target.matricNumber,
      actorEmail: normEmail,
      actorRole: 'student',
      summary: `Blocked login attempt for suspended account: ${target.fullName} (${target.matricNumber}).`,
    });
    return {
      status: 403,
      error: `Your student account has been suspended by the Course Representative${
        target.banReason ? ` (${target.banReason})` : ''
      }. Please contact administrator ${ADMIN_EMAIL}.`,
    };
  }

  const authMap = await readKey(store, 'private_auth', {});
  const authEntry = authMap[normEmail];

  if (isAdminEmail) {
    const envAdminPass = process.env.ADMIN_PASSWORD;
    if (envAdminPass) {
      if (passStr !== envAdminPass) {
        await appendActivityLog(store, {
          type: 'FAILED_LOGIN',
          category: 'FAILED_LOGIN',
          severity: 'security',
          actorId: target.id,
          actorName: target.fullName,
          actorEmail: normEmail,
          actorRole: 'admin',
          summary: 'Failed administrator login attempt (incorrect password).',
        });
        return { status: 401, error: 'Incorrect administrator password.' };
      }
    } else if (authEntry) {
      if (!verifyPasswordHash(passStr, authEntry)) {
        await appendActivityLog(store, {
          type: 'FAILED_LOGIN',
          category: 'FAILED_LOGIN',
          severity: 'security',
          actorId: target.id,
          actorName: target.fullName,
          actorEmail: normEmail,
          actorRole: 'admin',
          summary: 'Failed administrator login attempt (incorrect password).',
        });
        return { status: 401, error: 'Incorrect administrator password.' };
      }
    } else {
      if (passStr !== 'admin123') {
        await appendActivityLog(store, {
          type: 'FAILED_LOGIN',
          category: 'FAILED_LOGIN',
          severity: 'security',
          actorId: target.id,
          actorName: target.fullName,
          actorEmail: normEmail,
          actorRole: 'admin',
          summary: 'Failed administrator login attempt (incorrect password).',
        });
        return {
          status: 401,
          error: 'Incorrect administrator password. Use your password or reset via "Forgot password?" OTP.',
        };
      }
    }
  } else {
    if (authEntry) {
      if (!verifyPasswordHash(passStr, authEntry)) {
        await appendActivityLog(store, {
          type: 'FAILED_LOGIN',
          category: 'FAILED_LOGIN',
          severity: 'warning',
          actorId: target.id,
          actorName: target.fullName,
          matricNumber: target.matricNumber,
          actorEmail: normEmail,
          actorRole: 'student',
          summary: `Failed login attempt (wrong password) for ${target.fullName} (${target.matricNumber}).`,
        });
        return { status: 401, error: 'Incorrect password. Please try again.' };
      }
    } else {
      if (passStr.length < 4) {
        return { status: 401, error: 'Incorrect password. Please try again.' };
      }
      authMap[normEmail] = hashPassword(passStr);
      await writeKey(store, 'private_auth', authMap);
    }
  }

  const secret = await getSigningSecret(store);
  const securityMap = await readKey(store, 'private_security', {});
  const secEntry = securityMap[normEmail] || {};
  const incomingDeviceHash = deviceId ? hashDeviceIdentifier(secret, deviceId) : '';

  if (!isAdminEmail && secEntry.approvedDeviceHash && incomingDeviceHash !== secEntry.approvedDeviceHash) {
    if (!target.isEmailVerified) {
      return {
        status: 403,
        error: 'Your registered email must be verified before approving a new device.',
      };
    }

    if (!incomingDeviceHash) {
      return {
        status: 400,
        error: 'Browser device identifier missing. Please enable storage and reload before signing in.',
      };
    }

    const nowMs = Date.now();
    const recentRequests = (Array.isArray(secEntry.deviceOtpTimestamps) ? secEntry.deviceOtpTimestamps : []).filter(
      (ts) => nowMs - ts < 15 * 60 * 1000
    );
    const cooldownMs = 60 * 1000;
    const latestReqTs = recentRequests[0] || 0;
    if (latestReqTs && nowMs - latestReqTs < cooldownMs) {
      const waitSec = Math.max(1, Math.ceil((cooldownMs - (nowMs - latestReqTs)) / 1000));
      return {
        status: 429,
        retryAfterSeconds: waitSec,
        error: `Please wait ${waitSec}s before requesting another device verification code.`,
      };
    }
    if (recentRequests.length >= 5) {
      await appendActivityLog(store, {
        type: 'DEVICE_OTP_RATE_LIMIT',
        category: 'SECURITY',
        severity: 'security',
        actorId: target.id,
        actorName: target.fullName,
        matricNumber: target.matricNumber,
        actorEmail: normEmail,
        actorRole: 'student',
        summary: `Rate-limited new device OTP requests for ${target.fullName} (${target.matricNumber}).`,
      });
      return {
        status: 429,
        error: 'Too many new-device verification requests. Please wait 15 minutes and try again.',
      };
    }

    const otpCode = String(crypto.randomInt(100000, 1000000));
    await storeServerOtp({
      email: normEmail,
      code: otpCode,
      type: 'DEVICE_VERIFICATION_OTP',
      meta: {
        fullName: target.fullName,
        matricNumber: target.matricNumber,
        userId: target.id,
        deviceHash: incomingDeviceHash,
        attempts: 0,
      },
    });

    securityMap[normEmail] = {
      ...secEntry,
      deviceOtpTimestamps: [nowMs, ...recentRequests.slice(0, 9)],
    };
    await writeKey(store, 'private_security', securityMap);

    const challengeToken = await signDeviceChallengeToken(store, normEmail, incomingDeviceHash);
    await appendActivityLog(store, {
      type: 'NEW_DEVICE_LOGIN_ATTEMPT',
      category: 'SECURITY',
      severity: 'security',
      actorId: target.id,
      actorName: target.fullName,
      matricNumber: target.matricNumber,
      actorEmail: normEmail,
      actorRole: 'student',
      summary: `New device login attempt detected for ${target.fullName} (${target.matricNumber}); email OTP requested.`,
    });

    return {
      status: 200,
      requiresDeviceVerification: true,
      email: normEmail,
      maskedEmail: maskEmailAddress(normEmail),
      fullName: target.fullName,
      challengeToken,
      otpCode,
      cooldownSeconds: 60,
      message: `Unfamiliar device detected. Enter the 6-digit security code sent to ${maskEmailAddress(normEmail)}.`,
    };
  }

  const hadActiveSession = Boolean(secEntry.activeSessionId);
  const sessionId = crypto.randomBytes(24).toString('hex');
  const resolvedDeviceHash = secEntry.approvedDeviceHash || incomingDeviceHash || null;

  securityMap[normEmail] = {
    ...secEntry,
    activeSessionId: sessionId,
    sessionUpdatedAt: Date.now(),
    approvedDeviceHash: resolvedDeviceHash,
    deviceApprovedAt: secEntry.deviceApprovedAt || (resolvedDeviceHash ? Date.now() : null),
  };
  await writeKey(store, 'private_security', securityMap);

  const nowIso = new Date().toISOString();
  const access = await getAdminAccessForEmail(store, normEmail);
  const updatedUser = {
    ...target,
    role: access.isAdmin ? 'admin' : 'student',
    adminRole: access.adminRole,
    adminPermissions: access.adminPermissions,
    lastLoginAt: nowIso,
    lastActiveAt: nowIso,
    loginCount: (target.loginCount || 0) + 1,
  };

  users = users.map((u) => (u.email?.trim().toLowerCase() === normEmail ? updatedUser : u));
  await writeKey(store, 'users', users);

  if (hadActiveSession && !isAdminEmail) {
    await appendActivityLog(store, {
      type: 'SESSION_REPLACED',
      category: 'SECURITY',
      severity: 'security',
      actorId: updatedUser.id,
      actorName: updatedUser.fullName,
      matricNumber: updatedUser.matricNumber,
      actorEmail: normEmail,
      actorRole: 'student',
      summary: `New login replaced a previously active session for ${updatedUser.fullName} (${updatedUser.matricNumber}).`,
    });
  }

  await appendActivityLog(store, {
    type: isAdminEmail ? 'ADMIN_LOGIN' : 'USER_LOGIN',
    category: 'LOGIN',
    severity: 'info',
    actorId: updatedUser.id,
    actorName: updatedUser.fullName,
    matricNumber: updatedUser.matricNumber,
    actorEmail: normEmail,
    actorRole: isAdminEmail ? 'admin' : 'student',
    summary: `${updatedUser.fullName} signed in${updatedUser.matricNumber ? ` (${updatedUser.matricNumber})` : ''}.`,
  });

  const meta = await bumpVersion(store);
  const token = await signSessionToken(updatedUser, sessionId);

  return { status: 200, user: updatedUser, token, meta };
}

export async function clearDeviceVerificationOtp(email) {
  const store = await ensureInitialized();
  const normEmail = String(email || '').trim().toLowerCase();
  if (normEmail) {
    await deleteServerOtpRecord(store, normEmail, 'DEVICE_VERIFICATION_OTP');
  }
}

export async function verifyNewDeviceOtp({ email, otp, deviceId, challengeToken }) {
  const store = await ensureInitialized();
  const normEmail = String(email || '').trim().toLowerCase();
  const cleanOtp = normalizeOtpDigits(otp);
  if (!normEmail || !cleanOtp || cleanOtp.length !== 6) {
    return { status: 400, error: 'Please enter the complete 6-digit security code.' };
  }

  const secret = await getSigningSecret(store);
  const incomingDeviceHash = hashDeviceIdentifier(secret, deviceId);
  if (!incomingDeviceHash) {
    return { status: 400, error: 'Device identifier is required.' };
  }

  const challengeValid = await verifyDeviceChallengeToken(store, challengeToken, normEmail, incomingDeviceHash);
  if (!challengeValid) {
    return { status: 401, error: 'Device verification session expired or invalid. Please sign in again.' };
  }

  let users = await readKey(store, 'users', []);
  const target = users.find((u) => u.email?.trim().toLowerCase() === normEmail);
  if (!target) {
    return { status: 404, error: 'Student account not found.' };
  }
  if (target.isBanned && normEmail !== ADMIN_EMAIL) {
    return { status: 403, error: 'Your account has been suspended.' };
  }

  const otpRecord = await readServerOtpRecord(store, normEmail, 'DEVICE_VERIFICATION_OTP');
  if (!otpRecord || (!otpRecord.codeHash && !otpRecord.code)) {
    return { status: 400, error: 'No active device verification code found. Please request a new code.' };
  }
  if (otpRecord.expiresAt && Date.now() > otpRecord.expiresAt) {
    await deleteServerOtpRecord(store, normEmail, 'DEVICE_VERIFICATION_OTP');
    return { status: 400, error: 'Device verification code has expired. Please request a new code.' };
  }
  if (otpRecord.meta?.deviceHash && otpRecord.meta.deviceHash !== incomingDeviceHash) {
    return { status: 400, error: 'Verification code belongs to a different browser/device.' };
  }

  const expectedHash = hashOtpSecret(secret, normEmail, cleanOtp);
  const hashMatches = otpRecord.codeHash
    ? otpRecord.codeHash === expectedHash
    : normalizeOtpDigits(otpRecord.code) === cleanOtp;

  if (!hashMatches) {
    const attempts = Number(otpRecord.meta?.attempts || 0) + 1;
    await appendActivityLog(store, {
      type: 'DEVICE_OTP_FAILED',
      category: 'SECURITY',
      severity: 'security',
      actorId: target.id,
      actorName: target.fullName,
      matricNumber: target.matricNumber,
      actorEmail: normEmail,
      actorRole: 'student',
      summary: `Incorrect new-device OTP entered for ${target.fullName} (${target.matricNumber}). Attempt ${attempts}/5.`,
    });

    if (attempts >= 5) {
      await deleteServerOtpRecord(store, normEmail, 'DEVICE_VERIFICATION_OTP');
      return {
        status: 400,
        error: 'Too many invalid verification attempts. Please sign in again to request a new code.',
      };
    }

    await incrementServerOtpAttempts(store, normEmail, 'DEVICE_VERIFICATION_OTP', otpRecord, attempts);
    return {
      status: 400,
      error: `Incorrect security code (${5 - attempts} attempt${5 - attempts === 1 ? '' : 's'} remaining).`,
    };
  }

  const securityMap = await readKey(store, 'private_security', {});
  const secEntry = securityMap[normEmail] || {};
  const hadActiveSession = Boolean(secEntry.activeSessionId);
  const sessionId = crypto.randomBytes(24).toString('hex');

  securityMap[normEmail] = {
    ...secEntry,
    activeSessionId: sessionId,
    sessionUpdatedAt: Date.now(),
    approvedDeviceHash: incomingDeviceHash,
    deviceApprovedAt: Date.now(),
  };
  await writeKey(store, 'private_security', securityMap);
  await deleteServerOtpRecord(store, normEmail, 'DEVICE_VERIFICATION_OTP');

  const nowIso = new Date().toISOString();
  const deviceAccess = await getAdminAccessForEmail(store, normEmail);
  const updatedUser = {
    ...target,
    role: deviceAccess.isAdmin ? 'admin' : 'student',
    adminRole: deviceAccess.adminRole,
    adminPermissions: deviceAccess.adminPermissions,
    lastLoginAt: nowIso,
    lastActiveAt: nowIso,
    loginCount: (target.loginCount || 0) + 1,
  };
  users = users.map((u) => (u.email?.trim().toLowerCase() === normEmail ? updatedUser : u));
  await writeKey(store, 'users', users);

  await appendActivityLog(store, {
    type: 'NEW_DEVICE_APPROVED',
    category: 'SECURITY',
    severity: 'security',
    actorId: updatedUser.id,
    actorName: updatedUser.fullName,
    matricNumber: updatedUser.matricNumber,
    actorEmail: normEmail,
    actorRole: updatedUser.role,
    summary: hadActiveSession
      ? `Approved new device via OTP for ${updatedUser.fullName} (${updatedUser.matricNumber}) and ended previous device session.`
      : `Approved new device via OTP for ${updatedUser.fullName} (${updatedUser.matricNumber}).`,
  });

  await appendActivityLog(store, {
    type: 'USER_LOGIN',
    category: 'LOGIN',
    severity: 'info',
    actorId: updatedUser.id,
    actorName: updatedUser.fullName,
    matricNumber: updatedUser.matricNumber,
    actorEmail: normEmail,
    actorRole: updatedUser.role,
    summary: `${updatedUser.fullName} signed in on newly verified device.`,
  });

  const meta = await bumpVersion(store);
  const token = await signSessionToken(updatedUser, sessionId);
  return {
    status: 200,
    success: true,
    deviceApproved: true,
    user: updatedUser,
    token,
    meta,
  };
}

export async function resendNewDeviceOtp({ email, deviceId, challengeToken }) {
  const store = await ensureInitialized();
  const normEmail = String(email || '').trim().toLowerCase();
  const secret = await getSigningSecret(store);
  const incomingDeviceHash = hashDeviceIdentifier(secret, deviceId);
  if (!normEmail || !incomingDeviceHash) {
    return { status: 400, error: 'Email and device identifier are required.' };
  }

  const valid = await verifyDeviceChallengeToken(store, challengeToken, normEmail, incomingDeviceHash);
  if (!valid) {
    return { status: 401, error: 'Device challenge expired. Please sign in again.' };
  }

  const users = await readKey(store, 'users', []);
  const target = users.find((u) => u.email?.trim().toLowerCase() === normEmail);
  if (!target || !target.isEmailVerified) {
    return { status: 404, error: 'Verified student account not found.' };
  }

  const securityMap = await readKey(store, 'private_security', {});
  const secEntry = securityMap[normEmail] || {};
  const nowMs = Date.now();
  const recent = (Array.isArray(secEntry.deviceOtpTimestamps) ? secEntry.deviceOtpTimestamps : []).filter(
    (ts) => nowMs - ts < 15 * 60 * 1000
  );
  if (recent[0] && nowMs - recent[0] < 60 * 1000) {
    const waitSec = Math.max(1, Math.ceil((60 * 1000 - (nowMs - recent[0])) / 1000));
    return { status: 429, retryAfterSeconds: waitSec, error: `Please wait ${waitSec}s before resending code.` };
  }
  if (recent.length >= 5) {
    return { status: 429, error: 'Too many OTP resend attempts. Please wait 15 minutes.' };
  }

  const otpCode = String(crypto.randomInt(100000, 1000000));
  await storeServerOtp({
    email: normEmail,
    code: otpCode,
    type: 'DEVICE_VERIFICATION_OTP',
    meta: {
      fullName: target.fullName,
      matricNumber: target.matricNumber,
      userId: target.id,
      deviceHash: incomingDeviceHash,
      attempts: 0,
    },
  });

  securityMap[normEmail] = {
    ...secEntry,
    deviceOtpTimestamps: [nowMs, ...recent.slice(0, 9)],
  };
  await writeKey(store, 'private_security', securityMap);

  return {
    status: 200,
    success: true,
    email: normEmail,
    fullName: target.fullName,
    otpCode,
    cooldownSeconds: 60,
  };
}

export async function logoutUserSession(callerUser) {
  if (!callerUser?.email) return { success: true };
  const store = await ensureInitialized();
  const normEmail = callerUser.email.trim().toLowerCase();
  const securityMap = await readKey(store, 'private_security', {});
  const existing = securityMap[normEmail] || {};
  securityMap[normEmail] = {
    ...existing,
    activeSessionId: null,
    sessionUpdatedAt: Date.now(),
  };
  await writeKey(store, 'private_security', securityMap);

  await appendActivityLog(store, {
    type: 'USER_LOGOUT',
    category: 'LOGOUT',
    severity: 'info',
    actorId: callerUser.id,
    actorName: callerUser.fullName,
    matricNumber: callerUser.matricNumber,
    actorEmail: normEmail,
    actorRole: callerUser.role,
    summary: `${callerUser.fullName} signed out.`,
  });

  return { success: true };
}

export async function resetPasswordWithServerOtp({ email, otp, newPassword }) {
  const store = await ensureInitialized();
  const normEmail = String(email || '').trim().toLowerCase();
  if (!normEmail || !newPassword || String(newPassword).length < 6) {
    return { status: 400, error: 'Password must be at least 6 characters.' };
  }

  const users = await readKey(store, 'users', []);
  const target = users.find((u) => u.email?.trim().toLowerCase() === normEmail);
  if (!target) {
    return { status: 404, error: 'No account found with this email address.' };
  }

  const cleanOtp = normalizeOtpDigits(otp);
  if (!cleanOtp || cleanOtp.length !== 6) {
    return { status: 400, error: 'Please enter a valid 6-digit recovery code.' };
  }

  const rec = await readServerOtpRecord(store, normEmail, 'PASSWORD_RESET_OTP');
  if (!rec) {
    return { status: 400, error: 'No password recovery session found. Please request a new code.' };
  }
  if (Date.now() > rec.expiresAt) {
    return { status: 400, error: 'The 6-digit recovery code has expired. Please request a new one.' };
  }
  const resetSecret = await getSigningSecret(store);
  const resetMatches = rec.codeHash
    ? rec.codeHash === hashOtpSecret(resetSecret, normEmail, cleanOtp)
    : normalizeOtpDigits(rec.code) === cleanOtp;
  if (!resetMatches) {
    const attempts = Number(rec.meta?.attempts || 0) + 1;
    await appendActivityLog(store, {
      type: 'PASSWORD_RESET_OTP_FAILED',
      category: 'SECURITY',
      severity: 'security',
      actorId: target.id,
      actorName: target.fullName,
      matricNumber: target.matricNumber,
      actorEmail: normEmail,
      actorRole: target.role || 'student',
      summary: `Incorrect password recovery OTP entered for ${target.fullName}. Attempt ${attempts}/5.`,
    });
    if (attempts >= 5) {
      await deleteServerOtpRecord(store, normEmail, 'PASSWORD_RESET_OTP');
      return {
        status: 400,
        error: 'Too many invalid recovery attempts. Code invalidated — please request a new one.',
      };
    }
    await incrementServerOtpAttempts(store, normEmail, 'PASSWORD_RESET_OTP', rec, attempts);
    return {
      status: 400,
      error: `Incorrect recovery code (${5 - attempts} attempt${5 - attempts === 1 ? '' : 's'} remaining).`,
    };
  }

  const authMap = await readKey(store, 'private_auth', {});
  authMap[normEmail] = hashPassword(newPassword);
  await writeKey(store, 'private_auth', authMap);

  // Invalidate any prior active session so a compromised session cannot persist after password reset
  const securityMap = await readKey(store, 'private_security', {});
  if (securityMap[normEmail]) {
    securityMap[normEmail] = {
      ...securityMap[normEmail],
      activeSessionId: null,
      sessionUpdatedAt: Date.now(),
    };
    await writeKey(store, 'private_security', securityMap);
  }

  await deleteServerOtpRecord(store, normEmail, 'PASSWORD_RESET_OTP');
  await appendActivityLog(store, {
    type: 'PASSWORD_RESET',
    category: 'SECURITY',
    severity: 'warning',
    actorId: target.id,
    actorName: target.fullName,
    matricNumber: target.matricNumber,
    actorEmail: normEmail,
    actorRole: target.role || 'student',
    summary: `${target.fullName} reset their account password via verified email OTP.`,
  });

  return { status: 200, success: true };
}

export async function changeUserPassword(callerUser, { currentPassword, newPassword }) {
  const store = await ensureInitialized();
  const normEmail = callerUser.email.trim().toLowerCase();
  if (!newPassword || String(newPassword).length < 6) {
    return { status: 400, error: 'New password must be at least 6 characters.' };
  }

  const authMap = await readKey(store, 'private_auth', {});
  const authEntry = authMap[normEmail];
  if (authEntry) {
    if (!verifyPasswordHash(currentPassword, authEntry)) {
      return { status: 401, error: 'Current password is incorrect.' };
    }
  } else if (normEmail === ADMIN_EMAIL) {
    const defaultAdminPass = process.env.ADMIN_PASSWORD || 'admin123';
    if (currentPassword !== defaultAdminPass) {
      return { status: 401, error: 'Current administrator password is incorrect.' };
    }
  }

  authMap[normEmail] = hashPassword(newPassword);
  await writeKey(store, 'private_auth', authMap);
  await appendActivityLog(store, {
    type: 'PASSWORD_CHANGED',
    category: 'SECURITY',
    severity: 'info',
    actorId: callerUser.id,
    actorName: callerUser.fullName,
    matricNumber: callerUser.matricNumber,
    actorEmail: normEmail,
    actorRole: callerUser.role || 'student',
    summary: `${callerUser.fullName} changed their account password.`,
  });
  return { status: 200, success: true };
}

export async function checkEmailOrMatricExists({ email, matricNumber }) {
  const store = await ensureInitialized();
  const users = await readKey(store, 'users', []);
  const normEmail = String(email || '').trim().toLowerCase();
  const normMatric = String(matricNumber || '').trim().toUpperCase();

  const emailMatch = normEmail ? users.some((u) => u.email?.trim().toLowerCase() === normEmail) : false;
  const matricMatch = normMatric ? users.some((u) => u.matricNumber?.trim().toUpperCase() === normMatric) : false;
  return { exists: emailMatch || matricMatch, emailMatch, matricMatch };
}

// ============================================================
// ROLE-SCOPED READS (PROTECTED STUDENT DATA + GLOBAL DEPT DATA)
// ============================================================
function normalizeAdminDisplayName(name, fallback = 'LEGEND') {
  const raw = String(name || '').trim();
  if (!raw) return fallback;
  if (/^divine christopher inyang\s*\(course rep\)$/i.test(raw)) return 'LEGEND (Course Rep)';
  if (/^divine christopher inyang$/i.test(raw)) return 'LEGEND';
  if (/^course rep divine$/i.test(raw)) return 'Course Rep LEGEND';
  return raw;
}

export async function getScopedHubState(callerUser, sinceVersion = 0) {
  const store = await ensureInitialized();
  // Idempotently auto-publish any due scheduled announcements before serving state
  await publishDueScheduledAnnouncements(store);
  const meta = await readKey(store, 'meta', { initialized: true, version: 1, updatedAt: new Date().toISOString() });

  if (sinceVersion && Number(sinceVersion) === Number(meta.version)) {
    return {
      unchanged: true,
      version: meta.version,
      updatedAt: meta.updatedAt,
    };
  }

  const [courses, courseRep, timetable, venues, assignments, announcements, notes] = await Promise.all([
    readKey(store, 'courses', INITIAL_COURSES),
    readKey(store, 'courseRep', INITIAL_COURSE_REP),
    readKey(store, 'timetable', INITIAL_TIMETABLE),
    readKey(store, 'venues', INITIAL_VENUES),
    readKey(store, 'assignments', INITIAL_ASSIGNMENTS),
    readKey(store, 'announcements', INITIAL_ANNOUNCEMENTS),
    readKey(store, 'notes', INITIAL_NOTES),
  ]);

  // Public unauthenticated view (Landing Page only — zero confidential data!)
  if (!callerUser) {
    return {
      unchanged: false,
      version: meta.version,
      updatedAt: meta.updatedAt,
      courses,
      courseRep,
      timetable: [],
      venues: [],
      assignments: [],
      announcements: [],
      readAnnouncementIds: [],
      notes: [],
      users: [],
      payments: [],
      submissions: [],
      complaints: [],
      auditLogs: [],
    };
  }

  const callerId = callerUser.id;
  const callerEmail = callerUser.email.trim().toLowerCase();
  const access = await getAdminAccessForEmail(store, callerEmail);
  const isSuperAdmin = access.isSuperAdmin;
  const isAdmin = access.isAdmin;
  const perms = new Set(access.adminPermissions);
  const isApproved = isAdmin || callerUser.paymentStatus === 'APPROVED';

  // Redact note download URLs for unpaid students at backend level!
  const scopedNotes = isApproved
    ? notes
    : notes.map((n) => ({
        ...n,
        fileUrl: '',
        locked: true,
      }));

  const canSeeAllUsers = isSuperAdmin || perms.has('MANAGE_STUDENTS') || perms.has('VERIFY_PAYMENTS') || perms.has('VIEW_ACTIVITY');
  const canSeeAllPayments = isSuperAdmin || perms.has('VERIFY_PAYMENTS');
  const canSeeAllSubmissions = isSuperAdmin || perms.has('MANAGE_ASSIGNMENTS');
  const canSeeAllComplaints = isSuperAdmin || perms.has('MANAGE_COMPLAINTS');
  const canSeeScheduled = isSuperAdmin || perms.has('MANAGE_ANNOUNCEMENTS') || perms.has('MANAGE_NOTIFICATIONS');

  const [users, payments, submissions, complaints, auditLogs, readAnnouncementsMap, adminsMap, scheduledRaw] = await Promise.all([
    readKey(store, 'users', [INITIAL_ADMIN_USER]),
    readKey(store, 'payments', []),
    readKey(store, 'submissions', []),
    readKey(store, 'complaints', []),
    isAdmin ? readKey(store, 'auditLogs', []) : Promise.resolve([]),
    readKey(store, 'private_read_announcements', {}),
    isSuperAdmin ? readKey(store, 'private_admins', {}) : Promise.resolve({}),
    canSeeScheduled ? readKey(store, 'scheduled_announcements', []) : Promise.resolve([]),
  ]);

  const normalizedCourseRep = courseRep
    ? { ...courseRep, fullName: normalizeAdminDisplayName(courseRep.fullName, 'LEGEND') }
    : courseRep;
  const normalizedAnnouncements = Array.isArray(announcements)
    ? announcements.map((a) => ({
        ...a,
        authorName: normalizeAdminDisplayName(a.authorName, 'LEGEND'),
      }))
    : announcements;
  const normalizedUsers = Array.isArray(users)
    ? users.map((u) => {
        const uEmail = u.email?.trim().toLowerCase();
        if (uEmail === ADMIN_EMAIL) {
          return {
            ...u,
            fullName: normalizeAdminDisplayName(u.fullName, 'LEGEND'),
            role: 'admin',
            adminRole: 'SUPER_ADMIN',
            adminPermissions: [...ALL_ADMIN_PERMISSIONS],
          };
        }
        const aRec = isSuperAdmin ? adminsMap?.[uEmail] : null;
        if (aRec && aRec.status === 'ACTIVE') {
          return { ...u, role: 'admin', adminRole: 'ADMIN', adminPermissions: aRec.permissions || [] };
        }
        return u;
      })
    : users;

  const validAnnouncementIds = new Set(normalizedAnnouncements.map((a) => a.id));
  const readAnnouncementIds = Array.isArray(readAnnouncementsMap?.[callerEmail])
    ? readAnnouncementsMap[callerEmail].filter((id) => validAnnouncementIds.has(id))
    : [];

  if (isAdmin) {
    const secrets = isSuperAdmin ? await getServerSecrets() : null;
    const supa = isSuperAdmin ? getSupabaseServerConfig() : null;
    const adminRecords = isSuperAdmin ? await buildAdminRecordsList(store, normalizedUsers, adminsMap) : undefined;
    return {
      unchanged: false,
      version: meta.version,
      updatedAt: meta.updatedAt,
      courses,
      courseRep: normalizedCourseRep,
      notes: scopedNotes,
      timetable,
      venues,
      assignments,
      announcements: normalizedAnnouncements,
      readAnnouncementIds,
      ...(canSeeScheduled ? { scheduledAnnouncements: Array.isArray(scheduledRaw) ? scheduledRaw : [] } : {}),
      ...(isSuperAdmin ? { adminRecords } : {}),
      users: canSeeAllUsers
        ? normalizedUsers
        : normalizedUsers.filter((u) => u.id === callerId || u.email?.trim().toLowerCase() === callerEmail),
      payments: canSeeAllPayments
        ? payments
        : payments.filter((p) => p.studentId === callerId || p.studentEmail?.trim().toLowerCase() === callerEmail),
      submissions: canSeeAllSubmissions
        ? submissions
        : submissions.filter(
            (s) => s.studentId === callerId || s.studentEmail?.trim().toLowerCase() === callerEmail
          ),
      complaints: canSeeAllComplaints
        ? complaints
        : complaints.filter(
            (c) => c.studentId === callerId || c.studentEmail?.trim().toLowerCase() === callerEmail
          ),
      auditLogs,
      ...(isSuperAdmin && secrets && supa
        ? {
            serverConfigStatus: {
              geminiConfigured: Boolean(secrets.geminiApiKey),
              geminiSource: secrets.geminiSource,
              brevoConfigured: Boolean(secrets.brevoApiKey),
              brevoSource: secrets.brevoSource,
              supabaseConfigured: Boolean(supa.enabled),
            },
          }
        : {}),
    };
  }

  // Strictly isolate personal records for student callers!
  return {
    unchanged: false,
    version: meta.version,
    updatedAt: meta.updatedAt,
    courses,
    courseRep: normalizedCourseRep,
    notes: scopedNotes,
    timetable,
    venues,
    assignments,
    announcements: normalizedAnnouncements,
    readAnnouncementIds,
    users: normalizedUsers.filter((u) => u.id === callerId || u.email?.trim().toLowerCase() === callerEmail),
    payments: payments.filter((p) => p.studentId === callerId || p.studentEmail?.trim().toLowerCase() === callerEmail),
    submissions: submissions.filter(
      (s) => s.studentId === callerId || s.studentEmail?.trim().toLowerCase() === callerEmail
    ),
    complaints: complaints.filter(
      (c) => c.studentId === callerId || c.studentEmail?.trim().toLowerCase() === callerEmail
    ),
    auditLogs: [],
  };
}

// ============================================================
// PDF GENERATOR & BINARY FILE BLOB STORAGE
// ============================================================
function escapePdfText(str) {
  return String(str || '').replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)');
}

export function generateSimplePdfBase64({ courseCode, lectureNumber, topic, description }) {
  const lines = [
    `UNICAL CS HUB - Department of Computer Science (100 Level)`,
    `University of Calabar, Nigeria`,
    `----------------------------------------------------------------`,
    `Course Code: ${courseCode}   |   Lecture Number: ${lectureNumber}`,
    `Topic: ${topic}`,
    `----------------------------------------------------------------`,
    ``,
  ];
  const descWords = String(description || `Official lecture material for ${courseCode}: ${topic}`).split(/\s+/);
  let line = '';
  for (const w of descWords) {
    if ((line + ' ' + w).length > 82) {
      lines.push(line.trim());
      line = w;
    } else {
      line = line ? line + ' ' + w : w;
    }
  }
  if (line) lines.push(line.trim());

  let textOps = 'BT\n/F1 12 Tf\n50 750 Td\n16 TL\n';
  lines.forEach((l, idx) => {
    textOps += idx === 0 ? `(${escapePdfText(l)}) Tj\n` : `T* (${escapePdfText(l)}) Tj\n`;
  });
  textOps += 'ET';

  const objects = [
    '1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj\n',
    '2 0 obj << /Type /Pages /Kids [3 0 R] /Count 1 >> endobj\n',
    '3 0 obj << /Type /Page /Parent 2 0 R /Resources << /Font << /F1 4 0 R >> >> /MediaBox [0 0 612 792] /Contents 5 0 R >> endobj\n',
    '4 0 obj << /Type /Font /Subtype /Type1 /BaseFont /Helvetica >> endobj\n',
    `5 0 obj << /Length ${Buffer.byteLength(textOps, 'utf8')} >>\nstream\n${textOps}\nendstream\nendobj\n`,
  ];

  let pdf = '%PDF-1.4\n';
  const offsets = [0];
  for (const obj of objects) {
    offsets.push(Buffer.byteLength(pdf, 'utf8'));
    pdf += obj;
  }
  const xrefPos = Buffer.byteLength(pdf, 'utf8');
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (let i = 1; i <= objects.length; i++) {
    pdf += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
  }
  pdf += `trailer << /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefPos}\n%%EOF`;
  return Buffer.from(pdf, 'utf8').toString('base64');
}

export async function saveUploadedFile({
  fileName,
  mimeType,
  base64Data,
  uploadedBy,
  bucketId = 'academic-materials',
  ownerFolder = 'shared',
  isPublic = false,
}) {
  const filesStore = openBlobStore(FILE_STORE_NAME);
  let cleanB64 = String(base64Data || '');
  let detectedMime = mimeType || 'application/pdf';

  if (cleanB64.startsWith('data:')) {
    const match = cleanB64.match(/^data:([^;]+);base64,(.+)$/);
    if (match) {
      detectedMime = match[1];
      cleanB64 = match[2];
    }
  }

  if (!cleanB64 || cleanB64.length < 4) {
    return { error: 'Uploaded file appears empty or unreadable.' };
  }

  const sizeBytes = Math.floor((cleanB64.length * 3) / 4);
  if (sizeBytes > 4.5 * 1024 * 1024) {
    return { error: 'File size exceeds 4.5 MB server upload limit.' };
  }

  const fileId = 'file-' + Date.now() + '-' + crypto.randomBytes(3).toString('hex');
  const safeFileName = String(fileName || 'document.pdf').replace(/[^a-zA-Z0-9._-]+/g, '_');
  const storagePath = `${String(ownerFolder || 'shared').replace(/[^a-zA-Z0-9_-]+/g, '_')}/${fileId}_${safeFileName}`;

  // Optional Supabase Storage upload when SUPABASE_URL + SUPABASE_SERVICE_ROLE_KEY are configured
  let supabasePublicUrl = '';
  const supaUpload = await uploadFileToSupabaseStorage({
    bucketId,
    objectPath: storagePath,
    base64Data: cleanB64,
    mimeType: detectedMime,
  });
  if (supaUpload.configured && supaUpload.error) {
    return { error: `Storage upload failed: ${supaUpload.error}` };
  }
  if (supaUpload.configured && supaUpload.publicUrl) {
    supabasePublicUrl = supaUpload.publicUrl;
  }

  await writeKey(filesStore, fileId, {
    fileId,
    fileName: fileName || 'document.pdf',
    mimeType: detectedMime,
    bucketId,
    storagePath: supaUpload.configured ? supaUpload.path : storagePath,
    isPublic: Boolean(isPublic || bucketId === 'profile-pictures' || bucketId === 'course-rep-pictures'),
    base64: supaUpload.configured ? '' : cleanB64,
    sizeBytes,
    uploadedBy: uploadedBy || ADMIN_EMAIL,
    uploadedAt: new Date().toISOString(),
  });

  const fileSize = sizeBytes >= 1024 * 1024
    ? `${(sizeBytes / (1024 * 1024)).toFixed(1)} MB`
    : `${Math.max(1, Math.round(sizeBytes / 1024))} KB`;

  return {
    fileId,
    fileName: fileName || 'document.pdf',
    mimeType: detectedMime,
    bucketId,
    storagePath: supaUpload.configured ? supaUpload.path : storagePath,
    fileSize,
    fileUrl: supabasePublicUrl || `/.netlify/functions/hub-sync?fileId=${encodeURIComponent(fileId)}`,
  };
}

export async function getUploadedFile(fileId) {
  const filesStore = openBlobStore(FILE_STORE_NAME);
  const record = await readKey(filesStore, fileId, null);
  if (!record) return null;
  if (!record.base64 && record.bucketId && record.storagePath) {
    const b64 = await downloadFileFromSupabaseStorage(record.bucketId, record.storagePath);
    if (b64) {
      return { ...record, base64: b64 };
    }
  }
  return record;
}

export async function deleteUploadedFile(fileIdOrUrl) {
  if (!fileIdOrUrl) return;
  let fileId = String(fileIdOrUrl);
  if (fileId.includes('fileId=')) {
    fileId = decodeURIComponent(fileId.split('fileId=').pop().split('&')[0]);
  }
  if (!fileId.startsWith('file-')) return;

  const filesStore = openBlobStore(FILE_STORE_NAME);
  const record = await readKey(filesStore, fileId, null);
  if (record?.bucketId && record?.storagePath) {
    await deleteFileFromSupabaseStorage(record.bucketId, record.storagePath);
  }
  try {
    await filesStore.delete(fileId);
  } catch (err) {
    console.warn(`[hubDb] File delete warning (${fileId}):`, err.message);
  }
}

// ============================================================
// DOMAIN FUNCTIONS (USED BY BOTH ADMIN DASHBOARD & AI ASSISTANT)
// ============================================================
function normalizeCourseCode(code) {
  if (!code) return '';
  return String(code).replace(/\s+/g, '').toUpperCase();
}

export async function getPlatformStats() {
  const store = await ensureInitialized();
  const [users, courses, notes, timetable, venues, assignments, announcements, payments, submissions, complaints] =
    await Promise.all([
      readKey(store, 'users', []),
      readKey(store, 'courses', INITIAL_COURSES),
      readKey(store, 'notes', []),
      readKey(store, 'timetable', []),
      readKey(store, 'venues', []),
      readKey(store, 'assignments', []),
      readKey(store, 'announcements', []),
      readKey(store, 'payments', []),
      readKey(store, 'submissions', []),
      readKey(store, 'complaints', []),
    ]);

  const students = users.filter((u) => u.role !== 'admin');
  return {
    totalRegisteredUsers: users.length,
    totalStudents: students.length,
    approvedStudents: students.filter((u) => u.paymentStatus === 'APPROVED').length,
    pendingStudents: students.filter((u) => u.paymentStatus === 'PENDING').length,
    unpaidStudents: students.filter((u) => u.paymentStatus === 'UNPAID').length,
    bannedStudents: students.filter((u) => u.isBanned).length,
    totalCourses: courses.length,
    totalNotes: notes.length,
    totalTimetableClasses: timetable.length,
    totalVenues: venues.length,
    totalAssignments: assignments.length,
    totalAnnouncements: announcements.length,
    totalPayments: payments.length,
    pendingPayments: payments.filter((p) => p.status === 'PENDING').length,
    totalSubmissions: submissions.length,
    openComplaints: complaints.filter((c) => c.status === 'OPEN').length,
  };
}

export async function listDomainRecords(collection, filter = {}) {
  const store = await ensureInitialized();
  let items = await readKey(store, collection, []);
  if (!Array.isArray(items)) return [];

  if (collection === 'users') {
    const search = String(filter.search || '').trim().toLowerCase();
    return items
      .filter((u) => {
        if (!search) return true;
        return (
          u.fullName?.toLowerCase().includes(search) ||
          u.email?.toLowerCase().includes(search) ||
          u.matricNumber?.toLowerCase().includes(search)
        );
      })
      .map((u) => ({
        id: u.id,
        fullName: u.fullName,
        matricNumber: u.matricNumber,
        email: u.email,
        role: u.role,
        paymentStatus: u.paymentStatus,
        isBanned: Boolean(u.isBanned),
        createdAt: u.createdAt,
        lastLoginAt: u.lastLoginAt || null,
        loginCount: u.loginCount || 0,
      }));
  }

  if (filter.courseCode) {
    const target = normalizeCourseCode(filter.courseCode);
    items = items.filter((item) => normalizeCourseCode(item.courseCode || item.code) === target);
  }
  if (filter.dayOfWeek) {
    const targetDay = String(filter.dayOfWeek).trim().toLowerCase();
    items = items.filter((item) => item.dayOfWeek?.toLowerCase() === targetDay);
  }
  return items;
}

// --- COURSES ---
export async function updateCourse({ code, title, creditUnits, lecturer, description }, adminUser) {
  const store = await ensureInitialized();
  const courses = await readKey(store, 'courses', INITIAL_COURSES);
  const normCode = normalizeCourseCode(code);
  const idx = courses.findIndex((c) => normalizeCourseCode(c.code) === normCode);
  if (idx < 0) {
    return { success: false, error: `Course "${code}" not found. Valid courses: ${courses.map((c) => c.code).join(', ')}` };
  }

  const updatedCourse = {
    ...courses[idx],
    ...(title ? { title: String(title).trim() } : {}),
    ...(creditUnits !== undefined ? { creditUnits: Number(creditUnits) } : {}),
    ...(lecturer ? { lecturer: String(lecturer).trim() } : {}),
    ...(description ? { description: String(description).trim() } : {}),
  };
  courses[idx] = updatedCourse;
  await writeKey(store, 'courses', courses);
  await appendAuditLog(store, adminUser?.fullName, 'UPDATE_COURSE', `Updated course ${normCode} details.`);
  const meta = await bumpVersion(store);
  return { success: true, record: updatedCourse, meta };
}

export async function getStudentDetailedDossier(query) {
  const store = await ensureInitialized();
  const q = String(query || '').trim().toLowerCase();
  const [users, payments, submissions, complaints] = await Promise.all([
    readKey(store, 'users', []),
    readKey(store, 'payments', []),
    readKey(store, 'submissions', []),
    readKey(store, 'complaints', []),
  ]);

  const matched = users.filter((u) => {
    if (!q) return u.role !== 'admin';
    return (
      u.fullName?.toLowerCase().includes(q) ||
      u.email?.toLowerCase().includes(q) ||
      u.matricNumber?.toLowerCase().includes(q) ||
      u.id?.toLowerCase() === q
    );
  });

  return matched.map((u) => {
    const em = u.email?.trim().toLowerCase();
    return {
      id: u.id,
      fullName: u.fullName,
      matricNumber: u.matricNumber,
      email: u.email,
      role: u.role,
      paymentStatus: u.paymentStatus,
      isBanned: Boolean(u.isBanned),
      banReason: u.banReason || null,
      createdAt: u.createdAt,
      lastLoginAt: u.lastLoginAt || null,
      loginCount: u.loginCount || 0,
      payments: payments.filter((p) => p.studentId === u.id || p.studentEmail?.toLowerCase() === em),
      submissionsCount: submissions.filter((s) => s.studentId === u.id || s.studentEmail?.toLowerCase() === em).length,
      complaintsCount: complaints.filter((c) => c.studentId === u.id || c.studentEmail?.toLowerCase() === em).length,
    };
  });
}

export async function listPendingPaymentsSummary() {
  const store = await ensureInitialized();
  const payments = await readKey(store, 'payments', []);
  return payments
    .filter((p) => p.status === 'PENDING')
    .map((p) => ({
      id: p.id,
      studentName: p.studentName,
      matricNumber: p.matricNumber,
      studentEmail: p.studentEmail,
      senderName: p.senderName,
      bankName: p.bankName,
      transactionReference: p.transactionReference,
      amount: p.amount,
      hasReceiptProof: Boolean(p.proofImageUrl || p.proofReceiptUrl),
      createdAt: p.createdAt,
    }));
}

export async function listAssignmentSubmissionsWithMissing({ assignmentId, courseCode } = {}) {
  const store = await ensureInitialized();
  const [users, assignments, submissions] = await Promise.all([
    readKey(store, 'users', []),
    readKey(store, 'assignments', []),
    readKey(store, 'submissions', []),
  ]);

  const activeStudents = users.filter((u) => u.role !== 'admin' && !u.isBanned);
  let targetAssignments = assignments;
  if (assignmentId) {
    targetAssignments = assignments.filter((a) => a.id === assignmentId);
  } else if (courseCode) {
    const norm = normalizeCourseCode(courseCode);
    targetAssignments = assignments.filter((a) => normalizeCourseCode(a.courseCode) === norm);
  }

  return targetAssignments.map((assign) => {
    const subs = submissions.filter((s) => s.assignmentId === assign.id);
    const submittedStudentIds = new Set(subs.map((s) => s.studentId));
    const submittedEmails = new Set(subs.map((s) => s.studentEmail?.toLowerCase()).filter(Boolean));

    const notSubmittedStudents = activeStudents
      .filter((st) => !submittedStudentIds.has(st.id) && !submittedEmails.has(st.email?.toLowerCase()))
      .map((st) => ({
        id: st.id,
        fullName: st.fullName,
        matricNumber: st.matricNumber,
        email: st.email,
      }));

    return {
      assignmentId: assign.id,
      courseCode: assign.courseCode,
      title: assign.title,
      dueDate: assign.dueDate,
      submittedCount: subs.length,
      submissions: subs,
      notSubmittedCount: notSubmittedStudents.length,
      notSubmittedStudents,
    };
  });
}

// --- NOTES ---
export async function uploadNoteRecord(input, adminUser) {
  const store = await ensureInitialized();
  const courses = await readKey(store, 'courses', INITIAL_COURSES);
  const normCode = normalizeCourseCode(input.courseCode);
  if (!courses.some((c) => normalizeCourseCode(c.code) === normCode)) {
    return { success: false, error: `Unknown course code "${input.courseCode}". Valid courses: ${courses.map((c) => c.code).join(', ')}` };
  }

  const topic = String(input.topic || input.title || '').trim();
  if (!topic) {
    return { success: false, error: 'Note topic/title is required.' };
  }

  const lectureNumber = Number(input.lectureNumber) || 1;
  const description = String(input.description || `Lecture ${lectureNumber} notes covering ${topic} for ${normCode}.`).trim();

  let fileUrl = input.fileUrl || '';
  let fileName = input.fileName || `${normCode}_Lecture${lectureNumber}_${topic.replace(/[^a-zA-Z0-9]+/g, '_')}.pdf`;
  let fileSize = input.fileSize || '1.2 MB';
  let storagePath = '';
  let newlyUploadedFileId = '';

  if (input.fileBase64) {
    const saved = await saveUploadedFile({
      fileName,
      mimeType: input.mimeType || 'application/pdf',
      base64Data: input.fileBase64,
      uploadedBy: adminUser?.email,
      bucketId: 'academic-materials',
      ownerFolder: normCode,
      isPublic: false,
    });
    if (saved.error) return { success: false, error: saved.error };
    fileUrl = saved.fileUrl;
    fileName = saved.fileName;
    fileSize = saved.fileSize;
    storagePath = saved.storagePath || '';
    newlyUploadedFileId = saved.fileId;
  } else if (input.fileId) {
    const existingFile = await getUploadedFile(input.fileId);
    if (!existingFile) {
      return { success: false, error: `Attached file "${input.fileId}" could not be verified in storage.` };
    }
    fileUrl = `/.netlify/functions/hub-sync?fileId=${encodeURIComponent(input.fileId)}`;
    fileName = existingFile.fileName || fileName;
    storagePath = existingFile.storagePath || '';
  } else if (!fileUrl || fileUrl.includes('dummy.pdf')) {
    const pdfB64 = generateSimplePdfBase64({
      courseCode: normCode,
      lectureNumber,
      topic,
      description: input.contentText || description,
    });
    const saved = await saveUploadedFile({
      fileName,
      mimeType: 'application/pdf',
      base64Data: pdfB64,
      uploadedBy: adminUser?.email,
      bucketId: 'academic-materials',
      ownerFolder: normCode,
      isPublic: false,
    });
    if (saved.error) return { success: false, error: saved.error };
    fileUrl = saved.fileUrl;
    fileSize = saved.fileSize;
    storagePath = saved.storagePath || '';
    newlyUploadedFileId = saved.fileId;
  }

  const nowIso = new Date().toISOString();
  const notes = await readKey(store, 'notes', []);
  const newNote = {
    id: 'note-' + Date.now() + '-' + crypto.randomBytes(2).toString('hex'),
    courseCode: normCode,
    lectureNumber,
    topic,
    title: topic,
    description,
    fileUrl,
    fileName,
    fileSize,
    storagePath,
    contentType: 'lecture_note',
    status: 'published',
    uploadDate: nowIso,
    updatedAt: nowIso,
    uploadedBy: adminUser?.fullName || 'Course Rep LEGEND',
  };

  try {
    await writeKey(store, 'notes', [newNote, ...notes]);
    await appendAuditLog(store, adminUser?.fullName, 'UPLOAD_NOTE', `Uploaded ${normCode} Lecture ${lectureNumber}: "${topic}"`);
    const meta = await bumpVersion(store);
    return { success: true, record: newNote, meta };
  } catch (err) {
    // Clean up orphaned storage file if DB save fails
    if (newlyUploadedFileId) {
      await deleteUploadedFile(newlyUploadedFileId);
    }
    return { success: false, error: err?.message || 'Failed to save lecture note metadata.' };
  }
}

export async function updateNoteRecord(input, adminUser) {
  const store = await ensureInitialized();
  const notes = await readKey(store, 'notes', []);
  const idx = notes.findIndex((n) => n.id === input.id);
  if (idx < 0) return { success: false, error: `Lecture note with id "${input.id}" was not found.` };

  const existing = notes[idx];
  const courses = await readKey(store, 'courses', INITIAL_COURSES);
  const nextCourseCode = input.courseCode ? normalizeCourseCode(input.courseCode) : existing.courseCode;
  if (!courses.some((c) => normalizeCourseCode(c.code) === nextCourseCode)) {
    return {
      success: false,
      error: `Unknown course code "${input.courseCode}". Valid courses: ${courses.map((c) => c.code).join(', ')}`,
    };
  }

  const rawTopic = input.topic !== undefined ? input.topic : input.title;
  const nextTopic = rawTopic !== undefined ? String(rawTopic).trim() : existing.topic;
  if (!nextTopic) {
    return { success: false, error: 'Note topic/title cannot be empty.' };
  }

  const nextLectureNumber =
    input.lectureNumber !== undefined ? Number(input.lectureNumber) || existing.lectureNumber : existing.lectureNumber;
  const nextDescription =
    input.description !== undefined ? String(input.description).trim() : existing.description;
  const nextContentType =
    input.contentType !== undefined ? String(input.contentType).trim() || 'lecture_note' : existing.contentType;

  let fileUpdates = {};
  let newlyUploadedFileId = '';
  const oldFileUrl = existing.fileUrl;

  if (input.fileBase64) {
    const targetFileName =
      input.fileName ||
      existing.fileName ||
      `${nextCourseCode}_Lecture${nextLectureNumber}_${nextTopic.replace(/[^a-zA-Z0-9]+/g, '_')}.pdf`;
    const saved = await saveUploadedFile({
      fileName: targetFileName,
      mimeType: input.mimeType || 'application/pdf',
      base64Data: input.fileBase64,
      uploadedBy: adminUser?.email,
      bucketId: 'academic-materials',
      ownerFolder: nextCourseCode,
      isPublic: false,
    });
    if (saved.error) {
      return { success: false, error: saved.error };
    }
    newlyUploadedFileId = saved.fileId;
    fileUpdates = {
      fileUrl: saved.fileUrl,
      fileName: saved.fileName,
      fileSize: saved.fileSize,
      storagePath: saved.storagePath || '',
    };
  }

  const updated = {
    ...existing,
    courseCode: nextCourseCode,
    lectureNumber: nextLectureNumber,
    topic: nextTopic,
    title: nextTopic,
    description: nextDescription,
    contentType: nextContentType,
    ...fileUpdates,
    updatedAt: new Date().toISOString(),
  };

  notes[idx] = updated;
  try {
    await writeKey(store, 'notes', notes);
  } catch (err) {
    // Roll back newly uploaded replacement file if metadata write fails
    if (newlyUploadedFileId) {
      try {
        await deleteUploadedFile(newlyUploadedFileId);
      } catch {}
    }
    return { success: false, error: err?.message || 'Failed to save updated lecture note.' };
  }

  // Delete the old file only after the new file and updated record are persisted
  if (newlyUploadedFileId && oldFileUrl && oldFileUrl !== updated.fileUrl) {
    try {
      await deleteUploadedFile(oldFileUrl);
    } catch {}
  }

  await appendAuditLog(
    store,
    adminUser?.fullName,
    'UPDATE_NOTE',
    `Updated note ${updated.courseCode} Lecture ${updated.lectureNumber}: "${updated.topic}"${newlyUploadedFileId ? ' (replaced file)' : ''}`
  );
  const meta = await bumpVersion(store);
  return { success: true, record: updated, meta };
}

export async function deleteNoteRecord(id, adminUser) {
  const store = await ensureInitialized();
  const notes = await readKey(store, 'notes', []);
  const existing = notes.find((n) => n.id === id);
  if (!existing) return { success: false, error: `Lecture note with id "${id}" not found.` };

  const next = notes.filter((n) => n.id !== id);
  await writeKey(store, 'notes', next);
  await deleteUploadedFile(existing.fileUrl);
  await appendAuditLog(store, adminUser?.fullName, 'DELETE_NOTE', `Deleted note ${existing.courseCode}: "${existing.topic}"`);
  const meta = await bumpVersion(store);
  return { success: true, deleted: existing, meta };
}

// --- TIMETABLE & VENUES (BI-DIRECTIONALLY SYNCHRONIZED) ---
export async function addTimetableClassRecord(input, adminUser) {
  const store = await ensureInitialized();
  const courses = await readKey(store, 'courses', INITIAL_COURSES);
  const normCode = normalizeCourseCode(input.courseCode);
  const course = courses.find((c) => normalizeCourseCode(c.code) === normCode);
  if (!course) {
    return { success: false, error: `Unknown course code "${input.courseCode}".` };
  }

  const dayOfWeek = String(input.dayOfWeek || '').trim();
  const validDays = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'];
  const matchedDay = validDays.find((d) => d.toLowerCase() === dayOfWeek.toLowerCase());
  if (!matchedDay) {
    return { success: false, error: `Invalid dayOfWeek "${dayOfWeek}". Must be Monday through Friday.` };
  }

  const startTime = String(input.startTime || '').trim();
  const endTime = String(input.endTime || '').trim();
  const venue = String(input.venue || '').trim();
  if (!startTime || !endTime || !venue) {
    return { success: false, error: 'startTime, endTime, and venue are all required.' };
  }

  const timetable = await readKey(store, 'timetable', []);
  const newEntry = {
    id: 'tt-' + Date.now() + '-' + crypto.randomBytes(2).toString('hex'),
    dayOfWeek: matchedDay,
    startTime,
    endTime,
    courseCode: course.code,
    courseTitle: input.courseTitle || course.title,
    lecturer: input.lecturer || course.lecturer,
    venue,
    semester: input.semester || 'First Semester',
    academicYear: input.academicYear || '2026/2027',
  };

  await writeKey(store, 'timetable', [...timetable, newEntry]);
  await appendAuditLog(
    store,
    adminUser?.fullName,
    'ADD_TIMETABLE_CLASS',
    `Added ${newEntry.courseCode} on ${newEntry.dayOfWeek} (${startTime}-${endTime}) at ${venue}`
  );
  const meta = await bumpVersion(store);
  return { success: true, record: newEntry, meta };
}

export async function updateTimetableClassRecord(input, adminUser) {
  const store = await ensureInitialized();
  const timetable = await readKey(store, 'timetable', []);
  const idx = timetable.findIndex((t) => t.id === input.id);
  if (idx < 0) {
    return { success: false, error: `Timetable class with id "${input.id}" not found.` };
  }

  const validDays = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'];
  let dayOfWeek = timetable[idx].dayOfWeek;
  if (input.dayOfWeek) {
    const m = validDays.find((d) => d.toLowerCase() === String(input.dayOfWeek).trim().toLowerCase());
    if (!m) return { success: false, error: `Invalid dayOfWeek "${input.dayOfWeek}".` };
    dayOfWeek = m;
  }

  const updated = {
    ...timetable[idx],
    dayOfWeek,
    ...(input.startTime ? { startTime: String(input.startTime).trim() } : {}),
    ...(input.endTime ? { endTime: String(input.endTime).trim() } : {}),
    ...(input.venue ? { venue: String(input.venue).trim() } : {}),
    ...(input.lecturer ? { lecturer: String(input.lecturer).trim() } : {}),
    ...(input.courseTitle ? { courseTitle: String(input.courseTitle).trim() } : {}),
  };

  timetable[idx] = updated;
  await writeKey(store, 'timetable', timetable);

  // Keep course venue synced if venue changed
  if (input.venue) {
    const venues = await readKey(store, 'venues', []);
    const nextVenues = venues.map((v) =>
      normalizeCourseCode(v.courseCode) === normalizeCourseCode(updated.courseCode)
        ? {
            ...v,
            venueName: updated.venue,
            dayTime: `${updated.dayOfWeek}s ${updated.startTime} - ${updated.endTime}`,
            isChanged: true,
            changeNotice: `Timetable venue updated to ${updated.venue}.`,
          }
        : v
    );
    await writeKey(store, 'venues', nextVenues);
  }

  await appendAuditLog(
    store,
    adminUser?.fullName,
    'EDIT_TIMETABLE_CLASS',
    `Updated ${updated.courseCode} (${updated.dayOfWeek} ${updated.startTime}-${updated.endTime}, ${updated.venue})`
  );
  const meta = await bumpVersion(store);
  return { success: true, record: updated, meta };
}

export async function deleteTimetableClassRecord(id, adminUser) {
  const store = await ensureInitialized();
  const timetable = await readKey(store, 'timetable', []);
  const existing = timetable.find((t) => t.id === id);
  if (!existing) {
    return { success: false, error: `Timetable class with id "${id}" not found.` };
  }
  await writeKey(store, 'timetable', timetable.filter((t) => t.id !== id));
  await appendAuditLog(
    store,
    adminUser?.fullName,
    'DELETE_TIMETABLE_CLASS',
    `Removed ${existing.courseCode} class on ${existing.dayOfWeek}`
  );
  const meta = await bumpVersion(store);
  return { success: true, deleted: existing, meta };
}

export async function updateVenueRecord(input, adminUser) {
  const store = await ensureInitialized();
  const courses = await readKey(store, 'courses', INITIAL_COURSES);
  const normCode = normalizeCourseCode(input.courseCode);
  const course = courses.find((c) => normalizeCourseCode(c.code) === normCode);
  const venueName = String(input.venueName || input.venue || '').trim();
  if (!normCode || !venueName) {
    return { success: false, error: 'courseCode and venueName are required.' };
  }

  const changeNotice =
    input.changeNotice || `Notice: Lecture venue updated to ${venueName}. Please be seated 10 mins early.`;

  let venues = await readKey(store, 'venues', INITIAL_VENUES);
  let found = false;
  let updatedVenue = null;

  venues = venues.map((v) => {
    if (normalizeCourseCode(v.courseCode) === normCode) {
      found = true;
      updatedVenue = {
        ...v,
        venueName,
        ...(input.dayTime ? { dayTime: String(input.dayTime).trim() } : {}),
        ...(input.capacity !== undefined ? { capacity: Number(input.capacity) } : {}),
        isChanged: true,
        changeNotice,
      };
      return updatedVenue;
    }
    return v;
  });

  if (!found) {
    updatedVenue = {
      id: 'v-' + Date.now() + '-' + crypto.randomBytes(2).toString('hex'),
      courseCode: course ? course.code : normCode,
      courseName: course ? course.title : normCode,
      venueName,
      capacity: Number(input.capacity) || 180,
      dayTime: input.dayTime || 'Announced weekly',
      isChanged: true,
      changeNotice,
    };
    venues = [...venues, updatedVenue];
  }

  await writeKey(store, 'venues', venues);

  // Sync matching timetable rows so timetable & venues never drift out of sync!
  const timetable = await readKey(store, 'timetable', []);
  const syncedTimetable = timetable.map((t) =>
    normalizeCourseCode(t.courseCode) === normCode ? { ...t, venue: venueName } : t
  );
  await writeKey(store, 'timetable', syncedTimetable);

  await appendAuditLog(store, adminUser?.fullName, 'UPDATE_VENUE', `Changed ${normCode} lecture venue to ${venueName}`);
  const meta = await bumpVersion(store);
  return { success: true, record: updatedVenue, meta };
}

// --- ASSIGNMENTS ---
export async function createAssignmentRecord(input, adminUser) {
  const store = await ensureInitialized();
  const courses = await readKey(store, 'courses', INITIAL_COURSES);
  const normCode = normalizeCourseCode(input.courseCode);
  if (!courses.some((c) => normalizeCourseCode(c.code) === normCode)) {
    return { success: false, error: `Unknown course code "${input.courseCode}".` };
  }

  const title = String(input.title || '').trim();
  const instructions = String(input.instructions || '').trim();
  const dueDate = String(input.dueDate || '').trim();
  if (!title || !instructions || !dueDate) {
    return { success: false, error: 'title, instructions, and dueDate are all required.' };
  }

  const assignments = await readKey(store, 'assignments', []);
  const newAssign = {
    id: 'assign-' + Date.now() + '-' + crypto.randomBytes(2).toString('hex'),
    courseCode: normCode,
    title,
    instructions,
    dueDate,
    maxScore: Number(input.maxScore) || 20,
    createdBy: input.createdBy || adminUser?.fullName || 'Course Rep LEGEND',
    createdAt: new Date().toISOString(),
  };

  await writeKey(store, 'assignments', [newAssign, ...assignments]);
  await appendAuditLog(store, adminUser?.fullName, 'CREATE_ASSIGNMENT', `Created ${normCode} assignment: "${title}"`);
  const meta = await bumpVersion(store);
  return { success: true, record: newAssign, meta };
}

export async function updateAssignmentRecord(input, adminUser) {
  const store = await ensureInitialized();
  const assignments = await readKey(store, 'assignments', []);
  const idx = assignments.findIndex((a) => a.id === input.id);
  if (idx < 0) {
    return { success: false, error: `Assignment with id "${input.id}" not found.` };
  }

  const existing = assignments[idx];
  const courses = await readKey(store, 'courses', INITIAL_COURSES);
  const nextCourseCode = input.courseCode ? normalizeCourseCode(input.courseCode) : existing.courseCode;
  if (!courses.some((c) => normalizeCourseCode(c.code) === nextCourseCode)) {
    return { success: false, error: `Unknown course code "${input.courseCode}".` };
  }

  const nextTitle = input.title !== undefined ? String(input.title).trim() : existing.title;
  const nextInstructions =
    input.instructions !== undefined ? String(input.instructions).trim() : existing.instructions;
  const nextDueDate = input.dueDate !== undefined ? String(input.dueDate).trim() : existing.dueDate;
  if (!nextTitle || !nextInstructions || !nextDueDate) {
    return { success: false, error: 'title, instructions, and dueDate cannot be empty.' };
  }

  const updated = {
    ...existing,
    courseCode: nextCourseCode,
    title: nextTitle,
    instructions: nextInstructions,
    dueDate: nextDueDate,
    maxScore: input.maxScore !== undefined ? Number(input.maxScore) || existing.maxScore : existing.maxScore,
    updatedAt: new Date().toISOString(),
  };

  assignments[idx] = updated;
  await writeKey(store, 'assignments', assignments);
  await appendAuditLog(store, adminUser?.fullName, 'UPDATE_ASSIGNMENT', `Updated assignment ${updated.courseCode}: "${updated.title}"`);
  const meta = await bumpVersion(store);
  return { success: true, record: updated, meta };
}

export async function deleteAssignmentRecord(id, adminUser) {
  const store = await ensureInitialized();
  const assignments = await readKey(store, 'assignments', []);
  const existing = assignments.find((a) => a.id === id);
  if (!existing) {
    return { success: false, error: `Assignment with id "${id}" not found.` };
  }
  await writeKey(store, 'assignments', assignments.filter((a) => a.id !== id));
  await appendAuditLog(store, adminUser?.fullName, 'DELETE_ASSIGNMENT', `Deleted assignment "${existing.title}"`);
  const meta = await bumpVersion(store);
  return { success: true, deleted: existing, meta };
}

// --- ANNOUNCEMENTS & COURSE REP ---
export async function publishAnnouncementRecord(input, adminUser) {
  const store = await ensureInitialized();
  const title = String(input.title || '').trim();
  const content = String(input.content || '').trim();
  if (!title || !content) {
    return { success: false, error: 'Announcement title and content are required.' };
  }

  const announcements = await readKey(store, 'announcements', []);
  const author = normalizeAdminDisplayName(input.authorName || adminUser?.fullName || 'LEGEND', 'LEGEND');
  const newAnn = {
    id: 'ann-' + Date.now() + '-' + crypto.randomBytes(2).toString('hex'),
    title,
    content,
    priority: input.priority === 'URGENT' ? 'URGENT' : 'NORMAL',
    targetLevel: input.targetLevel || '100',
    authorName: author,
    createdAt: new Date().toISOString(),
  };

  await writeKey(store, 'announcements', [newAnn, ...announcements]);
  await appendAuditLog(store, adminUser?.fullName, 'PUBLISH_ANNOUNCEMENT', `Published announcement: "${title}"`);
  const meta = await bumpVersion(store);
  return { success: true, record: newAnn, meta };
}

export async function deleteAnnouncementRecord(id, adminUser) {
  const store = await ensureInitialized();
  const announcements = await readKey(store, 'announcements', []);
  const existing = announcements.find((a) => a.id === id);
  if (!existing) {
    return { success: false, error: `Announcement with id "${id}" not found.` };
  }
  await writeKey(store, 'announcements', announcements.filter((a) => a.id !== id));
  await appendAuditLog(store, adminUser?.fullName, 'DELETE_ANNOUNCEMENT', `Deleted announcement: "${existing.title}"`);
  const meta = await bumpVersion(store);
  return { success: true, deleted: existing, meta };
}

export async function markAnnouncementsReadRecord({ announcementIds, id, markAll = false } = {}, callerUser) {
  if (!callerUser || !callerUser.email) {
    return { success: false, error: 'Authentication required to mark announcements read.' };
  }
  const store = await ensureInitialized();
  const callerEmail = callerUser.email.trim().toLowerCase();
  const announcements = await readKey(store, 'announcements', INITIAL_ANNOUNCEMENTS);
  const validIds = new Set(announcements.map((a) => a.id));
  const readMap = await readKey(store, 'private_read_announcements', {});
  const existing = Array.isArray(readMap[callerEmail])
    ? readMap[callerEmail].filter((itemId) => validIds.has(itemId))
    : [];
  const nextSet = new Set(existing);

  if (markAll) {
    announcements.forEach((a) => nextSet.add(a.id));
  } else {
    const idsToMark = Array.isArray(announcementIds) ? announcementIds : id ? [id] : [];
    idsToMark.forEach((itemId) => {
      if (itemId && validIds.has(String(itemId))) {
        nextSet.add(String(itemId));
      }
    });
  }

  const nextList = Array.from(nextSet);
  readMap[callerEmail] = nextList;
  await writeKey(store, 'private_read_announcements', readMap);
  const meta = await bumpVersion(store);
  return { success: true, readAnnouncementIds: nextList, meta };
}

export async function updateCourseRepRecord(updates, adminUser) {
  const store = await ensureInitialized();
  const current = await readKey(store, 'courseRep', INITIAL_COURSE_REP);

  let nextPhotoUrl = updates.photoUrl ? String(updates.photoUrl).trim() : undefined;
  let newlyUploadedFileId = '';

  if (updates.photoBase64 || (nextPhotoUrl && nextPhotoUrl.startsWith('data:'))) {
    const saved = await saveUploadedFile({
      fileName: updates.photoFileName || 'course_rep_photo.jpg',
      mimeType: updates.mimeType || 'image/jpeg',
      base64Data: updates.photoBase64 || nextPhotoUrl,
      uploadedBy: adminUser?.email || ADMIN_EMAIL,
      bucketId: 'course-rep-pictures',
      ownerFolder: 'rep',
      isPublic: true,
    });
    if (saved.error) {
      return { success: false, error: `Course Rep photo upload failed: ${saved.error}` };
    }
    nextPhotoUrl = saved.fileUrl;
    newlyUploadedFileId = saved.fileId;
  } else if (updates.photoFileId) {
    const existing = await getUploadedFile(updates.photoFileId);
    if (!existing) {
      return { success: false, error: 'Uploaded Course Representative photo was not found in storage.' };
    }
    nextPhotoUrl = `/.netlify/functions/hub-sync?fileId=${encodeURIComponent(updates.photoFileId)}`;
  }

  const updated = {
    ...current,
    ...(updates.fullName ? { fullName: String(updates.fullName).trim() } : {}),
    ...(updates.phone ? { phone: String(updates.phone).trim() } : {}),
    ...(updates.email ? { email: String(updates.email).trim() } : {}),
    ...(nextPhotoUrl ? { photoUrl: nextPhotoUrl } : {}),
    updatedAt: new Date().toISOString(),
  };

  try {
    await writeKey(store, 'courseRep', updated);
    await appendAuditLog(store, adminUser?.fullName, 'UPDATE_COURSE_REP', 'Updated official Course Representative profile.');
    const meta = await bumpVersion(store);
    return { success: true, record: updated, meta };
  } catch (err) {
    if (newlyUploadedFileId) {
      await deleteUploadedFile(newlyUploadedFileId);
    }
    return { success: false, error: err?.message || 'Failed to update Course Representative record.' };
  }
}

// --- PAYMENTS, ACCESS, BAN/UNBAN, SUBMISSIONS, COMPLAINTS ---
export async function submitPaymentRecord(input, callerUser) {
  const store = await ensureInitialized();
  const payments = await readKey(store, 'payments', []);
  const txRef = String(input.transactionReference || '').trim();
  if (!txRef) return { success: false, error: 'Transaction reference is required.' };

  if (payments.some((p) => p.transactionReference?.trim().toUpperCase() === txRef.toUpperCase())) {
    return { success: false, error: 'This transaction reference has already been submitted.' };
  }

  let proofUrl = input.proofImageUrl || input.proofReceiptUrl || undefined;
  let newlyUploadedFileId = '';
  let storagePath = '';

  if (input.proofImageBase64 || (proofUrl && String(proofUrl).startsWith('data:'))) {
    const saved = await saveUploadedFile({
      fileName: input.proofFileName || `payment_proof_${callerUser.id}.jpg`,
      mimeType: input.proofMimeType || 'image/jpeg',
      base64Data: input.proofImageBase64 || proofUrl,
      uploadedBy: callerUser.email,
      bucketId: 'payment-proofs',
      ownerFolder: callerUser.id,
      isPublic: false,
    });
    if (saved.error) {
      return { success: false, error: `Receipt proof upload failed: ${saved.error}` };
    }
    proofUrl = saved.fileUrl;
    storagePath = saved.storagePath || '';
    newlyUploadedFileId = saved.fileId;
  }

  const record = {
    id: 'pay-' + Date.now(),
    studentId: callerUser.id,
    studentEmail: callerUser.email,
    studentName: callerUser.fullName,
    matricNumber: callerUser.matricNumber,
    amount: 1000,
    senderName: String(input.senderName || callerUser.fullName).trim(),
    bankName: String(input.bankName || 'OPay').trim(),
    transactionReference: txRef,
    proofImageUrl: proofUrl,
    storagePath: storagePath || undefined,
    status: 'PENDING',
    createdAt: new Date().toISOString(),
  };

  try {
    await writeKey(store, 'payments', [record, ...payments]);

    // Atomically update student's profile status to PENDING
    const users = await readKey(store, 'users', []);
    const nextUsers = users.map((u) =>
      u.id === callerUser.id || u.email?.toLowerCase() === callerUser.email.toLowerCase()
        ? { ...u, paymentStatus: 'PENDING' }
        : u
    );
    await writeKey(store, 'users', nextUsers);
    await appendActivityLog(store, {
      type: 'PAYMENT_SUBMITTED',
      category: 'PAYMENTS',
      severity: 'info',
      actorId: callerUser.id,
      actorName: callerUser.fullName,
      matricNumber: callerUser.matricNumber,
      actorEmail: callerUser.email,
      actorRole: callerUser.role,
      summary: `${callerUser.fullName} submitted ₦1,000 ${record.bankName} proof (Ref: ${record.transactionReference}).`,
    });
    const meta = await bumpVersion(store);
    return { success: true, record, meta };
  } catch (err) {
    if (newlyUploadedFileId) {
      await deleteUploadedFile(newlyUploadedFileId);
    }
    return { success: false, error: err?.message || 'Failed to save payment record.' };
  }
}

export async function updatePaymentStatusRecord({ id, status, rejectionReason, expectedStatus }, adminUser) {
  const store = await ensureInitialized();
  const payments = await readKey(store, 'payments', []);
  const target = payments.find((p) => p.id === id);
  if (!target) return { success: false, error: 'Payment record not found.' };

  // Optimistic concurrency guard: prevent duplicate/conflicting verification by two admins
  if (expectedStatus && target.status !== expectedStatus) {
    return {
      success: false,
      conflict: true,
      error: `This payment was already updated to ${target.status}${target.approvedBy ? ` by ${target.approvedBy}` : ''}. Refreshing latest data.`,
    };
  }
  if (!expectedStatus && target.status === status) {
    return {
      success: false,
      conflict: true,
      error: `Payment is already marked ${status}${target.approvedBy ? ` by ${target.approvedBy}` : ''}.`,
    };
  }

  let matchedPayment = null;
  const nextPayments = payments.map((p) => {
    if (p.id === id) {
      matchedPayment = {
        ...p,
        status,
        ...(rejectionReason ? { rejectionReason } : {}),
        ...(status === 'APPROVED' ? { approvedBy: adminUser.fullName, approvedAt: new Date().toISOString() } : {}),
        updatedBy: adminUser?.fullName || 'LEGEND',
        updatedAt: new Date().toISOString(),
      };
      return matchedPayment;
    }
    return p;
  });
  await writeKey(store, 'payments', nextPayments);

  const users = await readKey(store, 'users', []);
  const nextUsers = users.map((u) => {
    const matchById = matchedPayment.studentId && u.id === matchedPayment.studentId;
    const matchByEmail =
      matchedPayment.studentEmail &&
      u.email?.trim().toLowerCase() === matchedPayment.studentEmail.trim().toLowerCase();
    return matchById || matchByEmail ? { ...u, paymentStatus: status } : u;
  });
  await writeKey(store, 'users', nextUsers);
  await appendAuditLog(
    store,
    adminUser?.fullName,
    status === 'APPROVED' ? 'APPROVE_PAYMENT' : 'REJECT_PAYMENT',
    `${status} payment for ${matchedPayment.studentName} (${matchedPayment.matricNumber})`
  );
  await appendActivityLog(store, {
    type: status === 'APPROVED' ? 'PAYMENT_VERIFIED' : 'PAYMENT_REJECTED',
    category: 'PAYMENTS',
    severity: status === 'APPROVED' ? 'info' : 'warning',
    actorId: matchedPayment.studentId,
    actorName: matchedPayment.studentName,
    matricNumber: matchedPayment.matricNumber,
    actorEmail: matchedPayment.studentEmail,
    actorRole: 'student',
    summary: `${adminUser?.fullName || 'LEGEND'} marked ₦1,000 payment as ${status} for ${matchedPayment.studentName} (${matchedPayment.matricNumber}).`,
  });
  const meta = await bumpVersion(store);
  return { success: true, record: matchedPayment, meta };
}

export async function updateUserAccessRecord({ studentId, paymentStatus }, adminUser) {
  const store = await ensureInitialized();
  const users = await readKey(store, 'users', []);
  let found = null;
  const nextUsers = users.map((u) => {
    if (u.id === studentId) {
      found = { ...u, paymentStatus };
      return found;
    }
    return u;
  });
  if (!found) return { success: false, error: 'Student account not found.' };

  await writeKey(store, 'users', nextUsers);
  await appendAuditLog(store, adminUser?.fullName, 'SET_USER_ACCESS', `Set course note access to ${paymentStatus} for ${found.fullName}`);
  const meta = await bumpVersion(store);
  return { success: true, record: found, meta };
}

export async function updateUserBanRecord({ studentId, isBanned, reason }, adminUser) {
  const store = await ensureInitialized();
  const users = await readKey(store, 'users', []);
  let found = null;
  const nextUsers = users.map((u) => {
    if (u.id === studentId && u.role !== 'admin') {
      found = {
        ...u,
        isBanned: Boolean(isBanned),
        bannedAt: isBanned ? new Date().toISOString() : undefined,
        banReason: isBanned ? (reason || 'Suspended by Course Representative') : undefined,
      };
      return found;
    }
    return u;
  });
  if (!found) return { success: false, error: 'Student account not found or cannot ban admin.' };

  await writeKey(store, 'users', nextUsers);
  await appendAuditLog(
    store,
    adminUser?.fullName,
    isBanned ? 'BAN_STUDENT' : 'UNBAN_STUDENT',
    `${isBanned ? 'Suspended' : 'Restored'} account for ${found.fullName} (${found.matricNumber})`
  );
  const meta = await bumpVersion(store);
  return { success: true, record: found, meta };
}

export async function requestMatricChangeOtpRecord(data, callerUser) {
  const store = await ensureInitialized();
  if (!callerUser || !callerUser.email) {
    return { success: false, error: 'Authentication required.' };
  }

  const newMatric = String(data?.newMatricNumber || '').trim().toUpperCase();
  if (!newMatric || newMatric.length < 5 || newMatric.length > 30 || !/^[A-Z0-9/-]+$/.test(newMatric)) {
    return {
      success: false,
      error: 'Enter a valid matriculation/registration number (5–30 characters: letters, numbers, "/" or "-").',
    };
  }

  const currentMatric = String(callerUser.matricNumber || '').trim().toUpperCase();
  if (newMatric === currentMatric) {
    return {
      success: false,
      error: 'The new matriculation number must be different from your current one.',
    };
  }

  const users = await readKey(store, 'users', []);
  const duplicate = users.find(
    (u) =>
      u.id !== callerUser.id &&
      String(u.matricNumber || '').trim().toUpperCase() === newMatric
  );
  if (duplicate) {
    return {
      success: false,
      error: 'This matriculation/registration number is already registered to another student.',
    };
  }

  const normEmail = callerUser.email.trim().toLowerCase();
  const existingOtp = await readServerOtpRecord(store, normEmail, 'MATRIC_CHANGE_OTP');
  const cooldownMs = 60 * 1000;
  if (existingOtp?.createdAt && Date.now() - existingOtp.createdAt < cooldownMs) {
    const waitSec = Math.max(1, Math.ceil((cooldownMs - (Date.now() - existingOtp.createdAt)) / 1000));
    return {
      success: false,
      retryAfterSeconds: waitSec,
      error: `Please wait ${waitSec}s before requesting another verification code.`,
    };
  }

  const code = String(crypto.randomInt(100000, 1000000));
  await storeServerOtp({
    email: normEmail,
    code,
    type: 'MATRIC_CHANGE_OTP',
    meta: {
      fullName: callerUser.fullName,
      userId: callerUser.id,
      newMatricNumber: newMatric,
      attempts: 0,
    },
  });

  return {
    success: true,
    email: normEmail,
    fullName: callerUser.fullName,
    newMatricNumber: newMatric,
    code,
  };
}

export async function clearMatricChangeOtp(email) {
  const store = await ensureInitialized();
  const normEmail = String(email || '').trim().toLowerCase();
  if (normEmail) {
    await deleteServerOtpRecord(store, normEmail, 'MATRIC_CHANGE_OTP');
  }
}

export async function confirmMatricChangeRecord(data, callerUser) {
  const store = await ensureInitialized();
  if (!callerUser || !callerUser.email) {
    return { success: false, error: 'Authentication required.' };
  }

  const normEmail = callerUser.email.trim().toLowerCase();
  const otpRecord = await readServerOtpRecord(store, normEmail, 'MATRIC_CHANGE_OTP');
  if (!otpRecord || (!otpRecord.codeHash && !otpRecord.code)) {
    return { success: false, error: 'No active verification code found. Please request a new code.' };
  }

  if (otpRecord.expiresAt && Date.now() > otpRecord.expiresAt) {
    await deleteServerOtpRecord(store, normEmail, 'MATRIC_CHANGE_OTP');
    return { success: false, error: 'Verification code has expired. Please request a new code.' };
  }

  if (otpRecord.meta?.userId && otpRecord.meta.userId !== callerUser.id) {
    return { success: false, error: 'Verification code does not match the signed-in account.' };
  }

  const submittedCode = normalizeOtpDigits(data?.otp);
  const attempts = Number(otpRecord.meta?.attempts || 0);

  const submittedHash = hashOtpSecret(await getSigningSecret(store), normEmail, submittedCode);
  const matricCodeMatches = otpRecord.codeHash
    ? otpRecord.codeHash === submittedHash
    : normalizeOtpDigits(otpRecord.code) === submittedCode;

  if (!submittedCode || !matricCodeMatches) {
    const nextAttempts = attempts + 1;
    if (nextAttempts >= 5) {
      await deleteServerOtpRecord(store, normEmail, 'MATRIC_CHANGE_OTP');
      return {
        success: false,
        error: 'Too many invalid attempts. Verification code invalidated — please request a new one.',
      };
    }
    await incrementServerOtpAttempts(store, normEmail, 'MATRIC_CHANGE_OTP', otpRecord, nextAttempts);
    return {
      success: false,
      error: `Invalid verification code (${5 - nextAttempts} attempt${5 - nextAttempts === 1 ? '' : 's'} remaining).`,
    };
  }

  const targetMatric = String(otpRecord.meta?.newMatricNumber || '').trim().toUpperCase();
  const requestedMatric = String(data?.newMatricNumber || targetMatric).trim().toUpperCase();
  if (!targetMatric || requestedMatric !== targetMatric) {
    return {
      success: false,
      error: 'Matriculation number mismatch. Please request a fresh verification code.',
    };
  }

  const users = await readKey(store, 'users', []);
  const duplicate = users.find(
    (u) =>
      u.id !== callerUser.id &&
      String(u.matricNumber || '').trim().toUpperCase() === targetMatric
  );
  if (duplicate) {
    await deleteServerOtpRecord(store, normEmail, 'MATRIC_CHANGE_OTP');
    return {
      success: false,
      error: 'This matriculation/registration number was claimed by another account. Please choose another.',
    };
  }

  let updatedUser = null;
  let previousMatric = callerUser.matricNumber || '';
  const changedAt = new Date().toISOString();

  const nextUsers = users.map((u) => {
    if (u.id === callerUser.id || u.email?.toLowerCase() === normEmail) {
      previousMatric = u.matricNumber || previousMatric;
      const historyEntry = {
        previousMatric,
        newMatric: targetMatric,
        changedAt,
      };
      const prevHistory = Array.isArray(u.matricHistory) ? u.matricHistory : [];
      updatedUser = {
        ...u,
        matricNumber: targetMatric,
        matricUpdatedAt: changedAt,
        matricHistory: [historyEntry, ...prevHistory.slice(0, 19)],
      };
      return updatedUser;
    }
    return u;
  });

  if (!updatedUser) {
    return { success: false, error: 'Student profile record not found.' };
  }

  await writeKey(store, 'users', nextUsers);

  // Synchronize connected records (preserving original studentId and payment/access statuses)
  const syncCollection = async (key) => {
    const list = await readKey(store, key, []);
    if (!Array.isArray(list) || list.length === 0) return;
    let changed = false;
    const nextList = list.map((item) => {
      if (
        item &&
        (item.studentId === callerUser.id ||
          (item.studentEmail && item.studentEmail.toLowerCase() === normEmail))
      ) {
        if (item.matricNumber !== targetMatric) {
          changed = true;
          return { ...item, matricNumber: targetMatric };
        }
      }
      return item;
    });
    if (changed) {
      await writeKey(store, key, nextList);
    }
  };

  await Promise.all([
    syncCollection('payments'),
    syncCollection('submissions'),
    syncCollection('complaints'),
  ]);

  await deleteServerOtpRecord(store, normEmail, 'MATRIC_CHANGE_OTP');
  await appendAuditLog(
    store,
    updatedUser.fullName,
    'MATRIC_NUMBER_CHANGED',
    `${updatedUser.fullName} updated matric number from ${previousMatric || 'N/A'} to ${targetMatric}`
  );
  await appendActivityLog(store, {
    type: 'MATRIC_CHANGE',
    category: 'MATRIC',
    severity: 'security',
    actorId: updatedUser.id,
    actorName: updatedUser.fullName,
    matricNumber: targetMatric,
    actorEmail: normEmail,
    actorRole: updatedUser.role,
    summary: `${updatedUser.fullName} changed matriculation number from ${previousMatric || 'N/A'} to ${targetMatric} via OTP.`,
  });

  const meta = await bumpVersion(store);
  const { passwordHash: _ph, ...safeRecord } = updatedUser;
  return {
    success: true,
    record: safeRecord,
    meta,
  };
}

export async function updateOwnProfileRecord(updates, callerUser) {
  const store = await ensureInitialized();
  const users = await readKey(store, 'users', []);

  let nextAvatarUrl = updates.avatarUrl;
  let newlyUploadedFileId = '';

  if (updates.avatarBase64 || (typeof nextAvatarUrl === 'string' && nextAvatarUrl.startsWith('data:'))) {
    const saved = await saveUploadedFile({
      fileName: updates.avatarFileName || `avatar_${callerUser.id}.jpg`,
      mimeType: updates.mimeType || 'image/jpeg',
      base64Data: updates.avatarBase64 || nextAvatarUrl,
      uploadedBy: callerUser.email,
      bucketId: 'profile-pictures',
      ownerFolder: callerUser.id,
      isPublic: true,
    });
    if (saved.error) {
      return { success: false, error: `Profile picture upload failed: ${saved.error}` };
    }
    nextAvatarUrl = saved.fileUrl;
    newlyUploadedFileId = saved.fileId;
  }

  let updated = null;
  const nextUsers = users.map((u) => {
    if (u.id === callerUser.id || u.email?.toLowerCase() === callerUser.email.toLowerCase()) {
      // Strictly allow safe profile fields ONLY (never role, paymentStatus, isBanned!)
      updated = {
        ...u,
        ...(updates.fullName ? { fullName: String(updates.fullName).trim() } : {}),
        ...(nextAvatarUrl !== undefined ? { avatarUrl: nextAvatarUrl || undefined } : {}),
      };
      return updated;
    }
    return u;
  });
  if (!updated) {
    if (newlyUploadedFileId) await deleteUploadedFile(newlyUploadedFileId);
    return { success: false, error: 'User profile not found.' };
  }
  try {
    await writeKey(store, 'users', nextUsers);
    await appendActivityLog(store, {
      type: 'PROFILE_UPDATE',
      category: 'PROFILE',
      severity: 'info',
      actorId: updated.id,
      actorName: updated.fullName,
      matricNumber: updated.matricNumber,
      actorEmail: updated.email,
      actorRole: updated.role,
      summary: `${updated.fullName} updated profile settings${updates.avatarBase64 || updates.avatarUrl === '' ? ' (including photo)' : ''}.`,
    });
    const meta = await bumpVersion(store);
    return { success: true, record: updated, meta };
  } catch (err) {
    if (newlyUploadedFileId) await deleteUploadedFile(newlyUploadedFileId);
    return { success: false, error: err?.message || 'Failed to save profile update.' };
  }
}

export async function submitAssignmentWorkRecord(_input, _callerUser) {
  return {
    success: false,
    disabled: true,
    error:
      'Online assignment submission through the website is disabled. View assignment instructions and deadlines here and submit as instructed by your lecturer.',
  };
}

export async function gradeSubmissionRecord({ id, grade, feedback }, adminUser) {
  const store = await ensureInitialized();
  const submissions = await readKey(store, 'submissions', []);
  let found = null;
  const next = submissions.map((s) => {
    if (s.id === id) {
      found = { ...s, grade: Number(grade), score: Number(grade), feedback };
      return found;
    }
    return s;
  });
  if (!found) return { success: false, error: 'Submission not found.' };
  await writeKey(store, 'submissions', next);
  await appendAuditLog(store, adminUser?.fullName, 'GRADE_SUBMISSION', `Graded ${found.studentName} (${found.courseCode}) score: ${grade}`);
  const meta = await bumpVersion(store);
  return { success: true, record: found, meta };
}

export async function submitComplaintRecord(input, callerUser) {
  const store = await ensureInitialized();
  const complaints = await readKey(store, 'complaints', []);
  const newComp = {
    id: 'comp-' + Date.now(),
    studentId: callerUser.id,
    studentEmail: callerUser.email,
    studentName: callerUser.fullName,
    matricNumber: callerUser.matricNumber,
    subject: String(input.subject || '').trim(),
    category: input.category || 'Other academic issues',
    message: String(input.message || '').trim(),
    status: 'OPEN',
    createdAt: new Date().toISOString(),
    responses: [],
  };
  await writeKey(store, 'complaints', [newComp, ...complaints]);
  const meta = await bumpVersion(store);
  return { success: true, record: newComp, meta };
}

export async function replyComplaintRecord({ id, text }, adminUser) {
  const store = await ensureInitialized();
  const complaints = await readKey(store, 'complaints', []);
  let found = null;
  const next = complaints.map((c) => {
    if (c.id === id) {
      found = {
        ...c,
        status: 'IN_PROGRESS',
        responses: [
          ...(c.responses || []),
          {
            id: 'resp-' + Date.now(),
            complaintId: id,
            responderName: adminUser.fullName,
            responderRole: 'Admin / Course Rep',
            message: String(text || '').trim(),
            createdAt: new Date().toISOString(),
          },
        ],
      };
      return found;
    }
    return c;
  });
  if (!found) return { success: false, error: 'Complaint not found.' };
  await writeKey(store, 'complaints', next);
  await appendAuditLog(store, adminUser?.fullName, 'REPLY_COMPLAINT', `Replied to support ticket ${id}`);
  const meta = await bumpVersion(store);
  return { success: true, record: found, meta };
}

export async function updateComplaintStatusRecord({ id, status }, adminUser) {
  const store = await ensureInitialized();
  const complaints = await readKey(store, 'complaints', []);
  let found = null;
  const next = complaints.map((c) => {
    if (c.id === id) {
      found = { ...c, status };
      return found;
    }
    return c;
  });
  if (!found) return { success: false, error: 'Complaint not found.' };
  await writeKey(store, 'complaints', next);
  await appendAuditLog(store, adminUser?.fullName, 'UPDATE_COMPLAINT_STATUS', `Set complaint ${id} to ${status}`);
  const meta = await bumpVersion(store);
  return { success: true, record: found, meta };
}

export async function setFullKey(key, value, adminUser) {
  const store = await ensureInitialized();
  const ALLOWED = [
    'courses',
    'courseRep',
    'notes',
    'timetable',
    'venues',
    'assignments',
    'announcements',
    'users',
    'payments',
    'submissions',
    'complaints',
    'auditLogs',
  ];
  if (!ALLOWED.includes(key)) {
    return { success: false, error: `Key "${key}" is not settable.` };
  }
  const cleanVal = Array.isArray(value) ? value : value;
  await writeKey(store, key, cleanVal);
  await appendAuditLog(
    store,
    adminUser?.fullName,
    'SET_KEY',
    `Updated entire departmental collection "${key}".`
  );
  const meta = await bumpVersion(store);
  return { success: true, meta };
}

// ============================================================
// SUPER ADMIN & MULTI-ADMIN MANAGEMENT (PRIVATE BLOB, ADDITIVE)
// ============================================================
async function buildAdminRecordsList(_store, users, adminsMap) {
  const list = [];
  const ownerUser = users.find((u) => u.email?.trim().toLowerCase() === ADMIN_EMAIL) || INITIAL_ADMIN_USER;
  list.push({
    email: ADMIN_EMAIL,
    userId: ownerUser.id || 'user-admin-divine',
    fullName: normalizeAdminDisplayName(ownerUser.fullName, 'LEGEND'),
    matricNumber: ownerUser.matricNumber,
    avatarUrl: ownerUser.avatarUrl,
    role: 'SUPER_ADMIN',
    permissions: [...ALL_ADMIN_PERMISSIONS],
    appointedBy: 'System Owner',
    appointedAt: ownerUser.createdAt || '2026-11-01T08:00:00Z',
    status: 'ACTIVE',
    lastActiveAt: ownerUser.lastActiveAt || ownerUser.lastLoginAt,
  });

  const entries = Object.values(adminsMap || {});
  for (const entry of entries) {
    if (!entry || !entry.email) continue;
    const norm = entry.email.trim().toLowerCase();
    if (norm === ADMIN_EMAIL) continue;
    const userRow = users.find((u) => u.email?.trim().toLowerCase() === norm);
    list.push({
      email: norm,
      userId: userRow?.id || entry.userId,
      fullName: userRow?.fullName || entry.fullName || norm,
      matricNumber: userRow?.matricNumber || entry.matricNumber,
      avatarUrl: userRow?.avatarUrl,
      role: 'ADMIN',
      permissions: Array.isArray(entry.permissions) ? entry.permissions : [],
      appointedBy: entry.appointedBy || ADMIN_EMAIL,
      appointedAt: entry.appointedAt,
      status: entry.status === 'ACTIVE' ? 'ACTIVE' : 'REVOKED',
      lastActiveAt: userRow?.lastActiveAt || userRow?.lastLoginAt,
    });
  }
  return list;
}

export async function listAdminRecords(callerUser) {
  if (!callerUser || callerUser.email?.trim().toLowerCase() !== ADMIN_EMAIL) {
    return { success: false, status: 403, error: 'Forbidden: Only Super Admin can view the administrator roster.' };
  }
  const store = await ensureInitialized();
  const [users, adminsMap] = await Promise.all([
    readKey(store, 'users', [INITIAL_ADMIN_USER]),
    readKey(store, 'private_admins', {}),
  ]);
  const admins = await buildAdminRecordsList(store, users, adminsMap);
  return { success: true, admins };
}

export async function addAdminRecord({ email, userId, permissions }, callerUser) {
  if (!callerUser || callerUser.email?.trim().toLowerCase() !== ADMIN_EMAIL) {
    return { success: false, status: 403, error: 'Forbidden: Only Super Admin can appoint administrators.' };
  }
  const store = await ensureInitialized();
  const users = await readKey(store, 'users', []);
  const normEmail = String(email || '').trim().toLowerCase();
  const target = users.find(
    (u) => (userId && u.id === userId) || (normEmail && u.email?.trim().toLowerCase() === normEmail)
  );
  if (!target) {
    return { success: false, status: 404, error: 'Existing student account not found.' };
  }
  const targetEmail = target.email.trim().toLowerCase();
  if (targetEmail === ADMIN_EMAIL) {
    return { success: false, status: 400, error: 'This account is already the Super Admin.' };
  }
  const cleanPerms = Array.isArray(permissions)
    ? Array.from(new Set(permissions.filter((p) => ALL_ADMIN_PERMISSIONS.includes(p))))
    : [];
  if (cleanPerms.length === 0) {
    return { success: false, status: 400, error: 'Assign at least one permission to the administrator.' };
  }

  const adminsMap = await readKey(store, 'private_admins', {});
  const nowIso = new Date().toISOString();
  adminsMap[targetEmail] = {
    email: targetEmail,
    userId: target.id,
    fullName: target.fullName,
    matricNumber: target.matricNumber,
    permissions: cleanPerms,
    appointedBy: ADMIN_EMAIL,
    appointedAt: adminsMap[targetEmail]?.appointedAt || nowIso,
    updatedAt: nowIso,
    status: 'ACTIVE',
  };
  await writeKey(store, 'private_admins', adminsMap);
  await appendAuditLog(store, callerUser.fullName, 'ADD_ADMIN', `Appointed ${target.fullName} (${targetEmail}) as Admin with permissions: ${cleanPerms.join(', ')}`);
  await appendActivityLog(store, {
    type: 'ADMIN_APPOINTED',
    category: 'SECURITY',
    severity: 'warning',
    actorId: callerUser.id,
    actorName: callerUser.fullName,
    actorEmail: ADMIN_EMAIL,
    actorRole: 'admin',
    summary: `Super Admin appointed ${target.fullName} (${targetEmail}) as Administrator [${cleanPerms.join(', ')}].`,
  });
  const meta = await bumpVersion(store);
  const admins = await buildAdminRecordsList(store, users, adminsMap);
  return { success: true, admins, meta };
}

export async function updateAdminPermissionsRecord({ email, permissions }, callerUser) {
  if (!callerUser || callerUser.email?.trim().toLowerCase() !== ADMIN_EMAIL) {
    return { success: false, status: 403, error: 'Forbidden: Only Super Admin can update administrator permissions.' };
  }
  const normEmail = String(email || '').trim().toLowerCase();
  if (!normEmail || normEmail === ADMIN_EMAIL) {
    return { success: false, status: 400, error: 'Super Admin privileges cannot be modified or downgraded.' };
  }
  const store = await ensureInitialized();
  const [users, adminsMap] = await Promise.all([
    readKey(store, 'users', []),
    readKey(store, 'private_admins', {}),
  ]);
  const existing = adminsMap[normEmail];
  if (!existing) {
    return { success: false, status: 404, error: 'Administrator record not found.' };
  }
  const cleanPerms = Array.isArray(permissions)
    ? Array.from(new Set(permissions.filter((p) => ALL_ADMIN_PERMISSIONS.includes(p))))
    : [];
  if (cleanPerms.length === 0) {
    return { success: false, status: 400, error: 'Assign at least one permission or revoke admin access.' };
  }
  adminsMap[normEmail] = {
    ...existing,
    permissions: cleanPerms,
    updatedAt: new Date().toISOString(),
    status: 'ACTIVE',
  };
  await writeKey(store, 'private_admins', adminsMap);
  await appendAuditLog(store, callerUser.fullName, 'UPDATE_ADMIN_PERMISSIONS', `Updated permissions for ${normEmail}: ${cleanPerms.join(', ')}`);
  const meta = await bumpVersion(store);
  const admins = await buildAdminRecordsList(store, users, adminsMap);
  return { success: true, admins, meta };
}

export async function revokeAdminRecord({ email }, callerUser) {
  if (!callerUser || callerUser.email?.trim().toLowerCase() !== ADMIN_EMAIL) {
    return { success: false, status: 403, error: 'Forbidden: Only Super Admin can revoke administrator access.' };
  }
  const normEmail = String(email || '').trim().toLowerCase();
  if (!normEmail || normEmail === ADMIN_EMAIL) {
    return { success: false, status: 400, error: 'Super Admin account cannot be revoked or removed.' };
  }
  const store = await ensureInitialized();
  const [users, adminsMap] = await Promise.all([
    readKey(store, 'users', []),
    readKey(store, 'private_admins', {}),
  ]);
  const existing = adminsMap[normEmail];
  if (!existing) {
    return { success: false, status: 404, error: 'Administrator record not found.' };
  }
  // Never delete student account — only mark administrative privileges revoked
  adminsMap[normEmail] = {
    ...existing,
    status: 'REVOKED',
    permissions: [],
    revokedBy: ADMIN_EMAIL,
    revokedAt: new Date().toISOString(),
  };
  await writeKey(store, 'private_admins', adminsMap);
  await appendAuditLog(store, callerUser.fullName, 'REVOKE_ADMIN', `Revoked admin privileges for ${normEmail}. Student account preserved.`);
  await appendActivityLog(store, {
    type: 'ADMIN_REVOKED',
    category: 'SECURITY',
    severity: 'warning',
    actorId: callerUser.id,
    actorName: callerUser.fullName,
    actorEmail: ADMIN_EMAIL,
    actorRole: 'admin',
    summary: `Super Admin revoked admin access for ${existing.fullName || normEmail}. Student account remains intact.`,
  });
  const meta = await bumpVersion(store);
  const admins = await buildAdminRecordsList(store, users, adminsMap);
  return { success: true, admins, meta };
}

// ============================================================
// SCHEDULED ANNOUNCEMENTS (WAT / UTC+1, IDEMPOTENT PUBLISHER)
// ============================================================
function parseWatDateTime(input) {
  const raw = String(input || '').trim();
  if (!raw) return null;
  // Already ISO with offset or Z
  if (/Z$|[+-]\d{2}:\d{2}$/.test(raw)) {
    const d = new Date(raw);
    return Number.isNaN(d.getTime()) ? null : d;
  }
  // datetime-local format YYYY-MM-DDTHH:mm or YYYY-MM-DDTHH:mm:ss interpreted as WAT (UTC+1, no DST)
  const normalized = raw.length === 16 ? `${raw}:00+01:00` : `${raw}+01:00`;
  const d = new Date(normalized);
  return Number.isNaN(d.getTime()) ? null : d;
}

function formatWatDisplay(dateObj) {
  const watMs = dateObj.getTime() + 60 * 60 * 1000;
  const w = new Date(watMs);
  const y = w.getUTCFullYear();
  const m = String(w.getUTCMonth() + 1).padStart(2, '0');
  const day = String(w.getUTCDate()).padStart(2, '0');
  const hh = String(w.getUTCHours()).padStart(2, '0');
  const mm = String(w.getUTCMinutes()).padStart(2, '0');
  return `${y}-${m}-${day} ${hh}:${mm} WAT`;
}

export async function listScheduledAnnouncements() {
  const store = await ensureInitialized();
  await publishDueScheduledAnnouncements(store);
  const list = await readKey(store, 'scheduled_announcements', []);
  return {
    success: true,
    records: Array.isArray(list) ? list : [],
  };
}

export async function createScheduledAnnouncementRecord(input, adminUser) {
  const store = await ensureInitialized();
  const title = String(input.title || '').trim();
  const content = String(input.content || '').trim();
  if (!title || !content) {
    return { success: false, status: 400, error: 'Announcement title and content are required.' };
  }
  const parsedDate = parseWatDateTime(input.scheduledFor || input.scheduledForUtc);
  if (!parsedDate) {
    return { success: false, status: 400, error: 'Please select a valid publication date and time (WAT).' };
  }
  const isDraft = input.status === 'DRAFT';
  if (!isDraft && parsedDate.getTime() <= Date.now() + 15 * 1000) {
    return { success: false, status: 400, error: 'Scheduled publication time must be in the future (WAT).' };
  }
  const list = await readKey(store, 'scheduled_announcements', []);
  const nowIso = new Date().toISOString();
  const actorName = normalizeAdminDisplayName(adminUser?.fullName || 'LEGEND', 'LEGEND');
  const record = {
    id: 'sched-' + Date.now() + '-' + crypto.randomBytes(3).toString('hex'),
    title,
    content,
    priority: input.priority === 'URGENT' ? 'URGENT' : 'NORMAL',
    targetLevel: String(input.targetLevel || '100'),
    status: isDraft ? 'DRAFT' : 'SCHEDULED',
    scheduledForUtc: parsedDate.toISOString(),
    scheduledForWat: formatWatDisplay(parsedDate),
    createdBy: actorName,
    createdByEmail: String(adminUser?.email || ADMIN_EMAIL).toLowerCase(),
    createdAt: nowIso,
    ...(isDraft ? {} : { scheduledBy: actorName, scheduledAt: nowIso }),
    version: 1,
  };
  const next = [record, ...(Array.isArray(list) ? list : [])];
  await writeKey(store, 'scheduled_announcements', next);
  await appendAuditLog(store, actorName, isDraft ? 'CREATE_ANNOUNCEMENT_DRAFT' : 'SCHEDULE_ANNOUNCEMENT', `${isDraft ? 'Saved draft' : `Scheduled for ${record.scheduledForWat}`}: "${title}"`);
  const meta = await bumpVersion(store);
  return { success: true, record, meta };
}

export async function updateScheduledAnnouncementRecord(input, adminUser) {
  const store = await ensureInitialized();
  const id = String(input.id || '').trim();
  const list = await readKey(store, 'scheduled_announcements', []);
  const existing = (Array.isArray(list) ? list : []).find((s) => s.id === id);
  if (!existing) {
    return { success: false, status: 404, error: 'Scheduled announcement not found.' };
  }
  if (existing.status === 'PUBLISHED') {
    return { success: false, status: 400, error: 'This announcement has already been published and cannot be rescheduled.' };
  }
  if (input.expectedVersion !== undefined && Number(input.expectedVersion) !== Number(existing.version || 1)) {
    return {
      success: false,
      status: 409,
      conflict: true,
      error: `Another administrator (${existing.lastEditedBy || existing.createdBy}) already updated this scheduled announcement. Please refresh and try again.`,
    };
  }

  const nextTitle = input.title !== undefined ? String(input.title).trim() : existing.title;
  const nextContent = input.content !== undefined ? String(input.content).trim() : existing.content;
  if (!nextTitle || !nextContent) {
    return { success: false, status: 400, error: 'Announcement title and content cannot be empty.' };
  }

  let nextDate = new Date(existing.scheduledForUtc);
  if (input.scheduledFor || input.scheduledForUtc) {
    const parsed = parseWatDateTime(input.scheduledFor || input.scheduledForUtc);
    if (!parsed) return { success: false, status: 400, error: 'Invalid date/time format (use WAT).' };
    nextDate = parsed;
  }
  const nextStatus = input.status && ['DRAFT', 'SCHEDULED'].includes(input.status) ? input.status : existing.status === 'CANCELLED' ? 'SCHEDULED' : existing.status;
  if (nextStatus === 'SCHEDULED' && nextDate.getTime() <= Date.now() + 15 * 1000) {
    return { success: false, status: 400, error: 'Scheduled publication time must be in the future (WAT).' };
  }

  const actorName = normalizeAdminDisplayName(adminUser?.fullName || 'LEGEND', 'LEGEND');
  const nowIso = new Date().toISOString();
  const updated = {
    ...existing,
    title: nextTitle,
    content: nextContent,
    priority: input.priority ? (input.priority === 'URGENT' ? 'URGENT' : 'NORMAL') : existing.priority,
    targetLevel: input.targetLevel ? String(input.targetLevel) : existing.targetLevel,
    status: nextStatus,
    scheduledForUtc: nextDate.toISOString(),
    scheduledForWat: formatWatDisplay(nextDate),
    lastEditedBy: actorName,
    lastEditedAt: nowIso,
    ...(nextStatus === 'SCHEDULED' ? { scheduledBy: actorName, scheduledAt: nowIso } : {}),
    version: Number(existing.version || 1) + 1,
  };
  await writeKey(store, 'scheduled_announcements', list.map((s) => (s.id === id ? updated : s)));
  await appendAuditLog(store, actorName, 'UPDATE_SCHEDULED_ANNOUNCEMENT', `Updated scheduled announcement "${nextTitle}" (${updated.scheduledForWat})`);
  const meta = await bumpVersion(store);
  return { success: true, record: updated, meta };
}

export async function cancelScheduledAnnouncementRecord({ id, expectedVersion }, adminUser) {
  const store = await ensureInitialized();
  const list = await readKey(store, 'scheduled_announcements', []);
  const existing = (Array.isArray(list) ? list : []).find((s) => s.id === id);
  if (!existing) return { success: false, status: 404, error: 'Scheduled announcement not found.' };
  if (existing.status === 'PUBLISHED') {
    return { success: false, status: 400, error: 'Announcement has already been published.' };
  }
  if (expectedVersion !== undefined && Number(expectedVersion) !== Number(existing.version || 1)) {
    return { success: false, status: 409, conflict: true, error: 'Another administrator updated this announcement. Please refresh.' };
  }
  const actorName = normalizeAdminDisplayName(adminUser?.fullName || 'LEGEND', 'LEGEND');
  const nowIso = new Date().toISOString();
  const updated = {
    ...existing,
    status: 'CANCELLED',
    cancelledBy: actorName,
    cancelledAt: nowIso,
    lastEditedBy: actorName,
    lastEditedAt: nowIso,
    version: Number(existing.version || 1) + 1,
  };
  await writeKey(store, 'scheduled_announcements', list.map((s) => (s.id === id ? updated : s)));
  await appendAuditLog(store, actorName, 'CANCEL_SCHEDULED_ANNOUNCEMENT', `Cancelled scheduled announcement "${existing.title}"`);
  const meta = await bumpVersion(store);
  return { success: true, record: updated, meta };
}

export async function deleteScheduledAnnouncementRecord(id, adminUser) {
  const store = await ensureInitialized();
  const list = await readKey(store, 'scheduled_announcements', []);
  const existing = (Array.isArray(list) ? list : []).find((s) => s.id === id);
  if (!existing) return { success: false, status: 404, error: 'Scheduled announcement not found.' };
  if (existing.status === 'PUBLISHED') {
    return { success: false, status: 400, error: 'Cannot delete an already-published schedule record from here.' };
  }
  await writeKey(store, 'scheduled_announcements', list.filter((s) => s.id !== id));
  const actorName = normalizeAdminDisplayName(adminUser?.fullName || 'LEGEND', 'LEGEND');
  await appendAuditLog(store, actorName, 'DELETE_SCHEDULED_ANNOUNCEMENT', `Deleted scheduled announcement "${existing.title}"`);
  const meta = await bumpVersion(store);
  return { success: true, deleted: existing, meta };
}

let isPublishingScheduled = false;
export async function publishDueScheduledAnnouncements(storeOverride = null) {
  if (isPublishingScheduled) return { publishedCount: 0 };
  isPublishingScheduled = true;
  try {
    const store = storeOverride || (await ensureInitialized());
    const list = await readKey(store, 'scheduled_announcements', []);
    if (!Array.isArray(list) || list.length === 0) return { publishedCount: 0 };

    const nowMs = Date.now();
    const due = list.filter((s) => s && s.status === 'SCHEDULED' && Date.parse(s.scheduledForUtc) <= nowMs);
    if (due.length === 0) return { publishedCount: 0 };

    const announcements = await readKey(store, 'announcements', []);
    const existingIds = new Set((Array.isArray(announcements) ? announcements : []).map((a) => a.id));
    const nextAnnouncements = Array.isArray(announcements) ? [...announcements] : [];
    let publishedCount = 0;

    const nextList = list.map((item) => {
      if (!item || item.status !== 'SCHEDULED' || Date.parse(item.scheduledForUtc) > nowMs) return item;
      const pubId = `ann-sched-${item.id}`;
      try {
        if (!existingIds.has(pubId)) {
          const newAnn = {
            id: pubId,
            title: item.title,
            content: item.content,
            priority: item.priority === 'URGENT' ? 'URGENT' : 'NORMAL',
            targetLevel: item.targetLevel || '100',
            authorName: normalizeAdminDisplayName(item.createdBy || 'LEGEND', 'LEGEND'),
            createdAt: new Date().toISOString(),
            publishedAt: new Date().toISOString(),
            scheduledAnnouncementId: item.id,
          };
          nextAnnouncements.unshift(newAnn);
          existingIds.add(pubId);
          publishedCount++;
        }
        return {
          ...item,
          status: 'PUBLISHED',
          publishedAt: new Date().toISOString(),
          publishedAnnouncementId: pubId,
          version: Number(item.version || 1) + 1,
        };
      } catch (err) {
        return {
          ...item,
          status: 'FAILED',
          lastError: err?.message || 'Publication error',
          version: Number(item.version || 1) + 1,
        };
      }
    });

    await writeKey(store, 'announcements', nextAnnouncements);
    await writeKey(store, 'scheduled_announcements', nextList);
    if (publishedCount > 0) {
      await appendAuditLog(store, 'Scheduler', 'AUTO_PUBLISH_ANNOUNCEMENT', `Automatically published ${publishedCount} scheduled announcement(s).`);
      await bumpVersion(store);
    }
    return { publishedCount };
  } finally {
    isPublishingScheduled = false;
  }
}

export async function updateAnnouncementRecord({ id, title, content, priority }, adminUser) {
  const store = await ensureInitialized();
  const announcements = await readKey(store, 'announcements', []);
  const existing = announcements.find((a) => a.id === id);
  if (!existing) return { success: false, status: 404, error: 'Announcement not found.' };
  const nextTitle = title !== undefined ? String(title).trim() : existing.title;
  const nextContent = content !== undefined ? String(content).trim() : existing.content;
  if (!nextTitle || !nextContent) return { success: false, status: 400, error: 'Title and content are required.' };
  const updated = {
    ...existing,
    title: nextTitle,
    content: nextContent,
    priority: priority ? (priority === 'URGENT' ? 'URGENT' : 'NORMAL') : existing.priority,
    updatedAt: new Date().toISOString(),
  };
  await writeKey(store, 'announcements', announcements.map((a) => (a.id === id ? updated : a)));
  await appendAuditLog(store, adminUser?.fullName, 'UPDATE_ANNOUNCEMENT', `Edited announcement "${nextTitle}"`);
  const meta = await bumpVersion(store);
  return { success: true, record: updated, meta };
}

