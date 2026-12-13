import type {
  CharacterState,
  ForcePathActionId,
  ForcePathState,
  GameCatalog,
  JediOrderTitle,
  JediTrialId,
  JobData,
  SenateBillRecord,
  SenateChamberState,
  SenateLobbyActionId,
  SithRuleRole,
} from './types';
import {
  checkForcePathActionAccess,
  checkSenateFloorDutyAccess,
} from './ageAndRoleGates';
import { getLoadoutCheckBonuses } from './sandboxFeatures';
import { applyScaledStatMods, enforceAttributeHardCaps } from './statGrowth';

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

// ============================================================================
// FEATURE 4: JEDI TRIALS, SITH RULE OF TWO & INQUISITORIUS SCRUTINY
// ============================================================================

export interface JediTrialDefinition {
  id: JediTrialId;
  name: string;
  subtitle: string;
  minForceLevel: number;
  statKey: 'combat' | 'health' | 'morale' | 'intellect';
  statThreshold: number;
  rewardSummary: string;
  description: string;
}

export const JEDI_TRIALS_CATALOG: JediTrialDefinition[] = [
  {
    id: 'trial_of_skill',
    name: 'Trial of Skill (Lightsaber & Form Mastery)',
    subtitle: 'Prove discipline across Shii-Cho, Soresu, and Ataru cadences',
    minForceLevel: 25,
    statKey: 'combat',
    statThreshold: 45,
    rewardSummary: '+6 Force · +5 Combat · Padawan / Knight Progression',
    description:
      'Face temple training remotes and ancient combat holocrons without surrendering to aggression.',
  },
  {
    id: 'trial_of_flesh',
    name: 'Trial of the Flesh (Endurance & Sacrifice)',
    subtitle: 'Endure physical ordeal and sever attachment to comfort',
    minForceLevel: 38,
    statKey: 'health',
    statThreshold: 55,
    rewardSummary: '+7 Force · +6 Health · +5 Morale',
    description:
      'Survive the crystal caves of Ilum or battle wounds without calling upon fear or anger.',
  },
  {
    id: 'trial_of_spirit',
    name: 'Trial of Spirit (Facing the Inner Mirror)',
    subtitle: 'Confront your darkest reflection inside a Force Vergence',
    minForceLevel: 52,
    statKey: 'morale',
    statThreshold: 60,
    rewardSummary: '+8 Force · +12 Light Alignment · Jedi Knight Investiture',
    description:
      'Enter the cave of the dark side and overcome the phantom of your own ambition.',
  },
  {
    id: 'trial_of_insight',
    name: 'Trial of Insight (Mystery of the Living Force)',
    subtitle: 'See through illusion, deception, and galactic discord',
    minForceLevel: 68,
    statKey: 'intellect',
    statThreshold: 65,
    rewardSummary: '+10 Force · +6 Intellect · Jedi Master Seat',
    description:
      'Decipher the ancient texts and demonstrate wisdom worthy of the High Council.',
  },
];

const SITH_MASTERS_BY_ERA: Record<string, string[]> = {
  dawn_of_jedi: ['Bogatan Elder Xendor', 'Dark Envoy Arden Lyn'],
  dawn_of_the_jedi: ['Bogatan Elder Xendor', 'Dark Envoy Arden Lyn'],
  old_republic: ['Darth Malgus', 'Darth Jadus', 'Lord Scourge'],
  mandalorian_wars: ['Darth Revan’s Shadow', 'Darth Traya'],
  high_republic: ['Darth Tenebrous’s Precursor', 'Darth Krall'],
  late_republic: ['Darth Plagueis', 'Darth Sidious', 'Darth Tyranus'],
  clone_wars: ['Darth Sidious', 'Darth Tyranus', 'Darth Maul'],
  reign_of_empire: ['Darth Vader', 'Emperor Palpatine', 'The Grand Inquisitor'],
  reign_of_the_empire: ['Darth Vader', 'Emperor Palpatine', 'The Grand Inquisitor'],
  age_of_rebellion: ['Darth Vader', 'Emperor Palpatine', 'Lumiya'],
  galactic_civil_war: ['Darth Vader', 'Emperor Palpatine', 'Lumiya'],
  new_republic: ['Lumiya, Dark Lady', 'Vergere', 'Cronal'],
  rise_of_first_order: ['Supreme Leader Snoke', 'Kylo Ren'],
  rise_of_the_first_order: ['Supreme Leader Snoke', 'Kylo Ren'],
  new_jedi_order: ['Darth Krayt', 'Darth Talon', 'Darth Nihl'],
};

const SECRET_APPRENTICE_POOL = [
  'Galen Marek (Starkiller)',
  'Asajj Ventress',
  'Mara Jade',
  'Savage Opress',
  'Zannah of Somov Rit',
  'Tahiri Veila',
  'Shin Hati',
];

export function getEraAccurateSecretApprentices(eraId?: string): string[] {
  const era = (eraId ?? '').toLowerCase();
  if (era === 'dawn_of_jedi' || era === 'dawn_of_the_jedi') {
    return ['Bogan Acolyte Daegen Lok', 'Hound-Apprentice Trill', 'Keshiri Shadow Kira Vane'];
  }
  if (era === 'old_republic' || era === 'mandalorian_wars') {
    return ['Zannah of Somov Rit', 'Lord Scourge’s Acolyte', 'Visas Marr', 'Jaesa Willsaam'];
  }
  if (era === 'high_republic' || era === 'fall_of_jedi' || era === 'late_republic') {
    return ['Qimir (The Stranger)', 'Venamis of Tenebrous', 'Asajj Ventress', 'Darth Maul’s Shadow'];
  }
  if (era === 'clone_wars') {
    return ['Asajj Ventress', 'Savage Opress', 'Quinlan Vos (Dark Disciple)', 'Barriss Offee'];
  }
  if (era === 'new_republic' || era === 'rise_of_first_order' || era === 'rise_of_the_first_order' || era === 'new_jedi_order') {
    return ['Shin Hati', 'Tahiri Veila', 'Vestara Khai', 'Alema Rar'];
  }
  return ['Galen Marek (Starkiller)', 'Mara Jade (Emperor’s Hand)', 'Lumiya (Shira Brie)'];
}

