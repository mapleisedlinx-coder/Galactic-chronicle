import React from 'react';
import { ChevronDown } from 'lucide-react';
import { playDatapadTone } from '../engine/sound';
import { useCollapsiblePreference } from '../hooks/useCollapsiblePreference';

export interface CollapsibleSectionProps {
  id?: string;
  /** Optional persistent localStorage key so the section remembers its open/collapsed state. */
  sectionKey?: string;
  /** Initial open state when using uncontrolled `sectionKey` mode (defaults to true). */
  defaultOpen?: boolean;
  title: string;
  subtitle?: string;
  meta?: string;
  metaAccentClass?: string;
  icon?: React.ReactNode;
  /** Controlled open state. When omitted alongside `sectionKey`, state persists automatically. */
  open?: boolean;
  /** Controlled toggle callback. */
  onToggle?: () => void;
  borderClass?: string;
  bgClass?: string;
  headerBgClass?: string;
  compact?: boolean;
  testId?: string;
  children: React.ReactNode;
}

export const CollapsibleSection: React.FC<CollapsibleSectionProps> = ({
  id,
  sectionKey,
  defaultOpen = true,
  title,
  subtitle,
  meta,
  metaAccentClass = 'text-[var(--theme-accent,#D98A2B)]',
  icon,
  open,
  onToggle,
  borderClass = 'border-[var(--theme-border,rgba(214,224,236,0.12))]',
  bgClass = 'holo-glass',
  headerBgClass = '',
  compact = false,
  testId,
  children,
}) => {
  const isControlled = open !== undefined && onToggle !== undefined;
  const resolvedKey = !isControlled ? (sectionKey ?? id ?? title) : undefined;
  const [persistedOpen, togglePersisted] = useCollapsiblePreference(resolvedKey, defaultOpen);

  const isOpen = isControlled ? open : persistedOpen;
  const handleToggle = () => {
    playDatapadTone('nav');
    if (isControlled) {
      onToggle();
    } else {
      togglePersisted();
    }
  };

  return (
    <section
      id={id}
      data-testid={testId}
      data-wf-section={title}
      data-collapsed={isOpen ? 'false' : 'true'}
      className={`wf-section aaa-cinema-card rounded-xl border ${borderClass} ${bgClass} overflow-hidden scroll-mt-20 transition-colors`}
    >
      <button
        type="button"
        onClick={handleToggle}
        aria-expanded={isOpen}
        className={`w-full ${
          compact ? 'min-h-[44px] px-3.5 py-2.5' : 'datapad-collapsible-header min-h-[50px]'
        } flex items-center justify-between gap-3 text-left transition-colors hover:bg-white/[0.035] focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[var(--theme-accent,#E2A138)] ${headerBgClass}`}
      >
        <div className="min-w-0 flex-1 space-y-0.5">
          <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5">
            <h3
              className={`font-display ${
                compact ? 'text-base' : 'text-lg sm:text-[21px]'
              } font-bold tracking-[0.025em] text-[#F4F7FB] inline-flex items-center gap-2 min-w-0`}
            >
              {icon && <span className="shrink-0 flex items-center opacity-95">{icon}</span>}
              <span className="wf-heading">{title}</span>
            </h3>
            {meta && (
              <span
                className={`font-mono-tabular text-[11px] font-semibold whitespace-nowrap shrink-0 ${metaAccentClass}`}
              >
                {meta}
              </span>
            )}
          </div>
          {subtitle && (
            <p className="text-xs text-[#9FB0C3] leading-snug line-clamp-2">{subtitle}</p>
          )}
        </div>

        <span
          className="w-7 h-7 rounded-md border border-white/[0.12] bg-[#07090D] flex items-center justify-center text-[#A3B2C5] shrink-0"
          aria-hidden="true"
        >
          <ChevronDown
            className={`w-3.5 h-3.5 transition-transform duration-150 ${
              isOpen ? 'rotate-180' : 'rotate-0'
            }`}
          />
        </span>
      </button>

      {isOpen && <div className="border-t border-white/[0.08]">{children}</div>}
    </section>
  );
};
