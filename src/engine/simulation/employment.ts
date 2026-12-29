import { useInheritedCareerReference } from '../lifeSaga/inherit';
import { useSchoolReference } from '../lifePath';
import { getJobMinimumAge } from '../ageAndRoleGates';
import { useClubReference } from '../turningPoints/record';
import { prependChronicle } from '../chronicle/entries';
import { syncYearlyApCapacity } from '../actionPoints';
import {
  buildBandThresholdDilemmaForTrack,
  buildSwornBandCharterRecord,
  detectCrossedBandThreshold,
  recordSwornBandCharter,
} from '../bandThresholdDilemmas';
import { redeemReference } from '../fieldNotes';
import { ensureElectionState, isElectedOfficeJobId } from '../elections';
import { ensureGalacticTimelineState } from '../governance/timeline';
import { applyRegimeStabilityBoost } from '../sovereignAgenda';
import { applyScaledStatMods } from '../statGrowth';
import { getBusinessTierFromJobId, syncBusinessEmpireOnJobChange } from '../businessEmpire';
import { businessExitMessage, quoteBusinessExit, settleBusinessCareerExit } from '../businessExit';
import type {
  CharacterState,
  ChronicleEntry,
  EligibilityResult,
  GameCatalog,
  JobData,
  PlanetData,
  PromotionDilemma,
} from '../types';
import { syncJediOrderTitleForJob } from '../institutions/forcePath';
import {
  clamp,
  closeCurrentCareerEntry,
  getForceAlignmentTag,
  makeLogId,
} from '../enginePrimitives';
import {
  evaluateStatCheck,
  findTriggeredCareerMilestone,
  getCharacterCareerTier,
  getFactionById,
  getJobById,
  getPlanetById,
} from '../catalogIndex';
import {
  getTrackSigningBonus,
  resolveDilemmaChoice,
  resolvePromotionTrack,
} from './promotionTracks';

// Career tier, cumulative service years, and pension helpers are re-exported from ./catalogIndex.
const JOB_PLANET_TITLE_MATCHERS: ReadonlyArray<{ planetId: string; regex: RegExp }> = [
  { planetId: 'coruscant', regex: /\b(coruscant|coruscanti|level 1313)\b/i },
  { planetId: 'tatooine', regex: /\b(tatooine|mos eisley|mos espa)\b/i },
  { planetId: 'naboo', regex: /\b(naboo|theed)\b/i },
  { planetId: 'nar_shaddaa', regex: /\b(nar shaddaa|nar_shaddaa)\b/i },
  { planetId: 'mandalore', regex: /\b(mandalore|sundari)\b/i },
  { planetId: 'korriban', regex: /\b(korriban|moraband)\b/i },
  { planetId: 'lothal', regex: /\b(lothal)\b/i },
  { planetId: 'onderon', regex: /\b(onderon|iziz)\b/i },
  { planetId: 'christophsis', regex: /\b(christophsis)\b/i },
  { planetId: 'dantooine', regex: /\b(dantooine)\b/i },
  { planetId: 'corellia', regex: /\b(corellia|corellian|corsec)\b/i },
  { planetId: 'bespin', regex: /\b(bespin|cloud city|cloud_city)\b/i },
  { planetId: 'kashyyyk', regex: /\b(kashyyyk|kachirho|wroshyr)\b/i },
  { planetId: 'mon_cala', regex: /\b(mon cala|mon calamari|mon_cala|dac)\b/i },
  { planetId: 'csilla', regex: /\b(csilla)\b/i },
  { planetId: 'kamino', regex: /\b(kamino|kaminoan|tipoca)\b/i },
  { planetId: 'mustafar', regex: /\b(mustafar|fortress inquisitorius)\b/i },
  { planetId: 'dathomir', regex: /\b(dathomir)\b/i },
  { planetId: 'canto_bight', regex: /\b(canto bight|canto_bight|cantonica)\b/i },
  { planetId: 'dagobah', regex: /\b(dagobah)\b/i },
  { planetId: 'exegol', regex: /\b(exegol)\b/i },
  { planetId: 'alderaan', regex: /\b(alderaan|alderaanian)\b/i },
  { planetId: 'kuat', regex: /\b(kuat)\b/i },
  { planetId: 'tython', regex: /\b(tython)\b/i },
  { planetId: 'jakku', regex: /\b(jakku)\b/i },
  { planetId: 'ord_mantell', regex: /\b(ord mantell|ord_mantell)\b/i },
  { planetId: 'ryloth', regex: /\b(ryloth)\b/i },
  { planetId: 'geonosis', regex: /\b(geonosis|geonosian)\b/i },
  { planetId: 'kessel', regex: /\b(kessel)\b/i },
  { planetId: 'hoth', regex: /\b(hoth|echo base)\b/i },
  { planetId: 'endor', regex: /\b(endor)\b/i },
  { planetId: 'scarif', regex: /\b(scarif)\b/i },
  { planetId: 'taris', regex: /\b(taris)\b/i },
  { planetId: 'malachor', regex: /\b(malachor)\b/i },
  { planetId: 'odessen', regex: /\b(odessen)\b/i },
  { planetId: 'ilum', regex: /\b(ilum|starkiller)\b/i },
];

