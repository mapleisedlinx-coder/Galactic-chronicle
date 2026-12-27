import { prependChronicle } from '../chronicle/entries';
import { clampRange as clamp } from '../limits';
import type { ActiveStoryArcState, CharacterState, ChronicleEntry, StoryArcDef } from '../types';
import { spendActionPoint } from '../actionPoints';
import { applyScaledStatMods } from '../statGrowth';
import type { RngFn } from './crew';
import { getEffectiveStatForExpanded } from './rivals';
import { makeMonotonicChronicleId as makeEntryId } from '../chronicleIds';

export const MAX_ACTIVE_STORY_ARCS = 2;

// ---------------------------------------------------------------------------
// 3. MULTI-YEAR BRANCHING STORY ARCS
// ---------------------------------------------------------------------------

export const STORY_ARCS_CATALOG: StoryArcDef[] = [
  {
    id: 'arc_lost_holocron',
    title: 'The Shattered Holocron of Tython',
    subtitle: '3-stage Force archaeology saga across Deep Core ruins',
    category: 'force',
    minAge: 18,
    requiresForceSensitive: true,
    startCost: 1200,
    finaleCredits: 16000,
    finaleMerit: 12,
    finaleStatBonuses: { intellect: 6, forceLevel: 12, morale: 14 },
    finaleSummary: '+16,000 cr · +12 Force · +6 Intellect · +12 Promotion Merit',
    stages: [
      {
        stageNumber: 1,
        title: 'Stage 1: Decode the Tho Yor Shard',
        prompt: 'Reconstruct lost Tythonian star-charts carved into an ancient prism.',
        statCheck: { stat: 'intellect', threshold: 45 },
        cautiousCost: 1500,
        skillRewardCredits: 2800,
        skillOutcomeText: 'Your translation unlocked the lost Deep Core coordinates (+2,800 cr).',
        cautiousOutcomeText: 'Hired Coruscant archivist translators to chart the Deep Core route.',
      },
      {
        stageNumber: 2,
        title: 'Stage 2: Cross the Bogan Storm Front',
        prompt: 'Guide your expedition past Ashla-Bogan gravity squalls and sentinel droids.',
        statCheck: { stat: 'forceLevel', threshold: 38 },
        cautiousCost: 2200,
        skillRewardCredits: 4200,
        skillOutcomeText: 'You guided the shuttle purely through Force instinct (+4,200 cr).',
        cautiousOutcomeText: 'Used shielded surveyor drones to clear a safe landing corridor.',
      },
      {
        stageNumber: 3,
        title: 'Stage 3: Bind the Je’daii Holocron',
        prompt: 'Pass the Gatekeeper’s final test of balance inside the sunken sanctuary.',
        statCheck: { stat: 'forceLevel', threshold: 52 },
        cautiousCost: 3000,
        skillRewardCredits: 16000,
        skillOutcomeText: 'The Holocron opened cleanly, flooding your mind with ancient balance.',
        cautiousOutcomeText: 'Sealed the vault safely and logged its wisdom for your Order.',
      },
    ],
  },
  {
    id: 'arc_kessel_run',
    title: 'The Kessel Maw Coaxium Run',
    subtitle: '3-stage smuggling & blockade thriller in the Akkadese Maw',
    category: 'underworld',
    minAge: 18,
    requiresStarship: true,
    startCost: 1800,
    finaleCredits: 28000,
    finaleMerit: 10,
    finaleStatBonuses: { combat: 6, intellect: 5, morale: 12 },
    finaleSummary: '+28,000 cr · +6 Combat · +5 Intellect · +10 Merit',
    stages: [
      {
        stageNumber: 1,
        title: 'Stage 1: Secure Unrefined Coaxium',
        prompt: 'Negotiate or lift unstable hyperfuel canisters inside Kessel’s Pyke tunnels.',
        statCheck: { stat: 'charisma', threshold: 46 },
        cautiousCost: 2000,
        skillRewardCredits: 4000,
        skillOutcomeText: 'Bluffed the mine foreman and loaded triple-sealed canisters (+4,000 cr).',
        cautiousOutcomeText: 'Purchased legitimate surplus canisters from a syndicate dock broker.',
      },
      {
        stageNumber: 2,
        title: 'Stage 2: Thread the Gravity Wells',
        prompt: 'Cut a sub-12-parsec vector past collapsing singularities and carbon-bergs.',
        statCheck: { stat: 'intellect', threshold: 54 },
        cautiousCost: 2600,
        skillRewardCredits: 6000,
        skillOutcomeText: 'Plotted a blistering micro-jump that shattered sector speed records (+6,000 cr).',
        cautiousOutcomeText: 'Took the long outer perimeter around the Maw with zero hull damage.',
      },
      {
        stageNumber: 3,
        title: 'Stage 3: Break the Sector Blockade',
        prompt: 'Outrun customs corvettes before the unstable coaxium destabilizes.',
        statCheck: { stat: 'combat', threshold: 55 },
        cautiousCost: 3500,
        skillRewardCredits: 28000,
        skillOutcomeText: 'Blasted past patrol cutters and delivered the coaxium at Savareen!',
        cautiousOutcomeText: 'Bribed picket captains and offloaded the cargo safely at Savareen.',
      },
    ],
  },
  {
    id: 'arc_senate_tribunal',
    title: 'Shadow Over the Galactic Tribunal',
    subtitle: '3-stage political & intelligence conspiracy inside capital corridors',
    category: 'political',
    minAge: 20,
    startCost: 1500,
    finaleCredits: 18000,
    finaleMerit: 14,
    finaleStatBonuses: { charisma: 8, intellect: 6, morale: 10 },
    finaleSummary: '+18,000 cr · +8 Charisma · +6 Intellect · -20 Corruption · +14 Merit',
    stages: [
      {
        stageNumber: 1,
        title: 'Stage 1: Audit Ghost Appropriations',
        prompt: 'Trace embezzled fleet budgets routed through Cantonica shell accounts.',
        statCheck: { stat: 'intellect', threshold: 48 },
        cautiousCost: 1600,
        skillRewardCredits: 3200,
        skillOutcomeText: 'Exposed three syndicate-backed contractors in the ledger (+3,200 cr).',
        cautiousOutcomeText: 'Commissioned independent forensic accountants to verify the ledger.',
      },
      {
        stageNumber: 2,
        title: 'Stage 2: Flip the Key Witness',
        prompt: 'Convince a nervous consular attaché to testify under Senate protection.',
        statCheck: { stat: 'charisma', threshold: 54 },
        cautiousCost: 2400,
        skillRewardCredits: 4500,
        skillOutcomeText: 'Your impassioned guarantee won over the witness completely (+4,500 cr).',
        cautiousOutcomeText: 'Financed an armored safehouse relocation to secure the witness deposition.',
      },
      {
        stageNumber: 3,
        title: 'Stage 3: Deliver the Floor Indictment',
        prompt: 'Command the rotunda chamber as holographic evidence plays across the galaxy.',
        statCheck: { stat: 'charisma', threshold: 62 },
        cautiousCost: 3000,
        skillRewardCredits: 18000,
        skillOutcomeText: 'The chamber erupted in applause as the corrupt syndicate ring collapsed!',
        cautiousOutcomeText: 'Filed a sealed omnibus censure that quietly purged the corrupt clique.',
      },
    ],
  },
  {
    id: 'arc_rogue_moff',
    title: 'The Rogue Warlord’s Armada',
    subtitle: '3-stage fleet campaign to dismantle a splinter dreadnought cartel',
    category: 'military',
    minAge: 20,
    startCost: 2000,
    finaleCredits: 24000,
    finaleMerit: 15,
    finaleStatBonuses: { combat: 9, intellect: 4, morale: 12 },
    finaleSummary: '+24,000 cr · +9 Combat · +4 Intellect · +15 Merit',
    stages: [
      {
        stageNumber: 1,
        title: 'Stage 1: Intercept the Supply Convoy',
        prompt: 'Ambush fuel tankers feeding the warlord’s hidden Outer Rim staging post.',
        statCheck: { stat: 'combat', threshold: 48 },
        cautiousCost: 2000,
        skillRewardCredits: 4500,
        skillOutcomeText: 'Disabled every escort and captured full convoy manifests (+4,500 cr).',
        cautiousOutcomeText: 'Hired mercenary recon probes to tag the convoy hyper-beacons.',
      },
      {
        stageNumber: 2,
        title: 'Stage 2: Cripple the Drydock Slips',
        prompt: 'Plant ion charges along the orbital shipyard servicing the flagship.',
        statCheck: { stat: 'intellect', threshold: 52 },
        cautiousCost: 2800,
        skillRewardCredits: 5500,
        skillOutcomeText: 'Your timed ion cascade knocked out three slipways cleanly (+5,500 cr).',
        cautiousOutcomeText: 'Paid local dockyard saboteurs to delay the flagship refit.',
      },
      {
        stageNumber: 3,
        title: 'Stage 3: Capture the Flagship Bridge',
        prompt: 'Lead the boarding spearhead onto the crippled warlord dreadnought.',
        statCheck: { stat: 'combat', threshold: 64 },
        cautiousCost: 3800,
        skillRewardCredits: 24000,
        skillOutcomeText: 'Stormed the bridge and seized the warlord’s treasury and battle codes!',
        cautiousOutcomeText: 'Forced a negotiated fleet surrender under orbital crossfire.',
      },
    ],
  },
  {
    id: 'arc_chiss_expedition',
    title: 'Expedition Into the Chaos',
    subtitle: '3-stage deep-space exploration across Unknown Regions anomalies',
    category: 'exploration',
    minAge: 18,
    requiresStarship: true,
    startCost: 1600,
    finaleCredits: 25000,
    finaleMerit: 11,
    finaleStatBonuses: { intellect: 9, charisma: 5, morale: 14 },
    finaleSummary: '+25,000 cr · +9 Intellect · +5 Charisma · +11 Merit',
    stages: [
      {
        stageNumber: 1,
        title: 'Stage 1: Map the Shifting Hyperlanes',
        prompt: 'Calibrate navicomputers against Unknown Regions magnetic turbulence.',
        statCheck: { stat: 'intellect', threshold: 46 },
        cautiousCost: 1800,
        skillRewardCredits: 3600,
        skillOutcomeText: 'Charted three stable jump corridors nobody in Lesser Space knew (+3,600 cr).',
        cautiousOutcomeText: 'Deployed disposable relay buoys to inch safely past the drift.',
      },
      {
        stageNumber: 2,
        title: 'Stage 2: Parley with Chiss Patrols',
        prompt: 'Convince a wary Expansionary Defense Fleet picket not to seize your charts.',
        statCheck: { stat: 'charisma', threshold: 52 },
        cautiousCost: 2400,
        skillRewardCredits: 4800,
        skillOutcomeText: 'Earned formal safe-conduct tokens from the Aristocra envoy (+4,800 cr).',
        cautiousOutcomeText: 'Traded rare Core alloys for a provisional transit permit.',
      },
      {
        stageNumber: 3,
        title: 'Stage 3: Salvage the Pre-Republic Beacon',
        prompt: 'Extract intact Rakatan-era star-maps from a drifting crystalline station.',
        statCheck: { stat: 'intellect', threshold: 60 },
        cautiousCost: 3200,
        skillRewardCredits: 25000,
        skillOutcomeText: 'Extracted complete galactic cartography worth a king’s ransom!',
        cautiousOutcomeText: 'Copied partial star-tables before automated defenses sealed the core.',
      },
    ],
  },
  {
    id: 'arc_sith_excavation',
    title: 'The Whispering Tomb of Malachor',
    subtitle: '3-stage expedition into sunken obsidian vaults and ancient constructs',
    category: 'force',
    minAge: 20,
    requiresForceSensitive: true,
    startCost: 2000,
    finaleCredits: 21000,
    finaleMerit: 12,
    finaleStatBonuses: { combat: 8, forceLevel: 14, morale: 10 },
    finaleSummary: '+21,000 cr · +14 Force · +8 Combat · +12 Merit',
    stages: [
      {
        stageNumber: 1,
        title: 'Stage 1: Unseal the Ash Gate',
        prompt: 'Overcome the obsidian door’s resonance lock beneath petrified spires.',
        statCheck: { stat: 'forceLevel', threshold: 42 },
        cautiousCost: 2000,
        skillRewardCredits: 3500,
        skillOutcomeText: 'Resonated directly with the kyber lock and parted the gate (+3,500 cr).',
        cautiousOutcomeText: 'Used plasma cutters and dampener rigs to breach the outer seal.',
      },
      {
        stageNumber: 2,
        title: 'Stage 2: Defeat the Temple Guardians',
        prompt: 'Cut down ancient war-constructs awakening in the central sanctum.',
        statCheck: { stat: 'combat', threshold: 55 },
        cautiousCost: 2800,
        skillRewardCredits: 5200,
        skillOutcomeText: 'Shattered the constructs cleanly and recovered ancient alloy cores (+5,200 cr).',
        cautiousOutcomeText: 'Detonated EMP mines from cover to short out the guardian array.',
      },
      {
        stageNumber: 3,
        title: 'Stage 3: Master the Crucible Echoes',
        prompt: 'Resist or harness the Dark Side whisper at the heart of the sunken spire.',
        statCheck: { stat: 'forceLevel', threshold: 58 },
        cautiousCost: 3400,
        skillRewardCredits: 21000,
        skillOutcomeText: 'Mastered the Crucible’s echoes and claimed the vault relics intact!',
        cautiousOutcomeText: 'Containment-sealed the core relic and evacuated before collapse.',
      },
    ],
  },
];

