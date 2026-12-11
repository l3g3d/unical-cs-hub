import React, { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { useData } from '../context/DataContext';
import { ComplaintCategory } from '../types';
import { PageHeroBanner } from '../components/ui/IosPrimitives';
import {
  HelpCircle,
  MessageSquare,
  Send,
  CheckCircle2,
  AlertCircle,
  ShieldCheck,
  Loader2,
} from 'lucide-react';

const CATEGORIES: ComplaintCategory[] = [
  'Payment problems',
  'Missing notes',
  'Timetable errors',
  'Assignment problems',
  'Account problems',
  'Other academic issues',
];

export const ComplaintsPage: React.FC = () => {
  const { user, isAdmin } = useAuth();
  const { complaints, submitComplaint, replyComplaint, updateComplaintStatus } = useData();

  const [subject, setSubject] = useState('');
  const [category, setCategory] = useState<ComplaintCategory>('Payment problems');
  const [message, setMessage] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [success, setSuccess] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const [replyTextMap, setReplyTextMap] = useState<Record<string, string>>({});
  const [replyingId, setReplyingId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const canManage = isAdmin || user?.role === 'admin';
  const relevantComplaints = canManage
    ? complaints
    : complaints.filter((c) => c.studentId === user?.id);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!subject.trim() || !message.trim() || !user) return;

    setSubmitError(null);
    setSuccess(false);
    setIsSubmitting(true);

    try {
      const res = await submitComplaint({
        studentId: user.id,
        studentName: user.fullName,
        matricNumber: user.matricNumber,
        subject: subject.trim(),
        category,
        message: message.trim(),
      });

      if (res.success) {
        setSuccess(true);
        setSubject('');
        setMessage('');
      } else {
        setSubmitError(res.error || 'Failed to submit complaint ticket.');
      }
    } catch (err: any) {
      setSubmitError(err?.message || 'Error submitting complaint.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleAdminReply = async (complaintId: string) => {
    const text = replyTextMap[complaintId]?.trim();
    if (!text) return;
    setActionError(null);
    setReplyingId(complaintId);
    try {
      const res = await replyComplaint(complaintId, text);
      if (res.success) {
        setReplyTextMap((prev) => ({ ...prev, [complaintId]: '' }));
      } else {
        setActionError(res.error || 'Could not send reply.');
      }
    } catch (err: any) {
      setActionError(err?.message || 'Reply failed.');
    } finally {
      setReplyingId(null);
    }
  };

  const handleStatusChange = async (
    id: string,
    status: 'OPEN' | 'IN_PROGRESS' | 'RESOLVED'
  ) => {
    setActionError(null);
    const res = await updateComplaintStatus(id, status);
    if (!res.success) {
      setActionError(res.error || 'Could not update ticket status.');
    }
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto animate-fade-in">
      <PageHeroBanner
        badge={
          <>
            <HelpCircle className="w-3.5 h-3.5" />
            <span>Academic Support & Resolution Desk</span>
          </>
        }
        title="Helpdesk & Student Support"
        subtitle="Have an issue with ₦1,000 payment verification, missing notes, or timetable clashes? Message the Course Rep directly."
      />

      {actionError && (
        <div className="bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800/60 text-rose-700 dark:text-rose-300 text-xs p-3.5 rounded-2xl flex items-center gap-2">
          <AlertCircle className="w-4 h-4 flex-shrink-0" />
          <span>{actionError}</span>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {!canManage && (
          <div className="ios-surface p-4 sm:p-6 self-start">
            <h2 className="text-base font-bold text-slate-900 dark:text-white mb-1">Submit Support Ticket</h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
              Your inquiry logs directly to the Course Representative&apos;s admin console.
            </p>

            {success && (
              <div className="p-3.5 mb-4 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/60 text-xs text-emerald-800 dark:text-emerald-200 flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 flex-shrink-0" />
                <span>Ticket confirmed and delivered!</span>
              </div>
            )}

            {submitError && (
              <div className="p-3.5 mb-4 rounded-2xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800/60 text-xs text-rose-700 dark:text-rose-300 flex items-start gap-2">
                <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5" />
                <span>{submitError}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-3.5 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">Category</label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value as ComplaintCategory)}
                  className="w-full min-h-[44px] bg-slate-100/80 dark:bg-slate-800 border border-slate-200 dark:border-white/10 rounded-2xl px-3 py-2 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-royal-500"
                >
                  {CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">Subject</label>
                <input
                  type="text"
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  placeholder="e.g. Paid ₦1,000 via OPay but notes still locked"
                  required
                  className="w-full min-h-[44px] bg-slate-100/80 dark:bg-slate-800 border border-slate-200 dark:border-white/10 rounded-2xl px-3 py-2 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-royal-500"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">Message</label>
                <textarea
                  rows={4}
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder="Provide details including bank or course affected..."
                  required
                  className="w-full bg-slate-100/80 dark:bg-slate-800 border border-slate-200 dark:border-white/10 rounded-2xl p-3 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-royal-500"
                />
              </div>

              <button
                type="submit"
                disabled={isSubmitting}
                className="w-full min-h-[46px] bg-royal-600 hover:bg-royal-500 text-white font-semibold py-2.5 px-4 rounded-2xl text-xs shadow-sm transition flex items-center justify-center gap-2 disabled:opacity-50 ios-press"
              >
                {isSubmitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
                <span>{isSubmitting ? 'Submitting…' : 'Submit Ticket'}</span>
              </button>
            </form>
          </div>
        )}

        <div className={!canManage ? 'lg:col-span-2 space-y-4' : 'lg:col-span-3 space-y-4'}>
          <div className="flex items-center justify-between px-1">
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              {canManage ? `All Departmental Tickets (${complaints.length})` : 'My Ticket History'}
            </h2>
          </div>

          {relevantComplaints.length === 0 ? (
            <div className="ios-surface p-12 text-center">
              <MessageSquare className="w-10 h-10 text-slate-300 dark:text-slate-600 mx-auto mb-2.5" />
              <h3 className="text-sm font-bold text-slate-800 dark:text-white">No support tickets found</h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                Submitted academic or payment inquiries and replies appear here.
              </p>
            </div>
          ) : (
            relevantComplaints.map((comp) => (
              <div key={comp.id} className="ios-surface p-4 sm:p-6 space-y-3.5">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 dark:border-white/10 pb-3.5">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2 mb-1">
                      <span className="font-bold text-[11px] bg-royal-100 dark:bg-royal-950/70 text-royal-800 dark:text-royal-300 px-2.5 py-0.5 rounded-lg">
                        {comp.category}
                      </span>
                      <span className="text-xs text-slate-400">•</span>
                      <span className="text-xs text-slate-500 dark:text-slate-400">
                        {new Date(comp.createdAt).toLocaleString()}
                      </span>
                    </div>
                    <h3 className="text-base font-bold text-slate-900 dark:text-white break-words">{comp.subject}</h3>
                    <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 break-words">
                      Submitted by <strong className="text-slate-800 dark:text-slate-200">{comp.studentName}</strong> ({comp.matricNumber})
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 flex-shrink-0">
                    <span
                      className={`text-[11px] font-bold px-3 py-1 rounded-full ${
                        comp.status === 'RESOLVED'
                          ? 'bg-emerald-100 dark:bg-emerald-950/70 text-emerald-700 dark:text-emerald-300'
                          : comp.status === 'IN_PROGRESS'
                          ? 'bg-royal-100 dark:bg-royal-950/70 text-royal-700 dark:text-royal-300'
                          : 'bg-amber-100 dark:bg-amber-950/70 text-amber-800 dark:text-amber-300'
                      }`}
                    >
                      {comp.status === 'RESOLVED' ? 'Resolved' : comp.status === 'IN_PROGRESS' ? 'In Progress' : 'Open'}
                    </span>

                    {canManage && (
                      <select
                        value={comp.status}
                        onChange={(e) =>
                          handleStatusChange(comp.id, e.target.value as 'OPEN' | 'IN_PROGRESS' | 'RESOLVED')
                        }
                        className="text-xs bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-white/10 rounded-xl px-2.5 py-1.5 text-slate-800 dark:text-white"
                      >
                        <option value="OPEN">Open</option>
                        <option value="IN_PROGRESS">In Progress</option>
                        <option value="RESOLVED">Resolved</option>
                      </select>
                    )}
                  </div>
                </div>

                <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed bg-slate-50/90 dark:bg-slate-800/60 p-3.5 rounded-2xl border border-slate-200/70 dark:border-white/10">
                  {comp.message}
                </p>

                {comp.responses && comp.responses.length > 0 && (
                  <div className="space-y-2 pt-1">
                    <div className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                      Official Responses ({comp.responses.length})
                    </div>
                    {comp.responses.map((resp) => (
                      <div
                        key={resp.id}
                        className="p-3.5 rounded-2xl bg-royal-50/80 dark:bg-royal-950/40 border border-royal-100 dark:border-royal-800/50 text-xs"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-1 text-[11px] font-semibold text-royal-900 dark:text-royal-200 mb-1">
                          <span className="flex items-center gap-1.5">
                            <ShieldCheck className="w-3.5 h-3.5 text-royal-600 dark:text-royal-400" />
                            {resp.responderName}
                          </span>
                          <span className="text-slate-400 font-normal">
                            {new Date(resp.createdAt).toLocaleString()}
                          </span>
                        </div>
                        <p className="text-slate-700 dark:text-slate-300 leading-relaxed">{resp.message}</p>
                      </div>
                    ))}
                  </div>
                )}

                {canManage && (
                  <div className="pt-3 border-t border-slate-100 dark:border-white/10 flex flex-col sm:flex-row gap-2">
                    <input
                      type="text"
                      value={replyTextMap[comp.id] || ''}
                      onChange={(e) =>
                        setReplyTextMap((prev) => ({ ...prev, [comp.id]: e.target.value }))
                      }
                      placeholder="Type official reply to student…"
                      className="flex-1 min-w-0 min-h-[42px] bg-slate-100/80 dark:bg-slate-800 border border-slate-200 dark:border-white/10 rounded-2xl px-3.5 py-2 text-xs text-slate-900 dark:text-white"
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') handleAdminReply(comp.id);
                      }}
                    />
                    <button
                      type="button"
                      disabled={replyingId === comp.id}
                      onClick={() => handleAdminReply(comp.id)}
                      className="min-h-[42px] px-4 py-2 bg-royal-600 hover:bg-royal-500 text-white rounded-2xl text-xs font-semibold shadow-xs flex items-center justify-center gap-1.5 disabled:opacity-50 ios-press"
                    >
                      {replyingId === comp.id && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                      <span>Reply</span>
                    </button>
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};
