// Netlify Serverless Function: UNICAL CS HUB AI Website Assistant
// Authenticated Super-Admin-Only Copilot with Native Gemini 3.1 Function Calling
// Executes verified CRUD operations against the central database & storage layer.

import {
  ADMIN_EMAIL,
  verifySessionToken,
  getServerSecrets,
  updateServerSecrets,
  saveUploadedFile,
  getUploadedFile,
  getPlatformStats,
  listDomainRecords,
  getStudentDetailedDossier,
  listPendingPaymentsSummary,
  listAssignmentSubmissionsWithMissing,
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
  deleteAnnouncementRecord,
  updateCourseRepRecord,
} from './lib/hubDb.js';
import { buildGeminiContents, generateAssistantTurn } from './lib/aiProvider.js';
import { toNetlifyV2 } from './lib/v2Adapter.js';

const NO_CACHE_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Cache-Control': 'no-store, no-cache, must-revalidate',
  'Content-Type': 'application/json',
};

function respond(statusCode, body) {
  return {
    statusCode,
    headers: NO_CACHE_HEADERS,
    body: JSON.stringify(body),
  };
}

const VALID_COURSES = ['COS101', 'CSC181', 'GST111', 'MTH101', 'PHY101', 'PHY107', 'STA111'];
const VALID_DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'];

const SYSTEM_PROMPT = `You are "CS HUB AI ASSISTANT", the official AI administrative agent for UNICAL CS HUB (100 Level Computer Science, University of Calabar, Nigeria).
You operate directly inside the Super Administrator Dashboard for Course Representative LEGEND (${ADMIN_EMAIL}).

OFFICIAL 100 LEVEL COURSES:
COS101 (Introduction to Computer Sciences), CSC181 (Computer Laboratory IA), GST111 (Communication in English), MTH101 (Elementary Mathematics 1), PHY101 (Introduction to Physics I), PHY107 (General Physics Practical I), STA111 (Basic Statistics).

COMMON UNICAL VENUES:
Science Lecture Theatre (SLT), Departmental Hardware Lab, CES Hall A, CES Hall B, New Science Complex Hall 1, New Science Complex Hall 2, Physics Lecture Theatre, Physics Laboratory 2, Maths & Stats Hall 2, Computing Lecture Hall.

CORE RULES OF OPERATION:
1. EXECUTE REAL TOOLS ONLY — NEVER PRETEND OR HALLUCINATE:
   - You have direct backend tool access to read and mutate the live central database & storage.
   - ALWAYS call the appropriate tool(s) before stating any count, user info, pending payment, assignment list, missing submissions, upload, update, or deletion.
   - Only report success AFTER the tool returns { "success": true }. If a tool fails, report the exact returned error.
2. INSPECT BEFORE UPDATING OR DELETING:
   - If asked to edit or delete without an exact ID ("Update tomorrow's timetable", "Remove the outdated assignment"), FIRST call list_timetable / list_assignments / list_notes / list_announcements / list_courses to inspect live records and get the exact ID.
3. CONVERSATIONAL FOLLOW-UPS FOR MISSING FIELDS & FILE ATTACHMENTS:
   - If creating an assignment or adding a class is missing mandatory details (e.g., assignment title, instructions, or deadline; class day, time, or venue), DO NOT guess defaults! Ask for the missing details and remember prior turns.
   - FILE UPLOAD INTEGRITY: If the admin says "Upload this PDF to COS101 notes" or "Change the Course Rep picture" WITHOUT an attached fileId in the system context (and without supplying study content text), DO NOT invent a fake file or claim an upload happened. Politely instruct the admin to attach the file using the paperclip button first.
4. DESTRUCTIVE ACTION CONFIRMATION RULE:
   - Deleting records (delete_assignment, delete_note, delete_timetable_class, delete_announcement) permanently removes academic content for all students.
   - You MUST ALWAYS set confirmed=false first (or show the exact item title/code/ID and ask for explicit confirmation) unless the admin explicitly confirmed deleting that specific item in the current or immediately preceding turn.
5. STRICT SECURITY POLICY:
   - You MUST NEVER approve or reject ₦1,000 student payments, grant/unlock course note access manually, change user passwords, or promote student roles. You MAY read pending payments (get_pending_payments) so the admin can review them.
   - If asked to approve payments or change roles, explain that financial verifications and role assignments must be performed manually in Verify Payments or Students tabs.
6. ASSIGNMENT VIEW-ONLY POLICY:
   - Online student assignment submission through the website is disabled. Students can only view assignment titles, questions/instructions, deadlines, and maximum marks on the portal, and must follow their course lecturer's offline/direct submission instructions.
7. MULTI-STEP CHAINED ADMIN AUTOMATION:
   - When the admin asks for multiple related updates in one prompt (for example: "Move COS101 Monday 8am to New SLT and notify students" or "Upload this PDF to MTH101 Lecture 3 with a summary and announce it"), chain the required tool calls sequentially in the same session and report each completed step clearly.`;

