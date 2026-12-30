import { clampInteger } from './limits';
import type { CharacterState, MinigameType } from './types';

export type TacticalApproachId = 'measured' | 'bold' | 'calculated';

export interface MinigameStakesContext {
  mode: 'fun' | 'job' | 'crime' | 'escape';
  type: MinigameType;
  title: string;
  subtitle?: string;
}

export interface TacticalApproachOption {
  id: TacticalApproachId;
  label: string;
  summary: string;
  winChancePct: number;
  projectedWinScore: [number, number];
  projectedLossScore: [number, number];
  riskTag: string;
}

export interface MinigameAutoResolveEstimate {
  primaryStatKey: 'combat' | 'intellect' | 'charisma' | 'health' | 'force';
  primaryStatLabel: string;
  primaryStatValue: number;
  storyStakeLine: string;
  consequenceNote: string;
  approaches: TacticalApproachOption[];
}

export interface MinigameAutoResolveResult {
  won: boolean;
  score: number;
  approach: TacticalApproachId;
  winChancePct: number;
  narrative: string;
}

interface GameDomainProfile {
  stat: 'combat' | 'intellect' | 'charisma' | 'health' | 'force';
  statLabel: string;
  stakeDomain: string;
  winScoreBase: number;
  lossScoreBase: number;
}

const MINIGAME_DOMAIN_PROFILES: Record<MinigameType, GameDomainProfile> = {
  sabacc: { stat: 'charisma', statLabel: 'Charisma', stakeDomain: 'high-stakes table credit and nerve', winScoreBase: 86, lossScoreBase: 42 },
  cantina_pazaak: { stat: 'charisma', statLabel: 'Charisma', stakeDomain: 'cantina purse and local rep', winScoreBase: 82, lossScoreBase: 40 },
  diplomacy_senate: { stat: 'charisma', statLabel: 'Charisma', stakeDomain: 'coalition leverage and floor standing', winScoreBase: 88, lossScoreBase: 44 },
  trade_arbitrage: { stat: 'intellect', statLabel: 'Intellect', stakeDomain: 'sector margin and brokerage credibility', winScoreBase: 85, lossScoreBase: 43 },
  lightsaber_duel: { stat: 'force', statLabel: 'Force & Combat', stakeDomain: 'blade mastery and personal survival', winScoreBase: 90, lossScoreBase: 38 },
  force_telekinesis: { stat: 'force', statLabel: 'Force Focus', stakeDomain: 'attunement discipline and composure', winScoreBase: 88, lossScoreBase: 40 },
  kyber_resonance: { stat: 'force', statLabel: 'Force Focus', stakeDomain: 'harmonic crystal calibration', winScoreBase: 86, lossScoreBase: 42 },
  holocron_alchemy: { stat: 'force', statLabel: 'Force & Intellect', stakeDomain: 'ancient archive resonance', winScoreBase: 87, lossScoreBase: 41 },
  starfighter_lock: { stat: 'combat', statLabel: 'Combat', stakeDomain: 'orbital airspace and squadron standing', winScoreBase: 89, lossScoreBase: 39 },
  turret_defense: { stat: 'combat', statLabel: 'Combat', stakeDomain: 'hull integrity under incoming fire', winScoreBase: 87, lossScoreBase: 38 },
  quickdraw_duel: { stat: 'combat', statLabel: 'Combat', stakeDomain: 'rim reputation and survival', winScoreBase: 88, lossScoreBase: 35 },
  tactical_skirmish: { stat: 'combat', statLabel: 'Combat', stakeDomain: 'ground objective and squad cohesion', winScoreBase: 88, lossScoreBase: 38 },
  trench_torpedo_run: { stat: 'combat', statLabel: 'Combat', stakeDomain: 'precision strike under heavy fire', winScoreBase: 91, lossScoreBase: 37 },
  bounty_tracking: { stat: 'combat', statLabel: 'Combat', stakeDomain: 'guild quarry capture and payout', winScoreBase: 86, lossScoreBase: 40 },
  shield_frequency_defense: { stat: 'combat', statLabel: 'Combat', stakeDomain: 'deflector grid survival under salvo', winScoreBase: 86, lossScoreBase: 40 },
  smuggler_run: { stat: 'combat', statLabel: 'Combat & Reflex', stakeDomain: 'blockade clearance and cargo margin', winScoreBase: 85, lossScoreBase: 41 },
  podrace_boost: { stat: 'health', statLabel: 'Reflex & Health', stakeDomain: 'circuit purse and thruster survival', winScoreBase: 87, lossScoreBase: 40 },
  tractor_escape: { stat: 'combat', statLabel: 'Combat & Reflex', stakeDomain: 'clean break from capital interdiction', winScoreBase: 86, lossScoreBase: 39 },
  laser_vault_heist: { stat: 'intellect', statLabel: 'Intellect', stakeDomain: 'vault take without tripping alarms', winScoreBase: 89, lossScoreBase: 36 },
  slicer_override: { stat: 'intellect', statLabel: 'Intellect', stakeDomain: 'clean breach without trace signatures', winScoreBase: 86, lossScoreBase: 41 },
  hyperdrive_calib: { stat: 'intellect', statLabel: 'Intellect', stakeDomain: 'safe jump coordinates and vessel wear', winScoreBase: 84, lossScoreBase: 43 },
  cargo_smuggle: { stat: 'intellect', statLabel: 'Intellect', stakeDomain: 'manifest concealment past customs', winScoreBase: 84, lossScoreBase: 42 },
  holo_decrypt: { stat: 'intellect', statLabel: 'Intellect', stakeDomain: 'recovered intelligence value', winScoreBase: 85, lossScoreBase: 42 },
  astromech_circuit: { stat: 'intellect', statLabel: 'Intellect', stakeDomain: 'relay uptime and diagnostic credit', winScoreBase: 83, lossScoreBase: 44 },
  hyperwave_intercept: { stat: 'intellect', statLabel: 'Intellect', stakeDomain: 'encrypted signal capture before blackout', winScoreBase: 86, lossScoreBase: 41 },
  imperial_code_cylinder: { stat: 'intellect', statLabel: 'Intellect', stakeDomain: 'clearance spoof past checkpoint audit', winScoreBase: 87, lossScoreBase: 39 },
  carbonite_calibration: { stat: 'intellect', statLabel: 'Intellect', stakeDomain: 'clean stasis lock without cargo loss', winScoreBase: 85, lossScoreBase: 41 },
  bacta_surgery: { stat: 'intellect', statLabel: 'Intellect & Care', stakeDomain: 'patient recovery and clinical standing', winScoreBase: 88, lossScoreBase: 42 },
  beskar_forging: { stat: 'health', statLabel: 'Health & Craft', stakeDomain: 'alloy purity and clan craftsmanship', winScoreBase: 86, lossScoreBase: 43 },
};

