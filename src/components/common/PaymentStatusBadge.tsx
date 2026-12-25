import React from 'react';
import { PaymentStatus } from '../../types';
import { CheckCircle2, Clock, XCircle, AlertCircle } from 'lucide-react';

interface Props {
  status: PaymentStatus;
  size?: 'sm' | 'md' | 'lg';
  variant?: 'default' | 'banner';
}

export const PaymentStatusBadge: React.FC<Props> = ({ status, size = 'md', variant = 'default' }) => {
  const sizeClasses = {
    sm: 'text-[11px] font-semibold px-2.5 py-0.5 gap-1',
    md: 'text-xs font-semibold px-3 py-1 gap-1.5',
    lg: 'text-xs sm:text-sm font-semibold px-3.5 py-1.5 gap-2',
  }[size];

  switch (status) {
    case 'APPROVED':
      return variant === 'banner' ? (
        <span className={`inline-flex items-center rounded-full bg-emerald-500/20 text-emerald-200 border border-emerald-400/35 ${sizeClasses}`}>
          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-300 flex-shrink-0" />
          <span>Access Approved</span>
        </span>
      ) : (
        <span className={`inline-flex items-center rounded-full bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30 ${sizeClasses}`}>
          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 flex-shrink-0" />
          <span>Access Approved</span>
        </span>
      );
    case 'PENDING':
      return variant === 'banner' ? (
        <span className={`inline-flex items-center rounded-full bg-amber-500/20 text-amber-200 border border-amber-400/35 ${sizeClasses}`}>
          <Clock className="w-3.5 h-3.5 text-amber-300 flex-shrink-0" />
          <span>Pending Verification</span>
        </span>
      ) : (
        <span className={`inline-flex items-center rounded-full bg-amber-500/15 text-amber-800 dark:text-amber-300 border border-amber-500/30 ${sizeClasses}`}>
          <Clock className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 flex-shrink-0" />
          <span>Pending Verification</span>
        </span>
      );
    case 'REJECTED':
      return variant === 'banner' ? (
        <span className={`inline-flex items-center rounded-full bg-rose-500/20 text-rose-200 border border-rose-400/35 ${sizeClasses}`}>
          <XCircle className="w-3.5 h-3.5 text-rose-300 flex-shrink-0" />
          <span>Payment Rejected</span>
        </span>
      ) : (
        <span className={`inline-flex items-center rounded-full bg-rose-500/15 text-rose-700 dark:text-rose-300 border border-rose-500/30 ${sizeClasses}`}>
          <XCircle className="w-3.5 h-3.5 text-rose-600 dark:text-rose-400 flex-shrink-0" />
          <span>Payment Rejected</span>
        </span>
      );
    case 'UNPAID':
    default:
      return variant === 'banner' ? (
        <span className={`inline-flex items-center rounded-full bg-white/15 text-slate-100 border border-white/25 ${sizeClasses}`}>
          <AlertCircle className="w-3.5 h-3.5 text-slate-200 flex-shrink-0" />
          <span>₦1,000 Unpaid</span>
        </span>
      ) : (
        <span className={`inline-flex items-center rounded-full bg-slate-200/80 dark:bg-navy-800 text-slate-700 dark:text-slate-300 border border-slate-300/70 dark:border-navy-700 ${sizeClasses}`}>
          <AlertCircle className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400 flex-shrink-0" />
          <span>₦1,000 Unpaid</span>
        </span>
      );
  }
};