export function ensureForcePathState(state: CharacterState): ForcePathState {
  if (state.forcePathState) {
    return state.forcePathState;
  }
  const jobIdLower = (state.currentJobId ?? '').toLowerCase();
  const initialTitle: JediOrderTitle | null = !state.forceSensitive
    ? null
    : state.forceAlignment >= 15 && state.forceLevel >= 65 && state.age >= 18
      ? 'Jedi Knight'
      : /youngling/.test(jobIdLower) || (state.forceAlignment >= 0 && state.age >= 4 && state.age < 12)
        ? 'Youngling'
        : /padawan|journeyer/.test(jobIdLower) ||
            (state.forceAlignment >= 0 && state.age >= 12 && state.forceLevel >= 24)
          ? 'Padawan'
          : state.forceAlignment >= 0
            ? 'Initiate'
            : null;

  const initialSith: SithRuleRole | null = !state.forceSensitive
    ? null
    : state.forceAlignment <= -45 && state.forceLevel >= 70
      ? 'Rule of Two Apprentice'
      : state.forceAlignment <= -20
        ? 'Sith Acolyte'
        : null;

  return {
    inquisitorScrutiny:
      (state.eraId === 'reign_of_empire' || state.eraId === 'reign_of_the_empire') &&
      state.forceSensitive &&
      state.forceAlignment > -20
        ? 25
        : 0,
    concealedSignature: false,
    completedJediTrialIds: [],
    jediOrderTitle: initialTitle,
    sithRuleRole: initialSith,
    sithMasterName: null,
    secretApprenticeName: null,
    inquisitorsDefeated: 0,
    hiddenPathSavedCount: 0,
  };
}

const JEDI_TITLE_RANK_ORDER: Record<JediOrderTitle, number> = {
  Initiate: 0,
  Youngling: 1,
  Padawan: 2,
  'Jedi Knight': 3,
  'Jedi Master': 4,
  'Jedi Grand Master': 5,
};

export function deriveJediOrderTitleFromJob(job: JobData): JediOrderTitle | null {
  if (job.faction !== 'jedi_order') return null;
  const text = `${job.id} ${job.title} ${job.rankLabel ?? ''}`.toLowerCase();
  if (/grand\s*master/.test(text) || job.rankTier >= 10) return 'Jedi Grand Master';
  if (/master|council/.test(text) || job.rankTier >= 7) return 'Jedi Master';
  if (/youngling/.test(text) || (job.rankTier === 1 && /initiate/.test(text))) return 'Youngling';
  if (/padawan|journeyer|apprentice/.test(text) || job.rankTier === 2) return 'Padawan';
  if (/knight|guardian|sentinel|consular|shadow|wayseeker|ranger|adept|seeker|warden|guard/.test(text) || job.rankTier >= 3) {
    return 'Jedi Knight';
  }
  return 'Youngling';
}

export function syncJediOrderTitleForJob(
  state: CharacterState,
  job: JobData
): ForcePathState | undefined {
  if (!state.forceSensitive || job.faction !== 'jedi_order') {
    return state.forcePathState;
  }
  const jobTitle = deriveJediOrderTitleFromJob(job);
  if (!jobTitle) return state.forcePathState;

  const fp = ensureForcePathState(state);
  const currentRank = fp.jediOrderTitle ? JEDI_TITLE_RANK_ORDER[fp.jediOrderTitle] : -1;
  const nextRank = JEDI_TITLE_RANK_ORDER[jobTitle];

  // Always reflect explicit Youngling (Age 4-11) or upward Order rank elevation
  const resolvedTitle: JediOrderTitle =
    jobTitle === 'Youngling' && state.age < 12
      ? 'Youngling'
      : nextRank >= currentRank
        ? jobTitle
        : (fp.jediOrderTitle ?? jobTitle);

  return {
    ...fp,
    jediOrderTitle: resolvedTitle,
  };
}

export function isForcePurgeOrHostileContext(state: CharacterState): {
  hostile: boolean;
  hunterLabel: string;
  reason: string;
} {
  if (!state.forceSensitive) {
    return {
      hostile: false,
      hunterLabel: 'None',
      reason: 'Not Force-sensitive',
    };
  }
  const era = state.eraId;
  const faction = state.factionId;

  if (
    (era === 'reign_of_empire' ||
      era === 'reign_of_the_empire' ||
      era === 'age_of_rebellion' ||
      era === 'galactic_civil_war') &&
    (state.forceAlignment > -25 || !faction.includes('empire'))
  ) {
    return {
      hostile: true,
      hunterLabel: 'Imperial Inquisitorius & Purge Troopers',
      reason: 'Order 66 Imperial Purge Decree is active across the galaxy.',
    };
  }

  if (
    (era === 'rise_of_first_order' || era === 'rise_of_the_first_order') &&
    state.forceAlignment > -20
  ) {
    return {
      hostile: true,
      hunterLabel: 'Knights of Ren & First Order Hunters',
      reason: 'First Order strike teams hunt surviving Jedi and Force adepts.',
    };
  }

  if (state.forceAlignment <= -30 && (faction.includes('jedi') || faction.includes('republic'))) {
    return {
      hostile: true,
      hunterLabel: 'Jedi Covenant & Temple Shadows',
      reason: 'Your dark-side signature risks exposure within Republic/Jedi space.',
    };
  }

  return {
    hostile: false,
    hunterLabel: 'Inquisitorius Dormant',
    reason: 'Your current era and allegiance allow open Force practice.',
  };
}

function computeJediTitleFromTrials(
  completedCount: number,
  forceLevel: number,
  current: JediOrderTitle | null
): JediOrderTitle {
  if (completedCount >= 4 && forceLevel >= 88) return 'Jedi Grand Master';
  if (completedCount >= 4) return 'Jedi Master';
  if (completedCount >= 3) return 'Jedi Knight';
  if (completedCount >= 1) return 'Padawan';
  return current ?? 'Initiate';
}

export interface ForcePathActionResult {
  state: CharacterState;
  success: boolean;
  message: string;
}

