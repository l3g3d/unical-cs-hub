import React, { Suspense, lazy, useState, useEffect } from 'react';
import { AuthProvider, useAuth } from './context/AuthContext';
import { DataProvider, useData } from './context/DataContext';
import { ThemeProvider } from './context/ThemeContext';
import { UnreadAnnouncementsModal } from './components/common/UnreadAnnouncementsModal';

import { Navbar } from './components/layout/Navbar';
import { Sidebar } from './components/layout/Sidebar';
import { MobileBottomNav } from './components/layout/MobileBottomNav';
import { Footer } from './components/layout/Footer';

import { LandingPage } from './pages/LandingPage';
import { LoginPage } from './pages/LoginPage';
import { RegisterPage } from './pages/RegisterPage';
import { VerifyOtpPage } from './pages/VerifyOtpPage';
import { ForgotPasswordPage } from './pages/ForgotPasswordPage';
import { ShieldAlert, MailWarning, LogOut, GraduationCap } from 'lucide-react';

const AiAssistantModal = lazy(() =>
  import('./components/ai/AiAssistantModal').then((m) => ({ default: m.AiAssistantModal }))
);
const StudentDashboard = lazy(() =>
  import('./pages/StudentDashboard').then((m) => ({ default: m.StudentDashboard }))
);
const CourseNotesPage = lazy(() =>
  import('./pages/CourseNotesPage').then((m) => ({ default: m.CourseNotesPage }))
);
const TimetablePage = lazy(() =>
  import('./pages/TimetablePage').then((m) => ({ default: m.TimetablePage }))
);
const VenuesPage = lazy(() =>
  import('./pages/VenuesPage').then((m) => ({ default: m.VenuesPage }))
);
const AssignmentsPage = lazy(() =>
  import('./pages/AssignmentsPage').then((m) => ({ default: m.AssignmentsPage }))
);
const ComplaintsPage = lazy(() =>
  import('./pages/ComplaintsPage').then((m) => ({ default: m.ComplaintsPage }))
);
const PaymentPage = lazy(() =>
  import('./pages/PaymentPage').then((m) => ({ default: m.PaymentPage }))
);
const ProfilePage = lazy(() =>
  import('./pages/ProfilePage').then((m) => ({ default: m.ProfilePage }))
);
const GpaCalculatorPage = lazy(() =>
  import('./pages/GpaCalculatorPage').then((m) => ({ default: m.GpaCalculatorPage }))
);
const AdminDashboardPage = lazy(() =>
  import('./pages/AdminDashboardPage').then((m) => ({ default: m.AdminDashboardPage }))
);
const AboutCreatorPage = lazy(() =>
  import('./pages/AboutCreatorPage').then((m) => ({ default: m.AboutCreatorPage }))
);

