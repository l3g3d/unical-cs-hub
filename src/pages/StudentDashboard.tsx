import React, { useEffect, useMemo, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { useData } from '../context/DataContext';
import { Announcement, TimetableEntry } from '../types';
import { CourseRepCard } from '../components/common/CourseRepCard';
import { PaymentStatusBadge } from '../components/common/PaymentStatusBadge';
import { PageHeroBanner, IosModalSheet } from '../components/ui/IosPrimitives';
import {
  BookOpen,
  Calendar,
  FileCheck2,
  Clock,
  ArrowRight,
  MapPin,
  Megaphone,
  CreditCard,
  Lock,
  Sparkles,
  ChevronRight,
} from 'lucide-react';

interface Props {
  onNavigate: (tab: string, extraParam?: string) => void;
  onOpenAi?: () => void;
}

export const StudentDashboard: React.FC<Props> = ({ onNavigate }) => {
  const { user } = useAuth();
  const { courses, courseRep, timetable, assignments, announcements, notes } = useData();
  const [viewingAnnouncement, setViewingAnnouncement] = useState<Announcement | null>(null);
  const [nowTick, setNowTick] = useState(() => Date.now());

  useEffect(() => {
    const id = setInterval(() => setNowTick(Date.now()), 60000);
    return () => clearInterval(id);
  }, []);

  const nextClassInfo = useMemo(() => {
    if (!timetable.length) return null;
    const dayIndexMap: Record<string, number> = {
      Sunday: 0,
      Monday: 1,
      Tuesday: 2,
      Wednesday: 3,
      Thursday: 4,
      Friday: 5,
      Saturday: 6,
    };
    const now = new Date(nowTick);
    const curDay = now.getDay();
    const curMins = now.getHours() * 60 + now.getMinutes();

    const parseTimeMins = (hhmm: string) => {
      const [h, m] = String(hhmm || '00:00').split(':').map(Number);
      return (h || 0) * 60 + (m || 0);
    };

    let best: { entry: TimetableEntry; diffMinutes: number; inProgress: boolean } | null = null;
    for (const entry of timetable) {
      const targetDay = dayIndexMap[entry.dayOfWeek];
      if (targetDay === undefined) continue;
      const startMins = parseTimeMins(entry.startTime);
      const endMins = parseTimeMins(entry.endTime);

      if (targetDay === curDay && curMins >= startMins && curMins < endMins) {
        return { entry, diffMinutes: 0, inProgress: true };
      }

      let dayDelta = (targetDay - curDay + 7) % 7;
      let diff = dayDelta * 1440 + (startMins - curMins);
      if (diff <= 0) diff += 7 * 1440;

      if (!best || diff < best.diffMinutes) {
        best = { entry, diffMinutes: diff, inProgress: false };
      }
    }
    return best;
  }, [timetable, nowTick]);

  const formatCountdown = (mins: number) => {
    if (mins < 60) return `Starts in ${mins}m`;
    const hours = Math.floor(mins / 60);
    const rem = mins % 60;
    if (hours < 24) return `Starts in ${hours}h ${rem}m`;
    const days = Math.floor(hours / 24);
    const remH = hours % 24;
    return `In ${days}d ${remH}h`;
  };

  const isApproved = user?.role === 'admin' || user?.paymentStatus === 'APPROVED';

  const todayName = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'][
    new Date().getDay()
  ];
  const upcomingClasses = timetable.filter((t) => t.dayOfWeek === todayName).slice(0, 3);
  const displayClasses = upcomingClasses.length > 0 ? upcomingClasses : timetable.slice(0, 3);
  const pendingAssignments = assignments.slice(0, 3);

  return (
    <div className="space-y-6 animate-fade-in max-w-7xl mx-auto">
      {/* Apple-Style Academic Hero Card */}
      <PageHeroBanner
        badge={
          <>
            <Sparkles className="w-3.5 h-3.5 text-amber-300" />
            <span>100 Level Computer Science • 2026/2027 Session</span>
          </>
        }
        title={`Welcome back, ${user?.fullName || 'Student'}`}
        subtitle={
          <>
            Matric No: <span className="font-mono font-bold text-white">{user?.matricNumber}</span> • Department of Computer Science
          </>
        }
        rightSlot={
          <div className="bg-white/10 backdrop-blur-md rounded-2xl p-3.5 sm:p-4 border border-white/15 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 w-full md:w-auto md:min-w-[260px]">
            <div>
              <div className="text-[11px] text-slate-300 uppercase tracking-wider font-semibold mb-1.5">
                Notes Access Status
              </div>
              <PaymentStatusBadge status={user?.paymentStatus || 'UNPAID'} size="md" />
            </div>

            {!isApproved && (
              <button
                onClick={() => onNavigate('payment')}
                className="w-full sm:w-auto min-h-[44px] inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-royal-600 hover:bg-royal-500 text-white text-xs font-bold transition shadow-sm ios-press"
              >
                <CreditCard className="w-3.5 h-3.5" />
                <span>Unlock ₦1,000</span>
              </button>
            )}
          </div>
        }
      />

      {/* Payment Reminder Alert if Unpaid */}
      {!isApproved && (
        <div className="bg-amber-50/95 dark:bg-amber-950/40 border border-amber-200/80 dark:border-amber-800/60 rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-amber-900 dark:text-amber-200 shadow-sm">
          <div className="flex items-start sm:items-center gap-3.5">
            <div className="w-10 h-10 rounded-xl bg-amber-100 dark:bg-amber-900/50 text-amber-700 dark:text-amber-300 flex items-center justify-center flex-shrink-0">
              <Lock className="w-5 h-5" />
            </div>
            <div>
              <div className="font-bold text-sm">Course Notes Access Required</div>
              <p className="text-xs opacity-90 leading-relaxed mt-0.5">
                {user?.paymentStatus === 'PENDING'
                  ? 'OPay transfer pending admin verification. Notes unlock immediately once approved.'
                  : 'Complete your one-time ₦1,000 transfer to unlock all 7 course materials.'}
              </p>
            </div>
          </div>
          <button
            onClick={() => onNavigate('payment')}
            className="w-full sm:w-auto min-h-[42px] px-5 py-2.5 bg-amber-600 hover:bg-amber-700 text-white font-semibold text-xs rounded-xl transition shadow-sm flex-shrink-0 ios-press"
          >
            {user?.paymentStatus === 'PENDING' ? 'Check Status' : 'Pay ₦1,000 Now'}
          </button>
        </div>
      )}

      {/* iOS-Style Next Class Live Countdown Widget */}
      {nextClassInfo && (
        <div className="ios-surface rounded-3xl p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 border border-slate-200/80 dark:border-white/10">
          <div className="flex items-start sm:items-center gap-4 min-w-0">
            <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-2xl bg-gradient-to-br from-royal-600 to-navy-900 text-white flex items-center justify-center flex-shrink-0 shadow-sm">
              <Clock className="w-6 h-6 sm:w-7 sm:h-7" />
            </div>
            <div className="min-w-0 space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-widest px-2.5 py-0.5 rounded-full bg-royal-50 dark:bg-royal-950/80 text-royal-700 dark:text-royal-300 border border-royal-200/70 dark:border-royal-800/60">
                  {nextClassInfo.inProgress && (
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                  )}
                  <span>{nextClassInfo.inProgress ? 'Live Lecture' : 'Next Class'}</span>
                </span>
                <span className="text-xs font-extrabold text-royal-600 dark:text-royal-400">
                  {nextClassInfo.entry.courseCode}
                </span>
              </div>
              <h3 className="text-base sm:text-lg font-extrabold tracking-tight text-slate-900 dark:text-white leading-snug break-words">
                {nextClassInfo.entry.courseTitle}
              </h3>
              <div className="text-xs text-slate-500 dark:text-slate-400 flex flex-wrap items-center gap-x-2.5 gap-y-1">
                <span className="font-medium text-slate-700 dark:text-slate-300">
                  {nextClassInfo.entry.dayOfWeek} • {nextClassInfo.entry.startTime}–{nextClassInfo.entry.endTime}
                </span>
                <span className="text-slate-300 dark:text-slate-600">•</span>
                <span className="inline-flex items-center gap-1 font-medium">
                  <MapPin className="w-3.5 h-3.5 text-royal-500 flex-shrink-0" />
                  <span>{nextClassInfo.entry.venue}</span>
                </span>
              </div>
            </div>
          </div>

          <div className="sm:min-w-[168px] rounded-2xl bg-slate-100/90 dark:bg-[#162742] border border-slate-200/80 dark:border-white/10 px-4 py-3 sm:text-right flex sm:flex-col items-center sm:items-end justify-between gap-2 flex-shrink-0">
            <span className="text-[10px] font-bold uppercase tracking-widest text-slate-500 dark:text-slate-400">
              {nextClassInfo.inProgress ? 'Status' : 'Starts In'}
            </span>
            <div className="text-xl sm:text-2xl font-black tracking-tight tabular-nums text-royal-600 dark:text-royal-300">
              {nextClassInfo.inProgress
                ? 'In Progress'
                : formatCountdown(nextClassInfo.diffMinutes).replace(/^Starts in\s+|^In\s+/i, '')}
            </div>
          </div>
        </div>
      )}

      {/* Main Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left 2 Columns */}
        <div className="lg:col-span-2 space-y-6">
          {/* Quick Access to the 7 Courses */}
          <div className="ios-surface p-4 sm:p-6">
            <div className="flex items-center justify-between gap-2 mb-4">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-9 h-9 rounded-xl bg-royal-50 dark:bg-royal-950/60 text-royal-600 dark:text-royal-400 flex items-center justify-center flex-shrink-0">
                  <BookOpen className="w-5 h-5" />
                </div>
                <h2 className="text-sm sm:text-base font-bold tracking-tight text-slate-900 dark:text-white truncate">
                  Your Seven 100L Courses
                </h2>
              </div>
              <button
                onClick={() => onNavigate('notes')}
                className="min-h-[36px] text-xs font-semibold text-royal-600 dark:text-royal-400 hover:underline inline-flex items-center gap-1 flex-shrink-0"
              >
                <span>All notes</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {courses.map((course) => {
                const courseNotesCount = notes.filter((n) => n.courseCode === course.code).length;
                return (
                  <button
                    key={course.code}
                    type="button"
                    onClick={() => onNavigate('notes', course.code)}
                    className="text-left p-4 rounded-2xl bg-slate-50/80 dark:bg-slate-800/60 border border-slate-200/70 dark:border-white/10 hover:border-royal-400 dark:hover:border-royal-500/60 transition flex flex-col justify-between group ios-press"
                  >
                    <div>
                      <div className="flex items-center justify-between mb-2">
                        <span className="font-bold text-[11px] px-2.5 py-0.5 rounded-lg bg-royal-100 dark:bg-royal-950/80 text-royal-700 dark:text-royal-300">
                          {course.code}
                        </span>
                        {!isApproved && (
                          <span title="Locked until ₦1,000 approved">
                            <Lock className="w-3.5 h-3.5 text-amber-500" />
                          </span>
                        )}
                      </div>
                      <h3 className="text-sm font-bold text-slate-900 dark:text-white group-hover:text-royal-600 dark:group-hover:text-royal-400 transition line-clamp-1">
                        {course.title}
                      </h3>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate mt-0.5">
                        {course.lecturer}
                      </p>
                    </div>

                    <div className="mt-3.5 pt-2.5 border-t border-slate-200/60 dark:border-white/10 flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
                      <span>{courseNotesCount} Note{courseNotesCount === 1 ? '' : 's'}</span>
                      <span className="text-royal-600 dark:text-royal-400 font-semibold flex items-center gap-0.5">
                        Open <ChevronRight className="w-3.5 h-3.5" />
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Timetable / Upcoming Classes */}
          <div className="ios-surface p-4 sm:p-6">
            <div className="flex items-center justify-between gap-2 mb-4">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-9 h-9 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 flex items-center justify-center flex-shrink-0">
                  <Calendar className="w-5 h-5" />
                </div>
                <h2 className="text-sm sm:text-base font-bold tracking-tight text-slate-900 dark:text-white truncate">
                  {upcomingClasses.length > 0 ? "Today's Class Schedule" : 'Upcoming Lectures'}
                </h2>
              </div>
              <button
                onClick={() => onNavigate('timetable')}
                className="min-h-[36px] text-xs font-semibold text-royal-600 dark:text-royal-400 hover:underline inline-flex items-center gap-1 flex-shrink-0"
              >
                <span>Full timetable</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>

            {displayClasses.length === 0 ? (
              <div className="py-6 text-center flex flex-col items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                <Calendar className="w-6 h-6 text-slate-400" />
                <span>No timetable classes scheduled yet.</span>
              </div>
            ) : (
              <div className="space-y-2.5">
                {displayClasses.map((item) => (
                  <div
                    key={item.id}
                    className="p-3.5 rounded-2xl bg-slate-50/90 dark:bg-slate-800/60 border border-slate-200/70 dark:border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="flex items-start gap-3 min-w-0 flex-1">
                      <div className="px-2.5 py-1.5 rounded-xl bg-emerald-100 dark:bg-emerald-950/70 text-emerald-800 dark:text-emerald-300 text-xs font-bold text-center min-w-[54px] flex-shrink-0">
                        <div>{item.dayOfWeek.slice(0, 3)}</div>
                        <div className="text-[10px] font-normal">{item.startTime}</div>
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                          <span className="font-bold text-xs text-slate-900 dark:text-white flex-shrink-0">{item.courseCode}</span>
                          <span className="text-xs text-slate-600 dark:text-slate-300 font-medium break-words">
                            {item.courseTitle}
                          </span>
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 flex flex-wrap items-center gap-1">
                          <MapPin className="w-3 h-3 text-royal-500 flex-shrink-0" />
                          <span>{item.venue}</span>
                          <span>•</span>
                          <span>{item.lecturer}</span>
                        </div>
                      </div>
                    </div>

                    <span className="text-[11px] text-slate-600 dark:text-slate-300 font-mono bg-white dark:bg-slate-900 px-2.5 py-1 rounded-xl border border-slate-200/70 dark:border-white/10 self-start sm:self-center flex-shrink-0">
                      {item.startTime} – {item.endTime}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Right Column */}
        <div className="space-y-6">
          <div>
            <div className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-widest mb-2.5 px-1">
              Course Leadership
            </div>
            <CourseRepCard
              rep={courseRep}
              onContactClick={() => onNavigate('complaints')}
            />
          </div>

          {/* Announcements */}
          <div className="ios-surface p-4 sm:p-5">
            <div className="flex items-center gap-2 mb-3.5">
              <Megaphone className="w-4 h-4 text-royal-600 dark:text-royal-400" />
              <h3 className="font-bold text-xs uppercase tracking-wider text-slate-700 dark:text-slate-200">
                Departmental Notices
              </h3>
            </div>

            {announcements.length === 0 ? (
              <div className="py-5 text-center flex flex-col items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                <Megaphone className="w-6 h-6 text-slate-400" />
                <span>No recent notices posted yet.</span>
              </div>
            ) : (
              <div className="space-y-2.5">
                {announcements.map((ann) => (
                  <button
                    key={ann.id}
                    type="button"
                    onClick={() => setViewingAnnouncement(ann)}
                    className="w-full text-left p-3.5 rounded-2xl bg-slate-50/90 dark:bg-slate-800/60 border border-slate-200/70 dark:border-white/10 hover:border-royal-400/60 transition text-xs ios-press"
                  >
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <span className="font-bold text-slate-900 dark:text-white">{ann.title}</span>
                      {ann.priority === 'URGENT' && (
                        <span className="text-[9px] font-bold px-2 py-0.5 rounded-full bg-rose-100 dark:bg-rose-950/70 text-rose-700 dark:text-rose-300 flex-shrink-0">
                          URGENT
                        </span>
                      )}
                    </div>
                    <p className="text-slate-600 dark:text-slate-300 line-clamp-3 leading-relaxed">{ann.content}</p>
                    <div className="mt-2 flex items-center justify-between gap-2 text-[10px] text-slate-400 dark:text-slate-500">
                      <span>Posted by {ann.authorName} • {new Date(ann.createdAt).toLocaleDateString()}</span>
                      <span className="text-royal-600 dark:text-royal-400 font-semibold flex-shrink-0">Review</span>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Assignments */}
          <div className="ios-surface p-5">
            <div className="flex items-center justify-between mb-3.5">
              <div className="flex items-center gap-2">
                <FileCheck2 className="w-4 h-4 text-purple-600 dark:text-purple-400" />
                <h3 className="font-bold text-xs uppercase tracking-wider text-slate-700 dark:text-slate-200">
                  Continuous Assessment
                </h3>
              </div>
              <button
                onClick={() => onNavigate('assignments')}
                className="text-[11px] font-semibold text-royal-600 dark:text-royal-400 hover:underline"
              >
                All tasks
              </button>
            </div>

            {pendingAssignments.length === 0 ? (
              <div className="py-5 text-center flex flex-col items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                <FileCheck2 className="w-6 h-6 text-slate-400" />
                <span>No active assignments right now.</span>
              </div>
            ) : (
              <div className="space-y-2.5">
                {pendingAssignments.map((a) => (
                  <button
                    key={a.id}
                    type="button"
                    onClick={() => onNavigate('assignments')}
                    className="w-full text-left p-3.5 rounded-2xl bg-slate-50/90 dark:bg-slate-800/60 border border-slate-200/70 dark:border-white/10 text-xs hover:border-royal-400/60 transition ios-press"
                  >
                    <div className="flex items-center justify-between mb-1">
                      <span className="font-bold text-royal-700 dark:text-royal-400">{a.courseCode}</span>
                      <span className="text-[10px] text-rose-600 dark:text-rose-400 font-semibold flex items-center gap-1">
                        <Clock className="w-3 h-3" />
                        Due {new Date(a.dueDate).toLocaleDateString()}
                      </span>
                    </div>
                    <div className="font-semibold text-slate-900 dark:text-white line-clamp-1">{a.title}</div>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Review Announcement Modal */}
      <IosModalSheet
        isOpen={Boolean(viewingAnnouncement)}
        onClose={() => setViewingAnnouncement(null)}
        title={viewingAnnouncement?.title || 'Departmental Notice'}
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
    </div>
  );
};
