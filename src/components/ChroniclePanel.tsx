import { Starhaven } from './Starhaven';
import { LastLight } from './LastLight';
import { Afterlight, LivingGalaxy } from './LazyConsoles';
import React, { Suspense, useMemo, useState } from 'react';
import { AlertTriangle, Award, Coins, Radio } from 'lucide-react';
import { UnifiedCommandDesk } from './UnifiedCommandDesk';
import { Butterfly } from './Butterfly';
import { buildChronicleCommandDesk } from '../engine/commandDesk';
import { LivingTestamentModal } from './LivingTestamentModal';
import { formatGalacticYear, formatTempEraEventEffectSummary } from '../engine/engine';
import { TabActionGrid } from './TabActionGrid';
import { CollapsibleSection } from './CollapsibleSection';
import { UnifiedConsoleTabs, type UnifiedConsoleTabItem } from './UnifiedConsoleTabs';
import { hasPendingRoutineDecision } from '../engine/training';
import { AnnualRoutineStrip } from './AnnualRoutineStrip';
import { ExpansionPacksDesk } from './ExpansionPacksDesk';
import { TodayPriorityDeck } from './TodayPriorityDeck';
import { EraPrologueCard } from './EraPrologueCard';
import { LivingGalaxy5Card } from './LivingGalaxy5Card';
import type { TodayCardTarget } from '../engine/todayDeck';
import { resolveStorySubTab } from '../engine/subTabNavigation';
import { StoryExportReaderModal, useChroniclePanel } from './chronicle/useChroniclePanel';
import type { ChroniclePanelProps } from './chronicle/useChroniclePanel';
import { FocusView } from './chronicle/FocusView';
import { WorldReportView } from './chronicle/WorldReportView';
import { OpportunitiesView } from './chronicle/OpportunitiesView';
import { HistoryView } from './chronicle/HistoryView';
import { DispatchView } from './chronicle/DispatchView';
import { ArchiveView } from './chronicle/ArchiveView';

export type { ChronicleSubTabId } from './chronicle/useChroniclePanel';

