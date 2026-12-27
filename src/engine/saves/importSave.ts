import type { CharacterState } from '../types';
import { sanitizeApStateForLoad } from '../actionPoints';

const MAX_IMPORT_JSON_CHARS = 2_000_000;
export const FORBIDDEN_IMPORT_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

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
    const candidate =
      parsed && parsed.format === 'galactic-chronicle-save' && parsed.state
        ? parsed.state
        : (parsed as CharacterState);
    if (
      !candidate ||
      typeof candidate !== 'object' ||
      Array.isArray(candidate) ||
      typeof candidate.name !== 'string' ||
      !candidate.name.trim() ||
      typeof candidate.eraId !== 'string' ||
      !candidate.eraId.trim() ||
      typeof candidate.age !== 'number' ||
      !Number.isFinite(candidate.age) ||
      candidate.age < 0 ||
      !candidate.stats ||
      typeof candidate.stats !== 'object' ||
      Array.isArray(candidate.stats)
    ) {
      return {
        success: false,
        state: null,
        error: 'Invalid save format: missing required character fields.',
      };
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
          sanitizedFactionRep[k] = Math.max(-100, Math.min(100, Math.round(v)));
        }
      }
    }

    const sanitized: CharacterState = {
      ...candidate,
      age: Math.max(0, Math.min(200, Math.floor(candidate.age))),
      currentYear:
        typeof candidate.currentYear === 'number' && Number.isFinite(candidate.currentYear)
          ? Math.round(candidate.currentYear)
          : 0,
      credits:
        typeof candidate.credits === 'number' && Number.isFinite(candidate.credits)
          ? Math.max(-1_000_000_000, Math.min(1_000_000_000, Math.round(candidate.credits)))
          : 0,
      galactic_heat: clampStat(candidate.galactic_heat, 0, 0, 100),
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
      ...sanitizeApStateForLoad({
        ...candidate,
        age: Math.max(0, Math.min(200, Math.floor(candidate.age))),
      }),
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
