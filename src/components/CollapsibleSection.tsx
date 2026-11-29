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
  borderClass = 'border-[#253142]',
  bgClass = 'bg-[#111720]',
  headerBgClass = '',
  testId,
  children,
}) => {
  return (
    <section
      id={id}
      data-testid={testId}
      className={`rounded-2xl border ${borderClass} ${bgClass} overflow-hidden scroll-mt-20`}
    >
      <button
        type="button"
        onClick={() => {
          playDatapadTone('nav');
          onToggle();
        }}
        aria-expanded={open}
        className={`w-full min-h-[52px] flex items-center justify-between gap-3 px-4 sm:px-5 py-3.5 text-left transition-colors hover:bg-[#161F2C]/80 focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#E0A43E] ${headerBgClass}`}
      >
        <div className="min-w-0 flex-1 space-y-0.5">
          <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5">
            <h3 className="font-display text-lg sm:text-xl font-bold tracking-wide text-white inline-flex items-center gap-2 min-w-0">
              {icon && <span className="shrink-0 flex items-center">{icon}</span>}
              <span className="truncate">{title}</span>
            </h3>
            {meta && (
              <span className={`font-mono-tabular text-xs font-semibold whitespace-nowrap shrink-0 ${metaAccentClass}`}>
                {meta}
              </span>
            )}
          </div>
          {subtitle && (
            <p className="text-xs text-[#8FA0B5] leading-snug line-clamp-2">{subtitle}</p>
          )}
        </div>

        <span
          className="w-8 h-8 rounded-lg border border-[#253142] bg-[#0D131B] flex items-center justify-center text-[#94A3B8] shrink-0"
          aria-hidden="true"
        >
          {open ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
        </span>
      </button>

      {open && <div className="border-t border-[#1E2937]">{children}</div>}
    </section>
  );
};
