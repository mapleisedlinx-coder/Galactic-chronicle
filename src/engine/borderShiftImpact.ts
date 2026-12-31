import {actualCareerStation} from './careerNetwork';
import {getJobArchetype} from './careerCategories';
import {lifeDecisionBusy} from './lifeAvailability';
import {resignFromJob} from './simulation/employment';
import {getBusinessTierFromJobId} from './businessEmpire';
import { clampRange as clamp } from './limits';
import { ensureGalacticTimelineState, getEffectivePlanetController } from './governance/timeline';
import { getFactionById,getJobById } from './catalogIndex';
import type {
  CharacterState,
  DiplomaticPosture,
  GameCatalog,
} from './types';

export type DisplacedCareerActionId =
  | 'transfer_regime'
  | 'go_independent'
  | 'relocate_allied';

export interface DisplacedCareerOption {
  id: DisplacedCareerActionId;
  label: string;
  summary: string;
  costCredits: number;
  targetPlanetId?: string;
  targetPlanetName?: string;
  targetFactionId?: string;
  targetFactionName?: string;
  available: boolean;
  unavailableReason?: string;
}

export interface BorderShiftImpact {
  planetId: string;
  planetName: string;
  region: string;
  controllerFactionId: string;
  controllerName: string;
  canonicalFactionId: string;
  canonicalControllerName: string;
  isFlipped: boolean;
  underSiege: boolean;
  siegeBlockade: boolean;
  canonLocked: boolean;
  diplomaticPosture: DiplomaticPosture;
  controllerRep: number;
  /** Positive = customs discount / trade tailwind; negative = tariff surcharge */
  customsTariffDeltaPct: number;
  /** 3..92 pre-departure port inspection chance */
  inspectionRiskPct: number;
  localHeatWarning: string | null;
  /** Multiplier for legal exchange commodities (0.85..1.45) */
  marketPriceMultiplier: number;
  /** Multiplier for illegal/contraband commodities (0.95..1.55) */
  contrabandMultiplier: number;
  marketReason: string | null;
  jobRecruiterFactionId: string;
  jobRecruiterName: string;
  currentJobDisplaced: boolean;
  currentJobFactionId: string | null;
  currentJobFactionName: string | null;
  transferOptions: DisplacedCareerOption[];
}

const NEUTRAL_FACTION_IDS = new Set([
  'independent',
  'independent_civilian',
  'neutral',
  'unaligned',
]);

function getEffectiveControllerRespectingCanon(
  state: CharacterState,
  planetId: string,
  catalog: GameCatalog
): { controllerFactionId: string; canonicalFactionId: string; isFlipped: boolean; canonLocked: boolean } {
  const canonLocked = state.sandboxRules?.history === 'fixed';
  const planet = catalog.planets.find((p) => p.id === planetId);
  const canonicalFactionId =
    planet?.controlling_faction_by_era?.[state.eraId] ??
    state.factionId;

  if (canonLocked) {
    return {
      controllerFactionId: canonicalFactionId,
      canonicalFactionId,
      isFlipped: false,
      canonLocked: true,
    };
  }

  const effective = getEffectivePlanetController(state, planetId, catalog);
  const overrides = state.galacticState?.planetControlOverrides ?? {};
  const isFlipped = Boolean(overrides[planetId]) && effective !== canonicalFactionId;

  return {
    controllerFactionId: effective,
    canonicalFactionId,
    isFlipped,
    canonLocked: false,
  };
}

