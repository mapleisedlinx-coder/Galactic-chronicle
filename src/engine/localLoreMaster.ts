import { clampRange as clamp } from './limits';
import { AGE_GATES, checkLoreMasterHearingAccess, type GateCheckResult } from './ageAndRoleGates';
import { getCanonFlashpointsForCharacter } from './canonDivergence';
import { makeMonotonicChronicleId } from './chronicleIds';
import {
  DIVERGENCE_THREAD_META,
  PERSONAL_THREAD_PRESSURE_CAP,
  REGIONAL_THREAD_PRESSURE_CAP,
  ensureReactiveDivergenceState,
  getReactiveDivergenceGateSummary,
  recordDivergenceInput,
} from './divergenceEngine';
import { getLivingCompanionDef } from './livingCompanions';
import {
  GALACTIC_CANON_IMPACT_MIN_TIER,
  GALACTIC_SECTOR_IMPACT_MIN_TIER,
} from './livingHistory';
import type {
  CharacterState,
  DivergenceThreadId,
  GameCatalog,
  LocalLoreMasterState,
  LoreMasterHearingMode,
  LoreMasterTranscript,
} from './types';

export interface LoreMasterModeStatus {
  mode: LoreMasterHearingMode;
  gate: GateCheckResult;
}

export type LoreMasterStrategicIntent =
  | 'evacuation_rescue'
  | 'constitutional_diplomacy'
  | 'military_doctrine'
  | 'shadow_syndicate'
  | 'beskar_alliance'
  | 'sith_dominion'
  | 'ancient_mysticism'
  | 'lost_archives_excavation'
  | 'forbidden_sith_vaults'
  | 'fringe_sovereignty'
  | 'warlord_consolidation'
  | 'corsair_armada'
  | 'precursor_relics'
  | 'clone_rights'
  | 'droid_liberation'
  | 'corporate_finance'
  | 'unknown_regions_expedition'
  | 'what_if_inquiry';

export interface LoreMasterStrategicForecast {
  dominantThread: {
    id: DivergenceThreadId;
    label: string;
    progress: number;
    stage: string;
  };
  counterThread: {
    id: DivergenceThreadId;
    label: string;
    progress: number;
    warning: string;
  };
  nearestFlashpoint: {
    id: string;
    title: string;
    eraMatches: boolean;
    eligible: boolean;
    readinessLine: string;
  } | null;
  activeCompanionNames: string[];
  topNemesisName: string | null;
  orderName: string | null;
  eraTransitionStatus: string;
  recommendedNextStep: string;
  yearlyInsightAvailable: boolean;
}

export function getLoreMasterModeStatuses(
  state: CharacterState,
  catalog: GameCatalog
): Record<LoreMasterHearingMode, GateCheckResult> {
  return {
    divergence_oracle: checkLoreMasterHearingAccess(state, 'divergence_oracle', catalog),
    senate_floor: checkLoreMasterHearingAccess(state, 'senate_floor', catalog),
    jedi_council: checkLoreMasterHearingAccess(state, 'jedi_council', catalog),
    cantina_rumor: checkLoreMasterHearingAccess(state, 'cantina_rumor', catalog),
  };
}

const COMPILED_THREAD_KEYWORDS: Array<{ id: DivergenceThreadId; patterns: RegExp[] }> =
  DIVERGENCE_THREAD_META.map((meta) => ({
    id: meta.id,
    patterns: meta.keywords.map((kw) => new RegExp(`\\b${kw}`, 'i')),
  }));

export function getCounterThreadFor(threadId: DivergenceThreadId): {
  id: DivergenceThreadId;
  label: string;
  warning: string;
} {
  const sourceMeta =
    DIVERGENCE_THREAD_META.find((m) => m.id === threadId) ?? DIVERGENCE_THREAD_META[0];
  const counterMeta =
    DIVERGENCE_THREAD_META.find((m) => m.id === sourceMeta.counterThreadId) ??
    DIVERGENCE_THREAD_META[0];
  return {
    id: counterMeta.id,
    label: counterMeta.label,
    warning: sourceMeta.counterWarning,
  };
}

