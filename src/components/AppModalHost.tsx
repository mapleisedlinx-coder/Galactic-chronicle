import {setChildMortality,readGuardianRescue,guardianTurningPoint} from '../engine/childMortality';
import {childMortalityLabel} from './ChildMortalityControl';
import React, { Suspense, lazy } from 'react';
import { useGameState } from '../context/GameStateContext';
import { setLifeDifficulty } from '../engine/difficulty';
import {
  applySupremacyAscensionAck,
  getPendingSupremacyAscensionTier,
  loadHallOfFame,
} from '../engine/engine';
import { playDatapadTone } from '../engine/sound';
import { OutcomeBurstOverlay } from './OutcomeBurstOverlay';
import { HolocronConceptSheet } from './HolocronConceptPopover';
import { resolveTurningPointChoice } from '../engine/dramaticPacing';
import type { ActiveMinigameConfig } from './MinigameModal';
import type { QuickJumpDestination } from './DatapadQuickJumpModal';
import type { ReleaseJumpTarget } from './ReleaseBriefingModal';
import type { CombatLootDrop } from '../engine/combatOverhaul';
import type { GraphicsPreferences } from '../engine/graphicsPreferences';
import type { PrimaryTabId } from '../engine/navigation';
import type { AppUpdaterController } from '../hooks/useAppUpdater';
import type { Shortcuts } from '../engine/wayfinder';
import type {
  CareerMilestoneData,
  CharacterState,
  EraTransition,
  EventData,
  FleetBattleTheaterId,
  JobData,
  MilitaryBattleCommitSummary,
  MilitaryBattleSession,
  WartimeSurpriseEngagement,
} from '../engine/types';
import type { BlueOptionMatch } from '../engine/chronicleSystems';

const TurningPointSpotlight = lazy(() =>
  import('./TurningPointSpotlight').then((m) => ({ default: m.TurningPointSpotlight }))
);
const GalacticCinematicTransitionModal = lazy(() =>
  import('./GalacticCinematicTransitionModal').then((m) => ({
    default: m.GalacticCinematicTransitionModal,
  }))
);
const WorldArrivalVignetteModal = lazy(() =>
  import('./WorldArrivalVignetteModal').then((m) => ({
    default: m.WorldArrivalVignetteModal,
  }))
);
const EventModal = lazy(() =>
  import('./events/EventModal').then((m) => ({ default: m.EventModal }))
);
const PauseModal = lazy(() =>
  import('./events/PauseModal').then((m) => ({ default: m.PauseModal }))
);
const GameOverModal = lazy(() =>
  import('./events/GameOverModal').then((m) => ({ default: m.GameOverModal }))
);
const ElectionDayModal = lazy(() =>
  import('./ElectionDayModal').then((m) => ({ default: m.ElectionDayModal }))
);
const HallOfFameModal = lazy(() =>
  import('./HallOfFameModal').then((m) => ({ default: m.HallOfFameModal }))
);
const TacticalCommandSheet = lazy(() =>
  import('./TacticalCommandSheet').then((m) => ({ default: m.TacticalCommandSheet }))
);
const HolocronLegacyPosterModal = lazy(() =>
  import('./EconomySparklineAndLegacyModal').then((m) => ({
    default: m.HolocronLegacyPosterModal,
  }))
);
const MilitaryCombatModal = lazy(() =>
  import('./MilitaryCombatModal').then((m) => ({ default: m.MilitaryCombatModal }))
);
const FleetTacticalBattleModal = lazy(() =>
  import('./fleet/FleetTacticalBattleModal').then((m) => ({
    default: m.FleetTacticalBattleModal,
  }))
);
const HyperspaceEncounterModal = lazy(() =>
  import('./StarshipQuartersAndTransitPanel').then((m) => ({
    default: m.HyperspaceEncounterModal,
  }))
);
const CrewAndStrongholdModal = lazy(() =>
  import('./CrewAndStrongholdModal').then((m) => ({ default: m.CrewAndStrongholdModal }))
);
const CantinaSabaccModal = lazy(() =>
  import('./CantinaSabaccModal').then((m) => ({ default: m.CantinaSabaccModal }))
);
const LightsaberForgeModal = lazy(() =>
  import('./LightsaberForgeModal').then((m) => ({ default: m.LightsaberForgeModal }))
);
const TacticalShowdownModal = lazy(() =>
  import('./TacticalShowdownModal').then((m) => ({ default: m.TacticalShowdownModal }))
);
const CanonDivergenceModal = lazy(() =>
  import('./CanonDivergenceModal').then((m) => ({ default: m.CanonDivergenceModal }))
);
const LegacyOrderAndEchoesModal = lazy(() =>
  import('./LegacyOrderAndEchoesModal').then((m) => ({
    default: m.LegacyOrderAndEchoesModal,
  }))
);
const TacticalSkillEncounterModal = lazy(() =>
  import('./TacticalSkillEncounterModal').then((m) => ({
    default: m.TacticalSkillEncounterModal,
  }))
);
const DiplomaticSummitModal = lazy(() =>
  import('./DiplomaticSummitModal').then((m) => ({ default: m.DiplomaticSummitModal }))
);
const LivingCompanionsModal = lazy(() =>
  import('./LivingCompanionsModal').then((m) => ({ default: m.LivingCompanionsModal }))
);
const GalacticExchangeModal = lazy(() =>
  import('./GalacticExchangeModal').then((m) => ({ default: m.GalacticExchangeModal }))
);
const SagaHolocronCrawlModal = lazy(() =>
  import('./SagaHolocronCrawlModal').then((m) => ({ default: m.SagaHolocronCrawlModal }))
);
const ForceDuelModal = lazy(() =>
  import('./ForceDuelModal').then((m) => ({ default: m.ForceDuelModal }))
);
const BountyHuntModal = lazy(() =>
  import('./BountyHuntModal').then((m) => ({ default: m.BountyHuntModal }))
);
const HyperlaneConvoyAndEspionageModal = lazy(() =>
  import('./HyperlaneConvoyAndEspionageModal').then((m) => ({
    default: m.HyperlaneConvoyAndEspionageModal,
  }))
);
const DynastyVaultAndBioModal = lazy(() =>
  import('./DynastyVaultAndBioModal').then((m) => ({
    default: m.DynastyVaultAndBioModal,
  }))
);
const Age50SuccessionPreviewModal = lazy(() =>
  import('./Age50SuccessionPreviewModal').then((m) => ({
    default: m.Age50SuccessionPreviewModal,
  }))
);
const PlanetaryConquestAndSquadModal = lazy(() =>
  import('./PlanetaryConquestAndSquadModal').then((m) => ({
    default: m.PlanetaryConquestAndSquadModal,
  }))
);
const UnderworldHeistModal = lazy(() =>
  import('./UnderworldHeistModal').then((m) => ({ default: m.UnderworldHeistModal }))
);
const ForceMandalorianPathsModal = lazy(() =>
  import('./ForceMandalorianPathsModal').then((m) => ({
    default: m.ForceMandalorianPathsModal,
  }))
);
const StoryEngineModal = lazy(() =>
  import('./StoryEngineModal').then((m) => ({ default: m.StoryEngineModal }))
);
const HolocronGuideModal = lazy(() =>
  import('./HolocronGuideModal').then((m) => ({ default: m.HolocronGuideModal }))
);
const ReleaseBriefingModal = lazy(() =>
  import('./ReleaseBriefingModal').then((m) => ({ default: m.ReleaseBriefingModal }))
);
const MinigameModal = lazy(() =>
  import('./MinigameModal').then((m) => ({ default: m.MinigameModal }))
);
const CareerMilestoneModal = lazy(() =>
  import('./CareerMilestoneModal').then((m) => ({ default: m.CareerMilestoneModal }))
);
const TransitionAlertModal = lazy(() =>
  import('./TransitionAlertModal').then((m) => ({ default: m.TransitionAlertModal }))
);
const PromotionCommendationModal = lazy(() =>
  import('./PromotionCommendationModal').then((m) => ({
    default: m.PromotionCommendationModal,
  }))
);
const PromotionOfferModal = lazy(() =>
  import('./PromotionOfferModal').then((m) => ({ default: m.PromotionOfferModal }))
);
const SupremacyAscensionModal = lazy(() =>
  import('./SupremacyAscensionModal').then((m) => ({ default: m.SupremacyAscensionModal }))
);