export function executeForcePathAction(
  state: CharacterState,
  actionId: ForcePathActionId,
  catalog: GameCatalog,
  rng: () => number = Math.random,
  options?: { trialId?: JediTrialId }
): ForcePathActionResult {
  void catalog;
  if (!state.alive) {
    return { state, success: false, message: 'Character is deceased.' };
  }
  if (state.prison) {
    return {
      state,
      success: false,
      message: 'Cannot undertake Jedi Trials or Sith Rule of Two rites while imprisoned.',
    };
  }
  if (!state.forceSensitive) {
    return {
      state,
      success: false,
      message: 'Only Force-sensitive characters can walk the Jedi Trials or Sith Rule of Two.',
    };
  }
  const forceGate = checkForcePathActionAccess(state, actionId);
  if (!forceGate.allowed) {
    return { state, success: false, message: forceGate.reason! };
  }

  const fp = ensureForcePathState(state);

  // Free toggle action: Conceal or Unmask Force Signature
  if (actionId === 'toggle_conceal_force') {
    const nextConcealed = !fp.concealedSignature;
    const nextScrutiny = nextConcealed
      ? clamp(fp.inquisitorScrutiny - 15, 0, 100)
      : fp.inquisitorScrutiny;
    const nextFp: ForcePathState = {
      ...fp,
      concealedSignature: nextConcealed,
      inquisitorScrutiny: nextScrutiny,
    };
    const msg = nextConcealed
      ? `You quieted your presence in the Force, masking your signature from hunters (-15 Scrutiny → ${nextScrutiny}/100).`
      : `You unmasked your connection to the Living Force (Scrutiny ${nextScrutiny}/100).`;
    return {
      state: {
        ...state,
        forcePathState: nextFp,
        chronicle: [
          {
            id: `chr_fp_conceal_${state.currentYear}_${Math.floor(rng() * 10000)}`,
            year: state.currentYear,
            age: state.age,
            type: 'life',
            title: nextConcealed ? 'Force Signature Concealed' : 'Force Signature Unmasked',
            body: msg,
          },
          ...state.chronicle,
        ],
      },
      success: true,
      message: msg,
    };
  }

  if (state.actionsRemaining <= 0) {
    return {
      state,
      success: false,
      message: 'No annual actions remaining. Advance to the next year first.',
    };
  }

  if (actionId === 'walk_hidden_path') {
    const nextScrutiny = clamp(fp.inquisitorScrutiny - 32, 0, 100);
    const saved = fp.hiddenPathSavedCount + 1;
    const stipend = 4200;
    const nextFp: ForcePathState = {
      ...fp,
      inquisitorScrutiny: nextScrutiny,
      concealedSignature: true,
      hiddenPathSavedCount: saved,
    };
    const msg = `You guided Force-sensitive refugees through the Hidden Path underground network (-32 Scrutiny, +${stipend.toLocaleString()} cr safehouse stipend, +10 Light Side).`;
    const hpScaled = applyScaledStatMods(
      state,
      {
        forceLevel: state.forceSensitive ? 3 : 0,
        morale: 6,
        charisma: 2,
      },
      10
    );
    return {
      state: enforceAttributeHardCaps({
        ...state,
        credits: state.credits + stipend,
        peakCredits: Math.max(state.peakCredits, state.credits + stipend),
        forceAlignment: hpScaled.forceAlignment,
        forceLevel: hpScaled.forceLevel,
        stats: hpScaled.stats,
        statProgress: hpScaled.statProgress,
        annualStatGains: hpScaled.annualStatGains,
        actionsRemaining: state.actionsRemaining - 1,
        forcePathState: nextFp,
        chronicle: [
          {
            id: `chr_hidden_path_${state.currentYear}_${saved}`,
            year: state.currentYear,
            age: state.age,
            type: 'life',
            title: 'The Hidden Path Underground',
            body: msg,
          },
          ...state.chronicle,
        ],
      }),
      success: true,
      message: msg,
    };
  }

  if (actionId === 'confront_inquisitor') {
    const hunterCtx = isForcePurgeOrHostileContext(state);
    const bonuses = getLoadoutCheckBonuses(state);
    const effForce = state.forceLevel + bonuses.all + bonuses.forceLevel;
    const effCombat = state.stats.combat + bonuses.all + bonuses.combat;
    const powerScore =
      effForce * 0.55 +
      effCombat * 0.45 +
      (rng() * 18 - 6);
    const won = powerScore >= 52;

    if (won) {
      const bounty = 14000;
      const defeated = fp.inquisitorsDefeated + 1;
      const nextFp: ForcePathState = {
        ...fp,
        inquisitorScrutiny: 10,
        inquisitorsDefeated: defeated,
      };
      const scaled = applyScaledStatMods(state, {
        forceLevel: 8,
        combat: 6,
        morale: 8,
      });
      const msg = `You dueled a hunting operative of the ${hunterCtx.hunterLabel} and shattered their spinning crimson blade! (+${bounty.toLocaleString()} cr salvage, +8 Force, +6 Combat, Scrutiny reset to 10/100).`;
      return {
        state: {
          ...state,
          credits: state.credits + bounty,
          peakCredits: Math.max(state.peakCredits, state.credits + bounty),
          forceLevel: scaled.forceLevel,
          promotionMerit: clamp((state.promotionMerit ?? 0) + 14, 0, 100),
          stats: scaled.stats,
          statProgress: scaled.statProgress,
          actionsRemaining: state.actionsRemaining - 1,
          forcePathState: nextFp,
          chronicle: [
            {
              id: `chr_inq_win_${state.currentYear}_${defeated}`,
              year: state.currentYear,
              age: state.age,
              type: 'event',
              title: 'Inquisitorius Hunter Defeated',
              body: msg,
            },
            ...state.chronicle,
          ],
        },
        success: true,
        message: msg,
      };
    } else {
      const nextFp: ForcePathState = {
        ...fp,
        inquisitorScrutiny: clamp(fp.inquisitorScrutiny - 25, 0, 100),
        concealedSignature: true,
      };
      const scaled = applyScaledStatMods(state, {
        forceLevel: 3,
        health: -20,
        morale: -6,
      });
      const msg = `An Inquisitorius strike team overwhelmed your defenses. You escaped into hyperspace with scorched armor (-20 Health, +3 Force experience, Scrutiny reduced by 25).`;
      return {
        state: {
          ...state,
          forceLevel: scaled.forceLevel,
          stats: {
            ...scaled.stats,
            health: Math.max(5, scaled.stats.health),
          },
          statProgress: scaled.statProgress,
          actionsRemaining: state.actionsRemaining - 1,
          forcePathState: nextFp,
          chronicle: [
            {
              id: `chr_inq_escape_${state.currentYear}`,
              year: state.currentYear,
              age: state.age,
              type: 'warning',
              title: 'Narrow Escape from Purge Hunters',
              body: msg,
            },
            ...state.chronicle,
          ],
        },
        success: false,
        message: msg,
      };
    }
  }

  if (actionId === 'attempt_jedi_trial') {
    const nextTrial =
      (options?.trialId
        ? JEDI_TRIALS_CATALOG.find((t) => t.id === options.trialId)
        : JEDI_TRIALS_CATALOG.find(
            (t) => !fp.completedJediTrialIds.includes(t.id)
          )) ?? null;

    if (!nextTrial) {
      const grandUpgrade: ForcePathState = {
        ...fp,
        jediOrderTitle: 'Jedi Grand Master',
      };
      const scaled = applyScaledStatMods(state, { forceLevel: 4 });
      return {
        state: {
          ...state,
          forceLevel: scaled.forceLevel,
          statProgress: scaled.statProgress,
          actionsRemaining: state.actionsRemaining - 1,
          forcePathState: grandUpgrade,
        },
        success: true,
        message:
          'Having completed all four Jedi Trials, you meditated before the High Council as Jedi Grand Master (+4 Force).',
      };
    }

    const bonuses = getLoadoutCheckBonuses(state);
    const statBonus =
      bonuses.all +
      (nextTrial.statKey === 'combat'
        ? bonuses.combat
        : nextTrial.statKey === 'intellect'
          ? bonuses.intellect
          : 0);
    const statVal = state.stats[nextTrial.statKey] + statBonus;
    const effectiveForce = state.forceLevel + bonuses.all + bonuses.forceLevel + (rng() * 12 - 3);
    const effectiveStat = statVal + (rng() * 12 - 3);
    const passed =
      effectiveForce >= nextTrial.minForceLevel &&
      effectiveStat >= nextTrial.statThreshold;

    if (!passed) {
      const scaled = applyScaledStatMods(state, { forceLevel: 4 });
      const msg = `You attempted the ${nextTrial.name}, but your focus wavered (Requires Force ${nextTrial.minForceLevel} & ${nextTrial.statKey.toUpperCase()} ${nextTrial.statThreshold}). Your meditation still deepened your attunement (+4 Force).`;
      return {
        state: {
          ...state,
          forceLevel: scaled.forceLevel,
          statProgress: scaled.statProgress,
          actionsRemaining: state.actionsRemaining - 1,
          forcePathState: fp,
          chronicle: [
            {
              id: `chr_trial_retry_${state.currentYear}_${nextTrial.id}`,
              year: state.currentYear,
              age: state.age,
              type: 'life',
              title: `${nextTrial.name} — Contemplation`,
              body: msg,
            },
            ...state.chronicle,
          ],
        },
        success: false,
        message: msg,
      };
    }

    const completed = [...fp.completedJediTrialIds, nextTrial.id];
    const scaled = applyScaledStatMods(state, {
      forceLevel: 8,
      [nextTrial.statKey]: 5,
      morale: 6,
    });
    const newTitle = computeJediTitleFromTrials(
      completed.length,
      scaled.forceLevel,
      fp.jediOrderTitle
    );
    const stipend = completed.length >= 4 ? 15000 : completed.length === 3 ? 7500 : 3000;

    const nextFp: ForcePathState = {
      ...fp,
      completedJediTrialIds: completed,
      jediOrderTitle: newTitle,
    };

    const msg = `You passed the ${nextTrial.name}! You now hold the rank of ${newTitle} (+8 Force, +5 ${nextTrial.statKey.toUpperCase()}, +${stipend.toLocaleString()} cr Order endowment).`;

    return {
      state: {
        ...state,
        credits: state.credits + stipend,
        peakCredits: Math.max(state.peakCredits, state.credits + stipend),
        forceLevel: scaled.forceLevel,
        forceAlignment: clamp(state.forceAlignment + 8, -100, 100),
        promotionMerit: clamp((state.promotionMerit ?? 0) + 12, 0, 100),
        stats: scaled.stats,
        statProgress: scaled.statProgress,
        actionsRemaining: state.actionsRemaining - 1,
        forcePathState: nextFp,
        chronicle: [
          {
            id: `chr_trial_pass_${state.currentYear}_${nextTrial.id}`,
            year: state.currentYear,
            age: state.age,
            type: 'milestone',
            title: `Jedi Trial Passed: ${newTitle}`,
            body: msg,
          },
          ...state.chronicle,
        ],
      },
      success: true,
      message: msg,
    };
  }

  if (actionId === 'pledge_rule_of_two') {
    const masters = SITH_MASTERS_BY_ERA[state.eraId] ?? ['Darth Bane’s Heir', 'Darth Sidious'];
    const chosenMaster = masters[Math.floor(rng() * masters.length)] ?? masters[0];
    const nextFp: ForcePathState = {
      ...fp,
      sithRuleRole: 'Rule of Two Apprentice',
      sithMasterName: chosenMaster,
    };
    const scaled = applyScaledStatMods(state, {
      forceLevel: 7,
      combat: 5,
      intellect: 3,
    });
    const msg = `You knelt before ${chosenMaster} and swore the Banite oath of the Rule of Two: "One to embody power, the other to crave it." (+7 Force, +5 Combat, -18 Dark Side alignment).`;
    return {
      state: {
        ...state,
        forceLevel: scaled.forceLevel,
        forceAlignment: clamp(state.forceAlignment - 18, -100, 100),
        stats: scaled.stats,
        statProgress: scaled.statProgress,
        actionsRemaining: state.actionsRemaining - 1,
        forcePathState: nextFp,
        chronicle: [
          {
            id: `chr_sith_pledge_${state.currentYear}`,
            year: state.currentYear,
            age: state.age,
            type: 'milestone',
            title: `Anointed Rule of Two Apprentice`,
            body: msg,
          },
          ...state.chronicle,
        ],
      },
      success: true,
      message: msg,
    };
  }

  if (actionId === 'challenge_sith_master') {
    const masterName = fp.sithMasterName ?? 'your Sith Master';
    const bonuses = getLoadoutCheckBonuses(state);
    const effForce = state.forceLevel + bonuses.all + bonuses.forceLevel;
    const effCombat = state.stats.combat + bonuses.all + bonuses.combat;
    const effIntellect = state.stats.intellect + bonuses.all + bonuses.intellect;
    const duelScore =
      effForce * 0.5 +
      effCombat * 0.35 +
      effIntellect * 0.15 +
      (rng() * 14 - 4);

    if (duelScore >= 58) {
      const vaultCredits = 25000;
      const nextFp: ForcePathState = {
        ...fp,
        sithRuleRole: 'Dark Lord of the Sith',
        sithMasterName: null,
        inquisitorScrutiny: 0,
      };
      const scaled = applyScaledStatMods(state, {
        forceLevel: 10,
        combat: 6,
        charisma: 6,
        morale: 10,
      });
      const msg = `In a storm of Force lightning and clashing crimson blades, you overthrew ${masterName} and claimed the mantle of Dark Lord of the Sith! (+${vaultCredits.toLocaleString()} cr Sith vault, +10 Force, +6 Combat, +6 Charisma).`;
      return {
        state: {
          ...state,
          credits: state.credits + vaultCredits,
          peakCredits: Math.max(state.peakCredits, state.credits + vaultCredits),
          forceLevel: scaled.forceLevel,
          forceAlignment: clamp(state.forceAlignment - 20, -100, 100),
          promotionMerit: clamp((state.promotionMerit ?? 0) + 20, 0, 100),
          stats: scaled.stats,
          statProgress: scaled.statProgress,
          actionsRemaining: state.actionsRemaining - 1,
          forcePathState: nextFp,
          chronicle: [
            {
              id: `chr_sith_mantle_${state.currentYear}`,
              year: state.currentYear,
              age: state.age,
              type: 'milestone',
              title: 'Mantle of Dark Lord of the Sith Claimed',
              body: msg,
            },
            ...state.chronicle,
          ],
        },
        success: true,
        message: msg,
      };
    } else {
      const scaled = applyScaledStatMods(state, {
        forceLevel: 5,
        health: -18,
      });
      const msg = `You challenged ${masterName} for the Sith mantle, but their mastery of Force lightning forced you to retreat (-18 Health, +5 Force from the ordeal).`;
      return {
        state: {
          ...state,
          forceLevel: scaled.forceLevel,
          stats: {
            ...scaled.stats,
            health: Math.max(5, scaled.stats.health),
          },
          statProgress: scaled.statProgress,
          actionsRemaining: state.actionsRemaining - 1,
          forcePathState: fp,
          chronicle: [
            {
              id: `chr_sith_fail_${state.currentYear}`,
              year: state.currentYear,
              age: state.age,
              type: 'warning',
              title: 'Sith Succession Duel Repelled',
              body: msg,
            },
            ...state.chronicle,
          ],
        },
        success: false,
        message: msg,
      };
    }
  }

  if (actionId === 'recruit_secret_apprentice') {
    const eraPool = getEraAccurateSecretApprentices(state.eraId);
    const candidate =
      eraPool[Math.floor(rng() * eraPool.length)] ??
      SECRET_APPRENTICE_POOL[0];
    const nextFp: ForcePathState = {
      ...fp,
      secretApprenticeName: candidate,
      sithRuleRole: fp.sithRuleRole ?? 'Rule of Two Apprentice',
    };
    const scaled = applyScaledStatMods(state, {
      forceLevel: 4,
      combat: 4,
    });
    const msg = `You took ${candidate} as your secret shadow apprentice, training them in covert assassinations and Force mastery (+4 Force, +4 Combat, +5,500 cr/yr covert tribute).`;
    return {
      state: {
        ...state,
        forceLevel: scaled.forceLevel,
        forceAlignment: clamp(state.forceAlignment - 10, -100, 100),
        stats: scaled.stats,
        statProgress: scaled.statProgress,
        actionsRemaining: state.actionsRemaining - 1,
        forcePathState: nextFp,
        chronicle: [
          {
            id: `chr_secret_apprentice_${state.currentYear}`,
            year: state.currentYear,
            age: state.age,
            type: 'life',
            title: `Secret Sith Apprentice: ${candidate}`,
            body: msg,
          },
          ...state.chronicle,
        ],
      },
      success: true,
      message: msg,
    };
  }

  return { state, success: false, message: 'Unknown Force Path action.' };
}

