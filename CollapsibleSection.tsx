import React from 'react';
import { ChevronDown, ChevronUp } from 'lucide-react';
import { playDatapadTone } from '../engine/sound';

export interface CollapsibleSectionProps {
  id?: string;
  title: string;
  subtitle?: string;
  meta?: string;
  metaAccentClass?: string;
  icon?: React.ReactNode;
  open: boolean;
  onToggle: () => void;
  borderClass?: string;
  bgClass?: string;
  headerBgClass?: string;
  testId?: string;
  children: React.ReactNode;
}

export const CollapsibleSection: React.FC<CollapsibleSectionProps> = ({
  id,
  title,
  subtitle,
  meta,
  metaAccentClass = 'text-[#E0A43E]',
  icon,
  open,
  onToggle,
  borderClass = '',
  bgClass = '',
  headerBgClass = '',
  testId,
  children,
}) => {
  return (
    <section
      id={id}
      data-testid={testId}
      className={`holo-card rounded-2xl overflow-hidden scroll-mt-20 transition-colors ${borderClass} ${bgClass}`}
    >
      <button
        type="button"
        onClick={() => {
          playDatapadTone('nav');
          onToggle();
        }}
        aria-expanded={open}
        className={`w-full min-h-[58px] flex items-center justify-between gap-3 px-4 sm:px-5 py-3.5 text-left transition-colors hover:bg-[#162336]/75 focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#38BDF8] ${headerBgClass}`}
      >
        <div className="min-w-0 flex-1 flex items-center gap-3">
          {icon && (
            <span className="w-9 h-9 rounded-xl border border-[#38BDF8]/20 bg-[#0A1320]/90 flex items-center justify-center shrink-0 shadow-inner">
              {icon}
            </span>
          )}
          <div className="min-w-0 flex-1 space-y-0.5">
            <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5">
              <h3 className="font-display text-lg sm:text-xl font-bold tracking-wider uppercase text-white truncate">
                {title}
              </h3>
              {meta && (
                <span
                  className={`holo-pill rounded-full px-2.5 py-0.5 font-mono-tabular text-[11px] font-semibold whitespace-nowrap shrink-0 ${metaAccentClass}`}
                >
                  {meta}
                </span>
              )}
            </div>
            {subtitle && (
              <p className="text-xs text-[#8FA5BF] leading-snug line-clamp-2">{subtitle}</p>
            )}
          </div>
        </div>

        <span
          className={`w-8 h-8 rounded-lg border flex items-center justify-center shrink-0 transition-colors ${
            open
              ? 'border-[#38BDF8]/35 bg-[#0D1E30] text-[#7DD3FC]'
              : 'border-[#243449] bg-[#0B121D] text-[#7B8BA0]'
          }`}
          aria-hidden="true"
        >
          {open ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
        </span>
      </button>

      {open && <div className="border-t border-[#1E2E44]/80">{children}</div>}
    </section>
  );
};
