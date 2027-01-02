import {historicalAppointment,historicalApexGate} from './historicalAuthority';
import {recordCareerPromotion} from '../careerNetwork';
import {GEAR_STIPEND} from '../gearStipendTerms';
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
  UnlockedMilestoneItem,
} from '../types';
import { formatYear } from './rules';
import type { RngFn } from './rules';
import { getTierAuthorityProfile } from './authority';
import { findJobInStateOrCatalog,catalogForCharacter } from './registry';
import { ensureGalacticTimelineState, getEffectivePlanetController } from './timeline';
import {
  TRACK_DIRECTIVE_TEMPLATES,
  getAvailableDecreeDoctrines,
  getGalacticDirectivesForCharacter,
  selectTargetPlanetForAnnexation,
} from './directives';
import { generatePreservedRegimeAlternateEra, generateProceduralAlternateEra } from './alternateEras';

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
  if (state.pendingTransitionId || state.pendingEventId || state.pendingCareerMilestoneId) {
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
  const apDir = spendActionPoint(state, `directive:${directiveId}`);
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
  if (directiveId !== 'supreme_decree' && state.credits < directive.costCredits) {
    return {
      state,
      success: false,
      outcome: 'blocked',
      message: `Need ${directive.costCredits.toLocaleString()} credits to authorize ${directive.title}.`,
    };
  }

  const profile = getTierAuthorityProfile(state, catalog);
  const tpl = TRACK_DIRECTIVE_TEMPLATES[profile.trackCategory];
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
  const roll = rng() * 100;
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
    if (state.credits < chosenDoc.enactmentCostCredits) {
      return {
        state,
        success: false,
        outcome: 'blocked',
        message: `Need ${chosenDoc.enactmentCostCredits.toLocaleString()} credits to fund ratification of "${chosenDoc.title}".`,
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

    const postCostCredits = state.credits - chosenDoc.enactmentCostCredits;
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

      // Rival retaliation on failed decree
      let seizedWorldNote = '';
      const rivalId =
        currentFaction?.rivals.find((rid) => typeof nextPower[rid] === 'number') ??
        Object.keys(nextPower).find((fid) => fid !== state.factionId);
      if (rivalId && (rng() * 100 < chosenDoc.rivalRetaliationChance || workingStability <= 38)) {
        nextPower[rivalId] = clamp((nextPower[rivalId] ?? 40) + 6, 5, 100);
        const lostWorld = catalog.planets.find(
          (p) =>
            p.id !== state.currentPlanetId &&
            getEffectivePlanetController(state, p.id, catalog) === state.factionId
        );
        if (lostWorld) {
          nextOverrides[lostWorld.id] = rivalId;
          seizedWorldNote = ` Rival coalition seized ${lostWorld.name} amid the legislative crisis!`;
        }
      }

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
        body: `[${chosenDoc.ratificationOdds}% Odds] High Command & sector blocs blocked "${chosenDoc.title}" (-${chosenDoc.enactmentCostCredits.toLocaleString()} cr, -8 Stability, -10 Standing, +10 Corruption).${seizedWorldNote} Immediate crisis triggered: ${crisisEvent.title}.`,
      };

      return {
        success: true,
        outcome: 'fail',
        triggeredCrisisEventId: crisisEvent.id,
        message: `Ratification collapsed for "${chosenDoc.title}" (-${chosenDoc.enactmentCostCredits.toLocaleString()} cr). Crisis: ${crisisEvent.title}!`,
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
    const effectivePowerShift = Math.max(directive.factionPowerShift, chosenDoc.hegemonyBoost);
    nextPower[state.factionId] = clamp(
      (nextPower[state.factionId] ?? 45) + effectivePowerShift,
      5,
      100
    );
    if (currentFaction) {
      for (const rivId of currentFaction.rivals) {
        if (typeof nextPower[rivId] === 'number') {
          nextPower[rivId] = clamp(
            nextPower[rivId] - Math.max(2, Math.round(effectivePowerShift * 0.55)),
            5,
            100
          );
        }
      }
    }

    const decreeRecord: GalacticDecreeRecord = {
      id: `decree_${state.currentYear}_${workingDecrees.length + 1}`,
      title: `${directive.title}: ${chosenDoc.title}`,
      kind: 'doctrine',
      doctrineId: chosenDoc.id,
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
        ? `+${chosenDoc.annualCreditModifier.toLocaleString()} cr/yr revenue`
        : `${chosenDoc.annualCreditModifier.toLocaleString()} cr/yr fleet/ministry upkeep`;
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

    return {
      success: true,
      outcome: 'success',
      triggeredCrisisEventId: pyrrhicEventId,
      message: `Ratified "${chosenDoc.title}" (${fiscalText}).${swapText}${pyrrhicNote ? ' Regime Scrutiny sparked a Crisis!' : ''}`,
      state: {
        ...apDir.state,
        credits: postCostCredits,
        factionRep: workingRep,
        politicalCorruption: nextCorruption,
        galactic_heat: nextHeat,
        promotionMerit: clamp((state.promotionMerit ?? 0) + 18, 0, 100),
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
      },
    };
  }

  // Standard & High-Tier Directives
  if (!succeeded) {
    const minorLoss = Math.round(directive.costCredits);
    const nextCredits = state.credits - minorLoss;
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
      message: `${directive.title} met heavy resistance and stalled (-${minorLoss.toLocaleString()} cr).`,
      state: {
        ...apDir.state,
        credits: nextCredits,
        factionRep: nextRep,
        promotionMerit: clamp((state.promotionMerit ?? 0) + 5, 0, 100),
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
  let effectivePowerShift = directive.factionPowerShift;
  nextPower[state.factionId] = clamp(
    (nextPower[state.factionId] ?? 45) + effectivePowerShift,
    5,
    100
  );
  // Reduce rival faction power proportionally at Tier 5+
  if (profile.effectiveAuthorityTier >= 5 && currentFaction) {
    for (const rivId of currentFaction.rivals) {
      if (typeof nextPower[rivId] === 'number') {
        const rivPenalty =
          directiveId === 'black_ops_sabotage'
            ? 15
            : Math.max(2, Math.round(effectivePowerShift * 0.65));
        nextPower[rivId] = clamp(nextPower[rivId] - rivPenalty, 5, 100);
      }
    }
  }

  let extraNarrative = '';
  let nextCorruption = state.politicalCorruption ?? 0;
  let nextHeat = state.galactic_heat ?? 0;
  let nextStability = gState.galacticStability;
  let nextOwnedUniqueGear = [...(state.ownedUniqueGear ?? [])];

  if (directiveId === 'annex_planet') {
    const chosenTarget = selectTargetPlanetForAnnexation(
      state,
      catalog,
      options?.targetPlanetId ?? directive.targetPlanetId ?? undefined
    );
    nextOverrides[chosenTarget.planetId] = state.factionId;
    extraNarrative = ` Planetary sovereignty of ${chosenTarget.planetName} has flipped to ${facName}!`;
    nextStability = clamp(nextStability + 4, 0, 100);
  } else if (directiveId === 'establish_academy') {
    const currentPlanet =
      catalog.planets.find((p) => p.id === state.currentPlanetId) ?? catalog.planets[0];
    const academyDecree: GalacticDecreeRecord = {
      id: `decree_acad_${state.currentYear}_${nextDecrees.length + 1}`,
      title: `${tpl.academyTitle} (${currentPlanet?.name ?? 'Capital World'})`,
      kind: 'institution',
      loreReference: directive.loreReference,
      enactedYear: state.currentYear,
      enactedByTitle: currentJob?.title ?? 'Director',
      factionId: state.factionId,
      rankTier: profile.rankTier,
      impactPct: profile.impactPct,
      summary: `Endowed on ${currentPlanet?.name ?? 'your world'} (${directive.loreReference}).`,
      annualCreditModifier: Math.max(1200, Math.round((currentJob?.salary ?? 8000) * 0.14)),
      statBonus: { intellect: 3, charisma: 2, morale: 4 },
    };
    nextDecrees.unshift(academyDecree);
    extraNarrative = ` Founded permanent institution on ${currentPlanet?.name ?? 'Capital'} (+${academyDecree.annualCreditModifier.toLocaleString()} cr/yr endowment)!`;
    nextStability = clamp(nextStability + 5, 0, 100);
  } else if (directiveId === 'black_ops_sabotage') {
    // Also reduce any other non-allied faction power in the active balance
    for (const fid of Object.keys(nextPower)) {
      if (fid !== state.factionId) {
        nextPower[fid] = clamp(nextPower[fid] - 10, 5, 100);
      }
    }
    extraNarrative = ` Covert operation crippled rival faction hegemony across the sector (-15% Rival Power)!`;
  } else if (directiveId === 'theater_offensive') {
    const captured: string[] = [];
    for (const p of catalog.planets) {
      if (captured.length >= 3) break;
      if (getEffectivePlanetController(state, p.id, catalog) !== state.factionId) {
        nextOverrides[p.id] = state.factionId;
        captured.push(p.name);
      }
    }
    if (captured.length > 0) {
      extraNarrative = ` Multi-system offensive brought ${captured.join(', ')} under ${facName} control!`;
    }
    nextStability = clamp(nextStability + 7, 0, 100);
  } else if (directiveId === 'purge_high_command') {
    nextCorruption = 0;
    nextHeat = 0;
    nextStability = clamp(nextStability + 10, 0, 100);
    extraNarrative = ` Purged rival saboteurs, resetting Scandal Risk and Galactic Heat to 0%!`;
  } else if (directiveId === 'commission_superproject') {
    const annualTribute = Math.max(12000, Math.round((currentJob?.salary ?? 25000) * 0.45));
    const superDecree: GalacticDecreeRecord = {
      id: `decree_super_${state.currentYear}_${nextDecrees.length + 1}`,
      title: tpl.superprojectTitle,
      kind: 'institution',
      loreReference: tpl.superprojectLore,
      enactedYear: state.currentYear,
      enactedByTitle: currentJob?.title ?? 'Supreme Sovereign',
      factionId: state.factionId,
      rankTier: profile.rankTier,
      impactPct: profile.impactPct,
      summary: `${tpl.superprojectSub} (${tpl.superprojectLore})`,
      annualCreditModifier: annualTribute,
      statBonus: { intellect: 5, combat: 5, charisma: 5, morale: 12 },
    };
    nextDecrees.unshift(superDecree);

    const superItemId = `superproject_${profile.trackCategory}_${state.eraId}`;
    if (!nextOwnedUniqueGear.some((g) => g.itemId === superItemId)) {
      const newGear: UnlockedMilestoneItem = {
        milestoneId: `ms_${superItemId}`,
        path:
          profile.trackCategory === 'political'
            ? 'political'
            : profile.trackCategory === 'force'
              ? 'force'
              : 'military',
        rewardType: 'estate_charter',
        itemId: superItemId,
        itemName: tpl.superprojectItemName,
        itemDescription: `${tpl.superprojectSub} (${tpl.superprojectLore})`,
        annualStipend: GEAR_STIPEND.superproject,
        passiveBonus: {
          type: 'all_checks',
          value: 10,
          summary: '+10 to all Galactic Command & Stat Checks from Sovereign Superproject',
        },
        unlockedYear: state.currentYear,
        unlockedJobTitle: currentJob?.title ?? 'Supreme Sovereign',
      };
      nextOwnedUniqueGear = [newGear, ...nextOwnedUniqueGear];
    }

    const superLore: LoreEntry = {
      id: `lore_super_${state.currentYear}_${nextLoreLog.length + 1}`,
      title: `${tpl.superprojectTitle} (${formatYear(state.currentYear)})`,
      category: 'galactic_society',
      subtitle: `${tpl.superprojectLore} · Commissioned by ${state.name}`,
      eraIds: [state.eraId],
      factionIds: [state.factionId],
      summary: `${state.name} (${currentJob?.title ?? 'Supreme Leader'}) commissioned ${tpl.superprojectItemName}, reshaping galactic power balance (+${effectivePowerShift}% Hegemony).`,
      body: `Drawing upon the deep treasuries and shipyards of ${facName}, ${state.name} completed ${tpl.superprojectTitle}. The mega-project permanently shifted galactic hegemony and established an annual sovereign tribute of ${annualTribute.toLocaleString()} credits.`,
      keyFigures: [state.name],
    };
    nextLoreLog.unshift(superLore);
    extraNarrative = ` Commissioned "${tpl.superprojectItemName}" (+${annualTribute.toLocaleString()} cr/yr tribute & +10 All Checks)!`;
    nextStability = clamp(nextStability + 10, 0, 100);
  }

  const meritEarned =
    directiveId === 'special_assignment'
      ? 25
      : directive.minTier >= 5
        ? 25
        : 18;
  const repDelta = clamp(Math.round(4 + effectivePowerShift * 0.75), 4, 22);
  nextRep[state.factionId] = clamp((nextRep[state.factionId] ?? 0) + repDelta, -100, 100);
  const netCredits = state.credits - directive.costCredits + directive.rewardCredits;
  const statGain = directive.minTier >= 7 ? 4 : directive.minTier >= 5 ? 3 : 2;

  const entry: ChronicleEntry = {
    id: makeUniqueChronicleId('chron_dir_ok', state.currentYear, state.chronicle),
    year: state.currentYear,
    age: state.age,
    type: directive.minTier >= 7 ? 'milestone' : 'career',
    title: `${directive.title} (${profile.impactPct}% Galactic Impact)`,
    body: `[Tier ${profile.rankTier} · ${directive.loreReference}] ${directive.subtitle}${extraNarrative} ${facName} Hegemony +${effectivePowerShift}%, Standing +${repDelta}, Promotion Merit +${meritEarned}, Net +${(directive.rewardCredits - directive.costCredits).toLocaleString()} cr.`,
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
    message: `${directive.title} succeeded!${extraNarrative} (${facName} Hegemony +${effectivePowerShift}%, +${meritEarned} Merit, +${directive.rewardCredits.toLocaleString()} cr)`,
    state: recordApexOutcome({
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
    },profile.rankTier,'directive',directive.id,directive.minTier>=7,catalog),
  };
}
