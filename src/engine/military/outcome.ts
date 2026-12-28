import { AGE_GATES } from '../ageAndRoleGates';
import { prependChronicle } from '../chronicle/entries';
import { clampInteger as clamp } from '../limits';
import { checkedOrder, settleFront } from '../frontlines';
import { makeUniqueChronicleId } from '../chronicleIds';
import { generateRandomCitizenName } from '../characterRandomizer';
import { getUnresolvedNpcMemories, recordNpcMemory } from '../npcMemory';
import { ensureGalacticTimelineState } from '../governance/timeline';
import { applyScaledStatMods } from '../statGrowth';
import { awardCampaignVictoryRibbon } from '../campaignRibbons';
import type {
  ActiveInjuryState,
  CampaignVictoryRibbonRecord,
  CharacterState,
  ChronicleEntry,
  GameCatalog,
  MilitaryBattleCommitResult,
  MilitaryBattleSession,
  MilitaryCombatState,
  MilitaryCommandScale,
  MilitaryDeploymentOption,
  MilitaryKiaMemorial,
  MilitaryMedalRecord,
  MilitaryTheater,
  SectorSiegeRecord,
} from '../types';
import {
  COMBAT_CATALOG,
  computeMilitaryDefeatRepairCost,
  computeMilitaryRetreatCost,
  createDefaultBattleStats,
  ensureMilitaryCombatState,
  formatYear,
} from './rules';
import type { RngFn } from './rules';
import { ensureMilitarySquadmates, supportOptions } from './squad';

function evaluateNewMedal(
  theater: MilitaryTheater,
  scale: MilitaryCommandScale,
  difficulty: MilitaryDeploymentOption['difficulty'],
  playerIntegrityPct: number,
  nextTheaterWins: number,
  existingMedals: MilitaryMedalRecord[],
  year: number,
  battleTitle: string
): MilitaryMedalRecord | null {
  const ownedIds = new Set(existingMedals.map((m) => m.id));
  const candidates = COMBAT_CATALOG.medals.filter((m) => m.theater === theater && !ownedIds.has(m.id));

  for (const medal of candidates) {
    const qualified =
      (medal.condition === 'first_win' && nextTheaterWins >= 1) ||
      (medal.condition === 'three_wins' && nextTheaterWins >= 3) ||
      (medal.condition === 'decisive_win' && playerIntegrityPct >= 0.75) ||
      (medal.condition === 'high_command_win' &&
        (scale === 'high_command' || difficulty === 'elite'));

    if (qualified) {
      return {
        id: medal.id,
        name: medal.name,
        theater: medal.theater,
        description: medal.description,
        awardedYear: year,
        battleTitle,
      };
    }
  }
  return null;
}

/**
 * Commits a completed Space or Ground battle session into CharacterState:
 * awards credits, promotion merit, stat growth, medals, galactic warfront shifts,
 * or combat injuries, and writes a unique chronicle record.
 */