export function getMinigameDomainProfile(type: MinigameType): GameDomainProfile {
  return MINIGAME_DOMAIN_PROFILES[type] ?? {
    stat: 'intellect',
    statLabel: 'Intellect',
    stakeDomain: 'professional standing and outcome margin',
    winScoreBase: 85,
    lossScoreBase: 42,
  };
}

function resolveCharacterSkillScore(state: CharacterState | undefined, profile: GameDomainProfile): number {
  if (!state) return 55;
  switch (profile.stat) {
    case 'combat':
      return clampInteger(Math.round(state.stats.combat * 0.8 + state.stats.health * 0.2), 10, 100);
    case 'intellect':
      return clampInteger(state.stats.intellect, 10, 100);
    case 'charisma':
      return clampInteger(state.stats.charisma, 10, 100);
    case 'health':
      return clampInteger(Math.round(state.stats.health * 0.7 + state.stats.combat * 0.3), 10, 100);
    case 'force':
      return clampInteger(
        state.forceSensitive
          ? Math.round(Math.max(state.forceLevel, state.stats.combat) * 0.65 + state.stats.intellect * 0.35)
          : Math.round(state.stats.combat * 0.6 + state.stats.intellect * 0.4),
        10,
        100
      );
  }
}

function buildStoryStakeLine(
  state: CharacterState | undefined,
  context: MinigameStakesContext,
  profile: GameDomainProfile
): { storyStakeLine: string; consequenceNote: string } {
  const world = state?.homeworld || 'this sector';
  const name = state?.name?.split(' ')[0] || 'Your';
  if (context.mode === 'escape') {
    return {
      storyStakeLine: `Escape attempt on ${world} — ${profile.stakeDomain} decides whether you walk free.`,
      consequenceNote: 'Success breaks custody; failure tightens security and extends your sentence.',
    };
  }
  if (context.mode === 'crime') {
    return {
      storyStakeLine: `Underworld job on ${world} — ${profile.stakeDomain} is on the line.`,
      consequenceNote: 'Success pays out illicit profit and notoriety; failure risks heat or arrest.',
    };
  }
  if (context.mode === 'job') {
    return {
      storyStakeLine: `Career duty on ${world} — ${name}'s ${profile.stakeDomain} shapes this year's review.`,
      consequenceNote: 'Success boosts merit, pay, and reputation; failure stalls momentum.',
    };
  }
  return {
    storyStakeLine: `${world} encounter — ${profile.stakeDomain} hangs on this round.`,
    consequenceNote: 'Outcome feeds directly into your credits, morale, and chronicle.',
  };
}