/**
 * Resolves any specific charted planet(s) a career role is stationed on,
 * either from explicit job.requirements.planetIds or when a planet / planetary landmark
 * is named in the job's title or identifier.
 */
export function getRequiredPlanetsForJob(
  job: JobData,
  catalog: GameCatalog
): PlanetData[] {
  const matchedIds = new Set<string>();

  if (Array.isArray(job.requirements?.planetIds) && job.requirements.planetIds.length > 0) {
    for (const pid of job.requirements.planetIds) {
      if (pid) matchedIds.add(pid);
    }
  } else {
    const titleAndId = `${job.title} ${job.id}`;
    for (const matcher of JOB_PLANET_TITLE_MATCHERS) {
      if (matcher.regex.test(titleAndId)) {
        matchedIds.add(matcher.planetId);
      }
    }
  }

  if (matchedIds.size === 0) return [];
  const planets: PlanetData[] = [];
  for (const pid of matchedIds) {
    const p = getPlanetById(catalog, pid);
    if (p) planets.push(p);
  }
  return planets;
}

/** Canonical eligibility report, used by the registry, pinned goals and the resolver. */
export interface JobRequirementItem {
  id: string;
  label: string;
  currentText: string;
  requiredText: string;
  met: boolean;
  gapText: string | null;
}
type EffectiveJobStat = 'intellect' | 'charisma' | 'combat' | 'forceLevel';
type StatReader = (stat: EffectiveJobStat) => number;
interface JobEligibilityReport extends EligibilityResult { items: JobRequirementItem[] }

