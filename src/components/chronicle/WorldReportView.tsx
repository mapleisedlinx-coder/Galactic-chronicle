import { AlertTriangle, Globe2, Sparkles } from 'lucide-react';
import { CollapsibleSection } from '../CollapsibleSection';
import { getNpcMemoryKindLabel, getUnresolvedNpcMemories } from '../../engine/npcMemory';
import { getRelevantActiveCrises } from '../../engine/galacticCrises';
import type { useChroniclePanel } from './useChroniclePanel';

type Props = Pick<ReturnType<typeof useChroniclePanel>,
  | 'state'
  | 'onSelectTab'
  | 'onSelectAction'
  | 'handleSelectSubTab'
  | 'focusMode'
  | 'eraClimate'
  | 'currentRankTier'
  | 'impactScope'
  | 'loreMastery'
  | 'activeRipples'
  | 'resolvedRipples'
>;

export function WorldReportView({ panel }: { panel: Props }) {
  const {
    state,
    onSelectTab,
    onSelectAction,
    handleSelectSubTab,
    focusMode,
    eraClimate,
    currentRankTier,
    impactScope,
    loreMastery,
    activeRipples,
    resolvedRipples,
  } = panel;

  return (
    <>
            {!focusMode && state.alive &&
              (() => {
                const relevantCrises = getRelevantActiveCrises(state);
                if (relevantCrises.length === 0) return null;
                const lead = relevantCrises[0];
                return (
                  <div
                    data-testid="chronicle-crisis-alert"
                    className="rounded-lg border border-[#D98A2B]/35 bg-[#18130B] px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-xs"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5 text-[11px] font-bold text-[#F4D18C]">
                        <AlertTriangle className="w-3.5 h-3.5 text-[#D98A2B] shrink-0" aria-hidden="true" />
                        <span className="truncate">{lead.title}</span>
                      </div>
                      <div className="font-mono-tabular text-[10px] text-[#B8C4D4]">
                        Yr {lead.yearsElapsed + 1}/{lead.totalYears} · {lead.escalation}% escalation ·{' '}
                        {lead.worldsAtStake.map((w) => w.planetName).join(', ')}
                      </div>
                    </div>
                    {onSelectTab && (
                      <button
                        type="button"
                        onClick={() => onSelectTab('galaxy', { targetSubTab: 'wars' })}
                        className="min-h-[36px] rounded border border-[#D98A2B]/55 bg-[#231B0E] px-2.5 font-mono-tabular text-[11px] font-bold text-[#F4D18C] hover:border-[#D98A2B] whitespace-nowrap shrink-0"
                      >
                        Intervene
                      </button>
                    )}
                  </div>
                );
              })()}

            {/* Progressive Recurring NPC Ties Strip (inline detail in Full mode; surfaced via Today Priority Deck in Focused mode) */}
            {!focusMode && state.alive &&
              (() => {
                const unresolvedTies = getUnresolvedNpcMemories(state);
                if (unresolvedTies.length === 0) return null;
                const featuredTies = unresolvedTies.slice(0, 2);
                return (
                  <div
                    data-testid="story-recurring-ties-strip"
                    className="rounded-lg border border-white/[0.08] bg-[#0E141D] px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-xs"
                  >
                    <div className="min-w-0 flex-1 space-y-0.5">
                      <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[#E2E8F0]">
                        <Sparkles className="w-3.5 h-3.5 text-[#D98A2B] shrink-0" aria-hidden="true" />
                        <span>
                          Active Personal Ties ({unresolvedTies.length})
                        </span>
                      </div>
                      <div className="font-mono-tabular text-[11px] text-[#96A3B3] truncate">
                        {featuredTies
                          .map((t) => {
                            const yrs = Math.max(0, state.age - t.originAge);
                            const ch = (t.arcStage ?? 1) >= 2 ? ' · Ch.II' : '';
                            return `${t.npcName} (${getNpcMemoryKindLabel(t.kind)}${ch}, ${yrs}y)`;
                          })
                          .join(' · ')}
                      </div>
                    </div>
                    {onSelectAction && (
                      <button
                        type="button"
                        data-testid="story-recurring-ties-inspect-btn"
                        onClick={() => onSelectAction('personal_stories')}
                        className="min-h-[44px] px-3 rounded-lg border border-[#D98A2B]/40 bg-[#17130C] text-[11px] font-semibold text-[#F4D18C] hover:border-[#D98A2B] whitespace-nowrap shrink-0 transition-colors"
                      >
                        Rivals & Ties
                      </button>
                    )}
                  </div>
                );
              })()}

            {/* Compact Era Climate, Decision Scope & Pending Consequence Ripples */}
            {!focusMode && state.alive && (
              <CollapsibleSection
                id="story-era-climate"
                sectionKey="story_era_climate"
                defaultOpen={false}
                compact
                testId="chronicle-era-climate-card"
                title={eraClimate.activeConditionTitle}
                subtitle={`${eraClimate.shortStatusLine} · ${impactScope.label}`}
                meta={
                  activeRipples.length > 0
                    ? `${activeRipples.length} Pending Ripple${activeRipples.length === 1 ? '' : 's'}`
                    : `${loreMastery.unlockedPerks.length}/5 Lore Perks`
                }
                metaAccentClass={
                  eraClimate.forcePressure === 'hunted' || eraClimate.policingHeatMultiplier >= 1.25
                    ? 'text-[#F5A3A3]'
                    : 'text-[#6BA8D9]'
                }
                icon={<Globe2 className="w-4 h-4 text-[var(--theme-secondary,#6BA8D9)]" aria-hidden="true" />}
                borderClass="border-[var(--theme-border,rgba(214,224,236,0.12))]"
                bgClass="holo-glass"
              >
                <div className="px-3.5 py-3 space-y-2.5 text-xs">
                  <p className="text-[#B8C4D4] leading-relaxed">{eraClimate.activeConditionSummary}</p>

                  <div className="font-mono-tabular text-[11px] text-[#96A3B3] flex flex-wrap items-center gap-x-2.5 gap-y-1 border-t border-white/[0.08] pt-2">
                    <span>
                      Living{' '}
                      <strong className="text-[#ECEFF4]">
                        {Math.round(eraClimate.livingCostMultiplier * 100)}%
                      </strong>
                    </span>
                    <span>
                      · Travel{' '}
                      <strong className="text-[#ECEFF4]">
                        {Math.round(eraClimate.travelFareMultiplier * 100)}%
                      </strong>
                    </span>
                    <span>
                      · Policing Heat{' '}
                      <strong className="text-[#ECEFF4]">
                        {Math.round(eraClimate.policingHeatMultiplier * 100)}%
                      </strong>
                    </span>
                    <span>
                      · Force Policy{' '}
                      <strong
                        className={
                          eraClimate.forcePressure === 'hunted'
                            ? 'text-[#FCA5A5]'
                            : eraClimate.forcePressure === 'sanctuary'
                              ? 'text-[#7DD3FC]'
                              : 'text-[#ECEFF4]'
                        }
                      >
                        {eraClimate.forcePressure.toUpperCase()}
                      </strong>
                    </span>
                  </div>

                  {eraClimate.dailyLifeEffects.length > 0 && (
                    <ul className="space-y-1 text-[11px] text-[#96A3B3] list-disc pl-4">
                      {eraClimate.dailyLifeEffects.map((effect, idx) => (
                        <li key={idx}>{effect}</li>
                      ))}
                    </ul>
                  )}

                  <div className="border-t border-white/[0.08] pt-2 flex flex-wrap items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="font-mono-tabular text-[10px] uppercase tracking-wider text-[#D98A2B]">
                        Decision Reach · Tier {currentRankTier} ({impactScope.label})
                      </div>
                      <p className="text-[11px] text-[#96A3B3] leading-snug">{impactScope.hint}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleSelectSubTab('archive')}
                      className="min-h-[34px] px-2.5 rounded border border-[#6BA8D9]/45 bg-[#0E1722] text-[11px] font-semibold text-[#9ED8FF] hover:border-[#6BA8D9] whitespace-nowrap shrink-0"
                    >
                      Lore Perks ({loreMastery.unlockedPerks.length}/5)
                    </button>
                  </div>

                  {(activeRipples.length > 0 || resolvedRipples.length > 0) && (
                    <div
                      data-testid="chronicle-decision-ripples"
                      className="border-t border-white/[0.08] pt-2 space-y-1.5"
                    >
                      <div className="font-mono-tabular text-[10px] uppercase tracking-wider text-[#C4B5FD]">
                        Active Consequences From Your Decisions
                      </div>
                      {activeRipples.map((ripple) => {
                        const yrs = Math.max(1, ripple.triggerYear - state.currentYear);
                        return (
                          <div
                            key={ripple.id}
                            className="rounded border border-white/[0.08] bg-[#0D1117] px-2.5 py-2 flex items-start justify-between gap-2"
                          >
                            <div className="min-w-0">
                              <div className="text-xs font-semibold text-[#ECEFF4]">
                                {ripple.title}
                              </div>
                              <div className="text-[11px] text-[#96A3B3] leading-snug">
                                {ripple.summary}
                              </div>
                            </div>
                            <span className="font-mono-tabular text-[10px] text-[#F4D18C] whitespace-nowrap shrink-0">
                              In {yrs}y
                            </span>
                          </div>
                        );
                      })}
                      {resolvedRipples.map((ripple) => (
                        <div
                          key={ripple.id}
                          className="rounded border border-white/[0.06] bg-[#0D1117]/60 px-2.5 py-1.5 text-[11px] text-[#8A9BB0]"
                        >
                          <span className="font-semibold text-[#CBD5E1]">{ripple.title}:</span>{' '}
                          {ripple.summary}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </CollapsibleSection>
            )}

            {/* Compact Active Era / Faction Condition Strip (only when active) */}
    </>
  );
}
