import {validChildMortality} from '../childMortality';
import { readReplayRun } from '../replay/model';
import type { CharacterState, EventData, JobData } from '../types';
import { SAVE_SCHEMA_VERSION } from '../enginePrimitives';
import eras from '../../data/eras.json';
import { sanitizeApStateForLoad } from '../actionPoints';

const MAX_IMPORT_JSON_CHARS = 2_000_000;
export const SINGLE_SAVE_SCHEMA_VERSION = 1;
// All money receipts reconcile to cents. Preserve any finite authored amount
// inside that representable range, including negative and fractional balances.
const MAX_PORTABLE_CREDITS = Number.MAX_SAFE_INTEGER / 100;
const LEGACY_AGE_FLOOR = 200; // Older human/alien saves could survive beyond species data.
const MAX_AUTHORED_LIFESPAN_OVERRIDE = 500;
export const FORBIDDEN_IMPORT_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

const record = (value: unknown): value is Record<string, unknown> =>
  Boolean(value) && typeof value === 'object' && !Array.isArray(value);
const string = (value: unknown): value is string => typeof value === 'string' && value.trim().length > 0;
const finite = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value);
const numericRecord = (value: unknown) => record(value) && Object.values(value).every(finite);
const stringArray = (value: unknown): value is string[] => Array.isArray(value) && value.every(string);
const optionalNumbers = (value: Record<string, unknown>, keys: string[]) =>
  keys.every(key => value[key] == null || finite(value[key]));
const optionalStrings = (value: Record<string, unknown>, keys: string[]) =>
  keys.every(key => value[key] == null || typeof value[key] === 'string');
const optionalBooleans = (value: Record<string, unknown>, keys: string[]) =>
  keys.every(key => value[key] == null || typeof value[key] === 'boolean');
const knownEraIds = new Set(eras.map(era => era.id));
const speciesAgeBounds = new Map<string,number>();
for(const era of eras)for(const sp of era.speciesPool??[])speciesAgeBounds.set(sp.id,Math.max(speciesAgeBounds.get(sp.id)??0,sp.lifespanMax));
const portableCredits=(value:unknown):value is number=>finite(value)&&Math.abs(value)<=MAX_PORTABLE_CREDITS;
function invalidAgeOrLifespan(value:Record<string,unknown>):string|null {
  if(!Number.isSafeInteger(value.age)||Number(value.age)<0||Number(value.age)>=Number.MAX_SAFE_INTEGER)return 'invalid character age';
  if(!Number.isSafeInteger(value.lifespanMin)||!Number.isSafeInteger(value.lifespanMax)||Number(value.lifespanMin)<1||Number(value.lifespanMax)<Number(value.lifespanMin)||Number(value.lifespanMax)>=Number.MAX_SAFE_INTEGER)return 'invalid lifespan';
  const rules=record(value.sandboxRules)?value.sandboxRules:undefined;
  if(rules?.childMortality!=null&&!validChildMortality(rules.childMortality))return 'invalid child mortality setting';
  if(rules&&(!optionalBooleans(rules,['noAgeLimit','extraLives','ironman'])||(rules.lifespan!=null&&(!Number.isSafeInteger(rules.lifespan)||Number(rules.lifespan)<0||Number(rules.lifespan)>=Number.MAX_SAFE_INTEGER))))return 'invalid longevity rules';
  const unlimited=rules?.noAgeLimit===true,extraLives=rules?.extraLives===true&&rules?.ironman!==true;
  const speciesMax=typeof value.speciesId==='string'?speciesAgeBounds.get(value.speciesId)??0:0;
  // Historical saved lifespan overrides up to the game's supported 500 years
  // remain legitimate even if an old save omitted the original setup selection.
  const explicitLimit=typeof rules?.lifespan==='number'?rules.lifespan:0;
  if(!unlimited&&!extraLives&&Number(value.lifespanMax)>Math.max(speciesMax,MAX_AUTHORED_LIFESPAN_OVERRIDE,explicitLimit))return 'invalid lifespan limit';
  if(!unlimited&&Number(value.age)>Math.max(LEGACY_AGE_FLOOR,speciesMax,Number(value.lifespanMax)))return 'character age exceeds supported lifespan';
  return null;
}

