import type { RngFn } from '../enginePrimitives';
import { clampRange as clamp } from '../limits';
import type {
  CharacterState,
  ForcePathActionId,
  ForcePathState,
  GameCatalog,
  JediOrderTitle,
  JediTrialId,
  JobData,
  SithRuleRole,
} from '../types';
import { checkForcePathActionAccess } from '../ageAndRoleGates';
import { recordGameplayDivergenceSignal } from '../divergenceEngine';
import { getLoadoutCheckBonuses } from '../sandbox/loadouts';
import { scaleRewardByMultiplier, spendActionPoint } from '../actionPoints';
import { applyScaledStatMods, enforceAttributeHardCaps } from '../statGrowth';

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
  if (job.faction !== 'jedi_order' || job.civilianInstitution) return null;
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
  rng: RngFn = Math.random,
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
  rng: RngFn = Math.random,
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
  rng: RngFn = Math.random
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