export function evaluateBorderShiftImpact(
  state: CharacterState,
  catalog: GameCatalog,
  planetId: string = state.currentPlanetId
): BorderShiftImpact {
  const gState = ensureGalacticTimelineState(state, catalog);
  const planet = catalog.planets.find((p) => p.id === planetId);
  const planetName = planet?.name ?? state.homeworld ?? planetId;
  const region = planet?.region ?? 'Outer Rim';

  const {
    controllerFactionId,
    canonicalFactionId,
    isFlipped,
    canonLocked,
  } = getEffectiveControllerRespectingCanon(state, planetId, catalog);

  const controllerFac = getFactionById(catalog, controllerFactionId);
  const canonicalFac = getFactionById(catalog, canonicalFactionId);
  const controllerName = controllerFac?.shortName ?? controllerFac?.name ?? controllerFactionId;
  const canonicalControllerName = canonicalFac?.shortName ?? canonicalFac?.name ?? canonicalFactionId;

  const siege = (state.activeSieges ?? []).find((s) => s.planetId === planetId);
  const underSiege = !canonLocked && Boolean(siege);
  const siegeBlockade = underSiege && Boolean(siege?.blockadeActive);

  const diplomaticPosture: DiplomaticPosture =
    controllerFactionId === state.factionId
      ? 'allied'
      : gState.diplomaticPacts?.[controllerFactionId] ?? 'neutral';

  const controllerRep = state.factionRep?.[controllerFactionId] ?? 0;

  // Customs Tariff Delta (negative = surcharge; positive = favorable corridor)
  let customsTariffDeltaPct = 0;
  if (diplomaticPosture === 'war') customsTariffDeltaPct -= 24;
  else if (diplomaticPosture === 'allied' || diplomaticPosture === 'trade_pact') customsTariffDeltaPct += 10;
  else if (diplomaticPosture === 'ceasefire') customsTariffDeltaPct += 3;

  if (isFlipped) customsTariffDeltaPct -= 10;
  if (underSiege) customsTariffDeltaPct -= siegeBlockade ? 18 : 10;
  customsTariffDeltaPct += Math.round(clamp(controllerRep / 6, -12, 12));
  customsTariffDeltaPct = Math.round(clamp(customsTariffDeltaPct, -45, 25));

  // Pre-departure Port Inspection Risk (%)
  const baseCrime = planet?.crime_rate ?? 35;
  const baseInspection = Math.round(14 + (100 - baseCrime) * 0.14);
  const heatFactor = Math.round((state.galactic_heat ?? 0) * 0.28);
  const postureInspection =
    diplomaticPosture === 'war'
      ? 24
      : diplomaticPosture === 'allied' || diplomaticPosture === 'trade_pact'
        ? -8
        : 0;
  const shiftInspection = (isFlipped ? 12 : 0) + (underSiege ? (siegeBlockade ? 22 : 14) : 0);
  const repInspection = controllerRep <= -25 ? 12 : controllerRep >= 35 ? -6 : 0;
  const inspectionRiskPct = Math.round(
    clamp(baseInspection + heatFactor + postureInspection + shiftInspection + repInspection, 3, 92)
  );

  // Local heat / hostile regime advisory
  let localHeatWarning: string | null = null;
  if (underSiege) {
    localHeatWarning = siegeBlockade
      ? `Orbital blockade on ${planetName}: port inspections elevated and legal imports restricted.`
      : `Active siege on ${planetName}: garrisons are screening inbound starships.`;
  } else if (diplomaticPosture === 'war') {
    localHeatWarning = `${controllerName} is at war with your faction — expect hostile port security.`;
  } else if (isFlipped && controllerRep < 0) {
    localHeatWarning = `New ${controllerName} occupation garrison flags your dossier (${controllerRep} standing).`;
  } else if (isFlipped) {
    localHeatWarning = `Annexed by ${controllerName} (formerly ${canonicalControllerName}) — transitional customs active.`;
  } else if ((state.galactic_heat ?? 0) >= 60) {
    localHeatWarning = `High galactic heat (${state.galactic_heat}/100) raises customs sweep risk.`;
  }

  // Market multipliers for legal & contraband exchange
  let marketPriceMultiplier = 1.0;
  let contrabandMultiplier = 1.0;
  const reasons: string[] = [];

  if (underSiege) {
    marketPriceMultiplier *= siegeBlockade ? 1.24 : 1.12;
    contrabandMultiplier *= siegeBlockade ? 1.32 : 1.18;
    reasons.push(siegeBlockade ? 'Siege Blockade Scarcity' : 'Active Siege Disruption');
  }
  if (isFlipped) {
    marketPriceMultiplier *= 1.08;
    contrabandMultiplier *= 1.14;
    reasons.push(`${controllerName} Border Shift`);
  }
  if (customsTariffDeltaPct <= -20 && !underSiege) {
    marketPriceMultiplier *= 1.06;
    reasons.push('Hostile Customs Tariff');
  } else if (customsTariffDeltaPct >= 10) {
    marketPriceMultiplier *= 0.96;
  }

  marketPriceMultiplier = Number(clamp(marketPriceMultiplier, 0.85, 1.45).toFixed(2));
  contrabandMultiplier = Number(clamp(contrabandMultiplier, 0.95, 1.55).toFixed(2));
  const marketReason = reasons.length > 0 ? reasons.join(' · ') : null;

  // Job Recruiter & Employer Displacement Detection
  const station=actualCareerStation(state,catalog);
  const currentJob=station?.job??getJobById(catalog,state.currentJobId,state);
  const jobFactionId = currentJob?.faction ?? null;
  const jobFaction = jobFactionId ? getFactionById(catalog, jobFactionId) : undefined;
  const jobFactionName = jobFaction?.shortName ?? jobFaction?.name ?? jobFactionId;

  const isPlayerOnThisPlanet = station?.employer.planetId===planetId;
  const isFactionBoundJob = Boolean(jobFactionId && !NEUTRAL_FACTION_IDS.has(jobFactionId));
  const controllerMismatch = Boolean(jobFactionId && jobFactionId !== controllerFactionId);
  const currentJobDisplaced =
    Boolean(currentJob) &&
    isPlayerOnThisPlanet &&
    isFactionBoundJob &&
    controllerMismatch &&
    !canonLocked &&
    (isFlipped || underSiege || diplomaticPosture === 'war');

  const transferOptions: DisplacedCareerOption[] = [];
  if (currentJobDisplaced && currentJob) {
    const civilian=ordinaryDeparture(state,currentJob);
    const busy=lifeDecisionBusy(state)||!!state.pendingProceduralEvent;
    transferOptions.push({
      id:'transfer_regime',label:'Transfer accreditation (not yet available)',
      summary:'A new regime does not automatically recognize your qualifications or appoint you. Use the lawful job board instead.',
      costCredits:0,available:false,unavailableReason:'Automatic cross-regime appointments are disabled until a lawful transfer process exists.',
    });
    transferOptions.push({
      id:'go_independent',label:'Leave this posting',
      summary:'Close the actual civilian appointment through ordinary resignation. Your affiliation, qualifications and signed household balance are preserved.',
      costCredits:0,available:civilian&&!busy,
      unavailableReason:busy?'Resolve the current decision first.':civilian?undefined:'This protected service, business or authority appointment requires its normal lawful release.',
    });
    transferOptions.push({
      id:'relocate_allied',label:'Travel to another world',
      summary:'Use the ordinary Travel and Job boards to arrange a lawful new posting; a journey alone never transfers an appointment.',
      costCredits:0,available:false,unavailableReason:'Automatic posting relocation is disabled until a lawful transfer process exists.',
    });
  }

  return {
    planetId,
    planetName,
    region,
    controllerFactionId,
    controllerName,
    canonicalFactionId,
    canonicalControllerName,
    isFlipped,
    underSiege,
    siegeBlockade,
    canonLocked,
    diplomaticPosture,
    controllerRep,
    customsTariffDeltaPct,
    inspectionRiskPct,
    localHeatWarning,
    marketPriceMultiplier,
    contrabandMultiplier,
    marketReason,
    jobRecruiterFactionId: controllerFactionId,
    jobRecruiterName: controllerName,
    currentJobDisplaced,
    currentJobFactionId: jobFactionId,
    currentJobFactionName: jobFactionName ?? null,
    transferOptions,
  };
}

