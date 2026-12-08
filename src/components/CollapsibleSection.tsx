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
  compact?: boolean;
  testId?: string;
  children: React.ReactNode;
}

export const CollapsibleSection: React.FC<CollapsibleSectionProps> = ({
  id,
  title,
  subtitle,
  meta,
  metaAccentClass = 'text-[var(--theme-accent,#E0A43E)]',
  icon,
  open,
  onToggle,
  borderClass = 'border-[#29384D]/85',
  bgClass = 'holo-glass',
  headerBgClass = '',
  compact = false,
  testId,
  children,
}) => {
  return (
    <section
      id={id}
      data-testid={testId}
      data-collapsed={open ? 'false' : 'true'}
      className={`rounded-2xl border ${borderClass} ${bgClass} overflow-hidden scroll-mt-20 transition-colors`}
    >
      <button
        type="button"
        onClick={() => {
          playDatapadTone('nav');
          onToggle();
        }}
        aria-expanded={open}
        className={`w-full ${
          compact ? 'min-h-[44px] px-3.5 py-2.5' : 'datapad-collapsible-header'
        } flex items-center justify-between gap-3 text-left transition-colors hover:bg-white/[0.03] focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[var(--theme-accent,#E0A43E)] ${headerBgClass}`}
      >
        <div className="min-w-0 flex-1 space-y-0.5">
          <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5">
            <h3
              className={`font-display ${
                compact ? 'text-base' : 'text-lg sm:text-xl'
              } font-bold tracking-wide text-white inline-flex items-center gap-2 min-w-0`}
            >
              {icon && <span className="shrink-0 flex items-center">{icon}</span>}
              <span className="truncate">{title}</span>
            </h3>
            {meta && (
              <span
                className={`font-mono-tabular text-[11px] sm:text-xs font-semibold whitespace-nowrap shrink-0 ${metaAccentClass}`}
              >
                {meta}
              </span>
            )}
          </div>
          {subtitle && (
            <p className="text-xs text-[#94A6BA] leading-snug line-clamp-2">{subtitle}</p>
          )}
        </div>

        <span
          className="w-8 h-8 rounded-lg border border-white/10 bg-[#0A1019]/80 flex items-center justify-center text-[#9FB0C3] shrink-0"
          aria-hidden="true"
        >
          {open ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
        </span>
      </button>

      {open && <div className="border-t border-white/[0.07]">{children}</div>}
    </section>
  );
};
