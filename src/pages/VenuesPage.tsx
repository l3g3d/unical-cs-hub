import React, { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { useData } from '../context/DataContext';
import { PageHeroBanner } from '../components/ui/IosPrimitives';
import {
  MapPin,
  AlertTriangle,
  Edit3,
  Building2,
  Clock,
  Users,
  AlertCircle,
  Loader2,
} from 'lucide-react';

export const VenuesPage: React.FC = () => {
  const { user, isAdmin } = useAuth();
  const { venues, updateVenue } = useData();

  const [editingVenue, setEditingVenue] = useState<string | null>(null);
  const [newVenueName, setNewVenueName] = useState('');
  const [changeNotice, setChangeNotice] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  const canManage = isAdmin || user?.role === 'admin';

  const handleStartEdit = (courseCode: string, currentVenue: string) => {
    setSaveError(null);
    setEditingVenue(courseCode);
    setNewVenueName(currentVenue);
    setChangeNotice('Notice: Venue relocated for upcoming lecture sessions. Please be seated 10 mins early.');
  };

  const handleSaveVenue = async (courseCode: string) => {
    if (!newVenueName.trim()) {
      setSaveError('Venue name cannot be empty.');
      return;
    }
    setSaveError(null);
    setIsSaving(true);
    try {
      const res = await updateVenue(courseCode, newVenueName.trim(), changeNotice.trim());
      if (res.success) {
        setEditingVenue(null);
      } else {
        setSaveError(res.error || 'Failed to update venue on server.');
      }
    } catch (err: any) {
      setSaveError(err?.message || 'Error updating venue.');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto animate-fade-in">
      <PageHeroBanner
        badge={
          <>
            <Building2 className="w-3.5 h-3.5" />
            <span>Departmental Lecture Locations</span>
          </>
        }
        title="Lecture Venues & Relocation Notices"
        subtitle="Know where each lecture holds across UNICAL campus with live relocation highlights."
      />

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {venues.map((venue) => {
          const isBeingEdited = editingVenue === venue.courseCode;

          return (
            <div
              key={venue.id}
              className={`ios-surface p-4 sm:p-6 transition relative overflow-hidden flex flex-col justify-between ${
                venue.isChanged
                  ? 'border-amber-300/90 dark:border-amber-600/60 ring-2 ring-amber-200/40 dark:ring-amber-900/30'
                  : ''
              }`}
            >
              {venue.isChanged && (
                <div className="bg-amber-400 text-navy-950 font-bold text-[10px] uppercase tracking-wider px-3.5 py-1 absolute top-0 right-0 rounded-bl-2xl flex items-center gap-1 shadow-xs">
                  <AlertTriangle className="w-3 h-3" />
                  <span>Relocated</span>
                </div>
              )}

              <div>
                <div className="flex items-center gap-2 mb-2.5 pr-20">
                  <span className="font-bold text-[11px] bg-royal-100 dark:bg-royal-950/70 text-royal-800 dark:text-royal-300 px-2.5 py-0.5 rounded-lg">
                    {venue.courseCode}
                  </span>
                  <span className="text-xs text-slate-500 dark:text-slate-400 font-medium truncate">
                    {venue.courseName}
                  </span>
                </div>

                {isBeingEdited ? (
                  <div className="space-y-3 my-3 p-4 bg-slate-100/80 dark:bg-slate-800/80 rounded-2xl border border-slate-200 dark:border-white/10 text-xs">
                    {saveError && (
                      <div className="bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800/60 text-rose-700 dark:text-rose-300 p-2.5 rounded-xl flex items-start gap-2">
                        <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5" />
                        <span>{saveError}</span>
                      </div>
                    )}
                    <div>
                      <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">New Venue</label>
                      <input
                        type="text"
                        value={newVenueName}
                        onChange={(e) => setNewVenueName(e.target.value)}
                        className="w-full min-h-[42px] bg-white dark:bg-slate-900 border border-slate-200 dark:border-white/10 rounded-xl px-3 py-2 text-xs text-slate-900 dark:text-white"
                      />
                    </div>
                    <div>
                      <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">Relocation Notice</label>
                      <input
                        type="text"
                        value={changeNotice}
                        onChange={(e) => setChangeNotice(e.target.value)}
                        className="w-full min-h-[42px] bg-white dark:bg-slate-900 border border-slate-200 dark:border-white/10 rounded-xl px-3 py-2 text-xs text-slate-900 dark:text-white"
                      />
                    </div>
                    <div className="flex gap-2 justify-end pt-1">
                      <button
                        type="button"
                        disabled={isSaving}
                        onClick={() => setEditingVenue(null)}
                        className="min-h-[40px] px-4 py-1.5 rounded-xl bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-semibold ios-press"
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        disabled={isSaving}
                        onClick={() => handleSaveVenue(venue.courseCode)}
                        className="min-h-[40px] px-4 py-1.5 rounded-xl bg-royal-600 hover:bg-royal-500 text-white font-semibold text-xs shadow-xs flex items-center gap-1.5 disabled:opacity-50 ios-press"
                      >
                        {isSaving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                        <span>{isSaving ? 'Updating…' : 'Update Venue'}</span>
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="my-3">
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 uppercase tracking-wider font-semibold">
                      Assigned Hall
                    </div>
                    <div className="text-base sm:text-lg font-extrabold text-slate-900 dark:text-white flex items-center gap-2 mt-1">
                      <MapPin className="w-4 h-4 text-royal-600 dark:text-royal-400 flex-shrink-0" />
                      <span>{venue.venueName}</span>
                    </div>

                    {venue.changeNotice && (
                      <div className="mt-3 p-3 bg-amber-50/90 dark:bg-amber-950/40 rounded-2xl border border-amber-200/80 dark:border-amber-800/50 text-xs text-amber-900 dark:text-amber-200 flex items-start gap-2">
                        <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400 flex-shrink-0 mt-0.5" />
                        <span>{venue.changeNotice}</span>
                      </div>
                    )}
                  </div>
                )}

                <div className="pt-3.5 border-t border-slate-100 dark:border-white/10 flex flex-wrap items-center justify-between text-xs text-slate-500 dark:text-slate-400 gap-2">
                  <div className="flex items-center gap-1.5">
                    <Clock className="w-3.5 h-3.5" />
                    <span>{venue.dayTime}</span>
                  </div>

                  {venue.capacity && (
                    <div className="flex items-center gap-1 text-[11px]">
                      <Users className="w-3.5 h-3.5" />
                      <span>~{venue.capacity} seats</span>
                    </div>
                  )}
                </div>
              </div>

              {canManage && !isBeingEdited && (
                <div className="pt-3.5 mt-3.5 border-t border-slate-100 dark:border-white/10 flex justify-end">
                  <button
                    onClick={() => handleStartEdit(venue.courseCode, venue.venueName)}
                    className="min-h-[38px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs text-royal-600 dark:text-royal-400 hover:bg-royal-50 dark:hover:bg-royal-950/40 font-semibold transition ios-press"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                    <span>Relocate Venue</span>
                  </button>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};