export function tickForcePathYear(
  state: CharacterState,
  catalog: GameCatalog,
  rng: () => number = Math.random
): CharacterState {
  void catalog;
  if (!state.alive || !state.forceSensitive) return state;

  const fp = ensureForcePathState(state);
  const ctx = isForcePurgeOrHostileContext(state);

  let nextScrutiny = fp.inquisitorScrutiny;
  if (fp.concealedSignature) {
    nextScrutiny = clamp(nextScrutiny - 18, 0, 100);
  } else if (ctx.hostile) {
    const gain = state.forceLevel >= 60 ? 10 : 6;
    nextScrutiny = clamp(nextScrutiny + gain, 0, 100);
  } else {
    nextScrutiny = clamp(nextScrutiny - 10, 0, 100);
  }

  let nextCredits = state.credits;
  let nextHealth = state.stats.health;
  let nextCombat = state.stats.combat;
  let nextChronicle = state.chronicle;

  if (fp.secretApprenticeName) {
    nextCredits += 5500;
  }

  // If scrutiny hits >= 85 in a hostile era, an Inquisitorius strike team ambushes the character!
  if (ctx.hostile && nextScrutiny >= 85) {
    const survivedCleanly = state.forceLevel + state.stats.combat >= 100 || rng() < 0.65;
    nextScrutiny = 35;
    if (survivedCleanly) {
      nextCombat = clamp(nextCombat + 3, 0, 100);
      nextChronicle = [
        {
          id: `chr_inq_ambush_win_${state.currentYear}`,
          year: state.currentYear,
          age: state.age,
          type: 'warning',
          title: 'Inquisitorius Strike Team Repelled',
          body: `Your unmasked Force signature drew a squad of ${ctx.hunterLabel}. You deflected their blaster fire and escaped off-world (+3 Combat, Scrutiny reset to 35/100).`,
        },
        ...nextChronicle,
      ];
    } else {
      nextHealth = clamp(nextHealth - 8, 30, 100);
      nextChronicle = [
        {
          id: `chr_inq_ambush_hit_${state.currentYear}`,
          year: state.currentYear,
          age: state.age,
          type: 'warning',
          title: 'Hunted by the Inquisitorius',
          body: `Agents of the ${ctx.hunterLabel} tracked your Force signature and ambushed your quarters (-8 Health, Scrutiny dropped to 35/100 after relocation).`,
        },
        ...nextChronicle,
      ];
    }
  }

  return {
    ...state,
    credits: nextCredits,
    peakCredits: Math.max(state.peakCredits, nextCredits),
    stats: {
      ...state.stats,
      health: nextHealth,
      combat: nextCombat,
    },
    forcePathState: {
      ...fp,
      inquisitorScrutiny: nextScrutiny,
    },
    chronicle: nextChronicle,
  };
}

