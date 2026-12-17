import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { useAuth } from '../../context/AuthContext';
import { useData } from '../../context/DataContext';
import { useTheme } from '../../context/ThemeContext';
import { ApiSync } from '../../lib/apiSync';
import { AnnouncementDetailModal, ModalNoticeData } from '../common/AnnouncementDetailModal';
import {
  Bell,
  Search,
  Bot,
  LogOut,
  User,
  Shield,
  GraduationCap,
  Sparkles,
  ChevronDown,
  CheckCheck,
  Sun,
  Moon,
  X,
} from 'lucide-react';

interface Props {
  activeTab: string;
  setActiveTab: (tab: string) => void;
  onOpenAi: () => void;
}

export const Navbar: React.FC<Props> = ({ setActiveTab, onOpenAi }) => {
  const { user, isAdmin, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const {
    notifications,
    unreadNotifsCount,
    markNotificationRead,
    markAllNotificationsRead,
    announcements,
    courses,
    notes,
    assignments,
  } = useData();

  const [showNotifications, setShowNotifications] = useState(false);
  const [selectedNotice, setSelectedNotice] = useState<ModalNoticeData | null>(null);
  const [showProfileMenu, setShowProfileMenu] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [showSearchResults, setShowSearchResults] = useState(false);

  useEffect(() => {
    if (!showNotifications) return;
    const savedScrollY = window.scrollY;
    const prevBodyOverflow = document.body.style.overflow;
    const prevHtmlOverflow = document.documentElement.style.overflow;
    document.documentElement.style.overflow = 'hidden';
    document.body.style.overflow = 'hidden';

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setShowNotifications(false);
    };
    window.addEventListener('keydown', onKeyDown);

    return () => {
      document.documentElement.style.overflow = prevHtmlOverflow;
      document.body.style.overflow = prevBodyOverflow;
      window.scrollTo(0, savedScrollY);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [showNotifications]);

  const filteredCourses = searchQuery.trim()
    ? courses.filter(
        (c) =>
          c.code.toLowerCase().includes(searchQuery.toLowerCase()) ||
          c.title.toLowerCase().includes(searchQuery.toLowerCase())
      )
    : [];

  const filteredNotes = searchQuery.trim()
    ? notes.filter(
        (n) =>
          n.courseCode.toLowerCase().includes(searchQuery.toLowerCase()) ||
          n.topic.toLowerCase().includes(searchQuery.toLowerCase())
      )
    : [];

  const filteredAssignments = searchQuery.trim()
    ? assignments.filter(
        (a) =>
          a.courseCode.toLowerCase().includes(searchQuery.toLowerCase()) ||
          a.title.toLowerCase().includes(searchQuery.toLowerCase())
      )
    : [];

  const hasResults = filteredCourses.length > 0 || filteredNotes.length > 0 || filteredAssignments.length > 0;
  const resolvedAvatar = ApiSync.getAuthorizedFileUrl(user?.avatarUrl) || user?.avatarUrl;

  return (
    <header className="sticky top-0 z-40 pt-safe bg-navy-900/90 dark:bg-navy-950/90 backdrop-blur-xl border-b border-white/10 text-white shadow-sm">
      <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-2 sm:gap-3">
        {/* Brand Identity */}
        <button
          type="button"
          onClick={() => setActiveTab('dashboard')}
          className="flex items-center gap-2 sm:gap-3 group min-w-0 flex-shrink text-left min-h-[44px] active:scale-[0.98] transition"
        >
          <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl sm:rounded-2xl bg-gradient-to-br from-royal-500 to-royal-700 p-1.5 flex items-center justify-center border border-white/20 shadow-glow flex-shrink-0">
            <GraduationCap className="w-5 h-5 text-white" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 min-w-0">
              <span className="font-extrabold tracking-tight text-white text-sm sm:text-lg truncate">
                UNICAL CS HUB
              </span>
              <span className="hidden min-[360px]:inline-flex text-[10px] font-bold px-2 py-0.5 rounded-full bg-white/15 text-royal-200 border border-white/15 uppercase flex-shrink-0">
                100L
              </span>
            </div>
            <p className="text-[11px] text-slate-300 hidden sm:block truncate">
              Department of Computer Science
            </p>
          </div>
        </button>

        {/* iOS Spotlight-style Search Bar */}
        <div className="flex-1 max-w-md relative hidden md:block">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setShowSearchResults(true);
              }}
              onFocus={() => setShowSearchResults(true)}
              onBlur={() => setTimeout(() => setShowSearchResults(false), 180)}
              placeholder="Search courses, notes, assignments..."
              className="w-full h-10 bg-white/10 hover:bg-white/15 focus:bg-navy-950/90 border border-white/10 rounded-2xl pl-10 pr-4 text-xs text-white placeholder-slate-300/80 focus:outline-none focus:ring-2 focus:ring-royal-400 transition"
            />
          </div>

          {showSearchResults && searchQuery.trim() && (
            <div className="absolute left-0 right-0 top-full mt-2 bg-white dark:bg-navy-900 rounded-3xl shadow-2xl border border-slate-200/80 dark:border-navy-800 text-slate-800 dark:text-slate-100 p-2.5 z-50 max-h-80 overflow-y-auto animate-fade-in">
              {!hasResults ? (
                <div className="p-4 text-xs text-slate-500 dark:text-slate-400 text-center">
                  No matching courses, notes, or assignments found.
                </div>
              ) : (
                <div className="space-y-2 text-xs">
                  {filteredCourses.length > 0 && (
                    <div>
                      <div className="font-bold text-[10px] uppercase tracking-wider text-slate-400 px-2.5 py-1">
                        Courses
                      </div>
                      {filteredCourses.map((c) => (
                        <button
                          key={c.code}
                          type="button"
                          onClick={() => {
                            setActiveTab('notes');
                            setShowSearchResults(false);
                            setSearchQuery('');
                          }}
                          className="w-full px-3 py-2 hover:bg-slate-100 dark:hover:bg-navy-800 rounded-xl cursor-pointer flex items-center justify-between text-left"
                        >
                          <span className="font-semibold text-navy-900 dark:text-white">{c.code}</span>
                          <span className="text-slate-500 dark:text-slate-400 truncate ml-2">{c.title}</span>
                        </button>
                      ))}
                    </div>
                  )}

                  {filteredNotes.length > 0 && (
                    <div>
                      <div className="font-bold text-[10px] uppercase tracking-wider text-slate-400 px-2.5 py-1">
                        Lecture Notes
                      </div>
                      {filteredNotes.map((n) => (
                        <button
                          key={n.id}
                          type="button"
                          onClick={() => {
                            setActiveTab('notes');
                            setShowSearchResults(false);
                            setSearchQuery('');
                          }}
                          className="w-full px-3 py-2 hover:bg-slate-100 dark:hover:bg-navy-800 rounded-xl cursor-pointer flex items-center justify-between text-left"
                        >
                          <span className="font-medium text-slate-900 dark:text-white truncate">
                            {n.courseCode}: {n.topic}
                          </span>
                          <span className="text-[10px] text-royal-600 dark:text-royal-400 font-semibold ml-2">
                            Lec {n.lectureNumber}
                          </span>
                        </button>
                      ))}
                    </div>
                  )}

                  {filteredAssignments.length > 0 && (
                    <div>
                      <div className="font-bold text-[10px] uppercase tracking-wider text-slate-400 px-2.5 py-1">
                        Assignments
                      </div>
                      {filteredAssignments.map((a) => (
                        <button
                          key={a.id}
                          type="button"
                          onClick={() => {
                            setActiveTab('assignments');
                            setShowSearchResults(false);
                            setSearchQuery('');
                          }}
                          className="w-full px-3 py-2 hover:bg-slate-100 dark:hover:bg-navy-800 rounded-xl cursor-pointer flex items-center justify-between text-left"
                        >
                          <span className="font-medium text-slate-900 dark:text-white truncate">
                            {a.courseCode}: {a.title}
                          </span>
                          <span className="text-[10px] text-amber-600 dark:text-amber-400 font-semibold ml-2">
                            Task
                          </span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Right Controls */}
        <div className="flex items-center gap-1 sm:gap-2 flex-shrink-0">
          {isAdmin && (
            <button
              type="button"
              onClick={onOpenAi}
              className="min-h-[40px] inline-flex items-center gap-1.5 px-2.5 sm:px-3.5 py-1.5 rounded-full bg-gradient-to-r from-royal-600 to-royal-500 hover:from-royal-500 hover:to-royal-400 text-white text-xs font-semibold shadow-glow transition active:scale-[0.97]"
            >
              <Bot className="w-4 h-4 text-white" />
              <span className="hidden sm:inline">AI Copilot</span>
              <Sparkles className="w-3 h-3 text-amber-300" />
            </button>
          )}

          <button
            type="button"
            onClick={toggleTheme}
            className="w-10 h-10 rounded-full flex items-center justify-center text-slate-200 hover:text-white hover:bg-white/10 transition active:scale-95"
            title={theme === 'dark' ? 'Switch to Light Theme' : 'Switch to Dark Theme'}
            aria-label="Toggle theme"
          >
            {theme === 'dark' ? (
              <Sun className="w-5 h-5 text-amber-400" />
            ) : (
              <Moon className="w-5 h-5 text-royal-200" />
            )}
          </button>

          {/* Notifications Popover */}
          <div className="relative">
            <button
              type="button"
              onClick={() => {
                setShowNotifications(!showNotifications);
                setShowProfileMenu(false);
              }}
              className="w-10 h-10 rounded-full flex items-center justify-center text-slate-200 hover:text-white hover:bg-white/10 transition relative active:scale-95"
              aria-label="Notifications"
            >
              <Bell className="w-5 h-5" />
              {unreadNotifsCount > 0 && (
                <span className="absolute top-1.5 right-1.5 w-4 h-4 rounded-full bg-rose-500 text-white text-[10px] font-bold flex items-center justify-center ring-2 ring-navy-900">
                  {unreadNotifsCount}
                </span>
              )}
            </button>

            {showNotifications && typeof document !== 'undefined' && createPortal(
              <div
                className="fixed inset-0 z-50 flex items-center justify-center p-4 pt-safe pb-safe bg-navy-950/75 backdrop-blur-sm animate-fade-in"
                role="dialog"
                aria-modal="true"
                aria-label="Notifications"
                onClick={(e) => {
                  if (e.target === e.currentTarget) setShowNotifications(false);
                }}
              >
                <div className="w-full max-w-md max-h-[calc(100dvh-2.5rem)] sm:max-h-[82dvh] bg-white dark:bg-[#0F1D32] rounded-2xl shadow-2xl border border-slate-200/80 dark:border-white/10 text-slate-800 dark:text-slate-100 flex flex-col overflow-hidden">
                  <div className="bg-navy-900 dark:bg-[#091322] text-white px-4 py-3.5 flex items-center justify-between gap-2 border-b border-white/10 flex-shrink-0">
                    <div className="flex items-center gap-2">
                      <Bell className="w-4 h-4 text-royal-400" />
                      <span className="font-semibold text-xs sm:text-sm">Notifications</span>
                      <span className="text-[10px] bg-royal-600 px-2 py-0.5 rounded-full font-bold">
                        {unreadNotifsCount} new
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      {unreadNotifsCount > 0 && (
                        <button
                          type="button"
                          onClick={markAllNotificationsRead}
                          className="text-[11px] text-royal-300 hover:text-white flex items-center gap-1 transition"
                        >
                          <CheckCheck className="w-3.5 h-3.5" />
                          <span>Mark read</span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => setShowNotifications(false)}
                        aria-label="Close notifications"
                        className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 text-slate-200 hover:text-white flex items-center justify-center transition"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  <div className="flex-1 overflow-y-auto divide-y divide-slate-100 dark:divide-white/10">
                    {notifications.length === 0 ? (
                      <div className="p-8 text-center text-xs text-slate-400">
                        You're all caught up.
                      </div>
                    ) : (
                      notifications.map((n) => (
                        <button
                          key={n.id}
                          type="button"
                          onClick={() => {
                            markNotificationRead(n.id);
                            setShowNotifications(false);
                            const matchedAnn = announcements.find(
                              (a) =>
                                a.title.trim().toLowerCase() === n.title.trim().toLowerCase() ||
                                n.title.toLowerCase().includes(a.title.trim().toLowerCase())
                            );
                            if (matchedAnn) {
                              setSelectedNotice({
                                id: matchedAnn.id,
                                title: matchedAnn.title,
                                content: matchedAnn.content,
                                priority: matchedAnn.priority,
                                targetLevel: matchedAnn.targetLevel,
                                authorName: matchedAnn.authorName,
                                createdAt: matchedAnn.createdAt,
                              });
                            } else {
                              setSelectedNotice({
                                id: n.id,
                                title: n.title,
                                content: n.message,
                                priority: n.type === 'system' ? 'URGENT' : 'NORMAL',
                                authorName: 'LEGEND',
                                createdAt: n.createdAt,
                                link: n.link,
                              });
                            }
                          }}
                          className={`w-full p-3.5 text-left text-xs hover:bg-slate-50 dark:hover:bg-[#162742] transition block ${
                            !n.isRead ? 'bg-royal-50/50 dark:bg-royal-950/30' : ''
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2 mb-0.5">
                            <span className="font-semibold text-slate-900 dark:text-white">{n.title}</span>
                            <span className="text-[10px] text-slate-400 flex-shrink-0">
                              {new Date(n.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                            </span>
                          </div>
                          <p className="text-slate-600 dark:text-slate-400 line-clamp-2">{n.message}</p>
                        </button>
                      ))
                    )}
                  </div>
                </div>
              </div>,
              document.body
            )}
          </div>

          {/* Profile Popover */}
          <div className="relative">
            <button
              type="button"
              onClick={() => {
                setShowProfileMenu(!showProfileMenu);
                setShowNotifications(false);
              }}
              className="flex items-center gap-2 p-1 rounded-full hover:bg-white/10 transition min-h-[40px]"
            >
              <div className="w-8 h-8 rounded-full bg-royal-600 flex items-center justify-center text-white font-bold text-xs uppercase overflow-hidden border border-white/25">
                {resolvedAvatar ? (
                  <img src={resolvedAvatar} alt={user?.fullName} className="w-full h-full object-cover" />
                ) : (
                  user?.fullName?.charAt(0) || 'U'
                )}
              </div>
              <ChevronDown className="w-3.5 h-3.5 text-slate-300 hidden sm:block pr-0.5" />
            </button>

            {showProfileMenu && (
              <div className="absolute right-0 top-full mt-2 w-64 max-w-[calc(100vw-1.5rem)] bg-white dark:bg-navy-900 rounded-3xl shadow-2xl border border-slate-200/80 dark:border-navy-800 text-slate-800 dark:text-slate-100 z-50 overflow-hidden py-1.5 animate-fade-in">
                <div className="px-4 py-3 border-b border-slate-100 dark:border-navy-800">
                  <p className="text-xs font-bold text-navy-950 dark:text-white truncate">{user?.fullName}</p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">{user?.email}</p>
                  <div className="flex items-center gap-2 mt-2">
                    <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-navy-100 dark:bg-navy-800 text-navy-800 dark:text-slate-200 font-mono">
                      {user?.matricNumber}
                    </span>
                    <span
                      className={`text-[10px] font-bold px-2 py-0.5 rounded-full uppercase ${
                        user?.role === 'admin'
                          ? 'bg-royal-100 text-royal-800 dark:bg-royal-900 dark:text-royal-200'
                          : 'bg-slate-100 text-slate-700 dark:bg-navy-800 dark:text-slate-300'
                      }`}
                    >
                      {user?.role}
                    </span>
                  </div>
                </div>

                <div className="p-1.5 text-xs space-y-0.5">
                  <button
                    type="button"
                    onClick={() => {
                      setActiveTab('profile');
                      setShowProfileMenu(false);
                    }}
                    className="w-full px-3 py-2.5 rounded-xl text-left hover:bg-slate-100 dark:hover:bg-navy-800 flex items-center gap-2.5 text-slate-700 dark:text-slate-200"
                  >
                    <User className="w-4 h-4 text-slate-400" />
                    <span>My Profile & Security</span>
                  </button>

                  <button
                    type="button"
                    onClick={toggleTheme}
                    className="w-full px-3 py-2.5 rounded-xl text-left hover:bg-slate-100 dark:hover:bg-navy-800 flex items-center justify-between text-slate-700 dark:text-slate-200"
                  >
                    <div className="flex items-center gap-2.5">
                      {theme === 'dark' ? (
                        <Sun className="w-4 h-4 text-amber-500" />
                      ) : (
                        <Moon className="w-4 h-4 text-royal-600" />
                      )}
                      <span>Appearance</span>
                    </div>
                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-300 bg-slate-100 dark:bg-navy-800 px-2 py-0.5 rounded-full">
                      {theme === 'dark' ? 'Dark' : 'Light'}
                    </span>
                  </button>

                  {isAdmin && (
                    <button
                      type="button"
                      onClick={() => {
                        setActiveTab('admin');
                        setShowProfileMenu(false);
                      }}
                      className="w-full px-3 py-2.5 rounded-xl text-left hover:bg-royal-50 dark:hover:bg-royal-950/50 flex items-center gap-2.5 text-royal-700 dark:text-royal-400 font-semibold"
                    >
                      <Shield className="w-4 h-4" />
                      <span>Admin Control Center</span>
                    </button>
                  )}

                  <div className="border-t border-slate-100 dark:border-navy-800 my-1 pt-1">
                    <button
                      type="button"
                      onClick={() => {
                        logout();
                        setShowProfileMenu(false);
                      }}
                      className="w-full px-3 py-2.5 rounded-xl text-left hover:bg-rose-50 dark:hover:bg-rose-950/40 flex items-center gap-2.5 text-rose-600 dark:text-rose-400 font-semibold"
                    >
                      <LogOut className="w-4 h-4" />
                      <span>Sign Out</span>
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      <AnnouncementDetailModal
        notice={selectedNotice}
        onClose={() => setSelectedNotice(null)}
        onNavigateLink={(link) => {
          const tab = link.replace('/', '').split('/')[0];
          if (tab) setActiveTab(tab);
        }}
      />
    </header>
  );
};
