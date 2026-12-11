import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { useData } from '../context/DataContext';
import { CourseNote } from '../types';
import { PdfViewerModal } from '../components/common/PdfViewerModal';
import { ApiSync } from '../lib/apiSync';
import { PageHeroBanner } from '../components/ui/IosPrimitives';
import {
  BookOpen,
  Lock,
  Download,
  Eye,
  Calendar,
  CreditCard,
  Search,
  CheckCircle2,
  ShieldAlert,
  ExternalLink,
} from 'lucide-react';

interface Props {
  initialCourseCode?: string;
  onNavigateToPayment: () => void;
}

export const CourseNotesPage: React.FC<Props> = ({
  initialCourseCode,
  onNavigateToPayment,
}) => {
  const { user } = useAuth();
  const { courses, notes } = useData();

  const [selectedCourse, setSelectedCourse] = useState<string>(
    initialCourseCode || 'COS101'
  );
  const [searchQuery, setSearchQuery] = useState('');
  const [activePdfNote, setActivePdfNote] = useState<CourseNote | null>(null);
  const [isPdfModalOpen, setIsPdfModalOpen] = useState(false);

  useEffect(() => {
    if (initialCourseCode) {
      setSelectedCourse(initialCourseCode);
    }
  }, [initialCourseCode]);

  const canAccess = user?.role === 'admin' || user?.paymentStatus === 'APPROVED';

  const currentCourse = courses.find((c) => c.code === selectedCourse) || courses[0];

  const courseNotes = notes
    .filter((n) => n.courseCode === selectedCourse)
    .filter(
      (n) =>
        n.topic.toLowerCase().includes(searchQuery.toLowerCase()) ||
        n.description.toLowerCase().includes(searchQuery.toLowerCase()) ||
        n.fileName.toLowerCase().includes(searchQuery.toLowerCase())
    )
    .sort((a, b) => a.lectureNumber - b.lectureNumber);

  const handleOpenPdf = (note: CourseNote) => {
    setActivePdfNote(note);
    setIsPdfModalOpen(true);
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto animate-fade-in">
      <PageHeroBanner
        badge={
          <>
            <BookOpen className="w-3.5 h-3.5" />
            <span>Departmental Course Repository</span>
          </>
        }
        title="100 Level Lecture Notes & Materials"
        subtitle="Curated lecture PDFs, practical manuals, and central study materials for your 7 courses."
        rightSlot={
          canAccess ? (
            <span className="inline-flex items-center gap-1.5 px-4 py-2 rounded-2xl bg-emerald-500/20 text-emerald-200 border border-emerald-400/30 text-xs font-semibold">
              <CheckCircle2 className="w-4 h-4 text-emerald-300" />
              <span>Full Access Unlocked</span>
            </span>
          ) : (
            <button
              onClick={onNavigateToPayment}
              className="min-h-[44px] inline-flex items-center gap-1.5 px-5 py-2.5 rounded-2xl bg-amber-400 hover:bg-amber-300 text-navy-950 font-bold text-xs transition shadow-sm ios-press"
            >
              <Lock className="w-3.5 h-3.5" />
              <span>Unlock for ₦500</span>
            </button>
          )
        }
      />

      <div className="ios-surface p-2 overflow-x-auto scrollbar-none flex gap-1.5">
        {courses.map((c) => {
          const isSelected = c.code === selectedCourse;
          const count = notes.filter((n) => n.courseCode === c.code).length;
          return (
            <button
              key={c.code}
              onClick={() => setSelectedCourse(c.code)}
              className={`min-h-[42px] flex items-center gap-2 px-4 py-2 rounded-2xl text-xs font-bold whitespace-nowrap transition ios-press ${
                isSelected
                  ? 'bg-royal-600 text-white shadow-sm'
                  : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              <span>{c.code}</span>
              <span
                className={`text-[10px] px-1.5 py-0.5 rounded-full font-semibold ${
                  isSelected
                    ? 'bg-white/20 text-white'
                    : 'bg-slate-200/80 dark:bg-slate-700 text-slate-600 dark:text-slate-300'
                }`}
              >
                {count}
              </span>
            </button>
          );
        })}
      </div>

      <div className="ios-surface p-4 sm:p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2 mb-1.5">
            <span className="text-[11px] font-bold text-royal-700 dark:text-royal-300 bg-royal-50 dark:bg-royal-950/60 px-2.5 py-0.5 rounded-lg border border-royal-200/70 dark:border-royal-800/60">
              {currentCourse.code}
            </span>
            <span className="text-xs text-slate-400">•</span>
            <span className="text-xs text-slate-500 dark:text-slate-400 font-medium">
              {currentCourse.creditUnits} Credit Units
            </span>
          </div>
          <h2 className="text-lg sm:text-xl font-bold tracking-tight text-slate-900 dark:text-white break-words">
            {currentCourse.title}
          </h2>
          <p className="text-xs text-slate-600 dark:text-slate-400 mt-1 max-w-2xl leading-relaxed">
            {currentCourse.description}
          </p>
          <div className="text-xs text-slate-500 dark:text-slate-400 mt-2">
            Lecturer in Charge: <strong className="text-slate-800 dark:text-slate-200">{currentCourse.lecturer}</strong>
          </div>
        </div>

        <div className="w-full md:w-72 relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={`Search ${currentCourse.code} notes…`}
            className="w-full min-h-[44px] bg-slate-100/80 dark:bg-slate-800/80 border border-slate-200/80 dark:border-white/10 rounded-2xl pl-10 pr-3.5 py-2 text-xs sm:text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-royal-500 transition"
          />
        </div>
      </div>

      {!canAccess && (
        <div className="bg-amber-50/95 dark:bg-amber-950/40 border border-amber-300/80 dark:border-amber-800/60 rounded-[24px] p-5 sm:p-6 text-amber-950 dark:text-amber-200 shadow-sm flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-start gap-4">
            <div className="w-12 h-12 rounded-2xl bg-amber-500 text-white flex items-center justify-center flex-shrink-0 shadow-sm">
              <ShieldAlert className="w-6 h-6" />
            </div>
            <div>
              <h3 className="font-bold text-sm sm:text-base">Notes Download & Reading Protected</h3>
              <p className="text-xs opacity-90 mt-1 max-w-xl leading-relaxed">
                Lecture notes unlock once your ₦500 departmental dues payment is verified by the Course Rep. Transfer ₦500 to OPay (Divine Christopher Inyang: 08139651907) and submit your receipt.
              </p>
            </div>
          </div>
          <button
            onClick={onNavigateToPayment}
            className="w-full sm:w-auto min-h-[44px] px-5 py-2.5 rounded-2xl bg-royal-600 hover:bg-royal-500 text-white font-bold text-xs shadow-sm transition whitespace-nowrap flex items-center justify-center gap-1.5 ios-press"
          >
            <CreditCard className="w-4 h-4" />
            <span>Submit Payment (₦500)</span>
          </button>
        </div>
      )}

      <div className="space-y-3.5">
        {courseNotes.length === 0 ? (
          <div className="ios-surface p-12 text-center">
            <div className="w-12 h-12 rounded-2xl bg-slate-100 dark:bg-slate-800 text-slate-400 flex items-center justify-center mx-auto mb-3">
              <BookOpen className="w-6 h-6" />
            </div>
            <h3 className="text-sm font-bold text-slate-800 dark:text-white">No lecture notes uploaded yet</h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              The Course Representative will publish lecture notes here as classes progress.
            </p>
          </div>
        ) : (
          courseNotes.map((note) => (
            <div
              key={note.id}
              className="ios-surface p-4 sm:p-5 flex flex-col md:flex-row md:items-center justify-between gap-4 hover:border-royal-400/50 transition"
            >
              <div className="flex items-start gap-3 sm:gap-4 min-w-0 flex-1">
                <div className="w-11 h-11 sm:w-12 sm:h-12 rounded-2xl bg-royal-50 dark:bg-royal-950/70 border border-royal-100 dark:border-royal-800/60 flex flex-col items-center justify-center text-royal-700 dark:text-royal-300 flex-shrink-0">
                  <span className="text-[10px] uppercase font-bold text-royal-500 dark:text-royal-400">Lec</span>
                  <span className="text-base sm:text-lg font-black leading-none">{note.lectureNumber}</span>
                </div>

                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 mb-1">
                    <span className="text-xs font-bold text-royal-700 dark:text-royal-400">{note.courseCode}</span>
                    <span className="text-xs text-slate-400">•</span>
                    <span className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1">
                      <Calendar className="w-3 h-3" />
                      {new Date(note.uploadDate).toLocaleDateString()}
                    </span>
                    <span className="text-xs text-slate-400">•</span>
                    <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400">{note.fileSize}</span>
                  </div>

                  <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white mb-1 break-words">
                    {note.topic}
                  </h3>
                  <p className="text-xs text-slate-600 dark:text-slate-400 line-clamp-2 max-w-2xl leading-relaxed">
                    {note.description}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-end gap-2 w-full md:w-auto flex-shrink-0 pt-2 md:pt-0 border-t md:border-t-0 border-slate-100 dark:border-white/10">
                {canAccess ? (
                  <>
                    <button
                      onClick={() => handleOpenPdf(note)}
                      className="min-h-[42px] inline-flex items-center gap-1.5 px-4 py-2 rounded-2xl bg-slate-100 dark:bg-slate-800 hover:bg-royal-50 dark:hover:bg-royal-950/60 hover:text-royal-600 dark:hover:text-royal-300 text-slate-700 dark:text-slate-200 font-semibold text-xs transition ios-press"
                    >
                      <Eye className="w-4 h-4" />
                      <span>View</span>
                    </button>
                    {note.fileUrl && (
                      <a
                        href={ApiSync.getAuthorizedFileUrl(note.fileUrl)}
                        target="_blank"
                        rel="noreferrer"
                        className="min-h-[42px] inline-flex items-center gap-1.5 px-3.5 py-2 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-white/10 text-slate-700 dark:text-slate-200 hover:text-royal-600 dark:hover:text-royal-300 font-semibold text-xs transition ios-press"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                        <span>Open in New Tab</span>
                      </a>
                    )}
                    <a
                      href={ApiSync.getAuthorizedFileUrl(note.fileUrl)}
                      download={note.fileName}
                      target="_blank"
                      rel="noreferrer"
                      className="min-h-[42px] inline-flex items-center gap-1.5 px-4 py-2 rounded-2xl bg-royal-600 hover:bg-royal-500 text-white font-semibold text-xs transition shadow-sm ios-press"
                    >
                      <Download className="w-4 h-4" />
                      <span>Download</span>
                    </a>
                  </>
                ) : (
                  <button
                    onClick={() => handleOpenPdf(note)}
                    className="min-h-[42px] inline-flex items-center gap-1.5 px-4 py-2 rounded-2xl bg-amber-50 dark:bg-amber-950/50 hover:bg-amber-100 dark:hover:bg-amber-900/60 text-amber-800 dark:text-amber-300 font-semibold text-xs transition ios-press"
                  >
                    <Lock className="w-4 h-4 text-amber-600 dark:text-amber-400" />
                    <span>Locked (₦500)</span>
                  </button>
                )}
              </div>
            </div>
          ))
        )}
      </div>

      <PdfViewerModal
        note={activePdfNote}
        isOpen={isPdfModalOpen}
        onClose={() => setIsPdfModalOpen(false)}
        canAccess={canAccess}
        onTriggerPayment={onNavigateToPayment}
      />
    </div>
  );
};
