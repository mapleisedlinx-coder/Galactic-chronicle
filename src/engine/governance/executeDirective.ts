import {historicalAppointment,historicalApexGate,governingAppointment,governingContestedSiteIds,governingSiteIds} from './historicalAuthority';
import {recordCareerPromotion} from '../careerNetwork';
import { AGE_GATES, isAgeInRange } from '../ageAndRoleGates';
import { recordApexOutcome } from './apexProof';
import { foundingImpact,foundingSiteIds } from './divergenceImpact';
import { settleBusinessCareerExit } from '../businessExit';
import { prependChronicle } from '../chronicle/entries';
import { clampInteger as clamp } from '../limits';
import {
  DOCTRINE_PILLAR_LABELS,
  applyRepealShockAndCooldown,
  buildDoctrineCabinetSummary,
  buildDoctrineCrisisEvent,
} from '../doctrineChamber';
import { makeUniqueChronicleId } from '../chronicleIds';
import { spendActionPoint } from '../actionPoints';
import { applyAttributeModPatch } from '../statGrowth';
import type {
  CharacterState,
  EventData,
  ChronicleEntry,
  GalacticDecreeRecord,
  GalacticDirectiveExecutionOptions,
  GalacticDirectiveId,
  GalacticDirectiveResult,
  GalacticTimelineState,
  GameCatalog,
  LoreEntry,
} from '../types';
import { formatYear } from './rules';
import type { RngFn } from './rules';
import { findJobInStateOrCatalog,catalogForCharacter } from './registry';
import { ensureGalacticTimelineState, getEffectivePlanetController } from './timeline';
import {
  getAvailableDecreeDoctrines,
  getGalacticDirectivesForCharacter,
  selectTargetPlanetForAnnexation,getDirectiveAuthorityProfile,publicDirective,getDirectivePublicExpenseSignature,
} from './directives';
import { generatePreservedRegimeAlternateEra, generateProceduralAlternateEra } from './alternateEras';
import { quoteSovereignPublicExpense,spendSovereignPublicExpense,recordSovereignRatifiedDoctrine } from '../sovereignScenario/treasury';
import { lifeDecisionBusy } from '../lifeAvailability';

/**
 * Executes a tier-scaled Galactic Command & Sovereignty Directive.
 */
