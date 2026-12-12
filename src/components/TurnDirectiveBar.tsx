import React from 'react';
import { ArrowRight, FastForward, HeartPulse, Search } from 'lucide-react';
import type { PriorityActionSuggestion, TurnDirective } from '../engine/navigation';
import { playDatapadTone } from '../engine/sound';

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

    return (
      <section
        data-testid="turn-directive-bar"
        aria-label="Recommended next turn action"
        className={`rounded-lg border px-3.5 py-3 space-y-2.5 ${style.border}`}
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          <div className="min-w-0 space-y-0.5">
            <div className={`font-mono-tabular text-[10px] font-semibold tracking-[0.06em] ${style.kicker}`}>
              {directive.kicker}
            </div>
            <div className="text-sm font-bold text-[#ECEFF4] leading-snug">{directive.title}</div>
            <p className="text-xs text-[#96A3B3] leading-snug">{directive.detail}</p>
          </div>

          <button
            type="button"
            disabled={disabled}
            data-testid="turn-directive-cta"
            onClick={() => {
              playDatapadTone(directive.actionKind === 'age_up' ? 'confirm' : 'nav');
              onExecute(directive);
            }}
            className={`min-h-[44px] px-3.5 rounded-md text-xs font-bold inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 disabled:opacity-45 ${style.btn}`}
          >
            {directive.actionKind === 'age_up' ? (
              <FastForward className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            ) : directive.actionKind === 'medbay' ? (
              <HeartPulse className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            ) : directive.actionKind === 'open_command' ? (
              <Search className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            ) : null}
            <span>{directive.ctaLabel}</span>
            {directive.actionKind === 'switch_tab' && (
              <ArrowRight className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            )}
          </button>
        </div>

        {suggestions.length > 0 && (
          <div
            data-testid="priority-suggestions-strip"
            className="border-t border-white/[0.08] pt-2.5 flex flex-wrap items-center gap-1.5"
          >
            <span className="font-mono-tabular text-[10px] uppercase tracking-[0.08em] text-[#8D9EB3] mr-1">
              Also Active:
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
                className={`min-h-[38px] px-2.5 rounded-md border text-[11px] font-semibold inline-flex items-center gap-1.5 transition-colors disabled:opacity-45 ${TONE_STYLES[item.tone].chip}`}
              >
                <span className="truncate max-w-[170px]">{item.label}</span>
                <span className="font-mono-tabular text-[10px] opacity-80">· {item.meta}</span>
                <ArrowRight className="w-3 h-3 shrink-0 opacity-75" aria-hidden="true" />
              </button>
            ))}
          </div>
        )}
      </section>
    );
  }
);

TurnDirectiveBar.displayName = 'TurnDirectiveBar';
