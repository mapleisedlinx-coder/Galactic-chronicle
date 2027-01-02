import type { RngFn } from '../enginePrimitives';
import { clampRange as clamp } from '../limits';
import { makeMonotonicChronicleId } from '../chronicleIds';
import { GALACTIC_SECTOR_IMPACT_MIN_TIER } from '../livingHistory';
import { chooseWorldFork, latestCatalyst, threadExistsInEra, worldCurrent } from './context';
import type {
  CharacterState,
  DivergenceCausalThread,
  DivergenceForkChoice,
  DivergenceThreadId,
  EventData,
  GameCatalog,
  HoloNetNewsItem,
  ReactiveDivergenceRipple,
  ReactiveDivergenceState,
} from '../types';
import {
  getThreadMeta,
  deriveThreadStage,
  deriveBranchTitle,
  getEffectiveDivergenceRankTier,
  ensureReactiveDivergenceState,
  computeActiveDivergenceWorldEffects,
} from './threads';
import { recordDivergenceInput } from './signals';
import { spawnDivergenceSplinter } from './splinters';

export function advanceReactiveDivergenceOnAgeUp(
  state: CharacterState,
  catalog: GameCatalog
): CharacterState {
  if (!state.alive) return state;
  // Determine the organic drift thread from current faction/role/era/stats
  let driftThread: DivergenceThreadId = 'rim_independence';
  if (state.factionId === 'jedi_order') {
    driftThread = state.stats.intellect >= 75 ? 'lost_jedi_archives' : 'order_survival';
  } else if (state.factionId === 'sith_empire') {
    driftThread = state.stats.intellect >= 75 ? 'forbidden_sith_archives' : 'sith_ascendancy';
  } else if (state.factionId === 'eternal_alliance') {
    driftThread = state.stats.intellect >= 72 ? 'ancient_fringe_enclaves' : 'force_mysticism';
  } else if (state.factionId === 'mandalorians') {
    driftThread = 'beskar_ascendancy';
  } else if (state.factionId === 'chiss_ascendancy') {
    driftThread = 'unknown_regions';
  } else if (state.factionId === 'corporate_sector_authority') {
    driftThread = 'corporate_hegemony';
  } else if (state.factionId === 'cis_separatists') {
    driftThread = state.stats.intellect >= 65 ? 'droid_liberation' : 'corporate_hegemony';
  } else if (
    state.factionId === 'galactic_empire' ||
    state.factionId === 'first_order'
  ) {
    driftThread =
      state.eraId === 'new_republic' || state.eraId === 'rise_of_first_order' || state.eraId === 'legacy_era'
        ? 'warlord_splinter_factions'
        : 'imperial_doctrine';
  } else if (state.factionId === 'bounty_hunters_guild') {
    driftThread = 'fringe_corsair_armadas';
  } else if (
    state.factionId === 'hutt_cartel' ||
    state.factionId === 'crimson_dawn' ||
    state.factionId === 'pyke_syndicate' ||
    state.factionId === 'black_sun'
  ) {
    driftThread = state.stats.combat >= 72 ? 'fringe_corsair_armadas' : 'syndicate_dominance';
  } else if (
    state.factionId === 'galactic_republic' &&
    state.eraId === 'clone_wars' &&
    Boolean(state.livingOverhaul?.militarySpecializationId)
  ) {
    driftThread = 'clone_emancipation';
  } else if (
    state.factionId === 'galactic_republic' ||
    state.factionId === 'new_republic'
  ) {
    driftThread = 'diplomatic_reform';
  } else if (state.factionId === 'independent_civilian' && state.stats.charisma >= 70) {
    driftThread = 'hapes_corellian_fringe';
  } else if (state.forceSensitive && Math.abs(state.forceAlignment) < 25) {
    driftThread = 'force_mysticism';
  }

  const pressure = 1;
  const world = worldCurrent(state,catalog);

  let stepped = recordDivergenceInput(state,{source:'world_current',...world,divergenceDelta:0},catalog);
  // The character observes their institution; this annual background pressure
  // belongs to the institution, not to the player (even a newborn can observe it).
  if(world.threadId!==driftThread && threadExistsInEra(driftThread,state.eraId)){
    stepped=recordDivergenceInput(stepped,{
      source:'world_current',threadId:driftThread,pressureDelta:pressure,divergenceDelta:0,
      factionId:state.factionId,planetId:state.currentPlanetId,
      summary: `Institutional currents around ${state.homeworld} nudged ${getThreadMeta(driftThread).label}.`,
    },catalog);
  }

  // Autonomous 100% Tipping-Point Auto-Resolution:
  // If any un-forked causal thread hits 100% pressure, galactic momentum tips on its own
  // without requiring the player to ever open the Divergence modal.
  const steppedDiv = ensureReactiveDivergenceState(stepped);
  const tippingThreads = steppedDiv.threads.filter(
    (t) => t.progress >= 100 && t.forkChoice === null && threadExistsInEra(t.id,stepped.eraId)
  );
  if (tippingThreads.length > 0) {
    let updatedThreads = [...steppedDiv.threads];
    let updatedRipples = [...steppedDiv.ripples];
    let updatedSplinters = [...(steppedDiv.splinters ?? [])];
    let updatedDivIndex = steppedDiv.divergenceIndex;
    let updatedAutoCount = steppedDiv.autoResolvedCount ?? 0;
    const autoNews: HoloNetNewsItem[] = [];
    const autoChronicle: CharacterState['chronicle'] = [];
    let flippedDivergent = false;

    const era = catalog.eras.find((e) => e.id === stepped.eraId);
    const planet = catalog.planets.find((p) => p.id === stepped.currentPlanetId);

    for (const tipped of tippingThreads) {
      const meta = getThreadMeta(tipped.id);
      const chosenFork: DivergenceForkChoice = chooseWorldFork(stepped,tipped,steppedDiv.inputLog);
      const catalyst=latestCatalyst(steppedDiv.inputLog,tipped.id);
      const affectedPlanet=catalog.planets.find(p=>p.id===catalyst?.planetId)??planet;
      const title =
        chosenFork === 'fracture_open'
          ? meta.fractureTitle
          : chosenFork === 'shadow_compromise'
            ? meta.compromiseTitle
            : meta.stabilizeTitle;
      const summary =
        chosenFork === 'fracture_open'
          ? meta.fractureSummary
          : chosenFork === 'shadow_compromise'
            ? meta.compromiseSummary
            : meta.stabilizeSummary;

      const ripple: ReactiveDivergenceRipple = {
        id: `rip_auto_${tipped.id}_${stepped.currentYear}_${updatedRipples.length + 1}`,
        threadId: tipped.id,
        forkChoice: chosenFork,
        title,
        summary,
        enactedYear: stepped.currentYear,
        enactedByGeneration: stepped.generation ?? 1,
        active: true,
        automated: true,
        planetId:affectedPlanet?.id,eraId:stepped.eraId,catalystId:catalyst?.id,catalystSummary:catalyst?.summary,
        actorFactionId:catalyst?.factionId,
      };
      updatedRipples = [ripple, ...updatedRipples.map(r=>r.threadId===tipped.id?{...r,active:false}:r)].slice(0, 36);
      updatedAutoCount += 1;

      const divBoost =
        chosenFork === 'fracture_open' ? 14 : chosenFork === 'shadow_compromise' ? 8 : -6;
      updatedDivIndex = clamp(updatedDivIndex + divBoost, 0, 100);
      if (chosenFork === 'fracture_open' || chosenFork === 'shadow_compromise') {
        flippedDivergent = stepped.sandboxRules?.history!=='fixed';
        updatedSplinters = spawnDivergenceSplinter(
          {
            ...stepped,
            divergenceEngine: { ...steppedDiv, splinters: updatedSplinters },
          },
          catalog,
          {
            threadId: tipped.id,
            foundingCause: `Tipping point: ${title}`,
            initialStrength: chosenFork === 'fracture_open' ? 62 : 48,
          }
        );
      }

      updatedThreads = updatedThreads.map((t) =>
        t.id === tipped.id
          ? {
              ...t,
              progress: chosenFork === 'stabilize_canon' ? 60 : 100,
              stage: deriveThreadStage(chosenFork === 'stabilize_canon' ? 60 : 100, chosenFork),
              forkChoice: chosenFork,
              forkYear: stepped.currentYear,
              keynoteShift: `Autonomous tipping point: ${summary}`,
            }
          : t
      );

      autoNews.push({
        id: `hn_autofork_${tipped.id}_${stepped.currentYear}`,
        year: stepped.currentYear,
        eraId: stepped.eraId,
        category: 'politics',
        headline: `GALACTIC TIPPING POINT: ${title}`,
        summary: `Independent institutions pushed ${meta.label} to a tipping point. ${catalyst?.summary??'Accumulated pressure.'} ${summary} [${era?.name ?? stepped.eraId}]`,
        bureau: `${affectedPlanet?.name ?? stepped.homeworld} Chrono-Dispatch`,
        planetId: affectedPlanet?.id??stepped.currentPlanetId,
        planetName: affectedPlanet?.name ?? stepped.homeworld,
        relatedLoreId: tipped.id,
      });

      autoChronicle.push({
        id: makeMonotonicChronicleId(
          'div_auto',
          stepped.currentYear,
          stepped.age,
          stepped.chronicle.length + 1 + autoChronicle.length
        ),
        year: stepped.currentYear,
        age: stepped.age,
        type: 'milestone',
        title: `Galactic Tipping Point: ${title}`,
        body: `World history, not a personal command: ${catalyst?.summary??meta.label} ${summary} (Timeline Index ${updatedDivIndex}%).`,
      });
    }

    const nextBranch = deriveBranchTitle(updatedThreads, updatedDivIndex, stepped);
    const nextGalacticState =
      flippedDivergent && stepped.galacticState
        ? {
            ...stepped.galacticState,
            timelineMode: 'divergent' as const,
            divergenceCount: (stepped.galacticState.divergenceCount ?? 0) + tippingThreads.length,
          }
        : stepped.galacticState;

    stepped = {
      ...stepped,
      ...(nextGalacticState ? { galacticState: nextGalacticState } : {}),
      divergenceEngine: {
        ...steppedDiv,
        divergenceIndex: updatedDivIndex,
        timelineBranchTitle: nextBranch,
        threads: updatedThreads,
        ripples: updatedRipples,
        splinters: updatedSplinters,
        autoResolvedCount: updatedAutoCount,
      },
      holoNetNews: [...autoNews, ...(stepped.holoNetNews ?? [])].slice(0, 28),
      chronicle: [...autoChronicle, ...stepped.chronicle].slice(0, 150),
    };
  }

  // Gentle annual evolution of active splinter movements and counter-pressure decay
  const postTipDiv = ensureReactiveDivergenceState(stepped);
  if ((postTipDiv.splinters?.length ?? 0) > 0 || postTipDiv.threads.some((t) => (t.counterPressure ?? 0) > 0)) {
    const evolvedSplinters = (postTipDiv.splinters ?? []).map((s) => {
      const delta = s.posture === 'allied' ? 1 : s.posture === 'hostile' ? 2 : 0;
      return {
        ...s,
        activeEraId: stepped.eraId,
        strength: clamp(s.strength + delta, 10, 100),
      };
    });
    const cooledThreads = postTipDiv.threads.map((t) => ({
      ...t,
      counterPressure: clamp((t.counterPressure ?? 0) - 2, 0, 100),
    }));
    stepped = {
      ...stepped,
      divergenceEngine: {
        ...postTipDiv,
        threads: cooledThreads,
        splinters: evolvedSplinters,
      },
    };
  }

  // Apply live world effects from active divergence ripples (dividends, heat drift, stability drift, standing sway)
  const worldFx = computeActiveDivergenceWorldEffects(stepped);
  if (
    worldFx.annualRippleDividend > 0 ||
    worldFx.annualHeatDrift !== 0 ||
    worldFx.stabilityAnnualDrift !== 0 ||
    worldFx.repSwayBonus !== 0
  ) {
    const nextCredits = stepped.credits + worldFx.annualRippleDividend;
    const nextHeat = clamp((stepped.galactic_heat ?? 0) + worldFx.annualHeatDrift, 0, 100);
    const nextGalacticState =
      stepped.galacticState && worldFx.stabilityAnnualDrift !== 0
        ? {
            ...stepped.galacticState,
            galacticStability: clamp(
              stepped.galacticState.galacticStability + worldFx.stabilityAnnualDrift,
              0,
              100
            ),
          }
        : stepped.galacticState;
    const nextFactionRep =
      worldFx.repSwayBonus !== 0 && stepped.factionId !== 'independent_civilian'
        ? {
            ...stepped.factionRep,
            [stepped.factionId]: clamp(
              (stepped.factionRep[stepped.factionId] ?? 0) + worldFx.repSwayBonus,
              -100,
              100
            ),
          }
        : stepped.factionRep;

    stepped = {
      ...stepped,
      credits: nextCredits,
      peakCredits: Math.max(stepped.peakCredits, nextCredits),
      galactic_heat: nextHeat,
      factionRep: nextFactionRep,
      ...(nextGalacticState ? { galacticState: nextGalacticState } : {}),
    };
  }
  return stepped;
}