export interface AppModalHostProps {
  pendingTransition: EraTransition | undefined;
  pendingCareerMilestone: CareerMilestoneData | undefined;
  pendingEvent: EventData | undefined;
  transitionTargetJobs: JobData[];
  transitionResolving: boolean;
  handleResolveTransition: (choiceId: string) => void;
  handleResolveCareerMilestone: (choiceId: string) => void;
  handleResolveEvent: (choiceId: string) => void;
  handleResolveBlueOption: (blueOption: BlueOptionMatch) => void;
  handlePromote: (targetJobId?: string, dilemmaChoiceId?: string) => void;
  handleDismissPromotionOffer: () => void;
  handleDismissElectionResolution: () => void;
  activeMinigame: ActiveMinigameConfig | null;
  setActiveMinigame: (next: ActiveMinigameConfig | null) => void;
  handleCompleteMinigame: (result: { won: boolean; score: number }) => void;
  activeMilitaryBattle: MilitaryBattleSession | null;
  setActiveMilitaryBattle: (next: MilitaryBattleSession | null) => void;
  activeSurpriseFleetAmbush: {
    theaterId: FleetBattleTheaterId;
    nemesisName?: string;
  } | null;
  setActiveSurpriseFleetAmbush: (
    next: {
      theaterId: FleetBattleTheaterId;
      nemesisName?: string;
    } | null
  ) => void;
  activeConquestBattle: {
    stage: 'orbital_blockade' | 'ground_assault';
    planetId: string;
    planetName: string;
  } | null;
  setActiveConquestBattle: (
    next: {
      stage: 'orbital_blockade' | 'ground_assault';
      planetId: string;
      planetName: string;
    } | null
  ) => void;
  handleFinishMilitaryBattle: (
    finalSession: MilitaryBattleSession,
    lootDrops?: CombatLootDrop[]
  ) => MilitaryBattleCommitSummary;
  handleSquadBattleReport: (report: {
    won: boolean;
    deployedVeteranIds: string[];
    casualtyVeteranIds: string[];
    totalEnemyKills: number;
  }) => void;
  handleConquestOutcome: (stage: 'orbital_blockade' | 'ground_assault', won: boolean) => void;
  handleProceedToConquestGround: () => void;
  pendingSurpriseBattle: WartimeSurpriseEngagement | null;
  handleDeclineSurpriseBattle: () => void;
  handleAcceptSurpriseBattle: () => void;
  shortcuts: Shortcuts;
  remember: (id: string, pin?: boolean) => void;
  visit: (dest: QuickJumpDestination) => void;
  quickJumpDestinations: QuickJumpDestination[];
  showAllUnlocked: boolean;
  disableTabSwipe: boolean;
  returnToLifeAfterAgeUp: boolean;
  handleToggleReturnToLife: () => void;
  handleToggleShowAllUnlocked: () => void;
  handleToggleDisableTabSwipe: () => void;
  handleSwitchTab: (
    tab: PrimaryTabId,
    opts?: {
      targetSubTab?: string;
      preserveNavStack?: boolean;
      scrollTargetId?: string;
    }
  ) => void;
  handleExpansionCommit: (nextState: CharacterState, toastMsg?: string) => void;
  handleTravelPlanet: (planetId: string) => void;
  handleStartDynastyHeir: (heirState: CharacterState, targetEraId: string) => Promise<boolean>;
  handleLaunchConquestBattle: (
    stage: 'orbital_blockade' | 'ground_assault',
    planetId: string
  ) => void;
  legacyOrderInitialTab: 'order' | 'echoes';
  setLegacyOrderInitialTab: React.Dispatch<React.SetStateAction<'order' | 'echoes'>>;
  convoyOpsModal: {
    open: boolean;
    mode: 'convoy' | 'espionage';
    hyperlaneId: string | null;
    targetPlanetId: string | null;
  };
  dynastyModal: {
    open: boolean;
    tab: 'vault' | 'tree' | 'heirlooms' | 'biography';
  };
  setDynastyModal: React.Dispatch<
    React.SetStateAction<{
      open: boolean;
      tab: 'vault' | 'tree' | 'heirlooms' | 'biography';
    }>
  >;
  conquestModal: {
    open: boolean;
    tab: 'conquest' | 'squad';
  };
  forceMandoModal: {
    open: boolean;
    tab: 'force_specs' | 'grey_force' | 'mandalorian';
  };
  renderModalBreadcrumb: (currentTitle: string) => React.ReactNode;
  closeAllNavigationModals: (clearTrail?: boolean) => void;
  reduceMotion: boolean;
  muted: boolean;
  graphicsPrefs: GraphicsPreferences;
  activeJobThemeLabel: string;
  appUpdater: AppUpdaterController;
  handleChangeGraphicsPrefs: (patch: Partial<GraphicsPreferences>) => void;
  handleResetGraphicsPrefs: () => void;
  handleToggleMute: () => void;
  handleToggleReduceMotion: () => void;
  handleContinue: (overrideState?: CharacterState) => Promise<void>;
  handleResetSave: () => void;
  handleContinueAsChild: (childId: string) => Promise<boolean>;
  handleReplayEra?: (eraId: string, factionId: string, speciesId: string, dynastySurname: string) => void;
}

