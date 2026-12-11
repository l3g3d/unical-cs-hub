import React, { useEffect, useMemo, useState } from 'react';
import { useData } from '../context/DataContext';
import { PageHeroBanner } from '../components/ui/IosPrimitives';
import { Calculator, RotateCcw, Award } from 'lucide-react';

type LetterGrade = 'A' | 'B' | 'C' | 'D' | 'E' | 'F';

const GRADE_POINTS: Record<LetterGrade, { points: number; range: string }> = {
  A: { points: 5, range: '70–100%' },
  B: { points: 4, range: '60–69%' },
  C: { points: 3, range: '50–59%' },
  D: { points: 2, range: '45–49%' },
  E: { points: 1, range: '40–44%' },
  F: { points: 0, range: '0–39%' },
};

const STORAGE_KEY = 'unical_hub_gpa_draft';

function getStandingLabel(gpa: number): { label: string; colorClass: string } {
  if (gpa >= 4.5) return { label: 'First Class Standing', colorClass: 'text-emerald-600 dark:text-emerald-400' };
  if (gpa >= 3.5) return { label: 'Second Class Upper (2:1)', colorClass: 'text-royal-600 dark:text-royal-400' };
  if (gpa >= 2.4) return { label: 'Second Class Lower (2:2)', colorClass: 'text-amber-600 dark:text-amber-400' };
  if (gpa >= 1.5) return { label: 'Third Class Standing', colorClass: 'text-orange-600 dark:text-orange-400' };
  return { label: 'Probation / Needs Improvement', colorClass: 'text-rose-600 dark:text-rose-400' };
}

export const GpaCalculatorPage: React.FC = () => {
  const { courses } = useData();

  const [grades, setGrades] = useState<Record<string, LetterGrade>>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) return JSON.parse(saved);
    } catch {}
    return {};
  });

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(grades));
    } catch {}
  }, [grades]);

  const { totalUnits, totalPoints, gpa } = useMemo(() => {
    let units = 0;
    let points = 0;
    for (const c of courses) {
      const g = grades[c.code] || 'A';
      units += c.creditUnits;
      points += c.creditUnits * GRADE_POINTS[g].points;
    }
    return {
      totalUnits: units,
      totalPoints: points,
      gpa: units > 0 ? points / units : 0,
    };
  }, [courses, grades]);

  const standing = getStandingLabel(gpa);

  return (
    <div className="space-y-6 max-w-5xl mx-auto animate-fade-in">
      <PageHeroBanner
        badge={
          <>
            <Calculator className="w-3.5 h-3.5" />
            <span>UNICAL 5.00 Grading Scale</span>
          </>
        }
        title="100 Level GPA Calculator"
        subtitle="Estimate your First Semester GPA across all 7 Computer Science courses."
        rightSlot={
          <button
            type="button"
            onClick={() => setGrades({})}
            className="min-h-[42px] inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-semibold border border-white/15 transition ios-press"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset Grades</span>
          </button>
        }
      />

      {/* Live GPA Summary */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="ios-surface p-5">
          <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Projected GPA
          </div>
          <div className="text-3xl font-black text-royal-600 dark:text-royal-400 mt-1 tabular-nums">
            {gpa.toFixed(2)} <span className="text-sm font-semibold text-slate-400">/ 5.00</span>
          </div>
          <div className={`text-xs font-bold mt-1 flex items-center gap-1 ${standing.colorClass}`}>
            <Award className="w-3.5 h-3.5 flex-shrink-0" />
            <span>{standing.label}</span>
          </div>
        </div>

        <div className="ios-surface p-5">
          <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Total Credit Units
          </div>
          <div className="text-3xl font-black text-slate-900 dark:text-white mt-1 tabular-nums">
            {totalUnits}
          </div>
          <div className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Across {courses.length} registered courses
          </div>
        </div>

        <div className="ios-surface p-5">
          <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Total Quality Points
          </div>
          <div className="text-3xl font-black text-slate-900 dark:text-white mt-1 tabular-nums">
            {totalPoints}
          </div>
          <div className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Max possible: {totalUnits * 5} pts
          </div>
        </div>
      </div>

      {/* Course Grade Selector */}
      <div className="ios-surface p-4 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
          <h2 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white">
            Select Expected Grade Per Course
          </h2>
          <span className="text-[11px] text-slate-500 dark:text-slate-400">
            Saved automatically on this device
          </span>
        </div>

        <div className="space-y-3">
          {courses.map((course) => {
            const selected = grades[course.code] || 'A';
            const pts = course.creditUnits * GRADE_POINTS[selected].points;
            return (
              <div
                key={course.code}
                className="p-3.5 sm:p-4 rounded-2xl bg-slate-50/90 dark:bg-slate-800/60 border border-slate-200/70 dark:border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2 mb-0.5">
                    <span className="font-bold text-xs px-2 py-0.5 rounded-lg bg-royal-100 dark:bg-royal-950/80 text-royal-700 dark:text-royal-300">
                      {course.code}
                    </span>
                    <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                      {course.creditUnits} Unit{course.creditUnits === 1 ? '' : 's'} • {pts} pts
                    </span>
                  </div>
                  <div className="font-bold text-xs sm:text-sm text-slate-900 dark:text-white truncate">
                    {course.title}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-1.5 flex-shrink-0">
                  {(Object.keys(GRADE_POINTS) as LetterGrade[]).map((letter) => {
                    const active = selected === letter;
                    return (
                      <button
                        key={letter}
                        type="button"
                        onClick={() => setGrades((prev) => ({ ...prev, [course.code]: letter }))}
                        title={`${letter} (${GRADE_POINTS[letter].range} = ${GRADE_POINTS[letter].points} pts)`}
                        className={`w-9 h-9 rounded-xl text-xs font-bold transition ios-press ${
                          active
                            ? 'bg-royal-600 text-white shadow-sm'
                            : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-white/10 text-slate-700 dark:text-slate-300 hover:border-royal-400'
                        }`}
                      >
                        {letter}
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