export function applyMilitaryBattleOutcome(
  state: CharacterState,
  session: MilitaryBattleSession,
  catalog: GameCatalog,
  rng: RngFn = Math.random
): MilitaryBattleCommitResult {
  const outcome: Exclude<MilitaryBattleSession['outcome'], 'ongoing'> =
    session.outcome === 'ongoing' ? 'retreat' : session.outcome;

  if (state.age < AGE_GATES.FRONT_LINE_OP || !state.alive || state.prison) return { state, summary: {
    outcome, creditsDelta: 0, meritDelta: 0, repDelta: 0, repairCost: 0, warfrontNote: null, newMedal: null,
    injurySustained: null, headline: `Active duty is unavailable; frontline operations require Age ${AGE_GATES.FRONT_LINE_OP}+.`,
    battleStats: session.stats ?? createDefaultBattleStats(),
  }};
  const mc = ensureMilitaryCombatState(state.militaryCombat);
  const campaign = session.deployment.front && checkedOrder(state,catalog,session.deployment);
  if(mc.receipts?.includes(session.id) ||
     (session.deployment.front && (!campaign || session.wing !== session.deployment.front.wing ||
       session.theater !== session.deployment.theater || session.outcome==='ongoing'))) return { state,summary:{
    outcome,creditsDelta:0,meritDelta:0,repDelta:0,repairCost:0,warfrontNote:null,newMedal:null,
    injurySustained:null,headline:'Already in the service record',battleStats:session.stats
  }};
  const gState = ensureGalacticTimelineState(state, catalog);
  const isSurprise = Boolean(session.deployment.isSurpriseEngagement);
  const actionsSpent = isSurprise || state.sandboxRules?.unlimitedActions ? 0 : 1;
  const nextActionsRemaining = Math.max(0, state.actionsRemaining - actionsSpent);

  let creditsDelta = 0;
  let meritDelta = 0;
  let repDelta = 0;
  let repairCost = 0;
  let streakBonusCredits = 0;
  let forgedNpcSummary: string | null = null;
  let statMods: Partial<Record<'combat' | 'intellect' | 'charisma' | 'morale' | 'health', number>> = {};
  let warfrontNote: string | null = null;
  let newMedal: MilitaryMedalRecord | null = null;
  let earnedRibbon: CampaignVictoryRibbonRecord | null = null;
  let injurySustained: ActiveInjuryState | null = null;

  const rankTier = Math.max(1, session.rankTier ?? state.highestRankTier ?? 1);
  const battleStats = session.stats ?? createDefaultBattleStats();
  let nextActiveSieges: SectorSiegeRecord[] | undefined = state.activeSieges;
  const nextPower = { ...gState.factionPowerBalance };
  const nextPlanetOverrides = { ...(gState.planetControlOverrides ?? {}) };
  let nextStability = gState.galacticStability;

  let nextMilitary: MilitaryCombatState = {
    ...mc,
    deploymentsUsedThisYear: isSurprise ? mc.deploymentsUsedThisYear : mc.deploymentsUsedThisYear + 1,
    lastSurpriseYear: isSurprise ? state.currentYear : mc.lastSurpriseYear,
    totalDamageDealt: mc.totalDamageDealt + battleStats.damageDealt,
    totalDamageTaken: mc.totalDamageTaken + battleStats.damageTaken,
    totalCountersLanded: mc.totalCountersLanded + battleStats.countersLanded,
    totalRoundsFought: mc.totalRoundsFought + battleStats.roundsFought,
    criticalHitsLanded: mc.criticalHitsLanded + battleStats.criticalHitsLanded,
    highestSingleHit: Math.max(mc.highestSingleHit, battleStats.highestSingleHit),
  };

  if (outcome === 'victory') {
    const surpriseBonusMult = isSurprise ? 1.25 : 1.0;
    const objectiveSalvageMult = session.objectiveId === 'salvage_intel' ? 1.25 : 1.0;
    const nextStreak = mc.currentStreak + 1;
    const streakSteps = Math.min(3, Math.max(0, nextStreak - 1));
    const baseCredits = Math.round(session.deployment.rewardCredits * surpriseBonusMult * objectiveSalvageMult);
    streakBonusCredits = streakSteps > 0 ? Math.round(baseCredits * streakSteps * 0.15) : 0;
    creditsDelta = baseCredits + streakBonusCredits;
    meritDelta =
      Math.round(session.deployment.rewardMerit * surpriseBonusMult) +
      (nextStreak >= 3 ? 1 : 0) +
      (session.objectiveId === 'secure_primary' ? 2 : 0);
    repDelta = Math.round(
      session.deployment.rewardRep *
        surpriseBonusMult *
        (session.objectiveId === 'secure_primary' ? 1.2 : 1.0)
    );
    statMods =
      session.theater === 'space'
        ? {
            intellect: 3,
            combat: 2,
            charisma: 2,
            morale: 5,
            ...(session.objectiveId === 'protect_squad' ? { health: 6 } : {}),
          }
        : {
            combat: 3,
            intellect: 2,
            charisma: 2,
            morale: 5,
            ...(session.objectiveId === 'protect_squad' ? { health: 6 } : {}),
          };

    const nextSpaceWins = mc.spaceWins + (session.theater === 'space' ? 1 : 0);
    const nextGroundWins = mc.groundWins + (session.theater === 'ground' ? 1 : 0);
    const playerPct = session.playerIntegrity / Math.max(1, session.playerMaxIntegrity);

    newMedal = evaluateNewMedal(
      session.theater,
      session.scale,
      session.deployment.difficulty,
      playerPct,
      session.theater === 'space' ? nextSpaceWins : nextGroundWins,
      mc.medals,
      state.currentYear,
      session.deployment.title
    );

    const ribbonRes = awardCampaignVictoryRibbon(mc.campaignRibbons, {
      sectorName: session.deployment.locationName,
      planetId: session.deployment.targetPlanetId,
      theater: session.theater,
      battleTitle: session.deployment.title,
      enemyCommander: session.deployment.enemyForceName,
      yearEarned: state.currentYear,
      ageEarned: state.age,
      decisive: playerPct >= 0.75,
    });
    earnedRibbon = ribbonRes.awarded;

    nextMilitary = {
      ...nextMilitary,
      battlesWon: mc.battlesWon + 1,
      spaceWins: nextSpaceWins,
      groundWins: nextGroundWins,
      currentStreak: nextStreak,
      bestStreak: Math.max(mc.bestStreak, nextStreak),
      medals: newMedal ? [newMedal, ...mc.medals] : mc.medals,
      campaignRibbons: ribbonRes.ribbons,
    };

    // Galactic warfront shift: push active sieges, boost faction hegemony, and capture border worlds on Elite wins
    const hegemonyGain = session.deployment.hegemonyShift;
    nextPower[state.factionId] = clamp((nextPower[state.factionId] ?? 50) + hegemonyGain, 5, 100);
    nextStability = clamp(nextStability + 2, 0, 100);

    if (Array.isArray(state.activeSieges) && state.activeSieges.length > 0) {
      let shiftedPlanet: string | null = null;
      nextActiveSieges = state.activeSieges.map((s) => {
        if (
          !shiftedPlanet &&
          (campaign
            ? s.planetId === session.deployment.targetPlanetId &&
              (s.defenderFactionId === state.factionId || s.attackerFactionId === state.factionId)
            : s.planetId === session.deployment.targetPlanetId ||
            s.defenderFactionId === state.factionId ||
            s.attackerFactionId === state.factionId)
        ) {
          shiftedPlanet = s.planetName;
          const delta =
            s.defenderFactionId === state.factionId
              ? -session.deployment.warfrontShift
              : session.deployment.warfrontShift;
          return {
            ...s,
            warfrontProgress: clamp(s.warfrontProgress + delta, 5, 95),
          };
        }
        return s;
      });
      if (shiftedPlanet) {
        warfrontNote = `Shifted ${shiftedPlanet} warfront by ${session.deployment.warfrontShift}% and +${hegemonyGain}% Faction Hegemony.`;
      }
    }

    // Elite victories on non-allied worlds flip sector control live on the Galaxy Holomap
    if (
      !warfrontNote && !campaign && state.sandboxRules?.history !== 'fixed' &&
      session.deployment.difficulty === 'elite' &&
      session.deployment.targetPlanetId
    ) {
      const targetPlanet = catalog.planets.find((p) => p.id === session.deployment.targetPlanetId);
      const currentOwner =
        nextPlanetOverrides[session.deployment.targetPlanetId] ??
        targetPlanet?.controlling_faction_by_era?.[state.eraId];
      if (targetPlanet && currentOwner && currentOwner !== state.factionId) {
        nextPlanetOverrides[targetPlanet.id] = state.factionId;
        warfrontNote = `Secured ${targetPlanet.name} for your faction on the Galaxy Map (+${hegemonyGain}% Hegemony).`;
      }
    }

    if (!warfrontNote) {
      warfrontNote = `Boosted Faction Hegemony +${hegemonyGain}% and Galactic Stability +2.`;
    }
  } else if (outcome === 'defeat') {
    const rawRepairCost = computeMilitaryDefeatRepairCost(session.deployment.difficulty, rankTier);
    const salvageOffset = session.objectiveId === 'salvage_intel' ? 140 : 0;
    repairCost = Math.max(0, Math.min(Math.max(0, state.credits), rawRepairCost) - salvageOffset);
    creditsDelta = -repairCost;
    meritDelta = -5;
    repDelta = session.objectiveId === 'secure_primary' ? -4 : -5;
    statMods = {
      combat: 1,
      morale: -9,
      health: session.objectiveId === 'protect_squad' ? -3 : -8,
    };

    nextMilitary = {
      ...nextMilitary,
      battlesLost: mc.battlesLost + 1,
      currentStreak: 0,
    };

    nextPower[state.factionId] = clamp((nextPower[state.factionId] ?? 50) - 2, 5, 100);
    warfrontNote = 'Enemy forces seized local initiative (-2% Faction Hegemony).';

    // Bounded combat injury check (only if not already injured)
    const medbayReduction = session.shipBayBuffs?.medbayTier === 3 ? 0.12 : session.shipBayBuffs?.medbayTier === 2 ? 0.05 : 0;
    const baseInjuryChance = Math.max(0.08, (session.deployment.difficulty === 'elite' ? 0.5 : 0.35) - medbayReduction);
    const injuryChance = session.objectiveId === 'protect_squad' ? baseInjuryChance * 0.5 : baseInjuryChance;
    if (!state.activeInjury && rng() < injuryChance) {
      const pool = COMBAT_CATALOG.injuries[session.theater];
      const chosen = pool[Math.floor(rng() * pool.length)] ?? pool[0];
      if (chosen) {
        injurySustained = {
          id: `inj_mil_${session.theater}_${state.currentYear}`,
          name: chosen.name,
          severity: chosen.severity,
          sustainedYear: state.currentYear,
          healthPenalty: chosen.healthPenalty,
          combatPenalty: chosen.combatPenalty,
          description: chosen.description,
        };
      }
    }
  } else {
    // Tactical Retreat — preserves life & avoids combat injury, but incurs extraction & refuel costs
    const rawRetreatCost = computeMilitaryRetreatCost(rankTier);
    const salvageOffset = session.objectiveId === 'salvage_intel' ? 140 : 0;
    repairCost = Math.max(0, Math.min(Math.max(0, state.credits), rawRetreatCost) - salvageOffset);
    creditsDelta = -repairCost;
    meritDelta = -2;
    repDelta = session.objectiveId === 'secure_primary' ? -2 : -3;
    statMods = {
      morale: -3,
      ...(session.objectiveId === 'protect_squad' ? { health: 4 } : {}),
    };

    nextMilitary = {
      ...nextMilitary,
      battlesRetreated: mc.battlesRetreated + 1,
      currentStreak: 0,
    };
    warfrontNote = 'Orderly extraction preserved unit survival without combat casualties.';
  }

  const scaled = applyScaledStatMods(state, statMods);
  const nextCredits = Math.max(0, state.credits + creditsDelta);
  const nextMerit = clamp((state.promotionMerit ?? 0) + meritDelta, 0, 100);
  const nextRep = {
    ...state.factionRep,
    [state.factionId]: clamp((state.factionRep[state.factionId] ?? 0) + repDelta, -100, 100),
  };

  let stateWithNpcMemory: CharacterState = state;
  const unresolvedCount = getUnresolvedNpcMemories(state).length;
  if (unresolvedCount < 10 && (outcome === 'defeat' || (outcome === 'victory' && session.deployment.difficulty === 'elite'))) {
    const npcName = generateRandomCitizenName(undefined, rng, {
      factionId: state.factionId,
      eraId: state.eraId,
      style: 'species_era',
    });
    const isRival = outcome === 'defeat';
    const role = isRival
      ? session.theater === 'space'
        ? `${session.deployment.enemyFactionName} Flotilla Commander`
        : `${session.deployment.enemyFactionName} Assault Commander`
      : session.theater === 'space'
        ? 'Veteran Squadron Wingman'
        : 'Frontline Shock Sergeant';
    const summary = isRival
      ? `Outmaneuvered your command during ${session.deployment.title} at ${session.deployment.locationName}.`
      : `Held the line beside you during ${session.deployment.title} at ${session.deployment.locationName}.`;
    stateWithNpcMemory = recordNpcMemory(state, {
      npcName,
      role,
      factionId: state.factionId,
      planetId: session.deployment.targetPlanetId ?? state.currentPlanetId,
      kind: isRival ? 'rivalry' : 'alliance',
      intensity: isRival ? 84 : 74,
      originAge: state.age,
      originYear: state.currentYear,
      summary,
      minWaitYears: 4,
      arcStage: 1,
    });
    forgedNpcSummary = isRival
      ? `Sworn battlefield rivalry with ${npcName} (${role}) — expect a reckoning in future years.`
      : `Forged a wartime bond with ${npcName} (${role}) — they will remember your command.`;
  }

  const theaterTag = session.theater === 'space' ? 'Space Combat' : 'Ground Combat';
  const headline =
    outcome === 'victory'
      ? `${theaterTag} Victory — ${session.deployment.title}`
      : outcome === 'defeat'
        ? `${theaterTag} Defeat — ${session.deployment.title}`
        : `${theaterTag} Tactical Retreat — ${session.deployment.title}`;

  const bodyParts = [
    `[${theaterTag} · ${session.deployment.locationName} · ${formatYear(state.currentYear)}]`,
    `Engaged ${session.deployment.enemyForceName} (${session.deployment.enemyFactionName}) over ${session.round} round${session.round === 1 ? '' : 's'} (${battleStats.damageDealt} dmg dealt, ${battleStats.countersLanded} counters, ${battleStats.criticalHitsLanded} crits).`,
  ];
  if (creditsDelta > 0) {
    bodyParts.push(
      streakBonusCredits > 0
        ? `+${creditsDelta.toLocaleString()} cr combat stipend (includes +${streakBonusCredits.toLocaleString()} cr win-streak salvage).`
        : `+${creditsDelta.toLocaleString()} cr combat stipend.`
    );
  } else if (repairCost > 0) {
    bodyParts.push(
      outcome === 'defeat'
        ? `-${repairCost.toLocaleString()} cr emergency hull & medevac repairs.`
        : `-${repairCost.toLocaleString()} cr tactical extraction & refuel cost.`
    );
  }
  if (meritDelta !== 0) bodyParts.push(`${meritDelta > 0 ? '+' : ''}${meritDelta} Duty Merit.`);
  if (warfrontNote) bodyParts.push(warfrontNote);
  if (newMedal) bodyParts.push(`Awarded ${newMedal.name}!`);
  if (earnedRibbon) bodyParts.push(`Earned ${earnedRibbon.title}.`);
  if (injurySustained) bodyParts.push(`Sustained ${injurySustained.name} — seek Bacta therapy.`);
  if (forgedNpcSummary) bodyParts.push(forgedNpcSummary);
  nextMilitary.receipts = [session.id, ...(mc.receipts ?? [])].slice(0, 40);
  const squadSnapshot = ensureMilitarySquadmates(state);
  const partner = supportOptions(state).find((v) => v.id === session.wing);
  if (partner && partner.rest === 0 && partner.status !== 'kia') {
    const wounded = outcome === 'defeat';
    const tours = partner.tours + 1;
    const lastPost = session.deployment.locationName;
    const isKia =
      wounded &&
      session.deployment.difficulty === 'elite' &&
      session.objectiveId !== 'protect_squad' &&
      rng() < 0.14;
    const trustDelta =
      (outcome === 'victory' ? 6 : outcome === 'retreat' ? 2 : -4) +
      (session.objectiveId === 'protect_squad' ? 10 : 0);
    const stabilizedByMedbay =
      wounded && session.objectiveId === 'protect_squad' && session.shipBayBuffs?.medbayTier === 3;
    const readyYear = state.currentYear + (wounded && !stabilizedByMedbay ? 1 : 0);

    nextMilitary.wingRecord = {
      ...mc.wingRecord,
      [partner.id]: {
        tours,
        lastPost,
        readyYear,
      },
    };
    nextMilitary.squadmates = squadSnapshot.map((sq) =>
      sq.id === partner.id
        ? {
            ...sq,
            tours,
            lastPost,
            readyYear,
            trust: clamp(sq.trust + trustDelta, 0, 100),
            status: isKia ? 'kia' : wounded && !stabilizedByMedbay ? 'wounded' : 'ready',
            ...(isKia ? { kiaYear: state.currentYear, kiaLocation: lastPost } : {}),
          }
        : sq
    );

    if (isKia) {
      const memorial: MilitaryKiaMemorial = {
        squadmateId: partner.id,
        name: partner.name,
        species: partner.species,
        role: partner.role,
        toursCompleted: tours,
        year: state.currentYear,
        locationName: lastPost,
        battleTitle: session.deployment.title,
      };
      nextMilitary.kiaMemorials = [memorial, ...(mc.kiaMemorials ?? [])].slice(0, 20);
      bodyParts.push(
        `${partner.name} fell in action at ${lastPost} after ${tours} tour${tours === 1 ? '' : 's'} — remembered on the Squad Memorial Wall.`
      );
    } else {
      bodyParts.push(
        partner.name +
          ' · ' +
          lastPost +
          ' · ' +
          tours +
          ' deployments. ' +
          (campaign && wounded && session.objectiveId !== 'protect_squad'
            ? 'Contact lost during extraction.'
            : wounded
            ? stabilizedByMedbay
              ? 'Stabilized in Tier-3 Bacta Med-Bay.'
              : 'Wounded. Returns next year.'
            : outcome === 'retreat'
              ? 'Extracted alive. Objective lost.'
              : 'Returned to duty.')
      );
    }
  } else {
    nextMilitary.squadmates = squadSnapshot;
  }

  const entry: ChronicleEntry = {
    id: makeUniqueChronicleId(`chron_mil_${session.theater}`, state.currentYear, state.chronicle),
    year: state.currentYear,
    age: state.age,
    type: outcome === 'victory' ? 'career' : 'warning',
    title: headline,
    body: bodyParts.join(' '),
  };

  const nextState: CharacterState = {
    ...stateWithNpcMemory,
    actionsRemaining: nextActionsRemaining,
    credits: nextCredits,
    peakCredits: Math.max(state.peakCredits, nextCredits),
    promotionMerit: nextMerit,
    factionRep: nextRep,
    stats: scaled.stats,
    statProgress: scaled.statProgress,
    activeSieges: nextActiveSieges,
    activeInjury: injurySustained ?? state.activeInjury ?? null,
    galacticState: {
      ...gState,
      galacticStability: nextStability,
      factionPowerBalance: nextPower,
      planetControlOverrides: nextPlanetOverrides,
    },
    militaryCombat: nextMilitary,
    chronicle: prependChronicle(entry, state.chronicle),
  };

  return {
    state: campaign ? settleFront(state,nextState,catalog,session,campaign,repairCost) : nextState,
    summary: {
      outcome,
      creditsDelta,
      meritDelta,
      repDelta,
      warfrontNote,
      newMedal,
      earnedRibbon,
      injurySustained,
      headline,
      battleStats,
      repairCost,
      streakBonusCredits,
      forgedNpcSummary,
    },
  };
}
