import React from 'react';
import { CourseNote } from '../../types';
import { ApiSync } from '../../lib/apiSync';
import { X, Download, FileText, ExternalLink, BookOpen } from 'lucide-react';

interface Props {
  note: CourseNote | null;
  isOpen: boolean;
  onClose: () => void;
  canAccess: boolean;
  onTriggerPayment?: () => void;
}

export const PdfViewerModal: React.FC<Props> = ({
  note,
  isOpen,
  onClose,
  canAccess,
  onTriggerPayment,
}) => {
  if (!isOpen || !note) return null;

  const authorizedUrl = ApiSync.getAuthorizedFileUrl(note.fileUrl);

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-6 bg-navy-950/75 backdrop-blur-md animate-fade-in"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="bg-white dark:bg-slate-900 rounded-t-[28px] sm:rounded-[28px] shadow-2xl w-full max-w-4xl h-[92dvh] sm:h-[90vh] flex flex-col overflow-hidden border border-black/10 dark:border-white/10">
        {/* Header */}
        <div className="bg-navy-900 dark:bg-navy-950 text-white px-4 sm:px-5 py-3.5 sm:py-4 flex items-center justify-between gap-2 border-b border-white/10">
          <div className="flex items-center gap-3 min-w-0 flex-1 overflow-hidden">
            <div className="w-10 h-10 rounded-2xl bg-royal-600/30 border border-royal-400/30 flex items-center justify-center text-royal-300 flex-shrink-0">
              <FileText className="w-5 h-5" />
            </div>
            <div className="min-w-0 flex-1 overflow-hidden">
              <div className="flex items-center gap-2">
                <span className="text-[11px] font-bold uppercase tracking-wider text-royal-300 bg-white/10 px-2 py-0.5 rounded-lg">
                  {note.courseCode}
                </span>
                <span className="text-xs text-slate-300">Lecture {note.lectureNumber}</span>
              </div>
              <h3 className="text-sm sm:text-base font-bold text-white truncate">
                {note.topic}
              </h3>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-shrink-0">
            {canAccess && authorizedUrl && (
              <a
                href={authorizedUrl}
                download={note.fileName}
                target="_blank"
                rel="noreferrer"
                className="hidden sm:inline-flex min-h-[38px] items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-royal-600 hover:bg-royal-500 text-white text-xs font-semibold transition ios-press"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Download</span>
              </a>
            )}
            <button
              onClick={onClose}
              className="w-9 h-9 rounded-full bg-white/10 text-slate-200 hover:text-white hover:bg-white/20 flex items-center justify-center transition"
              aria-label="Close PDF Viewer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 bg-slate-100 dark:bg-slate-950 relative overflow-hidden flex flex-col">
          {canAccess ? (
            authorizedUrl ? (
              <div className="w-full h-full flex flex-col">
                <div className="bg-white/80 dark:bg-slate-900/90 border-b border-slate-200 dark:border-white/10 px-4 py-2.5 flex items-center justify-between text-xs text-slate-700 dark:text-slate-300">
                  <span className="font-medium truncate mr-3">
                    {note.fileName} ({note.fileSize})
                  </span>
                  <a
                    href={authorizedUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 text-royal-600 dark:text-royal-400 hover:underline font-semibold flex-shrink-0"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    Open in New Tab
                  </a>
                </div>

                <div className="flex-1 w-full bg-slate-200 dark:bg-slate-900">
                  <iframe
                    src={`${authorizedUrl}#toolbar=1&navpanes=0`}
                    title={note.topic}
                    className="w-full h-full border-0"
                  />
                </div>

                <div className="p-3.5 bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-white/10 sm:hidden flex items-center justify-between">
                  <span className="text-xs text-slate-500 dark:text-slate-400">{note.fileSize}</span>
                  <a
                    href={authorizedUrl}
                    download={note.fileName}
                    className="min-h-[42px] inline-flex items-center gap-1.5 px-4 py-2 rounded-2xl bg-royal-600 text-white text-xs font-semibold ios-press"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Download Note
                  </a>
                </div>
              </div>
            ) : (
              <div className="flex-1 flex flex-col items-center justify-center p-6 text-center max-w-md mx-auto">
                <FileText className="w-10 h-10 text-slate-400 mb-3" />
                <h4 className="text-base font-bold text-slate-800 dark:text-white mb-1">
                  Attachment Unavailable
                </h4>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  This lecture record has no attached file URL stored yet.
                </p>
              </div>
            )
          ) : (
            <div className="flex-1 flex flex-col items-center justify-center p-6 text-center max-w-md mx-auto">
              <div className="w-16 h-16 rounded-2xl bg-amber-100 dark:bg-amber-950/60 border border-amber-300/70 dark:border-amber-800/50 flex items-center justify-center text-amber-700 dark:text-amber-300 mb-4 shadow-sm">
                <BookOpen className="w-8 h-8" />
              </div>
              <h4 className="text-xl font-bold text-slate-900 dark:text-white mb-2">Lecture Notes Locked</h4>
              <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 mb-6 leading-relaxed">
                Complete access to all 7 course lecture notes, past questions, and lab manuals requires an approved one-time ₦500 departmental dues payment.
              </p>
              <div className="bg-white dark:bg-slate-900 p-4 rounded-2xl border border-slate-200 dark:border-white/10 w-full mb-6 text-left shadow-sm">
                <div className="text-[11px] text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-1 font-semibold">
                  Payment Details
                </div>
                <div className="text-sm font-bold text-slate-900 dark:text-white">OPay: 08139651907</div>
                <div className="text-xs text-slate-600 dark:text-slate-400">Divine Christopher Inyang</div>
              </div>
              <div className="flex flex-col sm:flex-row gap-3 w-full">
                {onTriggerPayment && (
                  <button
                    onClick={() => {
                      onClose();
                      onTriggerPayment();
                    }}
                    className="flex-1 min-h-[44px] bg-royal-600 hover:bg-royal-500 text-white font-semibold py-2.5 px-4 rounded-2xl text-sm transition shadow-sm ios-press"
                  >
                    Pay / Submit Reference (₦500)
                  </button>
                )}
                <button
                  onClick={onClose}
                  className="min-h-[44px] bg-slate-200 dark:bg-slate-800 hover:bg-slate-300 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 font-semibold py-2.5 px-4 rounded-2xl text-sm transition ios-press"
                >
                  Close
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
