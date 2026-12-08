import React from 'react';
import { useAuth } from '../../context/AuthContext';
import {
  LayoutDashboard,
  BookOpen,
  Calendar,
  FileCheck2,
  Shield,
  Bot,
  CreditCard,
  Lock,
} from 'lucide-react';

interface Props {
  activeTab: string;
  setActiveTab: (tab: string) => void;
  onOpenAi: () => void;
}

export const MobileBottomNav: React.FC<Props> = ({ activeTab, setActiveTab, onOpenAi }) => {
  const { user, isAdmin } = useAuth();
  const isNotesLocked = user?.role === 'student' && user?.paymentStatus !== 'APPROVED';

  return (
    <>
      {isAdmin && (
        <button
          type="button"
          onClick={onOpenAi}
          className="md:hidden fixed bottom-[4.75rem] right-3.5 z-40 w-12 h-12 rounded-full bg-gradient-to-tr from-royal-600 to-royal-500 text-white shadow-ios flex items-center justify-center border border-white/25 active:scale-95 transition"
          aria-label="Open AI Assistant"
        >
          <Bot className="w-6 h-6" />
        </button>
      )}

      <nav
        aria-label="Mobile Tab Bar"
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 ios-glass-nav border-t px-1 sm:px-2 pt-1.5 pb-safe flex items-center justify-between shadow-ios"
      >
        <button
          type="button"
          onClick={() => setActiveTab('dashboard')}
          className={`flex-1 min-w-0 min-h-[44px] flex flex-col items-center justify-center gap-0.5 py-1 px-1 rounded-2xl transition active:scale-95 ${
            activeTab === 'dashboard'
              ? 'text-royal-600 dark:text-royal-400 font-bold'
              : 'text-slate-500 dark:text-slate-400'
          }`}
        >
          <LayoutDashboard className="w-5 h-5 flex-shrink-0" />
          <span className="text-[10px] leading-tight truncate max-w-full">Home</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('notes')}
          className={`flex-1 min-w-0 min-h-[44px] flex flex-col items-center justify-center gap-0.5 py-1 px-1 rounded-2xl transition active:scale-95 relative ${
            activeTab === 'notes'
              ? 'text-royal-600 dark:text-royal-400 font-bold'
              : 'text-slate-500 dark:text-slate-400'
          }`}
        >
          <div className="relative">
            <BookOpen className="w-5 h-5 flex-shrink-0" />
            {isNotesLocked && (
              <Lock className="w-2.5 h-2.5 text-amber-500 absolute -top-1 -right-1.5" />
            )}
          </div>
          <span className="text-[10px] leading-tight truncate max-w-full">Notes</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('timetable')}
          className={`flex-1 min-w-0 min-h-[44px] flex flex-col items-center justify-center gap-0.5 py-1 px-1 rounded-2xl transition active:scale-95 ${
            activeTab === 'timetable'
              ? 'text-royal-600 dark:text-royal-400 font-bold'
              : 'text-slate-500 dark:text-slate-400'
          }`}
        >
          <Calendar className="w-5 h-5 flex-shrink-0" />
          <span className="text-[10px] leading-tight truncate max-w-full">Schedule</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('assignments')}
          className={`flex-1 min-w-0 min-h-[44px] flex flex-col items-center justify-center gap-0.5 py-1 px-1 rounded-2xl transition active:scale-95 ${
            activeTab === 'assignments'
              ? 'text-royal-600 dark:text-royal-400 font-bold'
              : 'text-slate-500 dark:text-slate-400'
          }`}
        >
          <FileCheck2 className="w-5 h-5 flex-shrink-0" />
          <span className="text-[10px] leading-tight truncate max-w-full">Tasks</span>
        </button>

        {isAdmin ? (
          <button
            type="button"
            onClick={() => setActiveTab('admin')}
            className={`flex-1 min-w-0 min-h-[44px] flex flex-col items-center justify-center gap-0.5 py-1 px-1 rounded-2xl transition active:scale-95 ${
              activeTab === 'admin'
                ? 'text-royal-600 dark:text-royal-400 font-bold'
                : 'text-slate-500 dark:text-slate-400'
            }`}
          >
            <Shield className="w-5 h-5 flex-shrink-0" />
            <span className="text-[10px] leading-tight truncate max-w-full">Admin</span>
          </button>
        ) : (
          <button
            type="button"
            onClick={() => setActiveTab('payment')}
            className={`flex-1 min-w-0 min-h-[44px] flex flex-col items-center justify-center gap-0.5 py-1 px-1 rounded-2xl transition active:scale-95 ${
              activeTab === 'payment'
                ? 'text-royal-600 dark:text-royal-400 font-bold'
                : 'text-slate-500 dark:text-slate-400'
            }`}
          >
            <CreditCard className="w-5 h-5 flex-shrink-0" />
            <span className="text-[10px] leading-tight truncate max-w-full">₦500 Dues</span>
          </button>
        )}
      </nav>
    </>
  );
};
