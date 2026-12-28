import { AGE_GATES } from '../engine/ageAndRoleGates';
import { useCallback, useState } from 'react';
import { useGameState } from '../context/GameStateContext';
import {
  applyMilitaryBattleOutcome,
  createMilitaryBattleSession,
  declineWartimeSurpriseEngagement,
  getFactionById,
  takeOvertimeActionPoint,
  treatWoundsMedbay,
} from '../engine/engine';
import { playDatapadTone } from '../engine/sound';
import type {
  CharacterState,
  FleetBattleTheaterId,
  MilitaryBattleSession,
  MilitaryDeploymentOption,
  WartimeSurpriseEngagement,
} from '../engine/types';
import { applyCombatLootToCharacter } from '../engine/combatOverhaul';
import type { CombatLootDrop } from '../engine/combatOverhaul';
import { awardCombatProgression, getActiveAcePerkModifiers } from '../engine/acePerksEngine';
import {
  applyXcomBattleOutcomeToSquad,
  completeConquestGroundStage,
  completeConquestOrbitalStage,
  startPlanetaryConquest,
} from '../engine/sagaExpansionEngine';
import type { useGameModals } from './useGameModals';

export function useBattleActions(modals: ReturnType<typeof useGameModals>) {
  const {
    state,
    catalog,
    latestStateRef,
    showFeedback,
    triggerBurstFromDiff,
    commitState,
  } = useGameState();
  const { setConquestModal } = modals;

  const [activeMilitaryBattle, setActiveMilitaryBattle] =
    useState<MilitaryBattleSession | null>(null);
  const [activeSurpriseFleetAmbush, setActiveSurpriseFleetAmbush] = useState<{
    theaterId: FleetBattleTheaterId;
    nemesisName?: string;
  } | null>(null);
  const [pendingSurpriseBattle, setPendingSurpriseBattle] =
    useState<WartimeSurpriseEngagement | null>(null);

  const [activeConquestBattle, setActiveConquestBattle] = useState<{
    stage: 'orbital_blockade' | 'ground_assault';
    planetId: string;
    planetName: string;
  } | null>(null);

  const handleLaunchMilitaryDeployment = useCallback(
    (deployment: MilitaryDeploymentOption) => {
      if (!state || !state.alive || state.prison || state.age < AGE_GATES.FRONT_LINE_OP) return;
      const session = createMilitaryBattleSession(state, deployment, catalog);
      playDatapadTone('confirm');
      setActiveMilitaryBattle(session);
    },
    [state, catalog]
  );

  const handleFinishMilitaryBattle = useCallback(
    (finalSession: MilitaryBattleSession, lootDrops?: CombatLootDrop[]) => {
      if (!state) {
        return {
          outcome: 'retreat' as const,
          creditsDelta: 0,
          meritDelta: 0,
          repDelta: 0,
          warfrontNote: null,
          newMedal: null,
          injurySustained: null,
          headline: 'Battle Concluded',
          battleStats: finalSession.stats,
        };
      }
      const prevState = latestStateRef.current ?? state;
      const res = applyMilitaryBattleOutcome(prevState, finalSession, catalog);
      if(res.state === prevState) return res.summary;
      const activeAce = getActiveAcePerkModifiers(prevState);
      const scaledLoot =
        lootDrops && lootDrops.length > 0 && activeAce.lootCreditsBonusPct > 0
          ? lootDrops.map((d) => ({
              ...d,
              credits: Math.round(d.credits * (1 + activeAce.lootCreditsBonusPct / 100)),
            }))
          : lootDrops;
      const lootApplied =
        scaledLoot && scaledLoot.length > 0
          ? applyCombatLootToCharacter(res.state, scaledLoot)
          : { state: res.state, summary: '' };
      const aceProg = awardCombatProgression(lootApplied.state, {
        won: finalSession.outcome === 'victory',
        theater: finalSession.theater === 'space' ? 'space' : 'ground',
        hardpointsDestroyed: finalSession.theater === 'space' ? finalSession.stats.countersLanded : 0,
        difficulty: finalSession.deployment.difficulty,
      });
      triggerBurstFromDiff(prevState, aceProg.state, {
        source: 'military',
        passed: finalSession.outcome === 'victory',
        labelOverride: res.summary.headline,
      });
      commitState(aceProg.state);
      const extraNotes = [lootApplied.summary, aceProg.summary].filter(Boolean).join(' · ');
      showFeedback(
        extraNotes ? `${res.summary.headline} · ${extraNotes}` : res.summary.headline
      );
      return res.summary;
    },
    [state, catalog, commitState, showFeedback, triggerBurstFromDiff]
  );

  const handleLaunchConquestBattle = useCallback(
    (stage: 'orbital_blockade' | 'ground_assault', planetId: string, overrideState?: CharacterState) => {
      const current = overrideState ?? latestStateRef.current ?? state;
      if (!current || !current.alive || current.prison || current.age < AGE_GATES.FRONT_LINE_OP) return;
      const planet = catalog.planets.find((p) => p.id === planetId);
      const planetName = planet?.name ?? planetId;
      const defenderFactionId =
        current.sagaExpansion?.activeConquest?.defenderFactionId ??
        current.galacticState?.planetControlOverrides?.[planetId] ??
        'hostile_garrison';
      const defenderFaction = getFactionById(catalog, defenderFactionId);
      const isOrbital = stage === 'orbital_blockade';
      const deployment: MilitaryDeploymentOption = {
        id: `conquest_${stage}_${planetId}`,
        theater: isOrbital ? 'space' : 'ground',
        difficulty: isOrbital ? 'veteran' : 'elite',
        minScale: isOrbital ? 'high_command' : 'officer',
        title: isOrbital
          ? `Orbital Blockade Over ${planetName}`
          : `Planetary Ground Invasion of ${planetName}`,
        briefing: isOrbital
          ? `Shatter ${defenderFaction?.name ?? 'hostile'} orbital picket fleets above ${planetName} to open planetary drop corridors.`
          : `Lead your XCOM 2 veteran squad onto the surface of ${planetName} and seize the planetary citadel.`,
        locationName: isOrbital ? `${planetName} High Orbit` : `${planetName} Surface`,
        targetPlanetId: planetId,
        enemyFactionName: defenderFaction?.name ?? 'Planetary Defense Command',
        enemyForceName: isOrbital
          ? `${defenderFaction?.shortName ?? 'Hostile'} Orbital Blockade Fleet`
          : `${defenderFaction?.shortName ?? 'Hostile'} Citadel Garrison`,
        maxRounds: 8,
        enemyIntegrity: isOrbital ? 110 : 105,
        enemyPower: isOrbital ? 58 : 62,
        rewardCredits: isOrbital ? 7500 : 12000,
        rewardMerit: isOrbital ? 45 : 70,
        rewardRep: isOrbital ? 14 : 22,
        warfrontShift: isOrbital ? 12 : 20,
        hegemonyShift: isOrbital ? 6 : 12,
        isSurpriseEngagement: false,
      };
      const session = createMilitaryBattleSession(current, deployment, catalog);
      setConquestModal((prev) => ({ ...prev, open: false }));
      setActiveConquestBattle({ stage, planetId, planetName });
      playDatapadTone('confirm');
      setActiveMilitaryBattle(session);
    },
    [state, catalog]
  );

  const handleLaunchPlanetaryConquestFromMap = useCallback(
    (planetId: string) => {
      const current = latestStateRef.current ?? state;
      if (!current) return;
      const activeConq = current.sagaExpansion?.activeConquest;
      if (
        activeConq &&
        activeConq.planetId === planetId &&
        (activeConq.stage === 'orbital_blockade' || activeConq.stage === 'ground_assault')
      ) {
        handleLaunchConquestBattle(activeConq.stage, planetId, current);
        return;
      }
      const res = startPlanetaryConquest(current, catalog, planetId);
      if (!res.success) {
        showFeedback(res.message);
        playDatapadTone('alert');
        setConquestModal({ open: true, tab: 'conquest' });
        return;
      }
      commitState(res.state);
      showFeedback(res.message);
      handleLaunchConquestBattle('orbital_blockade', planetId, res.state);
    },
    [state, catalog, commitState, showFeedback, handleLaunchConquestBattle]
  );

  const handleSquadBattleReport = useCallback(
    (report: {
      won: boolean;
      deployedVeteranIds: string[];
      casualtyVeteranIds: string[];
      totalEnemyKills: number;
    }) => {
      const current = latestStateRef.current ?? state;
      if (!current) return;
      const res = applyXcomBattleOutcomeToSquad(current, report);
      commitState(res.state);
    },
    [state, commitState]
  );

  const handleConquestOutcome = useCallback(
    (stage: 'orbital_blockade' | 'ground_assault', won: boolean) => {
      const current = latestStateRef.current ?? state;
      if (!current) return;
      const res =
        stage === 'orbital_blockade'
          ? completeConquestOrbitalStage(current, catalog, won)
          : completeConquestGroundStage(current, catalog, won);
      commitState(res.state);
      showFeedback(res.message);
    },
    [state, catalog, commitState, showFeedback]
  );

  const handleProceedToConquestGround = useCallback(() => {
    const current = latestStateRef.current ?? state;
    const planetId =
      activeConquestBattle?.planetId ?? current?.sagaExpansion?.activeConquest?.planetId;
    if (!planetId) return;
    handleLaunchConquestBattle('ground_assault', planetId, current ?? undefined);
  }, [state, activeConquestBattle, handleLaunchConquestBattle]);

  const handleAcceptSurpriseBattle = useCallback(() => {
    if (!state || !pendingSurpriseBattle) return;
    if (!state.alive || state.prison || state.age < AGE_GATES.FRONT_LINE_OP) { setPendingSurpriseBattle(null); return; }
    if (pendingSurpriseBattle.isFleetNemesisAmbush && state.fleetCommand) {
      if (state.age < 18) { setPendingSurpriseBattle(null); return; }
      const theaterId: FleetBattleTheaterId =
        pendingSurpriseBattle.fleetTheaterId ?? 'pirate_armada_clash';
      const nemesisName = pendingSurpriseBattle.nemesisName;
      setPendingSurpriseBattle(null);
      playDatapadTone('hyperspace');
      setActiveSurpriseFleetAmbush({ theaterId, nemesisName });
      return;
    }
    const session = createMilitaryBattleSession(state, pendingSurpriseBattle.deployment, catalog);
    setPendingSurpriseBattle(null);
    playDatapadTone('confirm');
    setActiveMilitaryBattle(session);
  }, [state, pendingSurpriseBattle, catalog]);

  const handleDeclineSurpriseBattle = useCallback(() => {
    if (!state || !pendingSurpriseBattle) return;
    const next = declineWartimeSurpriseEngagement(state, pendingSurpriseBattle);
    setPendingSurpriseBattle(null);
    playDatapadTone('alert');
    commitState(next);
    showFeedback(`Held reserve during ${pendingSurpriseBattle.deployment.title}.`);
  }, [state, pendingSurpriseBattle, commitState, showFeedback]);

  const handleMedbayTreat = useCallback(() => {
    if (!state) return;
    const res = treatWoundsMedbay(state, catalog);
    playDatapadTone(res.success ? 'heal' : 'alert');
    if (res.success) {
      commitState(res.state);
    }
    showFeedback(res.message);
  }, [state, catalog, commitState, showFeedback]);

  const handleTakeOvertime = useCallback(() => {
    if (!state) return;
    const res = takeOvertimeActionPoint(state);
    playDatapadTone(res.success ? 'hazard' : 'alert');
    if (res.success) {
      commitState(res.state);
    }
    showFeedback(res.message);
  }, [state, commitState, showFeedback]);

  return {
    activeMilitaryBattle,
    setActiveMilitaryBattle,
    activeSurpriseFleetAmbush,
    setActiveSurpriseFleetAmbush,
    pendingSurpriseBattle,
    setPendingSurpriseBattle,
    activeConquestBattle,
    setActiveConquestBattle,
    handleLaunchMilitaryDeployment,
    handleFinishMilitaryBattle,
    handleLaunchConquestBattle,
    handleLaunchPlanetaryConquestFromMap,
    handleSquadBattleReport,
    handleConquestOutcome,
    handleProceedToConquestGround,
    handleAcceptSurpriseBattle,
    handleDeclineSurpriseBattle,
    handleMedbayTreat,
    handleTakeOvertime,
  };
}
