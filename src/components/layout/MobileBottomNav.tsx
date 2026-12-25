import React, { useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import { IosModalSheet } from '../ui/IosPrimitives';
import {
  LayoutDashboard,
  BookOpen,
  Calendar,
  FileCheck2,
  Shield,
  Bot,
  CreditCard,
  Lock,
  LayoutGrid,
  Calculator,
  MapPin,
  HelpCircle,
  User,
  ChevronRight,
  Code2,
} from 'lucide-react';

interface Props {
  activeTab: string;
  setActiveTab: (tab: string) => void;
  onOpenAi: () => void;
}

export const MobileBottomNav: React.FC<Props> = ({ activeTab, setActiveTab, onOpenAi }) => {
  const { user, isAdmin } = useAuth();
  const [moreOpen, setMoreOpen] = useState(false);
  const isNotesLocked = user?.role === 'student' && user?.paymentStatus !== 'APPROVED';
  const secondaryTabs = ['gpa', 'venues', 'payment', 'complaints', 'profile', 'creator', 'admin'];
  const isMoreActive = secondaryTabs.includes(activeTab);

  const navigateFromSheet = (tab: string) => {
    setMoreOpen(false);
    setActiveTab(tab);
  };

  const moreItems = [
    { id: 'gpa', label: 'GPA Calculator', desc: 'Project your 100L semester GPA', icon: Calculator },
    { id: 'venues', label: 'Lecture Venues', desc: 'Halls, labs & relocation notices', icon: MapPin },
    { id: 'payment', label: '₦1,000 Dues & Access', desc: 'Submit or check OPay verification', icon: CreditCard },
    { id: 'complaints', label: 'Helpdesk & Tickets', desc: 'Report issues or ask the Course Rep', icon: HelpCircle },
    { id: 'profile', label: 'Settings & Profile', desc: 'Matric number, avatar & theme', icon: User },
    { id: 'creator', label: 'About the Creator', desc: 'Meet LEGEND, builder of UNICAL CS HUB', icon: Code2 },
  ];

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
          className={`flex-1 min-w-0 min-h-[44px] flex flex-col items-center justify-center gap-0.5 py-1 px-1 rounded-xl transition active:scale-95 ${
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
          className={`flex-1 min-w-0 min-h-[44px] flex flex-col items-center justify-center gap-0.5 py-1 px-1 rounded-xl transition active:scale-95 relative ${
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
          className={`flex-1 min-w-0 min-h-[44px] flex flex-col items-center justify-center gap-0.5 py-1 px-1 rounded-xl transition active:scale-95 ${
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
          className={`flex-1 min-w-0 min-h-[44px] flex flex-col items-center justify-center gap-0.5 py-1 px-1 rounded-xl transition active:scale-95 ${
            activeTab === 'assignments'
              ? 'text-royal-600 dark:text-royal-400 font-bold'
              : 'text-slate-500 dark:text-slate-400'
          }`}
        >
          <FileCheck2 className="w-5 h-5 flex-shrink-0" />
          <span className="text-[10px] leading-tight truncate max-w-full">Tasks</span>
        </button>

        <button
          type="button"
          onClick={() => setMoreOpen(true)}
          className={`flex-1 min-w-0 min-h-[44px] flex flex-col items-center justify-center gap-0.5 py-1 px-1 rounded-xl transition active:scale-95 ${
            isMoreActive
              ? 'text-royal-600 dark:text-royal-400 font-bold'
              : 'text-slate-500 dark:text-slate-400'
          }`}
        >
          <LayoutGrid className="w-5 h-5 flex-shrink-0" />
          <span className="text-[10px] leading-tight truncate max-w-full">More</span>
        </button>
      </nav>

      {/* Mobile "More" Secondary Tools Sheet */}
      <IosModalSheet
        isOpen={moreOpen}
        onClose={() => setMoreOpen(false)}
        title="Portal Tools & Settings"
        subtitle="Quick access to all 100 Level sections"
        icon={<LayoutGrid className="w-4 h-4" />}
        maxWidth="max-w-md"
      >
        <div className="space-y-2 text-xs">
          {isAdmin && (
            <button
              type="button"
              onClick={() => navigateFromSheet('admin')}
              className={`w-full p-3.5 rounded-2xl border flex items-center justify-between gap-3 text-left transition ios-press ${
                activeTab === 'admin'
                  ? 'bg-royal-600 text-white border-royal-600'
                  : 'bg-royal-50 dark:bg-royal-950/60 border-royal-200 dark:border-royal-800/60 text-royal-900 dark:text-royal-100'
              }`}
            >
              <div className="flex items-center gap-3 min-w-0">
                <Shield className="w-5 h-5 flex-shrink-0" />
                <div className="min-w-0">
                  <div className="font-bold">Admin Control Console</div>
                  <div className="text-[11px] opacity-80 truncate">Manage payments, notes, students & notices</div>
                </div>
              </div>
              <ChevronRight className="w-4 h-4 flex-shrink-0 opacity-75" />
            </button>
          )}

          {moreItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => navigateFromSheet(item.id)}
                className={`w-full p-3.5 rounded-2xl border flex items-center justify-between gap-3 text-left transition ios-press ${
                  active
                    ? 'bg-royal-600 text-white border-royal-600'
                    : 'bg-slate-50/90 dark:bg-[#162742] border-slate-200/75 dark:border-white/10 text-slate-900 dark:text-white'
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <Icon className={`w-5 h-5 flex-shrink-0 ${active ? 'text-white' : 'text-royal-600 dark:text-royal-400'}`} />
                  <div className="min-w-0">
                    <div className="font-bold">{item.label}</div>
                    <div className={`text-[11px] truncate ${active ? 'text-white/80' : 'text-slate-500 dark:text-slate-400'}`}>
                      {item.desc}
                    </div>
                  </div>
                </div>
                <ChevronRight className="w-4 h-4 flex-shrink-0 opacity-60" />
              </button>
            );
          })}
        </div>
      </IosModalSheet>
    </>
  );
};
