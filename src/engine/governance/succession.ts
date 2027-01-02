import { AGE_GATES } from '../ageAndRoleGates';
import { prependChronicle } from '../chronicle/entries';
import { makeUniqueChronicleId } from '../chronicleIds';
import {governingAppointment,isGoverningRuler} from './historicalAuthority';
import {lifeDecisionBusy} from '../lifeAvailability';
import {hasActionPoints,spendActionPoint} from '../actionPoints';
import type {
  CharacterState,
  ChronicleEntry,
  DynasticSuccessionLawId,
  DynasticSuccessionLawOption,
  GalacticDirectiveResult,
  GameCatalog,
} from '../types';

/**
 * Tier 18–20 Dynastic Succession Laws & Automatic Heir Investiture:
 * Allows apex sovereigns to codify binding inheritance rules for future generations.
 */
export function getDynasticSuccessionLaws(
  state: CharacterState,
  catalog: GameCatalog
): DynasticSuccessionLawOption[] {
  const rankTier = isGoverningRuler(state,catalog)?governingAppointment(state,catalog)!.tier:0;
  const lock=lifeDecisionBusy(state)||state.pendingProceduralEvent?'Resolve the current decision first.':state.annualApLedger?.actionUsage?.['dynastic-succession-law']?'Already reviewed succession this year.':!hasActionPoints(state)?'Needs 1 AP.':null;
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
      subtitle: 'Records a hereditary family recognition plan; a descendant must earn their own lawful appointment.',
      minTier: 18,
      tierRoman: 'XVIII',
      guaranteedHeirTier: 1,
      inheritanceVaultBonusPct: 20,
      statAffinityLabel: 'Factual family recognition · No automatic career rank or authority',
      costCredits: 18000,
    },
    {
      id: 'meritocratic_council',
      title: 'Meritocratic Grand Council Election',
      subtitle: 'Records a preference for meritocratic appointment review. No successor is automatically ratified.',
      minTier: 18,
      tierRoman: 'XVIII',
      guaranteedHeirTier: 1,
      inheritanceVaultBonusPct: 15,
      statAffinityLabel: 'Factual family recognition · No automatic career rank or authority',
      costCredits: 22000,
    },
    {
      id: 'force_crucible_trial',
      title: 'Force Crucible & Conclave Succession',
      subtitle: 'Records a tradition of trial and independent assessment. Neither lineage nor Force ability supplies an office.',
      minTier: 19,
      tierRoman: 'XIX',
      guaranteedHeirTier: 1,
      inheritanceVaultBonusPct: 25,
      statAffinityLabel: 'Factual family recognition · No automatic career rank or authority',
      costCredits: 26000,
    },
    {
      id: 'syndicate_bloodline_pact',
      title: 'Eternal Cosmic & Bloodline Accord',
      subtitle: 'Records a family constitutional tradition. It cannot transfer public authority or institutional money.',
      minTier: 20,
      tierRoman: 'XX',
      guaranteedHeirTier: 1,
      inheritanceVaultBonusPct: 35,
      statAffinityLabel: 'Factual family recognition · No automatic career rank or authority',
      costCredits: 32000,
    },
  ];

  return defs.map((d) => ({
    ...d,
    unlocked: state.age >= AGE_GATES.SENATE_FLOOR_POLITICS && rankTier >= d.minTier&&!lock&&Number.isFinite(state.credits)&&state.credits>=d.costCredits,
    enacted: activeLaw === d.id,
    lockReason:
      state.age < AGE_GATES.SENATE_FLOOR_POLITICS ? `Requires Age ${AGE_GATES.SENATE_FLOOR_POLITICS}+` : rankTier >= d.minTier
        ? lock??(!Number.isFinite(state.credits)||state.credits<d.costCredits?`Requires ${d.costCredits.toLocaleString()} cr private filing cost.`:null)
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

  const nextCredits = state.credits - opt.costCredits;
  const ap=spendActionPoint(state,'dynastic-succession-law');if(!ap.allowed)return {state,success:false,outcome:'blocked',message:ap.message};

  const entry: ChronicleEntry = {
    id: makeUniqueChronicleId('chron_dynasty_law', state.currentYear, state.chronicle),
    year: state.currentYear,
    age: state.age,
    type: 'milestone',
    title: `Succession Law Ratified: ${opt.title}`,
    body: `Tier ${opt.tierRoman} succession principles recorded. Private filing cost ${opt.costCredits} cr; public income and office remain separate. Descendants earn their own appointment.`,
  };

  return {success:true,outcome:'success',message:opt.title+' recorded. No automatic heir appointment or public reserve transfer.',state:{...ap.state,credits:nextCredits,dynasticSuccessionLaw:opt.id,heirAppointedTier:1,
      chronicle: prependChronicle(entry, state.chronicle),
    },
  };
}