function inspectJobEligibility(
  state: CharacterState,
  job: JobData,
  catalog: GameCatalog,
  readStat: StatReader,
  playerTier: number,
  includeItems = false,
): JobEligibilityReport {
  const reasons: string[] = [];
  const items: JobRequirementItem[] = [];
  const add = (id: string, label: string, currentText: string, requiredText: string,
    met: boolean, reason: string, gapText = reason) => {
    if (!met) reasons.push(reason);
    if (includeItems) items.push({id,label,currentText,requiredText,met,gapText:met?null:gapText});
  };
  if (!state.alive) add('alive','Life status','Deceased','Living',false,'Character is no longer living');
  if (state.prison) add('prison','Legal status','Incarcerated','Free',false,'Cannot apply while incarcerated');
  if (state.world?.collapsed.includes(job.faction)) add('government','Government','Dissolved','Active',false,'This government has dissolved');
  if (!job.era.includes(state.eraId)) add('era','Era','Other era','Current era',false,'Unavailable in the current galactic era');
  if (state.currentJobId === job.id) add('active','Assignment','Current role','Different assignment',false,'Current active assignment');
  const companyTier=getBusinessTierFromJobId(job.id);
  const companyCap=Math.max(1,state.businessEmpire?.peakTier??0,getBusinessTierFromJobId(state.currentJobId));
  if (companyTier > companyCap) {
    add('company','Company tier','T'+companyCap,'T'+companyTier,false,'Grow this company through its own promotion ladder; a new company starts at Tier 1.');
  }
  const isJediYouthInduction = job.faction === 'jedi_order' && job.rankTier <= 2 &&
    /youngling|padawan|journeyer/i.test(job.title);
  const requiredPlanets = getRequiredPlanetsForJob(job, catalog);
  if (!isJediYouthInduction && requiredPlanets.length > 0) {
    const currentPlanet = getPlanetById(catalog, state.currentPlanetId);
    const requiredLabel = requiredPlanets.map(p=>p.name).join(' or ');
    const currentLabel = currentPlanet?.name ?? state.currentPlanetId;
    add('planet','Location',currentLabel,requiredLabel,requiredPlanets.some(p=>p.id===state.currentPlanetId),
      `Requires traveling to ${requiredLabel} (currently on ${currentLabel})`,`Travel to ${requiredLabel}`);
  }

  const isDirectJediPadawanEntry = job.faction === 'jedi_order' && job.rankTier === 2 &&
    /padawan|journeyer/i.test(job.title) && state.forceSensitive && state.age >= 12;
  if(job.rankTier > 1 || job.rankTier > playerTier) add('tier','Rank Tier',`T${playerTier}`,`T${job.rankTier}`,
    job.rankTier <= playerTier || isDirectJediPadawanEntry,
    `Requires Tier ${job.rankTier} (Current Tier: ${playerTier}) — earn higher tiers through promotion`,`Need +${job.rankTier-playerTier} tier via promotion`);
  const minAge = getJobMinimumAge(job);
  add('age','Age',String(state.age),`${minAge}+`,state.age>=minAge,`Requires Age ${minAge}+`,`Unlocks in ${minAge-state.age} yr`);
  if (Array.isArray(job.requirements.species) && job.requirements.species.length > 0) {
    const allowedLabel = job.requirements.species.map(s=>s[0].toUpperCase()+s.slice(1)).join(' / ');
    add('species','Species',state.speciesName,allowedLabel,job.requirements.species.includes(state.speciesId),
      `Restricted to ${allowedLabel} species`,`${allowedLabel} only`);
  }

  const faction = getFactionById(catalog, job.faction);
  const currentRep = state.factionRep[job.faction] ?? 0;
  const minRep = job.requirements.minFactionRep ?? job.requirements.reputation ?? -100;
  const effectiveMinRep = job.rankTier === 1 && job.faction === state.factionId && minRep <= 0 ? Math.min(minRep,-25) : minRep;
  if (effectiveMinRep > -100 || currentRep < effectiveMinRep) add('rep',`${faction?.shortName ?? job.faction} Rep`,
    String(currentRep),String(effectiveMinRep),currentRep>=effectiveMinRep,
    `Requires ${effectiveMinRep}+ standing with ${faction?.shortName ?? job.faction}`,`Need +${effectiveMinRep-currentRep} Rep`);

  if (job.faction !== state.factionId && job.faction !== 'independent_civilian') {
    const activeFaction = getFactionById(catalog, state.factionId);
    if (activeFaction?.rivals.includes(job.faction)) add('rival','Allegiance',activeFaction.shortName,
      `Non-rival of ${faction?.shortName ?? job.faction}`,false,`Rival faction — defect to ${faction?.shortName ?? job.faction} first`,
      `Defect to ${faction?.shortName ?? job.faction} first`);
  }

  const statLabels: Record<string,string> = {health:'Health',intellect:'Intellect',combat:'Combat',charisma:'Charisma'};
  for (const [key, reqVal] of Object.entries(job.requirements.minStats)) {
    if (typeof reqVal !== 'number') continue;
    const current = key==='intellect'||key==='combat'||key==='charisma' ? readStat(key) : (state.stats[key as keyof typeof state.stats]??0);
    add(`stat_${key}`,statLabels[key]??key,String(current),String(reqVal),current>=reqVal,
      `Requires ${statLabels[key]??key} ${reqVal}+`,`Need +${reqVal-current}`);
  }

  if (job.requirements.force.requiredSensitive) {
    add('force_sensitive','Force Sensitive',state.forceSensitive?'Yes':'No','Required',state.forceSensitive,'Requires Force Sensitivity');
    if (state.forceSensitive) {
      const minFL=job.requirements.force.minForceLevel??0;
      const effForce=readStat('forceLevel');
      add('force_level','Force Level',String(effForce),String(minFL),effForce>=minFL,`Requires Force Attunement ${minFL}+`,`Need +${minFL-effForce} Force`);
      const allowed=job.requirements.force.allowedAlignment;
      if (allowed && allowed.length>0) {
        const tag=getForceAlignmentTag(state.forceAlignment);
        add('force_alignment','Force alignment',tag,allowed.join(' or '),allowed.includes(tag),
          `Requires ${allowed.join(' or ')} Force alignment`);
      }
    }
  }
  // The catalog's education text is descriptive, not an enforced prerequisite.
  return {eligible:reasons.length===0,reasons,items};
}