export function classifyLoreMasterIntent(speech: string): {
  intent: LoreMasterStrategicIntent;
  intentLabel: string;
} {
  const clean = speech.trim();
  if (/\bwhat\s+if\b|\bforecast\b|\bpredict\b|\bnext\s+flashpoint\b|\bsimulat|\?$/i.test(clean)) {
    return { intent: 'what_if_inquiry', intentLabel: 'Counterfactual Forecast' };
  }
  if (/\bevacuat|rescue|shelter|youngling|hidden\s+path|sanctuary/i.test(clean)) {
    return { intent: 'evacuation_rescue', intentLabel: 'Sanctuary & Extraction Directive' };
  }
  if (/\bossus|tython|je'daii|bogano|ahch-to|jocasta|great\s+library|jedi\s+archive|tho\s+yor|wayseeker/i.test(clean)) {
    return { intent: 'lost_archives_excavation', intentLabel: 'Lost Jedi Archive Expedition' };
  }
  if (/\btrayus|malachor|ziost|nathema|byss|momin|sith\s+archive|compendium|alchemy/i.test(clean)) {
    return { intent: 'forbidden_sith_vaults', intentLabel: 'Forbidden Sith Vault Breach' };
  }
  if (/\bhapes|hapan|transitory\s+mists|queen\s+mother|battle\s+dragon|corellian\s+secession|five\s+brothers/i.test(clean)) {
    return { intent: 'fringe_sovereignty', intentLabel: 'Fringe Cluster Diplomacy' };
  }
  if (/\bpentastar|zsinj|warlord|remnant|shadow\s+council|crimson\s+empire|iron\s+fist/i.test(clean)) {
    return { intent: 'warlord_consolidation', intentLabel: 'Remnant Warlord Consolidation' };
  }
  if (/\bnihil|path\s+engine|zann|ohnaka|hondo|corsair|pirate|guavian|kanjiklub/i.test(clean)) {
    return { intent: 'corsair_armada', intentLabel: 'Fringe Corsair Charter' };
  }
  if (/\bgree|rakata|rakatan|star\s+forge|lehon|centerpoint|infinity\s+gate|celestial|\bkwa\b|precursor/i.test(clean)) {
    return { intent: 'precursor_relics', intentLabel: 'Precursor Enclave Accord' };
  }
  if (/\bnightsister|dathomir|mortis|whills|bendu|zeffo|ichor|coven/i.test(clean)) {
    return { intent: 'ancient_mysticism', intentLabel: 'Ancient Force Mystic Rite' };
  }
  if (/\bsith|darth|korriban|moraband|dark\s+side|rule\s+of\s+two|exegol|triumvirate/i.test(clean)) {
    return { intent: 'sith_dominion', intentLabel: 'Dark Side & Sith Edict' };
  }
  if (/\bclone|kamino|biochip|inhibitor|emancipat|veteran/i.test(clean)) {
    return { intent: 'clone_rights', intentLabel: 'Clone Veteran Charter' };
  }
  if (/\bdroid|sentien|restraining\s+bolt|memory\s+wipe|automaton|ig-88/i.test(clean)) {
    return { intent: 'droid_liberation', intentLabel: 'Droid Emancipation Signal' };
  }
  if (/\bchiss|csilla|unknown\s+regions|wild\s+space|grysk|vong|sky-walker|chaos/i.test(clean)) {
    return { intent: 'unknown_regions_expedition', intentLabel: 'Unknown Regions Expedition' };
  }
  if (/\bcorporate|banking|muunilinst|kuat|czerka|trade\s+federation|techno\s+union|megacorp/i.test(clean)) {
    return { intent: 'corporate_finance', intentLabel: 'Corporate & Banking Consolidation' };
  }
  if (/\bbeskar|mand'alor|mandalor|darksaber|clan|armorer/i.test(clean)) {
    return { intent: 'beskar_alliance', intentLabel: 'Beskar Clan Pact' };
  }
  if (/\bsyndicate|cartel|hutt|crimson|spice|smuggler|vigo|black\s+market/i.test(clean)) {
    return { intent: 'shadow_syndicate', intentLabel: 'Shadow Trade Manipulation' };
  }
  if (/\bimperial|empire|dreadnought|blockade|garrison|martial\s+law|fleet/i.test(clean)) {
    return { intent: 'military_doctrine', intentLabel: 'Naval & Garrison Doctrine' };
  }
  return { intent: 'constitutional_diplomacy', intentLabel: 'Constitutional & Diplomatic Leverage' };
}

