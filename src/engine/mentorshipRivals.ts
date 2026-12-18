import mentorshipRivalsJson from '../data/mentorship_rivals.json';
import { scaleRewardByMultiplier, spendActionPoint } from './actionPoints';
import { makeMonotonicChronicleId } from './chronicleIds';
import { getEraAccurateMasterCandidates } from './sandboxFeatures';
import { ensureMentorshipState } from './sandboxFeatures';
import { applyScaledStatMods, enforceAttributeHardCaps } from './statGrowth';
import type {
  ApprenticeDoctrineDef,
  ApprenticeDoctrineId,
  ApprenticeMissionDef,
  CharacterState,
  ChronicleEntry,
  MasterTrialDef,
  RivalChapterDef,
  RivalRecord,
} from './types';

interface MentorshipRivalsCatalog {
  masterTrials: MasterTrialDef[];
  apprenticeDoctrines: ApprenticeDoctrineDef[];
  apprenticeMissions: ApprenticeMissionDef[];
  rivalChapters: RivalChapterDef[];
}

const CATALOG = mentorshipRivalsJson as MentorshipRivalsCatalog;

export const MASTER_TRIALS: MasterTrialDef[] = CATALOG.masterTrials;
export const APPRENTICE_DOCTRINES: ApprenticeDoctrineDef[] = CATALOG.apprenticeDoctrines;
export const APPRENTICE_MISSIONS: ApprenticeMissionDef[] = CATALOG.apprenticeMissions;
export const RIVAL_CHAPTERS: RivalChapterDef[] = CATALOG.rivalChapters;

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, Math.round(v)));
}

function appendMentorshipChronicle(
  state: CharacterState,
  prefix: string,
  title: string,
  body: string,
  type: ChronicleEntry['type'] = 'life'
): ChronicleEntry[] {
  const entry: ChronicleEntry = {
    id: makeMonotonicChronicleId(prefix, state.currentYear, state.age, state.chronicle.length + 1),
    year: state.currentYear,
    age: state.age,
    type,
    title,
    body,
  };
  return [entry, ...(state.chronicle ?? [])].slice(0, 150);
}

export function getNextMasterTrial(state: CharacterState): MasterTrialDef | null {
  const m = ensureMentorshipState(state);
  if (!m.activeMaster) return null;
  const stage = m.masterStage ?? 0;
  if (stage >= 4) return null;
  return MASTER_TRIALS.find((t) => t.stage === stage + 1) ?? null;
}

