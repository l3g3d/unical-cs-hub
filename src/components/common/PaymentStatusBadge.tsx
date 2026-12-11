import React from 'react';
import { PaymentStatus } from '../../types';
import { CheckCircle2, Clock, XCircle, AlertCircle } from 'lucide-react';

interface Props {
  status: PaymentStatus;
  size?: 'sm' | 'md' | 'lg';
}

export const PaymentStatusBadge: React.FC<Props> = ({ status, size = 'md' }) => {
  const sizeClasses = {
    sm: 'text-[11px] font-semibold px-2.5 py-0.5 gap-1',
    md: 'text-xs font-semibold px-3 py-1 gap-1.5',
    lg: 'text-xs sm:text-sm font-semibold px-3.5 py-1.5 gap-2',
  }[size];

  switch (status) {
    case 'APPROVED':
      return (
        <span className={`inline-flex items-center rounded-full bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30 ${sizeClasses}`}>
          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 flex-shrink-0" />
          <span>Access Approved</span>
        </span>
      );
    case 'PENDING':
      return (
        <span className={`inline-flex items-center rounded-full bg-amber-500/15 text-amber-800 dark:text-amber-300 border border-amber-500/30 ${sizeClasses}`}>
          <Clock className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 animate-pulse flex-shrink-0" />
          <span>Pending Verification</span>
        </span>
      );
    case 'REJECTED':
      return (
        <span className={`inline-flex items-center rounded-full bg-rose-500/15 text-rose-700 dark:text-rose-300 border border-rose-500/30 ${sizeClasses}`}>
          <XCircle className="w-3.5 h-3.5 text-rose-600 dark:text-rose-400 flex-shrink-0" />
          <span>Payment Rejected</span>
        </span>
      );
    case 'UNPAID':
    default:
      return (
        <span className={`inline-flex items-center rounded-full bg-slate-200/80 dark:bg-navy-800 text-slate-700 dark:text-slate-300 border border-slate-300/70 dark:border-navy-700 ${sizeClasses}`}>
          <AlertCircle className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400 flex-shrink-0" />
          <span>₦1,000 Unpaid</span>
        </span>
      );
  }
};