export function checkStoryArcStartEligibility(
  state: CharacterState,
  arc: StoryArcDef
): { eligible: boolean; reasons: string[] } {
  const reasons: string[] = [];
  if (!state.alive) reasons.push('Character is deceased');
  if (state.prison) reasons.push('Unavailable while incarcerated');
  if (state.age < arc.minAge) reasons.push(`Requires Age ${arc.minAge}+`);
  if ((state.completedStoryArcIds ?? []).includes(arc.id)) {
    reasons.push('Story arc already completed');
  }
  const active = state.activeStoryArcs ?? [];
  if (active.some((a) => a.arcId === arc.id)) {
    reasons.push('Story arc already active');
  }
  if (active.length >= MAX_ACTIVE_STORY_ARCS) {
    reasons.push(`Max ${MAX_ACTIVE_STORY_ARCS} active story arcs`);
  }
  if (arc.requiresForceSensitive && !state.forceSensitive) {
    reasons.push('Requires Force Sensitivity');
  }
  if (arc.requiresStarship && (state.ownedStarshipIds?.length ?? 0) === 0) {
    reasons.push('Requires owning at least 1 starship');
  }
  if (state.credits < arc.startCost) {
    reasons.push(`Need ${arc.startCost.toLocaleString()} credits`);
  }
  return { eligible: reasons.length === 0, reasons };
}

