import type {
  ActiveSenateLawImpactItem,
  ActiveSenatePolicySummary,
  CharacterState,
  ChronicleEntry,
  EnactedSenateLaw,
  ForcePathActionId,
  ForcePathState,
  GameCatalog,
  JediOrderTitle,
  JediTrialId,
  JobData,
  SenateBillRecord,
  SenateChamberState,
  SenateLawApplicabilityScope,
  SenateLawPolicyEffects,
  SenateLobbyActionId,
  SithRuleRole,
} from './types';
import {
  checkForcePathActionAccess,
  checkSenateFloorDutyAccess,
} from './ageAndRoleGates';
import { recordGameplayDivergenceSignal } from './divergenceEngine';
import { getLoadoutCheckBonuses } from './sandboxFeatures';
import { scaleRewardByMultiplier, spendActionPoint } from './actionPoints';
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
  const result = executeForcePathActionCore(state, actionId, catalog, rng, options);
  if (!result.success) return result;
  const tilt: 'light' | 'dark' | 'neutral' =
    actionId.startsWith('jedi_') || actionId.includes('hidden_path')
      ? 'light'
      : actionId.startsWith('sith_') || actionId.includes('rule_of_two') || actionId.includes('apprentice')
        ? 'dark'
        : 'neutral';
  return {
    ...result,
    state: recordGameplayDivergenceSignal(
      result.state,
      {
        kind: 'force_milestone',
        actionLabel: actionId.replaceAll('_', ' '),
        alignmentTilt: tilt,
      },
      catalog
    ),
  };
}