function ordinaryDeparture(state:CharacterState,job:import('./types').JobData):boolean{
 return state.age>=18&&!state.retirement&&!state.electionState?.heldOffice&&(!state.serviceObligation||state.serviceObligation.status==='released')&&
 !job.serviceGroup&&!getBusinessTierFromJobId(job.id)&&job.rankTier<15&&
 !job.requirements.force.requiredSensitive&&!job.requirements.force_sensitivity&&
 (job.faction==='independent_civilian'||!!job.civilianInstitution)&&['civilian_tech','medical_science','artisan_merchant'].includes(getJobArchetype(job));
}
export function resolveDisplacedCareerAction(
 state:CharacterState,catalog:GameCatalog,action:DisplacedCareerActionId
):{state:CharacterState;success:boolean;message:string}{
 const station=actualCareerStation(state,catalog);
 if(!station||lifeDecisionBusy(state)||state.pendingProceduralEvent)return {state,success:false,message:'No confirmed posting, or a current decision must be resolved first.'};
 const impact=evaluateBorderShiftImpact(state,catalog,station.employer.planetId);
 const option=impact.transferOptions.find(o=>o.id===action);
 if(!impact.currentJobDisplaced||!option?.available||action!=='go_independent'||!ordinaryDeparture(state,station.job))
 return {state,success:false,message:option?.unavailableReason??'Your confirmed posting is not under a qualifying regime change.'};
 const next=resignFromJob(state,catalog);
 if(next.currentJobId||next.factionId!==state.factionId||next.credits!==state.credits)return {state,success:false,message:'Ordinary posting closure could not be confirmed without unrelated changes.'};
 return {state:next,success:true,message:'Closed the documented civilian appointment. Your affiliation and signed balance are unchanged.'};
}
