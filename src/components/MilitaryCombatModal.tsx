import { Weather, useSceneAudio } from './Weather';
import { battleCue, skies } from '../engine/immersion';
import { CommandTable } from './CommandTable';
import React, { useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Award,
  BarChart3,
  CheckCircle2,
  FastForward,
  Flag,
  HeartPulse,
  Rocket,
  Shield,
  Swords,
  Target,
  Users,
} from 'lucide-react';
import { autoResolveMilitaryBattle } from '../engine/combatInteractive';
import { getEraCombatLore } from '../engine/eraLoreProfile';
import { getActiveModularShipBonuses } from '../engine/frontier';
import { triggerDatapadHaptic } from '../engine/haptics';
import {
  applyMilitaryApproachToSession,
  applyMilitaryObjectiveToSession,
  computeMilitaryRetreatCost,
  computeMilitaryShipBayBuffs,
  getCommandScaleLabel,
  getMilitaryApproachOptions,
  getMilitaryObjectiveOptions,
  pickSupport,
  recruitReplacementSquadmate,
  resolveBattleRound,
  retreatFromMilitaryBattle,
  supportOptions,
} from '../engine/militaryCombat';
import {
  computeBattleStakesBrief,
  evaluateApproachBaySynergies,
} from '../engine/battleReadiness';
import {
  computeMilitaryTacticalBreakdown,
  formatCampaignHonorTheaterLabel,
} from '../engine/engine';
import { playDatapadTone, playEraCombatSfx } from '../engine/sound';
import {
  rollCombatLoot,
  type CombatLootDrop,
} from '../engine/combatOverhaul';
import {
  ensureSagaExpansionState,
  getSagaCombatBonuses,
  SAGA_EXPANSION_CATALOG,
} from '../engine/sagaExpansionEngine';
import {
  getFlagshipUnit,
  type SpaceRtsSpeedMultiplier,
  type SpaceRtsState,
} from '../engine/spaceRtsEngine';
import { getActiveAcePerkModifiers } from '../engine/acePerksEngine';
import type {
  CharacterState,
  GameCatalog,
  MilitaryApproachTacticId,
  MilitaryBattleCommitSummary,
  MilitaryBattleSession,
  MilitaryObjectiveDirectiveId,
} from '../engine/types';
import {
  getGroundForceSummary,
  type VeteranDeploymentSpec,
  type XcomSquadState,
} from '../engine/xcomSquadEngine';
import { resolveMilitaryBattleScene } from '../engine/animatedEventScenes';
import {
  getGroundCombatMapById,
  getSpaceCombatMapById,
  rerollGroundCombatMap,
  rerollSpaceCombatMap,
  selectAutoGroundCombatMap,
  selectAutoSpaceCombatMap,
} from '../engine/combatMaps';
import { AnimatedEventScene } from './AnimatedEventScene';
import { CombatLootCard } from './CombatOverhaulUI';
import { TacticalStanceHud } from './TacticalStanceHud';
import { mapMilitaryIntentToTriangle } from '../engine/tacticalStance';
import { CombatMapBriefingCard } from './CombatMapBriefingCard';
import { SpaceRtsArena } from './minigames/SpaceRtsArena';
import { XcomSquadArena } from './minigames/XcomSquadArena';

interface MilitaryCombatModalProps {
  initialSession: MilitaryBattleSession;
  characterState?: CharacterState;
  catalog?: GameCatalog;
  eraId?: string;
  factionId?: string;
  conquestStage?: 'orbital_blockade' | 'ground_assault' | null;
  conquestPlanetName?: string | null;
  onFinishBattle: (
    finalSession: MilitaryBattleSession,
    lootDrops?: CombatLootDrop[]
  ) => MilitaryBattleCommitSummary;
  onCommitState?: (nextState: CharacterState, toastMsg?: string) => void;
  onAnnounce?: (message: string) => void;
  onSquadBattleReport?: (report: {
    won: boolean;
    deployedVeteranIds: string[];
    casualtyVeteranIds: string[];
    totalEnemyKills: number;
  }) => void;
  onConquestOutcome?: (stage: 'orbital_blockade' | 'ground_assault', won: boolean) => void;
  onProceedToConquestGround?: () => void;
  onClose: () => void;
}

type OperationPhase = 'approach' | 'engagement' | 'objective' | 'aar';
type EngagementMode = 'live_arena' | 'tactical_rounds';

