import {childHazardAt,queueGuardianRescue} from '../childMortality';
import {historicalEventImpactTier} from '../governance/historicalEventAuthority';
import {historicalWorldIsInScope,apexMandate} from '../divergence/apex';
import {replayActionRng} from '../replay/model';
import { checkJobEligibility } from './employment';
import { checkPromotionEligibility } from './promotions';
import { catalogForCharacter } from '../governance/registry';
import { syncServicePosting, quoteServiceExit, settleServiceExit, serviceExitText } from '../serviceObligations';
import { isGarCloneJob } from '../serviceJobCatalog';
import { settleBusinessCareerExit } from '../businessExit';
import { syncBusinessEmpireOnJobChange } from '../businessEmpire';
import { checkEventAgeAccess, isJobAgeEligible } from '../ageAndRoleGates';
import { beginThread } from '../turningPoints/record';
import { prependChronicle, recentChronicle } from '../chronicle/entries';
import { applyStoryEnginePostChoice, recordCharacterToHallOfLegends } from '../storyEngine';
import { applyLivingArcPostChoice } from './livingArcs';
import { applyNpcBetrayalPostChoice } from './npcAutonomy';
import { applyLivingPulsePostChoice } from './livingPulse';
import { applyMomentumFromOutcome } from './addictiveLoops';
import { ensureElectionState } from '../elections';
import {
  GALACTIC_SECTOR_IMPACT_MIN_TIER,
  buildDecisionRippleForChoice,
  getDecisionImpactScope,
  getEraAdjustedHeatDelta,
  getLoreStatBonusForEventChoice,
  sanitizeDecisionRipples,
  sanitizeLoreMasteryState,
} from '../livingHistory';
import type {
  BranchingEventOutcome,
  CharacterState,
  ChronicleEntry,
  EventChoice,
  EventChoiceOutcomePreview,
  EventData,
  GameCatalog,
  StatModifiers,
} from '../types';
import { applyAutomatedDivergenceEventChoice } from '../canonDivergence';
import { tryConsumeBloodOathShield } from '../livingCompanions';
import { ensureGalacticTimelineState, getEffectivePlanetController } from '../governance/timeline';
import { findJobInStateOrCatalog } from '../governance/registry';
import { inferDecreeKind } from '../doctrineChamber';
import { syncNpcMemoryFromEventResolution } from '../npcMemory';
import { applyScaledStatMods } from '../statGrowth';
import { syncJediOrderTitleForJob } from '../institutions/forcePath';
import {
  ADULT_AGE,
  MIN_MARRIAGE_AGE,
  clamp,
  closeCurrentCareerEntry,
  formatGalacticYear,
  makeLogId,
} from '../enginePrimitives';
import type { RngFn } from '../enginePrimitives';
import {
  evaluateStatCheck,
  formatStatCheckLabel,
  getEventById,
  getFactionById,
  getJobById,
  getPlanetById,
} from '../catalogIndex';
import { getLegacyScore } from '../legacyAndCharity';
import { incarcerateCharacter } from '../prisonAndCrime';
import { checkEventChoiceAvailable } from './eventSelection';
import {organicPromotionPrefix,promotionDeclineChoice} from './pulse/career';

/**
 * Resolves a branching random event choice, supporting Step 4B `stat_check`,
 * `success_outcome`/`fail_outcome`, `death_chance` (0-100), `grant_faction`,
 * `fire_from_job`, and `jail_years` (as well as legacy event formats).
 */