/** Imported timeline-local jobs feed the ordinary career catalog and annual rates. */
function isSavedJobData(value: unknown): value is JobData {
  if (!record(value) || !string(value.id) || !string(value.title) || !string(value.rankLabel) ||
      typeof value.description !== 'string' || !stringArray(value.era) || !value.era.length ||
      !value.era.every(id => knownEraIds.has(id)) || !string(value.faction) ||
      !finite(value.rankTier) || !Number.isInteger(value.rankTier) || value.rankTier < 1 || value.rankTier > 20 ||
      !finite(value.salary) || value.salary < 0 || !numericRecord(value.annualStatGrowth)) return false;
  const requirements = value.requirements;
  if (!record(requirements) || !finite(requirements.minAge) || requirements.minAge < 0 ||
      !numericRecord(requirements.minStats) || !record(requirements.force) ||
      typeof requirements.force.requiredSensitive !== 'boolean' ||
      !optionalNumbers(requirements, ['min_age','minFactionRep','reputation']) ||
      !optionalNumbers(requirements.force,['minForceLevel']) ||
      !optionalStrings(requirements,['originId','education']) ||
      !optionalBooleans(requirements,['force_sensitivity']) ||
      (requirements.species != null && !stringArray(requirements.species)) ||
      (requirements.planetIds != null && !stringArray(requirements.planetIds)) ||
      (requirements.force.allowedAlignment != null && (!stringArray(requirements.force.allowedAlignment) ||
        !requirements.force.allowedAlignment.every(x=>['light','neutral','dark'].includes(x))))) return false;
  const promotion = value.promotionPath;
  if (!record(promotion) || (promotion.nextJobId !== null && !string(promotion.nextJobId)) ||
      !finite(promotion.yearsRequired) || promotion.yearsRequired < 0 ||
      !optionalNumbers(promotion,['minFactionRep','minForceLevel']) ||
      (promotion.branchJobIds != null && !stringArray(promotion.branchJobIds)) ||
      (promotion.minPerformanceStats != null && !numericRecord(promotion.minPerformanceStats))) return false;
  const risk = value.riskLevel;
  if (!record(risk) || !['low','moderate','high','extreme'].includes(String(risk.level)) ||
      typeof risk.notes !== 'string' || !finite(risk.annualInjuryChance) || risk.annualInjuryChance < 0 || risk.annualInjuryChance > 1 ||
      !finite(risk.annualFatalityChance) || risk.annualFatalityChance < 0 || risk.annualFatalityChance > 1) return false;
  if (value.civilianInstitution != null && (!record(value.civilianInstitution) ||
      !string(value.civilianInstitution.lineId) || !string(value.civilianInstitution.employerName) ||
      !string(value.civilianInstitution.specialty) || !string(value.civilianInstitution.category))) return false;
  return optionalStrings(value,['serviceGroup','promotion_path']) &&
      optionalNumbers(value,['risk_level']) && (value.promotion_paths == null || stringArray(value.promotion_paths));
}

function isSavedAlternateEra(value: unknown): boolean {
  if (!record(value) || !['id','baseEraId','name','shortName','founderName','founderTitle','rulingFactionId','summary','loreTradition','crisisVector'].every(key=>string(value[key])) ||
      !knownEraIds.has(String(value.baseEraId)) || !finite(value.divergedYear) ||
      !finite(value.salaryMultiplier) || value.salaryMultiplier <= 0 ||
      !finite(value.livingCostModifier) || value.livingCostModifier <= 0 ||
      !['peacetime_golden_age','cold_war_standoff','total_galactic_war'].includes(String(value.wartimeIntensity)) ||
      !Array.isArray(value.proceduralJobs) || !value.proceduralJobs.every(isSavedJobData) ||
      !Array.isArray(value.proceduralEvents) || !value.proceduralEvents.every(isSavedEventData) ||
      !Array.isArray(value.proceduralMilestones) || !value.proceduralMilestones.every(m=>record(m) &&
        finite(m.year) && string(m.title) && typeof m.description === 'string' &&
        optionalNumbers(m,['moraleDelta']) && (m.factionRepShift == null || numericRecord(m.factionRepShift)))) return false;
  return new Set(value.proceduralJobs.map(j=>j.id)).size === value.proceduralJobs.length &&
    new Set(value.proceduralEvents.map(e=>e.id)).size === value.proceduralEvents.length;
}