export function attemptMasterTrialStage(
  state: CharacterState
): { state: CharacterState; success: boolean; message: string } {
  if (!state.alive) return { state, success: false, message: 'Character is deceased.' };
  if (state.prison) return { state, success: false, message: 'Unavailable while detained.' };
  const apPrecheck = spendActionPoint(state, 'mentorship:master_trial');
  if (!apPrecheck.allowed) {
    return { state, success: false, message: apPrecheck.message };
  }

  const m = ensureMentorshipState(state);
  const master = m.activeMaster;
  if (!master) return { state, success: false, message: 'Seek a Master before attempting trials.' };

  const trial = getNextMasterTrial(state);
  if (!trial) {
    return { state, success: false, message: 'All four Master Trials are already completed.' };
  }
  if (master.bond < trial.bondRequired) {
    return {
      state,
      success: false,
      message: `${trial.title} requires ${trial.bondRequired} Bond with ${master.name} (currently ${master.bond}).`,
    };
  }
  if (state.credits < trial.costCredits) {
    return {
      state,
      success: false,
      message: `Trial supplies require ${trial.costCredits.toLocaleString()} cr.`,
    };
  }

  const candidate = getEraAccurateMasterCandidates(state.eraId).find((c) => c.id === master.id);
  const finalBreakthroughCap = trial.stage === 4 && !master.breakthroughUnlocked ? (candidate?.capBreakthrough ?? 6) : 0;

  const nextCapBreakthroughs = { ...(m.capBreakthroughs ?? {}) };
  if (finalBreakthroughCap > 0) {
    nextCapBreakthroughs[master.specialty] =
      (nextCapBreakthroughs[master.specialty] ?? 0) + finalBreakthroughCap;
  }

  const nextUnlockedManeuvers = Array.from(
    new Set([...(m.unlockedManeuvers ?? []), trial.signatureAbilityLabel])
  );
  const nextCompletedMasters =
    trial.stage === 4
      ? Array.from(new Set([...m.completedMasterIds, master.id]))
      : m.completedMasterIds;

  const updatedMaster = {
    ...master,
    bond: clamp(master.bond + 6, 0, 100),
    breakthroughUnlocked: master.breakthroughUnlocked || trial.stage === 4,
    capBonusGranted:
      finalBreakthroughCap > 0 ? finalBreakthroughCap : master.capBonusGranted,
  };

  const baseStateWithCaps: CharacterState = {
    ...state,
    mentorship: {
      ...m,
      activeMaster: updatedMaster,
      completedMasterIds: nextCompletedMasters,
      capBreakthroughs: nextCapBreakthroughs,
      masterStage: trial.stage,
      unlockedManeuvers: nextUnlockedManeuvers,
    },
  };

  const scaled = applyScaledStatMods(baseStateWithCaps, {
    [master.specialty]: trial.statReward,
    morale: 4,
  });

  const headline = `${trial.title} Passed (${master.name})`;
  const body = `Completed ${trial.title} under ${master.name}. Unlocked "${trial.signatureAbilityLabel}" (+${trial.statReward} ${master.specialty}, +${trial.meritReward} Merit).`;

  return {
    success: true,
    message: `${headline} — unlocked ${trial.signatureAbilityLabel}!`,
    state: enforceAttributeHardCaps({
      ...baseStateWithCaps,
      credits: state.credits - trial.costCredits,
      actionsRemaining: apPrecheck.state.actionsRemaining,
      annualApLedger: apPrecheck.state.annualApLedger,
      promotionMerit: clamp((state.promotionMerit ?? 0) + scaleRewardByMultiplier(trial.meritReward, apPrecheck.multiplier), 0, 100),
      stats: scaled.stats,
      forceLevel: scaled.forceLevel,
      statProgress: scaled.statProgress,
      chronicle: appendMentorshipChronicle(
        state,
        'master_trial',
        headline,
        body,
        trial.stage === 4 ? 'milestone' : 'life'
      ),
    }),
  };
}

export function setApprenticeDoctrine(
  state: CharacterState,
  doctrineId: ApprenticeDoctrineId
): { state: CharacterState; success: boolean; message: string } {
  const m = ensureMentorshipState(state);
  const doc = APPRENTICE_DOCTRINES.find((d) => d.id === doctrineId);
  if (!doc) return { state, success: false, message: 'Unknown apprentice doctrine.' };
  return {
    success: true,
    message: `Apprentice training doctrine set to ${doc.name}.`,
    state: {
      ...state,
      mentorship: {
        ...m,
        apprenticeDoctrine: doctrineId,
      },
    },
  };
}