const TOOL_DECLARATIONS = [
  {
    name: 'get_platform_stats',
    description: 'Get live aggregate platform statistics: total registered/approved/pending/unpaid/banned students, notes count, assignments, timetable classes, venues, announcements, pending payments, submissions, and open complaints.',
    parameters: { type: 'OBJECT', properties: {} },
  },
  {
    name: 'get_registered_users',
    description: 'Get registered users/students summary list or filter by name, matric number, or email.',
    parameters: {
      type: 'OBJECT',
      properties: {
        search: { type: 'STRING', description: 'Optional search string for student name, email, or matric number' },
      },
    },
  },
  {
    name: 'get_student_information',
    description: 'Get full detailed dossier for one or more students matching a query (payments, submissions count, complaints count, last login, ban status).',
    parameters: {
      type: 'OBJECT',
      properties: {
        query: { type: 'STRING', description: 'Student full name, matric number, email, or ID' },
      },
      required: ['query'],
    },
  },
  {
    name: 'get_pending_payments',
    description: 'Retrieve all pending ₦1,000 OPay student payment proofs awaiting verification (read-only).',
    parameters: { type: 'OBJECT', properties: {} },
  },
  {
    name: 'get_assignment_submissions',
    description: 'Retrieve assignment submissions AND lists of registered students who have NOT submitted yet, optionally filtered by assignmentId or courseCode.',
    parameters: {
      type: 'OBJECT',
      properties: {
        assignmentId: { type: 'STRING', description: 'Optional specific assignment ID' },
        courseCode: { type: 'STRING', enum: VALID_COURSES, description: 'Optional course code filter' },
      },
    },
  },
  {
    name: 'list_courses',
    description: 'Retrieve all 7 official 100L Computer Science courses with lecturers and credit units.',
    parameters: { type: 'OBJECT', properties: {} },
  },
  {
    name: 'list_notes',
    description: 'Retrieve uploaded lecture notes currently stored on the portal, optionally filtered by courseCode.',
    parameters: {
      type: 'OBJECT',
      properties: {
        courseCode: { type: 'STRING', enum: VALID_COURSES },
      },
    },
  },
  {
    name: 'list_timetable',
    description: 'Retrieve weekly lecture timetable entries, optionally filtered by dayOfWeek or courseCode.',
    parameters: {
      type: 'OBJECT',
      properties: {
        dayOfWeek: { type: 'STRING', enum: VALID_DAYS },
        courseCode: { type: 'STRING', enum: VALID_COURSES },
      },
    },
  },
  {
    name: 'list_venues',
    description: 'Retrieve official lecture venues and relocation notices, optionally filtered by courseCode.',
    parameters: {
      type: 'OBJECT',
      properties: {
        courseCode: { type: 'STRING', enum: VALID_COURSES },
      },
    },
  },
  {
    name: 'list_assignments',
    description: 'Retrieve published coursework assignments, optionally filtered by courseCode.',
    parameters: {
      type: 'OBJECT',
      properties: {
        courseCode: { type: 'STRING', enum: VALID_COURSES },
      },
    },
  },
  {
    name: 'list_announcements',
    description: 'Retrieve all published departmental announcements.',
    parameters: { type: 'OBJECT', properties: {} },
  },
  {
    name: 'upload_academic_material',
    description: 'Save and publish a lecture note PDF/material for a course. Requires courseCode and topic PLUS either an uploaded attachment fileId from chat or explicit contentText notes.',
    parameters: {
      type: 'OBJECT',
      properties: {
        courseCode: { type: 'STRING', enum: VALID_COURSES, description: 'Course code e.g. COS101, MTH101' },
        lectureNumber: { type: 'INTEGER', description: 'Lecture number e.g. 1, 2, 3' },
        topic: { type: 'STRING', description: 'Lecture topic/title' },
        description: { type: 'STRING', description: 'Note description/summary' },
        contentText: { type: 'STRING', description: 'Optional written study note content if generating notes from text without a file attachment' },
        fileId: { type: 'STRING', description: 'Uploaded attachment fileId from SYSTEM ATTACHMENT context' },
        fileName: { type: 'STRING', description: 'Original filename' },
      },
      required: ['courseCode', 'topic'],
    },
  },
  {
    name: 'update_note',
    description: 'Update metadata (topic, lectureNumber, description, courseCode) of an existing lecture note by ID.',
    parameters: {
      type: 'OBJECT',
      properties: {
        id: { type: 'STRING' },
        courseCode: { type: 'STRING', enum: VALID_COURSES },
        lectureNumber: { type: 'INTEGER' },
        topic: { type: 'STRING' },
        description: { type: 'STRING' },
      },
      required: ['id'],
    },
  },
  {
    name: 'delete_note',
    description: 'Permanently delete a lecture note by ID. Set confirmed=true ONLY AFTER explicit confirmation from admin.',
    parameters: {
      type: 'OBJECT',
      properties: {
        id: { type: 'STRING' },
        confirmed: { type: 'BOOLEAN' },
      },
      required: ['id'],
    },
  },
  {
    name: 'create_assignment',
    description: 'Create and publish a new course assignment for all students. Requires courseCode, title, instructions, and dueDate.',
    parameters: {
      type: 'OBJECT',
      properties: {
        courseCode: { type: 'STRING', enum: VALID_COURSES },
        title: { type: 'STRING' },
        instructions: { type: 'STRING' },
        dueDate: { type: 'STRING', description: 'ISO 8601 date/time or clear deadline string' },
        maxScore: { type: 'INTEGER' },
      },
      required: ['courseCode', 'title', 'instructions', 'dueDate'],
    },
  },
  {
    name: 'update_assignment',
    description: 'Update an existing assignment (deadline, title, instructions, maxScore) by ID. Call list_assignments first.',
    parameters: {
      type: 'OBJECT',
      properties: {
        id: { type: 'STRING' },
        courseCode: { type: 'STRING', enum: VALID_COURSES },
        title: { type: 'STRING' },
        instructions: { type: 'STRING' },
        dueDate: { type: 'STRING' },
        maxScore: { type: 'INTEGER' },
      },
      required: ['id'],
    },
  },
  {
    name: 'delete_assignment',
    description: 'Permanently delete an assignment by ID. Set confirmed=true ONLY AFTER explicit confirmation from admin.',
    parameters: {
      type: 'OBJECT',
      properties: {
        id: { type: 'STRING' },
        confirmed: { type: 'BOOLEAN' },
      },
      required: ['id'],
    },
  },
  {
    name: 'add_timetable_class',
    description: 'Add a new lecture session to the weekly timetable.',
    parameters: {
      type: 'OBJECT',
      properties: {
        courseCode: { type: 'STRING', enum: VALID_COURSES },
        dayOfWeek: { type: 'STRING', enum: VALID_DAYS },
        startTime: { type: 'STRING', description: '24h HH:MM format e.g. 08:00 or 14:00' },
        endTime: { type: 'STRING', description: '24h HH:MM format e.g. 10:00 or 16:00' },
        venue: { type: 'STRING' },
        lecturer: { type: 'STRING' },
      },
      required: ['courseCode', 'dayOfWeek', 'startTime', 'endTime', 'venue'],
    },
  },
  {
    name: 'update_timetable_class',
    description: 'Update an existing timetable class by ID (dayOfWeek, startTime, endTime, venue, lecturer). Call list_timetable first.',
    parameters: {
      type: 'OBJECT',
      properties: {
        id: { type: 'STRING' },
        dayOfWeek: { type: 'STRING', enum: VALID_DAYS },
        startTime: { type: 'STRING' },
        endTime: { type: 'STRING' },
        venue: { type: 'STRING' },
        lecturer: { type: 'STRING' },
      },
      required: ['id'],
    },
  },
  {
    name: 'delete_timetable_class',
    description: 'Permanently remove a timetable class by ID. Set confirmed=true ONLY AFTER explicit confirmation.',
    parameters: {
      type: 'OBJECT',
      properties: {
        id: { type: 'STRING' },
        confirmed: { type: 'BOOLEAN' },
      },
      required: ['id'],
    },
  },
  {
    name: 'update_venue',
    description: 'Relocate a course lecture venue across Venues tracker and Timetable.',
    parameters: {
      type: 'OBJECT',
      properties: {
        courseCode: { type: 'STRING', enum: VALID_COURSES },
        venueName: { type: 'STRING' },
        changeNotice: { type: 'STRING' },
        dayTime: { type: 'STRING' },
        capacity: { type: 'INTEGER' },
      },
      required: ['courseCode', 'venueName'],
    },
  },
  {
    name: 'update_course',
    description: 'Update course metadata (title, creditUnits, lecturer, description) for one of the 7 courses.',
    parameters: {
      type: 'OBJECT',
      properties: {
        code: { type: 'STRING', enum: VALID_COURSES },
        title: { type: 'STRING' },
        creditUnits: { type: 'INTEGER' },
        lecturer: { type: 'STRING' },
        description: { type: 'STRING' },
      },
      required: ['code'],
    },
  },
  {
    name: 'publish_announcement',
    description: 'Publish an official departmental announcement visible to all registered students.',
    parameters: {
      type: 'OBJECT',
      properties: {
        title: { type: 'STRING' },
        content: { type: 'STRING' },
        priority: { type: 'STRING', enum: ['NORMAL', 'URGENT'] },
      },
      required: ['title', 'content'],
    },
  },
  {
    name: 'delete_announcement',
    description: 'Permanently delete a departmental announcement by ID. Set confirmed=true ONLY AFTER explicit confirmation.',
    parameters: {
      type: 'OBJECT',
      properties: {
        id: { type: 'STRING' },
        confirmed: { type: 'BOOLEAN' },
      },
      required: ['id'],
    },
  },
  {
    name: 'update_course_rep',
    description: 'Update Course Representative profile details or official picture. Pass photoFileId if an image was attached in chat.',
    parameters: {
      type: 'OBJECT',
      properties: {
        fullName: { type: 'STRING' },
        phone: { type: 'STRING' },
        email: { type: 'STRING' },
        photoFileId: { type: 'STRING', description: 'Uploaded image fileId from SYSTEM ATTACHMENT context' },
      },
    },
  },
];

