import { TradeWinds } from '../LazyConsoles';
import { ArrowUpRight, Sparkles } from 'lucide-react';
import { HoloNetNewsFeed } from '../HoloNetNewsFeed';
import type { GameActionId } from '../ActionLauncherGrid';
import { SAGA_EXPANSION_CATALOG } from '../../engine/sagaExpansionEngine';
import { TutorialCoachStrip } from '../HolocronTutorialCoach';
import { CollapsibleSection } from '../CollapsibleSection';
import { ADVISOR_TONE_STYLES } from './useChroniclePanel';
import type { useChroniclePanel } from './useChroniclePanel';

type Props = Pick<ReturnType<typeof useChroniclePanel>,
  | 'state'
  | 'catalog'
  | 'onAgeUp'
  | 'interruptWorld'
  | 'onSelectTab'
  | 'onSelectAction'
  | 'onCommitExpansionState'
  | 'onOpenGuideModal'
  | 'activeSubTab'
  | 'openHoloNet'
  | 'toggleHoloNet'
  | 'handleJumpToCodex'
  | 'advisor'
  | 'eraForecast'
  | 'sagaHolocron'
  | 'companionBanter'
  | 'cargoHold'
  | 'activeOpsCount'
>;

export function DispatchView({ panel }: { panel: Props }) {
  const {
    state,
    catalog,
    onAgeUp,
    interruptWorld,
    onSelectTab,
    onSelectAction,
    onCommitExpansionState,
    onOpenGuideModal,
    activeSubTab,
    openHoloNet,
    toggleHoloNet,
    handleJumpToCodex,
    advisor,
    eraForecast,
    sagaHolocron,
    companionBanter,
    cargoHold,
    activeOpsCount,
  } = panel;

  return (
    <>
        {activeSubTab === 'dispatch' && (
          <div className="space-y-3">
            {state.alive && !state.prison && !interruptWorld && state.age < 13 && onCommitExpansionState && (
              <TradeWinds state={state} catalog={catalog} commit={onCommitExpansionState} />
            )}
            {/* Tutorial Coach (if active) */}
            {state.alive && onOpenGuideModal && (
              <TutorialCoachStrip
                state={state}
                onSelectTab={onSelectTab}
                onAgeUp={onAgeUp}
                onOpenStoryEngine={onSelectAction ? () => onSelectAction('story_engine') : undefined}
                onOpenGuideModal={onOpenGuideModal}
              />
            )}

            {/* Turn Advisor Recommendation */}
            {advisor && (
              <CollapsibleSection
                sectionKey="story_turn_advisor"
                defaultOpen
                compact
                testId="turn-advisor-banner"
                title={advisor.title}
                meta="Advisor"
                icon={<Sparkles className="w-4 h-4 text-[#D98A2B] shrink-0" aria-hidden="true" />}
                bgClass={ADVISOR_TONE_STYLES[advisor.tone]}
              >
                <div className="px-3.5 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <p className="text-xs opacity-90 leading-snug">{advisor.detail}</p>
                  {(advisor.targetAction && onSelectAction) || (onSelectTab && advisor.targetTab) ? (
                    <button
                      type="button"
                      onClick={() => {
                        if (advisor.targetAction && onSelectAction) {
                          onSelectAction(advisor.targetAction as GameActionId);
                        } else if (onSelectTab && advisor.targetTab) {
                          onSelectTab(advisor.targetTab);
                        }
                      }}
                      className="min-h-[44px] inline-flex items-center justify-center gap-1 rounded border border-current/30 bg-black/25 px-3 text-xs font-semibold hover:bg-black/40 whitespace-nowrap shrink-0"
                    >
                      <span>Open</span>
                      <ArrowUpRight className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    </button>
                  ) : null}
                </div>
              </CollapsibleSection>
            )}

            {/* Active Conquests, Heists & Sagas */}
            {state.alive &&
              onSelectAction &&
              activeOpsCount > 0 && (
                <CollapsibleSection
                  id="story-active-ops"
                  sectionKey="story_active_ops"
                  defaultOpen
                  testId="active-operations-tracker"
                  title="Active Operations & Sagas"
                  subtitle="Ongoing conquests, syndicate heists, and multi-year sagas"
                  meta={`${activeOpsCount} Active`}
                  metaAccentClass="text-[#6BA8D9]"
                  borderClass="border-white/[0.11]"
                  bgClass="bg-[#11151B]"
                  compact
                >
                  <div className="divide-y divide-white/[0.07]">
                    {state.sagaExpansion?.activeConquest && (
                      <button
                        type="button"
                        onClick={() => onSelectAction('planetary_conquest')}
                        className="w-full min-h-[48px] px-3.5 py-2.5 text-left flex items-center justify-between gap-2 hover:bg-white/[0.03]"
                      >
                        <div className="min-w-0">
                          <div className="text-xs font-semibold text-[#ECEFF4] truncate">
                            Conquest: {state.sagaExpansion.activeConquest.planetName}
                          </div>
                          <div className="font-mono-tabular text-[11px] text-[#6BA8D9]">
                            {state.sagaExpansion.activeConquest.stage === 'orbital_blockade'
                              ? 'Stage 1: Orbital Blockade'
                              : 'Stage 2: Ground Assault'}
                          </div>
                        </div>
                        <ArrowUpRight className="w-4 h-4 text-[#6BA8D9] shrink-0" aria-hidden="true" />
                      </button>
                    )}
                    {state.sagaExpansion?.underworldEmpire?.activeHeist && (
                      <button
                        type="button"
                        onClick={() => onSelectAction('underworld_heists')}
                        className="w-full min-h-[48px] px-3.5 py-2.5 text-left flex items-center justify-between gap-2 hover:bg-white/[0.03]"
                      >
                        <div className="min-w-0">
                          <div className="text-xs font-semibold text-[#ECEFF4] truncate">
                            Heist: {state.sagaExpansion.underworldEmpire.activeHeist.title}
                          </div>
                          <div className="font-mono-tabular text-[11px] text-[#D98A2B]">
                            Phase {Math.max(1, state.sagaExpansion.underworldEmpire.activeHeist.currentPhase)}/3 ·{' '}
                            {state.sagaExpansion.underworldEmpire.activeHeist.alarmRaised
                              ? 'Alarm Tripped'
                              : state.sagaExpansion.underworldEmpire.activeHeist.approach.toUpperCase()}
                          </div>
                        </div>
                        <ArrowUpRight className="w-4 h-4 text-[#D98A2B] shrink-0" aria-hidden="true" />
                      </button>
                    )}
                    {state.sagaExpansion?.activeSagas?.[0] && (
                      <button
                        type="button"
                        onClick={() => onSelectAction('personal_stories')}
                        className="w-full min-h-[48px] px-3.5 py-2.5 text-left flex items-center justify-between gap-2 hover:bg-white/[0.03]"
                      >
                        <div className="min-w-0">
                          <div className="text-xs font-semibold text-[#ECEFF4] truncate">
                            Saga:{' '}
                            {SAGA_EXPANSION_CATALOG.multiYearSagas.find(
                              (s) => s.id === state.sagaExpansion?.activeSagas?.[0]?.sagaId
                            )?.title ?? state.sagaExpansion.activeSagas[0].title}
                          </div>
                          <div className="font-mono-tabular text-[11px] text-[#C4B5FD]">
                            Chapter {state.sagaExpansion.activeSagas[0].currentChapter}/3
                          </div>
                        </div>
                        <ArrowUpRight className="w-4 h-4 text-[#C4B5FD] shrink-0" aria-hidden="true" />
                      </button>
                    )}
                  </div>
                </CollapsibleSection>
              )}

            {/* Era Horizon Forecast (when approaching shift or divergent) */}
            {state.alive &&
              eraForecast &&
              (eraForecast.withinWarningWindow || eraForecast.isDivergentTimeline) && (
                <CollapsibleSection
                  id="story-era-horizon"
                  sectionKey="story_era_horizon"
                  defaultOpen
                  testId="era-horizon-forecast"
                  title={
                    eraForecast.isDivergentTimeline
                      ? eraForecast.currentEraName
                      : eraForecast.transitionTitle
                  }
                  subtitle={eraForecast.factionTransitionSummary}
                  meta={
                    eraForecast.isDivergentTimeline
                      ? 'Divergent'
                      : `${eraForecast.yearsRemaining} yr left`
                  }
                  metaAccentClass="text-[#D98A2B]"
                  borderClass="border-[#D98A2B]/35"
                  bgClass="bg-[#11151B]"
                  compact
                >
                  <div className="px-3.5 py-3 space-y-2">
                    <div className="font-mono-tabular text-[11px] text-[#96A3B3] space-y-0.5">
                      <div>
                        Survival (Tier 6+):{' '}
                        <span
                          className={
                            eraForecast.canPreserveFaction ? 'text-[#3FA372]' : 'text-[#F5A3A3]'
                          }
                        >
                          {eraForecast.survivalReadinessLabel}
                        </span>
                      </div>
                      <div>
                        Supreme Throne (Tier 12+):{' '}
                        <span
                          className={
                            eraForecast.canClaimSupremeThrone ? 'text-[#6BA8D9]' : 'text-[#F4D18C]'
                          }
                        >
                          {eraForecast.throneReadinessLabel}
                        </span>
                      </div>
                    </div>
                  </div>
                </CollapsibleSection>
              )}

            {/* Shipboard Companion Banter & Episode Quick Links */}
            {onSelectAction && (
              <CollapsibleSection
                id="story-companion-pulse"
                sectionKey="story_companion_pulse"
                defaultOpen
                testId="saga-companion-pulse-strip"
                title={sagaHolocron?.currentEpisodeTitle ?? 'Crew dispatch'}
                subtitle="Shipboard companion dispatch & episode quick links"
                meta={`${(state.livingCompanions?.roster ?? []).length}/4 Crew · Cargo ${cargoHold.used}/${cargoHold.capacity}`}
                metaAccentClass="text-[#96A3B3]"
                borderClass="border-white/[0.11]"
                bgClass="bg-[#11151B]"
                compact
              >
                <div className="px-3.5 py-3 space-y-2.5">
                  {companionBanter && (
                    <p className="text-xs text-[#B8C4D4] italic leading-relaxed">
                      <span className="not-italic font-semibold text-[#ECEFF4]">
                        {companionBanter.companionName}:
                      </span>{' '}
                      “{companionBanter.line}”
                    </p>
                  )}
                  <div className="flex flex-wrap gap-1.5 pt-0.5">
                    <button
                      type="button"
                      onClick={() => onSelectAction('living_companions')}
                      className="min-h-[38px] px-3 rounded border border-white/[0.12] bg-[#0D1117] text-xs font-semibold text-[#6EE7B7] hover:border-[#6EE7B7]"
                    >
                      Companions
                    </button>
                    <button
                      type="button"
                      onClick={() => onSelectAction('galactic_exchange')}
                      className="min-h-[38px] px-3 rounded border border-white/[0.12] bg-[#0D1117] text-xs font-semibold text-[#D98A2B] hover:border-[#D98A2B]"
                    >
                      Exchange
                    </button>
                    <button
                      type="button"
                      onClick={() => onSelectAction('saga_crawl')}
                      className="min-h-[38px] px-3 rounded border border-white/[0.12] bg-[#0D1117] text-xs font-semibold text-[#ECEFF4] hover:border-white/30"
                    >
                      Opening Crawl
                    </button>
                  </div>
                </div>
              </CollapsibleSection>
            )}

            {/* Holo-Net News Feed */}
            <HoloNetNewsFeed
              state={state}
              catalog={catalog}
              onOpenLoreInCodex={handleJumpToCodex}
              open={openHoloNet}
              onToggle={toggleHoloNet}
            />
          </div>
        )}
    </>
  );
}
