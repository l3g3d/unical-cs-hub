import React, { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { useData } from '../context/DataContext';
import { DayOfWeek } from '../types';
import { PageHeroBanner, IosModalSheet } from '../components/ui/IosPrimitives';
import {
  Calendar,
  MapPin,
  User,
  Plus,
  Trash2,
  AlertCircle,
  Loader2,
} from 'lucide-react';

const DAYS: DayOfWeek[] = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'];

export const TimetablePage: React.FC = () => {
  const { user, isAdmin } = useAuth();
  const { timetable, deleteTimetableClass, addTimetableClass, courses } = useData();

  const [selectedDay, setSelectedDay] = useState<string>('All');
  const [showAddModal, setShowAddModal] = useState(false);

  const [formCourse, setFormCourse] = useState('COS101');
  const [formDay, setFormDay] = useState<DayOfWeek>('Monday');
  const [formStartTime, setFormStartTime] = useState('08:00');
  const [formEndTime, setFormEndTime] = useState('10:00');
  const [formVenue, setFormVenue] = useState('Science Lecture Theatre (SLT)');
  const [formLecturer, setFormLecturer] = useState('Dr. A. E. Effiong');

  const [isSaving, setIsSaving] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [modalError, setModalError] = useState<string | null>(null);
  const [pageError, setPageError] = useState<string | null>(null);

  const canManage = isAdmin || user?.role === 'admin';

  const filteredTimetable = timetable
    .filter((t) => (selectedDay === 'All' ? true : t.dayOfWeek === selectedDay))
    .sort((a, b) => a.startTime.localeCompare(b.startTime));

  const handleAddSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setModalError(null);
    setIsSaving(true);
    try {
      const courseObj = courses.find((c) => c.code === formCourse);
      const res = await addTimetableClass({
        dayOfWeek: formDay,
        startTime: formStartTime,
        endTime: formEndTime,
        courseCode: formCourse,
        courseTitle: courseObj?.title || formCourse,
        lecturer: formLecturer.trim(),
        venue: formVenue.trim(),
        semester: 'First Semester',
        academicYear: '2026/2027',
      });
      if (res.success) {
        setShowAddModal(false);
      } else {
        setModalError(res.error || 'Failed to save class to server database.');
      }
    } catch (err: any) {
      setModalError(err?.message || 'Error saving timetable class.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleDeleteClass = async (id: string) => {
    setPageError(null);
    setDeletingId(id);
    try {
      const res = await deleteTimetableClass(id);
      if (!res.success) {
        setPageError(res.error || 'Could not remove timetable class.');
      }
    } catch (err: any) {
      setPageError(err?.message || 'Delete failed.');
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto animate-fade-in">
      <PageHeroBanner
        badge={
          <>
            <Calendar className="w-3.5 h-3.5" />
            <span>Official Weekly Lecture Schedule</span>
          </>
        }
        title="100 Level Departmental Timetable"
        subtitle="Academic Session 2026/2027 • First Semester • Monday to Friday Lectures"
        rightSlot={
          canManage ? (
            <button
              onClick={() => {
                setModalError(null);
                setShowAddModal(true);
              }}
              className="min-h-[44px] inline-flex items-center gap-2 px-5 py-2.5 rounded-2xl bg-royal-600 hover:bg-royal-500 text-white font-bold text-xs shadow-sm transition ios-press"
            >
              <Plus className="w-4 h-4" />
              <span>Add Class</span>
            </button>
          ) : undefined
        }
      />

      {pageError && (
        <div className="bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800/60 text-rose-700 dark:text-rose-300 text-xs p-3.5 rounded-2xl flex items-center gap-2">
          <AlertCircle className="w-4 h-4 flex-shrink-0" />
          <span>{pageError}</span>
        </div>
      )}

      {/* Day Segmented Pill Switcher */}
      <div className="ios-surface p-2 overflow-x-auto scrollbar-none flex gap-1.5">
        <button
          onClick={() => setSelectedDay('All')}
          className={`min-h-[42px] px-4 py-2 rounded-2xl text-xs font-bold whitespace-nowrap transition ios-press ${
            selectedDay === 'All'
              ? 'bg-royal-600 text-white shadow-sm'
              : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
          }`}
        >
          All Week
        </button>
        {DAYS.map((day) => {
          const count = timetable.filter((t) => t.dayOfWeek === day).length;
          const isSelected = selectedDay === day;
          return (
            <button
              key={day}
              onClick={() => setSelectedDay(day)}
              className={`min-h-[42px] flex items-center gap-2 px-4 py-2 rounded-2xl text-xs font-bold whitespace-nowrap transition ios-press ${
                isSelected
                  ? 'bg-royal-600 text-white shadow-sm'
                  : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              <span>{day}</span>
              <span
                className={`text-[10px] px-1.5 py-0.5 rounded-full font-semibold ${
                  isSelected
                    ? 'bg-white/20 text-white'
                    : 'bg-slate-200/80 dark:bg-slate-700 text-slate-600 dark:text-slate-300'
                }`}
              >
                {count}
              </span>
            </button>
          );
        })}
      </div>

      {/* Classes Schedule List */}
      <div className="space-y-3">
        {filteredTimetable.length === 0 ? (
          <div className="ios-surface p-12 text-center">
            <Calendar className="w-10 h-10 text-slate-300 dark:text-slate-600 mx-auto mb-2.5" />
            <h3 className="text-sm font-bold text-slate-800 dark:text-white">No classes scheduled</h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Check back later or review course notes for self-study.
            </p>
          </div>
        ) : (
          filteredTimetable.map((item) => (
            <div
              key={item.id}
              className="ios-surface p-4 sm:p-5 flex flex-col md:flex-row md:items-center justify-between gap-4 hover:border-royal-400/50 transition"
            >
              <div className="flex items-start gap-3 sm:gap-4 min-w-0 flex-1">
                <div className="w-16 sm:w-20 rounded-2xl bg-slate-100/90 dark:bg-slate-800 border border-slate-200/80 dark:border-white/10 p-2 sm:p-2.5 text-center flex-shrink-0">
                  <span className="text-[10px] font-bold uppercase text-royal-600 dark:text-royal-400 block">
                    {item.dayOfWeek.slice(0, 3)}
                  </span>
                  <span className="font-mono text-xs sm:text-sm font-black text-slate-900 dark:text-white block mt-0.5">
                    {item.startTime}
                  </span>
                  <span className="text-[10px] text-slate-500 dark:text-slate-400 font-mono">
                    to {item.endTime}
                  </span>
                </div>

                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2 mb-1">
                    <span className="font-bold text-[11px] bg-royal-100 dark:bg-royal-950/70 text-royal-800 dark:text-royal-300 px-2.5 py-0.5 rounded-lg">
                      {item.courseCode}
                    </span>
                    <span className="text-xs text-slate-500 dark:text-slate-400 font-medium hidden sm:inline">
                      {item.semester}
                    </span>
                  </div>

                  <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white break-words">
                    {item.courseTitle}
                  </h3>

                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-600 dark:text-slate-300 mt-2">
                    <span className="inline-flex items-center gap-1.5 font-medium">
                      <MapPin className="w-3.5 h-3.5 text-royal-600 dark:text-royal-400" />
                      {item.venue}
                    </span>
                    <span className="text-slate-300 dark:text-slate-600">•</span>
                    <span className="inline-flex items-center gap-1.5 text-slate-500 dark:text-slate-400">
                      <User className="w-3.5 h-3.5" />
                      {item.lecturer}
                    </span>
                  </div>
                </div>
              </div>

              {canManage && (
                <div className="flex items-center gap-2 self-end md:self-center">
                  <button
                    onClick={() => handleDeleteClass(item.id)}
                    disabled={deletingId === item.id}
                    className="w-10 h-10 rounded-2xl text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/50 flex items-center justify-center transition disabled:opacity-50 ios-press"
                    title="Delete Class"
                  >
                    {deletingId === item.id ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <Trash2 className="w-4 h-4" />
                    )}
                  </button>
                </div>
              )}
            </div>
          ))
        )}
      </div>

      {/* Add Class Sheet */}
      <IosModalSheet
        isOpen={showAddModal}
        onClose={() => !isSaving && setShowAddModal(false)}
        title="Add Timetable Class"
        subtitle="Publish a persistent weekly lecture slot"
      >
        <form onSubmit={handleAddSubmit} className="space-y-3.5 text-xs">
          {modalError && (
            <div className="bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800/60 text-rose-700 dark:text-rose-300 p-3 rounded-2xl flex items-start gap-2">
              <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5" />
              <span>{modalError}</span>
            </div>
          )}

          <div>
            <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">Course</label>
            <select
              value={formCourse}
              onChange={(e) => {
                setFormCourse(e.target.value);
                const found = courses.find((c) => c.code === e.target.value);
                if (found) setFormLecturer(found.lecturer);
              }}
              className="w-full min-h-[44px] bg-slate-100/80 dark:bg-slate-800 border border-slate-200 dark:border-white/10 rounded-2xl px-3 py-2 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-royal-500"
            >
              {courses.map((c) => (
                <option key={c.code} value={c.code}>
                  {c.code} — {c.title}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">Day of Week</label>
            <select
              value={formDay}
              onChange={(e) => setFormDay(e.target.value as DayOfWeek)}
              className="w-full min-h-[44px] bg-slate-100/80 dark:bg-slate-800 border border-slate-200 dark:border-white/10 rounded-2xl px-3 py-2 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-royal-500"
            >
              {DAYS.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">Start Time</label>
              <input
                type="time"
                value={formStartTime}
                onChange={(e) => setFormStartTime(e.target.value)}
                required
                className="w-full min-h-[44px] bg-slate-100/80 dark:bg-slate-800 border border-slate-200 dark:border-white/10 rounded-2xl px-3 py-2 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-royal-500"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">End Time</label>
              <input
                type="time"
                value={formEndTime}
                onChange={(e) => setFormEndTime(e.target.value)}
                required
                className="w-full min-h-[44px] bg-slate-100/80 dark:bg-slate-800 border border-slate-200 dark:border-white/10 rounded-2xl px-3 py-2 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-royal-500"
              />
            </div>
          </div>

          <div>
            <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">Lecture Venue</label>
            <input
              type="text"
              value={formVenue}
              onChange={(e) => setFormVenue(e.target.value)}
              placeholder="e.g. Science Lecture Theatre (SLT)"
              required
              className="w-full min-h-[44px] bg-slate-100/80 dark:bg-slate-800 border border-slate-200 dark:border-white/10 rounded-2xl px-3 py-2 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-royal-500"
            />
          </div>

          <div>
            <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">Lecturer</label>
            <input
              type="text"
              value={formLecturer}
              onChange={(e) => setFormLecturer(e.target.value)}
              placeholder="e.g. Dr. A. E. Effiong"
              required
              className="w-full min-h-[44px] bg-slate-100/80 dark:bg-slate-800 border border-slate-200 dark:border-white/10 rounded-2xl px-3 py-2 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-royal-500"
            />
          </div>

          <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100 dark:border-white/10">
            <button
              type="button"
              disabled={isSaving}
              onClick={() => setShowAddModal(false)}
              className="min-h-[44px] px-4 py-2 rounded-2xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 font-semibold ios-press"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSaving}
              className="min-h-[44px] px-5 py-2 rounded-2xl bg-royal-600 hover:bg-royal-500 text-white font-semibold shadow-sm flex items-center gap-1.5 disabled:opacity-50 ios-press"
            >
              {isSaving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              <span>{isSaving ? 'Saving…' : 'Save Class'}</span>
            </button>
          </div>
        </form>
      </IosModalSheet>
    </div>
  );
};
