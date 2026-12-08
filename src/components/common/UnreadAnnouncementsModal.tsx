import React, { useState } from 'react';
import { Announcement } from '../../types';
import { BellRing, Check, CheckCheck, AlertTriangle, Loader2, Megaphone, Clock } from 'lucide-react';

interface Props {
  isOpen: boolean;
  announcements: Announcement[];
  onMarkRead: (id: string) => Promise<{ success?: boolean; error?: string }>;
  onMarkAllRead: () => Promise<{ success?: boolean; error?: string }>;
}

export const UnreadAnnouncementsModal: React.FC<Props> = ({
  isOpen,
  announcements,
  onMarkRead,
  onMarkAllRead,
}) => {
  const [busyId, setBusyId] = useState<string | null>(null);
  const [clearingAll, setClearingAll] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  if (!isOpen || announcements.length === 0) return null;

  const urgentCount = announcements.filter((a) => a.priority === 'URGENT').length;

  const handleMarkSingle = async (id: string) => {
    setErrorMsg(null);
    setBusyId(id);
    try {
      const res = await onMarkRead(id);
      if (res && res.success === false && res.error) {
        setErrorMsg(res.error);
      }
    } finally {
      setBusyId(null);
    }
  };

  const handleClearAll = async () => {
    setErrorMsg(null);
    setClearingAll(true);
    try {
      const res = await onMarkAllRead();
      if (res && res.success === false && res.error) {
        setErrorMsg(res.error);
      }
    } finally {
      setClearingAll(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="unread-notices-heading"
      data-testid="unread-announcements-modal"
      className="fixed inset-0 z-[100] bg-navy-950/80 backdrop-blur-md flex items-center justify-center p-3 sm:p-6 overflow-y-auto"
    >
      <div className="w-full max-w-2xl max-h-[92dvh] flex flex-col rounded-3xl bg-white dark:bg-navy-900 border border-slate-200/90 dark:border-white/10 shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-200">
        {/* Header */}
        <div className="bg-gradient-to-r from-navy-950 via-navy-900 to-royal-900 text-white px-4 sm:px-6 py-4 sm:py-5 flex items-start justify-between gap-3 sm:gap-4 border-b border-white/10">
          <div className="flex items-start gap-3.5 min-w-0">
            <div className="w-11 h-11 rounded-2xl bg-royal-500/25 border border-royal-300/30 flex items-center justify-center flex-shrink-0 text-royal-200">
              {urgentCount > 0 ? <BellRing className="w-5 h-5 animate-pulse" /> : <Megaphone className="w-5 h-5" />}
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2 mb-1">
                <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-white/15 text-royal-100 border border-white/15">
                  {announcements.length} Unread {announcements.length === 1 ? 'Announcement' : 'Announcements'}
                </span>
                {urgentCount > 0 && (
                  <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-rose-500 text-white">
                    {urgentCount} Urgent
                  </span>
                )}
              </div>
              <h2
                id="unread-notices-heading"
                className="text-base sm:text-lg font-extrabold tracking-tight text-white leading-snug"
              >
                Departmental Announcements Requiring Attention
              </h2>
              <p className="text-xs text-slate-300 mt-1">
                Please read and clear your unread departmental announcements before continuing to the portal.
              </p>
            </div>
          </div>
        </div>

        {/* Unread Notices List */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-3.5 bg-slate-50/70 dark:bg-navy-950/60">
          {errorMsg && (
            <div className="p-3 rounded-2xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 text-xs text-rose-700 dark:text-rose-300 flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 flex-shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          {announcements.map((ann) => {
            const isUrgent = ann.priority === 'URGENT';
            const isBusy = busyId === ann.id || clearingAll;
            return (
              <div
                key={ann.id}
                data-testid={`unread-ann-${ann.id}`}
                className={`rounded-2xl p-4 sm:p-5 border transition shadow-sm ${
                  isUrgent
                    ? 'bg-rose-50/80 dark:bg-rose-950/30 border-rose-200 dark:border-rose-800/70'
                    : 'bg-white dark:bg-navy-900 border-slate-200/90 dark:border-white/10'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                  <div className="flex items-center gap-2">
                    <span
                      className={`text-[10px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full ${
                        isUrgent
                          ? 'bg-rose-600 text-white'
                          : 'bg-royal-100 dark:bg-royal-950/80 text-royal-800 dark:text-royal-300'
                      }`}
                    >
                      {isUrgent ? 'Urgent Notice' : 'Departmental Notice'}
                    </span>
                    <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                      {ann.targetLevel ? `${ann.targetLevel} Level` : 'All Students'}
                    </span>
                  </div>

                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => handleMarkSingle(ann.id)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-[11px] font-semibold bg-slate-100 hover:bg-emerald-50 text-slate-700 hover:text-emerald-700 dark:bg-slate-800 dark:hover:bg-emerald-950/60 dark:text-slate-200 dark:hover:text-emerald-300 border border-slate-200/80 dark:border-white/10 transition disabled:opacity-50"
                  >
                    {busyId === ann.id ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Check className="w-3.5 h-3.5" />
                    )}
                    <span>Mark Read</span>
                  </button>
                </div>

                <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white leading-snug">
                  {ann.title}
                </h3>
                <p className="text-xs sm:text-sm text-slate-700 dark:text-slate-300 mt-2 leading-relaxed whitespace-pre-line">
                  {ann.content}
                </p>

                <div className="mt-3 pt-2.5 border-t border-slate-200/60 dark:border-white/10 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400">
                  <span className="font-semibold text-slate-600 dark:text-slate-300">
                    Posted by {ann.authorName || 'Course Representative'}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Clock className="w-3 h-3" />
                    {new Date(ann.createdAt).toLocaleString()}
                  </span>
                </div>
              </div>
            );
          })}
        </div>

        {/* Footer CTA */}
        <div className="px-4 sm:px-6 py-4 pb-safe bg-white dark:bg-navy-900 border-t border-slate-200/80 dark:border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <p className="text-[11px] text-slate-500 dark:text-slate-400">
            Clearing announcements marks them as read in both Departmental Notices and your Notifications bell.
          </p>
          <button
            type="button"
            data-testid="clear-unread-announcements-btn"
            disabled={clearingAll || Boolean(busyId)}
            onClick={handleClearAll}
            className="w-full sm:w-auto min-h-[44px] px-5 py-2.5 rounded-2xl bg-royal-600 hover:bg-royal-500 text-white text-xs sm:text-sm font-bold shadow-glow flex items-center justify-center gap-2 transition disabled:opacity-60 flex-shrink-0 ios-press"
          >
            {clearingAll ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <CheckCheck className="w-4 h-4" />
            )}
            <span>
              {clearingAll
                ? 'Clearing Announcements…'
                : announcements.length === 1
                ? 'Mark as Read & Continue'
                : `Clear All (${announcements.length}) & Continue`}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
};