/** Saved generated events can outlive their in-memory generation registry. */
export function isSavedEventData(value: unknown): value is EventData {
  if (!record(value) || !string(value.id) || !string(value.title) || typeof value.prompt !== 'string' ||
      typeof value.category !== 'string' || !['galactic','career','force','personal','underworld','faction','politics'].includes(value.category) ||
      !finite(value.weight) || !Array.isArray(value.choices) || !value.choices.length) return false;
  const outcome = (x: unknown) => record(x) && typeof x.text === 'string' &&
    (x.stat_changes == null || numericRecord(x.stat_changes)) && (x.reputation_delta == null || numericRecord(x.reputation_delta)) &&
    optionalNumbers(x,['credits_delta','death_chance','force_alignment_delta','jail_years','corruption_delta','heat_delta',
      'stability_delta','hegemony_delta','rival_seize_planets','rival_power_shift','min_force_level','parent_affinity_delta']) &&
    optionalStrings(x,['grant_faction','move_to_planet_id','assign_job_id']) &&
    optionalBooleans(x,['fire_from_job','impeach_or_demote','repeal_newest_decree']);
  const effects = (x: unknown) => record(x) &&
    optionalNumbers(x,['health','morale','intellect','combat','charisma','credits','forceLevel','forceAlignment','fatalChance']) &&
    optionalBooleans(x,['loseJob']) && optionalStrings(x,['defectToFaction']) &&
    (x.factionRep == null || numericRecord(x.factionRep)) &&
    (x.addRelationship == null || (record(x.addRelationship) && string(x.addRelationship.name) &&
      string(x.addRelationship.role) && string(x.addRelationship.species) && finite(x.addRelationship.affinity)));
  const requirements = (x: unknown) => record(x) &&
    optionalNumbers(x,['minAge','minCredits','minRankTier','minLoreStudied']) &&
    optionalBooleans(x,['requiresForceSensitive']) && optionalStrings(x,['requiresLoreCategory']) &&
    (x.minStats == null || numericRecord(x.minStats));
  const ids = new Set<string>();
  for (const choice of value.choices) {
    if (!record(choice) || !string(choice.id) || !string(choice.label) || ids.has(choice.id) ||
        (choice.success_outcome != null && !outcome(choice.success_outcome)) ||
        (choice.fail_outcome != null && !outcome(choice.fail_outcome)) ||
        (choice.effects != null && !effects(choice.effects)) ||
        (choice.requirements != null && !requirements(choice.requirements)) ||
        (choice.stat_check != null && (!record(choice.stat_check) || !['intelligence','intellect','combat','charisma','health','forceLevel'].includes(String(choice.stat_check.stat)) || !finite(choice.stat_check.threshold)))) return false;
    ids.add(choice.id);
  }
  for (const key of ['eras','factions','jobIds','required_factions','required_jobs']) {
    const values = value[key];
    if (values != null && (!Array.isArray(values) || !values.every(string))) return false;
  }
  return optionalNumbers(value,['min_age','max_age','minAge','maxAge']) &&
    optionalBooleans(value,['force_sensitive_only','requiresForceSensitive','unique']);
}

/**
 * Older generated QBN storylets copied their scalar standing delta into an
 * EventChoice (which requires a per-faction record). Repair only that known
 * authored legacy shape; the ordinary event validator still rejects other
 * malformed fields and non-finite values.
 */
export function repairLegacyStoryletSave<T>(value:T):T {
  if(!record(value)||!string(value.factionId)||FORBIDDEN_IMPORT_KEYS.has(value.factionId))return value;
  const event=value.pendingProceduralEvent;
  if(!record(event)||!string(event.id)||!event.id.startsWith('story_')||!record(event.narrativeMeta)||
     !['qbn_storylet','memory_callback','scar_callback','legend_cameo','delayed_ripple'].includes(String(event.narrativeMeta.sourceKind))||
     !Array.isArray(event.choices))return value;
  let changed=false;
  const choices=event.choices.map(choice=>{
    if(!record(choice)||!record(choice.effects)||!finite(choice.effects.factionRep))return choice;
    changed=true;
    return {...choice,effects:{...choice.effects,factionRep:{[value.factionId as string]:choice.effects.factionRep}}};
  });
  return changed?{...value,pendingProceduralEvent:{...event,choices}} as T:value;
}