export function evaluateDivergenceAftermathEvent(
  state: CharacterState,
  catalog: GameCatalog,
  rng: RngFn = Math.random
): EventData | null {
  if (!state.alive || state.prison || state.age < 18 || state.sandboxRules?.history==='fixed' || getEffectiveDivergenceRankTier(state,catalog)<GALACTIC_SECTOR_IMPACT_MIN_TIER) return null;
  const current = ensureReactiveDivergenceState(state);
  if (current.divergenceIndex < 25 && current.ripples.length === 0) return null;
  if (
    current.lastAftermathYear !== null &&
    state.currentYear - current.lastAftermathYear < 4
  ) {
    return null;
  }
  if (rng() > 0.35) return null;

  const latestDirective = state.localLoreMaster?.transcripts?.find(t=>state.currentYear-t.year<=4&&current.inputLog.some(l=>l.source==='lore_master'&&l.threadId===t.linkedThreadId&&l.year===t.year&&l.pressureDelta>0)) ?? null;
  const preferredThread = latestDirective
    ? current.threads.find((t) => t.id === latestDirective.linkedThreadId)
    : undefined;
  const relevant=current.threads.filter(t=>threadExistsInEra(t.id,state.eraId)&&(
    current.inputLog.some(l=>l.threadId===t.id&&l.actor==='player'&&l.actorId===state.id&&l.pressureDelta>0&&state.currentYear-l.year<=8)||
    current.ripples.some(r=>r.threadId===t.id&&r.active&&(r.actorId===state.id||r.planetId===state.currentPlanetId||r.affectedPlanetIds?.includes(state.currentPlanetId)||r.actorFactionId===state.factionId))));
  const focusThread = preferredThread??[...relevant].sort((a,b)=>b.progress-a.progress)[0];
  if(!focusThread)return null;
  const meta = getThreadMeta(focusThread.id);
  const era = catalog.eras.find((e) => e.id === state.eraId);

  const directiveEcho = latestDirective
    ? ` Envoys explicitly cite your ${latestDirective.speakerTitle} testimony ("${latestDirective.prompt.slice(0, 96)}${latestDirective.prompt.length > 96 ? '…' : ''}") as the catalyst.`
    : '';

  return {
    id: `proc_div_aftermath_${focusThread.id}_${state.currentYear}`,
    title: latestDirective
      ? `Lore Aftermath: ${meta.label}`
      : `Divergence Aftermath: ${meta.label}`,
    prompt: `In ${catalog.planets.find(p=>p.id===state.currentPlanetId)?.name??state.homeworld}, reports on ${meta.label} reach your office in ${era?.name??state.eraId}. ${latestCatalyst(current.inputLog,focusThread.id)?.summary??focusThread.keynoteShift}${directiveEcho} Your position gives you a chance to respond, not sole control over history.`,
    category: 'galactic',
    eras: [state.eraId],
    minAge: 16,
    maxAge: 120,
    weight: 10,
    unique: false,
    choices: [
      {
        id: 'div_aftermath_accelerate',
        label: latestDirective
          ? `Advocate Your ${meta.label} Directive (+Pressure, +Stats)`
          : 'Accelerate the Divergent Thread (+Divergence, +Influence)',
        outcomeText: latestDirective
          ? `Your "${latestDirective.prompt.slice(0, 56)}" mandate rallied allied networks along ${meta.label} (+2 INT/CHA).`
          : `You doubled down on ${meta.label}, rallying sympathetic networks across the sector (+2 INT/CHA).`,
        effects: {
          morale: 4,
          intellect: 2,
          charisma: 2,
        },
      },
      {
        id: 'div_aftermath_audit',
        label: 'Publish Measured Senate & HoloNet Dispatches (+Charisma, Stability)',
        outcomeText: `Your calibrated address eased panic across ${state.homeworld} while preserving strategic autonomy (+3 Charisma, +3 Morale).`,
        effects: {
          charisma: 3,
          morale: 3,
        },
      },
      {
        id: 'div_aftermath_covert',
        label: 'Negotiate a quiet settlement (−Heat, +Intellect)',
        outcomeText: `The delegates agreed to a quieter exchange. No office, payment, or victory is guaranteed by the conversation.`,
        effects: {
          intellect: 1,
        },
      },
    ],
  };
}

