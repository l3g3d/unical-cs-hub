import React from 'react';
import { useAuth } from '../../context/AuthContext';
import {
  LayoutDashboard,
  BookOpen,
  Calendar,
  MapPin,
  FileCheck2,
  CreditCard,
  HelpCircle,
  Shield,
  Bot,
  User,
  Lock,
  Calculator,
  Code2,
} from 'lucide-react';

interface Props {
  activeTab: string;
  setActiveTab: (tab: string) => void;
  onOpenAi: () => void;
}

export const Sidebar: React.FC<Props> = ({ activeTab, setActiveTab, onOpenAi }) => {
  const { user, isAdmin } = useAuth();
  const isNotesLocked = user?.role === 'student' && user?.paymentStatus !== 'APPROVED';

  const navItems = [
    { id: 'dashboard', label: 'Overview', icon: LayoutDashboard },
    {
      id: 'notes',
      label: 'Course Notes',
      icon: BookOpen,
      badge: isNotesLocked ? <Lock className="w-3.5 h-3.5 text-amber-500" /> : null,
    },
    { id: 'timetable', label: 'Weekly Schedule', icon: Calendar },
    { id: 'venues', label: 'Lecture Venues', icon: MapPin },
    { id: 'assignments', label: 'Assignments', icon: FileCheck2 },
    { id: 'gpa', label: 'GPA Calculator', icon: Calculator },
    { id: 'payment', label: '₦1,000 Dues', icon: CreditCard },
    { id: 'complaints', label: 'Helpdesk', icon: HelpCircle },
    { id: 'profile', label: 'Settings & Profile', icon: User },
    { id: 'creator', label: 'About the Creator', icon: Code2 },
  ];

  return (
    <aside className="hidden md:flex flex-col md:w-56 lg:w-64 flex-shrink-0 bg-white/80 dark:bg-navy-900/75 backdrop-blur-xl text-slate-700 dark:text-slate-300 border-r border-slate-200/80 dark:border-navy-800 h-[calc(100vh-4rem)] sticky top-16 select-none">
      {/* iOS Sidebar Session Pill */}
      <div className="p-4 border-b border-slate-200/70 dark:border-navy-800">
        <div className="rounded-2xl bg-slate-100/90 dark:bg-navy-950/80 p-3 border border-slate-200/70 dark:border-navy-800">
          <div className="text-[10px] uppercase tracking-wider font-bold text-royal-600 dark:text-royal-400">
            Session 2026 / 2027
          </div>
          <div className="text-xs text-navy-950 dark:text-white font-bold mt-0.5">
            100 Level • First Semester
          </div>
        </div>
      </div>

      {/* Navigation List */}
      <nav className="flex-1 px-3 py-3 space-y-1 overflow-y-auto">
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveTab(item.id)}
              className={`w-full min-h-[42px] flex items-center justify-between px-3.5 py-2 rounded-2xl text-xs font-semibold transition active:scale-[0.98] ${
                isActive
                  ? 'bg-royal-600 text-white shadow-glow'
                  : 'text-slate-600 dark:text-slate-300 hover:text-navy-950 dark:hover:text-white hover:bg-slate-100/80 dark:hover:bg-navy-800/70'
              }`}
            >
              <div className="flex items-center gap-3">
                <Icon className={`w-4 h-4 ${isActive ? 'text-white' : 'text-slate-400 dark:text-slate-400'}`} />
                <span>{item.label}</span>
              </div>
              {item.badge}
            </button>
          );
        })}

        {isAdmin && (
          <div className="pt-4 mt-4 border-t border-slate-200/70 dark:border-navy-800 space-y-1.5">
            <div className="px-3.5 pb-1 text-[10px] uppercase font-bold tracking-wider text-slate-400 dark:text-royal-400">
              Super Admin
            </div>
            <button
              type="button"
              onClick={() => setActiveTab('admin')}
              className={`w-full min-h-[42px] flex items-center gap-3 px-3.5 py-2 rounded-2xl text-xs font-semibold transition active:scale-[0.98] ${
                activeTab === 'admin'
                  ? 'bg-navy-900 dark:bg-royal-600 text-white shadow-ios'
                  : 'text-royal-700 dark:text-royal-300 hover:bg-royal-50 dark:hover:bg-navy-800/70'
              }`}
            >
              <Shield className="w-4 h-4" />
              <span>Admin Control Hub</span>
            </button>

            <button
              type="button"
              onClick={onOpenAi}
              className="w-full min-h-[42px] flex items-center justify-between px-3.5 py-2 rounded-2xl text-xs font-semibold bg-royal-50/90 dark:bg-royal-950/60 hover:bg-royal-100 dark:hover:bg-royal-900/60 text-royal-800 dark:text-royal-200 border border-royal-200/80 dark:border-royal-800/60 transition active:scale-[0.98]"
            >
              <div className="flex items-center gap-2.5">
                <Bot className="w-4 h-4 text-royal-600 dark:text-royal-400" />
                <span>AI Copilot</span>
              </div>
              <span className="text-[9px] bg-royal-600 text-white px-2 py-0.5 rounded-full font-bold">
                Live
              </span>
            </button>
          </div>
        )}
      </nav>

      {/* Server Health Footnote */}
      <div className="p-4 border-t border-slate-200/70 dark:border-navy-800 text-xs">
        <div className="flex items-center gap-2 px-2">
          <div className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
          <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Central Sync Active</span>
        </div>
      </div>
    </aside>
  );
};
