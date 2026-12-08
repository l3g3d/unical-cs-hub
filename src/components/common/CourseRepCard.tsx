import React from 'react';
import { CourseRepresentative } from '../../types';
import { ApiSync } from '../../lib/apiSync';
import { Phone, Mail, Award, MessageSquare } from 'lucide-react';

interface Props {
  rep: CourseRepresentative;
  onContactClick?: () => void;
}

export const CourseRepCard: React.FC<Props> = ({ rep, onContactClick }) => {
  const resolvedPhoto = ApiSync.getAuthorizedFileUrl(rep.photoUrl) || rep.photoUrl;

  return (
    <div className="bg-gradient-to-br from-navy-900 via-navy-850 to-royal-950 text-white rounded-3xl p-5 sm:p-6 shadow-ios relative overflow-hidden border border-white/10">
      <div className="absolute -top-16 -right-16 w-48 h-48 bg-royal-500/15 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute -bottom-12 -left-10 w-36 h-36 bg-royal-600/20 rounded-full blur-2xl pointer-events-none" />

      <div className="relative z-10 flex flex-col sm:flex-row items-center sm:items-start gap-4 sm:gap-5">
        <div className="relative flex-shrink-0">
          <img
            src={resolvedPhoto}
            alt={rep.fullName}
            className="w-24 h-24 sm:w-28 sm:h-28 rounded-[22px] object-cover border-2 border-white/25 shadow-lg"
            onError={(e) => {
              (e.target as HTMLImageElement).src =
                'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=400&q=80';
            }}
          />
          <div className="absolute -bottom-2 -right-2 bg-royal-600 text-white p-1.5 rounded-xl shadow-lg border border-white/25">
            <Award className="w-4 h-4" />
          </div>
        </div>

        <div className="flex-1 text-center sm:text-left min-w-0 w-full">
          <div className="inline-flex items-center gap-1.5 px-3 py-0.5 rounded-full bg-white/10 backdrop-blur-sm text-royal-200 text-[11px] font-semibold uppercase tracking-wider mb-2 border border-white/15">
            {rep.level} • Leadership
          </div>
          <h3 className="text-lg sm:text-2xl font-bold tracking-tight text-white mb-0.5 break-words">
            {rep.fullName}
          </h3>
          <p className="text-xs sm:text-sm text-royal-200 font-medium">{rep.position}</p>
          <p className="text-[11px] text-slate-300/90 mb-4">{rep.department}</p>

          <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2 text-xs text-slate-200 pt-3 border-t border-white/10">
            <a
              href={`tel:${rep.phone}`}
              className="min-h-[38px] inline-flex items-center gap-1.5 hover:bg-white/15 transition bg-white/10 px-3 py-1.5 rounded-xl border border-white/10 max-w-full"
            >
              <Phone className="w-3.5 h-3.5 text-royal-300 flex-shrink-0" />
              <span className="break-all">{rep.phone}</span>
            </a>
            <a
              href={`mailto:${rep.email}`}
              className="min-h-[38px] inline-flex items-center gap-1.5 hover:bg-white/15 transition bg-white/10 px-3 py-1.5 rounded-xl border border-white/10 max-w-full min-w-0"
            >
              <Mail className="w-3.5 h-3.5 text-royal-300 flex-shrink-0" />
              <span className="truncate">{rep.email}</span>
            </a>
            {onContactClick && (
              <button
                type="button"
                onClick={onContactClick}
                className="min-h-[38px] w-full sm:w-auto inline-flex items-center justify-center gap-1.5 bg-royal-600 hover:bg-royal-500 text-white font-semibold px-3.5 py-1.5 rounded-xl transition shadow-sm sm:ml-auto active:scale-[0.98]"
              >
                <MessageSquare className="w-3.5 h-3.5" />
                <span>Message Rep</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