export const ChroniclePanel: React.FC<ChroniclePanelProps> = React.memo(
  (props) => {
  const panel = useChroniclePanel(props);
  const {
    state,
    catalog,
    onAgeUp,
    interruptWorld,
    turnControls,
    onSelectTab,
    onCommitExpansionState,
    onRunRoutineAndAdvance,
    onRunSmartYears,
    activeSubTab,
    handleSelectSubTab,
    setLogOpen,
    focusMode,
    storyReaderState,
    setStoryReaderState,
    era,
    activeFaction,
    promoEligible,
    storyTiles,
  } = panel;

  const [testamentOpen, setTestamentOpen] = useState(false);
  const chronicleDesk = useMemo(
    () => buildChronicleCommandDesk(state, catalog),
    [state, catalog],
  );
  const handleChronicleDeskAction = (actionId: string) => {
    if (actionId === 'chronicle_testament') {
      setTestamentOpen(true);
      return;
    }
    if (actionId === 'chronicle_history') {
      if (activeSubTab !== 'feed') handleSelectSubTab('feed');
      setLogOpen(true);
      requestAnimationFrame(() =>
        document.getElementById('chronicle-log')?.scrollIntoView({ behavior: 'smooth', block: 'start' }),
      );
    }
  };

  return (
      <div className="datapad-stack">
        {/* Single-Row Segmented Bar (Top of Story Tab) */}
        <TabActionGrid
          ariaLabel="Chronicle sections"
          related={activeSubTab === 'dispatch' ? [['wars','Front lines'], ['winds','Trade Winds']] :
            activeSubTab === 'play' ? [['starhaven','Starhaven'], ['signal','Ghost Signal'], ['redline','Redline'], ['afterlight','Afterlight'], ['last-light','Last Light']] :
            [['recorder','Family archive'], ['letters','Letters'], ['legacy','Legacy']]}
          testIdPrefix="story-subtab"
          items={storyTiles}
          activeId={activeSubTab}
          onChange={handleSelectSubTab}
          rightSlot={activeSubTab === 'feed' ? <button data-testid="jump-log" className="rounded-md px-2.5 min-h-[36px] bg-[#172638] text-[#aad9ff] font-bold text-xs whitespace-nowrap" onClick={()=>{
            setLogOpen(true);
            requestAnimationFrame(()=>document.getElementById('chronicle-log')?.scrollIntoView({block:'start'}))
          }}>History</button> : undefined}
          summary={
            <>
              {era?.shortName ?? era?.name ?? state.eraId} · {formatGalacticYear(state.currentYear)}
              <span className="text-[#ffce80] font-semibold max-[479px]:hidden"> ·{' '}
                {state.sandboxRules?.unlimitedActions?'Unlimited actions':`${state.actionsRemaining}/${state.maxActionsPerYear} actions`}
              </span>
            </>
          }
        />

        {turnControls}

        <UnifiedCommandDesk model={chronicleDesk} onAction={handleChronicleDeskAction} />

        {/* Playable What-If Timeline Branching & Side-by-Side Outcome Comparison */}
        <div
          data-testid="chronicle-butterfly-hub"
          className="rounded-xl border border-[#243449] bg-[#0D141F] p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
        >
          <div className="min-w-0 space-y-0.5">
            <div className="font-mono-tabular text-[10px] uppercase tracking-wider text-[#7DD3FC]">
              What-If Timeline Studio · Side-by-Side Outcome Diff
            </div>
            <p className="text-xs text-[#CBD5E1] leading-snug">
              Fork from any recorded turning point or today into a separate save slot without touching your original life, then compare credits, allies, careers, and borders side by side.
            </p>
          </div>
          <div className="shrink-0">
            <Butterfly life={state} />
          </div>
        </div>

        {/* ============================================================
            1. FEED — Immediately above the fold, zero stacked clutter
           ============================================================ */}
        {activeSubTab === 'feed' && (
          <div className="space-y-3">
            {/* Interactive Today Priority Deck (Top 4–6 Priority Cards: Danger -> Decisions -> Story -> Pinned Goal) */}
            <TodayPriorityDeck
              state={state}
              catalog={catalog}
              onCommitState={onCommitExpansionState}
              onNavigate={(target: TodayCardTarget) => {
                if (target.tab === 'chronicle') {
                  if (target.subTab) {
                    const mappedStoryTab = resolveStorySubTab(target.subTab);
                    if (mappedStoryTab !== activeSubTab) {
                      handleSelectSubTab(mappedStoryTab);
                    }
                  }
                  if (target.scrollToId) {
                    if (target.scrollToId === 'chronicle-log') setLogOpen(true);
                    requestAnimationFrame(() =>
                      document
                        .getElementById(target.scrollToId!)
                        ?.scrollIntoView({ behavior: 'smooth', block: 'start' })
                    );
                  }
                  return;
                }
                onSelectTab?.(
                  target.tab,
                  target.subTab ? { targetSubTab: target.subTab } : undefined
                );
              }}
            />

            {/* The Living Galaxy 5.0 — World shifts, autonomous people & traceable blockade decisions */}
            {!interruptWorld && (
              <LivingGalaxy5Card
                state={state}
                catalog={catalog}
                onCommitState={onCommitExpansionState}
              />
            )}

            {/* Career-Specific Era Prologue (Order 66 / Endor / Yuuzhan Vong / Starkiller) */}
            {state.alive && !interruptWorld && onCommitExpansionState && (
              <EraPrologueCard
                state={state}
                catalog={catalog}
                onCommitState={onCommitExpansionState}
              />
            )}

            <FocusView panel={panel} />
            {!focusMode && state.alive && !state.prison && (onRunRoutineAndAdvance || onRunSmartYears) && (
              <AnnualRoutineStrip
                state={state}
                catalog={catalog}
                disabled={hasPendingRoutineDecision(state)}
                onRunRoutineAndAdvance={onRunRoutineAndAdvance}
                onRunSmartYears={onRunSmartYears}
                onCommitExpansionState={onCommitExpansionState}
              />
            )}

            {/* Progressive Galactic Border Crisis Alert (inline detail in Full mode; surfaced via Today Priority Deck in Focused mode) */}
            <WorldReportView panel={panel} />
            {state.alive &&
              state.activeTempEvent &&
              (() => {
                const activeEvt = state.activeTempEvent;
                const isFactionEvent = Boolean(activeEvt.factionMatched);
                const creditsDelta = activeEvt.creditsDelta ?? 0;
                const meritDelta = activeEvt.promotionMeritDelta ?? 0;
                const fastTrack = Boolean(activeEvt.promotionFastTrack);
                const riskDelta = activeEvt.riskLevelDelta ?? 0;
                const heatDelta = activeEvt.heatDelta ?? 0;
                const salaryPct = activeEvt.tempSalaryDeltaPct ?? 0;
                const statEntries = Object.entries(activeEvt.appliedStatDeltas ?? {}).filter(
                  ([, v]) => typeof v === 'number' && v !== 0
                );
                const statLabels: Record<string, string> = {
                  intellect: 'INT',
                  combat: 'CMB',
                  charisma: 'CHR',
                  morale: 'MOR',
                  health: 'HP',
                };
                const accentBorder =
                  riskDelta >= 2
                    ? 'border-[#DC4C4C]/45'
                    : fastTrack || meritDelta > 0
                      ? 'border-[#6BA8D9]/45'
                      : 'border-[#D98A2B]/45';

                return (
                  <CollapsibleSection
                    sectionKey="story_era_event"
                    defaultOpen
                    compact
                    testId="chronicle-era-faction-event-card"
                    title={activeEvt.title}
                    subtitle={
                      isFactionEvent
                        ? `${activeFaction?.shortName ?? state.factionId} DISPATCH`
                        : `${era?.shortName ?? 'ERA'} CONDITION`
                    }
                    meta={`${activeEvt.yearsRemaining} yr${activeEvt.yearsRemaining === 1 ? '' : 's'} left`}
                    metaAccentClass="text-[#D98A2B]"
                    icon={<Radio className="w-4 h-4 text-[#D98A2B]" aria-hidden="true" />}
                    borderClass={accentBorder}
                    bgClass="bg-[#11151B]"
                  >
                    <div
                      aria-label="Active era and faction event"
                      className="px-3.5 py-3 space-y-2"
                    >
                      {promoEligible && onSelectTab && (
                        <div className="flex justify-end">
                          <button
                            type="button"
                            onClick={() => onSelectTab('career')}
                            data-testid="chronicle-event-promotion-btn"
                            className="min-h-[34px] inline-flex items-center gap-1 rounded border border-[#3FA372]/60 bg-[#0F1B16] px-2.5 text-[11px] font-semibold text-[#9BEBC5] hover:border-[#3FA372] whitespace-nowrap shrink-0"
                          >
                            <Award className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                            <span>Promotion</span>
                          </button>
                        </div>
                      )}
                      <p className="text-xs text-[#96A3B3] leading-relaxed">
                        {activeEvt.description}
                      </p>
                      <div
                        data-testid="chronicle-era-faction-event-effects"
                        className="border-t border-white/[0.08] pt-2 flex flex-wrap items-center gap-x-3 gap-y-1 font-mono-tabular text-[11px]"
                      >
                        {creditsDelta !== 0 && (
                          <span
                            className={`inline-flex items-center gap-1 ${
                              creditsDelta > 0 ? 'text-[#6EE7B7]' : 'text-[#F5A3A3]'
                            }`}
                          >
                            <Coins className="w-3 h-3 shrink-0" aria-hidden="true" />
                            {creditsDelta > 0 ? '+' : ''}
                            {creditsDelta.toLocaleString()} cr
                          </span>
                        )}
                        {meritDelta !== 0 && (
                          <span className={meritDelta > 0 ? 'text-[#6BA8D9]' : 'text-[#F5A3A3]'}>
                            Merit {meritDelta > 0 ? '+' : ''}
                            {meritDelta}
                          </span>
                        )}
                        {fastTrack && <span className="text-[#F4D18C]">Fast-Track Promotion</span>}
                        {riskDelta !== 0 && (
                          <span
                            className={`inline-flex items-center gap-1 ${
                              riskDelta > 0 ? 'text-[#F5A3A3]' : 'text-[#6EE7B7]'
                            }`}
                          >
                            <AlertTriangle className="w-3 h-3 shrink-0" aria-hidden="true" />
                            Risk {riskDelta > 0 ? `+${riskDelta}` : riskDelta}
                            {heatDelta !== 0 ? ` · Heat ${heatDelta > 0 ? '+' : ''}${heatDelta}` : ''}
                          </span>
                        )}
                        {salaryPct !== 0 && (
                          <span className={salaryPct > 0 ? 'text-[#6EE7B7]' : 'text-[#F5A3A3]'}>
                            Salary {salaryPct > 0 ? `+${salaryPct}%` : `${salaryPct}%`}
                          </span>
                        )}
                        {statEntries.length > 0 && (
                          <span className="text-[#CBD5E1]">
                            {statEntries
                              .map(
                                ([k, v]) =>
                                  `${(v as number) > 0 ? '+' : ''}${v} ${statLabels[k] ?? k.toUpperCase()}`
                              )
                              .join(' · ')}
                          </span>
                        )}
                        {creditsDelta === 0 &&
                          meritDelta === 0 &&
                          !fastTrack &&
                          riskDelta === 0 &&
                          salaryPct === 0 &&
                          statEntries.length === 0 && (
                            <span className="text-[#96A3B3]">
                              {formatTempEraEventEffectSummary(
                                activeEvt.appliedStatDeltas,
                                activeEvt.tempSalaryDeltaPct,
                                activeEvt.yearsRemaining
                              )}
                            </span>
                          )}
                      </div>
                    </div>
                  </CollapsibleSection>
                );
              })()}

            {/* Compact Yearly Local Opportunity (only when playable this year) */}
            <OpportunitiesView panel={panel} />

            {/* Life Chronicle Feed (Collapsible with Persistent State) */}
            <HistoryView panel={panel} />
          </div>
        )}

        {/* ============================================================
            2. DISPATCH — Storyteller Clocks, News, Active Ops, Forecast
           ============================================================ */}
        {activeSubTab === 'play' && (
          <div className="space-y-3">
            {state.alive && !interruptWorld && !state.prison && onCommitExpansionState ? (() => {
              const storyTabs: UnifiedConsoleTabItem[] = [];
              if (state.age >= 16) {
                storyTabs.push({
                  id: 'starhaven',
                  label: 'Starhaven',
                  content: <Starhaven state={state} commit={onCommitExpansionState} />,
                });
              }
              if (state.age >= 6) {
                storyTabs.push({
                  id: 'last_light',
                  label: 'Last Light',
                  content: (
                    <LastLight state={state} catalog={catalog} commit={onCommitExpansionState} />
                  ),
                });
              }
              storyTabs.push({
                id: 'expansion_packs',
                label: 'Dispatches',
                content: (
                  <ExpansionPacksDesk
                    state={state}
                    catalog={catalog}
                    onCommitState={(next, msg, tone) =>
                      onCommitExpansionState(
                        next,
                        msg ?? 'Expansion dispatch resolved.',
                        tone === 'alert' ? 'hazard' : tone === 'nav' ? 'nav' : 'confirm'
                      )
                    }
                  />
                ),
              });
              storyTabs.push({
                id: 'afterlight',
                label: 'Afterlight',
                content: <Afterlight state={state} commit={onCommitExpansionState} />,
              });
              storyTabs.push({
                id: 'living_galaxy',
                label: 'Living Galaxy',
                content: (
                  <LivingGalaxy
                    state={state}
                    catalog={catalog}
                    commit={onCommitExpansionState}
                    advance={onAgeUp}
                  />
                ),
              });
              return (
                <UnifiedConsoleTabs
                  sectionId="chronicle_story"
                  testIdPrefix="chronicle-story-consoles"
                  title="Story & Horizon Consoles"
                  subtitle="Starhaven, Last Light, Expansion Dispatches, Afterlight, and Living Galaxy"
                  tabs={storyTabs}
                />
              );
            })() : (
              <p className="p-4 text-sm text-slate-300">
                {state.prison ? 'Adventures resume after release.' : 'Finish the current decision to resume adventures.'}
              </p>
            )}
          </div>
        )}

        <DispatchView panel={panel} />

        {/* ============================================================
            4. ARCHIVE — Saga Holocron Crawl, Era Briefing & Lore Codex
           ============================================================ */}
        <ArchiveView panel={panel} />

        {storyReaderState.open && (
          <Suspense fallback={null}>
            <StoryExportReaderModal
              open={storyReaderState.open}
              story={storyReaderState.story}
              filename={storyReaderState.filename}
              characterName={state.name}
              autoDownload
              onClose={() => setStoryReaderState((prev) => ({ ...prev, open: false }))}
            />
          </Suspense>
        )}

        {testamentOpen && onCommitExpansionState && (
          <LivingTestamentModal
            state={state}
            commit={onCommitExpansionState}
            onClose={() => setTestamentOpen(false)}
          />
        )}
      </div>
    );
  }
);