export function startStoryArc(
  state: CharacterState,
  arcId: string
): { state: CharacterState; success: boolean; message: string } {
  const arc = STORY_ARCS_CATALOG.find((a) => a.id === arcId);
  if (!arc) return { state, success: false, message: 'Story arc not found.' };

  const check = checkStoryArcStartEligibility(state, arc);
  if (!check.eligible) {
    return { state, success: false, message: check.reasons[0] ?? 'Cannot begin story arc.' };
  }

  const nextActive: ActiveStoryArcState = {
    arcId: arc.id,
    currentStageIndex: 0,
    startedYear: state.currentYear,
    lastProgressedYear: state.currentYear,
    progressNote: arc.stages[0]?.title ?? 'Chapter 1 Initiated',
  };

  const entry: ChronicleEntry = {
    id: makeEntryId('arc_start', state.currentYear, state.age, state.chronicle.length + 1),
    year: state.currentYear,
    age: state.age,
    type: 'milestone',
    title: `Story Arc Initiated: ${arc.title}`,
    body: `Invested ${arc.startCost.toLocaleString()} cr to launch "${arc.title}". ${arc.subtitle}.`,
  };

  return {
    success: true,
    message: `Started "${arc.title}" (-${arc.startCost.toLocaleString()} cr).`,
    state: {
      ...state,
      credits: state.credits - arc.startCost,
      activeStoryArcs: [...(state.activeStoryArcs ?? []), nextActive],
      chronicle: prependChronicle(entry, state.chronicle),
    },
  };
}