export const MilitaryCombatModal: React.FC<MilitaryCombatModalProps> = ({
  initialSession,
  characterState,
  catalog,
  eraId,
  factionId,
  conquestStage = null,
  conquestPlanetName = null,
  onFinishBattle,
  onCommitState,
  onAnnounce,
  onSquadBattleReport,
  onConquestOutcome,
  onProceedToConquestGround,
  onClose,
}) => {
  const lore = useMemo(() => getEraCombatLore(eraId, factionId), [eraId, factionId]);

  const sagaBonuses = useMemo(
    () => (characterState ? getSagaCombatBonuses(characterState) : null),
    [characterState]
  );

  const modularShipBonuses = useMemo(
    () => (characterState ? getActiveModularShipBonuses(characterState) : null),
    [characterState]
  );

  const shipBayBuffs = useMemo(
    () =>
      characterState
        ? computeMilitaryShipBayBuffs(characterState)
        : initialSession.shipBayBuffs ?? null,
    [characterState, initialSession.shipBayBuffs]
  );

  const acePerkBonuses = useMemo(
    () => (characterState ? getActiveAcePerkModifiers(characterState) : null),
    [characterState]
  );

  const veteranDeployment = useMemo<VeteranDeploymentSpec[]>(() => {
    if (!characterState) return [];
    const saga = ensureSagaExpansionState(characterState);
    const ready = saga.veteranSquad.filter((t) => t.activeInSquad && t.woundedYearsRemaining === 0);
    return ready.slice(0, 3).map((t) => {
      const cls = SAGA_EXPANSION_CATALOG.veteranClasses.find((c) => c.id === t.classId);
      const rank = SAGA_EXPANSION_CATALOG.veteranRanks.find((r) => r.tier === t.rankTier);
      return {
        id: t.id,
        callsign: t.callsign,
        role: (cls?.role as 'commander' | 'heavy' | 'recon') ?? 'commander',
        rankLabel: t.rankLabel,
        hpBonus: (cls?.hpBonus ?? 0) + (rank?.hpBonus ?? 0) + (sagaBonuses?.xcomHpBonus ?? 0),
        aimBonus: (cls?.aimBonus ?? 0) + (rank?.aimBonus ?? 0) + (sagaBonuses?.xcomAimBonus ?? 0),
        dmgBonus: (cls?.damageBonus ?? 0) + (rank?.dmgBonus ?? 0) + (sagaBonuses?.xcomDamageBonus ?? 0),
        extraGrenades: cls?.extraGrenades ?? 0,
        extraMedkits: cls?.extraMedkits ?? 0,
      };
    });
  }, [characterState, sagaBonuses]);

  const conquestOrbitalBonus = useMemo(() => {
    if (conquestStage !== 'ground_assault' || !characterState) return 0;
    return ensureSagaExpansionState(characterState).activeConquest?.orbitalStrikesBonus ?? 0;
  }, [characterState, conquestStage]);

  const [phase, setPhase] = useState<OperationPhase>('approach');
  const phaseBody = useRef<HTMLDivElement>(null);
  React.useLayoutEffect(() => {
    if (phaseBody.current) phaseBody.current.scrollTop = 0;
  }, [phase]);
  const [engagementMode, setEngagementMode] = useState<EngagementMode>('tactical_rounds');
  const [spaceInitialSpeed, setSpaceInitialSpeed] = useState<SpaceRtsSpeedMultiplier>(0.5);
  const [spaceStartPaused, setSpaceStartPaused] = useState<boolean>(true);
  const [spaceAutoPauseAlerts, setSpaceAutoPauseAlerts] = useState<boolean>(true);
  const [session, setSession] = useState<MilitaryBattleSession>(initialSession);
  const [selectedObjective, setSelectedObjective] = useState<MilitaryObjectiveDirectiveId>('secure_primary');
  const [commitSummary, setCommitSummary] = useState<MilitaryBattleCommitSummary | null>(null);
  const [xcomLiveState, setXcomLiveState] = useState<XcomSquadState | null>(null);
  const [rtsLiveState, setRtsLiveState] = useState<SpaceRtsState | null>(null);
  const [quickPlaySignal, setQuickPlaySignal] = useState(0);
  const [lootDrops, setLootDrops] = useState<CombatLootDrop[]>([]);

  const sessionRef = useRef(session);
  sessionRef.current = session;

  const isSpace = session.theater === 'space';
  const battleSky=battleCue(isSpace,session.deployment.targetPlanetId ?? characterState?.currentPlanetId ?? '',
    characterState?.currentYear ?? 0,phase==='aar' ? commitSummary?.outcome : undefined);
  useSceneAudio(battleSky,40);
  const scaleLabel = getCommandScaleLabel(session.scale, session.theater);
  const resolvedRankTier =
    session.rankTier ??
    (session.scale === 'high_command' ? 14 : session.scale === 'officer' ? 7 : 2);
  const groundSummary = useMemo(
    () => (xcomLiveState ? getGroundForceSummary(xcomLiveState) : null),
    [xcomLiveState]
  );

  const approachOptions = useMemo(
    () => getMilitaryApproachOptions(session.theater),
    [session.theater]
  );
  const squadOptions = useMemo(
    () => (characterState ? supportOptions(characterState) : []),
    [characterState]
  );
  const activeWingman = useMemo(
    () => squadOptions.find((s) => s.id === session.wing) ?? null,
    [squadOptions, session.wing]
  );
  const approachSynergies = useMemo(
    () => evaluateApproachBaySynergies(shipBayBuffs, activeWingman?.name),
    [shipBayBuffs, activeWingman?.name]
  );
  const battleStakesBrief = useMemo(
    () => computeBattleStakesBrief(session, resolvedRankTier, selectedObjective, activeWingman?.name),
    [session, resolvedRankTier, selectedObjective, activeWingman?.name]
  );
  const militaryBreakdown = useMemo(
    () => computeMilitaryTacticalBreakdown(characterState, session, catalog),
    [characterState, session, catalog]
  );
  const kiaMemorials = characterState?.militaryCombat?.kiaMemorials ?? [];

  const mapPlanetContext = conquestPlanetName ?? characterState?.currentPlanetId ?? null;
  const [selectedMapId, setSelectedMapId] = useState<string>(() => {
    if (initialSession.theater === 'space') {
      return selectAutoSpaceCombatMap({
        planetName: conquestPlanetName ?? characterState?.currentPlanetId,
        locationName: initialSession.deployment.locationName,
        scenarioTitle: initialSession.deployment.title,
        seed: `${initialSession.deployment.id}:${initialSession.deployment.enemyForceName}`,
      }).id;
    }
    return selectAutoGroundCombatMap({
      planetName: conquestPlanetName ?? characterState?.currentPlanetId,
      locationName: initialSession.deployment.locationName,
      scenarioTitle: initialSession.deployment.title,
      mode: 'ground_assault',
      seed: `${initialSession.deployment.id}:${initialSession.deployment.enemyForceName}`,
    }).id;
  });

  const activeSpaceMap = useMemo(
    () => (isSpace ? getSpaceCombatMapById(selectedMapId) : undefined),
    [isSpace, selectedMapId]
  );
  const activeGroundMap = useMemo(
    () => (!isSpace ? getGroundCombatMapById(selectedMapId) : undefined),
    [isSpace, selectedMapId]
  );

  const handleRerollMap = () => {
    playDatapadTone('nav');
    triggerDatapadHaptic('nav');
    if (isSpace) {
      setSelectedMapId((prev) => rerollSpaceCombatMap(prev).id);
    } else {
      setSelectedMapId((prev) => rerollGroundCombatMap(prev).id);
    }
  };

  const handleSelectApproach = (approachId: MilitaryApproachTacticId) => {
    playDatapadTone('nav');
    triggerDatapadHaptic('confirm');
    setSession((prev) => applyMilitaryApproachToSession(prev, approachId));
  };

  const handleToggleSupport = (wingId: 'sol' | 'orin' | 'renn') => {
    if (!characterState) return;
    playDatapadTone('nav');
    triggerDatapadHaptic('confirm');
    setSession((prev) => {
      const rebuildWithApproach = (base: MilitaryBattleSession) =>
        prev.approachId ? applyMilitaryApproachToSession(base, prev.approachId) : base;

      if (prev.wing === wingId) {
        return rebuildWithApproach(initialSession);
      }
      const next = pickSupport(characterState, initialSession, wingId);
      return rebuildWithApproach(next);
    });
  };

  const handleRecruitReplacement = (slotId: 'sol' | 'orin' | 'renn') => {
    if (!characterState || !onCommitState) return;
    playDatapadTone('confirm');
    triggerDatapadHaptic('confirm');
    const next = recruitReplacementSquadmate(characterState, slotId);
    onCommitState(next, 'New squadmate officer reported for active duty.');
    onAnnounce?.('New squadmate assigned to roster.');
  };

  const committed = useRef(false);
  const finalizeSession = (finalSession: MilitaryBattleSession) => {
    if (committed.current) return;
    committed.current = true;
    const drops =
      finalSession.outcome === 'victory'
        ? rollCombatLoot({
            mode: isSpace ? 'space_fleet' : 'ground_squad',
            eraId: eraId ?? 'clone_wars',
            enemyName: finalSession.deployment.enemyForceName,
            crushingVictory:
              finalSession.playerIntegrity >= finalSession.playerMaxIntegrity * 0.65,
            overdriveUsed: finalSession.stats.criticalHitsLanded >= 2,
            forceSensitive: characterState?.forceSensitive,
          })
        : [];
    setLootDrops(drops);

    const summary = onFinishBattle(finalSession, drops);
    if (conquestStage) {
      onConquestOutcome?.(conquestStage, finalSession.outcome === 'victory');
    }
    setCommitSummary(summary);
    setPhase('aar');
    onAnnounce?.(
      `${summary.headline}. Credits ${summary.creditsDelta >= 0 ? `+${summary.creditsDelta}` : summary.creditsDelta}.`
    );
    if (finalSession.outcome === 'victory') {
      playEraCombatSfx('loot_drop', eraId ?? 'clone_wars');
      triggerDatapadHaptic('victory');
    } else {
      playDatapadTone('alert');
      triggerDatapadHaptic('alert');
    }
  };

  const enterObjectivePhase = (completedSession: MilitaryBattleSession) => {
    const resolvedOutcome = completedSession.outcome === 'ongoing' ? 'retreat' : completedSession.outcome;
    const defaultObj: MilitaryObjectiveDirectiveId =
      resolvedOutcome === 'victory' ? 'secure_primary' : 'protect_squad';
    setSelectedObjective(defaultObj);
    setSession(applyMilitaryObjectiveToSession(completedSession, defaultObj));
    setPhase('objective');
    playDatapadTone(resolvedOutcome === 'victory' ? 'confirm' : 'alert');
    triggerDatapadHaptic(resolvedOutcome === 'victory' ? 'promote' : 'alert');
    onAnnounce?.(
      `Phase 3 Objective Directive: ${resolvedOutcome === 'victory' ? 'Operation victorious' : 'Extraction triggered'}. Select final orders.`
    );
  };

  const handleBeginBattle = (modeOverride?: EngagementMode) => {
    const nextMode = modeOverride ?? engagementMode;
    setEngagementMode(nextMode);
    playDatapadTone('hyperspace');
    triggerDatapadHaptic('confirm');
    setPhase('engagement');
    onAnnounce?.(
      `Phase 2 Engagement started: ${session.deployment.title}.`
    );
  };

  const handleExecuteTacticalRound = (orderId: string) => {
    const cur = sessionRef.current;
    if (cur.outcome !== 'ongoing') return;
    const next = resolveBattleRound(cur, orderId);
    const latest = next.log[0];
    setSession(next);
    if (latest?.countered || latest?.playerCritical) {
      playEraCombatSfx(isSpace ? 'turbolaser' : 'crit_finisher', eraId ?? 'clone_wars');
      triggerDatapadHaptic('hit');
    } else {
      playDatapadTone('confirm');
      triggerDatapadHaptic('tap');
    }
    if (latest) {
      onAnnounce?.(latest.summary);
    }
    if (next.outcome !== 'ongoing') {
      enterObjectivePhase(next);
    }
  };

  const handleSpaceRtsFinish = (result: {
    won: boolean;
    summary: string;
    state: SpaceRtsState;
  }) => {
    const cur = sessionRef.current;
    if (cur.outcome !== 'ongoing') return;

    const allyCap = getFlagshipUnit(result.state.units, 'allied');
    const enemyCap = getFlagshipUnit(result.state.units, 'enemy');
    const allyRatio = allyCap && allyCap.maxHp > 0 ? Math.max(0, allyCap.hp / allyCap.maxHp) : 0;
    const enemyRatio = enemyCap && enemyCap.maxHp > 0 ? Math.max(0, enemyCap.hp / enemyCap.maxHp) : 0;

    const scaledPlayerIntegrity = result.won
      ? Math.max(1, Math.round(allyRatio * cur.playerMaxIntegrity))
      : 0;
    const scaledEnemyIntegrity = result.won
      ? 0
      : Math.max(1, Math.round(enemyRatio * cur.enemyMaxIntegrity));

    const roundsEstimate = Math.max(1, Math.min(cur.maxRounds, Math.ceil(result.state.elapsed / 10)));
    const finalSession: MilitaryBattleSession = {
      ...cur,
      round: roundsEstimate,
      playerIntegrity: scaledPlayerIntegrity,
      enemyIntegrity: scaledEnemyIntegrity,
      outcome: result.won ? 'victory' : 'defeat',
      stats: {
        damageDealt: Math.max(Math.round(result.state.totalDamageDealt), result.won ? cur.enemyMaxIntegrity : 25),
        damageTaken: Math.max(Math.round(result.state.totalDamageTaken), cur.playerMaxIntegrity - scaledPlayerIntegrity),
        integrityRestored: Math.round(result.state.totalShieldsRestored),
        countersLanded: result.state.hardpointsDestroyed,
        countersAttempted: 4,
        criticalHitsLanded: result.state.hardpointsDestroyed + result.state.enemyShipsDestroyed,
        criticalHitsTaken: result.state.alliedShipsLost,
        highestSingleHit: Math.max(result.state.highestSingleHit, 18),
        roundsFought: roundsEstimate,
      },
      log: [
        {
          round: roundsEstimate,
          orderTitle: 'Empire at War RTS Fleet Command',
          enemyIntentLabel: cur.deployment.enemyForceName,
          countered: result.state.hardpointsDestroyed > 0,
          playerCritical: result.state.hardpointsDestroyed >= 2,
          enemyCritical: result.state.alliedShipsLost > 0,
          damageDealt: Math.round(result.state.totalDamageDealt),
          damageTaken: Math.round(result.state.totalDamageTaken),
          restored: Math.round(result.state.totalShieldsRestored),
          summary: result.summary,
        },
        ...cur.log,
      ],
    };

    enterObjectivePhase(finalSession);
  };

  const handleGroundXcomFinish = (result: {
    won: boolean;
    score: number;
    summary: string;
    state: XcomSquadState;
  }) => {
    const cur = sessionRef.current;
    if (cur.outcome !== 'ongoing') return;

    const allies = result.state.units.filter((u) => u.side === 'allied');
    const enemies = result.state.units.filter((u) => u.side === 'enemy');
    const allyHpNow = allies.reduce((sum, u) => sum + (u.alive ? u.hp : 0), 0);
    const allyHpMax = Math.max(1, allies.reduce((sum, u) => sum + u.maxHp, 0));
    const enemyHpNow = enemies.reduce((sum, u) => sum + (u.alive ? u.hp : 0), 0);
    const enemyHpMax = Math.max(1, enemies.reduce((sum, u) => sum + u.maxHp, 0));

    const scaledPlayerIntegrity = result.won
      ? Math.max(1, Math.round((allyHpNow / allyHpMax) * cur.playerMaxIntegrity))
      : 0;
    const scaledEnemyIntegrity = result.won
      ? 0
      : Math.max(1, Math.round((enemyHpNow / enemyHpMax) * cur.enemyMaxIntegrity));

    const tacticalCounters = result.state.flanksLanded + result.state.overwatchHits;
    const finalSession: MilitaryBattleSession = {
      ...cur,
      round: Math.min(cur.maxRounds, Math.max(1, result.state.turnNumber)),
      playerIntegrity: scaledPlayerIntegrity,
      enemyIntegrity: scaledEnemyIntegrity,
      outcome: result.won ? 'victory' : 'defeat',
      stats: {
        damageDealt: Math.max(result.state.totalDamageDealt * 4, result.won ? cur.enemyMaxIntegrity : 20),
        damageTaken: Math.max(result.state.totalDamageTaken * 4, cur.playerMaxIntegrity - scaledPlayerIntegrity),
        integrityRestored: result.state.totalRestored * 4,
        countersLanded: tacticalCounters,
        countersAttempted: Math.max(tacticalCounters, result.state.turnNumber),
        criticalHitsLanded: result.state.critsLanded,
        criticalHitsTaken: result.state.critsTaken,
        highestSingleHit: Math.max(result.state.highestSingleHit * 4, 16),
        roundsFought: Math.max(1, result.state.turnNumber),
      },
      log: [
        {
          round: Math.max(1, result.state.turnNumber),
          orderTitle: 'XCOM Squad Tactical Assault',
          enemyIntentLabel: cur.deployment.enemyForceName,
          countered: tacticalCounters > 0,
          playerCritical: result.state.critsLanded > 0,
          enemyCritical: result.state.critsTaken > 0,
          damageDealt: result.state.totalDamageDealt * 4,
          damageTaken: result.state.totalDamageTaken * 4,
          restored: result.state.totalRestored * 4,
          summary: result.summary,
        },
        ...cur.log,
      ],
    };

    if (onSquadBattleReport) {
      const deployedVeteranIds = allies
        .map((u) => u.veteranId)
        .filter((id): id is string => Boolean(id));
      const casualtyVeteranIds = allies
        .filter((u) => !u.alive && u.veteranId)
        .map((u) => u.veteranId as string);
      const totalEnemyKills = enemies.filter((u) => !u.alive).length;
      if (deployedVeteranIds.length > 0) {
        onSquadBattleReport({
          won: result.won,
          deployedVeteranIds,
          casualtyVeteranIds,
          totalEnemyKills,
        });
      }
    }

    enterObjectivePhase(finalSession);
  };

  const handleQuickAutoResolve = () => {
    const cur = sessionRef.current;
    if (cur.outcome !== 'ongoing') return;
    playDatapadTone('hyperspace');
    triggerDatapadHaptic('confirm');
    if (phase === 'engagement' && engagementMode === 'live_arena') {
      setQuickPlaySignal((n) => n + 1);
      return;
    }
    const resolved = autoResolveMilitaryBattle(cur);
    setSession(resolved);
    finalizeSession(resolved);
  };

  const handleRetreat = () => {
    if (session.outcome !== 'ongoing') return;
    const retreated = retreatFromMilitaryBattle(session);
    enterObjectivePhase(retreated);
  };

  const handleSealObjective = () => {
    const finalized = applyMilitaryObjectiveToSession(sessionRef.current, selectedObjective);
    setSession(finalized);
    finalizeSession(finalized);
  };

  const battleStats = commitSummary?.battleStats ?? session.stats;
  const counterRatePct =
    battleStats.countersAttempted > 0
      ? Math.round((battleStats.countersLanded / battleStats.countersAttempted) * 100)
      : 0;

  const activeWingOfficer = squadOptions.find((o) => o.id === session.wing) ?? null;
  const resolvedOutcomeForObjective =
    session.outcome === 'ongoing' ? 'retreat' : session.outcome;
  const objectiveOptions = useMemo(
    () => getMilitaryObjectiveOptions(resolvedOutcomeForObjective),
    [resolvedOutcomeForObjective]
  );

  const playerIntegrityPct = Math.round(
    (session.playerIntegrity / Math.max(1, session.playerMaxIntegrity)) * 100
  );
  const enemyIntegrityPct = Math.round(
    (session.enemyIntegrity / Math.max(1, session.enemyMaxIntegrity)) * 100
  );

  const stepMeta: Array<{ id: OperationPhase; num: string; label: string; shortLabel: string }> = [
    { id: 'approach', num: '01', label: 'Approach', shortLabel: 'Approach' },
    { id: 'engagement', num: '02', label: 'Engagement', shortLabel: 'Engage' },
    { id: 'objective', num: '03', label: 'Objective', shortLabel: 'Objective' },
    { id: 'aar', num: '04', label: 'Debrief', shortLabel: 'Debrief' },
  ];
  const currentStepIdx = stepMeta.findIndex((s) => s.id === phase);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="military-combat-title"
      data-testid="military-combat-modal"
      data-cinema-theme="galactic_crisis"
      className="fixed inset-0 z-50 flex flex-col bg-[#05080F] text-white h-[100dvh] w-full overflow-hidden"
    >
      <div
        data-testid="military-combat-container"
        className="cinema-enter-galactic w-full max-w-6xl mx-auto h-full flex flex-col bg-[#080D16] sm:border-x sm:border-[#1E2B3D] overflow-hidden"
      >
        {/* Compact Full-Screen Battle Header */}
        <header className="cinema-header-klaxon shrink-0 border-b border-[#1C2736] bg-[#0C1320] px-3.5 py-2.5 sm:px-5 overflow-hidden space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="min-w-0">
              <div className="font-mono-tabular text-[11px] text-[#94A3B8] flex flex-wrap items-center gap-x-2">
                <span className={isSpace ? 'text-[#38BDF8] font-semibold' : 'text-[#4EBA87] font-semibold'}>
                  {isSpace ? 'Space Fleet Command' : 'Ground Tactical Assault'}
                </span>
                <span aria-hidden="true">·</span>
                <span>{lore.eraLabel}</span>
                <span aria-hidden="true">·</span>
                <span>{scaleLabel}</span>
                <span aria-hidden="true">·</span>
                <span>{session.deployment.locationName}</span>
              </div>
              <h2
                id="military-combat-title"
                className="text-sm sm:text-base font-semibold text-white leading-snug truncate"
              >
                {session.deployment.title}
              </h2>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {(phase === 'approach' || phase === 'engagement') && session.outcome === 'ongoing' && (
                <button
                  type="button"
                  data-testid="military-quick-play-btn"
                  onClick={handleQuickAutoResolve}
                  className="min-h-[44px] px-3.5 rounded-lg border border-[#38BDF8]/50 bg-[#102233] text-[#7DD3FC] text-xs font-semibold hover:bg-[#173047] inline-flex items-center gap-1.5"
                >
                  <FastForward className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Quick Play</span>
                </button>
              )}
              <div className="font-mono-tabular text-xs text-[#E0A43E] text-right">
                {phase === 'aar'
                  ? 'Debrief'
                  : phase === 'objective'
                    ? 'Phase 3 · Objective'
                    : phase === 'engagement' && engagementMode === 'live_arena' && isSpace && rtsLiveState
                      ? `${Math.floor(rtsLiveState.elapsed)}s${rtsLiveState.paused ? ' · PAUSED' : ''}`
                      : phase === 'engagement' && engagementMode === 'live_arena' && !isSpace && xcomLiveState
                        ? `Turn ${xcomLiveState.turnNumber}`
                        : phase === 'engagement'
                          ? `Round ${session.round}/${session.maxRounds}`
                          : 'Phase 1 · Approach'}
              </div>
            </div>
          </div>

          {/* 3-Phase Operation Stepper */}
          <nav
            aria-label="Combat Operation Phases"
            data-testid="military-phase-stepper"
            className="grid grid-cols-4 gap-1 sm:gap-1.5"
          >
            {stepMeta.map((step, idx) => {
              const isActive = idx === currentStepIdx;
              const isDone = idx < currentStepIdx;
              return (
                <div
                  key={step.id}
                  className={`rounded-md border px-1 sm:px-2 py-1 text-[10px] sm:text-[11px] font-mono-tabular flex items-center justify-center gap-1 transition-colors ${
                    isActive
                      ? 'border-[#E0A43E] bg-[#241C0D] text-[#FDE68A] font-semibold'
                      : isDone
                        ? 'border-[#2E6F52] bg-[#0D1E19] text-[#86EFAC]'
                        : 'border-[#1C2736] bg-[#0B111C] text-[#64748B]'
                  }`}
                >
                  <span className="shrink-0">{step.num}</span>
                  <span className="sm:hidden">{step.shortLabel}</span>
                  <span className="hidden sm:inline">{step.label}</span>
                </div>
              );
            })}
          </nav>
        </header>

        {/* Scrollable Full-Viewport Theater Body */}
        <div ref={phaseBody} className="flex-1 min-h-0 overflow-y-auto overscroll-y-contain touch-pan-y px-3.5 py-3 sm:px-5 space-y-3">
          {phase === 'approach' && (
            <div data-testid="military-combat-briefing" className="max-w-3xl mx-auto space-y-4 py-2">
              <div className="rounded-xl border border-[#2C3B4F] bg-[#101824] overflow-hidden">
                <AnimatedEventScene
                  environment={<Weather cue={battleSky}/>}
                  profile={resolveMilitaryBattleScene(session.theater, 'briefing')}
                  heightClass="h-32 sm:h-40"
                  imageOpacityClass="opacity-90"
                  accentLineClass={isSpace ? 'cinema-sweep-kyber' : 'cinema-sweep-crimson'}
                  className="border-b border-white/10"
                  lightboxTitle={session.deployment.title}
                  lightboxSubtitle={`${lore.eraLabel} · ${scaleLabel} · ${session.deployment.locationName}`}
                >
                  <div className="h-full flex flex-col justify-end px-4 pb-3.5 pt-4 space-y-1">
                    <div className="inline-flex items-center gap-1.5 font-mono-tabular text-[11px] font-semibold text-[#F8D07A]">
                      {isSpace ? (
                        <Rocket className="h-3.5 w-3.5 shrink-0 text-[#38BDF8]" aria-hidden="true" />
                      ) : (
                        <Swords className="h-3.5 w-3.5 shrink-0 text-[#F87171]" aria-hidden="true" />
                      )}
                      <span>
                        <span data-testid="im-theater">{skies[battleSky.sky][0]} · {scaleLabel} · {session.deployment.locationName}</span>
                      </span>
                    </div>
                    <h3 className="font-display text-xl sm:text-2xl font-bold tracking-wide text-white leading-tight">
                      {session.deployment.title}
                    </h3>
                  </div>
                </AnimatedEventScene>

                <div className="p-4 space-y-3">
                  <p className="text-sm text-[#CBD5E1] leading-relaxed">
                    {session.deployment.briefing}
                  </p>
                  {session.deployment.front?.intercept && (
                    <p className="rounded-lg bg-cyan-950 p-3 text-sm text-cyan-100" data-testid="front-intercept">
                      <b>Intercepted opening order · {session.enemyIntentLabel}</b><br/>{session.enemyIntentWarning}
                    </p>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 border-t border-[#1C2736] pt-3 text-xs">
                    <div>
                      <div className="text-[#64748B]">Allied Task Force ({lore.allied.factionName})</div>
                      <div className="font-semibold text-white mt-0.5">
                        {isSpace ? lore.allied.capitalShip : lore.allied.squadUnit} · {session.unitDesignation}
                      </div>
                      <div className="font-mono-tabular text-[11px] text-[#86EFAC] mt-0.5">
                        {session.statBonusesSummary}
                      </div>
                    </div>
                    <div>
                      <div className="text-[#64748B]">Hostile Force ({lore.enemy.factionName})</div>
                      <div className="font-semibold text-[#FCA5A5] mt-0.5">
                        {isSpace ? lore.enemy.capitalShip : lore.enemy.squadUnit} · {session.deployment.enemyForceName}
                      </div>
                      <div className="font-mono-tabular text-[11px] text-[#94A3B8] mt-0.5">
                        {session.deployment.enemyFactionName} · {session.deployment.difficulty.toUpperCase()} · Pwr {session.deployment.enemyPower}
                      </div>
                    </div>
                  </div>

                  {militaryBreakdown.rows.length > 0 && (
                    <div
                      data-testid="military-tactical-breakdown"
                      className="rounded-lg border border-[#1E2E42] bg-[#0B121D] p-3 space-y-2"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.08] pb-1.5">
                        <span className="text-xs font-semibold text-white">
                          Combat Odds &amp; Modifier Breakdown
                        </span>
                        <span className="font-mono-tabular text-[11px] text-[#7DD3FC]">
                          Allied {militaryBreakdown.alliedEffectivePower} vs Enemy {militaryBreakdown.enemyEffectivePower} ·{' '}
                          <strong className="text-[#86EFAC]">
                            {militaryBreakdown.oddsPct}% ({militaryBreakdown.oddsLabel})
                          </strong>
                        </span>
                      </div>
                      <div className="divide-y divide-white/[0.06]">
                        {militaryBreakdown.rows.map((row) => (
                          <div
                            key={row.id}
                            className="py-1.5 flex flex-col sm:flex-row sm:items-baseline sm:justify-between gap-1 text-[11px]"
                          >
                            <div className="min-w-0">
                              <span className="font-semibold text-[#ECEFF4]">{row.label}</span>
                              <span className="text-[#64748B] mx-1.5">·</span>
                              <span className="text-[#94A3B8]">{row.source}</span>
                              {row.unlockHint && (
                                <div className="text-[10px] text-[#F5B041]">{row.unlockHint}</div>
                              )}
                            </div>
                            <span className="font-mono-tabular text-[#86EFAC] shrink-0">
                              {row.effectText}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {/* Phase 1: Approach Posture Selector */}
              <fieldset
                data-testid="military-approach-selector"
                className="rounded-xl border border-[#243B54] bg-[#0C1624] p-3.5 space-y-2.5"
              >
                <legend className="px-2 text-xs font-semibold text-[#7DD3FC]">
                  Phase 1 · Select Tactical Approach
                </legend>
                <CommandTable<MilitaryApproachTacticId> era={eraId ?? characterState?.eraId ?? ''} faction={factionId} space={isSpace}
                  lanes={approachOptions.map(p => ({id:p.id,label:p.title,readout:p.summary}))}
                  selected={session.approachId} pick={handleSelectApproach} />
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  {approachOptions.map((opt) => {
                    const selected = session.approachId === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        data-testid={`approach-${opt.id}`}
                        aria-pressed={selected}
                        onClick={() => handleSelectApproach(opt.id)}
                        className={`min-h-[48px] text-left rounded-xl border p-3 transition-colors space-y-1 ${
                          selected
                            ? 'border-[#38BDF8] bg-[#102840] text-white'
                            : 'border-[#1E2E42] bg-[#0E1724] text-[#CBD5E1] hover:border-[#334155]'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-1.5">
                          <span className="text-xs font-semibold text-white leading-snug">
                            {opt.title}
                          </span>
                          {selected && (
                            <CheckCircle2 className="w-3.5 h-3.5 text-[#38BDF8] shrink-0" aria-hidden="true" />
                          )}
                        </div>
                        <p className="text-[11px] text-[#94A3B8] leading-snug">{opt.subtitle}</p>
                        <div className="font-mono-tabular text-[10px] text-[#86EFAC] pt-0.5">
                          {opt.summary}
                        </div>
                        {(() => {
                          const syn = approachSynergies[opt.id];
                          if (!syn) return null;
                          return (
                            <div
                              data-testid={`approach-synergy-${opt.id}`}
                              className={`text-[10px] leading-snug pt-1 border-t border-white/[0.06] ${
                                syn.unlocked ? 'text-[#7DD3FC]' : 'text-[#F5B041]'
                              }`}
                            >
                              <div className="font-mono-tabular font-semibold">{syn.badgeText}</div>
                              {syn.lockHint && <div className="text-[#94A3B8]">{syn.lockHint}</div>}
                            </div>
                          );
                        })()}
                      </button>
                    );
                  })}
                </div>
              </fieldset>

              {/* Ship Bays & Modular Refits */}
              {shipBayBuffs && (
                <div
                  data-testid="military-ship-bay-buffs"
                  className="rounded-xl border border-[#1E2E42] bg-[#0E1724] p-3 text-xs space-y-1.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-[#F8D07A] inline-flex items-center gap-1.5">
                      <Shield className="w-3.5 h-3.5 text-[#38BDF8]" aria-hidden="true" />
                      <span>Flagship Bays &amp; Combat Readiness</span>
                    </span>
                    <span className="font-mono-tabular text-[11px] text-[#94A3B8]">
                      Integrity {session.playerMaxIntegrity} · Energy {session.tacticalResource}/{session.maxTacticalResource} · Mom {session.momentum}
                    </span>
                  </div>
                  <div className="grid grid-cols-3 gap-2 font-mono-tabular text-[11px]">
                    <div className="rounded-lg border border-[#1C2736] bg-[#0B111A] px-2.5 py-1.5">
                      <div className="text-[#64748B]">Bacta Med-Bay</div>
                      <div className="text-[#86EFAC] font-semibold">
                        Tier {shipBayBuffs.medbayTier} {shipBayBuffs.medbayHealBonus > 0 ? `(+${shipBayBuffs.medbayHealBonus} Hull)` : ''}
                      </div>
                    </div>
                    <div className="rounded-lg border border-[#1C2736] bg-[#0B111A] px-2.5 py-1.5">
                      <div className="text-[#64748B]">Ship Armory</div>
                      <div className="text-[#7DD3FC] font-semibold">
                        Tier {shipBayBuffs.armoryTier} {shipBayBuffs.armoryAttackBonus > 0 ? `(+${shipBayBuffs.armoryAttackBonus} Atk)` : ''}
                      </div>
                    </div>
                    <div className="rounded-lg border border-[#1C2736] bg-[#0B111A] px-2.5 py-1.5">
                      <div className="text-[#64748B]">Holo-Table</div>
                      <div className="text-[#FDE68A] font-semibold">
                        Tier {shipBayBuffs.holoTableTier} {shipBayBuffs.holoDefenseBonus > 0 ? `(+${shipBayBuffs.holoDefenseBonus}% Mit)` : ''}
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* Persistent Named Squadmate Roster & KIA Memorial */}
              {characterState && (
                <fieldset
                  data-testid="military-squad-roster"
                  className="rounded-xl bg-[#101d2e] p-3.5 border border-slate-700 space-y-2.5"
                >
                  <legend className="px-2 font-semibold text-xs text-amber-200 inline-flex items-center gap-1.5">
                    <Users className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{isSpace ? 'Wingmate' : 'Fireteam Lead'} Roster · Persistent Squadmates</span>
                  </legend>
                  <div className="grid sm:grid-cols-3 gap-2">
                    {squadOptions.map((v) => {
                      const isKia = v.status === 'kia';
                      const isWounded = v.status === 'wounded' || (v.rest > 0 && !isKia);
                      const isSelected = session.wing === v.id;
                      return (
                        <div
                          key={v.id}
                          className={`rounded-lg border p-2.5 text-xs space-y-1.5 ${
                            isSelected
                              ? 'border-amber-300 bg-[#362916]'
                              : isKia
                                ? 'border-[#7F2929] bg-[#1F1014]'
                                : 'border-slate-600 bg-[#0D1726]'
                          }`}
                        >
                          <button
                            type="button"
                            data-testid={'support-' + v.id}
                            aria-pressed={isSelected}
                            disabled={isWounded || isKia || !!session.deployment.front}
                            onClick={() => handleToggleSupport(v.id)}
                            className="w-full text-left disabled:opacity-65 space-y-1"
                          >
                            <div className="flex items-center justify-between gap-1">
                              <b className="text-sm text-white">
                                {v.name} · {v.role}
                              </b>
                              <span
                                className={`font-mono-tabular text-[10px] px-1.5 py-0.5 rounded ${
                                  isKia
                                    ? 'bg-[#4C1D24] text-[#FCA5A5]'
                                    : isWounded
                                      ? 'bg-[#3D2A14] text-[#FDE68A]'
                                      : 'bg-[#122D21] text-[#86EFAC]'
                                }`}
                              >
                                {isKia ? 'KIA' : v.rest===99 ? v.status : isWounded ? `Rest ${v.rest}y` : 'Ready'}
                              </span>
                            </div>
                            <div className="text-[11px] text-slate-300">
                              {v.species} · {v.tours} tour{v.tours === 1 ? '' : 's'}
                              {v.post ? ` · ${v.post}` : ''}
                            </div>
                            <div className="text-[11px] text-[#7DD3FC]">{v.specialtyTrait}</div>
                            <div className="flex items-center justify-between font-mono-tabular text-[10px] text-slate-300 pt-0.5">
                              <span>
                                {isKia
                                  ? 'Billet Vacant'
                                  : isWounded
                                    ? v.rest===99 ? 'See Frontlines' : `Returns in ${v.rest} yr`
                                    : `+${v.attack} Atk · +${v.defense}% Def`}
                              </span>
                              <span>Trust {v.trust}%</span>
                            </div>
                            <div className="h-1 rounded-full bg-slate-800 overflow-hidden">
                              <div
                                className="h-full bg-amber-300 transition-all"
                                style={{ width: `${Math.min(100, Math.max(0, v.trust))}%` }}
                              />
                            </div>
                          </button>

                          {isKia && onCommitState && (
                            <button
                              type="button"
                              data-testid={`recruit-replacement-${v.id}`}
                              onClick={() => handleRecruitReplacement(v.id)}
                              className="w-full min-h-[38px] px-2.5 py-1.5 rounded-md border border-[#38BDF8]/50 bg-[#102840] text-[#7DD3FC] text-[11px] font-semibold hover:bg-[#163654]"
                            >
                              Recruit Replacement Officer
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                  {kiaMemorials.length > 0 && (
                    <div
                      data-testid="military-kia-memorial-wall"
                      className="rounded-lg border border-[#4C1D24] bg-[#160D11] px-3 py-2 text-[11px] text-[#FCA5A5]"
                    >
                      <strong className="text-white">Fallen Squad Memorial:</strong>{' '}
                      {kiaMemorials
                        .slice(0, 3)
                        .map((k) => `${k.name} (${k.role}, ${k.toursCompleted} tours · ${k.locationName})`)
                        .join(' · ')}
                    </div>
                  )}
                  <p className="text-xs text-slate-300">
                    Higher trust &amp; tours amplify passive attack, defense, and squad specialty bonuses.
                  </p>
                </fieldset>
              )}

              {sagaBonuses?.shipDeckSummary &&
                (sagaBonuses.shipDeckSummary.upgradedRoomsCount > 0 ||
                  sagaBonuses.shipDeckSummary.staffedStationsCount > 0) && (
                  <div
                    data-testid="military-ship-deck-feed"
                    className="rounded-xl border border-[#1E3148] bg-[#0B1422] px-3.5 py-2.5 flex flex-wrap items-baseline justify-between gap-2 text-[11px]"
                  >
                    <span className="font-semibold text-white">
                      Flagship Deck &amp; Crew Stations ({sagaBonuses.shipDeckSummary.upgradedRoomsCount} Refit Bays ·{' '}
                      {sagaBonuses.shipDeckSummary.staffedStationsCount}/5 Staffed)
                    </span>
                    <span className="font-mono-tabular text-[#86EFAC]">
                      {isSpace
                        ? `RTS +${sagaBonuses.rtsFleetAttackPct}% ATK · +${sagaBonuses.rtsFleetDefensePct}% DEF · Ion CD x${sagaBonuses.rtsIonCooldownScale.toFixed(2)}`
                        : [
                            `Squad +${sagaBonuses.xcomAimBonus} Aim · +${sagaBonuses.xcomHpBonus} HP`,
                            sagaBonuses.xcomDamageBonus > 0
                              ? `+${sagaBonuses.xcomDamageBonus} Dmg`
                              : null,
                            sagaBonuses.xcomExtraMedkits > 0
                              ? `+${sagaBonuses.xcomExtraMedkits} Medkit`
                              : null,
                            sagaBonuses.xcomExtraGrenades > 0
                              ? `+${sagaBonuses.xcomExtraGrenades} Grenade`
                              : null,
                          ]
                            .filter(Boolean)
                            .join(' · ')}
                    </span>
                  </div>
                )}

              {/* Command Mode Selector */}
              <div className="rounded-xl border border-[#243B54] bg-[#0C1624] p-3.5 space-y-2">
                <div className="text-xs font-semibold text-white">Engagement Execution Mode</div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <button
                    type="button"
                    data-testid="mode-tactical-rounds"
                    aria-pressed={engagementMode === 'tactical_rounds'}
                    onClick={() => setEngagementMode('tactical_rounds')}
                    className={`min-h-[48px] text-left rounded-lg border p-3 text-xs transition-colors ${
                      engagementMode === 'tactical_rounds'
                        ? 'border-[#E0A43E] bg-[#241C0D] text-white'
                        : 'border-[#1E2E42] bg-[#0E1724] text-[#CBD5E1]'
                    }`}
                  >
                    <div className="font-semibold">Tactical Command Deck (3-Phase Rounds)</div>
                    <div className="text-[11px] text-[#94A3B8] mt-0.5">
                      Read Enemy Intent warnings, trigger Tactical Counters, spend Energy &amp; Momentum.
                    </div>
                  </button>
                  <button
                    type="button"
                    data-testid="mode-live-arena"
                    aria-pressed={engagementMode === 'live_arena'}
                    onClick={() => setEngagementMode('live_arena')}
                    className={`min-h-[48px] text-left rounded-lg border p-3 text-xs transition-colors ${
                      engagementMode === 'live_arena'
                        ? 'border-[#38BDF8] bg-[#102840] text-white'
                        : 'border-[#1E2E42] bg-[#0E1724] text-[#CBD5E1]'
                    }`}
                  >
                    <div className="font-semibold">
                      {isSpace ? 'Real-Time Fleet RTS Arena' : 'XCOM Tactical Squad Grid'}
                    </div>
                    <div className="text-[11px] text-[#94A3B8] mt-0.5">
                      {isSpace
                        ? 'Command allied squadrons, destroy ship hardpoints, and time overcharges.'
                        : 'Maneuver across tactical cover tiles, flank hostiles, and call air strikes.'}
                    </div>
                  </button>
                </div>
              </div>

              <CombatMapBriefingCard
                theater={isSpace ? 'space' : 'ground'}
                spaceMap={activeSpaceMap}
                groundMap={activeGroundMap}
                onReroll={handleRerollMap}
                testIdPrefix="military-combat-map"
              />

              {isSpace && engagementMode === 'live_arena' && (
                <div
                  data-testid="space-briefing-tactical-setup"
                  className="rounded-xl border border-[#243B54] bg-[#0C1624] p-3.5 space-y-3 text-xs"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-semibold text-white">
                      Fleet Pacing &amp; Tactical Pause Preferences
                    </span>
                    <span className="font-mono-tabular text-[11px] text-[#86EFAC]">
                      Adjustable anytime mid-battle
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <div className="space-y-1">
                      <div className="text-[11px] text-[#94A3B8]">Starting Speed</div>
                      <div className="grid grid-cols-2 gap-1.5">
                        <button
                          type="button"
                          data-testid="briefing-speed-0.5x"
                          onClick={() => setSpaceInitialSpeed(0.5)}
                          className={`min-h-[44px] px-2.5 rounded-lg border text-xs font-semibold transition-colors ${
                            spaceInitialSpeed === 0.5
                              ? 'border-[#86EFAC] bg-[#0F271E] text-[#86EFAC]'
                              : 'border-[#233246] bg-[#101824] text-[#CBD5E1]'
                          }`}
                        >
                          0.5× Tactical (Recommended)
                        </button>
                        <button
                          type="button"
                          data-testid="briefing-speed-1x"
                          onClick={() => setSpaceInitialSpeed(1)}
                          className={`min-h-[44px] px-2.5 rounded-lg border text-xs font-semibold transition-colors ${
                            spaceInitialSpeed === 1
                              ? 'border-[#38BDF8] bg-[#102840] text-white'
                              : 'border-[#233246] bg-[#101824] text-[#CBD5E1]'
                          }`}
                        >
                          1× Standard
                        </button>
                      </div>
                    </div>

                    <div className="space-y-1">
                      <div className="text-[11px] text-[#94A3B8]">Tactical Pause Assists</div>
                      <div className="grid grid-cols-2 gap-1.5">
                        <button
                          type="button"
                          data-testid="briefing-start-paused-toggle"
                          aria-pressed={spaceStartPaused}
                          onClick={() => setSpaceStartPaused((v) => !v)}
                          className={`min-h-[44px] px-2.5 rounded-lg border text-xs font-semibold transition-colors ${
                            spaceStartPaused
                              ? 'border-[#E0A43E] bg-[#241C0D] text-[#FDE68A]'
                              : 'border-[#233246] bg-[#101824] text-[#94A3B8]'
                          }`}
                        >
                          Start Paused: {spaceStartPaused ? 'ON' : 'OFF'}
                        </button>
                        <button
                          type="button"
                          data-testid="briefing-autopause-toggle"
                          aria-pressed={spaceAutoPauseAlerts}
                          onClick={() => setSpaceAutoPauseAlerts((v) => !v)}
                          className={`min-h-[44px] px-2.5 rounded-lg border text-xs font-semibold transition-colors ${
                            spaceAutoPauseAlerts
                              ? 'border-[#E0A43E] bg-[#241C0D] text-[#FDE68A]'
                              : 'border-[#233246] bg-[#101824] text-[#94A3B8]'
                          }`}
                        >
                          Auto-Pause Alerts: {spaceAutoPauseAlerts ? 'ON' : 'OFF'}
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {acePerkBonuses &&
                (acePerkBonuses.activePerkNames.length > 0 ||
                  acePerkBonuses.damagePct > 0 ||
                  acePerkBonuses.shieldCapacityPct > 0) && (() => {
                  const bonusParts = [
                    acePerkBonuses.damagePct > 0 ? `+${acePerkBonuses.damagePct}% Wpn` : '',
                    acePerkBonuses.hardpointDamagePct > 0
                      ? `+${acePerkBonuses.hardpointDamagePct}% Hardpoints`
                      : '',
                    acePerkBonuses.shieldCapacityPct > 0
                      ? `+${acePerkBonuses.shieldCapacityPct}% Shld`
                      : '',
                    acePerkBonuses.cooldownReductionPct > 0
                      ? `-${acePerkBonuses.cooldownReductionPct}% CD`
                      : '',
                  ].filter(Boolean);
                  return (
                    <div className="rounded-lg border border-[#244438] bg-[#0B1D17] px-3 py-2 font-mono-tabular text-[11px] text-[#86EFAC]">
                      Active Ace Perks &amp; Salvage Refits:{' '}
                      {acePerkBonuses.activePerkNames.length > 0
                        ? acePerkBonuses.activePerkNames.join(' · ')
                        : 'Ship Refits Active'}
                      {bonusParts.length > 0 ? ` (${bonusParts.join(' · ')})` : ''}
                    </div>
                  );
                })()}
            </div>
          )}

          {/* PHASE 2A: Tactical Command Deck Rounds */}
          {phase === 'engagement' && engagementMode === 'tactical_rounds' && (
            <div data-testid="military-combat-arena" className="max-w-3xl mx-auto space-y-3 py-1">
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#1E2E42] bg-[#0C1422] px-3.5 py-2.5 text-xs">
                <div className="flex flex-wrap items-center gap-2 font-mono-tabular">
                  <span className="text-[#FDE68A] font-semibold">
                    Round {session.round} of {session.maxRounds}
                  </span>
                  {session.approachLabel && (
                    <span className="text-[#7DD3FC]">· {session.approachLabel}</span>
                  )}
                  {activeWingOfficer && (
                    <span className="text-[#86EFAC]">
                      · {activeWingOfficer.name} ({activeWingOfficer.specialtyTrait})
                    </span>
                  )}
                </div>
                {session.round === 1 && (
                  <button
                    type="button"
                    data-testid="switch-to-live-arena-btn"
                    onClick={() => handleBeginBattle('live_arena')}
                    className="min-h-[36px] px-3 rounded-lg border border-[#38BDF8]/50 bg-[#102233] text-[#7DD3FC] text-[11px] font-semibold hover:bg-[#173047]"
                  >
                    Switch to {isSpace ? 'Live Fleet RTS' : 'XCOM Grid'}
                  </button>
                )}
              </div>

              {/* Dual Integrity & Resource Readouts */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div className="rounded-xl border border-[#243B54] bg-[#101824] p-3 space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-[#7DD3FC]">{session.unitDesignation}</span>
                    <span className="font-mono-tabular text-white font-semibold">
                      {session.playerIntegrity} / {session.playerMaxIntegrity} ({playerIntegrityPct}%)
                    </span>
                  </div>
                  <div className="h-2.5 rounded-full bg-[#1C2736] overflow-hidden">
                    <div
                      className="h-full bg-[#38BDF8] transition-all"
                      style={{ width: `${Math.max(0, Math.min(100, playerIntegrityPct))}%` }}
                    />
                  </div>
                  <div className="flex items-center justify-between font-mono-tabular text-[11px] text-[#94A3B8] pt-0.5">
                    <span>
                      Energy:{' '}
                      <strong className="text-[#FDE68A]">
                        {session.tacticalResource}/{session.maxTacticalResource}
                      </strong>
                    </span>
                    <span>
                      Momentum: <strong className="text-[#86EFAC]">{session.momentum}%</strong>
                    </span>
                  </div>
                </div>

                <div className="rounded-xl border border-[#5A242B] bg-[#1A1016] p-3 space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-[#FCA5A5] truncate">
                      {session.deployment.enemyForceName}
                    </span>
                    <span className="font-mono-tabular text-white font-semibold shrink-0">
                      {session.enemyIntegrity} / {session.enemyMaxIntegrity} ({enemyIntegrityPct}%)
                    </span>
                  </div>
                  <div className="h-2.5 rounded-full bg-[#2E161C] overflow-hidden">
                    <div
                      className="h-full bg-[#EF4444] transition-all"
                      style={{ width: `${Math.max(0, Math.min(100, enemyIntegrityPct))}%` }}
                    />
                  </div>
                  <div className="font-mono-tabular text-[11px] text-[#FCA5A5] pt-0.5">
                    Power {session.deployment.enemyPower} · {session.deployment.enemyFactionName}
                  </div>
                </div>
              </div>

              {/* Enemy Intent Warning Banner & v7.0 Stance Triangle Tell */}
              <div
                data-testid="enemy-intent-banner"
                className="rounded-xl border border-[#8A6525] bg-[#1C160C] px-3.5 py-2.5 space-y-1"
              >
                <div className="font-mono-tabular text-[11px] text-[#FDE68A] font-semibold uppercase tracking-wide">
                  Telegraphed Enemy Intent: {session.enemyIntentLabel}
                </div>
                <p className="text-xs text-[#E2E8F0]">{session.enemyIntentWarning}</p>
              </div>
              <TacticalStanceHud
                tell={mapMilitaryIntentToTriangle(session.enemyIntent)}
                momentum={session.momentum}
              />

              {/* Command Order Buttons */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {session.orders.map((order) => {
                  const isCounter =
                    order.countersIntent === session.enemyIntent ||
                    (order.role === 'special' && session.enemyIntent === 'vulnerable_opening');
                  const affordable = session.tacticalResource >= order.resourceCost;
                  return (
                    <button
                      key={order.id}
                      type="button"
                      data-testid={`tactical-order-${order.id}`}
                      disabled={!affordable || session.outcome !== 'ongoing'}
                      onClick={() => handleExecuteTacticalRound(order.id)}
                      className={`min-h-[64px] text-left rounded-xl border p-3 transition-all disabled:opacity-50 space-y-1 ${
                        isCounter && affordable
                          ? 'border-[#E0A43E] bg-[#241B0E] hover:bg-[#2F2312]'
                          : 'border-[#243449] bg-[#101824] hover:border-[#38BDF8]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs sm:text-sm font-semibold text-white">
                          {order.title}
                        </span>
                        {isCounter && (
                          <span className="font-mono-tabular text-[10px] px-1.5 py-0.5 rounded bg-[#8A6525] text-[#FEF3C7] font-bold shrink-0">
                            COUNTERS INTENT
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-[#94A3B8]">{order.subtitle}</p>
                      <div className="font-mono-tabular text-[10px] text-[#7DD3FC] flex flex-wrap gap-x-2">
                        <span>Base {order.baseDamage} Dmg</span>
                        {order.selfRestore > 0 && <span className="text-[#86EFAC]">+{order.selfRestore} Restore</span>}
                        {order.defensePct > 0 && <span>{Math.round(order.defensePct * 100)}% Mit</span>}
                        <span className="text-[#FDE68A]">
                          {order.resourceCost > 0
                            ? `Cost ${order.resourceCost} Energy`
                            : `+${order.resourceGain} Energy`}
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* Round-by-Round Combat Log */}
              {session.log.length > 0 && (
                <div
                  data-testid="tactical-round-log"
                  className="rounded-xl border border-[#1C2736] bg-[#0B111C] p-3 space-y-1.5"
                >
                  <div className="font-mono-tabular text-[11px] text-[#94A3B8] font-semibold">
                    Tactical Feed
                  </div>
                  <div className="space-y-1.5 max-h-36 overflow-y-auto">
                    {session.log.map((entry, idx) => (
                      <div
                        key={`${entry.round}_${idx}`}
                        className="text-xs border-l-2 border-[#38BDF8] pl-2.5 py-0.5 text-[#CBD5E1]"
                      >
                        <span className="font-mono-tabular text-[#7DD3FC] mr-1.5">
                          R{entry.round}:
                        </span>
                        {entry.summary}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* PHASE 2B: Live Space RTS / XCOM Ground Arena */}
          {phase === 'engagement' && engagementMode === 'live_arena' && isSpace && (
            <div data-testid="military-combat-arena" className="max-w-5xl mx-auto">
              <SpaceRtsArena
                lore={lore}
                difficulty={session.deployment.difficulty}
                rankTier={resolvedRankTier}
                unitDesignation={session.unitDesignation}
                enemyForceName={session.deployment.enemyForceName}
                attackBonus={session.playerAttackBonus + (sagaBonuses?.rtsFleetAttackPct ?? 0)}
                defenseBonus={session.playerDefenseBonus + (sagaBonuses?.rtsFleetDefensePct ?? 0)}
                ionCooldownScale={sagaBonuses?.rtsIonCooldownScale ?? 1}
                shipModuleModifiers={modularShipBonuses ?? undefined}
                acePerkModifiers={acePerkBonuses ?? undefined}
                startPaused={spaceStartPaused}
                initialSpeed={spaceInitialSpeed}
                autoPauseOnAlerts={spaceAutoPauseAlerts}
                mapId={selectedMapId}
                planetName={mapPlanetContext}
                locationName={session.deployment.locationName}
                scenarioTitle={session.deployment.title}
                canvasTestId="military-battlefield-canvas"
                externalQuickPlaySignal={quickPlaySignal}
                onStateChange={setRtsLiveState}
                onFinish={handleSpaceRtsFinish}
              />
            </div>
          )}

          {phase === 'engagement' && engagementMode === 'live_arena' && !isSpace && (
            <div data-testid="military-combat-arena" className="space-y-2.5 max-w-4xl mx-auto">
              <div className="grid grid-cols-2 gap-2 text-xs">
                <div className="rounded-xl border border-[#243449] bg-[#101824] px-3 py-2 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="font-semibold text-white truncate">{lore.allied.squadUnit}</div>
                    <div className="font-mono-tabular text-[10px] text-[#86EFAC] truncate">
                      {session.unitDesignation} · {session.statBonusesSummary}
                    </div>
                  </div>
                  <div className="font-mono-tabular text-xs font-bold text-[#7DD3FC] shrink-0 text-right">
                    {groundSummary
                      ? groundSummary.alliedTroopsTotal > groundSummary.alliedTotal
                        ? `${groundSummary.alliedAlive}/${groundSummary.alliedTotal} · ${groundSummary.alliedTroopsAlive.toLocaleString()} Trp`
                        : `${groundSummary.alliedAlive}/${groundSummary.alliedTotal} Ready`
                      : 'Deploying'}
                  </div>
                </div>
                <div className="rounded-xl border border-[#47222A] bg-[#171016] px-3 py-2 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="font-semibold text-[#FCA5A5] truncate">{session.deployment.enemyForceName}</div>
                    <div className="font-mono-tabular text-[10px] text-[#94A3B8] truncate">
                      {lore.enemy.squadUnit} · {session.deployment.difficulty.toUpperCase()}
                    </div>
                  </div>
                  <div className="font-mono-tabular text-xs font-bold text-[#FCA5A5] shrink-0 text-right">
                    {groundSummary
                      ? groundSummary.enemyTroopsTotal > groundSummary.enemyTotal
                        ? `${groundSummary.enemyAlive} · ${groundSummary.enemyTroopsAlive.toLocaleString()} Trp`
                        : `${groundSummary.enemyAlive} Hostiles`
                      : 'Contacts'}
                  </div>
                </div>
              </div>

              <XcomSquadArena
                lore={lore}
                mode="ground_assault"
                difficulty={session.deployment.difficulty}
                rankTier={resolvedRankTier}
                enemyForceName={session.deployment.enemyForceName}
                attackBonus={session.playerAttackBonus}
                defenseBonus={session.playerDefenseBonus}
                orbitalStrikesBonus={conquestOrbitalBonus}
                extraGrenades={sagaBonuses?.xcomExtraGrenades ?? 0}
                extraMedkits={sagaBonuses?.xcomExtraMedkits ?? 0}
                veteranRoster={veteranDeployment.length > 0 ? veteranDeployment : undefined}
                swornAllyHero={
                  sagaBonuses?.swornAllyHeroName
                    ? {
                        name: sagaBonuses.swornAllyHeroName,
                        title: sagaBonuses.swornAllyHeroTitle ?? 'Sworn Ally',
                      }
                    : null
                }
                mapId={selectedMapId}
                planetName={mapPlanetContext}
                locationName={session.deployment.locationName}
                scenarioTitle={session.deployment.title}
                canvasTestId="military-battlefield-canvas"
                hideInternalQuickPlay
                externalQuickPlaySignal={quickPlaySignal}
                onStateChange={setXcomLiveState}
                onFinish={handleGroundXcomFinish}
              />
            </div>
          )}

          {/* PHASE 3: Objective Directive & Squad Care */}
          {phase === 'objective' && (
            <div data-testid="military-combat-objective" className="max-w-3xl mx-auto space-y-4 py-2">
              <div
                className={`rounded-xl border p-4 space-y-1.5 ${
                  resolvedOutcomeForObjective === 'victory'
                    ? 'border-[#2E6F52] bg-[#0D1E19]'
                    : resolvedOutcomeForObjective === 'retreat'
                      ? 'border-[#475569] bg-[#121A26]'
                      : 'border-[#7F2929] bg-[#211116]'
                }`}
              >
                <div className="font-mono-tabular text-xs font-semibold text-[#FDE68A] inline-flex items-center gap-1.5">
                  <Target className="w-4 h-4" aria-hidden="true" />
                  <span>
                    Phase 3 · Final Objective Directive (
                    {resolvedOutcomeForObjective.toUpperCase()})
                  </span>
                </div>
                <h3 className="text-lg font-bold text-white">
                  Issue Post-Engagement Command Orders
                </h3>
                <p className="text-xs text-[#CBD5E1]">
                  {resolvedOutcomeForObjective === 'victory'
                    ? 'Your forces broke enemy resistance. Direct how command prioritizes the final sweep.'
                    : 'Forces are disengaging from the combat zone. Choose how to safeguard survivors or recover telemetry.'}
                </p>
                <div
                  data-testid="military-objective-ribbon-preview"
                  className="pt-2 border-t border-white/[0.08] flex flex-wrap items-center justify-between gap-2 text-[11px]"
                >
                  <span className="font-mono-tabular text-[#FDE68A]">
                    Service Record: {battleStakesBrief.campaignRibbonPreview}
                  </span>
                  <span className="text-[#86EFAC]">{battleStakesBrief.wingmanSurvivalNote}</span>
                </div>
              </div>

              {session.deployment.front && <p className="text-sm text-amber-200">
                {resolvedOutcomeForObjective==='victory' ? 'Passengers are safe. Salvaging telemetry earns two intel.' :
                  'Objective lost. Protect your squad to guarantee survival. An unprotected defeat risks capture or death. Repeated losses can break loyalty.'}
              </p>}
              <div className="space-y-2.5">
                {objectiveOptions.map((opt) => {
                  const chosen = selectedObjective === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      data-testid={`objective-${opt.id}`}
                      aria-pressed={chosen}
                      onClick={() => {
                        playDatapadTone('nav');
                        triggerDatapadHaptic('confirm');
                        setSelectedObjective(opt.id);
                      }}
                      className={`w-full min-h-[64px] text-left rounded-xl border p-3.5 transition-colors space-y-1 ${
                        chosen
                          ? 'border-[#E0A43E] bg-[#241C0D] text-white'
                          : 'border-[#243449] bg-[#101824] text-[#CBD5E1] hover:border-[#38BDF8]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-semibold text-white">{opt.title}</span>
                        {chosen && (
                          <CheckCircle2 className="w-4 h-4 text-[#E0A43E] shrink-0" aria-hidden="true" />
                        )}
                      </div>
                      <p className="text-xs text-[#94A3B8]">{opt.subtitle}</p>
                      <div className="font-mono-tabular text-[11px] text-[#86EFAC] inline-flex items-center gap-1.5 pt-0.5">
                        {opt.id === 'protect_squad' && (
                          <HeartPulse className="w-3.5 h-3.5 text-[#86EFAC]" aria-hidden="true" />
                        )}
                        <span>{opt.effectsSummary}</span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* PHASE 4: After-Action Debrief */}
          {phase === 'aar' && commitSummary && (
            <div data-testid="military-combat-aar" className="max-w-3xl mx-auto space-y-4 py-2">
              {session.deployment.front && characterState?.frontlines?.reports[0] && (
                <section data-testid="front-debrief" className="rounded-xl border border-amber-300/40 p-3 text-sm text-amber-100">
                  <b>{characterState.frontlines.reports[0].title}</b>
                  <p>{characterState.frontlines.reports[0].body}</p>
                </section>
              )}
              {session.deployment.beacon && characterState?.beacon && (
                <section data-testid="beacon-debrief" className="rounded-xl border border-cyan-300/40 bg-slate-900 p-3 text-sm">
                  <b className="text-cyan-200">The Ninth Beacon · {characterState.beacon.rescued}/36 safe</b>
                  <p>{characterState.beacon.last}</p>
                </section>
              )}
              <div
                className={`rounded-xl border overflow-hidden ${
                  commitSummary.outcome === 'victory'
                    ? 'border-[#2E6F52] bg-[#0D1E19]'
                    : commitSummary.outcome === 'retreat'
                      ? 'border-[#475569] bg-[#121A26]'
                      : 'border-[#7F2929] bg-[#211116]'
                }`}
              >
                <AnimatedEventScene
                  environment={<Weather cue={battleSky}/>}
                  profile={resolveMilitaryBattleScene(session.theater, 'aar', commitSummary.outcome)}
                  heightClass="h-28 sm:h-36"
                  imageOpacityClass="opacity-85"
                  accentLineClass={
                    commitSummary.outcome === 'victory'
                      ? 'cinema-sweep-gold'
                      : 'cinema-sweep-crimson'
                  }
                  className="border-b border-white/10"
                  lightboxTitle={commitSummary.headline}
                  lightboxSubtitle={`${lore.eraLabel} · ${scaleLabel}`}
                >
                  <div className="h-full flex flex-col justify-end px-4 pb-3 pt-4 space-y-0.5">
                    <div className="font-mono-tabular text-[11px] font-semibold text-[#F8D07A]">
                      {commitSummary.outcome === 'victory'
                        ? 'OPERATION VICTORIOUS'
                        : commitSummary.outcome === 'retreat'
                          ? 'TACTICAL EXTRACTION COMPLETE'
                          : 'OPERATION DEFEATED'}
                    </div>
                    <h3 className="font-display text-xl sm:text-2xl font-bold tracking-wide text-white leading-tight">
                      {commitSummary.headline}
                    </h3>
                  </div>
                </AnimatedEventScene>
                {commitSummary.warfrontNote && (
                  <p className="px-4 py-3 text-xs text-[#CBD5E1] leading-relaxed">
                    {commitSummary.warfrontNote}
                  </p>
                )}
              </div>

              <div className="grid grid-cols-3 gap-2.5 text-center font-mono-tabular">
                <div className="rounded-xl border border-[#1E2C3E] bg-[#101824] p-3">
                  <div className="text-[11px] text-[#64748B]">Stipend</div>
                  <div
                    className={`text-sm font-semibold mt-0.5 ${
                      commitSummary.creditsDelta >= 0 ? 'text-[#86EFAC]' : 'text-[#FCA5A5]'
                    }`}
                  >
                    {commitSummary.creditsDelta >= 0 ? '+' : ''}
                    {commitSummary.creditsDelta.toLocaleString()} cr
                  </div>
                </div>
                <div className="rounded-xl border border-[#1E2C3E] bg-[#101824] p-3">
                  <div className="text-[11px] text-[#64748B]">Duty Merit</div>
                  <div
                    className={`text-sm font-semibold mt-0.5 ${
                      commitSummary.meritDelta >= 0 ? 'text-[#7DD3FC]' : 'text-[#FCA5A5]'
                    }`}
                  >
                    {commitSummary.meritDelta >= 0 ? '+' : ''}
                    {commitSummary.meritDelta}
                  </div>
                </div>
                <div className="rounded-xl border border-[#1E2C3E] bg-[#101824] p-3">
                  <div className="text-[11px] text-[#64748B]">Standing</div>
                  <div
                    className={`text-sm font-semibold mt-0.5 ${
                      commitSummary.repDelta >= 0 ? 'text-[#E0A43E]' : 'text-[#FCA5A5]'
                    }`}
                  >
                    {commitSummary.repDelta >= 0 ? '+' : ''}
                    {commitSummary.repDelta}
                  </div>
                </div>
              </div>

              <div
                data-testid="military-aar-battle-stats"
                className="rounded-xl border border-[#1E2C3E] bg-[#0F1622] p-3.5 space-y-2.5"
              >
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="inline-flex items-center gap-1.5 font-semibold text-white">
                    <BarChart3 className="h-3.5 w-3.5 text-[#E0A43E] shrink-0" aria-hidden="true" />
                    <span>After-Action Battle Statistics</span>
                  </span>
                  <span className="font-mono-tabular text-[11px] text-[#94A3B8]">
                    {battleStats.roundsFought} Phase{battleStats.roundsFought === 1 ? '' : 's'}
                  </span>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 font-mono-tabular text-xs">
                  <div className="rounded-lg border border-[#1A2636] bg-[#101824] px-3 py-2">
                    <div className="text-[10px] text-[#64748B]">Damage Dealt</div>
                    <div className="text-sm font-semibold text-[#86EFAC] mt-0.5">
                      {battleStats.damageDealt}
                    </div>
                  </div>
                  <div className="rounded-lg border border-[#1A2636] bg-[#101824] px-3 py-2">
                    <div className="text-[10px] text-[#64748B]">Damage Taken</div>
                    <div className="text-sm font-semibold text-[#FCA5A5] mt-0.5">
                      {battleStats.damageTaken}
                    </div>
                  </div>
                  <div className="rounded-lg border border-[#1A2636] bg-[#101824] px-3 py-2">
                    <div className="text-[10px] text-[#64748B]">
                      {isSpace && engagementMode === 'live_arena'
                        ? 'Hardpoints Destroyed'
                        : 'Tactical Counters'}
                    </div>
                    <div className="text-sm font-semibold text-[#7DD3FC] mt-0.5">
                      {counterRatePct}% ({battleStats.countersLanded}/{battleStats.countersAttempted})
                    </div>
                  </div>
                  <div className="rounded-lg border border-[#1A2636] bg-[#101824] px-3 py-2">
                    <div className="text-[10px] text-[#64748B]">Critical Hits</div>
                    <div className="text-sm font-semibold text-[#E0A43E] mt-0.5">
                      {battleStats.criticalHitsLanded} Landed · {battleStats.criticalHitsTaken} Taken
                    </div>
                  </div>
                  <div className="rounded-lg border border-[#1A2636] bg-[#101824] px-3 py-2">
                    <div className="text-[10px] text-[#64748B]">Peak Single Hit</div>
                    <div className="text-sm font-semibold text-white mt-0.5">
                      {battleStats.highestSingleHit} dmg
                    </div>
                  </div>
                  <div className="rounded-lg border border-[#1A2636] bg-[#101824] px-3 py-2">
                    <div className="text-[10px] text-[#64748B]">
                      {isSpace ? 'Shields Regenerated' : 'Bacta Restored'}
                    </div>
                    <div className="text-sm font-semibold text-[#7DD3FC] mt-0.5">
                      +{battleStats.integrityRestored}
                    </div>
                  </div>
                </div>
              </div>

              {lootDrops.length > 0 && <CombatLootCard drops={lootDrops} />}

              {commitSummary.earnedRibbon && (
                <div
                  data-testid="military-ribbon-award"
                  className="rounded-xl border border-[#38BDF8]/45 bg-[#0D1A26] p-3.5 flex items-start gap-3"
                >
                  <Award className="h-5 w-5 text-[#7DD3FC] shrink-0 mt-0.5" aria-hidden="true" />
                  <div>
                    <div className="text-xs font-semibold text-[#7DD3FC]">
                      Sector Campaign Victory Ribbon · {formatCampaignHonorTheaterLabel(commitSummary.earnedRibbon.theater)}
                    </div>
                    <div className="text-sm font-semibold text-white mt-0.5">
                      {commitSummary.earnedRibbon.title}
                    </div>
                    <p className="font-mono-tabular text-[11px] text-[#CBD5E1] mt-0.5">
                      {commitSummary.earnedRibbon.sectorName}
                      {commitSummary.earnedRibbon.decisive ? ' · Decisive Citation' : ''}
                    </p>
                  </div>
                </div>
              )}

              {commitSummary.newMedal && (
                <div className="rounded-xl border border-[#8A6525] bg-[#1C160C] p-3.5 flex items-start gap-3">
                  <Award className="h-5 w-5 text-[#E0A43E] shrink-0 mt-0.5" aria-hidden="true" />
                  <div>
                    <div className="text-xs font-semibold text-[#E0A43E]">
                      New Campaign Medal Awarded
                    </div>
                    <div className="text-sm font-semibold text-white mt-0.5">
                      {commitSummary.newMedal.name}
                    </div>
                    <p className="text-xs text-[#CBD5E1] mt-0.5">
                      {commitSummary.newMedal.description}
                    </p>
                  </div>
                </div>
              )}

              {commitSummary.injurySustained && (
                <div className="rounded-xl border border-[#7F2929] bg-[#211116] p-3.5 flex items-start gap-3">
                  <AlertTriangle className="h-5 w-5 text-[#F87171] shrink-0 mt-0.5" aria-hidden="true" />
                  <div>
                    <div className="text-xs font-semibold text-[#FCA5A5]">
                      Combat Injury Sustained ({commitSummary.injurySustained.severity})
                    </div>
                    <div className="text-sm font-semibold text-white mt-0.5">
                      {commitSummary.injurySustained.name}
                    </div>
                    <p className="text-xs text-[#CBD5E1] mt-0.5">
                      {commitSummary.injurySustained.description} Visit Medical Bay for Bacta Therapy or Cybernetics.
                    </p>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Sticky Bottom Action Footer */}
        <footer className="shrink-0 border-t border-[#1C2736] bg-[#0C1320] px-3.5 py-2.5 sm:px-5 flex flex-wrap items-center justify-between gap-2.5">
          {phase === 'approach' && (
            <>
              <button
                type="button"
                onClick={onClose}
                className="min-h-[48px] px-4 py-2 rounded-lg border border-[#243449] bg-[#101824] text-xs font-medium text-[#CBD5E1] hover:text-white transition-colors"
              >
                Cancel
              </button>
              <button
                type="button"
                data-testid="military-begin-battle-btn"
                onClick={() => handleBeginBattle()}
                className="min-h-[48px] flex-1 sm:flex-none sm:min-w-[240px] px-5 py-2.5 rounded-lg bg-[#E0A43E] text-[#090D12] text-xs sm:text-sm font-semibold hover:bg-[#EBBA61] active:scale-[0.98] transition-all"
              >
                {engagementMode === 'live_arena'
                  ? `Begin ${isSpace ? 'RTS Space Battle' : 'Ground Tactical Assault'}`
                  : 'Launch Phase 2: Tactical Command'}
              </button>
            </>
          )}

          {phase === 'engagement' && (
            <>
              <div className="min-w-0 space-y-0.5" data-testid="military-retreat-preview">
                <div className="font-mono-tabular text-[11px] text-[#94A3B8] truncate">
                  {session.unitDesignation} · {isSpace ? lore.allied.capitalShip : lore.allied.squadUnit}
                </div>
                <div className="text-[10px] text-[#CBD5E1] truncate">
                  {battleStakesBrief.objectiveLostLabel} · {battleStakesBrief.wingmanSurvivalNote}
                </div>
              </div>
              <button
                type="button"
                data-testid="military-retreat-btn"
                onClick={handleRetreat}
                className="min-h-[48px] px-4 py-2 rounded-lg border border-[#3B4D64] bg-[#131D2B] text-xs font-medium text-[#CBD5E1] hover:text-white inline-flex items-center gap-1.5 transition-colors shrink-0"
              >
                <Flag className="h-3.5 w-3.5" aria-hidden="true" />
                <span>
                  Retreat ·{' '}
                  {Math.min(
                    Math.max(0, characterState?.credits ?? Infinity),
                    computeMilitaryRetreatCost(resolvedRankTier)
                  )}{' '}
                  cr
                </span>
              </button>
            </>
          )}

          {phase === 'objective' && (
            <button
              type="button"
              data-testid="military-seal-objective-btn"
              onClick={handleSealObjective}
              className="w-full min-h-[48px] px-5 py-2.5 rounded-lg bg-[#E0A43E] text-[#090D12] text-sm font-semibold hover:bg-[#EBBA61] active:scale-[0.98] transition-all"
            >
              Seal Operation Log &amp; View Debrief
            </button>
          )}

          {phase === 'aar' && (
            <div className="w-full flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
              {conquestStage === 'orbital_blockade' &&
                session.outcome === 'victory' &&
                onProceedToConquestGround && (
                  <button
                    type="button"
                    data-testid="conquest-proceed-ground-btn"
                    onClick={() => {
                      playDatapadTone('hyperspace');
                      triggerDatapadHaptic('confirm');
                      onProceedToConquestGround();
                    }}
                    className="flex-1 min-h-[48px] px-5 py-2.5 rounded-lg bg-[#10B981] text-[#05140E] text-sm font-bold hover:bg-[#34D399] active:scale-[0.98] transition-all"
                  >
                    Launch Stage 2: XCOM 2 Invasion of {conquestPlanetName ?? 'Surface'} (+2 Orbital Strikes) →
                  </button>
                )}
              <button
                type="button"
                data-testid="military-aar-close-btn"
                onClick={onClose}
                className={`${
                  conquestStage === 'orbital_blockade' && session.outcome === 'victory'
                    ? 'sm:w-auto px-4 border border-[#2A3A4F] bg-[#101824] text-[#CBD5E1] hover:text-white'
                    : 'w-full bg-[#E0A43E] text-[#090D12] hover:bg-[#EBBA61]'
                } min-h-[48px] py-2.5 rounded-lg text-sm font-semibold active:scale-[0.98] transition-all`}
              >
                {conquestStage === 'orbital_blockade' && session.outcome === 'victory'
                  ? 'Hold Orbit & Return'
                  : 'Return to Duty'}
              </button>
            </div>
          )}
        </footer>
      </div>
    </div>
  );
};