export function detectDivergenceThreadsFromSpeech(text: string): DivergenceThreadId[] {
  const clean = text.trim();
  if (!clean) return ['diplomatic_reform'];

  const scores: Array<{ id: DivergenceThreadId; score: number }> = COMPILED_THREAD_KEYWORDS.map(
    ({ id, patterns }) => {
      let score = 0;
      for (let i = 0; i < patterns.length; i++) {
        if (patterns[i].test(clean)) {
          // Earlier domain-defining keywords carry slightly stronger weight
          score += i < 4 ? 3 : 2;
        }
      }
      return { id, score };
    }
  );

  const boost = (id: DivergenceThreadId, delta: number) => {
    const entry = scores.find((s) => s.id === id);
    if (entry) entry.score += delta;
  };

  // Nuance boosts for compound historical phrases
  if (/\bjedi|youngling|force|holocron/i.test(clean) && /\bevacuat|save|rescue|shelter/i.test(clean)) {
    boost('order_survival', 5);
  }
  if (/\bossus|tython|je'daii|bogano|ahch-to|jocasta|great\s+library|jedi\s+archive/i.test(clean)) {
    boost('lost_jedi_archives', 6);
  }
  if (/\btrayus|malachor|ziost|nathema|byss|momin|sith\s+archive|compendium/i.test(clean)) {
    boost('forbidden_sith_archives', 6);
  }
  if (/\bhapes|hapan|transitory\s+mists|queen\s+mother|battle\s+dragon|five\s+brothers/i.test(clean)) {
    boost('hapes_corellian_fringe', 6);
  }
  if (/\bpentastar|zsinj|warlord|shadow\s+council|crimson\s+empire|iron\s+fist/i.test(clean)) {
    boost('warlord_splinter_factions', 6);
  }
  if (/\bnihil|path\s+engine|zann|ohnaka|hondo|corsair|pirate|guavian|kanjiklub/i.test(clean)) {
    boost('fringe_corsair_armadas', 6);
  }
  if (/\bgree|rakata|rakatan|star\s+forge|lehon|centerpoint|infinity\s+gate|\bkwa\b/i.test(clean)) {
    boost('ancient_fringe_enclaves', 6);
  }
  if (/\bconstitutional|peace\s+charter|reform/i.test(clean)) {
    boost('diplomatic_reform', 5);
  }
  if (/\bsith|korriban|rule\s+of\s+two|dark\s+side/i.test(clean) && !/\bstop\s+sith|purge\s+sith|evacuat|trayus|byss|malachor|ziost/i.test(clean)) {
    boost('sith_ascendancy', 4);
  }
  if (/\bnightsister|dathomir|mortis|whills|bendu|zeffo/i.test(clean)) {
    boost('force_mysticism', 4);
  }
  if (/\bclone|kamino|inhibitor|biochip/i.test(clean)) {
    boost('clone_emancipation', 4);
  }
  if (/\bdroid|restraining\s+bolt|memory\s+wipe|sentien/i.test(clean)) {
    boost('droid_liberation', 4);
  }
  if (/\bchiss|csilla|unknown\s+regions|grysk|vong/i.test(clean)) {
    boost('unknown_regions', 4);
  }
  if (/\bmuunilinst|banking\s+clan|kuat|czerka|megacorp|corporate\s+sector/i.test(clean)) {
    boost('corporate_hegemony', 4);
  }

  const matched = scores
    .filter((s) => s.score > 0)
    .sort((a, b) => b.score - a.score)
    .map((s) => s.id);

  if (matched.length === 0) {
    return ['diplomatic_reform', 'rim_independence'];
  }
  return matched;
}

export function ensureLocalLoreMasterState(state: CharacterState): LocalLoreMasterState {
  const existing = state.localLoreMaster;
  return {
    transcripts: Array.isArray(existing?.transcripts) ? existing.transcripts : [],
    chroniclePlateSeeds: Array.isArray(existing?.chroniclePlateSeeds)
      ? existing.chroniclePlateSeeds
      : [],
    lastConsultedYear: existing?.lastConsultedYear ?? null,
  };
}

