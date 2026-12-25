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
  CheckCircle2,
  Sun,
  Moon,
} from 'lucide-react';

interface Props {
  onGetStarted: () => void;
  onLogin: () => void;
  onOpenCreator?: () => void;
}

export const LandingPage: React.FC<Props> = ({ onGetStarted, onLogin, onOpenCreator }) => {
  const { courseRep, courses } = useData();
  const { theme, toggleTheme } = useTheme();

  return (
    <div className="min-h-screen w-full overflow-x-clip bg-[#F2F2F7] dark:bg-navy-950 text-slate-900 dark:text-slate-100 flex flex-col transition-colors duration-200">
      {/* Subtle Departmental Status Strip */}
      <div className="bg-navy-950 text-royal-200 py-2 px-3 sm:px-4 text-center text-[11px] sm:text-xs font-medium border-b border-navy-800/80 flex items-center justify-center gap-2">
        <GraduationCap className="w-3.5 h-3.5 text-royal-300 flex-shrink-0" />
        <span className="leading-snug">Official 100 Level Academic Hub • Computer Science • University of Calabar</span>
      </div>

      {/* Translucent iOS Navigation Bar */}
      <nav className="sticky top-0 z-30 ios-glass-nav border-b border-black/5 dark:border-white/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-3">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
              <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl sm:rounded-2xl bg-gradient-to-br from-navy-900 to-royal-600 flex items-center justify-center text-white shadow-sm flex-shrink-0">
                <GraduationCap className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <h1 className="font-extrabold text-sm sm:text-base lg:text-lg text-slate-900 dark:text-white tracking-tight whitespace-nowrap truncate">
                  UNICAL CS HUB
                </h1>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 font-medium whitespace-nowrap">
                  100 Level Portal
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 sm:gap-2.5 flex-shrink-0">
              {onOpenCreator && (
                <button
                  type="button"
                  onClick={onOpenCreator}
                  className="hidden sm:inline-flex min-h-[40px] items-center px-3.5 py-2 text-xs sm:text-sm font-medium rounded-full text-slate-600 dark:text-slate-300 hover:bg-slate-200/80 dark:hover:bg-slate-800 transition ios-press whitespace-nowrap"
                >
                  About the Creator
                </button>
              )}
              <button
                type="button"
                onClick={toggleTheme}
                aria-label="Toggle appearance"
                className="w-10 h-10 rounded-full bg-slate-200/70 dark:bg-slate-800/80 text-slate-700 dark:text-slate-200 flex items-center justify-center hover:bg-slate-200 dark:hover:bg-slate-700 transition ios-press flex-shrink-0"
              >
                {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
              </button>
              <div className="hidden sm:flex items-center gap-2">
                <button
                  onClick={onLogin}
                  className="min-h-[40px] px-4 py-2 text-sm font-semibold rounded-full text-slate-700 dark:text-slate-200 hover:bg-slate-200/80 dark:hover:bg-slate-800 transition ios-press whitespace-nowrap"
                >
                  Sign In
                </button>
                <button
                  onClick={onGetStarted}
                  className="min-h-[40px] px-5 py-2 text-sm font-semibold rounded-full bg-royal-600 hover:bg-royal-500 text-white transition shadow-sm ios-press whitespace-nowrap"
                >
                  Create Account
                </button>
              </div>
            </div>
          </div>

          {/* Balanced mobile action row */}
          <div className="sm:hidden mt-2.5 grid grid-cols-2 gap-2">
            <button
              onClick={onLogin}
              className="min-h-[40px] w-full px-3 py-2 text-xs font-semibold rounded-xl bg-slate-200/70 dark:bg-slate-800/80 text-slate-800 dark:text-slate-100 hover:bg-slate-200 dark:hover:bg-slate-700 transition ios-press whitespace-nowrap"
            >
              Sign In
            </button>
            <button
              onClick={onGetStarted}
              className="min-h-[40px] w-full px-3 py-2 text-xs font-semibold rounded-xl bg-royal-600 hover:bg-royal-500 text-white transition shadow-sm ios-press whitespace-nowrap"
            >
              Create Account
            </button>
          </div>
          {onOpenCreator && (
            <div className="sm:hidden mt-2 pt-2 border-t border-black/5 dark:border-white/5 text-center">
              <button
                type="button"
                onClick={onOpenCreator}
                className="text-xs font-medium text-royal-700 dark:text-royal-300 hover:underline"
              >
                About the Creator
              </button>
            </div>
          )}
        </div>
      </nav>

      {/* Hero Section */}
      <section className="px-4 sm:px-6 lg:px-8 pt-6 sm:pt-8 pb-6 max-w-7xl w-full mx-auto">
        <div className="relative rounded-2xl sm:rounded-3xl overflow-hidden bg-navy-950 text-white shadow-ios border border-white/10">
          {/* UNICAL Main Gate Photography with Navy/Royal Gradient Overlay */}
          <img
            src="/images/unical-gate.png"
            alt="University of Calabar Main Gate"
            className="absolute inset-0 w-full h-full object-cover object-center opacity-40"
          />
          <div className="absolute inset-0 bg-gradient-to-br from-navy-950/95 via-navy-900/85 to-royal-900/75" />

          <div className="relative z-10 px-5 py-10 sm:px-10 sm:py-14 lg:px-14 lg:py-16 text-center max-w-3xl mx-auto">
            <div className="inline-flex flex-wrap items-center justify-center gap-1.5 sm:gap-2 px-3.5 py-1.5 rounded-full bg-white/10 backdrop-blur-md text-royal-100 text-[11px] sm:text-xs font-semibold mb-5 border border-white/15 max-w-full">
              <ShieldCheck className="w-3.5 h-3.5 text-royal-300 flex-shrink-0" />
              <span>2026/2027 First Semester • 100 Level</span>
            </div>

            <h2 className="text-2xl sm:text-4xl lg:text-5xl font-extrabold tracking-tight text-white mb-4 leading-[1.14]">
              Academic Excellence for{' '}
              <span className="text-sky-200">UNICAL Computer Science</span>
            </h2>

            <p className="text-sm sm:text-base text-slate-200/90 max-w-xl mx-auto mb-7 leading-relaxed">
              Course notes, weekly schedules, lecture venues, and assignments in one fast workspace.
            </p>

            <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
              <button
                onClick={onGetStarted}
                className="w-full sm:w-auto min-h-[48px] px-6 sm:px-7 py-3 rounded-xl bg-royal-600 hover:bg-royal-500 text-white font-semibold text-sm shadow-sm flex items-center justify-center gap-2 transition ios-press"
              >
                <span>Get Started</span>
                <ArrowRight className="w-4 h-4 flex-shrink-0" />
              </button>
              <button
                onClick={onLogin}
                className="w-full sm:w-auto min-h-[48px] px-6 sm:px-7 py-3 rounded-xl bg-white/10 hover:bg-white/15 text-white font-semibold text-sm border border-white/20 backdrop-blur-sm transition ios-press"
              >
                Sign In
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Feature Pillars */}
      <section className="py-6 sm:py-10 px-4 sm:px-6 lg:px-8 max-w-7xl w-full mx-auto flex-1">
        <div className="text-center max-w-xl mx-auto mb-8">
          <h3 className="text-xl sm:text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white mb-2">
            Built Strictly for 100 Level
          </h3>
          <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400">
            Zero clutter. Engineered for clarity on mobile and desktop.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-10">
          <div className="ios-surface rounded-2xl p-5 hover:-translate-y-0.5 transition">
            <div className="w-10 h-10 rounded-xl bg-royal-50 dark:bg-royal-950/60 text-royal-600 dark:text-royal-400 flex items-center justify-center mb-3.5">
              <BookOpen className="w-5 h-5" />
            </div>
            <h4 className="font-bold text-sm text-slate-900 dark:text-white mb-1">7 Core Courses</h4>
            <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
              Verified lecture notes and PDFs for COS101, CSC181, GST111, MTH101, PHY101, PHY107, and STA111.
            </p>
          </div>

          <div className="ios-surface rounded-2xl p-5 hover:-translate-y-0.5 transition">
            <div className="w-10 h-10 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 flex items-center justify-center mb-3.5">
              <Calendar className="w-5 h-5" />
            </div>
            <h4 className="font-bold text-sm text-slate-900 dark:text-white mb-1">Weekly Timetable</h4>
            <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
              Live Monday–Friday class schedule with periods and assigned lecturers.
            </p>
          </div>

          <div className="ios-surface rounded-2xl p-5 hover:-translate-y-0.5 transition">
            <div className="w-10 h-10 rounded-xl bg-amber-50 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400 flex items-center justify-center mb-3.5">
              <MapPin className="w-5 h-5" />
            </div>
            <h4 className="font-bold text-sm text-slate-900 dark:text-white mb-1">Lecture Venues</h4>
            <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
              Instant venue updates across SLT, Labs, and Faculty halls.
            </p>
          </div>

          <div className="ios-surface rounded-2xl p-5 hover:-translate-y-0.5 transition">
            <div className="w-10 h-10 rounded-xl bg-purple-50 dark:bg-purple-950/60 text-purple-600 dark:text-purple-400 flex items-center justify-center mb-3.5">
              <FileCheck2 className="w-5 h-5" />
            </div>
            <h4 className="font-bold text-sm text-slate-900 dark:text-white mb-1">Assignment Hub</h4>
            <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
              Coursework instructions, deadlines, and assessment details in one place.
            </p>
          </div>
        </div>

        {/* The 7 Courses Overview */}
        <div className="bg-navy-950 dark:bg-slate-900/95 rounded-2xl sm:rounded-3xl p-4 sm:p-7 text-white mb-10 border border-navy-800 dark:border-white/10 shadow-ios">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 mb-5">
            <div>
              <span className="text-[11px] font-bold text-royal-400 uppercase tracking-widest">Curriculum</span>
              <h4 className="text-lg sm:text-2xl font-bold tracking-tight text-white mt-0.5">First Semester Courses</h4>
            </div>
            <span className="px-3 py-1 rounded-full bg-white/10 text-xs font-semibold text-slate-200 border border-white/10">
              16 Credit Units
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {courses.map((course) => (
              <div
                key={course.code}
                className="bg-navy-900/80 dark:bg-slate-800/70 p-3.5 rounded-xl border border-navy-800/80 dark:border-white/10 flex items-start gap-3"
              >
                <span className="px-2.5 py-1 rounded-lg bg-royal-600/30 text-royal-200 font-bold text-xs border border-royal-500/30 flex-shrink-0">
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
        <div className="max-w-3xl mx-auto mb-10">
          <div className="text-center mb-4">
            <span className="text-[11px] font-bold text-royal-600 dark:text-royal-400 uppercase tracking-widest">Leadership</span>
            <h4 className="text-lg sm:text-xl font-bold tracking-tight text-slate-900 dark:text-white mt-0.5">Course Representative</h4>
          </div>
          <CourseRepCard rep={courseRep} />
        </div>

        {/* ₦1,000 Access Fee Notice */}
        <div className="ios-surface rounded-2xl p-5 sm:p-8 text-center max-w-2xl mx-auto mb-6">
          <div className="w-11 h-11 rounded-xl bg-royal-600 text-white flex items-center justify-center mx-auto mb-3 shadow-sm">
            <CreditCard className="w-5 h-5" />
          </div>
          <h4 className="text-base sm:text-lg font-bold tracking-tight text-slate-900 dark:text-white mb-1">One-Time Departmental Access Fee</h4>
          <div className="text-2xl sm:text-3xl font-black text-royal-600 dark:text-royal-400 mb-2">₦1,000</div>
          <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 mb-4 max-w-md mx-auto leading-relaxed">
            OPay transfer (Divine Christopher Inyang). Unlocks permanent access to all 7 course notes upon admin verification.
          </p>
          <div className="inline-flex flex-wrap items-center justify-center gap-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200/70 dark:border-emerald-800/60 px-3.5 py-1.5 rounded-full max-w-full">
            <CheckCircle2 className="w-3.5 h-3.5 flex-shrink-0" />
            <span>Server-verified persistent access</span>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="bg-navy-950 text-slate-400 py-6 px-4 text-center text-xs border-t border-navy-800 space-y-1.5">
        <p className="font-semibold text-white">UNICAL CS HUB — Department of Computer Science</p>
        <p className="text-xs text-slate-400">University of Calabar, Nigeria • 100 Level Academic Platform</p>
        {onOpenCreator && (
          <button
            type="button"
            onClick={onOpenCreator}
            className="text-xs font-medium text-royal-300 hover:text-royal-200 underline underline-offset-4 transition"
          >
            About the Creator (LEGEND)
          </button>
        )}
      </footer>
    </div>
  );
};
