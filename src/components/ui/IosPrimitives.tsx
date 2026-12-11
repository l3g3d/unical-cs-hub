import React from 'react';
import { ChevronRight, X } from 'lucide-react';

interface HeroProps {
  badge?: React.ReactNode;
  badgeIcon?: React.ReactNode;
  badgeText?: string;
  title: string;
  subtitle?: React.ReactNode;
  rightSlot?: React.ReactNode;
}

export const PageHeroBanner: React.FC<HeroProps> = ({
  badge,
  badgeIcon,
  badgeText,
  title,
  subtitle,
  rightSlot,
}) => (
  <section className="relative overflow-hidden rounded-2xl sm:rounded-3xl bg-gradient-to-br from-navy-950 via-navy-900 to-royal-900 text-white p-5 sm:p-7 shadow-ios border border-white/10">
    <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-4 sm:gap-5">
      <div className="space-y-2 max-w-2xl min-w-0">
        {(badge || badgeText) && (
          <div className="inline-flex flex-wrap items-center gap-1.5 px-3 py-1 rounded-full bg-white/10 backdrop-blur-md text-royal-200 text-[11px] font-semibold border border-white/15 max-w-full">
            {badge ? (
              badge
            ) : (
              <>
                {badgeIcon}
                <span>{badgeText}</span>
              </>
            )}
          </div>
        )}
        <h1 className="text-xl sm:text-3xl font-extrabold tracking-[-0.025em] text-white leading-tight break-words">
          {title}
        </h1>
        {subtitle && (
          <div className="text-xs sm:text-sm text-slate-300/95 leading-relaxed break-words">
            {subtitle}
          </div>
        )}
      </div>

      {rightSlot && <div className="w-full md:w-auto flex-shrink-0 max-w-full">{rightSlot}</div>}
    </div>
  </section>
);

export interface SegmentedOption<T extends string> {
  value: T;
  label: string;
  badge?: number | string;
}

interface SegmentedControlProps<T extends string> {
  options: SegmentedOption<T>[];
  value: T;
  onChange: (value: T) => void;
  className?: string;
}