export function resolveEventChoice(
  state: CharacterState,
  choiceId: string,
  catalog: GameCatalog,
  rng: RngFn = replayActionRng(state,"event:"+choiceId)
): { state: CharacterState; success: boolean; message: string; checkPassed?: boolean } {
  if(state.guardianRescue)return {state,success:false,message:'Resolve the childhood emergency first.'};
  catalog = catalogForCharacter(catalog,state);
  const event =
    getEventById(catalog, state.pendingEventId, state) ??
    (state.pendingProceduralEvent && state.pendingProceduralEvent.id === state.pendingEventId
      ? state.pendingProceduralEvent
      : undefined);
  if (!event) return { state, success: false, message: 'No active event.' };
  const ageGate = checkEventAgeAccess(state.age,event);
  if (!ageGate.allowed) return { state:{...state,pendingEventId:null,pendingProceduralEvent:null},success:false,message:ageGate.reason ?? 'Event is outside your age range.' };

  if (choiceId === 'age_safe_observe' && state.age < 18 && !event.choices.some(c => checkEventChoiceAvailable(state,c,catalog,event).eligible)) {
    return {state:{...state,pendingEventId:null,pendingProceduralEvent:null},success:true,message:'You let your guardians handle this situation. No personal commitment was made.'};
  }
  // Existing saves may contain a pre-binding review with only paid options.
  // The explicit neutral closure remains available without granting pay or stats.
  if(event.id.startsWith(organicPromotionPrefix)&&choiceId===promotionDeclineChoice.id)return {
    state:{...state,pendingEventId:null,pendingProceduralEvent:null,triggeredUniqueEvents:[...new Set([...state.triggeredUniqueEvents,'seen:'+event.id])]},success:true,message:'You declined this review and kept your existing appointment.'};
  const choice = event.choices.find((c) => c.id === choiceId);
  if (!choice) return { state, success: false, message: 'Invalid choice.' };

  const check = checkEventChoiceAvailable(state, choice, catalog, event);
  if (!check.eligible) {
    return { state, success: false, message: check.reasons[0] ?? 'Choice unavailable.' };
  }

  // Step 4B Branching Event format
  if (choice.success_outcome) {
    const loreBonus = getLoreStatBonusForEventChoice(state, event, choice, catalog);
    const statEval = evaluateStatCheck(state, choice.stat_check, catalog, loreBonus.bonus);
    const outcome: BranchingEventOutcome = statEval.passed
      ? choice.success_outcome
      : choice.fail_outcome ?? choice.success_outcome;

    const vitals = applyScaledStatMods(
      state,
      outcome.stat_changes,
      outcome.force_alignment_delta ?? 0
    );
    let health = vitals.stats.health;
    let credits = state.credits + (outcome.credits_delta ?? 0);

    const factionRep = { ...state.factionRep };
    for (const [fid, delta] of Object.entries(outcome.reputation_delta ?? {})) {
      factionRep[fid] = clamp((factionRep[fid] ?? 0) + delta, -100, 100);
    }

    let factionId = state.factionId;
    let currentJobId = state.currentJobId;
    let yearsInCurrentJob = state.yearsInCurrentJob;
    let careerHistory = [...state.careerHistory];
    let politicalCorruption = clamp(
      (state.politicalCorruption ?? 0) + (outcome.corruption_delta ?? 0),
      0,
      100
    );
    const adjustedHeatDelta = getEraAdjustedHeatDelta(outcome.heat_delta ?? 0, state, catalog);
    let galacticHeat = clamp((state.galactic_heat ?? 0) + adjustedHeatDelta, 0, 100);
    let promotionMerit = state.promotionMerit ?? 0;

    let nextElectionState = state.electionState;
    if (outcome.grant_faction && getFactionById(catalog, outcome.grant_faction)) {
      const oldFactionId = factionId;
      factionId = outcome.grant_faction;
      const job = getJobById(catalog, currentJobId);
      if (job && (job.civilianInstitution ? Boolean(getFactionById(catalog,factionId)?.rivals.includes(job.faction)) : job.faction === oldFactionId)) {
        careerHistory = closeCurrentCareerEntry(careerHistory, state.currentYear);
        currentJobId = null;
        yearsInCurrentJob = 0;
        if (nextElectionState?.heldOffice && nextElectionState.heldOffice.factionId === oldFactionId) {
          nextElectionState = { ...ensureElectionState({ electionState: nextElectionState }), heldOffice: null };
        }
      }
    }

    if (outcome.fire_from_job && currentJobId) {
      careerHistory = closeCurrentCareerEntry(careerHistory, state.currentYear);
      currentJobId = null;
      yearsInCurrentJob = 0;
      if (nextElectionState?.heldOffice) {
        nextElectionState = { ...ensureElectionState({ electionState: nextElectionState }), heldOffice: null };
      }
    }

    let nextPlanetId = state.currentPlanetId;
    let nextExpansionState = state.expansionState;
    if (outcome.move_to_planet_id) {
      const targetPlanet = getPlanetById(catalog, outcome.move_to_planet_id);
      if (targetPlanet) {
        nextPlanetId = targetPlanet.id;
        const prevExp = state.expansionState;
        const visitedSet = new Set<string>(prevExp?.visitedPlanetIds ?? []);
        if (state.birthPlanetId) visitedSet.add(state.birthPlanetId);
        if (state.currentPlanetId) visitedSet.add(state.currentPlanetId);
        visitedSet.add(targetPlanet.id);
        if (prevExp) {
          nextExpansionState = {
            ...prevExp,
            visitedPlanetIds: Array.from(visitedSet),
          };
        }
      }
    }

    let nextForceLevel = vitals.forceLevel;
    if (state.forceSensitive && typeof outcome.min_force_level === 'number') {
      nextForceLevel = clamp(Math.max(nextForceLevel, outcome.min_force_level), 0, 100);
    }

    let nextHighestRankTier = state.highestRankTier ?? 1;
    let nextForcePathState = state.forcePathState;
    let nextRetirement = state.retirement;
    let nextPendingPromotionOffer = state.pendingPromotionOffer;
    if (outcome.assign_job_id) {
      const assignedJob = findJobInStateOrCatalog(state, catalog, outcome.assign_job_id);
      const priorJob=getJobById(catalog,state.currentJobId);
      const lawfulAppointment=assignedJob&&(assignedJob.id===state.currentJobId||assignedJob.rankTier===1||(
        priorJob&&assignedJob.rankTier>priorJob.rankTier
          ? checkPromotionEligibility(state,catalog,assignedJob.id).eligible
          : assignedJob.rankTier<15&&checkJobEligibility(state,assignedJob,catalog).eligible));
      if (assignedJob && lawfulAppointment && isJobAgeEligible(state.age,assignedJob) && (!isGarCloneJob(assignedJob)||state.speciesId==='clone') && (!assignedJob.requirements.species?.length||assignedJob.requirements.species.includes(state.speciesId)) && (!assignedJob.requirements.originId||assignedJob.requirements.originId===state.originId)) {
        if (currentJobId && currentJobId !== assignedJob.id) {
          careerHistory = closeCurrentCareerEntry(careerHistory, state.currentYear);
        }
        if (currentJobId !== assignedJob.id) {
          careerHistory.push({
            jobId: assignedJob.id,
            title: assignedJob.title,
            factionId: assignedJob.faction !== 'independent_civilian' ? assignedJob.faction : factionId,
            rankTier: assignedJob.rankTier,
            startYear: state.currentYear,
            endYear: null,
            yearsServed: 0,
          });
        }
        if (assignedJob.faction !== 'independent_civilian' && !assignedJob.civilianInstitution) {
          factionId = assignedJob.faction;
        }
        if(currentJobId!==assignedJob.id){yearsInCurrentJob=0;promotionMerit=0;}
        currentJobId = assignedJob.id;
        nextHighestRankTier = Math.max(nextHighestRankTier, assignedJob.rankTier);
        nextRetirement = null;
        nextPendingPromotionOffer = null;
        if (
          nextElectionState?.heldOffice &&
          nextElectionState.heldOffice.linkedJobId !== assignedJob.id
        ) {
          nextElectionState = { ...ensureElectionState({ electionState: nextElectionState }), heldOffice: null };
        }
        nextForcePathState =
          syncJediOrderTitleForJob(
            {
              ...state,
              factionId,
              currentJobId,
              forceLevel: nextForceLevel,
              forceAlignment: vitals.forceAlignment,
            },
            assignedJob
          ) ?? nextForcePathState;
      }
    }

    let nextRelationships = state.relationships;
    if (typeof outcome.parent_affinity_delta === 'number' && outcome.parent_affinity_delta !== 0) {
      nextRelationships = state.relationships.map((rel) => {
        const isGuardian =
          rel.alive !== false &&
          (rel.role === 'Parent' ||
            rel.role === 'Guardian' ||
            rel.role === 'parent' ||
            rel.role === 'guardian');
        if (!isGuardian) return rel;
        return {
          ...rel,
          affinity: clamp((rel.affinity ?? 50) + outcome.parent_affinity_delta!, 0, 100),
        };
      });
    }

    const extraCrisisLogs: ChronicleEntry[] = [];
    if (outcome.impeach_or_demote && currentJobId) {
      const curJob = findJobInStateOrCatalog(state, catalog, currentJobId);
      careerHistory = closeCurrentCareerEntry(careerHistory, state.currentYear);
      promotionMerit = 0;
      if (nextElectionState?.heldOffice) {
        nextElectionState = { ...ensureElectionState({ electionState: nextElectionState }), heldOffice: null };
      }
      const demotionCandidates = catalog.jobs
        .filter(
          (j) =>
            j.faction === factionId &&
            j.era.includes(state.eraId) &&
            j.rankTier < (curJob?.rankTier ?? 2) && isJobAgeEligible(state.age,j)
        )
        .sort((a, b) => b.rankTier - a.rankTier);
      const targetTierMax = Math.max(1, (curJob?.rankTier ?? 3) - 2);
      const lowerJob =
        demotionCandidates.find((j) => j.rankTier <= targetTierMax) ?? demotionCandidates[0];
      if (lowerJob) {
        currentJobId = lowerJob.id;
        yearsInCurrentJob = 0;
        careerHistory.push({
          jobId: lowerJob.id,
          title: lowerJob.title,
          factionId,
          rankTier: lowerJob.rankTier,
          startYear: state.currentYear,
          endYear: null,
          yearsServed: 0,
        });
        extraCrisisLogs.push({
          id: makeLogId('impeach', state.currentYear, state.age, state.chronicle.length + 2),
          year: state.currentYear,
          age: state.age,
          type: 'warning',
          title: `Impeached & Demoted: ${lowerJob.title}`,
          body: `Following the governance crisis, you were stripped of ${curJob?.title ?? 'high office'} and demoted down to ${lowerJob.title} (Tier ${lowerJob.rankTier}).`,
        });
      } else {
        currentJobId = null;
        yearsInCurrentJob = 0;
        extraCrisisLogs.push({
          id: makeLogId('impeach', state.currentYear, state.age, state.chronicle.length + 2),
          year: state.currentYear,
          age: state.age,
          type: 'warning',
          title: `Expelled From Office`,
          body: `Following the governance crisis, you were impeached and removed from ${curJob?.title ?? 'office'}.`,
        });
      }
    }

    // Historical sector effects are attached to the actual opening appointment
    // and local polity, not a title or a faction assigned by this outcome.
    const actorRankTier=historicalEventImpactTier(state,catalog);
    const canMutateGalaxy=actorRankTier>=GALACTIC_SECTOR_IMPACT_MIN_TIER&&factionId===state.factionId;
    const mandate=actorRankTier>=15?apexMandate(actorRankTier):undefined;
    let nextGalacticState = state.galacticState
      ? {
          ...state.galacticState,
          planetControlOverrides: { ...state.galacticState.planetControlOverrides },
          factionPowerBalance: { ...state.galacticState.factionPowerBalance },
          activeGalacticDecrees: [...state.galacticState.activeGalacticDecrees],
        }
      : canMutateGalaxy &&
          (outcome.stability_delta ||
            outcome.rival_power_shift ||
            outcome.rival_seize_planets ||
            outcome.repeal_newest_decree)
        ? ensureGalacticTimelineState(state, catalog)
        : undefined;

    if (nextGalacticState && canMutateGalaxy) {
      if (outcome.stability_delta) {
        nextGalacticState.galacticStability = clamp(
          nextGalacticState.galacticStability + outcome.stability_delta,
          0,
          100
        );
      }
      if (outcome.rival_power_shift) {
        const shift = outcome.rival_power_shift;
        nextGalacticState.factionPowerBalance[factionId] = clamp(
          (nextGalacticState.factionPowerBalance[factionId] ?? 50) - Math.round(shift * 0.5),
          5,
          100
        );
        for (const fid of Object.keys(nextGalacticState.factionPowerBalance)) {
          if (fid !== factionId) {
            nextGalacticState.factionPowerBalance[fid] = clamp(
              nextGalacticState.factionPowerBalance[fid] + shift,
              5,
              100
            );
          }
        }
      }
      if (mandate&&state.sandboxRules?.history!=='fixed'&&outcome.rival_seize_planets&&outcome.rival_seize_planets>0) {
        const currentFac=getFactionById(catalog,factionId),era=catalog.eras.find(e=>e.id===state.eraId);
        const rivalId=currentFac?.rivals.find(rid=>era?.activeFactions.includes(rid)&&typeof nextGalacticState!.factionPowerBalance[rid]==='number');
        const anchor=catalog.planets.find(p=>p.id===state.currentPlanetId);
        // No named target means this event can affect only the actor's actual
        // local region, bounded by the earned mandate and known controlled worlds.
        const candidateWorlds=rivalId&&anchor?catalog.planets.filter(p=>p.region===anchor.region&&
          historicalWorldIsInScope(state,catalog,p.id)&&getEffectivePlanetController(state,p.id,catalog)===factionId)
          .sort((a,b)=>Number(b.id===anchor.id)-Number(a.id===anchor.id)||a.id.localeCompare(b.id)):[];
        const seizedNames:string[]=[];
        for(const p of candidateWorlds.slice(0,Math.min(mandate.worlds,Math.max(0,Math.floor(outcome.rival_seize_planets))))){
          nextGalacticState.planetControlOverrides[p.id]=rivalId!;
          seizedNames.push(p.name);
        }
        if(seizedNames.length&&rivalId){
          const rivalShort=getFactionById(catalog,rivalId)?.shortName??rivalId;
          extraCrisisLogs.push({id:makeLogId('seize',state.currentYear,state.age,state.chronicle.length+3),
            year:state.currentYear,age:state.age,type:'warning',title:`Worlds Lost to ${rivalShort}`,
            body:`Rival fleets capitalized on the local crisis to seize ${seizedNames.join(' and ')}.`});
        }
      }
      if (outcome.repeal_newest_decree) {
        const idx = nextGalacticState.activeGalacticDecrees.findIndex(
          (d) => d.factionId===factionId&&inferDecreeKind(d) === 'doctrine'
        );
        if (idx >= 0) {
          const [repealed] = nextGalacticState.activeGalacticDecrees.splice(idx, 1);
          nextGalacticState.decreeCooldownUntilYear = Math.max(
            nextGalacticState.decreeCooldownUntilYear ?? state.currentYear,
            state.currentYear + 2
          );
          extraCrisisLogs.push({
            id: makeLogId('rep_ev', state.currentYear, state.age, state.chronicle.length + 4),
            year: state.currentYear,
            age: state.age,
            type: 'career',
            title: `Decree Repealed in Settlement: ${repealed.title}`,
            body: `As part of the crisis resolution, "${repealed.title}" was repealed from the Doctrine Cabinet.`,
          });
        }
      }
    }

    let alive = state.alive;
    let causeOfDeath = state.causeOfDeath;
    let minorDanger=false;
    const medEvacGuard =
      !state.prison &&
      state.age < 56 &&
      state.stats.health >= 12 &&
      state.sandboxRules?.difficulty !== 'survival' &&
      state.sandboxRules?.challenge == null;
    if (outcome.death_chance > 0 && rng() * 100 < outcome.death_chance) {
      if(childHazardAt(state.age)){minorDanger=true;health=1;}
      else if (medEvacGuard && outcome.death_chance < 55) {
        health = 22;
        const evacFee = Math.min(Math.max(0, credits), 1000);
        credits -= evacFee;
        extraCrisisLogs.push({
          id: makeLogId('medevac', state.currentYear, state.age, state.chronicle.length + 5),
          year: state.currentYear,
          age: state.age,
          type: 'warning',
          title: 'Emergency Bacta Med-Evac',
          body: `You were pulled back from the brink during "${event.title}"! Emergency bacta responders stabilized you at 22 Health${evacFee > 0 ? ` (−${evacFee.toLocaleString()} cr)` : ''}.`,
        });
      } else {
        health = 0;
        alive = false;
        causeOfDeath = `Perished during "${event.title}" (${formatGalacticYear(state.currentYear)}).`;
      }
    } else if (health <= 0) {
      if(childHazardAt(state.age)){minorDanger=true;health=1;}
      else if (medEvacGuard && outcome.death_chance < 55) {
        health = 22;
        const evacFee = Math.min(Math.max(0, credits), 1000);
        credits -= evacFee;
        extraCrisisLogs.push({
          id: makeLogId('medevac', state.currentYear, state.age, state.chronicle.length + 5),
          year: state.currentYear,
          age: state.age,
          type: 'warning',
          title: 'Emergency Bacta Med-Evac',
          body: `Critical wounds during "${event.title}" nearly proved fatal, but rapid med-evac kept you alive at 22 Health${evacFee > 0 ? ` (−${evacFee.toLocaleString()} cr)` : ''}.`,
        });
      } else {
        alive = false;
        causeOfDeath = `Died from wounds suffered during "${event.title}" (${formatGalacticYear(state.currentYear)}).`;
      }
    }

    const seenTag = `seen:${event.id}`;
    const triggeredUniqueEvents = Array.from(
      new Set([
        ...state.triggeredUniqueEvents,
        ...(event.unique ? [event.id] : []),
        seenTag,
      ])
    );

    const checkPrefix = choice.stat_check
      ? `[${formatStatCheckLabel(choice.stat_check)} — ${statEval.passed ? 'Passed' : 'Failed'}] `
      : '';

    const entry: ChronicleEntry = {
      id: makeLogId('ev', state.currentYear, state.age, state.chronicle.length + 1),
      year: state.currentYear,
      age: state.age,
      type: alive ? 'event' : 'death',
      title: event.title,
      body: alive
        ? `${checkPrefix}${outcome.text}`
        : `${checkPrefix}${outcome.text} ${causeOfDeath}`,
    };

    // Record historical experience into Lore Mastery and schedule personal/high-tier decision ripples
    const prevMastery = sanitizeLoreMasteryState(state.loreMastery);
    const nextLoreMastery =
      event.category === 'galactic' || event.category === 'faction'
        ? {
            ...prevMastery,
            livedHistoricalEventIds: Array.from(
              new Set([...prevMastery.livedHistoricalEventIds, event.id])
            ),
          }
        : prevMastery;

    const scheduledRipple = buildDecisionRippleForChoice(
      state,
      event,
      choice,
      outcome,
      statEval.passed,
      catalog
    );
    const existingRipples = sanitizeDecisionRipples(state.decisionRipples);
    const nextDecisionRipples = scheduledRipple
      ? [scheduledRipple, ...existingRipples].slice(0, 36)
      : existingRipples;

    let nextState: CharacterState = {
      ...state,
      alive,
      causeOfDeath,
      factionId,
      factionRep,
      currentPlanetId: nextPlanetId,
      expansionState: nextExpansionState,
      politicalCorruption,
      galactic_heat: galacticHeat,
      promotionMerit,
      stats: { ...vitals.stats, health },
      statProgress: vitals.statProgress,
      credits,
      peakCredits: Math.max(state.peakCredits, credits),
      forceLevel: nextForceLevel,
      forceAlignment: vitals.forceAlignment,
      forcePathState: nextForcePathState,
      currentJobId,
      apexPromotionProof: currentJobId===state.currentJobId?state.apexPromotionProof:undefined,
      yearsInCurrentJob,
      highestRankTier: nextHighestRankTier,
      retirement: nextRetirement,
      pendingPromotionOffer: nextPendingPromotionOffer,
      electionState: nextElectionState,
      careerHistory,
      relationships: nextRelationships,
      galacticState: nextGalacticState,
      triggeredUniqueEvents,
      pendingEventId: null,
      pendingProceduralEvent: null,
      loreMastery: nextLoreMastery,
      decisionRipples: nextDecisionRipples,
      chronicle: recentChronicle([...extraCrisisLogs, entry, ...state.chronicle]),
    };

    if (alive && outcome.jail_years && outcome.jail_years > 0) {
      if (state.age < ADULT_AGE) {
        // Children/minors receive a sector curfew warning instead of adult maximum-security prison
        const curfewEntry: ChronicleEntry = {
          id: makeLogId('warn', state.currentYear, state.age, nextState.chronicle.length + 1),
          year: state.currentYear,
          age: state.age,
          type: 'warning',
          title: 'Sector Youth Curfew Warning',
          body: `Because you are a minor (Age ${state.age}), authorities released you to your guardians with a strict sector curfew warning instead of adult prison detention.`,
        };
        nextState = {
          ...nextState,
          stats: {
            ...nextState.stats,
            morale: clamp(nextState.stats.morale - 5, 0, 100),
          },
          chronicle: prependChronicle(curfewEntry, nextState.chronicle),
        };
      } else {
        nextState = incarcerateCharacter(nextState, outcome.jail_years, event.title, catalog);
      }
    }

    nextState = applyStoryEnginePostChoice(
      nextState,
      event,
      choice,
      statEval.passed,
      catalog,
      rng
    );

    nextState = applyLivingArcPostChoice(nextState, event.id, choice.id);
    nextState = applyNpcBetrayalPostChoice(nextState, event.id, choice.id);
    nextState = applyLivingPulsePostChoice(nextState, event.id, choice.id, statEval.passed, catalog, rng);

    nextState = applyMomentumFromOutcome(state, nextState, {
      passed: statEval.passed,
      eventId: event.id,
      hadStatCheck: Boolean(choice.stat_check),
      isWindfall:
        (event.id.startsWith('lucky_break_') || event.id.startsWith('lp_wild_')) &&
        statEval.passed &&
        nextState.credits > state.credits,
    });

    nextState = syncNpcMemoryFromEventResolution(
      nextState,
      event,
      choice,
      statEval.passed,
      catalog,
      rng
    );

    const divBranchOutcome = applyAutomatedDivergenceEventChoice(
      nextState,
      event,
      choice,
      catalog
    );
    nextState = divBranchOutcome.state;

    if (state.alive && !nextState.alive) {
      nextState = tryConsumeBloodOathShield(nextState);
    }
    if (state.alive && !nextState.alive) {
      recordCharacterToHallOfLegends(nextState, catalog, getLegacyScore(nextState, catalog));
    }

    const voluntaryExit=state.age>=18&&nextState.alive&&((outcome.grant_faction&&nextState.factionId!==state.factionId)||(outcome.assign_job_id&&nextState.currentJobId!==state.currentJobId));
    if(voluntaryExit)nextState=settleServiceExit(state,nextState,catalog,nextState.factionId!==state.factionId?null:getJobById(catalog,nextState.currentJobId));
    nextState = syncServicePosting(settleBusinessCareerExit(state,nextState,catalog,'forced exit'),catalog);
    if(nextState.alive && nextState.currentJobId!==state.currentJobId) nextState=syncBusinessEmpireOnJobChange(nextState,catalog);
    if(minorDanger)nextState=queueGuardianRescue(nextState,{kind:'authored-event',sourceId:event.id,label:'Serious danger during '+event.title,hazardAge:state.age},catalog);
    return {
      success: true,
      checkPassed: statEval.passed,
      message: divBranchOutcome.overrideMessage ?? `${checkPrefix}${outcome.text}`,
      state: scheduledRipple ? beginThread(nextState, 'event', event.title + ' · ' + choice.label, {
        subject: scheduledRipple.followUpHeadline, variant: ['notoriety','debt','burden'].includes(scheduledRipple.tone),
      }) : nextState,
    };
  }

  // Legacy event format fallback
  const eff = choice.effects ?? {};
  const legacyVitals = applyScaledStatMods(state, eff);
  let health = legacyVitals.stats.health;
  const credits = state.credits + (eff.credits ?? 0);

  const factionRep = { ...state.factionRep };
  if (eff.factionRep) {
    for (const [fid, delta] of Object.entries(eff.factionRep)) {
      factionRep[fid] = clamp((factionRep[fid] ?? 0) + delta, -100, 100);
    }
  }

  let factionId = state.factionId;
  let currentJobId = state.currentJobId;
  let yearsInCurrentJob = state.yearsInCurrentJob;
  let careerHistory = [...state.careerHistory];

  let legacyElectionState = state.electionState;
  if (eff.defectToFaction && getFactionById(catalog, eff.defectToFaction)) {
    const oldFactionId = factionId;
    factionId = eff.defectToFaction;
    const job = getJobById(catalog, currentJobId);
    if (job && (job.civilianInstitution ? Boolean(getFactionById(catalog,factionId)?.rivals.includes(job.faction)) : job.faction === oldFactionId)) {
      careerHistory = closeCurrentCareerEntry(careerHistory, state.currentYear);
      currentJobId = null;
      yearsInCurrentJob = 0;
      if (legacyElectionState?.heldOffice && legacyElectionState.heldOffice.factionId === oldFactionId) {
        legacyElectionState = { ...ensureElectionState({ electionState: legacyElectionState }), heldOffice: null };
      }
    }
  }
  if (eff.loseJob && currentJobId) {
    careerHistory = closeCurrentCareerEntry(careerHistory, state.currentYear);
    currentJobId = null;
    yearsInCurrentJob = 0;
    if (legacyElectionState?.heldOffice) {
      legacyElectionState = { ...ensureElectionState({ electionState: legacyElectionState }), heldOffice: null };
    }
  }

  const relationships = [...state.relationships];
  if (eff.addRelationship) {
    const relRole = eff.addRelationship.role.toLowerCase();
    const isAdultRomance = relRole === 'partner' || relRole === 'spouse';
    const exists = relationships.some((r) => r.name === eff.addRelationship!.name);
    if (!exists && (!isAdultRomance || state.age >= MIN_MARRIAGE_AGE)) {
      relationships.push({
        id: `rel_${Date.now()}_${relationships.length}`,
        ...eff.addRelationship,
      });
    }
  }

  let alive = state.alive;
  let causeOfDeath = state.causeOfDeath;
  let legacyMinorDanger=false;
  const legacyMedEvacGuard =
    !state.prison &&
    state.age < 56 &&
    state.stats.health >= 12 &&
    state.sandboxRules?.difficulty !== 'survival' &&
    state.sandboxRules?.challenge == null;
  if (eff.fatalChance && rng() < eff.fatalChance) {
    if(childHazardAt(state.age)){legacyMinorDanger=true;health=1;}
    else if (legacyMedEvacGuard && eff.fatalChance < 0.55) {
      health = 22;
    } else {
      health = 0;
      alive = false;
      causeOfDeath = `Perished during "${event.title}" (${formatGalacticYear(state.currentYear)}).`;
    }
  } else if (health <= 0) {
    if(childHazardAt(state.age)){legacyMinorDanger=true;health=1;}
    else if (legacyMedEvacGuard && (eff.fatalChance ?? 0) < 0.55) {
      health = 22;
    } else {
      alive = false;
      causeOfDeath = `Died from wounds suffered during "${event.title}" (${formatGalacticYear(state.currentYear)}).`;
    }
  }

  const triggeredUniqueEvents = Array.from(
    new Set([
      ...state.triggeredUniqueEvents,
      ...(event.unique ? [event.id] : []),
      `seen:${event.id}`,
    ])
  );

  const outcomeText = choice.outcomeText ?? 'Event resolved.';
  const entry: ChronicleEntry = {
    id: makeLogId('ev', state.currentYear, state.age, state.chronicle.length + 1),
    year: state.currentYear,
    age: state.age,
    type: alive ? 'event' : 'death',
    title: event.title,
    body: alive ? outcomeText : `${outcomeText} ${causeOfDeath}`,
  };

  let legacyNextState: CharacterState = {
    ...state,
    alive,
    causeOfDeath,
    factionId,
    factionRep,
    stats: { ...legacyVitals.stats, health },
    statProgress: legacyVitals.statProgress,
    credits,
    peakCredits: Math.max(state.peakCredits, credits),
    forceLevel: legacyVitals.forceLevel,
    forceAlignment: legacyVitals.forceAlignment,
    currentJobId,
    yearsInCurrentJob,
    electionState: legacyElectionState,
    careerHistory,
    relationships,
    triggeredUniqueEvents,
    pendingEventId: null,
    pendingProceduralEvent: null,
    chronicle: prependChronicle(entry, state.chronicle),
  };

  legacyNextState = applyStoryEnginePostChoice(
    legacyNextState,
    event,
    choice,
    true,
    catalog,
    rng
  );

  legacyNextState = syncNpcMemoryFromEventResolution(
    legacyNextState,
    event,
    choice,
    true,
    catalog,
    rng
  );

  const divLegacyOutcome = applyAutomatedDivergenceEventChoice(
    legacyNextState,
    event,
    choice,
    catalog
  );
  legacyNextState = divLegacyOutcome.state;

  if (state.alive && !legacyNextState.alive) {
    legacyNextState = tryConsumeBloodOathShield(legacyNextState);
  }
  if (state.alive && !legacyNextState.alive) {
    recordCharacterToHallOfLegends(
      legacyNextState,
      catalog,
      getLegacyScore(legacyNextState, catalog)
    );
  }

  if(state.age>=18&&legacyNextState.alive&&choice.effects?.defectToFaction&&legacyNextState.factionId!==state.factionId)
    legacyNextState=settleServiceExit(state,legacyNextState,catalog);
  legacyNextState = syncServicePosting(settleBusinessCareerExit(state,legacyNextState,catalog,'forced exit'),catalog);
  if(legacyNextState.alive && legacyNextState.currentJobId!==state.currentJobId) legacyNextState=syncBusinessEmpireOnJobChange(legacyNextState,catalog);
  if(legacyMinorDanger)legacyNextState=queueGuardianRescue(legacyNextState,{kind:'legacy-event',sourceId:event.id,label:'Serious danger during '+event.title,hazardAge:state.age},catalog);
  return {
    success: true,
    message: divLegacyOutcome.overrideMessage ?? outcomeText,
    state: legacyNextState,
  };
}