export function getLoreMasterStrategicForecast(
  state: CharacterState,
  catalog: GameCatalog
): LoreMasterStrategicForecast {
  const div = ensureReactiveDivergenceState(state);
  const gate = getReactiveDivergenceGateSummary(state, catalog);
  const lmState = ensureLocalLoreMasterState(state);

  const sortedThreads = [...div.threads].sort((a, b) => b.progress - a.progress);
  const topThread = sortedThreads[0] ?? div.threads[0];
  const counterInfo = getCounterThreadFor(topThread.id);
  const counterThreadState =
    div.threads.find((t) => t.id === counterInfo.id) ?? div.threads[0];

  const flashpoints = getCanonFlashpointsForCharacter(state, catalog);
  const targetFp =
    flashpoints.find((f) => !f.enacted && f.eraMatches) ??
    flashpoints.find((f) => !f.enacted) ??
    flashpoints[0] ??
    null;

  const nearestFlashpoint = targetFp
    ? {
        id: targetFp.def.id,
        title: targetFp.def.shortLabel || targetFp.def.title,
        eraMatches: targetFp.eraMatches,
        eligible: targetFp.eligible,
        readinessLine: targetFp.enacted
          ? 'Already enacted across history'
          : targetFp.eligible
            ? 'All canon triggers satisfied'
            : targetFp.unmetReasons[0] ?? 'Awaiting era & rank triggers',
      }
    : null;

  const livingNames = (state.livingCompanions?.roster ?? [])
    .map((c) => getLivingCompanionDef(c.companionId)?.name ?? c.companionId)
    .filter(Boolean);
  const crewNames = (state.expansionState?.crew ?? [])
    .map((c) => c.name)
    .filter(Boolean);
  const activeCompanionNames = Array.from(new Set([...livingNames, ...crewNames])).slice(0, 3);

  const rivals = state.shadowRivals?.rivals ?? [];
  const activeNemesis =
    rivals.find((r) => r.id === state.shadowRivals?.activeNemesisId) ??
    [...rivals].sort((a, b) => (b.grudgeIntensity ?? 0) - (a.grudgeIntensity ?? 0))[0] ??
    null;

  let recommendedNextStep = '';
  if (!gate.alive) {
    recommendedNextStep = 'Archive timeline plates or continue through an heir.';
  } else if (gate.inPrison) {
    recommendedNextStep = 'Secure release from detention before steering galactic history.';
  } else if (gate.age < AGE_GATES.SENATE_FLOOR_POLITICS) {
    recommendedNextStep = `Train via Rim Cantina rumors or Council studies until Age ${AGE_GATES.SENATE_FLOOR_POLITICS}+ unlocks Chrono Oracle directives.`;
  } else if (!gate.canSteerSectorThreads) {
    recommendedNextStep = `Advance career promotions to Sector Tier ${GALACTIC_SECTOR_IMPACT_MIN_TIER}+ (currently Tier ${gate.rankTier}) to push causal threads past ${PERSONAL_THREAD_PRESSURE_CAP}%.`;
  } else if (!gate.canEnactCanonFork) {
    if (topThread.progress >= 65 && topThread.forkChoice === null) {
      recommendedNextStep = `${topThread.label} reached ${topThread.progress}%—a Turning-Point Story Event will surface on age-up, and 100% triggers autonomously.`;
    } else {
      recommendedNextStep = `Steer ${topThread.label} toward 65%+ (${gate.eraDivergenceReady ? 'Era-Transition Divergence Ready' : gate.eraReadinessSummary}).`;
    }
  } else if (nearestFlashpoint?.eligible) {
    recommendedNextStep = `"${nearestFlashpoint.title}" conditions are met—it will surface automatically as a Turning-Point Story Event on age-up.`;
  } else if (topThread.progress >= 65 && topThread.forkChoice === null) {
    recommendedNextStep = `${topThread.label} reached ${topThread.progress}%—its Turning-Point Story Event is primed for age-up, or 100% will tip autonomously.`;
  } else {
    recommendedNextStep = `Build ${topThread.label} (${topThread.progress}%/65%) or meet ${nearestFlashpoint?.title ?? 'era flashpoint'} triggers.`;
  }

  return {
    dominantThread: {
      id: topThread.id,
      label: topThread.label,
      progress: topThread.progress,
      stage: topThread.stage,
    },
    counterThread: {
      id: counterInfo.id,
      label: counterInfo.label,
      progress: counterThreadState.progress,
      warning: counterInfo.warning,
    },
    nearestFlashpoint,
    activeCompanionNames,
    topNemesisName: activeNemesis ? `${activeNemesis.name} (${activeNemesis.title})` : null,
    orderName: state.legacyInstitution?.name ?? null,
    eraTransitionStatus: gate.eraDivergenceReady
      ? 'Era-Transition Divergence Ready'
      : gate.eraReadinessSummary,
    recommendedNextStep,
    yearlyInsightAvailable: lmState.lastConsultedYear !== state.currentYear,
  };
}