export function inheritDivergenceEngineForHeir(
  parentState: CharacterState
): ReactiveDivergenceState {
  const prev = ensureReactiveDivergenceState(parentState);
  const carriedDiv = prev.divergenceIndex;
  const nextThreads: DivergenceCausalThread[] = prev.threads.map((t) => ({
    ...t,
    progress:t.forkChoice ? t.progress : Math.round(t.progress * 0.8),
    stage: deriveThreadStage(
      t.forkChoice ? t.progress : Math.round(t.progress * 0.8),
      t.forkChoice
    ),
    counterPressure: Math.round((t.counterPressure ?? 0) * 0.5),
  }));

  const inheritedSplinters = (prev.splinters ?? []).map((s) => ({
    ...s,
    strength: clamp(Math.round(s.strength * 0.85), 15, 100),
    lastInteractedYear: null,
    eraNotes: s.eraNotes ?? `Endured from ${parentState.name}'s era.`,
  }));

  const inheritedCompacts = (prev.regionalCompacts ?? []).map((c) => ({
    ...c,
    annualDividend: c.annualDividend, // historical terms only; no inherited private dividend
  }));

  return {
    divergenceIndex: carriedDiv,
    timelineBranchTitle: deriveBranchTitle(nextThreads, carriedDiv, parentState),
    threads: nextThreads,
    ripples: prev.ripples.map((r) => ({ ...r })),
    inputLog: prev.inputLog.slice(0, 40),
    inputSequence:prev.inputSequence,
    lastAftermathYear: null,
    aftermathCount: prev.aftermathCount,
    promptedTurningPointYears: {},
    autoResolvedCount: prev.autoResolvedCount ?? 0,
    splinters: inheritedSplinters,
    regionalCompacts: inheritedCompacts,
    lastManeuverYear: null,
  };
}
