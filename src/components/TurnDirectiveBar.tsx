import React from 'react';
import { ArrowRight, FastForward, HeartPulse, Search } from 'lucide-react';
import type { TurnDirective } from '../engine/navigation';
import { playDatapadTone } from '../engine/sound';

interface TurnDirectiveBarProps {
  directive: TurnDirective;
  disabled?: boolean;
  onExecute: (directive: TurnDirective) => void;
}

const TONE_STYLES: Record<
  TurnDirective['tone'],
  { border: string; kicker: string; btn: string }
> = {
  amber: {
    border: 'border-[var(--theme-accent-border,rgba(217,138,43,0.45))] bg-[var(--theme-surface,#14171D)]',
    kicker: 'text-[var(--theme-accent,#D98A2B)]',
    btn: 'bg-[var(--theme-accent,#D98A2B)] text-[#090B0E] hover:brightness-110',
  },
  red: {
    border: 'border-[#DC4C4C]/55 bg-[#1D1215]',
    kicker: 'text-[#F5A3A3]',
    btn: 'bg-[#DC4C4C] text-[#090B0E] hover:bg-[#EA6262]',
  },
  sage: {
    border: 'border-[#3FA372]/45 bg-[#101816]',
    kicker: 'text-[#7FE0AE]',
    btn: 'bg-[#3FA372] text-[#090B0E] hover:bg-[#52B886]',
  },
  ice: {
    border: 'border-[#6BA8D9]/40 bg-[#10161D]',
    kicker: 'text-[#8DC3EB]',
    btn: 'bg-[#6BA8D9] text-[#090B0E] hover:bg-[#82BBE6]',
  },
};

export const TurnDirectiveBar: React.FC<TurnDirectiveBarProps> = React.memo(
  ({ directive, disabled = false, onExecute }) => {
    const style = TONE_STYLES[directive.tone];

    return (
      <section
        data-testid="turn-directive-bar"
        aria-label="Recommended next turn action"
        className={`rounded-lg border px-3.5 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 ${style.border}`}
      >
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
          className={`min-h-[42px] px-3.5 rounded-md text-xs font-bold inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 disabled:opacity-45 ${style.btn}`}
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
      </section>
    );
  }
);

TurnDirectiveBar.displayName = 'TurnDirectiveBar';