function executeForcePathActionCore(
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

  const forceApSpend = spendActionPoint(state, `force:${actionId}`, 1);
  if (!forceApSpend.allowed) {
    return {
      state,
      success: false,
      message: forceApSpend.message ?? 'No annual actions remaining. Advance to the next year first.',
    };
  }
  const forceMult = forceApSpend.multiplier;
  state = forceApSpend.state;

  if (actionId === 'walk_hidden_path') {
    const nextScrutiny = clamp(fp.inquisitorScrutiny - 32, 0, 100);
    const saved = fp.hiddenPathSavedCount + 1;
    const stipend = scaleRewardByMultiplier(4200, forceMult);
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
        forceLevel: state.forceSensitive ? scaleRewardByMultiplier(3, forceMult) : 0,
        morale: scaleRewardByMultiplier(6, forceMult),
        charisma: scaleRewardByMultiplier(2, forceMult),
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

interface BillLawOutcomeTemplate {
  lawKey: string;
  title: string;
  durationYears: number;
  scope: SenateLawApplicabilityScope;
  appliesToLabel: string;
  effectSummary: string;
  effects: SenateLawPolicyEffects;
}

interface BillTemplate {
  idSuffix: string;
  title: string;
  category: SenateBillRecord['category'];
  baseSupportPct: number;
  summary: string;
  ayeEffectSummary: string;
  nayEffectSummary: string;
  ayeLaw: BillLawOutcomeTemplate;
  nayLaw: BillLawOutcomeTemplate;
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
    ayeLaw: {
      lawKey: 'senate_military_surge_aye',
      title: 'Sector Fleet Surge Act',
      durationYears: 5,
      scope: 'military_and_underworld',
      appliesToLabel: 'Military, Taxpayers & Underworld',
      effectSummary: '+12% Military/Fleet Salary · +4% Sector Taxes · +3/yr Underworld Heat',
      effects: {
        militarySalaryPct: 0.12,
        taxCostPct: 0.04,
        underworldHeatDelta: 3,
      },
    },
    nayLaw: {
      lawKey: 'senate_military_surge_nay',
      title: 'Demilitarization Peace Dividend',
      durationYears: 4,
      scope: 'all_citizens',
      appliesToLabel: 'All Citizens',
      effectSummary: '-8% Sector Taxes & Living Costs · -2/yr Galactic Heat · +2/yr Morale',
      effects: {
        taxCostPct: -0.08,
        annualHeatDelta: -2,
        moraleAnnualDelta: 2,
      },
    },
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
    ayeLaw: {
      lawKey: 'senate_outer_rim_tariff_aye',
      title: 'Outer Rim Customs & Tariff Act',
      durationYears: 5,
      scope: 'travelers_and_merchants',
      appliesToLabel: 'Travelers, Taxpayers & Officials',
      effectSummary: '+14% Hyperlane Travel Fares · +8% Sector Taxes · +1,000 cr/yr Office Stipend',
      effects: {
        travelFarePct: 0.14,
        taxCostPct: 0.08,
        annualStipendDelta: 1000,
      },
    },
    nayLaw: {
      lawKey: 'senate_outer_rim_tariff_nay',
      title: 'Free Hyperlane Trade Accord',
      durationYears: 5,
      scope: 'travelers_and_merchants',
      appliesToLabel: 'All Citizens & Travelers',
      effectSummary: '-18% Hyperlane Travel Fares · +6% Citizen Salary · -6% Sector Taxes',
      effects: {
        travelFarePct: -0.18,
        salaryPct: 0.06,
        taxCostPct: -0.06,
      },
    },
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
    ayeLaw: {
      lawKey: 'senate_force_jurisdiction_aye',
      title: 'Force Registry & Oversight Statute',
      durationYears: 5,
      scope: 'force_sensitives',
      appliesToLabel: 'Force-Sensitives & Officials',
      effectSummary: '+6/yr Inquisitorius Scrutiny · +8% Force Training Risk · +1,200 cr/yr Civil Stipend',
      effects: {
        inquisitorScrutinyDelta: 6,
        forceTrainingRiskDelta: 8,
        annualStipendDelta: 1200,
      },
    },
    nayLaw: {
      lawKey: 'senate_force_jurisdiction_nay',
      title: 'Temple Sanctuary & Autonomy Charter',
      durationYears: 5,
      scope: 'force_sensitives',
      appliesToLabel: 'Force-Sensitives & Citizens',
      effectSummary: '-8/yr Inquisitorius Scrutiny · -8% Force Training Risk · +2/yr Morale',
      effects: {
        inquisitorScrutinyDelta: -8,
        forceTrainingRiskDelta: -8,
        moraleAnnualDelta: 2,
      },
    },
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
    ayeLaw: {
      lawKey: 'senate_orbital_superproject_aye',
      title: 'Orbital Shipyard Construction Levy',
      durationYears: 5,
      scope: 'all_citizens',
      appliesToLabel: 'Workers, Taxpayers & Underworld',
      effectSummary: '+10% Citizen Salary · +10% Sector Taxes · +2/yr Underworld Heat',
      effects: {
        salaryPct: 0.1,
        taxCostPct: 0.1,
        underworldHeatDelta: 2,
      },
    },
    nayLaw: {
      lawKey: 'senate_orbital_superproject_nay',
      title: 'Civic Infrastructure Reallocation',
      durationYears: 4,
      scope: 'all_citizens',
      appliesToLabel: 'All Citizens & Travelers',
      effectSummary: '-10% Sector Taxes & Living Costs · -10% Hyperlane Travel Fares · +2/yr Morale',
      effects: {
        taxCostPct: -0.1,
        travelFarePct: -0.1,
        moraleAnnualDelta: 2,
      },
    },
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
    ayeLaw: {
      lawKey: 'senate_emergency_powers_aye',
      title: 'Executive War-Powers Mandate',
      durationYears: 5,
      scope: 'political_and_civic',
      appliesToLabel: 'Officials, Candidates & Underworld',
      effectSummary: '+1,600 cr/yr Office Stipend · +8% Campaign Scandal Risk · +4/yr Underworld Heat',
      effects: {
        annualStipendDelta: 1600,
        campaignScandalRiskDelta: 8,
        underworldHeatDelta: 4,
      },
    },
    nayLaw: {
      lawKey: 'senate_emergency_powers_nay',
      title: 'Constitutional Safeguards Resolution',
      durationYears: 5,
      scope: 'political_and_civic',
      appliesToLabel: 'Candidates & All Citizens',
      effectSummary: '-10% Campaign Scandal Risk · -2/yr Galactic Heat · +3/yr Morale',
      effects: {
        campaignScandalRiskDelta: -10,
        annualHeatDelta: -2,
        moraleAnnualDelta: 3,
      },
    },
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
    ayeLaw: {
      lawKey: 'senate_refugee_relief_aye',
      title: 'Galactic Relief & Bacta Subsidy Act',
      durationYears: 5,
      scope: 'all_citizens',
      appliesToLabel: 'All Citizens & Travelers',
      effectSummary: '-12% Sector Taxes & Living Costs · -8% Hyperlane Travel Fares · +3/yr Morale',
      effects: {
        taxCostPct: -0.12,
        travelFarePct: -0.08,
        moraleAnnualDelta: 3,
      },
    },
    nayLaw: {
      lawKey: 'senate_refugee_relief_nay',
      title: 'Fiscal Austerity & Treasury Act',
      durationYears: 4,
      scope: 'all_citizens',
      appliesToLabel: 'Workers, Taxpayers & Officials',
      effectSummary: '+8% Citizen Salary · +6% Sector Taxes · +900 cr/yr Office Stipend',
      effects: {
        salaryPct: 0.08,
        taxCostPct: 0.06,
        annualStipendDelta: 900,
      },
    },
  },
];

function findBillTemplateForRecord(bill: SenateBillRecord): BillTemplate | undefined {
  return (
    SENATE_BILLS_POOL.find((tpl) => bill.id.includes(`_${tpl.idSuffix}_`)) ??
    SENATE_BILLS_POOL.find((tpl) => tpl.title === bill.title) ??
    SENATE_BILLS_POOL.find((tpl) => tpl.category === bill.category)
  );
}

const UNDERWORLD_FACTIONS = new Set([
  'hutt_cartel',
  'black_sun',
  'criminal_syndicate',
  'crimson_dawn',
  'pyke_syndicate',
  'bounty_hunters_guild',
]);

function isMilitaryRole(job: JobData | undefined): boolean {
  if (!job) return false;
  const hay = `${job.title} ${job.rankLabel} ${job.description}`.toLowerCase();
  return /military|fleet|navy|naval|army|trooper|commando|admiral|general|commander|captain|pilot|squadron|guard|security|defense|inquisitor|militia|vanguard/.test(
    hay
  );
}

function isPoliticalRole(job: JobData | undefined): boolean {
  if (!job) return false;
  const hay = `${job.title} ${job.rankLabel} ${job.description}`.toLowerCase();
  return /senat|governor|chancellor|minister|diplomat|moff|vizier|prefect|magistrate|council|envoy|politic|delegate|speaker/.test(
    hay
  );
}

function isUnderworldRole(job: JobData | undefined): boolean {
  if (!job) return false;
  const hay = `${job.title} ${job.rankLabel} ${job.description}`.toLowerCase();
  return /smuggl|bounty|pirate|cartel|syndicate|assassin|slicer|crime|spice|enforcer|vigo|daimyo|underboss|merc/.test(
    hay
  );
}

/**
 * Registers or refreshes an enacted Senate law inside senateChamberState.activeLaws (max 6 concurrent statutes).
 */
export function registerEnactedSenateLaw(
  state: CharacterState,
  law: EnactedSenateLaw
): SenateChamberState {
  const existing = ensureSenateChamberState(state);
  const filtered = (existing.activeLaws ?? []).filter(
    (entry) => entry.lawKey !== law.lawKey && entry.expiresYear > state.currentYear
  );
  return {
    ...existing,
    activeLaws: [law, ...filtered].slice(0, 6),
  };
}

/**
 * Evaluates all active Senate statutes against the player's current role, faction,
 * Force sensitivity, heat/underworld standing, and political campaigns.
 */
export function computeActiveSenateLawEffects(
  state: CharacterState,
  catalog?: GameCatalog
): ActiveSenatePolicySummary {
  const rawLaws = state.senateChamberState?.activeLaws ?? [];
  const liveLaws = rawLaws.filter((law) => law.expiresYear > state.currentYear);

  const activeJob =
    !state.prison && state.currentJobId && catalog
      ? catalog.jobs.find((j) => j.id === state.currentJobId)
      : undefined;
  const isElectedActiveJob = Boolean(
    !state.prison &&
      state.electionState?.heldOffice &&
      state.currentJobId &&
      (state.currentJobId === state.electionState.heldOffice.linkedJobId ||
        state.currentJobId.startsWith('elected_'))
  );
  const isAdult = state.age >= 18;
  const isEmployed = Boolean(state.currentJobId && !state.prison);
  const inMilitary = isMilitaryRole(activeJob);
  const inPolitics =
    isElectedActiveJob ||
    isPoliticalRole(activeJob) ||
    Boolean(state.electionState?.heldOffice) ||
    (state.senateChamberState?.billsPassedCount ?? 0) > 0;
  const hasCampaignOrOffice =
    Boolean(state.electionState?.activeCampaign) || Boolean(state.electionState?.heldOffice);
  const isUnderworld =
    UNDERWORLD_FACTIONS.has(state.factionId) ||
    isUnderworldRole(activeJob) ||
    (state.galactic_heat ?? 0) >= 10 ||
    (state.criminalRecord ?? 0) > 0;
  const canTravel = state.age >= 14 && !state.prison;

  let salaryPct = 0;
  let taxCostPct = 0;
  let travelFarePct = 0;
  let annualHeatDelta = 0;
  let inquisitorScrutinyDelta = 0;
  let forceTrainingRiskDelta = 0;
  let moraleAnnualDelta = 0;
  let annualStipendDelta = 0;
  let campaignScandalRiskDelta = 0;

  const activeLaws: ActiveSenateLawImpactItem[] = [];
  let applicableCount = 0;

  for (const law of liveLaws) {
    const e = law.effects;
    const appliedPieces: string[] = [];

    if (e.salaryPct && isEmployed) {
      salaryPct += e.salaryPct;
      appliedPieces.push(`${e.salaryPct > 0 ? '+' : ''}${Math.round(e.salaryPct * 100)}% Salary`);
    }
    if (e.militarySalaryPct && isEmployed && inMilitary) {
      salaryPct += e.militarySalaryPct;
      appliedPieces.push(
        `${e.militarySalaryPct > 0 ? '+' : ''}${Math.round(e.militarySalaryPct * 100)}% Military Pay`
      );
    }
    if (e.taxCostPct && isAdult && !state.prison) {
      taxCostPct += e.taxCostPct;
      appliedPieces.push(`${e.taxCostPct > 0 ? '+' : ''}${Math.round(e.taxCostPct * 100)}% Taxes/Living`);
    }
    if (e.travelFarePct && canTravel) {
      travelFarePct += e.travelFarePct;
      appliedPieces.push(
        `${e.travelFarePct > 0 ? '+' : ''}${Math.round(e.travelFarePct * 100)}% Travel Fares`
      );
    }
    if (e.annualHeatDelta && !state.prison) {
      annualHeatDelta += e.annualHeatDelta;
      appliedPieces.push(`${e.annualHeatDelta > 0 ? '+' : ''}${e.annualHeatDelta}/yr Heat`);
    }
    if (e.underworldHeatDelta && !state.prison && isUnderworld) {
      annualHeatDelta += e.underworldHeatDelta;
      appliedPieces.push(
        `${e.underworldHeatDelta > 0 ? '+' : ''}${e.underworldHeatDelta}/yr Underworld Heat`
      );
    }
    if (e.inquisitorScrutinyDelta && state.forceSensitive && !state.prison) {
      inquisitorScrutinyDelta += e.inquisitorScrutinyDelta;
      appliedPieces.push(
        `${e.inquisitorScrutinyDelta > 0 ? '+' : ''}${e.inquisitorScrutinyDelta}/yr Scrutiny`
      );
    }
    if (e.forceTrainingRiskDelta && state.forceSensitive && !state.prison) {
      forceTrainingRiskDelta += e.forceTrainingRiskDelta;
      appliedPieces.push(
        `${e.forceTrainingRiskDelta > 0 ? '+' : ''}${e.forceTrainingRiskDelta}% Force Risk`
      );
    }
    if (e.annualStipendDelta && !state.prison && inPolitics) {
      annualStipendDelta += e.annualStipendDelta;
      appliedPieces.push(`+${e.annualStipendDelta.toLocaleString()} cr/yr Stipend`);
    }
    if (e.campaignScandalRiskDelta && hasCampaignOrOffice) {
      campaignScandalRiskDelta += e.campaignScandalRiskDelta;
      appliedPieces.push(
        `${e.campaignScandalRiskDelta > 0 ? '+' : ''}${e.campaignScandalRiskDelta}% Scandal Risk`
      );
    }
    if (e.moraleAnnualDelta && !state.prison) {
      moraleAnnualDelta += e.moraleAnnualDelta;
      appliedPieces.push(
        `${e.moraleAnnualDelta > 0 ? '+' : ''}${e.moraleAnnualDelta}/yr Morale`
      );
    }

    const appliesToPlayer = appliedPieces.length > 0;
    if (appliesToPlayer) applicableCount += 1;

    activeLaws.push({
      law,
      yearsRemaining: Math.max(1, law.expiresYear - state.currentYear),
      appliesToPlayer,
      applicabilityNote: appliesToPlayer
        ? `Affecting you: ${appliedPieces.join(' · ')}`
        : `Active galaxy-wide (${law.appliesToLabel}) — minimal direct impact on your current role`,
    });
  }

  salaryPct = clamp(Number(salaryPct.toFixed(4)), -0.25, 0.35);
  taxCostPct = clamp(Number(taxCostPct.toFixed(4)), -0.3, 0.35);
  travelFarePct = clamp(Number(travelFarePct.toFixed(4)), -0.35, 0.35);
  campaignScandalRiskDelta = clamp(campaignScandalRiskDelta, -18, 18);
  forceTrainingRiskDelta = clamp(forceTrainingRiskDelta, -18, 18);

  const highlights: string[] = [];
  if (salaryPct !== 0) {
    highlights.push(`${salaryPct > 0 ? '+' : ''}${Math.round(salaryPct * 100)}% Salary`);
  }
  if (taxCostPct !== 0) {
    highlights.push(`${taxCostPct > 0 ? '+' : ''}${Math.round(taxCostPct * 100)}% Taxes & Living`);
  }
  if (travelFarePct !== 0) {
    highlights.push(`${travelFarePct > 0 ? '+' : ''}${Math.round(travelFarePct * 100)}% Hyperlane Fares`);
  }
  if (annualStipendDelta !== 0) {
    highlights.push(`+${annualStipendDelta.toLocaleString()} cr/yr Law Stipend`);
  }
  if (annualHeatDelta !== 0) {
    highlights.push(`${annualHeatDelta > 0 ? '+' : ''}${annualHeatDelta}/yr Heat`);
  }
  if (inquisitorScrutinyDelta !== 0) {
    highlights.push(
      `${inquisitorScrutinyDelta > 0 ? '+' : ''}${inquisitorScrutinyDelta}/yr Force Scrutiny`
    );
  }
  if (forceTrainingRiskDelta !== 0) {
    highlights.push(
      `${forceTrainingRiskDelta > 0 ? '+' : ''}${forceTrainingRiskDelta}% Force Training Risk`
    );
  }
  if (campaignScandalRiskDelta !== 0) {
    highlights.push(
      `${campaignScandalRiskDelta > 0 ? '+' : ''}${campaignScandalRiskDelta}% Scandal Risk`
    );
  }
  if (moraleAnnualDelta !== 0) {
    highlights.push(`${moraleAnnualDelta > 0 ? '+' : ''}${moraleAnnualDelta}/yr Morale`);
  }

  return {
    activeLaws,
    applicableCount,
    salaryPct,
    taxCostPct,
    travelFarePct,
    annualHeatDelta,
    inquisitorScrutinyDelta,
    forceTrainingRiskDelta,
    moraleAnnualDelta,
    annualStipendDelta,
    campaignScandalRiskDelta,
    highlights,
  };
}

/**
 * Expires sunsetting Senate statutes at the turn of a new galactic year and emits Chronicle notices.
 */
export function tickActiveSenateLawsOnAgeUp(
  state: CharacterState,
  nextYear: number,
  nextAge: number
): {
  senateChamberState: SenateChamberState | undefined;
  expiredChronicleEntries: ChronicleEntry[];
} {
  const existing = state.senateChamberState;
  if (!existing?.activeLaws || existing.activeLaws.length === 0) {
    return { senateChamberState: existing, expiredChronicleEntries: [] };
  }
  const remaining: EnactedSenateLaw[] = [];
  const expiredChronicleEntries: ChronicleEntry[] = [];
  for (const law of existing.activeLaws) {
    if (nextYear >= law.expiresYear) {
      expiredChronicleEntries.push({
        id: `chr_law_sunset_${nextYear}_${law.id}`,
        year: nextYear,
        age: nextAge,
        type: 'faction',
        title: `Statute Sunset: ${law.title}`,
        body: `The ${law.durationYears}-year statutory term of "${law.title}" (${law.effectSummary}) has expired in ${law.chamberName}.`,
      });
    } else {
      remaining.push(law);
    }
  }
  if (expiredChronicleEntries.length === 0) {
    return { senateChamberState: existing, expiredChronicleEntries: [] };
  }
  return {
    senateChamberState: {
      ...existing,
      activeLaws: remaining,
    },
    expiredChronicleEntries,
  };
}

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
    ayeLawSummary: `${tpl.ayeLaw.title} (${tpl.ayeLaw.durationYears} yrs): ${tpl.ayeLaw.effectSummary}`,
    nayLawSummary: `${tpl.nayLaw.title} (${tpl.nayLaw.durationYears} yrs): ${tpl.nayLaw.effectSummary}`,
  };
}

