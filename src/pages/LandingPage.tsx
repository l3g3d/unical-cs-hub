import React from 'react';
import { useData } from '../context/DataContext';
import { useTheme } from '../context/ThemeContext';
import { CourseRepCard } from '../components/common/CourseRepCard';
import {
  GraduationCap,
  BookOpen,
  Calendar,
  MapPin,
  FileCheck2,
  CreditCard,
  ShieldCheck,
  ArrowRight,
  Sparkles,
  CheckCircle2,
  Sun,
  Moon,
} from 'lucide-react';

interface Props {
  onGetStarted: () => void;
  onLogin: () => void;
}

export const LandingPage: React.FC<Props> = ({ onGetStarted, onLogin }) => {
  const { courseRep, courses } = useData();
  const { theme, toggleTheme } = useTheme();

  return (
    <div className="min-h-screen w-full overflow-x-clip bg-[#F2F2F7] dark:bg-navy-950 text-slate-900 dark:text-slate-100 flex flex-col transition-colors duration-200">
      {/* Subtle Departmental Status Strip */}
      <div className="bg-navy-950 text-royal-200 py-2 px-3 sm:px-4 text-center text-[11px] sm:text-xs font-medium border-b border-navy-800/80 flex items-center justify-center gap-2">
        <Sparkles className="w-3.5 h-3.5 text-amber-400 flex-shrink-0" />
        <span className="leading-snug">Official 100 Level Academic Hub • Computer Science • University of Calabar</span>
      </div>

      {/* Translucent iOS Navigation Bar */}
      <nav className="sticky top-0 z-30 ios-glass-nav border-b border-black/5 dark:border-white/10 px-3.5 sm:px-8 py-2.5 sm:py-3">
        <div className="max-w-7xl mx-auto grid grid-cols-[1fr_auto] items-center gap-x-3 gap-y-2.5 sm:flex sm:items-center sm:justify-between">
          <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
            <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl sm:rounded-2xl bg-gradient-to-br from-navy-900 to-royal-600 flex items-center justify-center text-white shadow-sm flex-shrink-0">
              <GraduationCap className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h1 className="font-extrabold text-sm sm:text-lg text-slate-900 dark:text-white tracking-tight whitespace-nowrap truncate">
                UNICAL CS HUB
              </h1>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 font-medium whitespace-nowrap">
                100 Level Portal
              </p>
            </div>
          </div>

          <div className="contents sm:flex sm:items-center sm:gap-3 sm:flex-shrink-0">
            <button
              type="button"
              onClick={toggleTheme}
              aria-label="Toggle appearance"
              className="justify-self-end w-10 h-10 rounded-full bg-slate-200/70 dark:bg-slate-800/80 text-slate-700 dark:text-slate-200 flex items-center justify-center hover:bg-slate-200 dark:hover:bg-slate-700 transition ios-press flex-shrink-0"
            >
              {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>

            <div className="col-span-2 grid grid-cols-2 gap-2 sm:flex sm:items-center sm:gap-3">
              <button
                onClick={onLogin}
                className="min-h-[42px] sm:min-h-[44px] w-full sm:w-auto px-3 sm:px-4 py-2 text-xs sm:text-sm font-semibold rounded-full bg-slate-200/60 sm:bg-transparent dark:bg-slate-800/70 sm:dark:bg-transparent text-slate-700 dark:text-slate-200 hover:bg-slate-200/80 dark:hover:bg-slate-800 transition ios-press whitespace-nowrap"
              >
                Sign In
              </button>
              <button
                onClick={onGetStarted}
                className="min-h-[42px] sm:min-h-[44px] w-full sm:w-auto px-3 sm:px-5 py-2 text-xs sm:text-sm font-semibold rounded-full bg-royal-600 hover:bg-royal-500 text-white transition shadow-sm ios-press whitespace-nowrap"
              >
                Create Account
              </button>
            </div>
          </div>
        </div>
      </nav>

      {/* Hero Section */}
      <section className="px-3.5 sm:px-6 lg:px-8 pt-5 sm:pt-10 pb-8 max-w-7xl w-full mx-auto">
        <div className="bg-gradient-to-br from-navy-950 via-navy-900 to-royal-900 text-white rounded-[28px] sm:rounded-[32px] p-5 sm:p-10 lg:p-14 text-center relative overflow-hidden shadow-ios border border-white/10">
          <div className="absolute -top-24 -right-24 w-72 h-72 rounded-full bg-royal-500/20 blur-3xl pointer-events-none" />
          <div className="absolute -bottom-24 -left-24 w-72 h-72 rounded-full bg-emerald-500/10 blur-3xl pointer-events-none" />

          <div className="max-w-3xl mx-auto relative z-10">
            <div className="inline-flex flex-wrap items-center justify-center gap-1.5 sm:gap-2 px-3 sm:px-3.5 py-1.5 rounded-full bg-white/10 backdrop-blur-md text-royal-200 text-[11px] sm:text-xs font-semibold mb-5 sm:mb-6 border border-white/15 max-w-full">
              <ShieldCheck className="w-3.5 h-3.5 text-royal-300 flex-shrink-0" />
              <span>2026/2027 First Semester Academic Portal</span>
            </div>

            <h2 className="text-2xl sm:text-4xl lg:text-5xl font-extrabold tracking-tight text-white mb-4 sm:mb-5 leading-[1.15]">
              Academic Excellence for{' '}
              <span className="text-transparent bg-clip-text bg-gradient-to-r from-royal-300 via-sky-200 to-emerald-200">
                UNICAL Computer Science Freshers
              </span>
            </h2>

            <p className="text-sm sm:text-base text-slate-300 max-w-2xl mx-auto mb-7 sm:mb-8 leading-relaxed">
              Access your 7 departmental course notes, weekly schedules, lecture venue updates, and course assignments in one fast, distraction-free workspace.
            </p>

            <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
              <button
                onClick={onGetStarted}
                className="w-full sm:w-auto min-h-[48px] px-5 sm:px-7 py-3 rounded-2xl bg-royal-600 hover:bg-royal-500 text-white font-semibold text-sm shadow-glow flex items-center justify-center gap-2 transition ios-press"
              >
                <span>Get Started Now</span>
                <ArrowRight className="w-4 h-4 flex-shrink-0" />
              </button>
              <button
                onClick={onLogin}
                className="w-full sm:w-auto min-h-[48px] px-5 sm:px-7 py-3 rounded-2xl bg-white/10 hover:bg-white/15 text-white font-semibold text-sm border border-white/15 backdrop-blur-sm transition ios-press"
              >
                Sign In to Your Dashboard
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Feature Pillars */}
      <section className="py-6 sm:py-10 px-3.5 sm:px-6 lg:px-8 max-w-7xl w-full mx-auto flex-1">
        <div className="text-center max-w-2xl mx-auto mb-9">
          <h3 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white mb-2">
            Built Strictly for 100 Level
          </h3>
          <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400">
            Zero clutter, zero ads. Engineered for clarity and reliability across desktop and mobile.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5 mb-12">
          <div className="ios-surface p-5 sm:p-6 hover:-translate-y-0.5 transition">
            <div className="w-11 h-11 rounded-2xl bg-royal-50 dark:bg-royal-950/60 text-royal-600 dark:text-royal-400 flex items-center justify-center mb-4">
              <BookOpen className="w-5 h-5" />
            </div>
            <h4 className="font-bold text-sm text-slate-900 dark:text-white mb-1.5">7 Dedicated Courses</h4>
            <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
              Curated lecture notes, syllabus, and PDF downloads for COS101, CSC181, GST111, MTH101, PHY101, PHY107, and STA111.
            </p>
          </div>

          <div className="ios-surface p-5 sm:p-6 hover:-translate-y-0.5 transition">
            <div className="w-11 h-11 rounded-2xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 flex items-center justify-center mb-4">
              <Calendar className="w-5 h-5" />
            </div>
            <h4 className="font-bold text-sm text-slate-900 dark:text-white mb-1.5">Weekly Timetable</h4>
            <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
              Real-time synchronized class schedule from Monday to Friday with exact lecture periods and lecturers.
            </p>
          </div>

          <div className="ios-surface p-5 sm:p-6 hover:-translate-y-0.5 transition">
            <div className="w-11 h-11 rounded-2xl bg-amber-50 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400 flex items-center justify-center mb-4">
              <MapPin className="w-5 h-5" />
            </div>
            <h4 className="font-bold text-sm text-slate-900 dark:text-white mb-1.5">Lecture Venues</h4>
            <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
              Immediate alert highlights whenever classes relocate between SLT, Labs, or Faculty complexes.
            </p>
          </div>

          <div className="ios-surface p-5 sm:p-6 hover:-translate-y-0.5 transition">
            <div className="w-11 h-11 rounded-2xl bg-purple-50 dark:bg-purple-950/60 text-purple-600 dark:text-purple-400 flex items-center justify-center mb-4">
              <FileCheck2 className="w-5 h-5" />
            </div>
            <h4 className="font-bold text-sm text-slate-900 dark:text-white mb-1.5">Assignment Hub</h4>
            <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
              View coursework instructions, assessment marks, and submission deadlines across all courses in one place.
            </p>
          </div>
        </div>

        {/* The 7 Courses Overview */}
        <div className="bg-navy-950 dark:bg-slate-900/95 rounded-[28px] p-4 sm:p-8 text-white mb-12 border border-navy-800 dark:border-white/10 shadow-ios">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 mb-6">
            <div>
              <span className="text-[11px] font-bold text-royal-400 uppercase tracking-widest">Departmental Curriculum</span>
              <h4 className="text-xl sm:text-2xl font-bold tracking-tight text-white mt-0.5">Your Seven First Semester Courses</h4>
            </div>
            <span className="px-3 py-1 rounded-full bg-white/10 text-xs font-semibold text-slate-200 border border-white/10">
              16 Total Credit Units
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {courses.map((course) => (
              <div
                key={course.code}
                className="bg-navy-900/80 dark:bg-slate-800/70 p-3.5 sm:p-4 rounded-2xl border border-navy-800/80 dark:border-white/10 flex items-start gap-3"
              >
                <span className="px-2.5 py-1 rounded-xl bg-royal-600/30 text-royal-300 font-bold text-xs border border-royal-500/30 flex-shrink-0">
                  {course.code}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="font-semibold text-xs text-white leading-snug break-words">{course.title}</div>
                  <div className="text-[11px] text-slate-400 mt-0.5 leading-snug break-words">{course.lecturer} • {course.creditUnits} Units</div>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Course Representative Section */}
        <div className="max-w-3xl mx-auto mb-12">
          <div className="text-center mb-4">
            <span className="text-[11px] font-bold text-royal-600 dark:text-royal-400 uppercase tracking-widest">Department Leadership</span>
            <h4 className="text-xl font-bold tracking-tight text-slate-900 dark:text-white mt-0.5">Meet Your Course Representative</h4>
          </div>
          <CourseRepCard rep={courseRep} />
        </div>

        {/* ₦500 Access Fee Notice */}
        <div className="ios-surface p-5 sm:p-9 text-center max-w-2xl mx-auto mb-6">
          <div className="w-12 h-12 rounded-2xl bg-royal-600 text-white flex items-center justify-center mx-auto mb-3.5 shadow-sm">
            <CreditCard className="w-6 h-6" />
          </div>
          <h4 className="text-lg font-bold tracking-tight text-slate-900 dark:text-white mb-1">One-Time Departmental Access Fee</h4>
          <div className="text-3xl font-black text-royal-600 dark:text-royal-400 mb-2">₦500</div>
          <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 mb-5 max-w-md mx-auto leading-relaxed">
            Bank Transfer to OPay (Divine Christopher Inyang). Access to all 7 course notes and downloadable lecture materials unlocks permanently upon admin verification.
          </p>
          <div className="inline-flex flex-wrap items-center justify-center gap-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200/70 dark:border-emerald-800/60 px-3.5 py-1.5 rounded-full max-w-full">
            <CheckCircle2 className="w-3.5 h-3.5 flex-shrink-0" />
            <span>Server-verified persistent access</span>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="bg-navy-950 text-slate-400 py-6 px-4 text-center text-xs border-t border-navy-800">
        <p className="font-semibold text-white">UNICAL CS HUB — Department of Computer Science</p>
        <p className="text-xs text-slate-400 mt-1">University of Calabar, Nigeria • 100 Level Academic Platform</p>
      </footer>
    </div>
  );
};