export function dispatchApprenticeJointMission(
  state: CharacterState,
  missionId: string,
  rng: () => number = Math.random
): { state: CharacterState; success: boolean; message: string } {
  if (!state.alive) return { state, success: false, message: 'Character is deceased.' };
  if (state.prison) return { state, success: false, message: 'Unavailable while detained.' };
  const apPrecheck = spendActionPoint(state, `mentorship:apprentice_mission:${missionId}`);
  if (!apPrecheck.allowed) {
    return { state, success: false, message: apPrecheck.message };
  }

  const m = ensureMentorshipState(state);
  const app = m.apprentice;
  if (!app || app.status !== 'training') {
    return { state, success: false, message: 'Recruit an active Apprentice first.' };
  }

  const mission = APPRENTICE_MISSIONS.find((x) => x.id === missionId);
  if (!mission) return { state, success: false, message: 'Mission not found.' };
  if (state.credits < mission.costCredits) {
    return {
      state,
      success: false,
      message: `Need ${mission.costCredits.toLocaleString()} cr to outfit mission.`,
    };
  }

  const doctrine =
    APPRENTICE_DOCTRINES.find((d) => d.id === (m.apprenticeDoctrine ?? 'balanced')) ??
    APPRENTICE_DOCTRINES[0];

  const rollBonus = rng() < 0.72 ? 1.15 : 0.85;
  const nextSkill = clamp(
    app.skill + Math.round((mission.readinessGain + doctrine.skillGainPerMission) * 0.55),
    0,
    100
  );
  const nextLoyalty = clamp(
    app.loyalty + mission.loyaltyDelta + doctrine.loyaltyDeltaPerMission,
    0,
    100
  );
  const graduated = nextSkill >= 90 && nextLoyalty >= 45;
  const turnedRival = nextLoyalty <= 15;

  const updatedApp = {
    ...app,
    skill: nextSkill,
    loyalty: nextLoyalty,
    yearsTrained: app.yearsTrained + 1,
    status: turnedRival
      ? ('fallen_rival' as const)
      : graduated
        ? ('graduated_ally' as const)
        : ('training' as const),
  };

  let nextRelationships = [...state.relationships];
  let nextRivals = [...(state.rivals ?? [])];
  if (graduated && !nextRelationships.some((r) => r.name === app.name)) {
    nextRelationships.push({
      id: `rel_${app.id}`,
      name: app.name,
      role: `${doctrine.graduationTrait} (Apprentice)`,
      species: app.species,
      affinity: Math.max(80, nextLoyalty),
      age: app.age,
      forceSensitive: app.specialty === 'forceLevel',
      alive: true,
    });
  } else if (turnedRival) {
    nextRivals = [
      {
        id: `rival_${app.id}`,
        name: app.name,
        title: `Turncoat ${doctrine.graduationTrait}`,
        species: app.species,
        factionId: state.factionId,
        kind: 'career_rival',
        chapter: 2,
        grudgeScore: 45,
        threatLevel: clamp(48 + Math.round(nextSkill * 0.35), 40, 92),
        bountyAmount: 5500,
        status: 'active',
        spawnYear: state.currentYear,
        lastEncounterYear: state.currentYear,
        reason: `Broke away after harsh ${doctrine.name} missions.`,
      },
      ...nextRivals,
    ];
  }

  const netPayout = Math.round(mission.rewardCredits * rollBonus);
  const scaled = applyScaledStatMods(apPrecheck.state, {
    [app.specialty]: 2,
    charisma: doctrine.id === 'diplomatic' ? 2 : 1,
    morale: turnedRival ? -10 : graduated ? 9 : 4,
  });

  const headline = graduated
    ? `Apprentice Graduated: ${app.name}`
    : turnedRival
      ? `Schism! ${app.name} Turned Rival`
      : `Joint Mission: ${mission.title}`;
  const body = graduated
    ? `${app.name} completed "${mission.title}" under ${doctrine.name} and graduated as your sworn ${doctrine.graduationTrait}!`
    : turnedRival
      ? `During "${mission.title}", ${app.name} snapped under pressure and defected as an active rival!`
      : `Completed "${mission.title}" alongside ${app.name} (+${netPayout.toLocaleString()} cr · Skill ${nextSkill}/100 · Loyalty ${nextLoyalty}/100).`;

  return {
    success: true,
    message: body,
    state: enforceAttributeHardCaps({
      ...apPrecheck.state,
      credits: state.credits - mission.costCredits + scaleRewardByMultiplier(netPayout, apPrecheck.multiplier),
      promotionMerit: clamp((state.promotionMerit ?? 0) + scaleRewardByMultiplier(mission.meritGain, apPrecheck.multiplier), 0, 100),
      stats: scaled.stats,
      forceLevel: scaled.forceLevel,
      statProgress: scaled.statProgress,
      relationships: nextRelationships,
      rivals: nextRivals,
      mentorship: {
        ...m,
        apprentice: updatedApp,
        apprenticeMissionsDone: (m.apprenticeMissionsDone ?? 0) + 1,
      },
      chronicle: appendMentorshipChronicle(
        state,
        'app_mission',
        headline,
        body,
        turnedRival ? 'warning' : graduated ? 'milestone' : 'life'
      ),
    }),
  };
}