export function estimateMinigameAutoResolve(
  state: CharacterState | undefined,
  context: MinigameStakesContext
): MinigameAutoResolveEstimate {
  const profile = getMinigameDomainProfile(context.type);
  const statVal = resolveCharacterSkillScore(state, profile);
  const moraleMod = state ? Math.round((state.stats.morale - 50) * 0.14) : 0;
  const modeDifficultyOffset =
    context.mode === 'escape' ? -8 : context.mode === 'crime' ? -5 : context.mode === 'job' ? 2 : 4;
  const baseOdds = clampInteger(Math.round(34 + statVal * 0.56 + moraleMod + modeDifficultyOffset), 18, 92);

  const measuredOdds = clampInteger(baseOdds + 7, 25, 95);
  const boldOdds = clampInteger(baseOdds - 10, 14, 84);
  const calculatedOdds = clampInteger(
    baseOdds + (state && state.stats.intellect >= 65 ? 5 : 1),
    20,
    93
  );

  const { storyStakeLine, consequenceNote } = buildStoryStakeLine(state, context, profile);

  return {
    primaryStatKey: profile.stat,
    primaryStatLabel: profile.statLabel,
    primaryStatValue: statVal,
    storyStakeLine,
    consequenceNote,
    approaches: [
      {
        id: 'measured',
        label: 'Measured',
        summary: 'Play the percentages cleanly for the safest win odds and steady score.',
        winChancePct: measuredOdds,
        projectedWinScore: [clampInteger(profile.winScoreBase - 12, 55, 92), clampInteger(profile.winScoreBase - 2, 65, 96)],
        projectedLossScore: [clampInteger(profile.lossScoreBase + 4, 25, 60), clampInteger(profile.lossScoreBase + 12, 35, 68)],
        riskTag: 'Safest odds',
      },
      {
        id: 'calculated',
        label: 'Calculated',
        summary: `Lean directly on ${profile.statLabel} (${statVal}) for balanced odds and strong execution.`,
        winChancePct: calculatedOdds,
        projectedWinScore: [clampInteger(profile.winScoreBase - 4, 62, 95), clampInteger(profile.winScoreBase + 6, 72, 99)],
        projectedLossScore: [clampInteger(profile.lossScoreBase, 22, 58), clampInteger(profile.lossScoreBase + 8, 30, 64)],
        riskTag: 'Stat-driven',
      },
      {
        id: 'bold',
        label: 'Bold Gambit',
        summary: 'Push for a standout high score at tighter odds.',
        winChancePct: boldOdds,
        projectedWinScore: [clampInteger(profile.winScoreBase + 6, 75, 98), 100],
        projectedLossScore: [clampInteger(profile.lossScoreBase - 10, 15, 48), clampInteger(profile.lossScoreBase - 2, 22, 55)],
        riskTag: 'Peak score',
      },
    ],
  };
}

export function executeMinigameAutoResolve(
  state: CharacterState | undefined,
  context: MinigameStakesContext,
  approach: TacticalApproachId,
  rng: () => number = Math.random
): MinigameAutoResolveResult {
  const estimate = estimateMinigameAutoResolve(state, context);
  const picked =
    estimate.approaches.find((a) => a.id === approach) ?? estimate.approaches[1];
  const roll = rng() * 100;
  const won = roll < picked.winChancePct;
  const [minS, maxS] = won ? picked.projectedWinScore : picked.projectedLossScore;
  const score = clampInteger(Math.round(minS + rng() * Math.max(1, maxS - minS)), 10, 100);

  const approachVerb =
    approach === 'measured'
      ? 'disciplined, low-error execution'
      : approach === 'bold'
        ? 'an aggressive high-tempo gambit'
        : `a calculated ${estimate.primaryStatLabel.toLowerCase()} play`;

  const narrative = won
    ? `Resolved "${context.title}" with ${approachVerb} — secured victory (score ${score}).`
    : `Attempted "${context.title}" via ${approachVerb}, but the break went against you (score ${score}).`;

  return {
    won,
    score,
    approach,
    winChancePct: picked.winChancePct,
    narrative,
  };
}