function jobStatReader(state: CharacterState, catalog: GameCatalog): StatReader {
  const values=new Map<EffectiveJobStat,number>();
  return stat=>{
    if (!values.has(stat)) values.set(stat,evaluateStatCheck(state,{stat,threshold:0},catalog).current);
    return values.get(stat)!;
  };
}

/** Use only for a single immutable character/catalog snapshot. A new state gets a new checker. */
export function createJobEligibilityChecker(state: CharacterState, catalog: GameCatalog) {
  const read=jobStatReader(state,catalog);
  const playerTier=getCharacterCareerTier(state,catalog);
  return (job: JobData): EligibilityResult => {
    const {eligible,reasons}=inspectJobEligibility(state,job,catalog,read,playerTier);
    return {eligible,reasons};
  };
}

export function checkJobEligibility(state: CharacterState, job: JobData, catalog: GameCatalog): EligibilityResult {
  const {eligible,reasons}=inspectJobEligibility(state,job,catalog,stat=>evaluateStatCheck(state,{stat,threshold:0},catalog).current,getCharacterCareerTier(state,catalog));
  return {eligible,reasons};
}

export function buildJobRequirementChecklist(state: CharacterState, job: JobData, catalog: GameCatalog): JobRequirementItem[] {
  return inspectJobEligibility(state,job,catalog,jobStatReader(state,catalog),getCharacterCareerTier(state,catalog),true).items;
}

export interface DirectJobBandDilemmaContext {
  job: JobData;
  dilemma: PromotionDilemma;
  baseSigningBonus: number;
  salaryDelta: number;
}

/**
 * Inspects whether directly applying for a job crosses an unsworn Band Threshold
 * (Tier 6, Tier 14, or Tier 15). Used by the UI to trigger the Band Ascension Modal
 * before committing `applyForJob(state, jobId, catalog, dilemmaChoiceId)`.
 */
export function getDirectJobBandDilemma(
  state: CharacterState,
  jobId: string,
  catalog: GameCatalog
): DirectJobBandDilemmaContext | null {
  const job = getJobById(catalog, jobId);
  if (!job) return null;
  const check = checkJobEligibility(state, job, catalog);
  if (!check.eligible) return null;

  const currentJob = getJobById(catalog, state.currentJobId);
  const prevTier = currentJob?.rankTier ?? 0;
  const crossedBand = detectCrossedBandThreshold(
    prevTier,
    job.rankTier,
    state.swornBandCharters
  );
  if (!crossedBand) return null;

  const trackId = resolvePromotionTrack(job);
  const dilemma = buildBandThresholdDilemmaForTrack(crossedBand, trackId, job, state);
  const baseSigningBonus = getTrackSigningBonus(trackId, job);
  const salaryDelta = Math.max(0, job.salary - (currentJob?.salary ?? 0));
  return { job, dilemma, baseSigningBonus, salaryDelta };
}