// ============================================================================
// FEATURE 6: INTERACTIVE GALACTIC SENATE & MOFF COUNCIL FLOOR VOTES
// ============================================================================

interface BillTemplate {
  idSuffix: string;
  title: string;
  category: SenateBillRecord['category'];
  baseSupportPct: number;
  summary: string;
  ayeEffectSummary: string;
  nayEffectSummary: string;
}

const SENATE_BILLS_POOL: BillTemplate[] = [
  {
    idSuffix: 'military_surge',
    title: 'Grand Sector Fleet & Garrison Surge Appropriations',
    category: 'military',
    baseSupportPct: 48,
    summary:
      'Authorizes emergency shipyards, clone/trooper mobilization, and heavy patrol cruiser deployment across contested hyperspace lanes.',
    ayeEffectSummary: '+12 Faction Rep · +4 Combat · +8,000 cr Defense Grant · +600 cr/yr Stipend',
    nayEffectSummary: '+12 Faction Rep · +6 Morale · +8,000 cr Peace Dividend · +600 cr/yr Stipend',
  },
  {
    idSuffix: 'outer_rim_tariff',
    title: 'Outer Rim Hyperlane Taxation & Trade Sovereignty Bill',
    category: 'taxation',
    baseSupportPct: 44,
    summary:
      'Restructures free-trade zones and levies customs duties on Corporate Sector and Outer Rim freighter guilds.',
    ayeEffectSummary: '+10,000 cr Treasury Share · +12 Faction Rep · +600 cr/yr Stipend',
    nayEffectSummary: '+8,000 cr Guild Backing · -12 Galactic Heat · +600 cr/yr Stipend',
  },
  {
    idSuffix: 'force_jurisdiction',
    title: 'Force-User Oversight & Temple Jurisdiction Charter',
    category: 'force_oversight',
    baseSupportPct: 52,
    summary:
      'Establishes formal statutory authority over Force traditions, kyber artifacts, and Inquisitorius/Temple security operations.',
    ayeEffectSummary: '+14 Promotion Merit · +12 Faction Rep · +8,000 cr · +600 cr/yr Stipend',
    nayEffectSummary: '-25 Inquisitorius Scrutiny · +5 Force/Charisma · +8,000 cr · +600 cr/yr Stipend',
  },
  {
    idSuffix: 'orbital_superproject',
    title: 'Deep-Core Orbital Defense & Starhawk Budget Act',
    category: 'superproject',
    baseSupportPct: 41,
    summary:
      'Redirects massive planetary energy reserves toward capital dreadnoughts and orbital battle station construction.',
    ayeEffectSummary: '+12,000 cr Defense Contract · +14 Promotion Merit · +600 cr/yr Stipend',
    nayEffectSummary: '+4 Charisma · +8 Morale · +8,500 cr Civic Coalition Grant · +600 cr/yr Stipend',
  },
  {
    idSuffix: 'emergency_powers',
    title: 'Supreme Executive Emergency Powers Amendment',
    category: 'executive',
    baseSupportPct: 46,
    summary:
      'Centralizes warfront command authority in the High Chancellery / Imperial Moff Council to bypass committee deadlocks.',
    ayeEffectSummary: '+16 Promotion Merit · +14 Faction Rep · +8,000 cr · +600 cr/yr Stipend',
    nayEffectSummary: '+5 Charisma · +12 Faction Rep · +8,000 cr Constitutional Defense · +600 cr/yr Stipend',
  },
  {
    idSuffix: 'refugee_relief',
    title: 'Galactic War Relief & Core-Rim Reconstruction Charter',
    category: 'executive',
    baseSupportPct: 54,
    summary:
      'Funds medical frigate convoys, bacta subsidies, and orbital reconstruction for war-torn mid-rim systems.',
    ayeEffectSummary: '+8 Morale · +4 Charisma · +12 Faction Rep · +8,000 cr · +600 cr/yr Stipend',
    nayEffectSummary: '+10,500 cr Austerity Surplus · +4 Intellect · +600 cr/yr Stipend',
  },
];