function buildLoreMasterOracleResponse(
  state: CharacterState,
  catalog: GameCatalog,
  mode: LoreMasterHearingMode,
  speech: string,
  primaryThread: DivergenceThreadId,
  secondaryThread: DivergenceThreadId | null
): {
  speakerTitle: string;
  oracleReply: string;
  canonContext: string;
  divergenceSummary: string;
} {
  const era = catalog.eras.find((e) => e.id === state.eraId);
  const faction = catalog.factions.find((f) => f.id === state.factionId);
  const planet = catalog.planets.find((p) => p.id === state.currentPlanetId);
  const job = state.currentJobId
    ? catalog.jobs.find((j) => j.id === state.currentJobId)
    : undefined;
  const div = ensureReactiveDivergenceState(state);
  const gate = getReactiveDivergenceGateSummary(state, catalog);
  const forecast = getLoreMasterStrategicForecast(state, catalog);
  const intentInfo = classifyLoreMasterIntent(speech);
  const counterInfo = getCounterThreadFor(primaryThread);

  const primaryMeta =
    DIVERGENCE_THREAD_META.find((t) => t.id === primaryThread) ?? DIVERGENCE_THREAD_META[0];
  const secondaryMeta = secondaryThread
    ? DIVERGENCE_THREAD_META.find((t) => t.id === secondaryThread) ?? null
    : null;

  const speakerByMode: Record<LoreMasterHearingMode, string> = {
    senate_floor: `Coruscant Rotunda Record · ${faction?.shortName ?? state.factionId} Floor Address`,
    jedi_council: `Holocron Council Keeper · ${era?.name ?? state.eraId}`,
    cantina_rumor: `Outer Rim Spacer Broker · ${planet?.name ?? state.homeworld}`,
    divergence_oracle: `Chrono-Holocron Lore Master (${div.timelineBranchTitle})`,
  };

  const replyPrefix =
    mode === 'senate_floor'
      ? `The Senate chamber murmurs as ${state.name} (${job?.title ?? `Tier ${gate.rankTier}`}) enters the record (${intentInfo.intentLabel}): "${speech.slice(0, 90)}".`
      : mode === 'jedi_council'
        ? `The Council holoprojector ripples across the Force (${intentInfo.intentLabel}): "${speech.slice(0, 90)}" resonates along ancient pathways.`
        : mode === 'cantina_rumor'
          ? `Smugglers and hyperlane scouts along ${planet?.name ?? state.homeworld} parse your ${intentInfo.intentLabel.toLowerCase()} over glowing dejarik tables.`
          : `The Archive Oracle cross-references ${era?.name ?? 'galactic'} telemetry (${intentInfo.intentLabel}) against ${state.name}'s Tier ${gate.rankTier} (${gate.scopeLabel}) standing.`;

  const secondaryClause = secondaryMeta
    ? ` By butterfly cascade, every shift along ${primaryMeta.label} also pulls ${secondaryMeta.label} toward critical mass.`
    : '';

  const forcePhrase = state.forceSensitive
    ? state.forceAlignment >= 30
      ? 'Light-attuned Force clarity'
      : state.forceAlignment <= -30
        ? 'Dark Side ambition'
        : 'balanced Grey Force focus'
    : 'non-Force civic leverage';

  const anchorParts: string[] = [];
  if (state.legacyInstitution) {
    anchorParts.push(
      `backed by ${state.legacyInstitution.name} (${state.legacyInstitution.apprentices.length} initiates)`
    );
  }
  if (forecast.activeCompanionNames.length > 0) {
    anchorParts.push(`with ${forecast.activeCompanionNames[0]} relaying field telemetry`);
  }
  const orderAndAllyClause = anchorParts.length > 0 ? ` ${anchorParts.join(', ')}` : '';
  const nemesisClause = forecast.topNemesisName
    ? ` Rival watch: ${forecast.topNemesisName} is tracking these ripple vectors.`
    : '';

  const flashpointClause = forecast.nearestFlashpoint
    ? ` Flashpoint watch (${forecast.nearestFlashpoint.title}): ${forecast.nearestFlashpoint.readinessLine}.`
    : '';

  const authorityClause =
    gate.rankTier < GALACTIC_SECTOR_IMPACT_MIN_TIER
      ? gate.canSteerRegionalThreads
        ? ` [Regional Tier ${gate.rankTier}: qualifying hearings may influence a regional current up to ${REGIONAL_THREAD_PRESSURE_CAP}%; Oracle questions are advisory. No canon command.]`
        : ` [Personal Tier ${gate.rankTier}: consultation is advisory. Personal contributions cannot push threads past ${PERSONAL_THREAD_PRESSURE_CAP}%.]`
      : gate.rankTier < GALACTIC_CANON_IMPACT_MIN_TIER
        ? ` [Sector Command Tier ${gate.rankTier}: Thread telemetry actively shifts sector fronts (${gate.eraDivergenceReady ? 'Era-Transition Divergence Ready' : gate.eraReadinessSummary}); Apex Tier ${GALACTIC_CANON_IMPACT_MIN_TIER}+ unlocks permanent Canon Fractures.]`
        : ` [Apex Sovereign Tier ${gate.rankTier}: Full authority to fracture Galactic Canon across ${div.ripples.length + (state.canonDivergences?.length ?? 0)} enacted divergences.]`;

  const oracleReply = `${replyPrefix} The scenario concerns ${primaryMeta.label}.${secondaryClause} Your ${forcePhrase}${orderAndAllyClause} and standing with ${faction?.name ?? 'local powers'} shape what you can plausibly influence. Counter-current alert (${counterInfo.label}): ${counterInfo.warning}${nemesisClause}${flashpointClause}${authorityClause}`;

  const canonContext = `${era?.name ?? state.eraId} · Age ${state.age} · Tier ${gate.rankTier} (${gate.scopeLabel}) · ${planet?.name ?? state.homeworld} · Divergence ${div.divergenceIndex}%`;
  const divergenceSummary =
    gate.rankTier < GALACTIC_SECTOR_IMPACT_MIN_TIER
      ? `${primaryMeta.label} (${gate.canSteerRegionalThreads?'Regional ceiling '+REGIONAL_THREAD_PRESSURE_CAP:'Personal ceiling '+PERSONAL_THREAD_PRESSURE_CAP}%)`
      : secondaryMeta
        ? `${primaryMeta.label} (+Primary) ⇄ ${secondaryMeta.label} (+Butterfly)`
        : `${primaryMeta.label} (+Primary)`;

  return {
    speakerTitle: speakerByMode[mode],
    oracleReply,
    canonContext,
    divergenceSummary,
  };
}