export const AppModalHost: React.FC<AppModalHostProps> = ({
  pendingTransition,
  pendingCareerMilestone,
  pendingEvent,
  transitionTargetJobs,
  transitionResolving,
  handleResolveTransition,
  handleResolveCareerMilestone,
  handleResolveEvent,
  handleResolveBlueOption,
  handlePromote,
  handleDismissPromotionOffer,
  handleDismissElectionResolution,
  activeMinigame,
  setActiveMinigame,
  handleCompleteMinigame,
  activeMilitaryBattle,
  setActiveMilitaryBattle,
  activeSurpriseFleetAmbush,
  setActiveSurpriseFleetAmbush,
  activeConquestBattle,
  setActiveConquestBattle,
  handleFinishMilitaryBattle,
  handleSquadBattleReport,
  handleConquestOutcome,
  handleProceedToConquestGround,
  pendingSurpriseBattle,
  handleDeclineSurpriseBattle,
  handleAcceptSurpriseBattle,
  shortcuts,
  remember,
  visit,
  quickJumpDestinations,
  showAllUnlocked,
  disableTabSwipe,
  returnToLifeAfterAgeUp,
  handleToggleReturnToLife,
  handleToggleShowAllUnlocked,
  handleToggleDisableTabSwipe,
  handleSwitchTab,
  handleExpansionCommit,
  handleTravelPlanet,
  handleStartDynastyHeir,
  handleLaunchConquestBattle,
  legacyOrderInitialTab,
  convoyOpsModal,
  dynastyModal,
  setDynastyModal,
  conquestModal,
  forceMandoModal,
  renderModalBreadcrumb,
  closeAllNavigationModals,
  reduceMotion,
  muted,
  graphicsPrefs,
  activeJobThemeLabel,
  appUpdater,
  handleChangeGraphicsPrefs,
  handleResetGraphicsPrefs,
  handleToggleMute,
  handleToggleReduceMotion,
  handleContinue,
  handleResetSave,
  handleContinueAsChild,
  handleReplayEra,
}) => {
  const {
    state,
    catalog,
    phase,
    modalFlags,
    dispatchModal,
    activeBurst,
    activeCinematicTransition,
    setActiveCinematicTransition,
    pendingPromotionShowcase,
    setPendingPromotionShowcase,
    hallOfFameEntries,
    setHallOfFameEntries,
    commitState,
    latestStateRef,
    showFeedback,
    announceLive,
    triggerBurstFromDiff,
    setPhase,
    setState,
    flushPendingSave,
    playingSaveStatus,
    playingSlotId,
  } = useGameState();

  if (!state) return null;
  const guardian=readGuardianRescue(state.guardianRescue,state);
  const turningPoint=guardian?guardianTurningPoint(state,guardian,catalog):state.pendingTurningPoint;

  return (
    <>
      <Suspense fallback={null}>
        {!guardian && pendingTransition && phase === 'playing' && (
          <TransitionAlertModal
            transition={pendingTransition}
            state={state}
            catalog={catalog}
            targetEraJobs={transitionTargetJobs}
            loading={transitionResolving}
            onChoose={handleResolveTransition}
          />
        )}

        {!guardian && !pendingTransition && pendingCareerMilestone && phase === 'playing' && (
          <CareerMilestoneModal
            milestone={pendingCareerMilestone}
            state={state}
            catalog={catalog}
            onChoose={handleResolveCareerMilestone}
          />
        )}

        {(guardian || (!pendingTransition && !pendingCareerMilestone)) &&
          turningPoint &&
          phase === 'playing' && (
            <TurningPointSpotlight
              turningPoint={turningPoint}
              characterName={state.name}
              guardianContext={guardian?{planet:catalog.planets.find(p=>p.id===guardian.planetId)?.name??guardian.planetId,policy:childMortalityLabel(guardian.mode),source:guardian.label}:undefined}
              onResolveChoice={(choiceId) => {
                const latest=latestStateRef.current;if(latest!==state){showFeedback('The decision changed. Review the current terms before choosing.');return;}
                const res = resolveTurningPointChoice(latest, choiceId, catalog);
                if(res.state!==latest){playDatapadTone('confirm');triggerBurstFromDiff(latest,res.state,{source:'event'});commitState(res.state);}
                showFeedback(res.summary);
                announceLive?.(res.summary);
              }}
            />
          )}

        {!guardian && !pendingTransition &&
          !pendingCareerMilestone &&
          !state.pendingTurningPoint &&
          pendingEvent &&
          phase === 'playing' && (
            <EventModal
              event={pendingEvent}
              state={state}
              catalog={catalog}
              onChoose={handleResolveEvent}
              onChooseBlueOption={handleResolveBlueOption}
            />
          )}

        {!guardian && !pendingTransition &&
          !pendingCareerMilestone &&
          !pendingEvent &&
          activeCinematicTransition &&
          phase === 'playing' && (
            <GalacticCinematicTransitionModal
              catalog={catalog}
              year={state.currentYear}
              transition={activeCinematicTransition}
              reduceMotion={reduceMotion}
              onComplete={() => {
                const target = activeCinematicTransition.onCompleteTargetTab;
                setActiveCinematicTransition(null);
                if (target) {
                  handleSwitchTab(target.tab, { targetSubTab: target.subTab });
                }
              }}
            />
          )}

        {!guardian && !pendingTransition &&
          !pendingCareerMilestone &&
          !pendingEvent &&
          !activeCinematicTransition &&
          pendingPromotionShowcase &&
          phase === 'playing' && (
            <PromotionCommendationModal
              location={catalog.planets.find(p=>p.id===state.currentPlanetId)?.name}
              showcase={pendingPromotionShowcase}
              onClose={() => setPendingPromotionShowcase(null)}
            />
          )}

        {!guardian && !pendingTransition &&
          !pendingCareerMilestone &&
          !pendingEvent &&
          !activeCinematicTransition &&
          !pendingPromotionShowcase &&
          state.pendingPromotionOffer &&
          phase === 'playing' && (
            <PromotionOfferModal
              state={state}
              catalog={catalog}
              offer={state.pendingPromotionOffer}
              onPromote={handlePromote}
              onDismiss={handleDismissPromotionOffer}
            />
          )}

        {!guardian && !pendingTransition &&
          !pendingCareerMilestone &&
          !pendingEvent &&
          !activeCinematicTransition &&
          !pendingPromotionShowcase &&
          !state.pendingPromotionOffer &&
          state.electionState?.pendingResolution &&
          phase === 'playing' && (
            <ElectionDayModal
              resolution={state.electionState.pendingResolution}
              onDismiss={handleDismissElectionResolution}
            />
          )}

        {!guardian && !pendingTransition &&
          !pendingCareerMilestone &&
          !pendingEvent &&
          !activeCinematicTransition &&
          !pendingPromotionShowcase &&
          !state.pendingPromotionOffer &&
          !state.electionState?.pendingResolution &&
          phase === 'playing' &&
          (() => {
            const pendingSupremacyTier = getPendingSupremacyAscensionTier(state, catalog);
            if (pendingSupremacyTier === null) return null;
            return (
              <SupremacyAscensionModal
                state={state}
                catalog={catalog}
                milestoneTier={pendingSupremacyTier}
                onClaim={() => {
                  const res = applySupremacyAscensionAck(state, catalog);
                  handleExpansionCommit(
                    res.state,
                    res.milestoneTier === 15
                      ? 'True Supremacy claimed — Throne perks and live Galaxy Reactions are now active.'
                      : `Sovereign Tier ${res.milestoneTier} milestone acknowledged.`
                  );
                }}
              />
            );
          })()}

        {activeMinigame && phase === 'playing' && (
          <MinigameModal
            config={activeMinigame}
            characterState={state}
            eraId={state.eraId}
            factionId={state.factionId}
            bestScore={state.minigameStats?.bestScoreByType?.[activeMinigame.type]}
            onComplete={handleCompleteMinigame}
            onCancel={() => setActiveMinigame(null)}
          />
        )}

        {modalFlags.hallOfFame && (
          <HallOfFameModal
            open={modalFlags.hallOfFame}
            entries={hallOfFameEntries}
            onEntriesChange={setHallOfFameEntries}
            breadcrumbBar={renderModalBreadcrumb('Hall of Fame')}
            onClose={() => closeAllNavigationModals(true)}
          />
        )}
      </Suspense>

      <Suspense fallback={null}>
        {state.frontier?.pendingTransit && phase === 'playing' && (
          <HyperspaceEncounterModal
            state={state}
            catalog={catalog}
            onResolve={(res) => {
              playDatapadTone(res.neutral ? 'confirm' : res.passed ? 'victory' : 'hazard');
              if(!res.neutral)triggerBurstFromDiff(state, res.state, {
                source: 'hyperspace',
                passed: res.passed,
              });
              if(res.success)commitState(res.state);
              showFeedback(res.message);
            }}
          />
        )}

        {activeMilitaryBattle && phase === 'playing' && (
          <MilitaryCombatModal
            initialSession={activeMilitaryBattle}
            characterState={state}
            catalog={catalog}
            eraId={state.eraId}
            factionId={state.factionId}
            conquestStage={activeConquestBattle?.stage ?? null}
            conquestPlanetName={activeConquestBattle?.planetName ?? null}
            onFinishBattle={handleFinishMilitaryBattle}
            onCommitState={handleExpansionCommit}
            onAnnounce={announceLive}
            onSquadBattleReport={handleSquadBattleReport}
            onConquestOutcome={handleConquestOutcome}
            onProceedToConquestGround={handleProceedToConquestGround}
            onClose={() => {
              setActiveMilitaryBattle(null);
              setActiveConquestBattle(null);
            }}
          />
        )}

        {activeSurpriseFleetAmbush && phase === 'playing' && (
          <FleetTacticalBattleModal
            state={state}
            catalog={catalog}
            theaterId={activeSurpriseFleetAmbush.theaterId}
            nemesisName={activeSurpriseFleetAmbush.nemesisName}
            isNemesisAmbush
            onCommitState={(nextState, msg, tone) => {
              commitState(nextState);
              if (msg) showFeedback(msg);
              if (tone) playDatapadTone(tone === 'alert' ? 'alert' : 'victory');
            }}
            onClose={() => setActiveSurpriseFleetAmbush(null)}
          />
        )}

        {(modalFlags.quickJump || modalFlags.galacticHub) && (
          <TacticalCommandSheet
            shortcuts={shortcuts}
            onPin={(id) => remember(id, true)}
            onVisit={visit}
            destinations={quickJumpDestinations}
            showAllUnlocked={showAllUnlocked}
            onToggleShowAllUnlocked={handleToggleShowAllUnlocked}
            onClose={() => {
              dispatchModal({ type: 'close', modal: 'quickJump' });
              dispatchModal({ type: 'close', modal: 'galacticHub' });
            }}
          />
        )}

        {modalFlags.crewStronghold && (
          <CrewAndStrongholdModal
            open={modalFlags.crewStronghold}
            state={state}
            onCommitState={handleExpansionCommit}
            breadcrumbBar={renderModalBreadcrumb('Crew & Safe-House')}
            onClose={() => closeAllNavigationModals(true)}
          />
        )}

        {modalFlags.sabaccModal && (
          <CantinaSabaccModal
            open={modalFlags.sabaccModal}
            state={state}
            onCommitState={handleExpansionCommit}
            breadcrumbBar={renderModalBreadcrumb('Kessel Sabacc & Fathier')}
            onClose={() => closeAllNavigationModals(true)}
          />
        )}

        {modalFlags.lightsaberForge && (
          <LightsaberForgeModal
            open={modalFlags.lightsaberForge}
            state={state}
            onCommitState={handleExpansionCommit}
            breadcrumbBar={renderModalBreadcrumb('Lightsaber & Beskar Forge')}
            onClose={() => closeAllNavigationModals(true)}
          />
        )}

        {modalFlags.tacticalShowdown && (
          <TacticalShowdownModal
            open={modalFlags.tacticalShowdown}
            state={state}
            catalog={catalog}
            onCommitState={handleExpansionCommit}
            breadcrumbBar={renderModalBreadcrumb('Tactical Showdown Arena')}
            onClose={() => closeAllNavigationModals(true)}
          />
        )}

        {(modalFlags.canonDivergence || modalFlags.localLoreMaster) && (
          <CanonDivergenceModal
            open={modalFlags.canonDivergence || modalFlags.localLoreMaster}
            state={state}
            catalog={catalog}
            initialTab={modalFlags.localLoreMaster ? 'oracle' : 'threads'}
            onCommitState={handleExpansionCommit}
            breadcrumbBar={renderModalBreadcrumb(
              modalFlags.localLoreMaster ? 'Divergence Hub · Lore Oracle' : 'Divergence Hub'
            )}
            onClose={() => closeAllNavigationModals(true)}
          />
        )}

        {modalFlags.legacyOrderEchoes && (
          <LegacyOrderAndEchoesModal
            open={modalFlags.legacyOrderEchoes}
            state={state}
            catalog={catalog}
            initialTab={legacyOrderInitialTab}
            onCommitState={handleExpansionCommit}
            onClose={() => closeAllNavigationModals(true)}
          />
        )}

        {modalFlags.skillEncounters && (
          <TacticalSkillEncounterModal
            open={modalFlags.skillEncounters}
            state={state}
            onCommitState={handleExpansionCommit}
            onClose={() => closeAllNavigationModals(true)}
          />
        )}

        {modalFlags.diplomaticSummit && (
          <DiplomaticSummitModal
            open={modalFlags.diplomaticSummit}
            state={state}
            catalog={catalog}
            onCommitState={handleExpansionCommit}
            breadcrumbBar={renderModalBreadcrumb('Diplomatic Summit Chamber')}
            onClose={() => closeAllNavigationModals(true)}
          />
        )}

        {modalFlags.livingCompanions && (
          <LivingCompanionsModal
            open={modalFlags.livingCompanions}
            state={state}
            onCommitState={handleExpansionCommit}
            breadcrumbBar={renderModalBreadcrumb('Companion Loyalty Arcs')}
            onClose={() => closeAllNavigationModals(true)}
          />
        )}

        {modalFlags.galacticExchange && (
          <GalacticExchangeModal
            open={modalFlags.galacticExchange}
            state={state}
            catalog={catalog}
            onCommitState={handleExpansionCommit}
            onTravelPlanet={(planetId) => {
              closeAllNavigationModals(true);
              handleTravelPlanet(planetId);
            }}
            onOpenGalaxyMap={() => {
              closeAllNavigationModals(false);
              handleSwitchTab('galaxy', { targetSubTab: 'holomap' });
            }}
            breadcrumbBar={renderModalBreadcrumb('Galactic Exchange')}
            onClose={() => closeAllNavigationModals(true)}
          />
        )}

        {modalFlags.holoCrawl && (
          <SagaHolocronCrawlModal
            open={modalFlags.holoCrawl}
            state={state}
            catalog={catalog}
            breadcrumbBar={renderModalBreadcrumb('Saga Holocron Crawl')}
            onClose={() => closeAllNavigationModals(true)}
          />
        )}

        {state.worldStory?.pendingArrival && !activeCinematicTransition && (
          <WorldArrivalVignetteModal
            state={state}
            catalog={catalog}
            onCommitState={handleExpansionCommit}
          />
        )}

        {modalFlags.forceDuelModal && (
          <ForceDuelModal
            open={modalFlags.forceDuelModal}
            state={state}
            onCommitState={handleExpansionCommit}
            breadcrumbBar={renderModalBreadcrumb('Force & Lightsaber Duel')}
            onClose={() => closeAllNavigationModals(true)}
          />
        )}

        {modalFlags.bountyModal && (
          <BountyHuntModal
            open={modalFlags.bountyModal}
            state={state}
            catalog={catalog}
            onCommitState={handleExpansionCommit}
            breadcrumbBar={renderModalBreadcrumb('Bounty Contracts')}
            onClose={() => closeAllNavigationModals(true)}
          />
        )}

        {convoyOpsModal.open && (
          <HyperlaneConvoyAndEspionageModal
            open={convoyOpsModal.open}
            state={state}
            catalog={catalog}
            initialMode={convoyOpsModal.mode}
            initialHyperlaneId={convoyOpsModal.hyperlaneId}
            initialTargetPlanetId={convoyOpsModal.targetPlanetId}
            onCommitState={handleExpansionCommit}
            breadcrumbBar={renderModalBreadcrumb(
              convoyOpsModal.mode === 'espionage' ? 'Syndicate Espionage' : 'Hyperlane Convoys'
            )}
            onClose={() => closeAllNavigationModals(true)}
          />
        )}

        {dynastyModal.open && (
          <DynastyVaultAndBioModal
            open={dynastyModal.open}
            state={state}
            catalog={catalog}
            initialTab={dynastyModal.tab}
            onCommitState={handleExpansionCommit}
            onStartHeir={handleStartDynastyHeir}
            onOpenSuccessionPreview={() => {
              setDynastyModal((prev) => ({ ...prev, open: false }));
              dispatchModal({ type: 'open', modal: 'successionPreview' });
            }}
            onCommuneEcho={() => {
              setDynastyModal((prev) => ({ ...prev, open: false }));
              dispatchModal({ type: 'open', modal: 'legacyOrderEchoes' });
            }}
            breadcrumbBar={renderModalBreadcrumb('Dynasty Vault & Bio')}
            onClose={() => closeAllNavigationModals(true)}
          />
        )}

        {modalFlags.successionPreview && (
          <Age50SuccessionPreviewModal
            open={modalFlags.successionPreview}
            state={state}
            catalog={catalog}
            onCommitState={handleExpansionCommit}
            onContinueAsChild={handleContinueAsChild}
            onAnnounce={announceLive}
            breadcrumbBar={renderModalBreadcrumb('Succession Preview & Will')}
            onClose={() => closeAllNavigationModals(true)}
          />
        )}

        {conquestModal.open && (
          <PlanetaryConquestAndSquadModal
            open={conquestModal.open}
            state={state}
            catalog={catalog}
            initialTab={conquestModal.tab}
            onCommitState={handleExpansionCommit}
            onLaunchConquestBattle={(stage, planetId) =>
              handleLaunchConquestBattle(stage, planetId)
            }
            breadcrumbBar={renderModalBreadcrumb('Planetary Conquest')}
            onClose={() => closeAllNavigationModals(true)}
          />
        )}

        {modalFlags.underworldModal && (
          <UnderworldHeistModal
            open={modalFlags.underworldModal}
            state={state}
            onCommitState={handleExpansionCommit}
            breadcrumbBar={renderModalBreadcrumb('Underworld Syndicate')}
            onClose={() => closeAllNavigationModals(true)}
          />
        )}

        {forceMandoModal.open && (
          <ForceMandalorianPathsModal
            open={forceMandoModal.open}
            state={state}
            catalog={catalog}
            initialTab={forceMandoModal.tab}
            onCommitState={handleExpansionCommit}
            breadcrumbBar={renderModalBreadcrumb('Force & Mandalorian Paths')}
            onClose={() => closeAllNavigationModals(true)}
          />
        )}

        {modalFlags.storyEngine && (
          <StoryEngineModal
            open={modalFlags.storyEngine}
            state={state}
            catalog={catalog}
            onCommitState={handleExpansionCommit}
            breadcrumbBar={renderModalBreadcrumb('Chronicle Archive & Legends')}
            onClose={() => closeAllNavigationModals(true)}
          />
        )}

        {modalFlags.holocronGuide && (
          <HolocronGuideModal
            open={modalFlags.holocronGuide}
            catalog={catalog}
            breadcrumbBar={renderModalBreadcrumb('Holocron Guide')}
            onClose={() => closeAllNavigationModals(true)}
            onStartInteractiveTutorial={() => {
              closeAllNavigationModals(true);
              handleSwitchTab('chronicle');
            }}
          />
        )}

        {modalFlags.releaseNotes && (
          <ReleaseBriefingModal
            open={modalFlags.releaseNotes}
            onClose={() => closeAllNavigationModals(true)}
            onJumpToTab={(tab: ReleaseJumpTarget) => {
              closeAllNavigationModals(true);
              if (tab === 'legends' || tab === 'last-light' || tab === 'destinies' || tab === 'atlas' || tab === 'studio' || tab === 'decks' || tab === 'redline' || tab === 'signal' || tab === 'starhaven' || tab === 'odyssey' || tab === 'bloodlines' || tab === 'frontlines' || tab === 'horizons' || tab === 'board' || tab === 'butterfly' || tab === 'shadows' || tab === 'ascendancy' || tab === 'lookout' || tab === 'lives') {
                const target = quickJumpDestinations.find((item) => item.id === 'jump-' + tab);
                if (target && !target.locked) visit(target);
                else showFeedback(target?.locked ?? 'Opens at age 6.');
              } else {
                const tabMap: Record<
                  Exclude<ReleaseJumpTarget, 'legends' | 'last-light' | 'destinies' | 'atlas' | 'studio' | 'decks' | 'redline' | 'signal' | 'starhaven' | 'odyssey' | 'bloodlines' | 'frontlines' | 'horizons' | 'board' | 'butterfly' | 'shadows' | 'ascendancy' | 'lookout' | 'lives'>,
                  PrimaryTabId
                > = {
                  chronicle: 'chronicle',
                  life: 'self',
                  career: 'path',
                  activities: 'path',
                  factions: 'galaxy',
                };
                handleSwitchTab(tabMap[tab], tab==='life' ? {targetSubTab:'overview'} : tab==='career' ? {targetSubTab:'duty'} : tab==='chronicle' ? {targetSubTab:'feed'} : undefined);
              }
            }}
          />
        )}

        {modalFlags.legacyPoster && (
          <HolocronLegacyPosterModal
            state={state}
            catalog={catalog}
            breadcrumbBar={renderModalBreadcrumb('Legacy Poster')}
            onClose={() => closeAllNavigationModals(true)}
          />
        )}
      </Suspense>

      {pendingSurpriseBattle && !activeMilitaryBattle && !activeSurpriseFleetAmbush && phase === 'playing' && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="wartime-surprise-title"
          data-testid="wartime-surprise-modal"
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#04070C]/85 backdrop-blur-sm sm:p-4"
        >
          <div className="w-full max-w-lg max-h-[90dvh] overflow-y-auto overscroll-y-contain touch-pan-y rounded-t-2xl sm:rounded-2xl border border-[#7F2929] bg-[#0B111A] p-5 text-white space-y-4">
            <div className="space-y-1.5">
              <div className="font-mono-tabular text-xs font-semibold text-[#F87171]">
                {pendingSurpriseBattle.isFleetNemesisAmbush
                  ? `Nemesis Admiral Ambush · Tier ${pendingSurpriseBattle.nemesisGrudgeTier ?? 2}/4`
                  : `Wartime Flashpoint · ${
                      pendingSurpriseBattle.deployment.theater === 'space'
                        ? 'Naval Space Engagement'
                        : 'Army Ground Engagement'
                    }`}
              </div>
              <h3 id="wartime-surprise-title" className="text-base font-semibold text-white">
                {pendingSurpriseBattle.alertHeadline}
              </h3>
              <p className="text-xs sm:text-sm text-[#CBD5E1] leading-relaxed">
                {pendingSurpriseBattle.alertBody}
              </p>
            </div>

            <div className="rounded-xl border border-[#1E2C3E] bg-[#101824] p-3 font-mono-tabular text-xs space-y-1">
              <div className="text-[#94A3B8]">
                Hostile Force:{' '}
                <strong className="text-[#FCA5A5]">
                  {pendingSurpriseBattle.deployment.enemyForceName}
                </strong>
              </div>
              {pendingSurpriseBattle.isFleetNemesisAmbush &&
                pendingSurpriseBattle.nemesisRefitLabels &&
                pendingSurpriseBattle.nemesisRefitLabels.length > 0 && (
                  <div className="text-[#FDE68A]">
                    Active Refits: {pendingSurpriseBattle.nemesisRefitLabels.join(' · ')}
                  </div>
                )}
              <div className="text-[#86EFAC]">
                {pendingSurpriseBattle.isFleetNemesisAmbush
                  ? 'Bonus Yield: Nemesis Bounty + Sector Victory Ribbon · Costs 0 Annual Actions'
                  : 'Bonus Yield: +25% Credits, Merit & Warfront Shift · Costs 0 Annual Actions'}
              </div>
            </div>

            <div className="flex flex-col-reverse sm:flex-row gap-2.5 pt-1">
              <button
                type="button"
                data-testid="wartime-surprise-decline-btn"
                onClick={handleDeclineSurpriseBattle}
                className="min-h-[48px] sm:flex-1 px-4 py-2.5 rounded-lg border border-[#2B3B50] bg-[#101824] text-xs font-medium text-[#CBD5E1] hover:text-white transition-colors"
              >
                Hold Reserve (-3 Standing)
              </button>
              <button
                type="button"
                data-testid="wartime-surprise-accept-btn"
                onClick={handleAcceptSurpriseBattle}
                className="min-h-[48px] sm:flex-1 px-4 py-2.5 rounded-lg bg-[#E0A43E] text-[#090D12] text-xs sm:text-sm font-semibold hover:bg-[#EBBA61] active:scale-[0.98] transition-all"
              >
                {pendingSurpriseBattle.isFleetNemesisAmbush && state.fleetCommand
                  ? 'Take Fleet Command'
                  : 'Take Command'}
              </button>
            </div>
          </div>
        </div>
      )}

      {phase === 'paused' && (
        <Suspense fallback={null}>
          <PauseModal
            open={phase === 'paused'}
            muted={muted}
            reduceMotion={reduceMotion}
            activeState={state}
            playingSlotId={playingSlotId}
            playingSaveStatus={playingSaveStatus}
            graphicsPrefs={graphicsPrefs}
            activeJobThemeLabel={activeJobThemeLabel}
            activePlanetName={
              catalog.planets?.find((p) => p.id === state.currentPlanetId)?.name ?? state.homeworld
            }
            updater={appUpdater}
            showAllUnlocked={showAllUnlocked}
            onToggleShowAllUnlocked={handleToggleShowAllUnlocked}
            returnToLifeAfterAgeUp={returnToLifeAfterAgeUp}
            onToggleReturnToLife={handleToggleReturnToLife}
            disableTabSwipe={disableTabSwipe}
            onToggleDisableTabSwipe={handleToggleDisableTabSwipe}
            onOpenCommandSheet={() => dispatchModal({ type: 'open', modal: 'quickJump' })}
            onOpenGuide={() => dispatchModal({ type: 'open', modal: 'holocronGuide' })}
            onChangeGraphicsPrefs={handleChangeGraphicsPrefs}
            onResetGraphicsPrefs={handleResetGraphicsPrefs}
            onToggleMute={handleToggleMute}
            onToggleReduceMotion={handleToggleReduceMotion}
            onOpenHallOfFame={() => {
              setHallOfFameEntries(loadHallOfFame());
              dispatchModal({ type: 'open', modal: 'hallOfFame' });
            }}
            beforeRestore={flushPendingSave}
            onBackupRestored={(primaryState) => {
              setHallOfFameEntries(loadHallOfFame());
              if (primaryState) {
                void handleContinue(primaryState);
              }
            }}
            onChangeDifficulty={(difficulty) => {
              const latest = latestStateRef.current;
              if (!latest || latest.id !== state.id) {
                showFeedback('The active life changed. Reopen the menu to adjust difficulty.');
                return;
              }
              const result = setLifeDifficulty(latest, difficulty);
              showFeedback(result.message);
              if (result.success && result.state !== latest) {
                commitState(result.state);
                // Use the usual revision-checked slot save immediately so a reload
                // or returning to the title cannot lose the explicit choice.
                void flushPendingSave();
              }
            }}
            onChangeChildMortality={mode=>{const latest=latestStateRef.current;if(!latest||latest.id!==state.id){showFeedback('The active life changed. Reopen the menu to review the childhood mortality setting.');return;}const result=setChildMortality(latest,mode);showFeedback(result.message);if(result.success&&result.state!==latest){commitState(result.state);void flushPendingSave();}}}
            onResume={() => setPhase('playing')}
            onReturnTitle={async () => { if (await flushPendingSave() && setState(null)) setPhase('title'); }}
            onResetSave={handleResetSave}
          />
        </Suspense>
      )}

      {phase === 'gameover' && (
        <Suspense fallback={null}>
          <GameOverModal
            state={state}
            catalog={catalog}
            onStartFresh={handleResetSave}
            onContinueAsChild={handleContinueAsChild}
            onReplayEra={handleReplayEra}
            onOpenHallOfFame={() => {
              setHallOfFameEntries(loadHallOfFame());
              dispatchModal({ type: 'open', modal: 'hallOfFame' });
            }}
          />
        </Suspense>
      )}

      <OutcomeBurstOverlay burst={activeBurst} />
      <HolocronConceptSheet />
    </>
  );
};