export function advanceStoryArcStage(
  state: CharacterState,
  arcId: string,
  mode: 'skill' | 'cautious',
  rng: RngFn = Math.random
): { state: CharacterState; success: boolean; completed: boolean; message: string } {
  if (!state.alive) return { state, success: false, completed: false, message: 'Character is deceased.' };
  if (state.prison) return { state, success: false, completed: false, message: 'Unavailable while incarcerated.' };
  const apPrecheck = spendActionPoint(state, `story_arc:${arcId}`);
  if (!apPrecheck.allowed) {
    return { state, success: false, completed: false, message: apPrecheck.message };
  }

  const arc = STORY_ARCS_CATALOG.find((a) => a.id === arcId);
  const activeArcs = state.activeStoryArcs ?? [];
  const active = activeArcs.find((a) => a.arcId === arcId);
  if (!arc || !active) {
    return { state, success: false, completed: false, message: 'Active story arc not found.' };
  }

  const stage = arc.stages[active.currentStageIndex];
  if (!stage) {
    return { state, success: false, completed: false, message: 'Story stage not found.' };
  }

  let credits = state.credits;
  let passed = false;
  let stageCreditsGain = 0;

  if (mode === 'cautious') {
    if (credits < stage.cautiousCost) {
      return {
        state,
        success: false,
        completed: false,
        message: `Need ${stage.cautiousCost.toLocaleString()} credits for the cautious logistics route.`,
      };
    }
    credits -= stage.cautiousCost;
    passed = true;
  } else {
    const statVal = getEffectiveStatForExpanded(state, stage.statCheck);
    const diff = statVal - stage.statCheck.threshold;
    const prob = clamp(0.62 + diff * 0.015, 0.25, 0.96);
    passed = rng() < prob;
    if (!passed) {
      const entry: ChronicleEntry = {
        id: makeEntryId('arc_setback', state.currentYear, state.age, state.chronicle.length + 1),
        year: state.currentYear,
        age: state.age,
        type: 'warning',
        title: `${arc.title} — Stage Setback`,
        body: `${stage.title} hit heavy resistance (-6 Health). Regroup next action or use the cautious route.`,
      };
      return {
        success: true,
        completed: false,
        message: `${stage.title} encountered heavy resistance (-6 Health). Try again or fund the cautious route.`,
        state: {
          ...apPrecheck.state,
          stats: {
            ...apPrecheck.state.stats,
            health: clamp(apPrecheck.state.stats.health - 6, 5, 100),
            morale: clamp(apPrecheck.state.stats.morale - 4, 0, 100),
          },
          chronicle: prependChronicle(entry, state.chronicle),
        },
      };
    }
    stageCreditsGain = stage.skillRewardCredits;
    credits += stageCreditsGain;
  }

  const nextStageIdx = active.currentStageIndex + 1;
  const isFinale = nextStageIdx >= arc.stages.length;

  if (!isFinale) {
    const nextTitle = arc.stages[nextStageIdx]?.title ?? `Stage ${nextStageIdx + 1}`;
    const updatedActive = activeArcs.map((a) =>
      a.arcId === arcId
        ? {
            ...a,
            currentStageIndex: nextStageIdx,
            lastProgressedYear: state.currentYear,
            progressNote: nextTitle,
          }
        : a
    );
    const outcomeMsg = mode === 'skill' ? stage.skillOutcomeText : stage.cautiousOutcomeText;
    const entry: ChronicleEntry = {
      id: makeEntryId('arc_prog', state.currentYear, state.age, state.chronicle.length + 1),
      year: state.currentYear,
      age: state.age,
      type: 'milestone',
      title: `${arc.title} — ${stage.title} Complete`,
      body: outcomeMsg,
    };

    return {
      success: true,
      completed: false,
      message: `${stage.title} cleared! Next up: ${nextTitle}`,
      state: {
        ...apPrecheck.state,
        credits,
        peakCredits: Math.max(state.peakCredits, credits),
        activeStoryArcs: updatedActive,
        stats: {
          ...apPrecheck.state.stats,
          morale: clamp(apPrecheck.state.stats.morale + 5, 0, 100),
        },
        chronicle: prependChronicle(entry, state.chronicle),
      },
    };
  }

  // Finale completion!
  // On finale stage, skill mode already grants stage.skillRewardCredits (which equals finaleCredits) OR cautious grants half finaleCredits.
  const finalePayout =
    mode === 'skill' ? 0 : Math.round(arc.finaleCredits * 0.65);
  credits += finalePayout;
  const completedIds = Array.from(new Set([...(state.completedStoryArcIds ?? []), arc.id]));
  const remainingActive = activeArcs.filter((a) => a.arcId !== arcId);

  const bonus = arc.finaleStatBonuses;
  const nextCorruption =
    arc.id === 'arc_senate_tribunal'
      ? Math.max(0, (state.politicalCorruption ?? 0) - 20)
      : state.politicalCorruption ?? 0;

  const entry: ChronicleEntry = {
    id: makeEntryId('arc_done', state.currentYear, state.age, state.chronicle.length + 1),
    year: state.currentYear,
    age: state.age,
    type: 'milestone',
    title: `Story Arc Completed: ${arc.title}`,
    body: `${mode === 'skill' ? stage.skillOutcomeText : stage.cautiousOutcomeText} Finale rewards: ${arc.finaleSummary}.`,
  };

  const finaleScaled = applyScaledStatMods(apPrecheck.state, {
    intellect: bonus.intellect ?? 0,
    combat: bonus.combat ?? 0,
    charisma: bonus.charisma ?? 0,
    morale: bonus.morale ?? 10,
    forceLevel: bonus.forceLevel ?? 0,
  });

  return {
    success: true,
    completed: true,
    message: `Completed "${arc.title}"! ${arc.finaleSummary}`,
    state: {
      ...apPrecheck.state,
      credits,
      peakCredits: Math.max(state.peakCredits, credits),
      politicalCorruption: nextCorruption,
      promotionMerit: clamp((state.promotionMerit ?? 0) + arc.finaleMerit, 0, 100),
      activeStoryArcs: remainingActive,
      completedStoryArcIds: completedIds,
      stats: finaleScaled.stats,
      forceLevel: finaleScaled.forceLevel,
      statProgress: finaleScaled.statProgress,
      chronicle: prependChronicle(entry, state.chronicle),
    },
  };
}
