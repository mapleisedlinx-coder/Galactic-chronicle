import React from 'react';
import {
  ArrowRight,
  FastForward,
  HeartPulse,
  Search,
  SlidersHorizontal,
  Sparkles,
} from 'lucide-react';
import type { PriorityActionSuggestion, TurnDirective } from '../engine/navigation';
import { playDatapadTone } from '../engine/sound';

interface NextStepBarProps {
  directive: TurnDirective;
  suggestions?: PriorityActionSuggestion[];
  simpleMode: boolean;
  compact?: boolean;
  medicalShortcut?: () => void;
  age: number;
  actionsRemaining: number;
  unlimitedActions?: boolean;
  disabled?: boolean;
  onExecute: (directive: TurnDirective) => void;
  onToggleSimpleMode: () => void;
}

const TONE_ACCENTS: Record<
  TurnDirective['tone'],
  { frame: string; label: string; cta: string; chip: string }
> = {
  amber: {
    frame: 'border-[#D98A2B]/40 bg-[#131720]',
    label: 'text-[#EAB364]',
    cta: 'bg-[#D98A2B] text-[#090B0E] hover:brightness-110',
    chip: 'border-white/[0.12] bg-[#0F141C] text-[#E6EDF5] hover:border-[#D98A2B]/60',
  },
  red: {
    frame: 'border-[#DC4C4C]/55 bg-[#1D1215]',
    label: 'text-[#FCA5A5]',
    cta: 'bg-[#DC4C4C] text-[#090B0E] hover:bg-[#EA6262]',
    chip: 'border-[#DC4C4C]/40 bg-[#1A1013] text-[#FECACA] hover:border-[#FCA5A5]',
  },
  sage: {
    frame: 'border-[#3FA372]/45 bg-[#0F1715]',
    label: 'text-[#7FE0AE]',
    cta: 'bg-[#3FA372] text-[#090B0E] hover:bg-[#52B886]',
    chip: 'border-[#3FA372]/35 bg-[#0D1613] text-[#A7F3D0] hover:border-[#3FA372]',
  },
  ice: {
    frame: 'border-[#38BDF8]/35 bg-[#10161F]',
    label: 'text-[#7DD3FC]',
    cta: 'bg-[#38BDF8] text-[#090B0E] hover:bg-[#7DD3FC]',
    chip: 'border-white/[0.12] bg-[#0E1520] text-[#E0F2FE] hover:border-[#38BDF8]/60',
  },
};

function humanizeKicker(kicker: string): string {
  const clean = kicker.trim();
  if (!clean) return 'Next step';
  return clean
    .toLowerCase()
    .replace(/\b\w/g, (ch) => ch.toUpperCase());
}

/**
 * Effortless One-Tap Next Step Bar + Simple/Full Mode toggle.
 * Always surfaces one clear recommended action so any player can tap through
 * an entire lifetime effortlessly, while letting veterans unlock every desk in Full Mode.
 */