// mentorDynastyChild and relocateChildToParentPlanet live in ./dynastySuccession.

/**
 * Pure helper generating transparent consequence & stat-check previews for EventModal choices.
 */
export function getEventChoiceOutcomePreview(
  state: CharacterState,
  choice: EventChoice,
  catalog?: GameCatalog,
  event?: EventData
): EventChoiceOutcomePreview {
  if(catalog) catalog = catalogForCharacter(catalog,state);
  const loreBonus = getLoreStatBonusForEventChoice(state, event, choice, catalog);
  let statCheck: EventChoiceOutcomePreview['statCheck'] = null;
  if (choice.stat_check) {
    const evalRes = evaluateStatCheck(state, choice.stat_check, catalog, loreBonus.bonus);
    const diff = evalRes.current - evalRes.threshold;
    const oddsPct = evalRes.passed ? 100 : clamp(Math.round(50 + diff * 3), 5, 95);
    statCheck = {
      label: formatStatCheckLabel(choice.stat_check),
      current: evalRes.current,
      threshold: evalRes.threshold,
      passed: evalRes.passed,
      oddsPct,
    };
  }

  const statDeltas: string[] = [];
  const factionRepDeltas: Array<{ factionName: string; delta: number }> = [];
  let creditsDelta: number | null = null;
  let forceAlignmentLabel: string | null = null;
  let fatalityRiskPct = 0;
  const specialFlags: string[] = [];

  if (choice.success_outcome) {
    const activeOutcome =
      statCheck && !statCheck.passed && choice.fail_outcome
        ? choice.fail_outcome
        : choice.success_outcome;

    if (activeOutcome.credits_delta !== 0) {
      creditsDelta = activeOutcome.credits_delta;
    }
    const sc = activeOutcome.stat_changes ?? {};
    const statLabels: Array<[keyof StatModifiers, string]> = [
      ['health', 'HP'],
      ['morale', 'Morale'],
      ['intellect', 'INT'],
      ['combat', 'CMB'],
      ['charisma', 'CHA'],
      ['forceLevel', 'Force'],
    ];
    for (const [k, label] of statLabels) {
      const val = sc[k];
      if (typeof val === 'number' && val !== 0) {
        statDeltas.push(`${val > 0 ? '+' : ''}${val} ${label}`);
      }
    }
    for (const [fid, delta] of Object.entries(activeOutcome.reputation_delta ?? {})) {
      if (delta !== 0) {
        const fac = catalog ? getFactionById(catalog, fid) : undefined;
        factionRepDeltas.push({ factionName: fac?.shortName ?? fid, delta });
      }
    }
    if (activeOutcome.force_alignment_delta) {
      forceAlignmentLabel =
        activeOutcome.force_alignment_delta > 0
          ? `+${activeOutcome.force_alignment_delta} Light`
          : `${activeOutcome.force_alignment_delta} Dark`;
    }
    fatalityRiskPct = activeOutcome.death_chance ?? 0;
    if (activeOutcome.grant_faction) {
      const fac = catalog ? getFactionById(catalog, activeOutcome.grant_faction) : undefined;
      specialFlags.push(`Switches Allegiance → ${fac?.shortName ?? activeOutcome.grant_faction}`);
    }
    if (activeOutcome.fire_from_job) specialFlags.push('May forfeit current job');
    if (activeOutcome.jail_years && activeOutcome.jail_years > 0) {
      specialFlags.push(`Risk: ${activeOutcome.jail_years} yr detention`);
    }
  } else if (choice.effects) {
    const eff = choice.effects;
    if (typeof eff.credits === 'number' && eff.credits !== 0) creditsDelta = eff.credits;
    if (eff.health) statDeltas.push(`${eff.health > 0 ? '+' : ''}${eff.health} HP`);
    if (eff.morale) statDeltas.push(`${eff.morale > 0 ? '+' : ''}${eff.morale} Morale`);
    if (eff.intellect) statDeltas.push(`${eff.intellect > 0 ? '+' : ''}${eff.intellect} INT`);
    if (eff.combat) statDeltas.push(`${eff.combat > 0 ? '+' : ''}${eff.combat} CMB`);
    if (eff.charisma) statDeltas.push(`${eff.charisma > 0 ? '+' : ''}${eff.charisma} CHA`);
    if (eff.forceLevel) statDeltas.push(`${eff.forceLevel > 0 ? '+' : ''}${eff.forceLevel} Force`);
    for (const [fid, delta] of Object.entries(eff.factionRep ?? {})) {
      if (delta !== 0) {
        const fac = catalog ? getFactionById(catalog, fid) : undefined;
        factionRepDeltas.push({ factionName: fac?.shortName ?? fid, delta });
      }
    }
    if (eff.forceAlignment) {
      forceAlignmentLabel =
        eff.forceAlignment > 0 ? `+${eff.forceAlignment} Light` : `${eff.forceAlignment} Dark`;
    }
    fatalityRiskPct = eff.fatalChance ? Math.round(eff.fatalChance * 100) : 0;
    if (eff.defectToFaction) {
      const fac = catalog ? getFactionById(catalog, eff.defectToFaction) : undefined;
      specialFlags.push(`Defects → ${fac?.shortName ?? eff.defectToFaction}`);
    }
    if (eff.loseJob) specialFlags.push('Forfeits current job');
    if (eff.addRelationship) specialFlags.push(`Meets ${eff.addRelationship.name}`);
  }

  if(catalog&&state.age>=18){
    const possible=[choice.success_outcome,choice.fail_outcome];
    const departure=possible.some(o=>o&&((o.grant_faction&&o.grant_faction!==state.factionId)||(o.assign_job_id&&quoteServiceExit(state,catalog,getJobById(catalog,o.assign_job_id)))))||Boolean(choice.effects?.defectToFaction&&choice.effects.defectToFaction!==state.factionId);
    const q=departure?quoteServiceExit(state,catalog):null;
    if(q)specialFlags.push('If you leave assigned service: '+serviceExitText(q));
  }
  const rankTier = historicalEventImpactTier(state,catalog);
  const scopeInfo = getDecisionImpactScope(rankTier);
  if (choice.personal_ripple) {
    specialFlags.push(`Lasting Ripple: ${choice.personal_ripple.title}`);
  }

  return {
    statCheck,
    creditsDelta,
    statDeltas: statDeltas.slice(0, 4),
    factionRepDeltas: factionRepDeltas.slice(0, 2),
    forceAlignmentLabel,
    fatalityRiskPct,
    specialFlags,
    loreBonusLabel: loreBonus.label,
    impactScopeLabel: scopeInfo.label,
  };
}
