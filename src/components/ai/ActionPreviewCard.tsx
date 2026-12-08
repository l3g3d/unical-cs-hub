import React, { useState } from 'react';
import { AiProposedAction } from '../../types';
import {
  Check,
  X,
  Calendar,
  MapPin,
  FileEdit,
  Bell,
  Loader2,
  BookOpen,
  Award,
  Trash2,
  AlertTriangle,
} from 'lucide-react';

interface Props {
  action: AiProposedAction;
  onConfirm: (action: AiProposedAction) => Promise<void>;
  onCancel: (action: AiProposedAction) => void;
}

export const ActionPreviewCard: React.FC<Props> = ({ action, onConfirm, onCancel }) => {
  const [isExecuting, setIsExecuting] = useState(false);
  const isDestructive = action.type.startsWith('DELETE_');

  const getActionIcon = () => {
    if (isDestructive) {
      return <Trash2 className="w-4 h-4 text-rose-600 dark:text-rose-400" />;
    }
    switch (action.type) {
      case 'ADD_TIMETABLE_CLASS':
      case 'EDIT_TIMETABLE_CLASS':
        return <Calendar className="w-4 h-4 text-royal-600 dark:text-royal-400" />;
      case 'CHANGE_VENUE':
        return <MapPin className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />;
      case 'CREATE_ASSIGNMENT':
        return <FileEdit className="w-4 h-4 text-purple-600 dark:text-purple-400" />;
      case 'UPLOAD_NOTE':
        return <BookOpen className="w-4 h-4 text-royal-600 dark:text-royal-400" />;
      case 'UPDATE_COURSE_REP':
        return <Award className="w-4 h-4 text-amber-600 dark:text-amber-400" />;
      case 'PUBLISH_ANNOUNCEMENT':
      case 'CREATE_EVENT':
      default:
        return <Bell className="w-4 h-4 text-amber-600 dark:text-amber-400" />;
    }
  };

  const handleConfirm = async () => {
    setIsExecuting(true);
    try {
      await onConfirm(action);
    } finally {
      setIsExecuting(false);
    }
  };

  return (
    <div
      className={`border rounded-[20px] p-4 my-2 text-left shadow-sm ${
        isDestructive
          ? 'bg-rose-50/80 dark:bg-rose-950/30 border-rose-300 dark:border-rose-800/60'
          : 'bg-slate-50/90 dark:bg-slate-800/70 border-royal-200/80 dark:border-white/10'
      }`}
    >
      <div className="flex items-center justify-between gap-2 mb-2.5 pb-2 border-b border-slate-200/80 dark:border-white/10">
        <div className="flex items-center gap-2">
          <div
            className={`p-1.5 rounded-xl border ${
              isDestructive
                ? 'bg-rose-100 dark:bg-rose-950 border-rose-200 dark:border-rose-800/60'
                : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-white/10'
            }`}
          >
            {getActionIcon()}
          </div>
          <span
            className={`text-[11px] font-bold uppercase tracking-wider ${
              isDestructive ? 'text-rose-800 dark:text-rose-200' : 'text-slate-900 dark:text-white'
            }`}
          >
            {action.type.replace(/_/g, ' ')}
          </span>
        </div>
        <span
          className={`text-[10px] font-bold px-2.5 py-0.5 rounded-full ${
            action.status === 'EXECUTED'
              ? 'bg-emerald-100 dark:bg-emerald-950/70 text-emerald-700 dark:text-emerald-300'
              : action.status === 'CANCELLED'
              ? 'bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-300'
              : isDestructive
              ? 'bg-rose-100 dark:bg-rose-950/80 text-rose-700 dark:text-rose-300'
              : 'bg-amber-100 dark:bg-amber-950/80 text-amber-800 dark:text-amber-300'
          }`}
        >
          {action.status === 'PENDING' && isDestructive ? 'CONFIRMATION NEEDED' : action.status}
        </span>
      </div>

      {isDestructive && action.status === 'PENDING' && (
        <div className="flex items-center gap-2 text-[11px] font-medium text-rose-800 dark:text-rose-200 bg-rose-100/80 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800/50 rounded-xl px-3 py-2 mb-2.5">
          <AlertTriangle className="w-3.5 h-3.5 text-rose-600 dark:text-rose-400 shrink-0" />
          <span>Permanent Action: This record will be deleted for all students.</span>
        </div>
      )}

      <p className="text-xs sm:text-sm font-semibold text-slate-900 dark:text-white mb-3">
        {action.summary}
      </p>

      <div className="bg-white dark:bg-slate-900/90 rounded-2xl p-3 mb-3 border border-slate-200/80 dark:border-white/10 text-xs space-y-1.5">
        {Object.entries(action.details).map(([key, val]) => (
          <div key={key} className="flex flex-wrap justify-between items-start gap-x-3 gap-y-0.5 py-0.5">
            <span className="text-slate-500 dark:text-slate-400 capitalize">
              {key.replace(/([A-Z])/g, ' $1')}:
            </span>
            <span className="font-semibold text-slate-900 dark:text-slate-100 break-all sm:truncate sm:max-w-[220px]">
              {typeof val === 'object' ? JSON.stringify(val) : String(val)}
            </span>
          </div>
        ))}
      </div>

      {action.status === 'PENDING' && (
        <div className="flex items-center gap-2 pt-1">
          <button
            onClick={handleConfirm}
            disabled={isExecuting}
            className={`flex-1 min-h-[40px] inline-flex items-center justify-center gap-1.5 text-white font-semibold py-2 px-3 rounded-xl text-xs transition shadow-xs disabled:opacity-50 ios-press ${
              isDestructive
                ? 'bg-rose-600 hover:bg-rose-700'
                : 'bg-royal-600 hover:bg-royal-500'
            }`}
          >
            {isExecuting ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : isDestructive ? (
              <Trash2 className="w-3.5 h-3.5" />
            ) : (
              <Check className="w-3.5 h-3.5" />
            )}
            <span>{isDestructive ? 'Confirm Deletion' : 'Confirm & Execute'}</span>
          </button>
          <button
            onClick={() => onCancel(action)}
            disabled={isExecuting}
            className="min-h-[40px] inline-flex items-center justify-center gap-1 bg-slate-200 dark:bg-slate-700 hover:bg-slate-300 dark:hover:bg-slate-600 text-slate-700 dark:text-slate-200 font-semibold py-2 px-3.5 rounded-xl text-xs transition disabled:opacity-50 ios-press"
          >
            <X className="w-3.5 h-3.5" />
            <span>Cancel</span>
          </button>
        </div>
      )}

      {action.status === 'EXECUTED' && (
        <div className="text-[11px] text-emerald-700 dark:text-emerald-300 font-medium flex items-center gap-1.5 mt-1">
          <Check className="w-3.5 h-3.5" />
          <span>Confirmed and persisted to central database.</span>
        </div>
      )}

      {action.status === 'CANCELLED' && (
        <div className="text-[11px] text-slate-500 dark:text-slate-400 font-medium flex items-center gap-1.5 mt-1">
          <X className="w-3.5 h-3.5" />
          <span>Action was cancelled.</span>
        </div>
      )}
    </div>
  );
};