const AppContent: React.FC = () => {
  const { user, isAdmin, isSuperAdmin, isLoading, sessionNotice, logout } = useAuth();
  const { unreadAnnouncements, hasSyncedAuthenticated, markAnnouncementRead, markAllAnnouncementsRead } = useData();
  const [entryGateClearedUserId, setEntryGateClearedUserId] = useState<string | null>(null);
  const [syncReadyFallback, setSyncReadyFallback] = useState(false);

  useEffect(() => {
    if (!user && sessionNotice) {
      setAuthView('login');
    }
  }, [user, sessionNotice]);

  useEffect(() => {
    if (!user) {
      setEntryGateClearedUserId(null);
      setSyncReadyFallback(false);
      return;
    }
    const timer = setTimeout(() => setSyncReadyFallback(true), 1800);
    return () => clearTimeout(timer);
  }, [user?.id]);

  useEffect(() => {
    if (user && hasSyncedAuthenticated && unreadAnnouncements.length === 0) {
      setEntryGateClearedUserId(user.id);
    }
  }, [user?.id, hasSyncedAuthenticated, unreadAnnouncements.length]);

  const readyToCheckAnnouncements = hasSyncedAuthenticated || syncReadyFallback;
  const isEntryGateCleared = Boolean(user && entryGateClearedUserId === user.id);
  const shouldShowUnreadAnnouncements =
    Boolean(user && (isAdmin || user.isEmailVerified)) &&
    readyToCheckAnnouncements &&
    unreadAnnouncements.length > 0 &&
    (!isAdmin || !isEntryGateCleared);

  // Helper to extract tab and optional param from URL hash
  const getRouteFromHash = (): { tab: string; param?: string } => {
    try {
      const raw = window.location.hash.replace(/^#\/?/, '').trim();
      if (!raw) return { tab: '' };
      const parts = raw.split('/');
      const tab = parts[0];
      const param = parts[1];
      const validTabs = ['dashboard', 'notes', 'timetable', 'venues', 'assignments', 'gpa', 'payment', 'complaints', 'profile', 'creator', 'admin'];
      if (validTabs.includes(tab)) {
        return { tab, param };
      }
    } catch {}
    return { tab: '' };
  };

  // Navigation tab state with localStorage persistence across browser refreshes & URL hash routing
  const [activeTab, setActiveTab] = useState<string>(() => {
    const fromHash = getRouteFromHash().tab;
    if (fromHash) return fromHash;
    try {
      const saved = localStorage.getItem('unical_hub_active_tab');
      const validTabs = ['dashboard', 'notes', 'timetable', 'venues', 'assignments', 'gpa', 'payment', 'complaints', 'profile', 'creator', 'admin'];
      if (saved && validTabs.includes(saved)) {
        return saved;
      }
    } catch {}
    return 'dashboard';
  });

  const [selectedCourseParam, setSelectedCourseParam] = useState<string | undefined>(() => {
    const fromHashParam = getRouteFromHash().param;
    if (fromHashParam) return fromHashParam;
    try {
      return localStorage.getItem('unical_hub_selected_course') || undefined;
    } catch {}
    return undefined;
  });

  // Micro-loading state simulating page transition to separate sub-page/sub-domain
  const [isNavigating, setIsNavigating] = useState(false);
  const [navigatingSection, setNavigatingSection] = useState<string>('');

  const triggerNavigation = (targetTab: string, extraParam?: string) => {
    if (targetTab === activeTab && (!extraParam || extraParam === selectedCourseParam)) {
      return;
    }
    setNavigatingSection(targetTab);
    setIsNavigating(true);

    if (extraParam) {
      setSelectedCourseParam(extraParam);
    } else if (targetTab !== 'notes') {
      setSelectedCourseParam(undefined);
    }

    setActiveTab(targetTab);
    try {
      window.location.hash = `#/${targetTab}${extraParam ? `/${extraParam}` : ''}`;
    } catch {}
    window.scrollTo({ top: 0, behavior: 'smooth' });

    setTimeout(() => {
      setIsNavigating(false);
    }, 220);
  };

  // Sync back/forward button clicks from browser history
  useEffect(() => {
    const handleHashChange = () => {
      const route = getRouteFromHash();
      if (route.tab && route.tab !== activeTab) {
        setNavigatingSection(route.tab);
        setIsNavigating(true);
        setActiveTab(route.tab);
        if (route.param) setSelectedCourseParam(route.param);
        setTimeout(() => setIsNavigating(false), 220);
      }
    };
    window.addEventListener('hashchange', handleHashChange);
    return () => window.removeEventListener('hashchange', handleHashChange);
  }, [activeTab]);

  // Keep active tab persisted in localStorage and in URL hash
  useEffect(() => {
    try {
      if (activeTab) {
        localStorage.setItem('unical_hub_active_tab', activeTab);
        const expected = `#/${activeTab}${selectedCourseParam ? `/${selectedCourseParam}` : ''}`;
        if (window.location.hash !== expected) {
          window.location.hash = expected;
        }
      }
    } catch {}
  }, [activeTab, selectedCourseParam]);

  // Keep selected course persisted
  useEffect(() => {
    try {
      if (selectedCourseParam) {
        localStorage.setItem('unical_hub_selected_course', selectedCourseParam);
      } else {
        localStorage.removeItem('unical_hub_selected_course');
      }
    } catch {}
  }, [selectedCourseParam]);

  // Unauthenticated flow view with sessionStorage + localStorage persistence for verify_otp resume
  const [authView, setAuthView] = useState<'landing' | 'login' | 'register' | 'verify_otp' | 'forgot_password' | 'creator'>(() => {
    try {
      const saved =
        sessionStorage.getItem('unical_hub_auth_view') ||
        localStorage.getItem('unical_hub_auth_view');
      if (saved && ['landing', 'login', 'register', 'verify_otp', 'forgot_password', 'creator'].includes(saved)) {
        return saved as any;
      }
    } catch {}
    return 'landing';
  });

  // OTP flow state with sessionStorage + localStorage fallback persistence
  const [pendingEmail, setPendingEmail] = useState(() => {
    try {
      return (
        sessionStorage.getItem('unical_hub_pending_email') ||
        localStorage.getItem('unical_hub_pending_email') ||
        ''
      );
    } catch {}
    return '';
  });

  const [pendingPassword, setPendingPassword] = useState(() => {
    try {
      return sessionStorage.getItem('unical_hub_pending_password') || '';
    } catch {}
    return '';
  });

  const updateAuthView = (view: 'landing' | 'login' | 'register' | 'verify_otp' | 'forgot_password' | 'creator') => {
    setAuthView(view);
    try {
      sessionStorage.setItem('unical_hub_auth_view', view);
      if (view === 'verify_otp') {
        localStorage.setItem('unical_hub_auth_view', view);
      } else {
        localStorage.removeItem('unical_hub_auth_view');
      }
    } catch {}
  };

  const handleOtpSent = (email: string, pass: string) => {
    setPendingEmail(email);
    setPendingPassword(pass);
    try {
      sessionStorage.setItem('unical_hub_pending_email', email);
      sessionStorage.setItem('unical_hub_pending_password', pass);
      sessionStorage.setItem('unical_hub_auth_view', 'verify_otp');
      localStorage.setItem('unical_hub_pending_email', email);
      localStorage.setItem('unical_hub_auth_view', 'verify_otp');
    } catch {}
    setAuthView('verify_otp');
  };

  const clearPendingAuth = () => {
    setPendingEmail('');
    setPendingPassword('');
    try {
      sessionStorage.removeItem('unical_hub_pending_email');
      sessionStorage.removeItem('unical_hub_pending_password');
      sessionStorage.removeItem('unical_hub_auth_view');
      localStorage.removeItem('unical_hub_pending_email');
      localStorage.removeItem('unical_hub_auth_view');
    } catch {}
  };

  // AI Assistant Modal State
  const [isAiModalOpen, setIsAiModalOpen] = useState(false);

  if (isLoading) {
    return (
      <div className="min-h-screen bg-[#F2F2F7] dark:bg-navy-950 flex flex-col items-center justify-center text-slate-900 dark:text-white px-6">
        <div className="w-16 h-16 rounded-[22px] bg-gradient-to-br from-navy-900 to-royal-700 text-white flex items-center justify-center shadow-ios mb-5">
          <GraduationCap className="w-8 h-8" />
        </div>
        <div className="w-6 h-6 border-2 border-royal-600/30 border-t-royal-600 rounded-full animate-spin mb-3" />
        <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 tracking-wide">
          Loading UNICAL CS HUB…
        </p>
      </div>
    );
  }

  // Not logged in: Show auth flows
  if (!user) {
    if (authView === 'login') {
      return (
        <LoginPage
          onRegisterClick={() => updateAuthView('register')}
          onForgotPasswordClick={() => updateAuthView('forgot_password')}
          onBackToHome={() => updateAuthView('landing')}
          onLoginSuccess={() => {
            clearPendingAuth();
            setActiveTab('dashboard');
          }}
        />
      );
    }

    if (authView === 'register') {
      return (
        <RegisterPage
          onLoginClick={() => updateAuthView('login')}
          onBackToHome={() => updateAuthView('landing')}
          onOtpSent={handleOtpSent}
        />
      );
    }

    if (authView === 'verify_otp') {
      return (
        <VerifyOtpPage
          email={pendingEmail}
          password={pendingPassword}
          onVerificationSuccess={() => {
            clearPendingAuth();
            updateAuthView('landing');
            setActiveTab('dashboard');
          }}
          onBack={() => updateAuthView('register')}
        />
      );
    }

    if (authView === 'forgot_password') {
      return (
        <ForgotPasswordPage
          onBackToLogin={() => updateAuthView('login')}
        />
      );
    }

    if (authView === 'creator') {
      return (
        <Suspense
          fallback={
            <div className="min-h-screen bg-[#F2F2F7] dark:bg-navy-950 flex items-center justify-center">
              <div className="w-8 h-8 border-2 border-royal-600/25 border-t-royal-600 rounded-full animate-spin" />
            </div>
          }
        >
          <AboutCreatorPage
            standalone
            onBack={() => updateAuthView('landing')}
          />
        </Suspense>
      );
    }

    return (
      <LandingPage
        onGetStarted={() => updateAuthView('register')}
        onLogin={() => updateAuthView('login')}
        onOpenCreator={() => updateAuthView('creator')}
      />
    );
  }

  // Strict server-side email verification gate for student accounts
  if (!isAdmin && !user.isEmailVerified) {
    return (
      <div className="min-h-screen bg-[#F2F2F7] dark:bg-navy-950 flex items-center justify-center p-4 overflow-x-clip">
        <div className="w-full max-w-md bg-white/95 dark:bg-slate-900/95 backdrop-blur-xl rounded-[28px] p-5 sm:p-7 border border-black/5 dark:border-white/10 shadow-ios text-center">
          <div className="w-14 h-14 rounded-2xl bg-amber-50 dark:bg-amber-950/50 text-amber-600 dark:text-amber-400 flex items-center justify-center mx-auto mb-4 border border-amber-200/70 dark:border-amber-800/50">
            <MailWarning className="w-7 h-7" />
          </div>
          <h2 className="text-xl font-bold tracking-tight text-slate-900 dark:text-white mb-2">
            Email Verification Required
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed mb-6 break-words">
            Your account (<span className="font-semibold text-slate-800 dark:text-slate-200 break-all">{user.email}</span>) has not completed OTP email verification. Please verify your email before accessing academic materials.
          </p>
          <button
            onClick={() => {
              logout();
              updateAuthView('register');
            }}
            className="w-full min-h-[46px] px-5 py-3 rounded-2xl bg-royal-600 hover:bg-royal-500 text-white font-semibold text-sm flex items-center justify-center gap-2 transition ios-press shadow-sm"
          >
            <LogOut className="w-4 h-4" />
            <span>Sign Out & Verify Email</span>
          </button>
        </div>
      </div>
    );
  }

  // Helper to navigate with parameters and simulated micro-loading transition
  const handleNavigate = (tab: string, extraParam?: string) => {
    triggerNavigation(tab, extraParam);
  };

  return (
    <div className="min-h-screen w-full overflow-x-clip bg-[#F2F2F7] dark:bg-navy-950 text-slate-900 dark:text-slate-100 flex flex-col transition-colors duration-200">
      {/* Top Page Transition Progress Bar */}
      {isNavigating && (
        <div className="fixed top-0 left-0 right-0 z-50 h-[2.5px] bg-gradient-to-r from-royal-500 via-indigo-500 to-emerald-400 animate-pulse" />
      )}

      <Navbar
        activeTab={activeTab}
        setActiveTab={handleNavigate}
        onOpenAi={() => setIsAiModalOpen(true)}
      />

      <div className="flex-1 flex max-w-7xl w-full mx-auto min-w-0">
        <Sidebar
          activeTab={activeTab}
          setActiveTab={handleNavigate}
          onOpenAi={() => setIsAiModalOpen(true)}
        />

        <main className="flex-1 px-3 sm:px-6 lg:px-8 py-4 sm:py-7 pb-24 sm:pb-28 md:pb-10 min-w-0 w-full">
          {isNavigating ? (
            <div className="min-h-[45vh] flex flex-col items-center justify-center space-y-3 animate-fade-in py-16">
              <div className="w-8 h-8 border-2 border-royal-600/25 border-t-royal-600 rounded-full animate-spin" />
              <div className="text-center">
                <div className="text-xs font-semibold uppercase tracking-widest text-slate-600 dark:text-slate-300">
                  {navigatingSection || activeTab}
                </div>
              </div>
            </div>
          ) : (
            <Suspense
              fallback={
                <div className="min-h-[45vh] flex flex-col items-center justify-center space-y-3 py-16">
                  <div className="w-8 h-8 border-2 border-royal-600/25 border-t-royal-600 rounded-full animate-spin" />
                </div>
              }
            >
              {activeTab === 'dashboard' && (
                <StudentDashboard
                  onNavigate={handleNavigate}
                  onOpenAi={() => setIsAiModalOpen(true)}
                />
              )}

              {activeTab === 'notes' && (
                <CourseNotesPage
                  initialCourseCode={selectedCourseParam}
                  onNavigateToPayment={() => handleNavigate('payment')}
                />
              )}

              {activeTab === 'timetable' && <TimetablePage />}

              {activeTab === 'venues' && <VenuesPage />}

              {activeTab === 'assignments' && <AssignmentsPage />}

              {activeTab === 'gpa' && <GpaCalculatorPage />}

              {activeTab === 'payment' && (
                <PaymentPage
                  onNavigateToNotes={() => handleNavigate('notes')}
                />
              )}

              {activeTab === 'complaints' && <ComplaintsPage />}

              {activeTab === 'profile' && <ProfilePage />}

              {activeTab === 'creator' && <AboutCreatorPage onNavigate={handleNavigate} />}

              {activeTab === 'admin' && (
                isAdmin ? (
                  <AdminDashboardPage
                    onOpenAi={() => setIsAiModalOpen(true)}
                  />
                ) : (
                  <div className="bg-white/95 dark:bg-slate-900/95 rounded-[28px] p-5 sm:p-8 border border-black/5 dark:border-white/10 shadow-ios text-center max-w-lg mx-auto my-6 sm:my-12">
                    <div className="w-14 h-14 rounded-2xl bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400 flex items-center justify-center mx-auto mb-4 border border-rose-200/70 dark:border-rose-900/50">
                      <ShieldAlert className="w-7 h-7" />
                    </div>
                    <h2 className="text-xl font-bold tracking-tight text-slate-900 dark:text-white mb-2">Access Restricted</h2>
                    <p className="text-sm text-slate-600 dark:text-slate-400 mb-6 leading-relaxed">
                      The departmental administrator area is exclusively reserved for the Super Administrator (100 Level Course Representative). Your student account does not have permission to view this section.
                    </p>
                    <button
                      onClick={() => handleNavigate('dashboard')}
                      className="min-h-[44px] px-6 py-2.5 rounded-2xl bg-royal-600 text-white font-semibold text-sm shadow-sm hover:bg-royal-500 transition ios-press"
                    >
                      Return to Student Dashboard
                    </button>
                  </div>
                )
              )}
            </Suspense>
          )}
        </main>
      </div>

      <Footer onOpenCreator={() => handleNavigate('creator')} />

      {/* Mobile Bottom Navigation Bar */}
      <MobileBottomNav
        activeTab={activeTab}
        setActiveTab={handleNavigate}
        onOpenAi={() => setIsAiModalOpen(true)}
      />

      {/* CS HUB AI Assistant Dialog (Super Admin Only) */}
      {isSuperAdmin && isAiModalOpen && (
        <Suspense fallback={null}>
          <AiAssistantModal
            isOpen={isAiModalOpen}
            onClose={() => setIsAiModalOpen(false)}
          />
        </Suspense>
      )}

      {/* Mandatory Unread Announcements Gate on Login / Portal Entry */}
      <UnreadAnnouncementsModal
        isOpen={shouldShowUnreadAnnouncements}
        announcements={unreadAnnouncements}
        onMarkRead={markAnnouncementRead}
        onMarkAllRead={markAllAnnouncementsRead}
      />
    </div>
  );
};

export function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <DataProvider>
          <AppContent />
        </DataProvider>
      </AuthProvider>
    </ThemeProvider>
  );
}

export default App;