export function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
  className = '',
}: SegmentedControlProps<T>) {
  return (
    <div
      role="tablist"
      className={`inline-flex items-center gap-1 p-1.5 rounded-2xl bg-slate-200/80 dark:bg-navy-900/90 border border-slate-200/60 dark:border-navy-800 overflow-x-auto scrollbar-none max-w-full ${className}`}
    >
      {options.map((opt) => {
        const active = opt.value === value;
        return (
          <button
            key={opt.value}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(opt.value)}
            className={`min-h-[38px] px-3.5 py-1.5 rounded-[12px] text-xs font-semibold whitespace-nowrap transition duration-200 flex items-center gap-1.5 active:scale-[0.98] ${
              active
                ? 'bg-white dark:bg-royal-600 text-navy-950 dark:text-white shadow-ios-pill'
                : 'text-slate-600 dark:text-slate-300 hover:text-navy-900 dark:hover:text-white'
            }`}
          >
            <span>{opt.label}</span>
            {opt.badge !== undefined && Number(opt.badge) > 0 && (
              <span
                className={`text-[10px] font-bold px-1.5 py-0.5 rounded-full leading-none ${
                  active
                    ? 'bg-royal-100 text-royal-800 dark:bg-white/20 dark:text-white'
                    : 'bg-slate-300/80 dark:bg-navy-800 text-slate-700 dark:text-slate-300'
                }`}
              >
                {opt.badge}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}

interface InsetSectionProps {
  title?: string;
  footer?: string;
  children: React.ReactNode;
  className?: string;
}

export const InsetGroupedSection: React.FC<InsetSectionProps> = ({
  title,
  footer,
  children,
  className = '',
}) => (
  <div className={`space-y-1.5 ${className}`}>
    {title && (
      <div className="px-4 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
        {title}
      </div>
    )}
    <div className="bg-white dark:bg-navy-900 rounded-3xl border border-slate-200/80 dark:border-navy-800 shadow-card overflow-hidden divide-y divide-slate-100 dark:divide-navy-800/80">
      {children}
    </div>
    {footer && (
      <div className="px-4 text-[11px] text-slate-500 dark:text-slate-400">
        {footer}
      </div>
    )}
  </div>
);

interface InsetRowProps {
  icon?: React.ReactNode;
  iconBg?: string;
  title: string;
  subtitle?: string;
  trailing?: React.ReactNode;
  onClick?: () => void;
  showChevron?: boolean;
}

export const InsetRow: React.FC<InsetRowProps> = ({
  icon,
  iconBg = 'bg-royal-50 text-royal-600 dark:bg-royal-950/60 dark:text-royal-400',
  title,
  subtitle,
  trailing,
  onClick,
  showChevron = false,
}) => {
  const Tag = onClick ? 'button' : 'div';
  return (
    <Tag
      {...(onClick ? { type: 'button' as const, onClick } : {})}
      className={`w-full px-4 py-3.5 min-h-[52px] flex items-center justify-between gap-3 text-left transition ${
        onClick
          ? 'hover:bg-slate-50/90 dark:hover:bg-navy-800/60 active:bg-slate-100 dark:active:bg-navy-800 cursor-pointer'
          : ''
      }`}
    >
      <div className="flex items-center gap-3 min-w-0">
        {icon && (
          <div className={`w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0 ${iconBg}`}>
            {icon}
          </div>
        )}
        <div className="min-w-0">
          <div className="text-xs sm:text-sm font-semibold text-navy-950 dark:text-white truncate">
            {title}
          </div>
          {subtitle && (
            <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate mt-0.5">
              {subtitle}
            </div>
          )}
        </div>
      </div>

      <div className="flex items-center gap-2 flex-shrink-0">
        {trailing}
        {showChevron && <ChevronRight className="w-4 h-4 text-slate-400" />}
      </div>
    </Tag>
  );
};

interface ModalSheetProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  icon?: React.ReactNode;
  maxWidth?: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
}

export const IosModalSheet: React.FC<ModalSheetProps> = ({
  isOpen,
  onClose,
  title,
  subtitle,
  icon,
  maxWidth = 'max-w-lg',
  children,
  footer,
}) => {
  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center sm:p-5 bg-navy-950/65 backdrop-blur-md animate-fade-in"
      role="dialog"
      aria-modal="true"
    >
      <div
        className={`w-full ${maxWidth} bg-white dark:bg-[#0F1D32] rounded-t-3xl sm:rounded-3xl border border-slate-200/80 dark:border-white/10 shadow-2xl overflow-hidden max-h-[92dvh] flex flex-col`}
      >
        {/* Mobile swipe pill indicator */}
        <div className="sm:hidden pt-2.5 pb-1 flex justify-center bg-white dark:bg-[#0F1D32]">
          <div className="w-10 h-1 rounded-full bg-slate-300 dark:bg-slate-700" />
        </div>

        {/* Header */}
        <div className="px-4 sm:px-5 py-3.5 sm:py-4 border-b border-slate-100 dark:border-white/10 flex items-center justify-between gap-3 bg-white/95 dark:bg-[#0F1D32]/95">
          <div className="flex items-center gap-3 min-w-0">
            {icon && (
              <div className="w-9 h-9 rounded-2xl bg-royal-50 dark:bg-royal-950/70 text-royal-600 dark:text-royal-400 flex items-center justify-center flex-shrink-0">
                {icon}
              </div>
            )}
            <div className="min-w-0">
              <h3 className="text-sm sm:text-base font-bold text-navy-950 dark:text-white truncate">
                {title}
              </h3>
              {subtitle && (
                <p className="text-[11px] text-slate-500 dark:text-slate-400 line-clamp-2 sm:truncate">
                  {subtitle}
                </p>
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="w-9 h-9 rounded-full bg-slate-100 dark:bg-navy-800 hover:bg-slate-200 dark:hover:bg-navy-700 text-slate-600 dark:text-slate-300 flex items-center justify-center transition flex-shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className={`p-4 sm:p-5 overflow-y-auto overflow-x-hidden flex-1 ${footer ? '' : 'pb-safe'}`}>{children}</div>

        {/* Optional Footer */}
        {footer && (
          <div className="px-5 py-3.5 pb-safe bg-slate-50/90 dark:bg-navy-950/70 border-t border-slate-100 dark:border-navy-800">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
};

interface EmptyStateProps {
  icon: React.ReactNode;
  title: string;
  description?: string;
  action?: React.ReactNode;
}

export const EmptyState: React.FC<EmptyStateProps> = ({ icon, title, description, action }) => (
  <div className="ios-surface p-8 sm:p-10 text-center flex flex-col items-center justify-center">
    <div className="w-12 h-12 rounded-2xl bg-slate-100 dark:bg-[#162742] border border-slate-200/70 dark:border-white/10 text-slate-500 dark:text-slate-300 flex items-center justify-center mb-3">
      {icon}
    </div>
    <h4 className="text-sm font-bold text-slate-900 dark:text-white">{title}</h4>
    {description && (
      <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 max-w-sm leading-relaxed">{description}</p>
    )}
    {action && <div className="mt-4">{action}</div>}
  </div>
);
