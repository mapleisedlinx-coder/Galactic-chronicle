import React, { useMemo, useState } from 'react';
import { Award, Compass, Trophy } from 'lucide-react';
import type { CharacterState, GameCatalog } from '../engine/types';
import {
  advanceExpansionPackStep,
  evaluateLegacyScenarioStatuses,
  getAvailableExpansionPacks,
  type ExpansionPackDef,
} from '../engine/expansionPacks';
import { triggerDatapadHaptic } from '../engine/haptics';
import { CollapsibleSection } from './CollapsibleSection';

interface ExpansionPacksDeskProps {
  state: CharacterState;
  catalog: GameCatalog;
  onCommitState: (nextState: CharacterState, toastMsg?: string, tone?: 'confirm' | 'alert' | 'nav') => void;
}

type CategoryFilter = 'all' | ExpansionPackDef['category'];

const CATEGORY_TABS: Array<{ id: CategoryFilter; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'species_homeworld', label: 'Species & Worlds' },
  { id: 'civilian_career', label: 'Civilian Work' },
  { id: 'bounty_syndicate', label: 'Bounties & Syndicates' },
];

export const ExpansionPacksDesk: React.FC<ExpansionPacksDeskProps> = ({
  state,
  catalog,
  onCommitState,
}) => {
  const [feedback, setFeedback] = useState<string | null>(null);
  const [categoryFilter, setCategoryFilter] = useState<CategoryFilter>('all');

  const cards = useMemo(() => getAvailableExpansionPacks(state, catalog), [state, catalog]);
  const scenarios = useMemo(() => evaluateLegacyScenarioStatuses(state, catalog), [state, catalog]);

  const counts = useMemo(() => {
    const out: Record<CategoryFilter, number> = {
      all: cards.length,
      species_homeworld: 0,
      civilian_career: 0,
      bounty_syndicate: 0,
    };
    for (const c of cards) {
      out[c.pack.category] += 1;
    }
    return out;
  }, [cards]);

  const filteredCards = useMemo(
    () =>
      categoryFilter === 'all'
        ? cards
        : cards.filter((c) => c.pack.category === categoryFilter),
    [cards, categoryFilter]
  );

  const handleChoose = (packId: string, choiceId: string) => {
    const res = advanceExpansionPackStep(state, packId, choiceId, catalog);
    setFeedback(res.message);
    if (res.success) {
      triggerDatapadHaptic(res.completed ? 'promote' : 'confirm');
      onCommitState(res.state, res.message, 'confirm');
    } else {
      triggerDatapadHaptic('alert');
    }
  };

  return (
    <CollapsibleSection
      sectionKey="story_expansion_packs"
      defaultOpen={true}
      testId="expansion-packs-desk"
      title="Sector Dispatches & Syndicate Contracts"
      subtitle="Multi-beat regional story arcs and legacy challenge milestones"
      meta={`${cards.length} Active · 1 AP per beat`}
      metaAccentClass="text-[#7DD3FC]"
      icon={<Compass className="w-4 h-4 text-[#38BDF8]" aria-hidden="true" />}
      borderClass="border-[#243449]"
      bgClass="bg-[#0D1520]"
      compact
    >
      <div className="p-3.5 sm:p-4 space-y-4">
        {feedback && (
          <div className="rounded-lg border border-[#2C3F59] bg-[#101A28] px-3 py-2 text-xs text-[#E2E8F0]">
            {feedback}
          </div>
        )}

        {cards.length > 0 && (
          <div
            role="group"
            aria-label="Filter dispatches by category"
            className="grid grid-cols-2 sm:grid-cols-4 gap-1.5"
          >
            {CATEGORY_TABS.map((tab) => {
              const active = categoryFilter === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  data-testid={`exp-filter-${tab.id}`}
                  aria-pressed={active}
                  onClick={() => setCategoryFilter(tab.id)}
                  className={`min-h-[40px] rounded-lg border px-2.5 py-1.5 text-[11px] font-semibold text-left transition-colors ${
                    active
                      ? 'border-[#38BDF8] bg-[#12263A] text-white'
                      : 'border-[#1E2E42] bg-[#0A111A] text-[#94A3B8] hover:border-[#334E68] hover:text-white'
                  }`}
                >
                  <span className="block truncate">{tab.label}</span>
                  <span className="font-mono-tabular text-[10px] text-[#7DD3FC]">
                    {counts[tab.id]} open
                  </span>
                </button>
              );
            })}
          </div>
        )}

        {cards.length === 0 ? (
          <p className="text-xs text-[#94A3B8]">
            No new sector dispatches available right now. Reach Age 18+ or advance a year for fresh contracts.
          </p>
        ) : filteredCards.length === 0 ? (
          <div className="rounded-lg border border-[#1E2E42] bg-[#0A111A] p-3 text-xs text-[#94A3B8] flex flex-wrap items-center justify-between gap-2">
            <span>No open dispatches in this category for your current background.</span>
            <button
              type="button"
              onClick={() => setCategoryFilter('all')}
              className="min-h-[36px] rounded-md border border-[#2D4059] bg-[#101A28] px-2.5 text-[#7DD3FC] font-semibold hover:border-[#38BDF8]"
            >
              Show all ({cards.length})
            </button>
          </div>
        ) : (
          <div className="space-y-3">
            {filteredCards.map((card) => (
              <article
                key={card.pack.id}
                data-testid={`expansion-pack-card-${card.pack.id}`}
                className="rounded-xl border border-[#243449] bg-[#101824] p-3.5 space-y-2.5"
              >
                <div className="flex flex-wrap items-baseline justify-between gap-1.5">
                  <div>
                    <h4 className="text-xs font-semibold text-white">{card.pack.title}</h4>
                    <div className="text-[11px] text-[#94A3B8]">{card.pack.subtitle}</div>
                  </div>
                  <span className="font-mono-tabular text-[11px] text-[#7DD3FC]">
                    Beat {card.stepIndex + 1}/{card.totalSteps}
                  </span>
                </div>

                <p className="text-xs text-[#E2E8F0] leading-relaxed">{card.step.prompt}</p>
                <p className="text-[11px] text-[#94A3B8]">
                  Carries forward: {card.pack.outcomeEffect}
                </p>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {card.step.choices.map((ch) => {
                    const cost = ch.costCredits ?? 0;
                    const disabled =
                      (state.actionsRemaining <= 0 && !state.sandboxRules?.unlimitedActions) ||
                      state.credits < cost;
                    return (
                      <button
                        key={ch.id}
                        type="button"
                        data-testid={`expansion-choice-${card.pack.id}-${ch.id}`}
                        disabled={disabled}
                        onClick={() => handleChoose(card.pack.id, ch.id)}
                        className="min-h-[48px] rounded-lg border border-[#2D4059] bg-[#0B121C] hover:border-[#38BDF8] p-2.5 text-left space-y-0.5 transition-colors disabled:opacity-45"
                      >
                        <div className="text-xs font-semibold text-white">{ch.label}</div>
                        <div className="text-[11px] text-[#94A3B8]">{ch.detail}</div>
                      </button>
                    );
                  })}
                </div>
              </article>
            ))}
          </div>
        )}

        {/* Legacy Challenge Scenarios & Hall of Fame Badges */}
        <div className="border-t border-[#1E2E42] pt-3.5 space-y-2.5">
          <div className="text-xs font-semibold text-[#FDE68A] flex items-center gap-1.5">
            <Trophy className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Legacy Challenge Scenarios</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
            {scenarios.map((sc) => (
              <div
                key={sc.id}
                data-testid={`legacy-scenario-${sc.id}`}
                className={`rounded-lg border p-3 text-xs space-y-1 ${
                  sc.unlocked
                    ? 'border-[#8A6525] bg-[#1C160C]'
                    : 'border-[#1E2E42] bg-[#0A111A]'
                }`}
              >
                <div className="font-semibold text-white flex items-center justify-between gap-1.5">
                  <span className="truncate">{sc.title}</span>
                  {sc.unlocked && <Award className="w-3.5 h-3.5 text-[#FDE68A] shrink-0" aria-hidden="true" />}
                </div>
                <div className="text-[11px] text-[#94A3B8]">{sc.description}</div>
                <div className="text-[11px] font-mono-tabular text-[#7DD3FC]">
                  {sc.progressText}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </CollapsibleSection>
  );
};
