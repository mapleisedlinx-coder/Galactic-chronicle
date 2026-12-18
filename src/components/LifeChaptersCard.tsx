import React, { useMemo } from 'react';
import { BookOpen, CheckCircle2, HeartHandshake, Sparkles, Utensils } from 'lucide-react';
import {
  getLifeChapterOverview,
  performChapterRitual,
  type ChapterRitualId,
} from '../engine/lifeChapters';
import type { CharacterState, GameCatalog } from '../engine/types';
import type { ExpansionCommitFn } from './ExpansionPanels';

interface LifeChaptersCardProps {
  state: CharacterState;
  catalog: GameCatalog;
  commit: ExpansionCommitFn;
}

const RITUAL_ICONS: Record<ChapterRitualId, React.ComponentType<{ className?: string }>> = {
  reflect: Sparkles,
  share_meal: Utensils,
  mentor_kin: HeartHandshake,
  record_memoir: BookOpen,
};

/**
 * Unified Datapad card tracking childhood-to-old-age life chapters,
 * annual everyday rituals, and multi-generation dynasty legacy standing.
 */
export const LifeChaptersCard: React.FC<LifeChaptersCardProps> = ({
  state,
  catalog,
  commit,
}) => {
  const overview = useMemo(() => getLifeChapterOverview(state, catalog), [state, catalog]);
  const { chapter, nextChapter, yearsToNextChapter, progressPct, legacy } = overview;

  return (
    <section
      data-testid="life-chapters-card"
      aria-label="Life chapter and dynasty legacy"
      className="rounded-2xl border border-[var(--dp-border)] bg-[var(--dp-surface)] text-[var(--dp-ink)] overflow-hidden"
    >
      <div className="p-4 space-y-3 border-b border-[var(--dp-border)]">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="min-w-0 flex-1 space-y-0.5">
            <div className="text-[11px] font-medium text-[var(--dp-secondary)]">
              Life Chapter · {overview.eraContextLine}
            </div>
            <h3 className="text-base font-bold text-[var(--dp-ink)] tracking-tight leading-snug">
              {chapter.title}
            </h3>
            <p className="text-xs text-[var(--dp-ink-muted)] leading-relaxed">
              {chapter.subtitle}
            </p>
          </div>
          <div className="shrink-0 font-mono-tabular text-left sm:text-right">
            <div className="text-xs font-semibold text-[var(--dp-accent)]">
              Age {state.age}
            </div>
            <div className="text-[11px] text-[var(--dp-ink-muted)] whitespace-nowrap">
              {nextChapter && yearsToNextChapter !== null
                ? `${yearsToNextChapter} yr to ${nextChapter.title.split(' & ')[0]}`
                : 'Final Chapter'}
            </div>
          </div>
        </div>

        <div className="space-y-1.5">
          <div
            role="progressbar"
            aria-valuenow={progressPct}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label={`Progress through ${chapter.title}`}
            className="h-1.5 w-full rounded-full bg-white/[0.08] overflow-hidden"
          >
            <div
              className="h-full rounded-full bg-[var(--dp-accent)] transition-all duration-200"
              style={{ width: `${progressPct}%` }}
            />
          </div>
          <p className="text-xs text-[#C6D1DF] leading-relaxed">{chapter.dailyTexture}</p>
        </div>
      </div>

      {/* Annual Everyday Life Rituals */}
      <div className="p-4 space-y-2.5 border-b border-[var(--dp-border)] bg-[var(--dp-surface-alt)]">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-semibold text-[var(--dp-ink)]">
            This Year&apos;s Everyday Moment
          </span>
          <span className="text-[11px] text-[var(--dp-ink-muted)] font-mono-tabular">
            {overview.ritualDoneThisYear ? 'Complete' : overview.homeContextLine}
          </span>
        </div>

        {overview.ritualDoneThisYear ? (
          <div
            data-testid="life-chapter-ritual-done"
            className="flex items-center gap-2 rounded-xl border border-[var(--dp-border)] bg-[var(--dp-surface)] px-3 py-2.5 text-xs text-[#CBE7DA]"
          >
            <CheckCircle2 className="w-4 h-4 shrink-0 text-[#6CD4A9]" aria-hidden="true" />
            <span>
              You took your quiet moment for the year. Advance to next year for a new life-chapter choice.
            </span>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {overview.rituals.map((ritual) => {
              const Icon = RITUAL_ICONS[ritual.id];
              return (
                <button
                  key={ritual.id}
                  type="button"
                  data-testid={`chapter-ritual-${ritual.id}`}
                  disabled={!ritual.available}
                  onClick={() => {
                    const res = performChapterRitual(state, ritual.id, catalog);
                    if (res.success) {
                      commit(res.state, res.message, 'confirm');
                    }
                  }}
                  className={`min-h-[44px] w-full rounded-xl border p-3 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[var(--dp-accent)] ${
                    ritual.available
                      ? 'border-[var(--dp-border)] bg-[var(--dp-surface)] hover:border-[var(--dp-accent)]/60 hover:bg-[var(--dp-surface-elevated)]'
                      : 'border-white/[0.06] bg-white/[0.02] opacity-60 cursor-not-allowed'
                  }`}
                >
                  <div className="flex items-start gap-2.5">
                    <Icon
                      className={`w-4 h-4 mt-0.5 shrink-0 ${
                        ritual.available ? 'text-[var(--dp-accent)]' : 'text-[var(--dp-ink-muted)]'
                      }`}
                      aria-hidden="true"
                    />
                    <div className="min-w-0 flex-1 space-y-0.5">
                      <div className="text-xs font-semibold text-[var(--dp-ink)] leading-snug">
                        {ritual.title}
                      </div>
                      <div className="text-[11px] text-[var(--dp-ink-muted)] leading-snug">
                        {ritual.summary}
                      </div>
                      <div className="font-mono-tabular text-[11px] text-[var(--dp-secondary)] pt-0.5">
                        {ritual.available ? ritual.effectHint : ritual.reason}
                      </div>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Multi-Generation Dynasty Legacy Footprint */}
      <div className="p-4 space-y-2.5">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <span className="text-xs font-semibold text-[var(--dp-ink)]">
            House {legacy.dynastyName} · Gen {legacy.generation}
          </span>
          <span className="font-mono-tabular text-[11px] text-[var(--dp-accent)]">
            {legacy.tierLabel} · {legacy.standingScore}/100
          </span>
        </div>

        <div className="grid grid-cols-3 md:grid-cols-6 gap-2 font-mono-tabular">
          {[
            ['Kin', legacy.livingFamilyCount],
            ['Strong', legacy.strongBondCount],
            ['Children', legacy.childrenCount],
            ['Heirlooms', legacy.heirloomCount],
            ['Homes', legacy.propertyCount],
            ['Ships', legacy.shipCount],
          ].map(([label, val]) => (
            <div
              key={String(label)}
              className="min-w-0 rounded-lg bg-[var(--dp-surface-alt)] border border-[var(--dp-border)] px-2.5 py-2"
            >
              <div className="text-sm font-bold text-[var(--dp-ink)] leading-none">{val}</div>
              <div className="text-[10px] text-[var(--dp-ink-muted)] mt-1 whitespace-nowrap truncate">{label}</div>
            </div>
          ))}
        </div>

        <p className="text-[11px] text-[var(--dp-ink-muted)] leading-relaxed">
          {chapter.legacyPrompt}
        </p>
      </div>
    </section>
  );
};
