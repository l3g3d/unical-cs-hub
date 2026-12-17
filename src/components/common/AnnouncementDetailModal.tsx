import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Megaphone, X, Calendar, User, ExternalLink, Paperclip } from 'lucide-react';

export interface ModalNoticeData {
  id: string;
  title: string;
  content: string;
  priority?: 'NORMAL' | 'URGENT';
  targetLevel?: string;
  authorName?: string;
  createdAt: string;
  attachmentUrl?: string;
  attachmentName?: string;
  imageUrl?: string;
  link?: string;
  links?: Array<{ label?: string; url: string }>;
}

interface Props {
  notice: ModalNoticeData | null;
  onClose: () => void;
  onNavigateLink?: (link: string) => void;
}

function renderTextWithLinks(text: string): React.ReactNode {
  const urlRegex = /(https?:\/\/[^\s]+)/g;
  const parts = text.split(urlRegex);
  return parts.map((part, idx) => {
    if (/^https?:\/\/[^\s]+$/.test(part)) {
      return (
        <a
          key={idx}
          href={part}
          target="_blank"
          rel="noreferrer"
          className="text-royal-600 dark:text-royal-400 underline break-all hover:opacity-80"
        >
          {part}
        </a>
      );
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

export const AnnouncementDetailModal: React.FC<Props> = ({
  notice,
  onClose,
  onNavigateLink,
}) => {
  const [closing, setClosing] = useState(false);

  useEffect(() => {
    if (!notice) return;
    setClosing(false);

    const savedScrollY = window.scrollY;
    const prevBodyOverflow = document.body.style.overflow;
    const prevHtmlOverflow = document.documentElement.style.overflow;
    document.documentElement.style.overflow = 'hidden';
    document.body.style.overflow = 'hidden';

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        handleClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      document.documentElement.style.overflow = prevHtmlOverflow;
      document.body.style.overflow = prevBodyOverflow;
      window.scrollTo(0, savedScrollY);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [notice?.id]);

  const handleClose = () => {
    setClosing(true);
    setTimeout(() => {
      setClosing(false);
      onClose();
    }, 150);
  };

  if (!notice || typeof document === 'undefined') return null;

  const isUrgent = notice.priority === 'URGENT';

  return createPortal(
    <div
      className={`fixed inset-0 z-50 flex items-center justify-center p-4 pt-safe pb-safe bg-navy-950/75 backdrop-blur-sm transition-opacity duration-150 ${
        closing ? 'opacity-0' : 'opacity-100'
      }`}
      role="dialog"
      aria-modal="true"
      aria-labelledby="announcement-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) handleClose();
      }}
    >
      <div
        className={`w-full max-w-xl max-h-[calc(100dvh-2.5rem)] sm:max-h-[85dvh] bg-white dark:bg-[#0F1D32] text-slate-900 dark:text-slate-100 rounded-2xl border border-slate-200/80 dark:border-white/10 shadow-2xl flex flex-col overflow-hidden transition-all duration-150 ${
          closing ? 'scale-95 opacity-0' : 'scale-100 opacity-100 animate-fade-in'
        }`}
      >
        {/* Header */}
        <div className="bg-navy-900 dark:bg-[#091322] text-white px-5 py-4 border-b border-white/10 flex items-start justify-between gap-3 flex-shrink-0">
          <div className="flex items-start gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-royal-600/25 border border-royal-400/30 text-royal-300 flex items-center justify-center flex-shrink-0 mt-0.5">
              <Megaphone className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2 mb-1">
                <span
                  className={`text-[10px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full ${
                    isUrgent
                      ? 'bg-rose-600 text-white'
                      : 'bg-royal-600/30 text-royal-200 border border-royal-400/30'
                  }`}
                >
                  {isUrgent ? 'Urgent Notice' : 'Departmental Notice'}
                </span>
                {notice.targetLevel && (
                  <span className="text-[11px] text-slate-300 font-medium">
                    {notice.targetLevel.includes('Level') ? notice.targetLevel : `${notice.targetLevel} Level`}
                  </span>
                )}
              </div>
              <h3
                id="announcement-modal-title"
                className="text-base sm:text-lg font-bold text-white leading-snug break-words"
              >
                {notice.title}
              </h3>
            </div>
          </div>

          <button
            type="button"
            onClick={handleClose}
            aria-label="Close announcement"
            className="w-9 h-9 rounded-full bg-white/10 hover:bg-white/20 text-slate-200 hover:text-white flex items-center justify-center transition flex-shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Independently Scrollable Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {/* Metadata Row */}
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-slate-500 dark:text-slate-400 pb-3 border-b border-slate-100 dark:border-white/10">
            <span className="inline-flex items-center gap-1.5 font-semibold text-slate-700 dark:text-slate-200">
              <User className="w-3.5 h-3.5 text-royal-500" />
              <span>Posted by {notice.authorName || 'LEGEND'}</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Calendar className="w-3.5 h-3.5 text-royal-500" />
              <span>{new Date(notice.createdAt).toLocaleString()}</span>
            </span>
          </div>

          {/* Full Message */}
          <div className="p-4 rounded-2xl bg-slate-50/90 dark:bg-[#162742] border border-slate-200/75 dark:border-white/10 text-xs sm:text-sm text-slate-700 dark:text-slate-200 whitespace-pre-line break-words leading-relaxed">
            {renderTextWithLinks(notice.content)}
          </div>

          {/* Optional Image */}
          {notice.imageUrl && (
            <div className="rounded-2xl overflow-hidden border border-slate-200/80 dark:border-white/10 bg-slate-100 dark:bg-[#162742]">
              <img
                src={notice.imageUrl}
                alt={notice.title}
                className="w-full max-h-80 object-contain mx-auto"
              />
            </div>
          )}

          {/* Optional Attachment */}
          {notice.attachmentUrl && (
            <a
              href={notice.attachmentUrl}
              target="_blank"
              rel="noreferrer"
              className="flex items-center justify-between gap-3 p-3.5 rounded-xl bg-royal-50 dark:bg-royal-950/50 border border-royal-200/70 dark:border-royal-800/60 text-royal-700 dark:text-royal-300 text-xs font-semibold hover:bg-royal-100 dark:hover:bg-royal-900/50 transition"
            >
              <span className="inline-flex items-center gap-2 min-w-0">
                <Paperclip className="w-4 h-4 flex-shrink-0" />
                <span className="truncate">{notice.attachmentName || 'View Attached Document'}</span>
              </span>
              <ExternalLink className="w-4 h-4 flex-shrink-0" />
            </a>
          )}

          {/* Optional Explicit Links */}
          {Array.isArray(notice.links) && notice.links.length > 0 && (
            <div className="space-y-2">
              {notice.links.map((item, i) => (
                <a
                  key={`${item.url}-${i}`}
                  href={item.url}
                  target="_blank"
                  rel="noreferrer"
                  className="flex items-center justify-between gap-2 p-3 rounded-xl bg-slate-50 dark:bg-[#162742] border border-slate-200/75 dark:border-white/10 text-xs font-semibold text-royal-600 dark:text-royal-300 hover:underline"
                >
                  <span className="truncate">{item.label || item.url}</span>
                  <ExternalLink className="w-3.5 h-3.5 flex-shrink-0" />
                </a>
              ))}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-5 py-3.5 border-t border-slate-100 dark:border-white/10 bg-slate-50/70 dark:bg-[#091322]/70 flex flex-wrap items-center justify-between gap-2 flex-shrink-0">
          {notice.link && onNavigateLink ? (
            <button
              type="button"
              onClick={() => {
                const target = notice.link!;
                handleClose();
                onNavigateLink(target);
              }}
              className="min-h-[38px] px-4 py-2 rounded-xl bg-royal-600 hover:bg-royal-500 text-white text-xs font-semibold inline-flex items-center gap-1.5 transition ios-press"
            >
              <span>Open Related Section</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </button>
          ) : (
            <span />
          )}

          <button
            type="button"
            onClick={handleClose}
            className="min-h-[38px] px-5 py-2 rounded-xl bg-slate-200/90 dark:bg-[#162742] hover:bg-slate-300/80 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 text-xs font-bold transition ios-press"
          >
            Close
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
};
