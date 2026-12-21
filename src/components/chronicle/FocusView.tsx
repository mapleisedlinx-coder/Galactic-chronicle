import { GalaxyPulse } from '../GalaxyPulse';
import { FieldNotes } from '../FieldNotes';
import { findBacta } from '../../engine/freight';
import { Destinies } from '../Destinies';
import { LastLight } from '../LastLight';
import { alertFarshore } from '../../engine/farshore';
import { boardAlert } from '../../engine/companies';
import { Boardroom, Farshore, Letters, TradeWinds } from '../LazyConsoles';
import { ChevronDown, ChevronUp, Compass } from 'lucide-react';
import { playDatapadTone } from '../../engine/sound';
import { CollapsibleSection } from '../CollapsibleSection';
import { hasPendingRoutineDecision } from '../../engine/training';
import { AnnualRoutineStrip } from '../AnnualRoutineStrip';
import type { useChroniclePanel } from './useChroniclePanel';

type Props = Pick<ReturnType<typeof useChroniclePanel>,
  | 'state'
  | 'catalog'
  | 'interruptWorld'
  | 'onCommitExpansionState'
  | 'onRunRoutineAndAdvance'
  | 'onRunSmartYears'
  | 'handleSelectSubTab'
  | 'focusMode'
  | 'setFocusMode'
  | 'consolesOpen'
  | 'toggleConsoles'
  | 'lastLightBannerExpanded'
  | 'toggleLastLightBanner'
  | 'showContacts'
  | 'eraClimate'
  | 'impactScope'
>;

export function FocusView({ panel }: { panel: Props }) {
  const {
    state,
    catalog,
    interruptWorld,
    onCommitExpansionState,
    onRunRoutineAndAdvance,
    onRunSmartYears,
    handleSelectSubTab,
    focusMode,
    setFocusMode,
    consolesOpen,
    toggleConsoles,
    lastLightBannerExpanded,
    toggleLastLightBanner,
    showContacts,
    eraClimate,
    impactScope,
  } = panel;

  return (
    <>
            {/* Focus Mode Segmented Toggle: keeps priority alerts & chronicle front-and-center on mobile */}
            <div className="focus-mode-bar" data-testid="focus-mode-bar">
              {state.alive && !state.prison && !interruptWorld && onCommitExpansionState ? (
                <Destinies state={state} commit={onCommitExpansionState} />
              ) : <div className="focus-mode-copy">
                <strong>{focusMode ? 'Focus Mode' : 'Full Datapad'}</strong>
                <span>
                  {focusMode
                    ? 'Priority alerts & log only'
                    : 'All routines & consoles inline'}
                </span>
              </div>}
              <div className="focus-mode-switch" role="group" aria-label="Story feed view mode">
                <button
                  type="button"
                  title="Show all routines and consoles"
                  data-testid="focus-mode-full"
                  aria-pressed={!focusMode}
                  onClick={() => {
                    playDatapadTone('nav');
                    setFocusMode(false);
                  }}
                >
                  Full
                </button>
                <button
                  type="button"
                  title="Show priority alerts and the chronicle"
                  data-testid="focus-mode-focused"
                  aria-pressed={focusMode}
                  onClick={() => {
                    playDatapadTone('nav');
                    setFocusMode(true);
                  }}
                >
                  Focused
                </button>
              </div>
            </div>

            {state.alive && !interruptWorld && onCommitExpansionState && (
              <>
                {state.world && <GalaxyPulse state={state} catalog={catalog} commit={onCommitExpansionState}/>}
                {!state.prison && <FieldNotes state={state} catalog={catalog} commit={onCommitExpansionState}/>}
                {!state.prison && state.age >= 6 && (!focusMode || state.lastLight?.active) && (
                  <div className="ll-call-row">
                    <LastLight
                      state={state}
                      catalog={catalog}
                      commit={onCommitExpansionState}
                      compact={!state.lastLight?.active && !lastLightBannerExpanded}
                    />
                    {!state.lastLight?.active && (
                      <button
                        type="button"
                        className="ll-call-toggle"
                        data-testid="last-light-banner-toggle"
                        aria-expanded={lastLightBannerExpanded}
                        aria-label={
                          lastLightBannerExpanded
                            ? 'Collapse Last Light banner'
                            : 'Expand Last Light banner'
                        }
                        title={
                          lastLightBannerExpanded
                            ? 'Collapse Last Light banner'
                            : 'Expand Last Light banner'
                        }
                        onClick={() => {
                          playDatapadTone('nav');
                          toggleLastLightBanner();
                        }}
                      >
                        {lastLightBannerExpanded ? (
                          <ChevronUp className="w-4 h-4" aria-hidden="true" />
                        ) : (
                          <ChevronDown className="w-4 h-4" aria-hidden="true" />
                        )}
                      </button>
                    )}
                  </div>
                )}
                {(findBacta(state,catalog) || state.winds?.manifest || state.winds?.reports[0]?.year === state.currentYear) && (
                  <TradeWinds state={state} catalog={catalog} commit={onCommitExpansionState} />
                )}
                {alertFarshore(state) && <Farshore state={state} commit={onCommitExpansionState} />}
                {boardAlert(state) && <Boardroom state={state} catalog={catalog} commit={onCommitExpansionState} />}
                {showContacts && (
                  <Letters state={state} commit={onCommitExpansionState} />
                )}
              </>
            )}

            {/* In Focus Mode, opening the drawer also reveals non-urgent correspondence above it. */}
            {focusMode && state.alive && (
              <CollapsibleSection
                id="story-focus-consoles"
                open={consolesOpen}
                onToggle={toggleConsoles}
                compact
                testId="focus-mode-consoles-drawer"
                title="Routines & Activity Consoles"
                subtitle="Annual routine, era climate, letters & legends"
                meta="Focused"
                metaAccentClass="text-[#6BA8D9]"
                icon={<Compass className="w-4 h-4 text-[#6BA8D9]" aria-hidden="true" />}
                borderClass="border-[var(--theme-border,rgba(214,224,236,0.12))]"
                bgClass="holo-glass"
              >
                <div className="p-3 space-y-3">
                  {!state.prison && (onRunRoutineAndAdvance || onRunSmartYears) && (
                    <AnnualRoutineStrip
                      state={state}
                      catalog={catalog}
                      disabled={hasPendingRoutineDecision(state)}
                      onRunRoutineAndAdvance={onRunRoutineAndAdvance}
                      onRunSmartYears={onRunSmartYears}
                      onCommitExpansionState={onCommitExpansionState}
                    />
                  )}
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-white/[0.08] bg-[#0D1117] px-3 py-2 text-xs">
                    <div className="min-w-0">
                      <div className="font-semibold text-[#ECEFF4]">{eraClimate.activeConditionTitle}</div>
                      <div className="text-[11px] text-[#8FA0B5]">
                        {eraClimate.shortStatusLine} · {impactScope.label}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleSelectSubTab('play')}
                      className="min-h-[36px] rounded border border-[#6BA8D9]/45 bg-[#101A26] px-2.5 text-[11px] font-semibold text-[#A8D8FF] hover:border-[#6BA8D9] whitespace-nowrap"
                    >
                      Open Adventures
                    </button>
                  </div>
                </div>
              </CollapsibleSection>
            )}

            {/* Configurable 1-Tap Annual Routine & Smart Multi-Year Bar */}
    </>
  );
}