export function consultLoreMasterOnDivergence(
  state: CharacterState,
  catalog: GameCatalog,
  speech: string,
  threadOverride: DivergenceThreadId | 'auto' = 'auto'
): {
  state: CharacterState;
  success: boolean;
  message: string;
  advisoryOnly?: boolean;
  entry?: LoreMasterTranscript;
  primaryThread?: DivergenceThreadId;
  secondaryThread?: DivergenceThreadId | null;
} {
  const cleanSpeech = speech.trim();
  if (!cleanSpeech) {
    return {
      state,
      success: false,
      message: 'Enter a directive, speech, or historical question for the Local AI Lore Master.',
    };
  }
  const access = checkLoreMasterHearingAccess(state, 'divergence_oracle', catalog);
  if (!access.allowed) {
    return {
      state,
      success: false,
      message:
        access.reason ??
        `Requires Age ${AGE_GATES.SENATE_FLOOR_POLITICS}+ to consult the Chrono Divergence Oracle.`,
    };
  }

  const gate = getReactiveDivergenceGateSummary(state, catalog);
  const advisoryOnly = !gate.canSteerSectorThreads;

  const detected = detectDivergenceThreadsFromSpeech(cleanSpeech);
  const primaryThread: DivergenceThreadId =
    threadOverride !== 'auto' ? threadOverride : detected[0] ?? 'diplomatic_reform';
  const secondaryThread: DivergenceThreadId | null =
    detected.find((t) => t !== primaryThread) ?? null;

  const isPureWhatIf = classifyLoreMasterIntent(cleanSpeech).intent === 'what_if_inquiry';
  const pressureApplied = advisoryOnly ? (isPureWhatIf ? 5 : 8) : isPureWhatIf ? 9 : 14;

  const before=ensureReactiveDivergenceState(state);
  const already=state.localLoreMaster?.transcripts?.some(t=>t.year===state.currentYear&&t.pressureApplied>0);
  let nextState = isPureWhatIf||already||advisoryOnly||state.sandboxRules?.history==='fixed'?{...state,divergenceEngine:before}:recordDivergenceInput(
    state,{source:'lore_master',threadId:primaryThread,secondaryThreadId:secondaryThread,
      pressureDelta:pressureApplied,divergenceDelta:6,summary:cleanSpeech},catalog);
  const actualPressure=Math.max(0,(ensureReactiveDivergenceState(nextState).threads.find(t=>t.id===primaryThread)?.progress??0)-(before.threads.find(t=>t.id===primaryThread)?.progress??0));

  const lmState = ensureLocalLoreMasterState(nextState);
  const narration = buildLoreMasterOracleResponse(
    nextState,
    catalog,
    'divergence_oracle',
    cleanSpeech,
    primaryThread,
    secondaryThread
  );

  const entry: LoreMasterTranscript = {
    id: `lm_or_${state.currentYear}_${lmState.transcripts.length + 1}`,
    year: state.currentYear,
    mode: 'divergence_oracle',
    prompt: cleanSpeech.slice(0, 260),
    speakerTitle: narration.speakerTitle,
    oracleReply: actualPressure===0?'Advisory projection only. No historical pressure was applied. '+narration.oracleReply:narration.oracleReply,
    canonContext: narration.canonContext,
    divergenceSummary: narration.divergenceSummary,
    linkedThreadId: primaryThread,
    secondaryThreadId: secondaryThread,
    pressureApplied: actualPressure,
  };

  nextState = {
    ...nextState,
    localLoreMaster: {
      transcripts: [entry, ...lmState.transcripts].slice(0, 40),
      chroniclePlateSeeds: [
        `${state.name} (Tier ${gate.rankTier}): ${entry.divergenceSummary}`,
        ...lmState.chroniclePlateSeeds,
      ].slice(0, 20),
      lastConsultedYear: state.currentYear,
    },
    chronicle: [
      {
        id: makeMonotonicChronicleId('lore_or', state.currentYear, state.age, nextState.chronicle.length + 1),
        year: state.currentYear,
        age: state.age,
        type: 'milestone' as const,
        title: `${actualPressure?'Lore Master Directive':'Lore Master Projection'}: ${entry.divergenceSummary}`,
        body: entry.oracleReply,
      },
      ...nextState.chronicle,
    ].slice(0, 150),
  };

  return {
    state: nextState,
    success: true,
    advisoryOnly:actualPressure===0,
    entry,
    primaryThread,
    secondaryThread,
    message: actualPressure===0 ? `Advisory projection logged. No historical pressure applied.` : `Directive recorded: +${actualPressure}% actual pressure on ${primaryThread.replaceAll('_',' ')}.`,
  };
}