const DESTRUCTIVE_TOOLS = {
  delete_assignment: { actionType: 'DELETE_ASSIGNMENT', collection: 'assignments', label: 'Assignment' },
  delete_note: { actionType: 'DELETE_NOTE', collection: 'notes', label: 'Lecture Note' },
  delete_timetable_class: { actionType: 'DELETE_TIMETABLE_CLASS', collection: 'timetable', label: 'Timetable Class' },
  delete_announcement: { actionType: 'DELETE_ANNOUNCEMENT', collection: 'announcements', label: 'Announcement' },
};

function isExplicitDeleteConfirmationText(text) {
  const lower = String(text || '').trim().toLowerCase();
  return /^(yes|confirm|go ahead|proceed|delete it|do it|yes,? please|sure|okay,? delete|ok,? delete)/i.test(lower);
}

function shouldForceReadOrActionTool(text) {
  const lower = String(text || '').trim().toLowerCase();
  return /\b(how many|count|stats|statistics|registered|verified|students|pending|payments|proofs|submissions|not submitted|haven't submitted|list|show me|what are|available|who has)\b/i.test(
    lower
  );
}

async function executeToolCall(name, args = {}, adminUser, contextMeta = {}) {
  switch (name) {
    case 'get_platform_stats':
      return { success: true, stats: await getPlatformStats() };
    case 'get_registered_users':
    case 'list_students_summary':
      return { success: true, students: await listDomainRecords('users', args) };
    case 'get_student_information':
      return { success: true, matches: await getStudentDetailedDossier(args.query || args.search) };
    case 'get_pending_payments':
      return { success: true, pendingPayments: await listPendingPaymentsSummary() };
    case 'get_assignment_submissions':
      return { success: true, report: await listAssignmentSubmissionsWithMissing(args) };
    case 'list_courses':
      return { success: true, courses: await listDomainRecords('courses', args) };
    case 'list_notes':
      return { success: true, notes: await listDomainRecords('notes', args) };
    case 'list_timetable':
      return { success: true, timetable: await listDomainRecords('timetable', args) };
    case 'list_venues':
      return { success: true, venues: await listDomainRecords('venues', args) };
    case 'list_assignments':
      return { success: true, assignments: await listDomainRecords('assignments', args) };
    case 'list_announcements':
      return { success: true, announcements: await listDomainRecords('announcements', args) };

    case 'upload_academic_material':
    case 'upload_note': {
      const resolvedFileId = args.fileId || contextMeta.uploadedAttachment?.fileId;
      if (!resolvedFileId && !args.contentText) {
        return {
          success: false,
          error:
            'No PDF/document file was attached and no study text was provided. Please attach the PDF or document file first using the paperclip button before uploading.',
        };
      }
      return uploadNoteRecord(
        {
          ...args,
          fileId: resolvedFileId,
          fileName: args.fileName || contextMeta.uploadedAttachment?.fileName,
          fileSize: contextMeta.uploadedAttachment?.fileSize,
        },
        adminUser
      );
    }
    case 'update_note':
      return updateNoteRecord(args, adminUser);
    case 'create_assignment':
      return createAssignmentRecord(args, adminUser);
    case 'update_assignment':
      return updateAssignmentRecord(args, adminUser);
    case 'add_timetable_class':
    case 'create_class':
      return addTimetableClassRecord(args, adminUser);
    case 'update_timetable_class':
    case 'update_timetable':
      return updateTimetableClassRecord(args, adminUser);
    case 'update_venue':
      return updateVenueRecord(args, adminUser);
    case 'update_course':
    case 'update_course_information':
      return updateCourse(args, adminUser);
    case 'publish_announcement':
      return publishAnnouncementRecord(args, adminUser);
    case 'update_course_rep':
    case 'update_course_representative_picture': {
      const photoFileId =
        args.photoFileId ||
        (contextMeta.uploadedAttachment?.mimeType?.startsWith('image/')
          ? contextMeta.uploadedAttachment.fileId
          : undefined);
      return updateCourseRepRecord({ ...args, photoFileId }, adminUser);
    }

    case 'delete_assignment':
    case 'delete_note':
    case 'delete_timetable_class':
    case 'delete_announcement': {
      const meta = DESTRUCTIVE_TOOLS[name];
      const items = await listDomainRecords(meta.collection);
      const target = items.find((i) => i.id === args.id);
      if (!target) {
        return { success: false, error: `${meta.label} with id "${args.id}" was not found.` };
      }

      const allowDelete = Boolean(args.confirmed && contextMeta.userConfirmedDestructive);
      if (!allowDelete) {
        const titleText = target.title || target.topic || `${target.courseCode} (${target.dayOfWeek} ${target.startTime})`;
        contextMeta.pendingConfirmation = {
          id: 'act-' + Date.now(),
          type: meta.actionType,
          summary: `Delete ${meta.label}: ${titleText}`,
          details: target,
          status: 'PENDING',
        };
        return {
          success: false,
          confirmationRequired: true,
          target,
          message: `CONFIRMATION REQUIRED: Do NOT delete yet. Show the admin "${titleText}" (ID: ${target.id}) and ask them to confirm permanent deletion.`,
        };
      }

      if (name === 'delete_assignment') return deleteAssignmentRecord(args.id, adminUser);
      if (name === 'delete_note') return deleteNoteRecord(args.id, adminUser);
      if (name === 'delete_timetable_class') return deleteTimetableClassRecord(args.id, adminUser);
      if (name === 'delete_announcement') return deleteAnnouncementRecord(args.id, adminUser);
    }

    default:
      return { success: false, error: `Unknown backend function: "${name}"` };
  }
}