export function getRivalChapterDef(rival: RivalRecord): RivalChapterDef {
  const ch = rival.chapter ?? 1;
  return RIVAL_CHAPTERS.find((c) => c.chapter === ch) ?? RIVAL_CHAPTERS[0];
}

export function executeRivalChapterStep(
  state: CharacterState,
  rivalId: string,
  approach: 'counter_sabotage' | 'cross_blades' | 'broker_truce',
  rng: () => number = Math.random
): { state: CharacterState; success: boolean; message: string } {
  if (!state.alive) return { state, success: false, message: 'Character is deceased.' };
  if (state.prison) return { state, success: false, message: 'Unavailable while detained.' };
  const apPrecheck = spendActionPoint(state, `rival:${approach}:${rivalId}`);
  if (!apPrecheck.allowed) {
    return { state, success: false, message: apPrecheck.message };
  }

  const rivals = state.rivals ?? [];
  const rival = rivals.find((r) => r.id === rivalId && r.status === 'active');
  if (!rival) return { state, success: false, message: 'Active rival not found.' };

  const curChapter = (rival.chapter ?? 1) as 1 | 2 | 3 | 4;
  const curGrudge = rival.grudgeScore ?? 25;

  if (approach === 'broker_truce') {
    const truceCost = Math.round(rival.bountyAmount * 0.45);
    const diplomacyScore = state.stats.charisma + (state.highestRankTier ?? 1) * 3;
    if (state.credits < truceCost && diplomacyScore < 65) {
      return {
        state,
        success: false,
        message: `Need ${truceCost.toLocaleString()} cr escrow or 65+ Charisma score to broker a truce with ${rival.name}.`,
      };
    }

    const paid = state.credits >= truceCost ? Math.round(truceCost * 0.5) : 0;
    const nextRivals = rivals.map((r) =>
      r.id === rival.id
        ? {
            ...r,
            status: 'allied' as const,
            chapter: 4 as const,
            resolvedOutcome: 'truce' as const,
            lastEncounterYear: state.currentYear,
          }
        : r
    );
    const nextRels = state.relationships.some((rel) => rel.name === rival.name)
      ? state.relationships
      : [
          ...state.relationships,
          {
            id: `rel_truce_${rival.id}`,
            name: rival.name,
            role: 'Uneasy Truce Contact',
            species: rival.species,
            affinity: 58,
            alive: true,
          },
        ];

    const msg = `Brokered an ironclad truce with ${rival.name} at Chapter ${curChapter}${paid > 0 ? ` (-${paid.toLocaleString()} cr escrow)` : ''}!`;
    return {
      success: true,
      message: msg,
      state: {
        ...apPrecheck.state,
        credits: state.credits - paid,
        promotionMerit: clamp((state.promotionMerit ?? 0) + scaleRewardByMultiplier(6, apPrecheck.multiplier), 0, 100),
        rivals: nextRivals,
        relationships: nextRels,
        chronicle: appendMentorshipChronicle(state, 'rival_truce', `Rival Truce: ${rival.name}`, msg, 'faction'),
      },
    };
  }

  const powerScore =
    (approach === 'counter_sabotage' ? state.stats.intellect : state.stats.combat) +
    (state.highestRankTier ?? 1) * 3 +
    Math.floor(rng() * 24);
  const wonRound = powerScore >= rival.threatLevel + 10;

  if (curChapter < 4 && !(approach === 'cross_blades' && curChapter === 3 && wonRound)) {
    const nextChapter = Math.min(4, curChapter + 1) as 1 | 2 | 3 | 4;
    const nextThreat = clamp(rival.threatLevel + (wonRound ? -6 : 6), 25, 95);
    const nextGrudge = clamp(curGrudge + (wonRound ? 12 : 20), 0, 100);
    const nextRivals = rivals.map((r) =>
      r.id === rival.id
        ? {
            ...r,
            chapter: nextChapter,
            threatLevel: nextThreat,
            grudgeScore: nextGrudge,
            lastEncounterYear: state.currentYear,
            sabotageNote: wonRound
              ? `Countered in Chapter ${curChapter}; weakened threat rating.`
              : `Escaped ambush in Chapter ${curChapter}; threat rating escalated.`,
          }
        : r
    );

    const creditDelta = wonRound ? 950 : -550;
    const healthDelta = wonRound ? 0 : -6;
    const msg = wonRound
      ? `Outplayed ${rival.name} in ${getRivalChapterDef(rival).title}! Advanced feud to Chapter ${nextChapter}/4 (+950 cr seized).`
      : `${rival.name} slipped your trap in ${getRivalChapterDef(rival).title} (-6 Health, -550 cr). Feud advances to Chapter ${nextChapter}/4.`;

    return {
      success: true,
      message: msg,
      state: {
        ...apPrecheck.state,
        credits: Math.max(0, state.credits + (creditDelta > 0 ? scaleRewardByMultiplier(creditDelta, apPrecheck.multiplier) : creditDelta)),
        stats: {
          ...state.stats,
          health: clamp(state.stats.health + healthDelta, 1, 100),
          morale: clamp(state.stats.morale + (wonRound ? 5 : -4), 0, 100),
        },
        rivals: nextRivals,
        chronicle: appendMentorshipChronicle(
          state,
          'rival_ch',
          `Rival Arc Ch.${curChapter} → ${nextChapter}: ${rival.name}`,
          msg,
          wonRound ? 'faction' : 'warning'
        ),
      },
    };
  }

  // Final Reckoning resolution (Chapter 3/4 Cross Blades or Chapter 4 counter)
  const reward = wonRound ? rival.bountyAmount + 1200 : 0;
  const nextRivals = rivals.map((r) =>
    r.id === rival.id
      ? {
          ...r,
          chapter: 4 as const,
          status: wonRound ? ('defeated' as const) : ('active' as const),
          resolvedOutcome: wonRound ? ('defeated' as const) : undefined,
          threatLevel: wonRound ? r.threatLevel : clamp(r.threatLevel + 5, 25, 96),
          lastEncounterYear: state.currentYear,
        }
      : r
  );

  const msg = wonRound
    ? `Final Reckoning Victory! Ended ${rival.name}'s vendetta permanently (+${reward.toLocaleString()} cr bounty, +10 Merit).`
    : `${rival.name} fought to a bloody stalemate in the Final Reckoning (-8 Health). Regroup and strike again!`;

  return {
    success: true,
    message: msg,
    state: {
      ...apPrecheck.state,
      credits: state.credits + scaleRewardByMultiplier(reward, apPrecheck.multiplier),
      promotionMerit: clamp((state.promotionMerit ?? 0) + scaleRewardByMultiplier(wonRound ? 10 : 2, apPrecheck.multiplier), 0, 100),
      stats: {
        ...state.stats,
        health: clamp(state.stats.health + (wonRound ? -2 : -8), 1, 100),
        morale: clamp(state.stats.morale + (wonRound ? 10 : -6), 0, 100),
      },
      rivals: nextRivals,
      chronicle: appendMentorshipChronicle(
        state,
        'rival_fin',
        wonRound ? `Rival Defeated: ${rival.name}` : `Standoff with ${rival.name}`,
        msg,
        wonRound ? 'milestone' : 'warning'
      ),
    },
  };
}