export function getChamberTitleForEra(state: CharacterState): string {
  if (state.galacticState?.timelineMode === 'divergent' && state.galacticState.activeAlternateEra) {
    return `${state.galacticState.activeAlternateEra.name} High Council`;
  }
  if (state.eraId === 'dawn_of_jedi' || state.eraId === 'dawn_of_the_jedi') {
    return 'Je’daii Council of Masters & Tythonian Assembly';
  }
  if (state.eraId === 'old_republic' || state.eraId === 'mandalorian_wars') {
    return 'Old Republic Senate Rotunda';
  }
  if (
    state.eraId === 'reign_of_empire' ||
    state.eraId === 'reign_of_the_empire' ||
    state.factionId.includes('empire')
  ) {
    return 'Imperial Senate & Council of Moffs';
  }
  if (state.eraId === 'rise_of_first_order' || state.eraId === 'rise_of_the_first_order') {
    return 'Hosnian & Resistance High Command Assembly';
  }
  if (state.eraId === 'new_republic' || state.eraId === 'new_jedi_order') {
    return 'New Republic Galactic Senate';
  }
  return 'Galactic Republic Senate Rotunda';
}

function generateActiveBillForYear(
  state: CharacterState,
  offset = 0
): SenateBillRecord {
  const seed = Math.abs(state.currentYear * 31 + state.age * 17 + offset * 13);
  const tpl = SENATE_BILLS_POOL[seed % SENATE_BILLS_POOL.length];
  const variance = (seed % 15) - 7;
  return {
    id: `bill_${Math.abs(state.currentYear)}_${tpl.idSuffix}_${offset}`,
    title: tpl.title,
    chamberName: getChamberTitleForEra(state),
    category: tpl.category,
    sponsorFactionId: state.factionId,
    summary: tpl.summary,
    supportPct: clamp(tpl.baseSupportPct + variance, 25, 72),
    playerStance: 'aye',
    lobbyActionsThisBill: 0,
    introducedYear: state.currentYear,
    ayeEffectSummary: tpl.ayeEffectSummary,
    nayEffectSummary: tpl.nayEffectSummary,
  };
}