async function handleEvent(event) {
  if (event.httpMethod === 'OPTIONS') {
    return { statusCode: 204, headers: NO_CACHE_HEADERS, body: '' };
  }

  try {
    const rawAuth = event.headers?.authorization || event.headers?.Authorization || '';
    const authResult = rawAuth ? await verifySessionToken(rawAuth) : null;
    if (authResult?.sessionDisplaced) {
      return respond(401, {
        success: false,
        sessionDisplaced: true,
        sessionExpired: true,
        code: 'SESSION_DISPLACED',
        error: 'Your account was signed in on another device. For your security, this session has ended.',
      });
    }
    if (authResult?.banned) {
      return respond(403, {
        success: false,
        banned: true,
        code: 'ADMIN_ONLY',
        error: `Account suspended (${authResult.banReason || 'Contact administrator'}).`,
      });
    }

    const callerUser = authResult?.user || null;
    if (!callerUser) {
      return respond(401, {
        success: false,
        code: 'AUTH_REQUIRED',
        sessionExpired: true,
        error: `Admin session missing or expired. Please sign out and sign in with your Super Admin account (${ADMIN_EMAIL}).`,
      });
    }

    const isAdmin = Boolean(
      callerUser.role === 'admin' && callerUser.email?.trim().toLowerCase() === ADMIN_EMAIL
    );

    if (!isAdmin) {
      return respond(403, {
        success: false,
        code: 'ADMIN_ONLY',
        error: `Forbidden: Only the authenticated Super Administrator (${ADMIN_EMAIL}) can access the AI Assistant.`,
      });
    }

    // GET: Return masked AI server status (never expose full API key)
    if (event.httpMethod === 'GET') {
      const secrets = await getServerSecrets();
      const key = secrets.geminiApiKey || '';
      const maskedKey = key.length > 8 ? `${key.slice(0, 4)}...${key.slice(-4)}` : key ? 'Configured' : '';
      return respond(200, {
        success: true,
        provider: process.env.AI_PROVIDER || 'gemini',
        model: process.env.GEMINI_MODEL || 'gemini-flash-lite-latest',
        configured: Boolean(key),
        source: secrets.geminiSource,
        maskedKey,
      });
    }

    if (event.httpMethod !== 'POST') {
      return respond(405, { success: false, error: 'Method Not Allowed' });
    }

    let body = {};
    try {
      body = JSON.parse(event.body || '{}');
    } catch {
      return respond(400, { success: false, error: 'Invalid JSON request body.' });
    }

    if (body.action === 'SAVE_AI_KEY') {
      if (!body.apiKey || !String(body.apiKey).trim()) {
        return respond(400, { success: false, error: 'API key cannot be empty.' });
      }
      await updateServerSecrets({ geminiApiKey: String(body.apiKey).trim() }, callerUser);
      return respond(200, { success: true, message: 'AI API key securely stored on the server.' });
    }

    if (body.action === 'TEST_AI') {
      const secrets = await getServerSecrets();
      const probe = await generateAssistantTurn({
        apiKey: secrets.geminiApiKey,
        systemPrompt: 'Reply concisely.',
        contents: [{ role: 'user', parts: [{ text: 'Respond with: ONLINE' }] }],
        toolDeclarations: [],
      });
      const text = probe.parts.map((p) => p.text || '').join(' ').trim();
      return respond(200, { success: true, model: probe.modelUsed, reply: text || 'ONLINE' });
    }

    if (body.action === 'AI_GENERATE_NOTE_DESCRIPTION') {
      const courseCode = String(body.courseCode || '').trim();
      const lectureNumber = Number(body.lectureNumber) || 1;
      const topic = String(body.topic || '').trim();
      if (!topic) {
        return respond(400, { success: false, error: 'Topic is required to generate a description.' });
      }
      const secrets = await getServerSecrets();
      const turn = await generateAssistantTurn({
        apiKey: secrets.geminiApiKey,
        systemPrompt:
          'You write concise, clear 1-2 sentence academic course note descriptions for 100 Level UNICAL Computer Science students. Output plain text only.',
        contents: [
          {
            role: 'user',
            parts: [
              {
                text: `Write a crisp 2-sentence description for ${courseCode || 'a 100L course'} Lecture ${lectureNumber} titled "${topic}".`,
              },
            ],
          },
        ],
        toolDeclarations: [],
      });
      const description = turn.parts.map((p) => p.text || '').join(' ').trim();
      return respond(200, { success: true, description });
    }

    if (body.action === 'AI_DRAFT_COMPLAINT_REPLY') {
      const subject = String(body.subject || '').trim();
      const category = String(body.category || '').trim();
      const message = String(body.message || '').trim();
      const studentName = String(body.studentName || 'Student').trim();
      if (!message) {
        return respond(400, { success: false, error: 'Ticket message is required.' });
      }
      const secrets = await getServerSecrets();
      const turn = await generateAssistantTurn({
        apiKey: secrets.geminiApiKey,
        systemPrompt:
          'You are LEGEND, the 100 Level Computer Science Course Representative at UNICAL. Draft a polite, helpful, concise 2-3 sentence reply to a student support ticket. Plain text only, no placeholders.',
        contents: [
          {
            role: 'user',
            parts: [
              {
                text: `Student: ${studentName}\nCategory: ${category}\nSubject: ${subject}\nMessage: ${message}\n\nDraft an official reply.`,
              },
            ],
          },
        ],
        toolDeclarations: [],
      });
      const draft = turn.parts.map((p) => p.text || '').join(' ').trim();
      return respond(200, { success: true, draft });
    }

    if (body.action === 'AI_VERIFY_PAYMENT_RECEIPT') {
      const proofUrl = String(body.proofUrl || '').trim();
      const expectedAmount = Number(body.amount || 1000);
      const senderName = String(body.senderName || '').trim();
      const bankName = String(body.bankName || 'OPay').trim();
      const transactionRef = String(body.transactionReference || '').trim();

      if (!proofUrl) {
        return respond(400, { success: false, error: 'No payment receipt image attached.' });
      }

      let base64Data = '';
      let mimeType = 'image/jpeg';

      if (proofUrl.startsWith('data:')) {
        const match = proofUrl.match(/^data:([^;]+);base64,(.+)$/);
        if (match) {
          mimeType = match[1];
          base64Data = match[2];
        }
      } else if (proofUrl.includes('fileId=')) {
        const fileId = decodeURIComponent(proofUrl.split('fileId=').pop().split('&')[0]);
        const fileRec = await getUploadedFile(fileId);
        if (!fileRec || !fileRec.base64) {
          return respond(404, { success: false, error: 'Receipt image file could not be loaded from storage.' });
        }
        base64Data = fileRec.base64;
        mimeType = fileRec.mimeType || 'image/jpeg';
      }

      if (!base64Data) {
        return respond(400, {
          success: false,
          error: 'Receipt image format is not directly scannable. Please open the Receipt image manually.',
        });
      }

      const secrets = await getServerSecrets();
      const turn = await generateAssistantTurn({
        apiKey: secrets.geminiApiKey,
        systemPrompt:
          'You verify Nigerian bank/OPay transfer receipts for UNICAL CS HUB (₦1,000 dues to Divine Christopher Inyang / OPay 8139651907). Respond ONLY with valid JSON: {"verdict":"LIKELY_VALID"|"MISMATCH"|"UNREADABLE","summary":"short 1-sentence reason"}.',
        contents: [
          {
            role: 'user',
            parts: [
              {
                text: `Compare this receipt image against student submission: Expected Amount=₦${expectedAmount}, Bank=${bankName}, Sender="${senderName}", Reference="${transactionRef}". Check if amount is ₦1,000, transfer succeeded, and reference/sender roughly match.`,
              },
              {
                inlineData: {
                  mimeType,
                  data: base64Data,
                },
              },
            ],
          },
        ],
        toolDeclarations: [],
      });
      const raw = turn.parts.map((p) => p.text || '').join(' ').trim();
      let parsed = { verdict: 'MISMATCH', summary: raw.slice(0, 180) || 'Review receipt manually.' };
      try {
        const jsonMatch = raw.match(/\{[\s\S]*\}/);
        if (jsonMatch) {
          const obj = JSON.parse(jsonMatch[0]);
          parsed = {
            verdict: ['LIKELY_VALID', 'MISMATCH', 'UNREADABLE'].includes(obj.verdict) ? obj.verdict : 'MISMATCH',
            summary: String(obj.summary || '').slice(0, 220) || 'Review receipt manually.',
          };
        }
      } catch {}
      return respond(200, { success: true, ...parsed });
    }

    // Explicit Confirmation Card Execution (Destructive deletions)
    if (body.confirmAction && body.confirmAction.type) {
      const act = body.confirmAction;
      const details = act.details || {};
      let result;
      switch (act.type) {
        case 'DELETE_ASSIGNMENT':
          result = await deleteAssignmentRecord(details.id, callerUser);
          break;
        case 'DELETE_NOTE':
          result = await deleteNoteRecord(details.id, callerUser);
          break;
        case 'DELETE_TIMETABLE_CLASS':
          result = await deleteTimetableClassRecord(details.id, callerUser);
          break;
        case 'DELETE_ANNOUNCEMENT':
          result = await deleteAnnouncementRecord(details.id, callerUser);
          break;
        default:
          return respond(400, { success: false, error: `Unsupported confirmation action: ${act.type}` });
      }
      return respond(result.success ? 200 : 400, {
        success: result.success,
        message: result.success
          ? `Confirmed and completed: ${act.summary}. Central database updated for all students.`
          : result.error,
        result,
        mutated: Boolean(result.success),
      });
    }

    // Natural Language Conversational Turn + Verified Tool Loop
    const userMessage = String(body.message || '').trim();
    const history = Array.isArray(body.history) ? body.history : [];
    const attachment = body.attachment || null;

    if (!userMessage && !attachment) {
      return respond(400, { success: false, error: 'Message or attachment is required.' });
    }

    let uploadedAttachment = null;
    let promptWithContext = userMessage;
    if (attachment && attachment.base64Data) {
      const isImage = String(attachment.mimeType || '').startsWith('image/');
      const saved = await saveUploadedFile({
        fileName: attachment.fileName || (isImage ? 'uploaded_photo.jpg' : 'uploaded_document.pdf'),
        mimeType: attachment.mimeType || 'application/pdf',
        base64Data: attachment.base64Data,
        uploadedBy: callerUser.email,
        bucketId: isImage ? 'course-rep-pictures' : 'academic-materials',
        ownerFolder: isImage ? 'rep' : 'ai-uploads',
        isPublic: isImage,
      });
      if (saved.error) {
        return respond(400, { success: false, error: `Attachment error: ${saved.error}` });
      }
      uploadedAttachment = saved;
      promptWithContext = `${userMessage || 'Process this attached file.'}\n\n[SYSTEM ATTACHMENT STORED: fileId="${saved.fileId}", fileName="${saved.fileName}", mimeType="${saved.mimeType}", fileSize="${saved.fileSize}". Pass fileId="${saved.fileId}" to upload_academic_material (for PDF/doc) or photoFileId="${saved.fileId}" to update_course_rep (for image).]`;
    }

    const secrets = await getServerSecrets();
    const todayContext = `Current server date/time (UTC): ${new Date().toISOString()}`;
    const fullSystemPrompt = `${SYSTEM_PROMPT}\n\n${todayContext}`;

    const contents = buildGeminiContents(history.slice(-14), promptWithContext);
    const contextMeta = {
      uploadedAttachment,
      pendingConfirmation: null,
      userConfirmedDestructive: isExplicitDeleteConfirmationText(userMessage),
    };

    const executedTools = [];
    let finalMessage = '';
    let modelUsed = '';
    const startTime = Date.now();
    const MAX_STEPS = 5;
    let forcedRetryUsed = false;

    for (let step = 0; step < MAX_STEPS; step++) {
      const remainingMs = Math.max(4000, 20000 - (Date.now() - startTime));
      const forceToolThisTurn =
        step === 0 && !forcedRetryUsed && shouldForceReadOrActionTool(userMessage);

      const turn = await generateAssistantTurn({
        apiKey: secrets.geminiApiKey,
        systemPrompt: fullSystemPrompt,
        contents,
        toolDeclarations: TOOL_DECLARATIONS,
        toolMode: forceToolThisTurn && executedTools.length === 0 ? 'ANY' : 'AUTO',
        preferredModel: process.env.GEMINI_MODEL || undefined,
        timeoutMs: Math.min(10000, remainingMs),
      });

      if (forceToolThisTurn) forcedRetryUsed = true;

      modelUsed = turn.modelUsed;
      const parts = turn.parts || [];
      const functionCalls = parts.filter((p) => p.functionCall);
      const textParts = parts.filter((p) => typeof p.text === 'string' && p.text.trim()).map((p) => p.text.trim());

      if (functionCalls.length === 0) {
        finalMessage = textParts.join('\n\n') || 'Done.';
        break;
      }

      contents.push({ role: 'model', parts });

      const responseParts = [];
      for (const part of functionCalls) {
        const fc = part.functionCall;
        const toolResult = await executeToolCall(fc.name, fc.args || {}, callerUser, contextMeta);
        executedTools.push({
          tool: fc.name,
          args: fc.args || {},
          success: Boolean(toolResult?.success),
          result: toolResult,
        });
        responseParts.push({
          functionResponse: {
            name: fc.name,
            response: toolResult,
          },
        });
      }

      contents.push({ role: 'user', parts: responseParts });

      if (step === MAX_STEPS - 1) {
        finalMessage = textParts.join('\n\n') || 'Operations processed.';
      }
    }

    const mutated = executedTools.some(
      (t) =>
        t.success &&
        !t.tool.startsWith('list_') &&
        !t.tool.startsWith('get_')
    );

    return respond(200, {
      success: true,
      message: finalMessage,
      modelUsed,
      executedTools,
      mutated,
      proposedAction: contextMeta.pendingConfirmation || null,
    });
  } catch (err) {
    console.error('[ai-assistant] Error:', err);
    const statusCode =
      err.code === 'AI_CONFIG_MISSING' ? 400 : err.code === 'AI_AUTH_ERROR' ? 401 : 502;
    return respond(statusCode, {
      success: false,
      error: err.message || 'AI Assistant failed to process request.',
      code: err.code || 'AI_ERROR',
    });
  }
}

export default toNetlifyV2(handleEvent);
