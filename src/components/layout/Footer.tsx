import React from 'react';
import { GraduationCap, ShieldCheck } from 'lucide-react';

interface Props {
  onOpenCreator?: () => void;
}

export const Footer: React.FC<Props> = ({ onOpenCreator }) => {
  return (
    <footer className="bg-white/70 dark:bg-navy-900/70 backdrop-blur-md text-slate-500 dark:text-slate-400 border-t border-slate-200/80 dark:border-navy-800 py-5 sm:py-6 px-4 sm:px-6 lg:px-8 mt-8 sm:mt-10 mb-20 md:mb-0">
      <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-3 sm:gap-4 text-xs">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-8 h-8 rounded-xl bg-navy-900 dark:bg-royal-600/20 flex items-center justify-center text-white dark:text-royal-400 border border-white/10 flex-shrink-0">
            <GraduationCap className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <div className="font-bold text-navy-950 dark:text-white text-xs sm:text-sm">UNICAL CS HUB</div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Department of Computer Science • University of Calabar
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-center sm:justify-end gap-3 text-[11px] text-slate-500 dark:text-slate-400">
          <div className="flex items-center gap-1.5">
            <ShieldCheck className="w-4 h-4 text-royal-600 dark:text-royal-400 flex-shrink-0" />
            <span>100 Level Academic Platform • Managed by Course Representative</span>
          </div>
          {onOpenCreator && (
            <button
              type="button"
              onClick={onOpenCreator}
              className="font-semibold text-royal-600 dark:text-royal-400 hover:underline"
            >
              About the Creator
            </button>
          )}
        </div>
      </div>
    </footer>
  );
};