// closeCurrentCareerEntry is re-exported from ./enginePrimitives.
export function applyForJob(
  state: CharacterState,
  jobId: string,
  catalog: GameCatalog,
  dilemmaChoiceId?: string
): { state: CharacterState; success: boolean; message: string } {
  const job = getJobById(catalog, jobId);
  if (!job) {
    return { state, success: false, message: 'Role not found in galactic registry.' };
  }
  const check = checkJobEligibility(state, job, catalog);
  if (!check.eligible) {
    return { state, success: false, message: check.reasons[0] ?? 'Not eligible for this role.' };
  }

  const currentJob = getJobById(catalog, state.currentJobId);
  const prevTier = currentJob?.rankTier ?? 0;
  const crossedBand = detectCrossedBandThreshold(
    prevTier,
    job.rankTier,
    state.swornBandCharters
  );

  const trackId = resolvePromotionTrack(job);
  const bandDilemma = crossedBand
    ? buildBandThresholdDilemmaForTrack(crossedBand, trackId, job, state)
    : null;
  const chosenStance = bandDilemma ? resolveDilemmaChoice(bandDilemma, dilemmaChoiceId) : null;

  const faction = getFactionById(catalog, job.faction);
  const updatedHistory = closeCurrentCareerEntry(state.careerHistory, state.currentYear);
  updatedHistory.push({
    promoted: false,
    jobId: job.id,
    title: job.title,
    factionId: job.faction,
    rankTier: job.rankTier,
    startYear: state.currentYear,
    endYear: null,
    yearsServed: 0,
  });

  const returningFromRetirement = Boolean(state.retirement);
  const newEntry: ChronicleEntry = {
    id: makeLogId('job', state.currentYear, state.age, state.chronicle.length + 1),
    year: state.currentYear,
    age: state.age,
    type: bandDilemma ? 'milestone' : 'career',
    title: bandDilemma
      ? `${bandDilemma.bandLabel ?? 'Band Ascension'}: ${job.title}`
      : returningFromRetirement
        ? `Returned from Retirement: ${job.title}`
        : `Commissioned: ${job.title}`,
    body: returningFromRetirement
      ? `Came out of retirement to accept a ${job.rankLabel} post with ${faction?.name ?? job.faction} at ${job.salary.toLocaleString()} credits per year. Retirement pension is suspended while on active duty.`
      : `Accepted a ${job.rankLabel} post with ${faction?.name ?? job.faction} at ${job.salary.toLocaleString()} credits per year.`,
  };

  const nextFactionId =
    job.faction !== 'independent_civilian' ? job.faction : state.factionId;

  const isJediYouthInduction =
    job.faction === 'jedi_order' &&
    job.rankTier <= 2 &&
    /youngling|padawan|journeyer/i.test(job.title);
  const requiredTemplePlanets = isJediYouthInduction
    ? getRequiredPlanetsForJob(job, catalog)
    : [];
  const escortedPlanet =
    requiredTemplePlanets.length > 0 &&
    !requiredTemplePlanets.some((p) => p.id === state.currentPlanetId)
      ? requiredTemplePlanets[0]
      : null;

  const unlockedTier = getCharacterCareerTier(state, catalog);

  let nextCredits = state.credits;
  let nextRep = state.factionRep;
  let nextHeat = state.galactic_heat ?? 0;
  let nextCorruption = state.politicalCorruption ?? 0;
  let nextAlignment = state.forceAlignment ?? 0;
  let nextStats = state.stats;
  let nextStatProgress = state.statProgress;
  let nextForceLevel = state.forceLevel;
  let nextGalacticState = state.galacticState;
  let nextSwornBandCharters = state.swornBandCharters;
  let bandClause = '';
  let swornCharterTitle = '';

  if (bandDilemma && chosenStance) {
    const baseSigningBonus = getTrackSigningBonus(trackId, job);
    const signingBonus = Math.max(
      250,
      Math.round((baseSigningBonus * chosenStance.signingBonusMult) / 50) * 50
    );
    nextCredits += signingBonus;

    const repCopy = { ...state.factionRep };
    repCopy[job.faction] = clamp((repCopy[job.faction] ?? 0) + chosenStance.repDelta, -100, 100);
    nextRep = repCopy;

    nextHeat = clamp(nextHeat + (chosenStance.heatDelta ?? 0), 0, 100);
    nextCorruption = clamp(nextCorruption + (chosenStance.corruptionDelta ?? 0), 0, 100);
    nextAlignment = clamp(nextAlignment + (chosenStance.alignmentDelta ?? 0), -100, 100);

    const vitals = applyScaledStatMods(state, {
      intellect: chosenStance.statDeltas.intellect ?? 0,
      combat: chosenStance.statDeltas.combat ?? 0,
      charisma: chosenStance.statDeltas.charisma ?? 0,
      morale: chosenStance.statDeltas.morale ?? 0,
      forceLevel: state.forceSensitive ? chosenStance.statDeltas.forceLevel ?? 0 : 0,
    });
    nextStats = vitals.stats;
    nextStatProgress = vitals.statProgress;
    nextForceLevel = vitals.forceLevel;

    if (chosenStance.hegemonyDelta) {
      const gState = ensureGalacticTimelineState(state, catalog);
      const nextPower = { ...gState.factionPowerBalance };
      nextPower[job.faction] = clamp(
        (nextPower[job.faction] ?? 45) + chosenStance.hegemonyDelta,
        5,
        100
      );
      nextGalacticState = {
        ...gState,
        factionPowerBalance: nextPower,
      };
    }

    const charterRecord = buildSwornBandCharterRecord(
      crossedBand!,
      trackId,
      chosenStance,
      job.title,
      job.faction,
      state.currentYear
    );
    nextSwornBandCharters = recordSwornBandCharter(state.swornBandCharters, charterRecord);
    swornCharterTitle = charterRecord.title;
    bandClause = ` ${chosenStance.chronicleNote} Sworn Band Charter: "${charterRecord.title}" (${charterRecord.passiveSummary}). Accession grant: +${signingBonus.toLocaleString()} cr.`;
  }

  const syncedForcePath = syncJediOrderTitleForJob(
    { ...state, forceLevel: nextForceLevel },
    job
  );

  const prevHeldOffice = state.electionState?.heldOffice ?? null;
  const vacatedOfficeNote = prevHeldOffice
    ? ` Taking this post automatically vacated your elected seat as ${prevHeldOffice.officeTitle}.`
    : '';
  const finalEntry: ChronicleEntry = {
    ...newEntry,
    body: `${newEntry.body}${bandClause}${vacatedOfficeNote}${
      escortedPlanet ? ` Jedi Seekers escorted you to the Temple enclave on ${escortedPlanet.name}.` : ''
    }`,
  };

  const nextElectionState = prevHeldOffice
    ? {
        ...ensureElectionState(state),
        heldOffice: null,
      }
    : state.electionState;

  let nextState: CharacterState = {
    ...state,
    factionId: nextFactionId,
    currentPlanetId: escortedPlanet ? escortedPlanet.id : state.currentPlanetId,
    currentJobId: job.id,
    yearsInCurrentJob: 0,
    // Promotion readiness belongs to the prior assignment; accumulated rank and experience remain.
    promotionMerit: 0,
    highestRankTier: Math.max(unlockedTier, job.rankTier),
    retirement: null,
    politicalPromotionBoost: 0,
    pendingPromotionOffer: null,
    credits: nextCredits,
    peakCredits: Math.max(state.peakCredits, nextCredits),
    factionRep: nextRep,
    galactic_heat: nextHeat,
    politicalCorruption: nextCorruption,
    forceAlignment: nextAlignment,
    stats: nextStats,
    statProgress: nextStatProgress,
    forceLevel: nextForceLevel,
    galacticState: nextGalacticState,
    swornBandCharters: nextSwornBandCharters,
    forcePathState: syncedForcePath ?? state.forcePathState,
    electionState: nextElectionState,
    careerHistory: updatedHistory,
    chronicle: prependChronicle(finalEntry, state.chronicle),
  };

  if (chosenStance?.stabilityDelta) {
    nextState = {
      ...nextState,
      sovereignAgenda: applyRegimeStabilityBoost(nextState, catalog, chosenStance.stabilityDelta),
    };
  }

  if (bandDilemma) {
    nextState = syncYearlyApCapacity(nextState, catalog, { refillOnIncrease: true });
  }

  const sale = !getBusinessTierFromJobId(job.id) ? quoteBusinessExit(state,catalog) : null;
  nextState = syncBusinessEmpireOnJobChange(settleBusinessCareerExit(state,nextState,catalog), catalog);

  const triggeredMilestone = findTriggeredCareerMilestone(nextState, job, catalog, false);
  if (triggeredMilestone && !nextState.pendingCareerMilestoneId) {
    nextState.pendingCareerMilestoneId = triggeredMilestone.id;
  }

  return {
    success: true,
    message: sale && !nextState.businessEmpire ? `Assigned as ${job.title}. ${businessExitMessage(sale)}` : triggeredMilestone
      ? `Assigned as ${job.title} — Career Milestone unlocked: ${triggeredMilestone.title}!`
      : swornCharterTitle
        ? `Commissioned as ${job.title} — Sworn "${swornCharterTitle}"!`
        : prevHeldOffice
          ? `Assigned as ${job.title} (vacated ${prevHeldOffice.officeTitle}).`
          : `Assigned as ${job.title}.`,
    state: useInheritedCareerReference(useSchoolReference(useClubReference(redeemReference(nextState, job), job.title), job), job),
  };
}

