import {actualCareerStation} from './careerNetwork';
import {getJobArchetype} from './careerCategories';
import {lifeDecisionBusy} from './lifeAvailability';
import {resignFromJob,applyForJob,checkJobEligibility} from './simulation/employment';
import {catalogForCharacter} from './governance/registry';
import {getMeritSpecialty} from './simulation/jobMeritProfiles';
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
  ticket?:MobilityCareerTicket;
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
    'independent_civilian';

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

/** Narrow read for legal/contraband pricing. The market needs only the same
 * actual controller flip and display name; do not build employment transfer
 * options, inspection risk, or diplomatic summaries for every destination. */
export function marketBorderStatus(state:CharacterState,catalog:GameCatalog,planetId:string=state.currentPlanetId):{isFlipped:boolean;controllerName:string}{
 const {controllerFactionId,isFlipped}=getEffectiveControllerRespectingCanon(state,planetId,catalog);
 const faction=getFactionById(catalog,controllerFactionId);
 return {isFlipped,controllerName:faction?.shortName??faction?.name??controllerFactionId};
}

export function evaluateBorderShiftImpact(
  state: CharacterState,
  catalog: GameCatalog,
  planetId: string = state.currentPlanetId
): BorderShiftImpact {
  const gState = ensureGalacticTimelineState(state, catalog);
  const planet = catalog.planets.find((p) => p.id === planetId);
  const planetName = planet?.name ?? 'Unresolved world';
  const region = planet?.region ?? 'Unknown region';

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
      id:'transfer_regime',label:'Review local career alternatives',
      summary:'Only open, qualified civilian positions can be applied for after arrival. No rank, employer or membership is transferred automatically.',
      costCredits:0,available:false,unavailableReason:'Choose a specific lawful posting in the career mobility options; no automatic appointments.',
    });
    transferOptions.push({
      id:'go_independent',label:'Leave this posting',
      summary:'Close the actual civilian appointment through ordinary resignation. Your affiliation, qualifications and signed household balance are preserved.',
      costCredits:0,available:civilian&&!busy,ticket:mobilityTicket(state,station!, 'leave'),
      unavailableReason:busy?'Resolve the current decision first.':civilian?undefined:'This protected service, business or authority appointment requires its normal lawful release.',
    });
    transferOptions.push({
      id:'relocate_allied',label:'Travel to another world',
      summary:'Plan a lawful route through Travel. A visit alone never transfers an appointment; apply for an eligible local job after arrival.',
      costCredits:0,available:false,unavailableReason:'Use the existing Travel board for the actual route and fare.',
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
export type MobilityCareerTicket={owner:string;route:string;year:number;kind:'leave'|'apply';destination:string;jobId:string;employerId:string;historyIndex:number;startedYear:number;targetJobId?:string;signature:string};
type Station=NonNullable<ReturnType<typeof actualCareerStation>>;
function mobilityTicket(s:CharacterState,station:Station,kind:MobilityCareerTicket['kind'],targetJobId?:string):MobilityCareerTicket{
 return {owner:s.id,route:s.timeline?.id??s.id,year:s.currentYear,kind,destination:s.currentPlanetId,jobId:station.job.id,employerId:station.employer.id,historyIndex:station.historyIndex,startedYear:station.startedYear,targetJobId,
 signature:JSON.stringify([s.eraId,s.factionId,s.currentPlanetId,s.credits,s.actionsRemaining,s.serviceObligation,s.electionState?.heldOffice?.linkedJobId,s.careerHistory[station.historyIndex],s.factionRep,s.stats,s.forceSensitive,s.forceLevel,s.forceAlignment,s.speciesId,s.originId,s.galacticState?.planetControlOverrides,s.galacticState?.diplomaticPacts,s.activeSieges,s.livingGalaxy5?.worldConditions,s.world?.pulse,s.sandboxRules?.history,s.sandboxRules?.difficulty])};
}
/** An actual appointment remains at its documented station. Offer a new local
 * civilian appointment only through canonical eligibility; same line elsewhere
 * is another employer and its previously unearned rank is never assumed. */
export function mobilityCareerView(state:CharacterState,raw:GameCatalog){
 const catalog=catalogForCharacter(raw,state),station=actualCareerStation(state,catalog);if(!station)return;
 const impact=evaluateBorderShiftImpact(state,catalog,station.employer.planetId),here=state.currentPlanetId===station.employer.planetId;
 const local=evaluateBorderShiftImpact(state,catalog,state.currentPlanetId),ordinary=ordinaryDeparture(state,station.job),busy=lifeDecisionBusy(state)||!!state.pendingProceduralEvent;
 const relevant=impact.currentJobDisplaced||!here;
 const specialty=station.employer.specialty;
 const allowed=ordinary&&!busy&&relevant;
 const jobs=allowed?catalog.jobs.filter(j=>j.id!==station.job.id&&j.rankTier<=station.job.rankTier&&j.era.includes(state.eraId)&&
   !!j.civilianInstitution&&getMeritSpecialty(j,getJobArchetype(j))===specialty&&
   (j.faction==='independent_civilian'||j.faction===local.controllerFactionId||j.faction===station.job.faction)&&
   checkJobEligibility(state,j,catalog).eligible).sort((a,b)=>Number(b.faction===local.controllerFactionId)-Number(a.faction===local.controllerFactionId)||b.rankTier-a.rankTier||a.id.localeCompare(b.id)).slice(0,4):[];
 return {station,impact,here,ordinary,relevant,reason:busy?'Finish the current decision first.':!ordinary?'This protected appointment requires its owning lawful release.':undefined,
  candidateJobs:jobs.map(job=>({job,ticket:mobilityTicket(state,station,'apply',job.id)})),
  departureTicket:allowed?mobilityTicket(state,station,'leave'):undefined};
}
export function resolveCareerMobility(state:CharacterState,catalog:GameCatalog,ticket:MobilityCareerTicket):{state:CharacterState;success:boolean;message:string}{
 const v=mobilityCareerView(state,catalog);const expected=ticket?.kind==='leave'?v?.departureTicket:v?.candidateJobs.find(j=>j.job.id===ticket?.targetJobId)?.ticket;
 if(!expected||JSON.stringify(expected)!==JSON.stringify(ticket))return {state,success:false,message:'Posting or mobility quote changed. Review the current options.'};
 if(ticket.kind==='leave'){
   const next=resignFromJob(state,catalog);if(next.currentJobId||next.factionId!==state.factionId||next.credits!==state.credits)return {state,success:false,message:'Appointment could not be closed without unrelated changes.'};
   return {state:next,success:true,message:'Closed the documented civilian appointment; affiliation and signed household balance unchanged.'};
 }
 const r=applyForJob(state,ticket.targetJobId!,catalog);
 if(!r.success||r.state.factionId!==state.factionId||r.state.currentPlanetId!==state.currentPlanetId||r.state.currentJobId!==ticket.targetJobId||r.state.credits!==state.credits)
   return {state,success:false,message:'This appointment requires a separate lawful hiring or consultation through the job board.'};
 return r;
}
export function resolveDisplacedCareerAction(
 state:CharacterState,catalog:GameCatalog,action:DisplacedCareerActionId,ticket?:MobilityCareerTicket
):{state:CharacterState;success:boolean;message:string}{
 const station=actualCareerStation(state,catalog);
 if(!station||lifeDecisionBusy(state)||state.pendingProceduralEvent)return {state,success:false,message:'No confirmed posting, or a current decision must be resolved first.'};
 const impact=evaluateBorderShiftImpact(state,catalog,station.employer.planetId);
 const option=impact.transferOptions.find(o=>o.id===action);
 if(!impact.currentJobDisplaced||!option?.available||action!=='go_independent'||!ordinaryDeparture(state,station.job))
 return {state,success:false,message:option?.unavailableReason??'Your confirmed posting is not under a qualifying regime change.'};
 return resolveCareerMobility(state,catalog,ticket??mobilityTicket(state,station,'leave'));
}
