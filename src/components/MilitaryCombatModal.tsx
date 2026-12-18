import React, { useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Award,
  BarChart3,
  FastForward,
  Flag,
  Rocket,
  Swords,
} from 'lucide-react';
import { autoResolveMilitaryBattle } from '../engine/combatInteractive';
import { getEraCombatLore } from '../engine/eraLoreProfile';
import { getActiveModularShipBonuses } from '../engine/frontier';
import {
  getCommandScaleLabel, pickSupport, supportOptions, computeMilitaryRetreatCost,
  retreatFromMilitaryBattle,
} from '../engine/militaryCombat';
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
  MilitaryBattleCommitSummary,
  MilitaryBattleSession,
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
import { CombatMapBriefingCard } from './CombatMapBriefingCard';
import { SpaceRtsArena } from './minigames/SpaceRtsArena';
import { XcomSquadArena } from './minigames/XcomSquadArena';

interface MilitaryCombatModalProps {
  initialSession: MilitaryBattleSession;
  characterState?: CharacterState;
  eraId?: string;
  factionId?: string;
  conquestStage?: 'orbital_blockade' | 'ground_assault' | null;
  conquestPlanetName?: string | null;
  onFinishBattle: (
    finalSession: MilitaryBattleSession,
    lootDrops?: CombatLootDrop[]
  ) => MilitaryBattleCommitSummary;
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

export const MilitaryCombatModal: React.FC<MilitaryCombatModalProps> = ({
  initialSession,
  characterState,
  eraId,
  factionId,
  conquestStage = null,
  conquestPlanetName = null,
  onFinishBattle,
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

  const [phase, setPhase] = useState<'briefing' | 'playing' | 'aar'>('briefing');
  const [spaceInitialSpeed, setSpaceInitialSpeed] = useState<SpaceRtsSpeedMultiplier>(0.5);
  const [spaceStartPaused, setSpaceStartPaused] = useState<boolean>(true);
  const [spaceAutoPauseAlerts, setSpaceAutoPauseAlerts] = useState<boolean>(true);
  const [session, setSession] = useState<MilitaryBattleSession>(initialSession);
  const [commitSummary, setCommitSummary] = useState<MilitaryBattleCommitSummary | null>(null);
  const [xcomLiveState, setXcomLiveState] = useState<XcomSquadState | null>(null);
  const [rtsLiveState, setRtsLiveState] = useState<SpaceRtsState | null>(null);
  const [quickPlaySignal, setQuickPlaySignal] = useState(0);
  const [lootDrops, setLootDrops] = useState<CombatLootDrop[]>([]);

  const sessionRef = useRef(session);
  sessionRef.current = session;

  const isSpace = session.theater === 'space';
  const scaleLabel = getCommandScaleLabel(session.scale, session.theater);
  const resolvedRankTier =
    session.rankTier ??
    (session.scale === 'high_command' ? 14 : session.scale === 'officer' ? 7 : 2);
  const groundSummary = useMemo(
    () => (xcomLiveState ? getGroundForceSummary(xcomLiveState) : null),
    [xcomLiveState]
  );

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
    if (isSpace) {
      setSelectedMapId((prev) => rerollSpaceCombatMap(prev).id);
    } else {
      setSelectedMapId((prev) => rerollGroundCombatMap(prev).id);
    }
  };

  const committed=useRef(false);
  const finalizeSession = (finalSession: MilitaryBattleSession) => {
    if(committed.current) return;
    committed.current=true;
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
    if (finalSession.outcome === 'victory') {
      playEraCombatSfx('loot_drop', eraId ?? 'clone_wars');
    } else {
      playDatapadTone('alert');
    }
  };

  const handleBeginBattle = () => {
    playDatapadTone('hyperspace');
    setPhase('playing');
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

    setSession(finalSession);
    finalizeSession(finalSession);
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

    setSession(finalSession);
    finalizeSession(finalSession);
  };

  const handleQuickAutoResolve = () => {
    const cur = sessionRef.current;
    if (cur.outcome !== 'ongoing') return;
    playDatapadTone('hyperspace');
    if (phase === 'playing') {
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
    setSession(retreated);
    finalizeSession(retreated);
  };

  const battleStats = commitSummary?.battleStats ?? session.stats;
  const counterRatePct =
    battleStats.countersAttempted > 0
      ? Math.round((battleStats.countersLanded / battleStats.countersAttempted) * 100)
      : 0;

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
        <header className="cinema-header-klaxon shrink-0 border-b border-[#1C2736] bg-[#0C1320] px-3.5 py-2.5 sm:px-5 overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="min-w-0">
              <div className="font-mono-tabular text-[11px] text-[#94A3B8] flex flex-wrap items-center gap-x-2">
                <span className={isSpace ? 'text-[#38BDF8] font-semibold' : 'text-[#4EBA87] font-semibold'}>
                  {isSpace ? 'Space Fleet RTS Command' : 'Ground Tactical Assault'}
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
              {phase !== 'aar' && session.outcome === 'ongoing' && (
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
                  ? `Resolved`
                  : phase === 'playing' && isSpace && rtsLiveState
                    ? `${Math.floor(rtsLiveState.elapsed)}s${rtsLiveState.paused ? ' · PAUSED' : ''}`
                    : phase === 'playing' && !isSpace && xcomLiveState
                      ? `Turn ${xcomLiveState.turnNumber}`
                      : `Briefing`}
              </div>
            </div>
          </div>
        </header>

        {/* Scrollable Full-Viewport Theater Body */}
        <div className="flex-1 min-h-0 overflow-y-auto overscroll-y-contain touch-pan-y px-3.5 py-3 sm:px-5 space-y-3">
          {phase === 'briefing' && (
            <div data-testid="military-combat-briefing" className="max-w-3xl mx-auto space-y-4 py-2">
              <div className="rounded-xl border border-[#2C3B4F] bg-[#101824] overflow-hidden">
                <AnimatedEventScene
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
                        {lore.eraLabel} · {scaleLabel} · {session.deployment.locationName}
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
                      {session.deployment.enemyFactionName} · {session.deployment.difficulty.toUpperCase()}
                    </div>
                  </div>
                </div>
              </div>
              </div>

              {characterState && <fieldset className="rounded-xl bg-[#101d2e] p-3 border border-slate-700">
                <legend className="px-2 font-semibold text-amber-200">{isSpace?'Wingmate':'Fireteam lead'} · Optional</legend>
                <div className="grid sm:grid-cols-3 gap-2">
                  {supportOptions(characterState).map(v=><button type="button" key={v.id}
                    data-testid={'support-'+v.id} aria-pressed={session.wing===v.id} disabled={v.rest>0}
                    className="text-left rounded-lg p-3 text-xs border border-slate-600 aria-pressed:border-amber-300 aria-pressed:bg-[#362916] disabled:opacity-60"
                    onClick={()=>setSession(session.wing===v.id ? initialSession : pickSupport(characterState,initialSession,v.id))}>
                    <b className="block text-sm">{v.name} · {v.role}</b>
                    <span className="block">{v.species} · {v.tours} tours {v.post?'· '+v.post:''}</span>
                    <span className="text-sky-200">{v.rest?'Wounded · return in '+v.rest+' yr':'+'+v.attack+' attack · +'+v.defense+' defense'}</span>
                  </button>)}
                </div>
                <p className="mt-2 text-xs text-slate-300">Trust and tours improve support. Defeat costs a year of recovery. Retreat saves your crew but loses the objective.</p>
              </fieldset>}
              <CombatMapBriefingCard
                theater={isSpace ? 'space' : 'ground'}
                spaceMap={activeSpaceMap}
                groundMap={activeGroundMap}
                onReroll={handleRerollMap}
                testIdPrefix="military-combat-map"
              />

              {isSpace && (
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

                  {acePerkBonuses &&
                    (acePerkBonuses.activePerkNames.length > 0 ||
                      acePerkBonuses.damagePct > 0 ||
                      acePerkBonuses.shieldCapacityPct > 0) &&
                    (() => {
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

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-1 text-[11px] text-[#CBD5E1]">
                    <div className="rounded-lg border border-[#1E2E42] bg-[#0E1724] p-2">
                      <strong className="text-[#7DD3FC]">1. Orient in Pause</strong>
                      <p className="text-[#94A3B8] mt-0.5">
                        Blue ships on the left are yours; Red ships on the right are enemy. Queue moves before hitting Resume.
                      </p>
                    </div>
                    <div className="rounded-lg border border-[#1E2E42] bg-[#0E1724] p-2">
                      <strong className="text-[#FDE68A]">2. Break Hardpoints</strong>
                      <p className="text-[#94A3B8] mt-0.5">
                        Tap <strong>Shield Generator</strong> first so Bombers &amp; Torpedo Runs tear through enemy armor.
                      </p>
                    </div>
                    <div className="rounded-lg border border-[#1E2E42] bg-[#0E1724] p-2">
                      <strong className="text-[#86EFAC]">3. Watch Warnings</strong>
                      <p className="text-[#94A3B8] mt-0.5">
                        Orange rings warn 3s before enemy broadsides or drops. Use <strong>Shield Overcharge</strong> or <strong>Ion Overload</strong>!
                      </p>
                    </div>
                  </div>
                </div>
              )}

              {!isSpace && (
                <div className="rounded-xl border border-[#1E2C3E] bg-[#0F1622] p-3.5 text-xs text-[#9FB0C3] space-y-1.5">
                  <div className="font-semibold text-white">
                    XCOM 2 Tactical Ground Assault — Cover, Flanking &amp; Overwatch
                  </div>
                  <p className="leading-relaxed">
                    Command your {lore.allied.squadUnit} fireteam on an 8×6 tactical cover grid with 2-AP turns. Tap Blue (1 AP) or Gold (2 AP Dash) tiles to take Half (+20%) or Full (+40%) cover, flank exposed {lore.enemy.squadUnit} for +45% Crit, set Overwatch reaction cones, shatter cover with Thermal Detonators, or call in a {lore.allied.starfighter} Orbital Air Strike!
                  </p>
                </div>
              )}
            </div>
          )}

          {phase === 'playing' && isSpace && (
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

          {phase === 'playing' && !isSpace && (
            <div data-testid="military-combat-arena" className="space-y-2.5 max-w-4xl mx-auto">
              {/* Ground Assault High-Command Echelon & Enemy Garrison Summary Strip */}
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

          {phase === 'aar' && commitSummary && (
            <div data-testid="military-combat-aar" className="max-w-3xl mx-auto space-y-4 py-2">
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
                  <div className="text-sm font-semibold text-[#86EFAC] mt-0.5">
                    +{commitSummary.creditsDelta.toLocaleString()} cr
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
                      {isSpace ? 'Hardpoints Destroyed' : 'Tactical Counters'}
                    </div>
                    <div className="text-sm font-semibold text-[#7DD3FC] mt-0.5">
                      {counterRatePct}% ({battleStats.countersLanded}/{battleStats.countersAttempted})
                    </div>
                  </div>
                  <div className="rounded-lg border border-[#1A2636] bg-[#101824] px-3 py-2">
                    <div className="text-[10px] text-[#64748B]">
                      {isSpace ? 'Targets Neutralized' : 'Critical Hits'}
                    </div>
                    <div className="text-sm font-semibold text-[#E0A43E] mt-0.5">
                      {battleStats.criticalHitsLanded} Landed · {battleStats.criticalHitsTaken} Lost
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
          {phase === 'briefing' && (
            <>
              <button
                type="button"
                onClick={onClose}
                className="min-h-[44px] px-4 py-2 rounded-lg border border-[#243449] bg-[#101824] text-xs font-medium text-[#CBD5E1] hover:text-white transition-colors"
              >
                Cancel
              </button>
              <button
                type="button"
                data-testid="military-begin-battle-btn"
                onClick={handleBeginBattle}
                className="min-h-[44px] flex-1 sm:flex-none sm:min-w-[220px] px-5 py-2.5 rounded-lg bg-[#E0A43E] text-[#090D12] text-xs sm:text-sm font-semibold hover:bg-[#EBBA61] active:scale-[0.98] transition-all"
              >
                Begin {isSpace ? 'RTS Space Battle' : 'Ground Tactical Assault'}
              </button>
            </>
          )}

          {phase === 'playing' && (
            <>
              <span className="font-mono-tabular text-[11px] text-[#94A3B8] truncate">
                {session.unitDesignation} · {isSpace ? lore.allied.capitalShip : lore.allied.squadUnit}
              </span>
              <button
                type="button"
                data-testid="military-retreat-btn"
                onClick={handleRetreat}
                className="min-h-[42px] px-4 py-2 rounded-lg border border-[#3B4D64] bg-[#131D2B] text-xs font-medium text-[#CBD5E1] hover:text-white inline-flex items-center gap-1.5 transition-colors"
              >
                <Flag className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Retreat · {Math.min(Math.max(0,characterState?.credits??Infinity),computeMilitaryRetreatCost(resolvedRankTier))} cr</span>
              </button>
            </>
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
                      onProceedToConquestGround();
                    }}
                    className="flex-1 min-h-[46px] px-5 py-2.5 rounded-lg bg-[#10B981] text-[#05140E] text-sm font-bold hover:bg-[#34D399] active:scale-[0.98] transition-all"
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
                } min-h-[44px] py-2.5 rounded-lg text-sm font-semibold active:scale-[0.98] transition-all`}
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