export function conductLocalLoreMasterHearing(
  state: CharacterState,
  catalog: GameCatalog,
  mode: LoreMasterHearingMode,
  speech: string
): {
  state: CharacterState;
  success: boolean;
  advisoryOnly?: boolean;
  yearlyInsightGranted?: boolean;
  message: string;
  entry?: LoreMasterTranscript;
} {
  const cleanSpeech = speech.trim();
  if (!cleanSpeech) {
    return {
      state,
      success: false,
      message: 'Deliver a statement or testimony before summoning the Council.',
    };
  }
  const access = checkLoreMasterHearingAccess(state, mode, catalog);
  if (!access.allowed) {
    return {
      state,
      success: false,
      message: access.reason ?? 'You do not yet meet the age, rank, or role requirements for this hearing.',
    };
  }

  const gate = getReactiveDivergenceGateSummary(state, catalog);
  const advisoryOnly = !gate.canSteerSectorThreads;

  const detected = detectDivergenceThreadsFromSpeech(cleanSpeech);
  const primaryThread: DivergenceThreadId = detected[0] ?? 'diplomatic_reform';
  const secondaryThread: DivergenceThreadId | null =
    detected.find((t) => t !== primaryThread) ?? null;

  const pressureApplied = advisoryOnly
    ? 6
    : mode === 'senate_floor' || mode === 'jedi_council'
      ? 12
      : 10;

  const before=ensureReactiveDivergenceState(state);
  const already=state.localLoreMaster?.transcripts?.some(t=>t.year===state.currentYear&&t.pressureApplied>0);
  const hypothetical=classifyLoreMasterIntent(cleanSpeech).intent==='what_if_inquiry';
  const regionalHearing=gate.canSteerRegionalThreads&&mode!=='divergence_oracle'&&mode!=='cantina_rumor';
  let nextState = already||hypothetical||(!regionalHearing&&advisoryOnly)||state.sandboxRules?.history==='fixed'?{...state,divergenceEngine:before}:recordDivergenceInput(
    state,{source:'lore_master',threadId:primaryThread,secondaryThreadId:secondaryThread,pressureDelta:pressureApplied,
      divergenceDelta:5,summary:`[${mode}] ${cleanSpeech}`},catalog);
  const actualPressure=Math.max(0,(ensureReactiveDivergenceState(nextState).threads.find(t=>t.id===primaryThread)?.progress??0)-(before.threads.find(t=>t.id===primaryThread)?.progress??0));

  const lmState = ensureLocalLoreMasterState(nextState);
  const yearlyInsightGranted = lmState.lastConsultedYear !== state.currentYear;

  const narration = buildLoreMasterOracleResponse(
    nextState,
    catalog,
    mode,
    cleanSpeech,
    primaryThread,
    secondaryThread
  );

  const entry: LoreMasterTranscript = {
    id: `lm_hr_${state.currentYear}_${lmState.transcripts.length + 1}`,
    year: state.currentYear,
    mode,
    prompt: cleanSpeech.slice(0, 260),
    speakerTitle: narration.speakerTitle,
    oracleReply: actualPressure===0?'Advisory record only. No historical pressure was applied. '+narration.oracleReply:narration.oracleReply,
    canonContext: narration.canonContext,
    divergenceSummary: narration.divergenceSummary,
    linkedThreadId: primaryThread,
    secondaryThreadId: secondaryThread,
    pressureApplied:actualPressure,
  };

  nextState = {
    ...nextState,
    stats: yearlyInsightGranted
      ? {
          ...nextState.stats,
          charisma: clamp(nextState.stats.charisma + (mode === 'senate_floor' ? 1 : 0), 0, 100),
          intellect: clamp(nextState.stats.intellect + (mode === 'jedi_council' ? 1 : 0), 0, 100),
          morale: clamp(nextState.stats.morale + 2, 0, 100),
        }
      : nextState.stats,
    localLoreMaster: {
      transcripts: [entry, ...lmState.transcripts].slice(0, 40),
      chroniclePlateSeeds: [
        `${narration.speakerTitle}: ${entry.divergenceSummary}`,
        ...lmState.chroniclePlateSeeds,
      ].slice(0, 20),
      lastConsultedYear: state.currentYear,
    },
    chronicle: [
      {
        id: makeMonotonicChronicleId('lore_hr', state.currentYear, state.age, nextState.chronicle.length + 1),
        year: state.currentYear,
        age: state.age,
        type: 'life' as const,
        title: `Holocron Hearing: ${narration.speakerTitle}`,
        body: entry.oracleReply,
      },
      ...nextState.chronicle,
    ].slice(0, 150),
  };

  const statSuffix = yearlyInsightGranted
    ? mode === 'senate_floor'
      ? ' (+1 CHA, +2 Morale annual insight)'
      : mode === 'jedi_council'
        ? ' (+1 INT, +2 Morale annual insight)'
        : ' (+2 Morale annual insight)'
    : ' (annual hearing stat insight already claimed this year)';

  return {
    state: nextState,
    success: true,
    advisoryOnly:actualPressure===0,
    yearlyInsightGranted,
    entry,
    message: actualPressure===0?'Hearing logged; no historical pressure changed'+statSuffix+'.':'Hearing registered actual pressure +'+actualPressure+'%'+statSuffix+'.',
  };
}

