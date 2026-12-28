import { AGE_GATES } from '../ageAndRoleGates';
import { prependChronicle } from '../chronicle/entries';
import { clampInteger as clamp } from '../limits';
import { makeUniqueChronicleId } from '../chronicleIds';
import { applyAttributeModPatch } from '../statGrowth';
import type {
  CharacterState,
  ChronicleEntry,
  DynasticSuccessionLawId,
  DynasticSuccessionLawOption,
  GalacticDirectiveResult,
  GameCatalog,
} from '../types';
import { getTierAuthorityProfile } from './authority';
import { ensureGalacticTimelineState } from './timeline';

/**
 * Tier 18–20 Dynastic Succession Laws & Automatic Heir Investiture:
 * Allows apex sovereigns to codify binding inheritance rules for future generations.
 */
export function getDynasticSuccessionLaws(
  state: CharacterState,
  catalog: GameCatalog
): DynasticSuccessionLawOption[] {
  const rankTier = getTierAuthorityProfile(state, catalog).rankTier;
  const activeLaw = state.dynasticSuccessionLaw ?? null;

  const defs: Array<{
    id: DynasticSuccessionLawId;
    title: string;
    subtitle: string;
    minTier: 18 | 19 | 20;
    tierRoman: 'XVIII' | 'XIX' | 'XX';
    guaranteedHeirTier: number;
    inheritanceVaultBonusPct: number;
    statAffinityLabel: string;
    costCredits: number;
  }> = [
    {
      id: 'hereditary_primogeniture',
      title: 'Hereditary Imperial Primogeniture',
      subtitle: 'Codifies unbroken bloodline succession directly to your eldest heir with an automatic Tier VIII high-command commission.',
      minTier: 18,
      tierRoman: 'XVIII',
      guaranteedHeirTier: 8,
      inheritanceVaultBonusPct: 20,
      statAffinityLabel: '+5 Charisma · Automatic Tier VIII Heir Start',
      costCredits: 18000,
    },
    {
      id: 'meritocratic_council',
      title: 'Meritocratic Grand Council Election',
      subtitle: 'Binds the 5-Slot Doctrine Chamber and Sector Governors to ratify your chosen heir at Tier IX Fleet/Senate standing.',
      minTier: 18,
      tierRoman: 'XVIII',
      guaranteedHeirTier: 9,
      inheritanceVaultBonusPct: 15,
      statAffinityLabel: '+6 Intellect · Automatic Tier IX Heir Start',
      costCredits: 22000,
    },
    {
      id: 'force_crucible_trial',
      title: 'Force Crucible & Conclave Succession',
      subtitle: 'Sanctifies succession through the Living Force and Temple/Citadel elders, elevating heirs directly to Tier X apex standing.',
      minTier: 19,
      tierRoman: 'XIX',
      guaranteedHeirTier: 10,
      inheritanceVaultBonusPct: 25,
      statAffinityLabel: '+6 Combat · +8 Morale · Automatic Tier X Heir Start',
      costCredits: 26000,
    },
    {
      id: 'syndicate_bloodline_pact',
      title: 'Eternal Cosmic & Bloodline Accord',
      subtitle: 'The ultimate Tier XX dynastic covenant—automatically investing your heir at Tier XII Supreme Head-of-State eligibility.',
      minTier: 20,
      tierRoman: 'XX',
      guaranteedHeirTier: 12,
      inheritanceVaultBonusPct: 35,
      statAffinityLabel: '+8 All Diplomacy & Vault · Automatic Tier XII Heir Start',
      costCredits: 32000,
    },
  ];

  return defs.map((d) => ({
    ...d,
    unlocked: state.age >= AGE_GATES.SENATE_FLOOR_POLITICS && rankTier >= d.minTier,
    enacted: activeLaw === d.id,
    lockReason:
      state.age < AGE_GATES.SENATE_FLOOR_POLITICS ? `Requires Age ${AGE_GATES.SENATE_FLOOR_POLITICS}+` : rankTier >= d.minTier
        ? null
        : `Unlocks at Rank Tier ${d.tierRoman} (Current: Tier ${rankTier})`,
  }));
}

export function enactDynasticSuccessionLaw(
  state: CharacterState,
  lawId: DynasticSuccessionLawId,
  catalog: GameCatalog
): GalacticDirectiveResult {
  if (!state.alive) {
    return { state, success: false, outcome: 'blocked', message: 'Deceased rulers cannot alter succession laws.' };
  }
  const opt = getDynasticSuccessionLaws(state, catalog).find((l) => l.id === lawId);
  if (!opt) {
    return { state, success: false, outcome: 'blocked', message: 'Unknown Dynastic Succession Law.' };
  }
  if (!opt.unlocked) {
    return { state, success: false, outcome: 'blocked', message: opt.lockReason ?? 'Tier XVIII+ required.' };
  }
  if (opt.enacted) {
    return { state, success: false, outcome: 'blocked', message: `${opt.title} is already your binding Dynasty Law.` };
  }
  if (state.credits < opt.costCredits) {
    return { state, success: false, outcome: 'blocked', message: `Requires ${opt.costCredits.toLocaleString()} cr to ratify ${opt.title}.` };
  }

  const gState = ensureGalacticTimelineState(state, catalog);
  const nextCredits = state.credits - opt.costCredits;
  const nextHeirTier = Math.max(state.heirAppointedTier ?? 0, opt.guaranteedHeirTier);

  const entry: ChronicleEntry = {
    id: makeUniqueChronicleId('chron_dynasty_law', state.currentYear, state.chronicle),
    year: state.currentYear,
    age: state.age,
    type: 'milestone',
    title: `Succession Law Ratified: ${opt.title}`,
    body: `Tier ${opt.tierRoman} constitutional covenant sealed. Future heirs automatically inherit Tier ${nextHeirTier} office eligibility and +${opt.inheritanceVaultBonusPct}% vault protection.`,
  };

  const lawStatPatch = applyAttributeModPatch(state, {
    charisma: lawId === 'hereditary_primogeniture' || lawId === 'syndicate_bloodline_pact' ? 5 : 2,
    intellect: lawId === 'meritocratic_council' || lawId === 'syndicate_bloodline_pact' ? 5 : 2,
    combat: lawId === 'force_crucible_trial' ? 6 : 0,
    morale: 10,
  });
  return {
    success: true,
    outcome: 'success',
    message: `${opt.title} ratified! Heirs automatically inherit Tier ${nextHeirTier} starting eligibility.`,
    state: {
      ...state,
      ...lawStatPatch,
      credits: nextCredits,
      dynasticSuccessionLaw: opt.id,
      heirAppointedTier: nextHeirTier,
      galacticState: {
        ...gState,
        galacticStability: clamp(gState.galacticStability + 6, 0, 100),
      },
      chronicle: prependChronicle(entry, state.chronicle),
    },
  };
}