export function ensureSenateChamberState(
  state: CharacterState,
  catalog?: GameCatalog
): SenateChamberState {
  void catalog;
  const existing = state.senateChamberState;
  if (existing && existing.activeBill) {
    return {
      ...existing,
      activeBill: {
        ...existing.activeBill,
        chamberName: getChamberTitleForEra(state),
      },
    };
  }
  return {
    activeBill: generateActiveBillForYear(state, existing?.history.length ?? 0),
    billsPassedCount: existing?.billsPassedCount ?? 0,
    billsDefeatedCount: existing?.billsDefeatedCount ?? 0,
    annualSenateStipendBonus: existing?.annualSenateStipendBonus ?? 0,
    history: existing?.history ?? [],
  };
}

export interface SenateLobbyActionResult {
  state: CharacterState;
  success: boolean;
  message: string;
}

export function executeSenateLobbyAction(
  state: CharacterState,
  actionId: SenateLobbyActionId,
  catalog: GameCatalog,
  rng: () => number = Math.random
): SenateLobbyActionResult {
  if (!state.alive) {
    return { state, success: false, message: 'Character is deceased.' };
  }
  if (state.prison) {
    return {
      state,
      success: false,
      message: 'Cannot lobby or vote on the Senate floor while imprisoned.',
    };
  }
  const senateGate = checkSenateFloorDutyAccess(state, catalog);
  if (!senateGate.allowed) {
    return { state, success: false, message: senateGate.reason! };
  }
  const chamber = ensureSenateChamberState(state, catalog);
  const bill = chamber.activeBill!;

  if (actionId === 'toggle_stance') {
    const nextStance: 'aye' | 'nay' = bill.playerStance === 'aye' ? 'nay' : 'aye';
    const nextChamber: SenateChamberState = {
      ...chamber,
      activeBill: {
        ...bill,
        playerStance: nextStance,
      },
    };
    return {
      state: {
        ...state,
        senateChamberState: nextChamber,
      },
      success: true,
      message: `Switched your floor whip position to ${nextStance === 'aye' ? 'SUPPORT (AYE)' : 'OPPOSE (NAY)'} on "${bill.title}".`,
    };
  }

  if (state.actionsRemaining <= 0) {
    return {
      state,
      success: false,
      message: 'No annual actions remaining. Advance to the next year first.',
    };
  }

  const dir = bill.playerStance === 'aye' ? 1 : -1;

  if (actionId === 'persuade_delegation') {
    const swing = Math.round(
      11 + (state.stats.charisma + state.stats.intellect) * 0.06 + rng() * 4
    );
    const nextSupport = clamp(bill.supportPct + dir * swing, 5, 96);
    const nextChamber: SenateChamberState = {
      ...chamber,
      activeBill: {
        ...bill,
        supportPct: nextSupport,
        lobbyActionsThisBill: bill.lobbyActionsThisBill + 1,
      },
    };
    const msg = `Your floor address persuaded key Core and Mid-Rim delegations, shifting chamber support by ${dir > 0 ? `+${swing}%` : `-${swing}%`} to ${nextSupport}% Aye (+2 Charisma, +6 Promotion Merit).`;
    return {
      state: {
        ...state,
        promotionMerit: clamp((state.promotionMerit ?? 0) + 6, 0, 100),
        stats: {
          ...state.stats,
          charisma: clamp(state.stats.charisma + 2, 0, 100),
        },
        actionsRemaining: state.actionsRemaining - 1,
        senateChamberState: nextChamber,
        chronicle: [
          {
            id: `chr_sen_persuade_${state.currentYear}_${bill.lobbyActionsThisBill}`,
            year: state.currentYear,
            age: state.age,
            type: 'faction',
            title: 'Senate Rotunda Floor Speech',
            body: msg,
          },
          ...state.chronicle,
        ],
      },
      success: true,
      message: msg,
    };
  }

  if (actionId === 'bribe_bloc') {
    const bribeCost = 3500;
    if (state.credits < bribeCost) {
      return {
        state,
        success: false,
        message: `Requires ${bribeCost.toLocaleString()} cr to fund Corporate Sector patronage.`,
      };
    }
    const swing = Math.round(17 + rng() * 6);
    const nextSupport = clamp(bill.supportPct + dir * swing, 5, 96);
    const nextChamber: SenateChamberState = {
      ...chamber,
      activeBill: {
        ...bill,
        supportPct: nextSupport,
        lobbyActionsThisBill: bill.lobbyActionsThisBill + 1,
      },
    };
    const msg = `You funneled ${bribeCost.toLocaleString()} cr in Trade Federation & Corporate Sector patronage, swinging votes by ${dir > 0 ? `+${swing}%` : `-${swing}%`} to ${nextSupport}% Aye (+8 Political Corruption).`;
    return {
      state: {
        ...state,
        credits: state.credits - bribeCost,
        politicalCorruption: clamp(state.politicalCorruption + 8, 0, 100),
        actionsRemaining: state.actionsRemaining - 1,
        senateChamberState: nextChamber,
        chronicle: [
          {
            id: `chr_sen_bribe_${state.currentYear}_${bill.lobbyActionsThisBill}`,
            year: state.currentYear,
            age: state.age,
            type: 'faction',
            title: 'Senate Backroom Patronage',
            body: msg,
          },
          ...state.chronicle,
        ],
      },
      success: true,
      message: msg,
    };
  }

  if (actionId === 'coerce_rivals') {
    const leverageScore = Math.max(state.stats.combat, state.forceLevel);
    const swing = Math.round(16 + leverageScore * 0.08 + rng() * 5);
    const nextSupport = clamp(bill.supportPct + dir * swing, 5, 96);
    const nextChamber: SenateChamberState = {
      ...chamber,
      activeBill: {
        ...bill,
        supportPct: nextSupport,
        lobbyActionsThisBill: bill.lobbyActionsThisBill + 1,
      },
    };
    const methodLabel =
      state.forceSensitive && state.forceLevel >= 35
        ? 'subtle Force mind tricks and blackmail holos'
        : 'compromised intelligence dossiers and security pressure';
    const msg = `Using ${methodLabel}, you pressured wavering senators into line, shifting support by ${dir > 0 ? `+${swing}%` : `-${swing}%`} to ${nextSupport}% Aye (+6 Galactic Heat).`;
    return {
      state: {
        ...state,
        galactic_heat: clamp((state.galactic_heat ?? 0) + 6, 0, 100),
        actionsRemaining: state.actionsRemaining - 1,
        senateChamberState: nextChamber,
        chronicle: [
          {
            id: `chr_sen_coerce_${state.currentYear}_${bill.lobbyActionsThisBill}`,
            year: state.currentYear,
            age: state.age,
            type: 'faction',
            title: 'Senate Opposition Coerced',
            body: msg,
          },
          ...state.chronicle,
        ],
      },
      success: true,
      message: msg,
    };
  }

  if (actionId === 'call_roll_vote') {
    const rankBias = (state.highestRankTier ?? 1) * 0.6 * dir;
    const finalSupport = clamp(
      Math.round(bill.supportPct + rankBias + (rng() * 6 - 3)),
      3,
      98
    );
    const passed = finalSupport >= 51;
    const playerWon =
      (passed && bill.playerStance === 'aye') ||
      (!passed && bill.playerStance === 'nay');

    const nextHistory = [
      {
        billId: bill.id,
        title: bill.title,
        year: state.currentYear,
        passed,
        finalSupportPct: finalSupport,
        playerStance: bill.playerStance,
        playerWonVote: playerWon,
      },
      ...chamber.history,
    ].slice(0, 12);

    const nextBill = generateActiveBillForYear(state, nextHistory.length + 1);

    let nextCredits = state.credits;
    let nextRep = state.factionRep[state.factionId] ?? 0;
    let nextMerit = state.promotionMerit ?? 0;
    let nextStipend = chamber.annualSenateStipendBonus;
    let nextHeat = state.galactic_heat ?? 0;
    let nextStats = { ...state.stats };
    let nextFp = state.forcePathState ? { ...state.forcePathState } : undefined;

    if (playerWon) {
      const payout =
        bill.category === 'superproject' && passed
          ? 12000
          : bill.category === 'taxation'
            ? 10000
            : 8000;
      nextCredits += payout;
      nextRep = clamp(nextRep + 12, -100, 100);
      nextMerit = clamp(nextMerit + 14, 0, 100);
      nextStipend += 600;
      nextStats.charisma = clamp(nextStats.charisma + 3, 0, 100);
      if (bill.category === 'military' && passed) {
        nextStats.combat = clamp(nextStats.combat + 4, 0, 100);
      }
      if (bill.category === 'taxation' && !passed) {
        nextHeat = clamp(nextHeat - 12, 0, 100);
      }
      if (bill.category === 'force_oversight' && !passed && nextFp) {
        nextFp.inquisitorScrutiny = clamp(nextFp.inquisitorScrutiny - 25, 0, 100);
      }
    } else {
      nextStats.morale = clamp(nextStats.morale - 4, 0, 100);
      nextMerit = clamp(nextMerit + 3, 0, 100);
    }

    const nextChamber: SenateChamberState = {
      activeBill: nextBill,
      billsPassedCount: chamber.billsPassedCount + (passed ? 1 : 0),
      billsDefeatedCount: chamber.billsDefeatedCount + (passed ? 0 : 1),
      annualSenateStipendBonus: nextStipend,
      history: nextHistory,
    };

    const outcomeVerb = passed ? 'PASSED' : 'WAS DEFEATED';
    const msg = playerWon
      ? `Roll Call Vote Complete: "${bill.title}" ${outcomeVerb} (${finalSupport}% Aye)! Your floor coalition triumphed (+8,000–12,000 cr grant, +600 cr/yr Senate stipend, +12 Faction Rep, +14 Promotion Merit).`
      : `Roll Call Vote Complete: "${bill.title}" ${outcomeVerb} (${finalSupport}% Aye), going against your ${bill.playerStance.toUpperCase()} whip position.`;

    return {
      state: {
        ...state,
        credits: nextCredits,
        peakCredits: Math.max(state.peakCredits, nextCredits),
        galactic_heat: nextHeat,
        promotionMerit: nextMerit,
        stats: nextStats,
        factionRep: {
          ...state.factionRep,
          [state.factionId]: nextRep,
        },
        forcePathState: nextFp ?? state.forcePathState,
        actionsRemaining: state.actionsRemaining - 1,
        senateChamberState: nextChamber,
        chronicle: [
          {
            id: `chr_sen_vote_${state.currentYear}_${bill.id}`,
            year: state.currentYear,
            age: state.age,
            type: playerWon ? 'milestone' : 'faction',
            title: `Senate Roll Call: ${bill.title} (${passed ? 'Passed' : 'Defeated'})`,
            body: msg,
          },
          ...state.chronicle,
        ],
      },
      success: playerWon,
      message: msg,
    };
  }

  return { state, success: false, message: 'Unknown Senate floor action.' };
}
