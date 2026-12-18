import React from 'react';
import { ArrowRight, ChevronDown, FastForward, HeartPulse, Search } from 'lucide-react';
import type { PriorityActionSuggestion, TurnDirective } from '../engine/navigation';
import { playDatapadTone } from '../engine/sound';
import { useCollapsiblePreference } from '../hooks/useCollapsiblePreference';

interface TurnDirectiveBarProps {
  directive: TurnDirective;
  suggestions?: PriorityActionSuggestion[];
  disabled?: boolean;
  onExecute: (directive: TurnDirective) => void;
}

const TONE_STYLES: Record<
  TurnDirective['tone'],
  { border: string; kicker: string; btn: string; chip: string }
> = {
  amber: {
    border: 'border-[var(--theme-accent-border,rgba(217,138,43,0.45))] bg-[var(--theme-surface,#14171D)]',
    kicker: 'text-[var(--theme-accent,#D98A2B)]',
    btn: 'bg-[var(--theme-accent,#D98A2B)] text-[#090B0E] hover:brightness-110',
    chip: 'border-[#D98A2B]/35 bg-[#19140E] text-[#F4D18C] hover:border-[#D98A2B]',
  },
  red: {
    border: 'border-[#DC4C4C]/55 bg-[#1D1215]',
    kicker: 'text-[#F5A3A3]',
    btn: 'bg-[#DC4C4C] text-[#090B0E] hover:bg-[#EA6262]',
    chip: 'border-[#DC4C4C]/40 bg-[#1B1013] text-[#F5A3A3] hover:border-[#DC4C4C]',
  },
  sage: {
    border: 'border-[#3FA372]/45 bg-[#101816]',
    kicker: 'text-[#7FE0AE]',
    btn: 'bg-[#3FA372] text-[#090B0E] hover:bg-[#52B886]',
    chip: 'border-[#3FA372]/35 bg-[#0E1814] text-[#9BEBC5] hover:border-[#3FA372]',
  },
  ice: {
    border: 'border-[#6BA8D9]/40 bg-[#10161D]',
    kicker: 'text-[#8DC3EB]',
    btn: 'bg-[#6BA8D9] text-[#090B0E] hover:bg-[#82BBE6]',
    chip: 'border-[#6BA8D9]/35 bg-[#0F1722] text-[#A8D8FF] hover:border-[#6BA8D9]',
  },
};

export const TurnDirectiveBar: React.FC<TurnDirectiveBarProps> = React.memo(
  ({ directive, suggestions = [], disabled = false, onExecute }) => {
    const style = TONE_STYLES[directive.tone];
    const [isOpen, toggleOpen] = useCollapsiblePreference('menu_turn_directive', directive.tone === 'red');

    return (
      <section
        data-testid="turn-directive-bar"
        data-collapsed={isOpen ? 'false' : 'true'}
        aria-label="Recommended next turn action"
        className={`turn-card rounded-xl border px-3 py-2 space-y-2 ${style.border}`}
      >
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            data-testid="turn-directive-collapse-toggle"
            aria-expanded={isOpen}
            aria-label={`${isOpen ? 'Collapse' : 'Expand'} recommended next turn directive`}
            onClick={() => {
              playDatapadTone('nav');
              toggleOpen();
            }}
            className="min-w-0 flex-1 min-h-[44px] py-0.5 pr-1 rounded-md flex items-center justify-between gap-2 text-left hover:bg-white/[0.03] transition-colors focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[var(--theme-accent,#D98A2B)]"
          >
            <div className="min-w-0 space-y-0.5">
              <div className={`font-mono-tabular text-[10px] font-semibold tracking-[0.05em] leading-tight ${style.kicker}`}>
                {directive.kicker}
              </div>
              <div className="text-sm font-bold text-[#ECEFF4] leading-snug">
                {directive.title}
              </div>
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

          <button
            type="button"
            disabled={disabled}
            data-testid="turn-directive-cta"
            onClick={() => {
              playDatapadTone(directive.actionKind === 'age_up' ? 'confirm' : 'nav');
              onExecute(directive);
            }}
            className={`min-h-[44px] px-2.5 sm:px-3 rounded-lg text-xs font-bold inline-flex items-center justify-center gap-1 max-w-[50%] shrink-0 disabled:opacity-45 ${style.btn}`}
          >
            {directive.actionKind === 'age_up' ? (
              <FastForward className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            ) : directive.actionKind === 'medbay' ? (
              <HeartPulse className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            ) : directive.actionKind === 'open_command' ? (
              <Search className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            ) : null}
            <span className="truncate">{directive.ctaLabel}</span>
            {directive.actionKind === 'switch_tab' && (
              <ArrowRight className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            )}
          </button>
        </div>

        {isOpen && (
          <>
            <p className="text-xs text-[#96A3B3] leading-snug">{directive.detail}</p>

            {suggestions.length > 0 && (
              <div
                data-testid="priority-suggestions-strip"
                className="flex items-center gap-1.5 overflow-x-auto"
              >
                <span className="hidden sm:block shrink-0 font-mono-tabular text-[10px] uppercase tracking-[0.08em] text-[#8D9EB3] mr-1">
                  Also open
                </span>
                {suggestions.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    disabled={disabled}
                    data-testid={`priority-action-${item.id}`}
                    onClick={() => {
                      playDatapadTone('nav');
                      onExecute(item.directive);
                    }}
                    className={`shrink-0 min-h-[40px] px-2.5 rounded-lg border text-[11px] font-semibold inline-flex items-center gap-1.5 transition-colors disabled:opacity-45 ${TONE_STYLES[item.tone].chip}`}
                  >
                    <span className="truncate max-w-[170px]">{item.label}</span>
                    <span className="font-mono-tabular text-[10px] opacity-80">· {item.meta}</span>
                    <ArrowRight className="w-3 h-3 shrink-0 opacity-75" aria-hidden="true" />
                  </button>
                ))}
              </div>
            )}
          </>
        )}
      </section>
    );
  }
);

TurnDirectiveBar.displayName = 'TurnDirectiveBar';
