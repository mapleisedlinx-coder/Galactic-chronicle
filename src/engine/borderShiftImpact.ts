import { settleBusinessCareerExit } from './businessExit';
import { AGE_GATES, isJobAgeEligible } from './ageAndRoleGates';
import { MIN_DEFECTION_AGE, closeCurrentCareerEntry } from './enginePrimitives';
import { clampRange as clamp } from './limits';
import { ensureGalacticTimelineState, getEffectivePlanetController } from './governance/timeline';
import { getFactionById } from './catalogIndex';
import { makeMonotonicChronicleId } from './chronicleIds';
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
  const currentJob = state.currentJobId
    ? catalog.jobs.find((j) => j.id === state.currentJobId)
    : undefined;
  const jobFactionId = currentJob?.faction ?? null;
  const jobFaction = jobFactionId ? getFactionById(catalog, jobFactionId) : undefined;
  const jobFactionName = jobFaction?.shortName ?? jobFaction?.name ?? jobFactionId;

  const isPlayerOnThisPlanet = planetId === state.currentPlanetId;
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
    const alliedPlanet = catalog.planets.find(
      (p) =>
        p.id !== planetId &&
        getEffectiveControllerRespectingCanon(state, p.id, catalog).controllerFactionId === jobFactionId
    );
    const transferFee = 450;
    const relocateFare = (state.ownedStarshipIds?.length ?? 0) > 0 ? 150 : 650;

    transferOptions.push({
      id: 'transfer_regime',
      label: `Transfer to ${controllerName}`,
      summary: `Re-accredit your ${currentJob.title} post under ${controllerName} authority (+6 ${controllerName} rep, -8 ${jobFactionName ?? 'former'} rep).`,
      costCredits: state.credits >= transferFee ? transferFee : 0,
      targetFactionId: controllerFactionId,
      targetFactionName: controllerName,
      available: currentJob.rankTier < 15 && state.age >= MIN_DEFECTION_AGE && state.alive && !state.prison && !NEUTRAL_FACTION_IDS.has(controllerFactionId),
      unavailableReason: currentJob.rankTier >= 15 ? 'Sovereign authority cannot transfer by local accreditation. Relocate or resign to operate independently.' : state.age < MIN_DEFECTION_AGE ? `Requires Age ${MIN_DEFECTION_AGE}+ to change allegiance.` : NEUTRAL_FACTION_IDS.has(controllerFactionId)
        ? 'World is currently under independent administration.'
        : undefined,
    });

    transferOptions.push({
      id: 'go_independent',
      label: 'Go Independent',
      summary: `Sever faction accreditation and operate independently without losing your accumulated skills (+4 Independent rep).`,
      costCredits: 0,
      targetFactionId: 'independent',
      targetFactionName: 'Independent',
      available: state.age >= MIN_DEFECTION_AGE && state.alive && !state.prison,
      unavailableReason: state.age < MIN_DEFECTION_AGE ? `Requires Age ${MIN_DEFECTION_AGE}+ to change allegiance.` : undefined,
    });

    transferOptions.push({
      id: 'relocate_allied',
      label: alliedPlanet ? `Relocate to ${alliedPlanet.name}` : 'Relocate to Allied World',
      summary: alliedPlanet
        ? `Transfer your posting to ${alliedPlanet.name} (${alliedPlanet.region}) where ${jobFactionName ?? 'your faction'} still holds authority.`
        : `No other ${jobFactionName ?? 'allied'} world is currently charted in this era.`,
      costCredits: relocateFare,
      targetPlanetId: alliedPlanet?.id,
      targetPlanetName: alliedPlanet?.name,
      targetFactionId: jobFactionId ?? undefined,
      targetFactionName: jobFactionName ?? undefined,
      available: state.age >= AGE_GATES.SOLO_TRAVEL && Boolean(alliedPlanet) && state.alive && !state.prison && state.credits >= relocateFare,
      unavailableReason: state.age < AGE_GATES.SOLO_TRAVEL ? `Requires Age ${AGE_GATES.SOLO_TRAVEL}+ for independent relocation.` : !alliedPlanet
        ? `No other ${jobFactionName ?? 'allied'} stronghold remains.`
        : state.credits < relocateFare
          ? `Requires ${relocateFare.toLocaleString()} cr transit fare.`
          : undefined,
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

export function resolveDisplacedCareerAction(
  state: CharacterState,
  catalog: GameCatalog,
  action: DisplacedCareerActionId
): { state: CharacterState; success: boolean; message: string } {
  const minAge = action === 'relocate_allied' ? AGE_GATES.SOLO_TRAVEL : MIN_DEFECTION_AGE;
  if (state.age < minAge) return {state, success:false, message:`Requires Age ${minAge}+ for this career transition.`};
  if (!state.alive || state.prison) {
    return {
      state,
      success: false,
      message: 'Career accreditation cannot be altered right now.',
    };
  }

  const impact = evaluateBorderShiftImpact(state, catalog, state.currentPlanetId);
  if (!impact.currentJobDisplaced) {
    return {
      state,
      success: false,
      message: 'Your current posting is not displaced by a planetary regime change.',
    };
  }

  const option = impact.transferOptions.find((o) => o.id === action);
  if (!option || !option.available) {
    return {
      state,
      success: false,
      message: option?.unavailableReason ?? 'That transfer option is currently unavailable.',
    };
  }

  const currentJob = state.currentJobId
    ? catalog.jobs.find((j) => j.id === state.currentJobId)
    : undefined;
  const oldFactionId = impact.currentJobFactionId ?? state.factionId;
  const nextFactionRep = { ...state.factionRep };

  if (action === 'transfer_regime') {
    const newFacId = impact.controllerFactionId;
    nextFactionRep[newFacId] = clamp((nextFactionRep[newFacId] ?? 0) + 6, -100, 100);
    if (oldFactionId && oldFactionId !== newFacId) {
      nextFactionRep[oldFactionId] = clamp((nextFactionRep[oldFactionId] ?? 0) - 8, -100, 100);
    }

    // Attempt to map to an equivalent tier job under the new controller; if none exists, retain current job title & update allegiance
    const equivalentJob = catalog.jobs.find(
      (j) =>
        j.faction === newFacId && j.rankTier < 15 && isJobAgeEligible(state.age,j) &&
        (j.rankTier<=(currentJob?.rankTier??1)&&j.rankTier>=Math.max(1,(currentJob?.rankTier??1)-1)) &&
        (!(j.requirements?.force?.requiredSensitive || j.requirements?.force_sensitivity) ||
          state.forceSensitive)
    );

    const nextCredits = Math.max(0, state.credits - option.costCredits);
    const entry = {
      id: makeMonotonicChronicleId('border_career', state.currentYear, state.age, state.chronicle.length + 1),
      year: state.currentYear,
      age: state.age,
      type: 'career' as const,
      title: `Re-Accredited Under ${impact.controllerName}`,
      body: equivalentJob
        ? `Following the regime shift on ${impact.planetName}, transferred credentials into ${impact.controllerName} service as ${equivalentJob.title}.`
        : `Following the regime shift on ${impact.planetName}, pledged civil accreditation to ${impact.controllerName} while retaining local post duties.`,
    };

    return {
      state: settleBusinessCareerExit(state,{
        ...state,
        credits: nextCredits,
        factionId: newFacId,
        currentJobId: equivalentJob ? equivalentJob.id : state.currentJobId,
        yearsInCurrentJob: (!equivalentJob||equivalentJob.id===state.currentJobId)?state.yearsInCurrentJob:0,
        promotionMerit: (!equivalentJob||equivalentJob.id===state.currentJobId)?state.promotionMerit:0,
        apexPromotionProof: (!equivalentJob||equivalentJob.id===state.currentJobId)?state.apexPromotionProof:undefined,
        careerHistory: (!equivalentJob||equivalentJob.id===state.currentJobId)?state.careerHistory:[...closeCurrentCareerEntry(state.careerHistory,state.currentYear),...(equivalentJob?[{jobId:equivalentJob.id,title:equivalentJob.title,factionId:equivalentJob.faction,rankTier:equivalentJob.rankTier,startYear:state.currentYear,endYear:null,yearsServed:0}]:[])],
        factionRep: nextFactionRep,
        chronicle: [entry, ...state.chronicle].slice(0, 140),
      },catalog,'forced exit'),
      success: true,
      message: equivalentJob
        ? `Transferred into ${impact.controllerName} as ${equivalentJob.title}.`
        : `Re-accredited under ${impact.controllerName} authority.`,
    };
  }

  if (action === 'go_independent') {
    nextFactionRep.independent_civilian = clamp((nextFactionRep.independent_civilian ?? 0) + 4, -100, 100);
    const independentJob = catalog.jobs.find(
      (j) =>
        (j.faction === 'independent_civilian' || j.faction === 'independent') && j.rankTier < 15 && isJobAgeEligible(state.age,j) &&
        (j.rankTier<=(currentJob?.rankTier??1)&&j.rankTier>=Math.max(1,(currentJob?.rankTier??1)-1)) &&
        (!(j.requirements?.force?.requiredSensitive || j.requirements?.force_sensitivity) ||
          state.forceSensitive)
    );
    const entry = {
      id: makeMonotonicChronicleId('border_indep', state.currentYear, state.age, state.chronicle.length + 1),
      year: state.currentYear,
      age: state.age,
      type: 'career' as const,
      title: 'Independent Transition',
      body: `Resigned ousted ${impact.currentJobFactionName ?? 'faction'} accreditation on ${impact.planetName} to operate independently.`,
    };

    return {
      state: settleBusinessCareerExit(state,{
        ...state,
        factionId: 'independent_civilian',
        currentJobId: independentJob ? independentJob.id : null,
        yearsInCurrentJob: independentJob?.id===state.currentJobId?state.yearsInCurrentJob:0,
        promotionMerit: independentJob?.id===state.currentJobId?state.promotionMerit:0,
        apexPromotionProof: independentJob?.id===state.currentJobId?state.apexPromotionProof:undefined,
        careerHistory: independentJob?.id===state.currentJobId?state.careerHistory:[...closeCurrentCareerEntry(state.careerHistory,state.currentYear),...(independentJob?[{jobId:independentJob.id,title:independentJob.title,factionId:independentJob.faction,rankTier:independentJob.rankTier,startYear:state.currentYear,endYear:null,yearsServed:0}]:[])],
        factionRep: nextFactionRep,
        chronicle: [entry, ...state.chronicle].slice(0, 140),
      },catalog,'forced exit'),
      success: true,
      message: independentJob
        ? `Transitioned to independent contractor (${independentJob.title}).`
        : 'Resigned ousted accreditation and went independent.',
    };
  }

  // relocate_allied
  const targetPlanetId = option.targetPlanetId!;
  const targetPlanetName = option.targetPlanetName ?? targetPlanetId;
  const nextCredits = Math.max(0, state.credits - option.costCredits);
  const prevExpVisited = state.expansionState?.visitedPlanetIds ?? [];
  const nextExpVisited = prevExpVisited.includes(targetPlanetId)
    ? prevExpVisited
    : [...prevExpVisited, targetPlanetId];
  const entry = {
    id: makeMonotonicChronicleId('border_reloc', state.currentYear, state.age, state.chronicle.length + 1),
    year: state.currentYear,
    age: state.age,
    type: 'career' as const,
    title: `Relocated to ${targetPlanetName}`,
    body: `Evacuated ${impact.planetName} after the border shift to continue serving ${impact.currentJobFactionName ?? 'your faction'} on ${targetPlanetName}.`,
  };

  return {
    state: {
      ...state,
      credits: nextCredits,
      currentPlanetId: targetPlanetId,
      expansionState: state.expansionState
        ? {
            ...state.expansionState,
            visitedPlanetIds: nextExpVisited,
          }
        : state.expansionState,
      chronicle: [entry, ...state.chronicle].slice(0, 140),
    },
    success: true,
    message: `Relocated to allied stronghold ${targetPlanetName} (${option.costCredits.toLocaleString()} cr).`,
  };
}