export function ensureSenateChamberState(
  state: CharacterState,
  catalog?: GameCatalog
): SenateChamberState {
  void catalog;
  const existing = state.senateChamberState;
  if (existing && existing.activeBill) {
    const tpl = findBillTemplateForRecord(existing.activeBill);
    return {
      ...existing,
      activeLaws: existing.activeLaws ?? [],
      activeBill: {
        ...existing.activeBill,
        chamberName: getChamberTitleForEra(state),
        ayeLawSummary:
          existing.activeBill.ayeLawSummary ??
          (tpl
            ? `${tpl.ayeLaw.title} (${tpl.ayeLaw.durationYears} yrs): ${tpl.ayeLaw.effectSummary}`
            : undefined),
        nayLawSummary:
          existing.activeBill.nayLawSummary ??
          (tpl
            ? `${tpl.nayLaw.title} (${tpl.nayLaw.durationYears} yrs): ${tpl.nayLaw.effectSummary}`
            : undefined),
      },
    };
  }
  return {
    activeBill: generateActiveBillForYear(state, existing?.history.length ?? 0),
    billsPassedCount: existing?.billsPassedCount ?? 0,
    billsDefeatedCount: existing?.billsDefeatedCount ?? 0,
    annualSenateStipendBonus: existing?.annualSenateStipendBonus ?? 0,
    history: existing?.history ?? [],
    activeLaws: existing?.activeLaws ?? [],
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

  if (actionId === 'bribe_bloc' && state.credits < 3500) {
    return {
      state,
      success: false,
      message: 'Requires 3,500 cr to fund Corporate Sector patronage.',
    };
  }

  const senateApSpend = spendActionPoint(state, `senate:${actionId}`, 1);
  if (!senateApSpend.allowed) {
    return {
      state,
      success: false,
      message: senateApSpend.message ?? 'No annual actions remaining. Advance to the next year first.',
    };
  }
  const senateMult = senateApSpend.multiplier;
  state = senateApSpend.state;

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
        promotionMerit: clamp((state.promotionMerit ?? 0) + scaleRewardByMultiplier(6, senateMult), 0, 100),
        stats: {
          ...state.stats,
          charisma: clamp(state.stats.charisma + scaleRewardByMultiplier(2, senateMult), 0, 100),
        },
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

    const tpl = findBillTemplateForRecord(bill);
    const chosenLawTpl = tpl ? (passed ? tpl.ayeLaw : tpl.nayLaw) : null;
    const enactedLaw: EnactedSenateLaw | null = chosenLawTpl
      ? {
          id: `law_${Math.abs(state.currentYear)}_${chosenLawTpl.lawKey}`,
          lawKey: chosenLawTpl.lawKey,
          title: chosenLawTpl.title,
          chamberName: bill.chamberName,
          source: 'senate_floor',
          category: bill.category,
          enactedYear: state.currentYear,
          expiresYear: state.currentYear + chosenLawTpl.durationYears,
          durationYears: chosenLawTpl.durationYears,
          scope: chosenLawTpl.scope,
          appliesToLabel: chosenLawTpl.appliesToLabel,
          effectSummary: chosenLawTpl.effectSummary,
          effects: { ...chosenLawTpl.effects },
        }
      : null;

    const existingActiveLaws = (chamber.activeLaws ?? []).filter(
      (l) => l.expiresYear > state.currentYear && (!enactedLaw || l.lawKey !== enactedLaw.lawKey)
    );
    const nextActiveLaws = enactedLaw
      ? [enactedLaw, ...existingActiveLaws].slice(0, 6)
      : existingActiveLaws;

    const nextChamber: SenateChamberState = {
      activeBill: nextBill,
      billsPassedCount: chamber.billsPassedCount + (passed ? 1 : 0),
      billsDefeatedCount: chamber.billsDefeatedCount + (passed ? 0 : 1),
      annualSenateStipendBonus: nextStipend,
      history: nextHistory,
      activeLaws: nextActiveLaws,
    };

    const outcomeVerb = passed ? 'PASSED' : 'WAS DEFEATED';
    const lawClause = enactedLaw
      ? ` Enacted Law (${enactedLaw.durationYears} yrs): ${enactedLaw.title} — ${enactedLaw.effectSummary}.`
      : '';
    const msg = playerWon
      ? `Roll Call Vote Complete: "${bill.title}" ${outcomeVerb} (${finalSupport}% Aye)! Your floor coalition triumphed (+8,000–12,000 cr grant, +600 cr/yr Senate stipend, +12 Faction Rep, +14 Promotion Merit).${lawClause}`
      : `Roll Call Vote Complete: "${bill.title}" ${outcomeVerb} (${finalSupport}% Aye), going against your ${bill.playerStance.toUpperCase()} whip position.${lawClause}`;

    let nextState: CharacterState = {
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
    };

    if (enactedLaw) {
      nextState = recordGameplayDivergenceSignal(
        nextState,
        {
          kind: 'legislation_enacted',
          lawTitle: enactedLaw.title,
          lawKey: enactedLaw.lawKey,
        },
        catalog
      );
    }

    return {
      state: nextState,
      success: playerWon,
      message: msg,
    };
  }

  return { state, success: false, message: 'Unknown Senate floor action.' };
}