/** Validate types before migration; optional legacy fields may be absent. */
export function invalidSaveShape(value: unknown): string | null {
  if (!record(value) || !string(value.name) || !string(value.eraId) || !string(value.id) || !string(value.speciesId) || !string(value.speciesName) || !string(value.factionId) || typeof value.alive!=='boolean' || !record(value.stats) || !['health','morale','intellect','combat','charisma'].every(k=>finite((value.stats as Record<string,unknown>)[k]))) return 'missing required character fields';
  if (!knownEraIds.has(value.eraId)) return 'unknown base era';
  if (value.version !== undefined && value.version !== 2 && value.version !== SAVE_SCHEMA_VERSION) return 'unsupported save version';
  const ageError=invalidAgeOrLifespan(value);if(ageError)return ageError;
  if(!Number.isSafeInteger(value.currentYear)||Math.abs(Number(value.currentYear))>=Number.MAX_SAFE_INTEGER)return 'invalid currentYear';
  if(!portableCredits(value.credits)||(value.peakCredits!=null&&!portableCredits(value.peakCredits)))return 'invalid or unrepresentable credit balance';
  if(value.replay!==undefined&&!readReplayRun(value.replay,value as unknown as CharacterState))return 'invalid replay metadata';
  for (const key of ['id','speciesId','speciesName','homeworld','birthPlanetId','currentPlanetId','factionId','currentJobId','pendingEventId','pendingTransitionId','pendingCareerMilestoneId']) {
    if (value[key] != null && !string(value[key])) return 'invalid ' + key;
  }
  for (const key of ['alive','forceSensitive']) {
    if (value[key] != null && typeof value[key] !== 'boolean') return 'invalid ' + key;
  }
  for (const key of ['currentYear','lifespanMin','lifespanMax','yearsInCurrentJob','peakCredits','galactic_heat','forceLevel','forceAlignment']) {
    if (value[key] != null && !finite(value[key])) return 'invalid ' + key;
  }
  for (const key of ['ownedAssetIds','triggeredUniqueEvents','triggeredMilestones','triggeredTransitions','ownedStarshipIds','learnedForcePowerIds']) {
    const values = value[key];
    if (values != null && (!Array.isArray(values) || !values.every(v => typeof v === 'string'))) return 'invalid ' + key;
  }
  if (value.careerHistory != null && (!Array.isArray(value.careerHistory) ||
      !value.careerHistory.every(row => record(row) && string(row.jobId)))) return 'invalid careerHistory';
  if (value.pendingProceduralEvent != null && !isSavedEventData(value.pendingProceduralEvent)) return 'invalid pendingProceduralEvent';
  if (value.galacticState != null) {
    if (!record(value.galacticState)) return 'invalid galacticState';
    const alternate = value.galacticState.activeAlternateEra;
    if (alternate != null && !isSavedAlternateEra(alternate)) return 'invalid alternate-era content';
  }
  return null;
}