export function buildDivergenceNarrationScript(
  state: CharacterState,
  catalog: GameCatalog
): string {
  const era = catalog.eras.find((e) => e.id === state.eraId);
  const div = ensureReactiveDivergenceState(state);
  const gate = getReactiveDivergenceGateSummary(state, catalog);
  const forecast = getLoreMasterStrategicForecast(state, catalog);
  const topThreads = [...div.threads]
    .filter((t) => t.progress > 0)
    .sort((a, b) => b.progress - a.progress)
    .slice(0, 3);

  const threadLine =
    topThreads.length > 0
      ? topThreads.map((t) => `${t.label} at ${t.progress} percent`).join('; ')
      : 'all causal threads remain in delicate balance';

  const counterLine = ` Counter-pressure rises in ${forecast.counterThread.label}.`;
  const rippleLine =
    div.ripples.length > 0
      ? `Active historical forks include ${div.ripples.slice(0, 2).map((r) => r.title).join(' and ')}.`
      : 'No permanent historical fork has fractured yet, though tensions gather across the Outer Rim.';

  const orderLine = state.legacyInstitution
    ? ` Order chronicle anchored by ${state.legacyInstitution.name}.`
    : '';
  const nemesisLine = forecast.topNemesisName
    ? ` Shadow rival ${forecast.topNemesisName} watches every maneuver.`
    : '';

  return `Holocron Archive Log for ${state.name}, Age ${state.age}, Rank Tier ${gate.rankTier} (${gate.scopeLabel}), recorded during the ${era?.name ?? state.eraId}. Current timeline branch: ${div.timelineBranchTitle}, standing at ${div.divergenceIndex} percent canon divergence. Primary causal currents: ${threadLine}.${counterLine} ${rippleLine}${orderLine}${nemesisLine} Strategic recommendation: ${forecast.recommendedNextStep}`;
}

export function speakLocalHolocronNarration(
  script: string,
  onEnd?: () => void
): { supported: boolean; speaking: boolean } {
  if (
    typeof window === 'undefined' ||
    typeof window.speechSynthesis === 'undefined' ||
    typeof SpeechSynthesisUtterance === 'undefined'
  ) {
    return { supported: false, speaking: false };
  }
  try {
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(script);
    utterance.rate = 0.94;
    utterance.pitch = 0.92;
    if (onEnd) {
      utterance.onend = () => onEnd();
      utterance.onerror = () => onEnd();
    }
    window.speechSynthesis.speak(utterance);
    return { supported: true, speaking: true };
  } catch {
    return { supported: false, speaking: false };
  }
}

export function stopLocalHolocronNarration(): void {
  if (typeof window !== 'undefined' && typeof window.speechSynthesis !== 'undefined') {
    try {
      window.speechSynthesis.cancel();
    } catch {
      // ignore
    }
  }
}