export function executeGalacticDirective(
  state: CharacterState,
  directiveId: GalacticDirectiveId,
  catalog: GameCatalog,
  rng: RngFn = Math.random,
  options?: GalacticDirectiveExecutionOptions
): GalacticDirectiveResult {
  if (!state.alive) {
    return { state, success: false, outcome: 'blocked', message: 'Character is deceased.' };
  }
  if (state.prison) {
    return {
      state,
      success: false,
      outcome: 'blocked',
      message: 'Galactic directives are unavailable while incarcerated.',
    };
  }
  if (lifeDecisionBusy(state)) {
    return {
      state,
      success: false,
      outcome: 'blocked',
      message: 'Resolve active galactic alert first.',
    };
  }
  // A sovereign directive creates the same age-22 appointment as the historical
  // transition route. Recheck before any AP or credit settlement.
  if (directiveId === 'diverge_timeline' && !isAgeInRange(state.age, AGE_GATES.SOVEREIGN_DIVERGENCE)) {
    return { state, success: false, outcome: 'blocked', message: `Requires Age ${AGE_GATES.SOVEREIGN_DIVERGENCE}+ to claim the sovereign appointment.` };
  }
  let apDir = spendActionPoint(state, `directive:${directiveId}`);
  if (!apDir.allowed) {
    return {
      state,
      success: false,
      outcome: 'blocked',
      message: apDir.message,
    };
  }

  const directives = getGalacticDirectivesForCharacter(state, catalog);
  const directive = directives.find((d) => d.id === directiveId);
  if (!directive) {
    return { state, success: false, outcome: 'blocked', message: 'Unknown galactic directive.' };
  }
  if (!directive.unlocked) {
    return {
      state,
      success: false,
      outcome: 'blocked',
      message: directive.lockReason ?? `Requires Rank Tier ${directive.minTier}+`,
    };
  }
  const isPublic=publicDirective(directiveId);
  if(isPublic&&options?.publicExpenseSignature!==undefined&&options.publicExpenseSignature!==getDirectivePublicExpenseSignature(state,catalog,directiveId,options))return {state,success:false,outcome:'blocked',message:'Public directive terms changed; review current quote.'};
  if (!isPublic && state.credits < directive.costCredits) {
    return {
      state,
      success: false,
      outcome: 'blocked',
      message: `Need ${directive.costCredits.toLocaleString()} credits to authorize ${directive.title}.`,
    };
  }

  const profile = getDirectiveAuthorityProfile(state, catalog);
  const currentJob = findJobInStateOrCatalog(state, catalog, state.currentJobId);
  const currentFaction = catalog.factions.find((f) => f.id === state.factionId);
  const facName = currentFaction?.shortName ?? state.factionId;
  const gState = ensureGalacticTimelineState(state, catalog);

  const nextPower = { ...gState.factionPowerBalance };
  const nextOverrides = { ...gState.planetControlOverrides };
  let nextDecrees = [...gState.activeGalacticDecrees];
  const nextLoreLog = [...gState.proceduralLoreLog];
  const nextRep = { ...state.factionRep };

  if(directiveId==='diverge_timeline'){
    const existing=gState.activeAlternateEra;
    const consolidation=gState.timelineMode==='divergent'&&existing&&existing.sovereignClaimed!==false&&!options?.scenarioId;
    if(!consolidation&&!foundingSiteIds(state,catalog,profile.rankTier).length)return {state,success:false,outcome:'blocked',message:'No verified controlled or contested founding site.'};
  }
  const appointment=governingAppointment(state,catalog);
  const targets=governingContestedSiteIds(state,catalog);
  const chosenTarget=directiveId==='annex_planet'?selectTargetPlanetForAnnexation(state,catalog,options?.targetPlanetId):undefined;
  if(directiveId==='annex_planet'&&!chosenTarget||directiveId==='theater_offensive'&&!targets.length)return {state,success:false,outcome:'blocked',message:'No verified current contested target in your earned jurisdiction.'};
  let publicMandate:GalacticDecreeRecord['publicMandate'];
  const spendPublic=(sourceId:string)=>{
    const q=quoteSovereignPublicExpense(state,catalog,sourceId);
    if(!q?.eligible)return q?.reason??'No verified public expense.';
    const paid=spendSovereignPublicExpense(state,catalog,q);if(!paid.success)return paid.message;
    const ap=spendActionPoint(paid.state,`directive:${directiveId}`);if(!ap.allowed)return ap.message;
    apDir=ap;
    publicMandate={owner:q.owner,route:q.route,office:q.office,siteId:q.siteId,polity:q.polity,sourceId:q.sourceId,year:q.year};
    return undefined;
  };
  if(isPublic&&directiveId!=='supreme_decree'){
    const reason=spendPublic('directive:'+directiveId);if(reason)return {state,success:false,outcome:'blocked',message:reason};
  }
  // Supreme-decree selection validates its exact doctrine, slot and spending
  // before the actual ratification roll. No blocked action consumes RNG.
  const roll = directiveId==='supreme_decree'?0:rng()*100;
  const succeeded = roll <= directive.successChance;

  // Tier 6+ Faction Preservation: keeps faction alive without claiming Emperor / Sovereign Throne
  if (directiveId === 'preserve_faction_regime') {
    if (profile.rankTier < 6||!historicalAppointment(state,catalog)||(state.annualApLedger?.actionUsage?.['directive:preserve_faction_regime']??0)>0) {
      return {
        state,
        success: false,
        outcome: 'blocked',
        message: `Requires Rank Tier 6+ to stabilize and preserve ${facName} (Current: Tier ${profile.rankTier}).`,
      };
    }

    const existingAlt = gState.activeAlternateEra;
    const preservedEra =
      gState.timelineMode === 'divergent' && existingAlt
        ? existingAlt
        : generatePreservedRegimeAlternateEra(state, catalog, options?.scenarioId);

    nextPower[state.factionId] = clamp(
      (nextPower[state.factionId] ?? 50) + Math.max(12, directive.factionPowerShift),
      10,
      100
    );
    nextRep[state.factionId] = clamp((nextRep[state.factionId] ?? 0) + 18, -100, 100);
    const netCredits = state.credits - directive.costCredits;
    const nextLoreEntry: LoreEntry = {
      id: `lore_pres_${state.currentYear}_${nextLoreLog.length + 1}`,
      title: `${preservedEra.shortName} Defense Charter (${formatYear(state.currentYear)})`,
      category: 'eras',
      subtitle: `${preservedEra.loreTradition} · Stabilized by ${state.name}`,
      eraIds: [state.eraId],
      factionIds: [state.factionId],
      summary: preservedEra.summary,
      body: `${state.name} (${currentJob?.title ?? 'Tier 6+ Commander'}) reinforced ${facName} continuity against predetermined collapse—retaining their current posting (${currentJob?.title ?? 'Unassigned'}) while paving the road to Tier 15+ True Supremacy.`,
      keyFigures: [state.name, ...(currentFaction ? [currentFaction.name] : [])],
    };
    if (!existingAlt) {
      nextLoreLog.unshift(nextLoreEntry);
    }

    const presEntry: ChronicleEntry = {
      id: makeUniqueChronicleId('chron_pres', state.currentYear, state.chronicle),
      year: state.currentYear,
      age: state.age,
      type: 'milestone',
      title: `Faction Preserved: ${facName} Holds the Line`,
      body: `[Tier ${profile.rankTier} Command Continuity] You fortified ${facName} supply lines and chain of command (+${directive.factionPowerShift}% Hegemony), preventing canonical collapse while retaining your rank as ${currentJob?.title ?? 'Commander'}. Advance to Rank Tier 15+ to claim True Supremacy.`,
    };

    const presStatPatch = applyAttributeModPatch(apDir.state, {
      intellect: 2,
      charisma: 2,
      morale: 10,
    });
    return {
      success: true,
      outcome: 'success',
      divergedTimeline: false,
      message: `${facName} order preserved! You kept your posting (${currentJob?.title ?? 'Rank Tier ' + profile.rankTier}) and prevented faction collapse. Promote to Tier 15+ to claim True Supremacy.`,
      state: {
        ...apDir.state,
        ...presStatPatch,
        credits: netCredits,
        peakCredits: Math.max(state.peakCredits, netCredits),
        factionRep: nextRep,
        promotionMerit: state.promotionMerit,
        galacticState: {
          ...gState,
          timelineMode: 'divergent',
          divergenceCount: Math.max(1, gState.divergenceCount),
          galacticStability: clamp(gState.galacticStability + 10, 0, 100),
          activeAlternateEra: preservedEra,
          planetControlOverrides: nextOverrides,
          factionPowerBalance: nextPower,
          proceduralLoreLog: nextLoreLog.slice(0, 20),
        },
        chronicle: prependChronicle(presEntry, state.chronicle),
      },
    };
  }

  // Special Case: Sovereign Timeline Divergence & Throne Claim strictly at Tier 15+
  if (directiveId === 'diverge_timeline') {
    if (profile.rankTier < 15||historicalApexGate(state,catalog).lock||(state.annualApLedger?.actionUsage?.['directive:diverge_timeline']??0)>0) {
      return {
        state,
        success: false,
        outcome: 'blocked',
        message: `Requires Rank Tier 15+ to claim True Supremacy & the Sovereign Throne (Current: Tier ${profile.rankTier}). Use Tier 6+ Faction Preservation while climbing past the Tier 14 Threshold.`,
      };
    }

    // Prevent accidental self-reformation overwrite ONLY when already ruling as Sovereign (sovereignClaimed !== false)
    if (
      gState.timelineMode === 'divergent' &&
      gState.activeAlternateEra &&
      gState.activeAlternateEra.sovereignClaimed !== false &&
      !options?.scenarioId
    ) {
      const activeEra = gState.activeAlternateEra;
      const scope=(activeEra as typeof activeEra&{foundingScope?:{worldIds:string[]}}).foundingScope;
      const retained=(scope?.worldIds??[]).filter(id=>catalog.planets.some(p=>p.id===id)&&getEffectivePlanetController(state,id,catalog)===state.factionId);
      if(!retained.length)return {state,success:false,outcome:'blocked',message:'No verified already settled world remains available for consolidation.'};
      nextPower[state.factionId]=clamp((nextPower[state.factionId]??65)+Math.max(10,directive.factionPowerShift),10,100);
      const nextCredits=state.credits-directive.costCredits;
      const consEntry:ChronicleEntry={id:makeUniqueChronicleId('chron_cons',state.currentYear,state.chronicle),year:state.currentYear,age:state.age,type:'milestone',
        title:'Sovereign Consolidation: '+activeEra.name,body:'Reinforced '+retained.length+' already controlled charter worlds. Personal implementation cost '+directive.costCredits+' cr; no new territory or private dividend.'};
      return {success:true,outcome:'success',divergedTimeline:false,message:'Consolidated '+activeEra.name+' within '+retained.length+' existing worlds.',
        state:{...apDir.state,credits:nextCredits,galacticState:{...gState,galacticStability:clamp(gState.galacticStability+10,0,100),factionPowerBalance:nextPower},
          chronicle:prependChronicle(consEntry,state.chronicle)}};
    }

    const generatedEra = generateProceduralAlternateEra(
      state,
      catalog,
      options?.scenarioId,
      rng
    );
    const founding=foundingImpact(state,catalog,generatedEra,profile.rankTier);
    const altEra=founding.alt,scope=(altEra as typeof altEra&{foundingScope?:{worldIds:string[]}}).foundingScope;
    if(!scope?.worldIds.length)return {state,success:false,outcome:'blocked',message:'No verified controlled or contested founding site.'};
    nextPower[state.factionId]=clamp((nextPower[state.factionId]??50)+founding.power,10,100);
    for(const id of scope.worldIds) nextOverrides[id]=state.factionId;
    const flippedNames=founding.names;

    const sovereignJob = altEra.proceduralJobs[0];
    const newLoreEntry: LoreEntry = {
      id: `lore_${altEra.id}`,
      title: `${altEra.name} (${formatYear(state.currentYear)})`,
      category: 'eras',
      subtitle: `${altEra.loreTradition} · Forged by ${state.name}`,
      eraIds: [state.eraId],
      factionIds: [state.factionId],
      summary: altEra.summary,
      body: `${altEra.summary} Under this divergent timeline, ${flippedNames.join(', ')} realigned under ${facName} rule while galactic forces mobilized against the ${altEra.crisisVector}.`,
      keyFigures: [state.name, ...(currentFaction ? [currentFaction.name] : [])],
    };
    nextLoreLog.unshift(newLoreEntry);

    const sovereignTier = sovereignJob?.rankTier ?? Math.max(profile.rankTier, 15);
    const newDecree: GalacticDecreeRecord = {
      id: `decree_div_${state.currentYear}_${nextDecrees.length + 1}`,
      title: `Founding Charter of ${altEra.name}`,
      kind: 'institution',
      loreReference: altEra.loreTradition,
      enactedYear: state.currentYear,
      enactedByTitle: sovereignJob?.title ?? currentJob?.title ?? 'Supreme Sovereign',
      factionId: state.factionId,
      rankTier: Math.max(profile.rankTier, sovereignTier),
      impactPct: founding.impactPct,
      summary: founding.summary,
      annualCreditModifier: 0,
      statBonus: { charisma: 4, intellect: 4, combat: 3, morale: 12 },
    };
    // Founding charters replace prior founding fiscal commitments; the history remains in lore.
    nextDecrees=nextDecrees.filter(d=>!d.id.startsWith('decree_div_')&&!d.id.startsWith('dec_trans_'));
    nextDecrees.unshift(newDecree);

    const netCredits = state.credits - directive.costCredits;
    nextRep[state.factionId] = clamp((nextRep[state.factionId] ?? 0) + 25, -100, 100);

    // Promote player to the newly created Tier 15 Sovereign role of their alternate timeline
    const assignSovereignId = sovereignJob ? sovereignJob.id : state.currentJobId;
    const careerHistory = [...state.careerHistory];
    if (sovereignJob && assignSovereignId !== state.currentJobId) {
      if (careerHistory.length > 0 && careerHistory[careerHistory.length - 1].endYear === null) {
        careerHistory[careerHistory.length - 1] = {
          ...careerHistory[careerHistory.length - 1],
          endYear: state.currentYear,
        };
      }
      careerHistory.push({
        jobId: sovereignJob.id,
        title: sovereignJob.title,
        factionId: state.factionId,
        rankTier: sovereignJob.rankTier,
        startYear: state.currentYear,
        endYear: null,
        yearsServed: 0,
      });
    }

    const entry: ChronicleEntry = {
      id: makeUniqueChronicleId('chron_div', state.currentYear, state.chronicle),
      year: state.currentYear,
      age: state.age,
      type: 'milestone',
      title: `TIMELINE DIVERGENCE: ${altEra.name}`,
      body: `[Tier ${sovereignTier} Sovereign Impact · ${altEra.loreTradition}] ${altEra.summary} Systems realigned: ${flippedNames.join(', ')}. Predetermined historical eras have been superseded by your new galactic order!`,
    };

    const nextGalacticState: GalacticTimelineState = {
      timelineMode: 'divergent',
      divergenceCount: gState.divergenceCount + 1,
      galacticStability: clamp(gState.galacticStability + founding.stability, 0, 100),
      activeAlternateEra: altEra,
      planetControlOverrides: nextOverrides,
      factionPowerBalance: nextPower,
      activeGalacticDecrees: nextDecrees.slice(0, 12),
      proceduralLoreLog: nextLoreLog.slice(0, 20),
    };

    const divStatPatch = applyAttributeModPatch(apDir.state, {
      charisma: 5,
      intellect: 4,
      combat: 3,
      morale: 15,
    });
    const founded:CharacterState={

        ...apDir.state,
        ...divStatPatch,
        currentJobId: assignSovereignId,
        apexPromotionProof: undefined,
        yearsInCurrentJob: 0,
        highestRankTier: Math.max(state.highestRankTier ?? 0, sovereignTier),
        careerHistory,
        credits: netCredits,
        peakCredits: Math.max(state.peakCredits, netCredits),
        factionRep: nextRep,
        promotionMerit: 0,
        workplace:state.workplace?{...state.workplace,salaryBonusPct:0}:undefined,
        galacticState: nextGalacticState,
        chronicle: prependChronicle(entry, state.chronicle),
    };
    const appointed=sovereignJob?recordCareerPromotion(state,founded,catalogForCharacter(catalog,founded),sovereignJob):founded;
    return {success:true,outcome:'success',divergedTimeline:true,
      message:`Timeline Diverged! You founded ${altEra.name} as ${sovereignJob?.title??currentJob?.title}, within ${scope.worldIds.length} verified charter worlds.`,
      state:settleBusinessCareerExit(state,appointed,catalog)};
  }

  // Special Case: Sovereign Doctrine Cabinet Ratification & Trade-Offs (Tier 7+)
  if (directiveId === 'supreme_decree') {
    const cabinet = buildDoctrineCabinetSummary(state, gState, profile.effectiveAuthorityTier);
    if (profile.effectiveAuthorityTier < 7 || cabinet.maxSlots <= 0) {
      return {
        state,
        success: false,
        outcome: 'blocked',
        message: 'Requires Rank Tier 7+ to convene the Sovereign Doctrine Cabinet.',
      };
    }
    if (cabinet.cooldownRemainingYears > 0) {
      return {
        state,
        success: false,
        outcome: 'blocked',
        message: `Constitutional Cooldown active: ${cabinet.cooldownRemainingYears} yr(s) remaining before proposing another Supreme Decree.`,
      };
    }

    const doctrines = getAvailableDecreeDoctrines(state, catalog);
    const chosenDoc = options?.doctrineId
      ? doctrines.find((d) => d.id === options.doctrineId)
      : doctrines.find((d) => d.unlocked) ?? doctrines[0];

    if (!chosenDoc) {
      return {
        state,
        success: false,
        outcome: 'blocked',
        message: 'Selected Supreme Decree doctrine is not recognized in this era.',
      };
    }
    if (!chosenDoc.unlocked) {
      return {
        state,
        success: false,
        outcome: 'blocked',
        message: chosenDoc.lockReasons[0] ?? `Doctrine "${chosenDoc.title}" requirements not met.`,
      };
    }
    let workingDecrees = [...nextDecrees];
    let workingStability = gState.galacticStability;
    let workingRep = { ...nextRep };
    let workingMorale = state.stats.morale;
    let workingChronicle = [...state.chronicle];
    let swappedTitle: string | null = null;

    if (cabinet.isFull) {
      if (!options?.replaceDecreeId) {
        return {
          state,
          success: false,
          outcome: 'blocked',
          message: `Doctrine Cabinet full (${cabinet.occupiedSlots}/${cabinet.maxSlots}). Repeal an active doctrine or choose a slot to swap.`,
        };
      }
      const repealRes = applyRepealShockAndCooldown(
        state,
        gState,
        options.replaceDecreeId,
        facName
      );
      if (!repealRes) {
        return {
          state,
          success: false,
          outcome: 'blocked',
          message: 'Selected doctrine slot to replace was not found in Cabinet.',
        };
      }
      workingDecrees = repealRes.nextDecrees;
      workingStability = repealRes.nextStability;
      workingRep = repealRes.nextRep;
      workingMorale = repealRes.nextMorale;
      workingChronicle = [repealRes.logEntry, ...workingChronicle];
      swappedTitle = repealRes.removed.title;
    }

    const expenseReason=spendPublic('directive:supreme_decree:'+chosenDoc.id);
    if(expenseReason)return {state,success:false,outcome:'blocked',message:expenseReason};
    const postCostCredits = state.credits;
    const docRoll = rng() * 100;
    const docPassed = docRoll <= chosenDoc.ratificationOdds;
    let nextHeat = state.galactic_heat ?? 0;
    let nextCorruption = state.politicalCorruption ?? 0;

    if (!docPassed) {
      const nextFailedYears = [
        state.currentYear,
        ...(gState.recentFailedDecreeYears ?? []),
      ].slice(0, 6);
      const failCooldownUntil = state.currentYear + (swappedTitle ? 2 : 1);
      workingStability = clamp(workingStability - 8, 0, 100);
      workingRep[state.factionId] = clamp((workingRep[state.factionId] ?? 0) - 10, -100, 100);
      workingMorale = clamp(workingMorale - 8, 0, 100);
      nextCorruption = clamp(nextCorruption + 10, 0, 100);
      nextHeat = clamp(nextHeat + 8, 0, 100);

      // A failed ratification can spark an authored opposition crisis. It
      // never cedes an unrelated world or fabricates a rival territorial victory.
      const seizedWorldNote = '';

      const crisisEvent = buildDoctrineCrisisEvent({
        theme: chosenDoc.crisisTheme,
        mode: 'ratification_failed',
        doctrineTitle: chosenDoc.title,
        factionId: state.factionId,
        factionName: facName,
        eraId: state.eraId,
        year: state.currentYear,
      });


      const failEntry: ChronicleEntry = {
        id: makeUniqueChronicleId('chron_dec_fail', state.currentYear, workingChronicle),
        year: state.currentYear,
        age: state.age,
        type: 'warning',
        title: `Ratification Collapsed: ${chosenDoc.title}`,
        body: `[${chosenDoc.ratificationOdds}% Odds] High Command & sector blocs blocked "${chosenDoc.title}" (public cost ${chosenDoc.enactmentCostCredits.toLocaleString()} cr, -8 Stability, -10 Standing, +10 Corruption).${seizedWorldNote} Immediate crisis triggered: ${crisisEvent.title}.`,
      };

      return {
        success: true,
        outcome: 'fail',
        triggeredCrisisEventId: crisisEvent.id,
        message: `Ratification collapsed for "${chosenDoc.title}" (public cost ${chosenDoc.enactmentCostCredits.toLocaleString()} cr). Crisis: ${crisisEvent.title}!`,
        state: {
          ...apDir.state,
          credits: postCostCredits,
          factionRep: workingRep,
          politicalCorruption: nextCorruption,
          galactic_heat: nextHeat,
          pendingEventId: state.pendingEventId ?? crisisEvent.id,
          pendingProceduralEvent: state.pendingEventId ? state.pendingProceduralEvent : crisisEvent,
          stats: {
            ...apDir.state.stats,
            morale: Math.min(apDir.state.stats.morale, workingMorale),
          },
          galacticState: {
            ...gState,
            galacticStability: workingStability,
            planetControlOverrides: nextOverrides,
            factionPowerBalance: nextPower,
            activeGalacticDecrees: workingDecrees,
            decreeCooldownUntilYear: failCooldownUntil,
            recentFailedDecreeYears: nextFailedYears,
          },
          chronicle: prependChronicle(failEntry, workingChronicle),
        },
      };
    }

    // Passed Ratification
    const effectivePowerShift = Math.min(5,Math.max(directive.factionPowerShift, chosenDoc.hegemonyBoost));
    nextPower[state.factionId] = clamp(
      (nextPower[state.factionId] ?? 45) + effectivePowerShift,
      5,
      100
    );

    const decreeRecord: GalacticDecreeRecord = {
      id: `decree_${state.currentYear}_${workingDecrees.length + 1}`,
      title: `${directive.title}: ${chosenDoc.title}`,
      kind: 'doctrine',
      doctrineId: chosenDoc.id,
      publicMandate,
      pillar: chosenDoc.pillar,
      loreReference: chosenDoc.loreReference,
      enactedYear: state.currentYear,
      enactedByTitle: currentJob?.title ?? 'Supreme Commander',
      factionId: state.factionId,
      rankTier: profile.rankTier,
      impactPct: profile.impactPct,
      summary: `${chosenDoc.summary} (${chosenDoc.loreReference})`,
      annualCreditModifier: chosenDoc.annualCreditModifier,
      annualHeatDelta: chosenDoc.annualHeatDelta,
      annualCorruptionDelta: chosenDoc.annualCorruptionDelta,
      annualStabilityDelta: chosenDoc.annualStabilityDelta,
      statBonus: chosenDoc.statBonus,
    };
    workingDecrees.unshift(decreeRecord);

    workingStability = clamp(workingStability + chosenDoc.stabilityShift, 0, 100);
    nextHeat = clamp(nextHeat + chosenDoc.heatDelta, 0, 100);
    nextCorruption = clamp(nextCorruption + chosenDoc.corruptionDelta, 0, 100);
    workingMorale = clamp(workingMorale + chosenDoc.moraleDelta, 0, 100);
    const repGain = clamp(Math.round(4 + effectivePowerShift * 0.45), 3, 14);
    workingRep[state.factionId] = clamp((workingRep[state.factionId] ?? 0) + repGain, -100, 100);
    const cooldownUntilYear = state.currentYear + 2;

    const postGalacticState: GalacticTimelineState = {
      ...gState,
      galacticStability: workingStability,
      planetControlOverrides: nextOverrides,
      factionPowerBalance: nextPower,
      activeGalacticDecrees: workingDecrees.slice(0, 20),
      decreeCooldownUntilYear: cooldownUntilYear,
    };
    const postCabinet = buildDoctrineCabinetSummary(
      { ...state, galactic_heat: nextHeat, politicalCorruption: nextCorruption },
      postGalacticState,
      profile.effectiveAuthorityTier
    );

    let pyrrhicEventId: string | undefined;
    let pyrrhicPayload: EventData | undefined;
    let pyrrhicNote = '';
    if (
      postCabinet.scrutinyScore >= 60 ||
      (postCabinet.scrutinyScore >= 42 && rng() * 100 < chosenDoc.rivalRetaliationChance)
    ) {
      const pyrrhicEvent = buildDoctrineCrisisEvent({
        theme: chosenDoc.crisisTheme,
        mode: 'pyrrhic_scrutiny',
        doctrineTitle: chosenDoc.title,
        factionId: state.factionId,
        factionName: facName,
        eraId: state.eraId,
        year: state.currentYear,
      });
      pyrrhicPayload = pyrrhicEvent;
      pyrrhicEventId = pyrrhicEvent.id;
      pyrrhicNote = ` Extreme Regime Scrutiny (${postCabinet.scrutinyScore}/100) triggered immediate opposition: ${pyrrhicEvent.title}!`;
    }

    const fiscalText =
      chosenDoc.annualCreditModifier >= 0
        ? `+${chosenDoc.annualCreditModifier.toLocaleString()} cr/yr public revenue`
        : `${chosenDoc.annualCreditModifier.toLocaleString()} cr/yr public ministry upkeep`;
    const swapText = swappedTitle ? ` Replaced "${swappedTitle}".` : '';

    const okEntry: ChronicleEntry = {
      id: makeUniqueChronicleId('chron_dec_ok', state.currentYear, workingChronicle),
      year: state.currentYear,
      age: state.age,
      type: 'milestone',
      title: `Decree Ratified: ${chosenDoc.title}`,
      body: `[${DOCTRINE_PILLAR_LABELS[chosenDoc.pillar]} · ${chosenDoc.ratificationOdds}% Odds] Ratified for ${chosenDoc.enactmentCostCredits.toLocaleString()} cr (${fiscalText}, +${effectivePowerShift}% Hegemony, Cabinet ${postCabinet.occupiedSlots}/${postCabinet.maxSlots}).${swapText}${pyrrhicNote}`,
    };

    const nextStats = { ...state.stats, morale: workingMorale };
    if (directive.primaryStat === 'forceLevel') {
      nextStats.intellect = clamp(nextStats.intellect + 2, 0, 100);
    } else {
      nextStats[directive.primaryStat] = clamp(nextStats[directive.primaryStat] + 2, 0, 100);
    }

    const nextState:CharacterState={
        ...apDir.state,
        credits: postCostCredits,
        factionRep: workingRep,
        politicalCorruption: nextCorruption,
        galactic_heat: nextHeat,
        promotionMerit: appointment?.source==='scenario'?state.promotionMerit:clamp((state.promotionMerit ?? 0) + 18, 0, 100),
        pendingEventId: state.pendingEventId ?? pyrrhicEventId ?? null,
        pendingProceduralEvent: state.pendingEventId ? state.pendingProceduralEvent : pyrrhicPayload ?? null,
        stats: {
          ...nextStats,
          health: apDir.state.stats.health,
          morale: apDir.overtimePenaltyApplied
            ? Math.min(nextStats.morale, apDir.state.stats.morale)
            : nextStats.morale,
        },
        galacticState: postGalacticState,
        chronicle: prependChronicle(okEntry, workingChronicle),
    };
    const marked=recordSovereignRatifiedDoctrine(nextState,decreeRecord);
    if(marked===nextState)return {state,success:false,outcome:'blocked',message:'Public ratification could not be recorded. No change was committed.'};
    return {success:true,outcome:'success',triggeredCrisisEventId:pyrrhicEventId,
      message:`Ratified "${chosenDoc.title}" (${fiscalText}).${swapText}${pyrrhicNote?' Regime Scrutiny sparked a Crisis!':''}`,state:marked};
  }

  // Standard & High-Tier Directives
  if (!succeeded) {
    const minorLoss = Math.round(directive.costCredits);
    const nextCredits = isPublic?state.credits:state.credits - minorLoss;
    nextRep[state.factionId] = clamp(
      (nextRep[state.factionId] ?? 0) - (directive.minTier >= 7 ? 6 : 2),
      -100,
      100
    );
    const failEntry: ChronicleEntry = {
      id: makeUniqueChronicleId('chron_dir_fail', state.currentYear, state.chronicle),
      year: state.currentYear,
      age: state.age,
      type: 'career',
      title: `Directive Stalled: ${directive.title}`,
      body: `[Tier ${profile.rankTier} · ${profile.impactPct}% Impact] Fierce opposition from rival sector commanders stalled "${directive.title}" (${directive.loreReference}).`,
    };
    return {
      success: true,
      outcome: 'fail',
      message: `${directive.title} met heavy resistance and stalled (${isPublic?'public expenditure ':'personal cost '}${minorLoss.toLocaleString()} cr).`,
      state: {
        ...apDir.state,
        credits: nextCredits,
        factionRep: nextRep,
        promotionMerit: appointment?.source==='scenario'?state.promotionMerit:clamp((state.promotionMerit ?? 0) + 5, 0, 100),
        stats: {
          ...apDir.state.stats,
          morale: clamp(apDir.state.stats.morale - 4, 0, 100),
          [directive.primaryStat === 'forceLevel' ? 'intellect' : directive.primaryStat]: clamp(
            state.stats[
              directive.primaryStat === 'forceLevel' ? 'intellect' : directive.primaryStat
            ] + 1,
            0,
            100
          ),
        },
        galacticState: gState,
        chronicle: prependChronicle(failEntry, state.chronicle),
      },
    };
  }

  // Success path: apply tier-scaled galactic impact
  let effectivePowerShift = isPublic?Math.min(3,directive.factionPowerShift):directive.factionPowerShift;
  nextPower[state.factionId] = clamp(
    (nextPower[state.factionId] ?? 45) + effectivePowerShift,
    5,
    100
  );
  let extraNarrative = '';
  let nextCorruption = state.politicalCorruption ?? 0;
  let nextHeat = state.galactic_heat ?? 0;
  let nextStability = gState.galacticStability;
  const nextOwnedUniqueGear = [...(state.ownedUniqueGear ?? [])];

  if(directiveId==='annex_planet'&&chosenTarget){
    nextOverrides[chosenTarget.planetId]=state.factionId;
    extraNarrative=` Documented contested world ${chosenTarget.planetName} realigned to ${facName}.`;
    nextStability=clamp(nextStability+2,0,100);
  }else if(directiveId==='theater_offensive'){
    const captured=targets.slice(0,3);
    for(const id of captured)nextOverrides[id]=state.factionId;
    extraNarrative=` Actual contested sites realigned: ${captured.map(id=>catalog.planets.find(p=>p.id===id)?.name??id).join(', ')}.`;
    nextStability=clamp(nextStability+4,0,100);
  }else if(directiveId==='establish_academy'||directiveId==='commission_superproject'){
    const site=catalog.planets.find(p=>p.id===appointment?.siteId);
    const institution:GalacticDecreeRecord={
      id:`decree_public_${state.currentYear}_${nextDecrees.length+1}`,title:directive.title+' ('+(site?.name??'documented seat')+')',kind:'institution',
      loreReference:directive.loreReference,enactedYear:state.currentYear,enactedByTitle:currentJob?.title??'Institutional office',factionId:state.factionId,
      rankTier:profile.rankTier,impactPct:profile.impactPct,publicMandate,summary:'Publicly funded institution at the documented governing seat. No personal ownership or annual cash.',annualCreditModifier:0,statBonus:{}};
    nextDecrees.unshift(institution);extraNarrative=` Public institution recorded at ${site?.name??'the documented seat'}. No household payout or private asset.`;
    nextStability=clamp(nextStability+3,0,100);
  }else if(isPublic){
    extraNarrative=` Policy implemented in ${governingSiteIds(state,catalog).map(id=>catalog.planets.find(p=>p.id===id)?.name??id).join(', ')}. No unscoped territory change or automatic pardon.`;
  }

  const meritEarned = appointment?.source==='scenario'?0:
    directiveId === 'special_assignment'
      ? 25
      : directive.minTier >= 5
        ? 25
        : 18;
  const repDelta = clamp(Math.round(4 + effectivePowerShift * 0.75), 4, 22);
  nextRep[state.factionId] = clamp((nextRep[state.factionId] ?? 0) + repDelta, -100, 100);
  const netCredits = isPublic?state.credits:state.credits - directive.costCredits + directive.rewardCredits;
  const statGain = directive.minTier >= 7 ? 4 : directive.minTier >= 5 ? 3 : 2;

  const entry: ChronicleEntry = {
    id: makeUniqueChronicleId('chron_dir_ok', state.currentYear, state.chronicle),
    year: state.currentYear,
    age: state.age,
    type: directive.minTier >= 7 ? 'milestone' : 'career',
    title: `${directive.title} (${profile.impactPct}% Galactic Impact)`,
    body: `[Tier ${profile.rankTier} · ${directive.loreReference}] ${directive.subtitle}${extraNarrative} ${facName} Hegemony +${effectivePowerShift}%, Standing +${repDelta}, Promotion Merit +${meritEarned}, ${isPublic?'Public expenditure '+directive.costCredits.toLocaleString()+' cr; no personal cash.':'Net '+(directive.rewardCredits-directive.costCredits).toLocaleString()+' cr.'}`,
  };

  const nextStats = { ...state.stats };
  if (directive.primaryStat === 'forceLevel') {
    nextStats.intellect = clamp(nextStats.intellect + statGain, 0, 100);
  } else {
    nextStats[directive.primaryStat] = clamp(
      nextStats[directive.primaryStat] + statGain,
      0,
      100
    );
  }
  nextStats.morale = clamp(nextStats.morale + (directive.minTier >= 5 ? 6 : 3), 0, 100);

  return {
    success: true,
    outcome: 'success',
    message: `${directive.title} succeeded!${extraNarrative} ${isPublic?'Public expenditure; no household payout.':'+'+meritEarned+' Merit, +'+directive.rewardCredits.toLocaleString()+' cr.'}`,
    state: (appointment?.source==='scenario'?(n:CharacterState)=>n:(n:CharacterState)=>recordApexOutcome(n,profile.rankTier,'directive',directive.id,directive.minTier>=7,catalog))({
      ...apDir.state,
      credits: netCredits,
      peakCredits: Math.max(state.peakCredits, netCredits),
      factionRep: nextRep,
      politicalCorruption: nextCorruption,
      galactic_heat: nextHeat,
      promotionMerit: clamp((state.promotionMerit ?? 0) + meritEarned, 0, 100),
      ownedUniqueGear: nextOwnedUniqueGear,
      forceLevel:
        directive.primaryStat === 'forceLevel' && state.forceSensitive
          ? clamp(state.forceLevel + statGain, 0, 100)
          : state.forceLevel,
      stats: {
        ...nextStats,
        health: apDir.state.stats.health,
        morale: apDir.overtimePenaltyApplied
          ? Math.min(nextStats.morale, apDir.state.stats.morale)
          : nextStats.morale,
      },
      galacticState: {
        ...gState,
        galacticStability: nextStability,
        planetControlOverrides: nextOverrides,
        factionPowerBalance: nextPower,
        activeGalacticDecrees: nextDecrees.slice(0, 20),
        proceduralLoreLog: nextLoreLog.slice(0, 20),
      },
      chronicle: prependChronicle(entry, state.chronicle),
    }),
  };
}