export function resignFromJob(
  state: CharacterState,
  catalog: GameCatalog
): CharacterState {
  if (!state.currentJobId || !state.alive || state.prison) return state;
  const oldJob = getJobById(catalog, state.currentJobId);
  const updatedHistory = closeCurrentCareerEntry(state.careerHistory, state.currentYear);
  const prevHeldOffice = state.electionState?.heldOffice ?? null;
  const resigningElectedOffice = Boolean(
    prevHeldOffice &&
      (!prevHeldOffice.linkedJobId ||
        prevHeldOffice.linkedJobId === state.currentJobId ||
        isElectedOfficeJobId(state.currentJobId))
  );

  const entry: ChronicleEntry = {
    id: makeLogId('resign', state.currentYear, state.age, state.chronicle.length + 1),
    year: state.currentYear,
    age: state.age,
    type: 'career',
    title: resigningElectedOffice
      ? `Resigned from Office: ${prevHeldOffice!.officeTitle}`
      : `Resigned: ${oldJob?.title ?? 'Previous Role'}`,
    body: resigningElectedOffice
      ? `Stepped down from elected office as ${prevHeldOffice!.officeTitle}, returning to private citizenship.`
      : `Stepped down from active duty to pursue other opportunities across the sector.`,
  };

  const nextElectionState = resigningElectedOffice
    ? {
        ...ensureElectionState(state),
        heldOffice: null,
      }
    : state.electionState;

  return settleBusinessCareerExit(state,{
    ...state,
    currentJobId: null,
    yearsInCurrentJob: 0,
    promotionMerit: 0,
    politicalPromotionBoost: 0,
    pendingPromotionOffer: null,
    electionState: nextElectionState,
    careerHistory: updatedHistory,
    chronicle: prependChronicle(entry, state.chronicle),
  },catalog,'resignation');
}