export const NextStepBar: React.FC<NextStepBarProps> = React.memo(
  ({
    directive,
    suggestions = [],
    simpleMode,
    compact,
    medicalShortcut,
    age,
    actionsRemaining,
    unlimitedActions = false,
    disabled = false,
    onExecute,
    onToggleSimpleMode,
  }) => {
    const [expanded, setExpanded] = React.useState(false);
    const tone = TONE_ACCENTS[directive.tone];
    const apSummary = unlimitedActions
      ? 'Unlimited actions'
      : actionsRemaining === 1
        ? '1 action left'
        : `${actionsRemaining} actions left`;

    // In Simple Mode, keep the bar ultra-clean (only urgent red alerts show as extra chips).
    const visibleSuggestions = simpleMode
      ? suggestions.filter((s) => s.tone === 'red').slice(0, 1)
      : suggestions.slice(0, 3);

    return (
      <section
        data-testid="next-step-bar"
        data-simple-mode={simpleMode ? 'true' : 'false'}
        aria-label="Recommended next step"
        className={`rounded-xl border px-3.5 py-2.5 space-y-2 ${tone.frame}`}
      >
        {compact && <button type="button" className="fd-advice" aria-expanded={expanded}
          onClick={() => setExpanded(!expanded)}>
          <span className={tone.label}>{humanizeKicker(directive.kicker)}</span>
          <strong>{directive.title}</strong>
          <span>{expanded ? 'Less' : 'Options'}</span>
        </button>}
        <div hidden={compact && !expanded}>
        <div className="fd-priority flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          <div className="min-w-0 flex-1 space-y-0.5">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px]">
              <span className={`font-semibold ${tone.label}`}>
                {humanizeKicker(directive.kicker)}
              </span>
              <span className="text-white/25" aria-hidden="true">·</span>
              <span className="font-mono-tabular text-[#94A3B8]">
                Age {age}
              </span>
              <span className="text-white/25" aria-hidden="true">·</span>
              <span className="font-mono-tabular text-[#94A3B8]">
                {apSummary}
              </span>
            </div>
            <div className="text-sm font-bold text-[#F1F5F9] leading-snug">
              {directive.title}
            </div>
            <p className="text-xs text-[#9FB0C3] leading-snug line-clamp-2">
              {directive.detail}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {medicalShortcut && <button type="button" className="fd-clinic" onClick={medicalShortcut}>
              <HeartPulse size={16} aria-hidden /> Care options
            </button>}
            <div
              role="group"
              aria-label="Interface complexity mode"
              data-testid="simple-mode-toggle"
              className="inline-flex items-center rounded-lg border border-white/[0.12] bg-[#0B1018] p-0.5 shrink-0"
            >
              <button
                type="button"
                aria-label="Simple mode" data-testid="mode-btn-simple"
                aria-pressed={simpleMode}
                onClick={() => {
                  if (!simpleMode) {
                    playDatapadTone('nav');
                    onToggleSimpleMode();
                  }
                }}
                className={`min-h-[44px] px-2.5 rounded-md text-xs font-semibold inline-flex items-center gap-1 whitespace-nowrap transition-colors ${
                  simpleMode
                    ? 'bg-[#1D2B3E] text-[#E0F2FE]'
                    : 'text-[#8FA0B5] hover:text-[#E2E8F0]'
                }`}
              >
                <Sparkles className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>Simple</span>
              </button>
              <button
                type="button"
                aria-label="Full mode" data-testid="mode-btn-full"
                aria-pressed={!simpleMode}
                onClick={() => {
                  if (simpleMode) {
                    playDatapadTone('nav');
                    onToggleSimpleMode();
                  }
                }}
                className={`min-h-[44px] px-2.5 rounded-md text-xs font-semibold inline-flex items-center gap-1 whitespace-nowrap transition-colors ${
                  !simpleMode
                    ? 'bg-[#1D2B3E] text-[#E0F2FE]'
                    : 'text-[#8FA0B5] hover:text-[#E2E8F0]'
                }`}
              >
                <SlidersHorizontal className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>Full</span>
              </button>
            </div>

            {/* Primary One-Tap CTA (>= 48px target) */}
            <button
              type="button"
              disabled={disabled}
              data-testid="next-step-cta"
              onClick={() => {
                playDatapadTone(directive.actionKind === 'age_up' ? 'confirm' : 'nav');
                onExecute(directive);
              }}
              className={`min-h-[48px] flex-1 sm:flex-initial px-4 rounded-lg text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-1.5 whitespace-nowrap transition-transform active:scale-[0.98] disabled:opacity-45 ${tone.cta}`}
            >
              {directive.actionKind === 'age_up' ? (
                <FastForward className="w-4 h-4 shrink-0" aria-hidden="true" />
              ) : directive.actionKind === 'medbay' ? (
                <HeartPulse className="w-4 h-4 shrink-0" aria-hidden="true" />
              ) : directive.actionKind === 'open_command' ? (
                <Search className="w-4 h-4 shrink-0" aria-hidden="true" />
              ) : null}
              <span className="truncate">{directive.ctaLabel}</span>
              {directive.actionKind === 'switch_tab' && (
                <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
              )}
            </button>
          </div>
        </div>

        {visibleSuggestions.length > 0 && (
          <div
            data-testid="next-step-suggestions"
            className="flex items-center gap-1.5 overflow-x-auto pt-1 border-t border-white/[0.07]"
          >
            <span className="hidden sm:inline shrink-0 text-[11px] text-[#8FA0B5] mr-1">
              {visibleSuggestions.some(s=>s.directive.status==='review'||s.directive.status==='blocked')?'Also to review:':'Also ready:'}
            </span>
            {visibleSuggestions.map((item) => (
              <button
                key={item.id}
                type="button"
                disabled={disabled}
                data-testid={`priority-action-${item.id}`}
                onClick={() => {
                  playDatapadTone('nav');
                  onExecute(item.directive);
                }}
                className={`shrink-0 min-h-[44px] px-3 rounded-lg border text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap transition-colors disabled:opacity-45 ${TONE_ACCENTS[item.tone].chip}`}
              >
                <span className="truncate max-w-[180px]">{item.label}</span>
                <span className="font-mono-tabular text-[11px] opacity-75">· {item.meta}</span>
                <ArrowRight className="w-3.5 h-3.5 shrink-0 opacity-75" aria-hidden="true" />
              </button>
            ))}
          </div>
        )}
        </div>
      </section>
    );
  }
);

NextStepBar.displayName = 'NextStepBar';