export function parseImportedSaveJson(rawJson: string): {
  success: boolean;
  state: CharacterState | null;
  error: string | null;
} {
  try {
    const trimmed = rawJson.trim();
    if (!trimmed) {
      return { success: false, state: null, error: 'Paste or select a valid Galactic Chronicle JSON save.' };
    }
    if (trimmed.length > MAX_IMPORT_JSON_CHARS) {
      return {
        success: false,
        state: null,
        error: 'Save file exceeds the maximum supported size (2 MB).',
      };
    }
    const parsed = JSON.parse(trimmed, (key, value) =>
      FORBIDDEN_IMPORT_KEYS.has(key) ? undefined : value
    ) as { format?: string; state?: CharacterState } & Partial<CharacterState>;
    if(record(parsed)&&('format' in parsed||'schemaVersion' in parsed||'state' in parsed)){
      if(parsed.format!=='galactic-chronicle-save'||!record(parsed.state))return {success:false,state:null,error:'Unsupported or incomplete single-life save envelope.'};
      const envelope=parsed as {schemaVersion?:unknown};
      if(envelope.schemaVersion!==undefined&&envelope.schemaVersion!==SINGLE_SAVE_SCHEMA_VERSION)return {success:false,state:null,error:'Unsupported single-life save schema version.'};
    }
    const candidate = repairLegacyStoryletSave(
      parsed && parsed.format === 'galactic-chronicle-save' && parsed.state
        ? parsed.state
        : (parsed as CharacterState));
    const invalid = invalidSaveShape(candidate);
    if (invalid) {
      return { success: false, state: null, error: 'Invalid save format: ' + invalid + '.' };
    }
    const clampStat = (val: unknown, fallback = 50, min = 0, max = 100): number => {
      if (typeof val !== 'number' || !Number.isFinite(val)) return fallback;
      return Math.max(min, Math.min(max, Math.round(val)));
    };
    const rawStats = candidate.stats as unknown as Record<string, unknown>;
    const sanitizedFactionRep: Record<string, number> = {};
    if (candidate.factionRep && typeof candidate.factionRep === 'object' && !Array.isArray(candidate.factionRep)) {
      for (const [k, v] of Object.entries(candidate.factionRep)) {
        if (typeof v === 'number' && Number.isFinite(v)) {
          sanitizedFactionRep[k] = Math.max(-100, Math.min(100, v));
        }
      }
    }

    const sanitized: CharacterState = {
      ...candidate,
      // Already validated lawful values: do not truncate identity, history or money.
      age: candidate.age,
      currentYear: candidate.currentYear,
      credits: candidate.credits,
      galactic_heat: finite(candidate.galactic_heat)?Math.max(0,Math.min(100,candidate.galactic_heat)):0,
      forceLevel: clampStat(candidate.forceLevel, 0, 0, 100),
      forceAlignment: clampStat(candidate.forceAlignment, 0, -100, 100),
      stats: {
        health: clampStat(rawStats.health, 75, 0, 100),
        morale: clampStat(rawStats.morale, 65, 0, 100),
        intellect: clampStat(rawStats.intellect, 50, 0, 100),
        combat: clampStat(rawStats.combat, 40, 0, 100),
        charisma: clampStat(rawStats.charisma, 50, 0, 100),
      },
      factionRep: sanitizedFactionRep,
      ...sanitizeApStateForLoad(candidate),
      chronicle: Array.isArray(candidate.chronicle)
        ? candidate.chronicle.filter((c) => c && typeof c === 'object' && typeof c.title === 'string' && typeof c.body === 'string')
        : [],
      canonDivergences: Array.isArray(candidate.canonDivergences)
        ? candidate.canonDivergences.filter((d) => d && typeof d.flashpointId === 'string')
        : undefined,
      starshipDeckModules: Array.isArray(candidate.starshipDeckModules)
        ? candidate.starshipDeckModules.filter((m) => typeof m === 'string')
        : undefined,
      livingCompanions:
        candidate.livingCompanions && typeof candidate.livingCompanions === 'object' && Array.isArray(candidate.livingCompanions.roster)
          ? candidate.livingCompanions
          : undefined,
      galacticMarket:
        candidate.galacticMarket && typeof candidate.galacticMarket === 'object' && candidate.galacticMarket.cargo && typeof candidate.galacticMarket.cargo === 'object'
          ? candidate.galacticMarket
          : undefined,
      shadowRivals:
        candidate.shadowRivals && typeof candidate.shadowRivals === 'object' && Array.isArray(candidate.shadowRivals.rivals)
          ? candidate.shadowRivals
          : undefined,
      tacticalShowdownStats:
        candidate.tacticalShowdownStats && typeof candidate.tacticalShowdownStats === 'object'
          ? candidate.tacticalShowdownStats
          : undefined,
      divergenceEngine:
        candidate.divergenceEngine && typeof candidate.divergenceEngine === 'object' && Array.isArray(candidate.divergenceEngine.threads)
          ? candidate.divergenceEngine
          : undefined,
      localLoreMaster:
        candidate.localLoreMaster && typeof candidate.localLoreMaster === 'object'
          ? candidate.localLoreMaster
          : undefined,
      legacyInstitution:
        candidate.legacyInstitution && typeof candidate.legacyInstitution === 'object' && typeof candidate.legacyInstitution.name === 'string'
          ? candidate.legacyInstitution
          : undefined,
      ancestralEchoes:
        candidate.ancestralEchoes && typeof candidate.ancestralEchoes === 'object' && Array.isArray(candidate.ancestralEchoes.echoes)
          ? candidate.ancestralEchoes
          : undefined,
      shipInterior:
        candidate.shipInterior && typeof candidate.shipInterior === 'object'
          ? candidate.shipInterior
          : undefined,
      everydayExpanded:
        candidate.everydayExpanded && typeof candidate.everydayExpanded === 'object'
          ? candidate.everydayExpanded
          : undefined,
      skillEncounterStats:
        candidate.skillEncounterStats && typeof candidate.skillEncounterStats === 'object'
          ? candidate.skillEncounterStats
          : undefined,
      worldStory:
        candidate.worldStory && typeof candidate.worldStory === 'object'
          ? candidate.worldStory
          : undefined,
      deepLife:
        candidate.deepLife && typeof candidate.deepLife === 'object'
          ? candidate.deepLife
          : undefined,
      sandboxRules:
        candidate.sandboxRules && typeof candidate.sandboxRules === 'object'
          ? candidate.sandboxRules
          : undefined,
      activeScenario:
        candidate.activeScenario && typeof candidate.activeScenario === 'object'
          ? candidate.activeScenario
          : null,
      npcMemoryLedger: Array.isArray(candidate.npcMemoryLedger)
        ? candidate.npcMemoryLedger.filter((m) => m && typeof m.id === 'string' && typeof m.npcName === 'string')
        : undefined,
    };
    return { success: true, state: sanitized, error: null };
  } catch {
    return { success: false, state: null, error: 'Could not parse JSON. Verify the save file is intact.' };
  }
}
