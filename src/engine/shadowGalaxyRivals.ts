import forgeUpgradesJson from '../data/forge_upgrades.json';
import { makeMonotonicChronicleId } from './chronicleIds';
import type {
  CharacterState,
  GameCatalog,
  HallOfFameEntry,
  ShadowGalaxyRivalState,
  ShadowRivalDossier,
  TacticalShowdownMode,
} from './types';

interface CuratedRivalJson {
  id: string;
  name: string;
  title: string;
  factionId: string;
  eraId: string;
  rankTier: number;
  specialty: TacticalShowdownMode;
  powerRating: number;
  taunt: string;
  bountyReward: number;
}

const CURATED_RIVALS: CuratedRivalJson[] = (
  forgeUpgradesJson as unknown as { curatedShadowRivals: CuratedRivalJson[] }
).curatedShadowRivals;

const FORBIDDEN_KEYS = new Set(['__proto__', 'constructor', 'prototype']);
const VALID_MODES: readonly TacticalShowdownMode[] = ['duel', 'senate', 'blockade', 'sabacc'];

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function inferSpecialty(factionId: string, title: string): TacticalShowdownMode {
  const lower = `${factionId} ${title}`.toLowerCase();
  if (/jedi|sith|darth|inquisitor|mandalor|knight|blade/.test(lower)) return 'duel';
  if (/senator|chancellor|moff|minister|archon|councilor/.test(lower)) return 'senate';
  if (/admiral|captain|pilot|fleet|commander|smuggler|blockade/.test(lower)) return 'blockade';
  return 'sabacc';
}

export function buildRivalsFromHallOfFame(entries: HallOfFameEntry[]): ShadowRivalDossier[] {
  return entries.slice(0, 6).map((e) => {
    const rankTier = clamp(Math.round(e.highestRankTier ?? 6), 1, 20);
    const powerRating = clamp(52 + rankTier * 2, 55, 94);
    const factionSlug = (e.factionName || 'independent')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '_')
      .replace(/^_|_$/g, '');
    const specialty = inferSpecialty(factionSlug, e.highestJobTitle || '');
    return {
      id: `hof_rival_${e.id}`,
      name: e.name,
      title: e.highestJobTitle || 'Galactic Legend',
      factionId: factionSlug || 'independent',
      eraId: e.eraId,
      rankTier,
      specialty,
      powerRating,
      taunt: `My chronicle shook ${e.eraName}. Let's see if your name lasts half as long.`,
      bountyReward: Math.round(12000 + rankTier * 1200),
      source: 'hall_of_legends',
      defeatedCount: 0,
    };
  });
}

export function ensureShadowGalaxyRivals(
  state: CharacterState,
  hallOfFameEntries: HallOfFameEntry[] = []
): ShadowGalaxyRivalState {
  const existing = state.shadowRivals;
  const byId = new Map<string, ShadowRivalDossier>();

  // 1. Seed curated legendary rivals
  for (const r of CURATED_RIVALS) {
    byId.set(r.id, {
      ...r,
      source: 'curated',
      defeatedCount: 0,
    });
  }

  // 2. Merge retired Hall of Legends characters as async Shadow Galaxy rivals (excluding self)
  for (const hofRival of buildRivalsFromHallOfFame(hallOfFameEntries)) {
    if (hofRival.name.toLowerCase() === state.name.toLowerCase()) continue;
    byId.set(hofRival.id, hofRival);
  }

  // 3. Preserve player's existing records (defeated counts, imported rivals, blood feuds)
  if (existing && Array.isArray(existing.rivals)) {
    for (const r of existing.rivals) {
      if (!r || typeof r.id !== 'string' || !r.id.trim()) continue;
      const base = byId.get(r.id);
      byId.set(r.id, {
        id: r.id,
        name: typeof r.name === 'string' && r.name.trim() ? r.name.slice(0, 60) : base?.name ?? 'Shadow Rival',
        title: typeof r.title === 'string' && r.title.trim() ? r.title.slice(0, 80) : base?.title ?? 'Rival Operative',
        factionId: typeof r.factionId === 'string' ? r.factionId : base?.factionId ?? 'black_sun',
        eraId: typeof r.eraId === 'string' ? r.eraId : base?.eraId ?? state.eraId,
        rankTier: clamp(Number.isFinite(r.rankTier) ? Math.round(r.rankTier) : 10, 1, 20),
        specialty: VALID_MODES.includes(r.specialty) ? r.specialty : 'duel',
        powerRating: clamp(Number.isFinite(r.powerRating) ? Math.round(r.powerRating) : 70, 45, 96),
        taunt: typeof r.taunt === 'string' && r.taunt.trim() ? r.taunt.slice(0, 160) : 'Meet me on the contested rim.',
        bountyReward: clamp(Number.isFinite(r.bountyReward) ? Math.round(r.bountyReward) : 18000, 5000, 75000),
        source: r.source === 'imported' || r.source === 'hall_of_legends' ? r.source : 'curated',
        defeatedCount: clamp(Number.isFinite(r.defeatedCount) ? Math.round(r.defeatedCount) : 0, 0, 99),
        bloodFeudGeneration:
          typeof r.bloodFeudGeneration === 'number' && Number.isFinite(r.bloodFeudGeneration)
            ? r.bloodFeudGeneration
            : undefined,
      });
    }
  }

  const rivals = Array.from(byId.values()).sort((a, b) => {
    const aFeud = a.bloodFeudGeneration ? 1 : 0;
    const bFeud = b.bloodFeudGeneration ? 1 : 0;
    if (aFeud !== bFeud) return bFeud - aFeud;
    if (a.source === 'imported' && b.source !== 'imported') return -1;
    if (b.source === 'imported' && a.source !== 'imported') return 1;
    if (a.eraId === state.eraId && b.eraId !== state.eraId) return -1;
    if (b.eraId === state.eraId && a.eraId !== state.eraId) return 1;
    return b.powerRating - a.powerRating;
  });

  const activeNemesisId =
    existing?.activeNemesisId && byId.has(existing.activeNemesisId)
      ? existing.activeNemesisId
      : rivals[0]?.id ?? null;

  return {
    rivals,
    activeNemesisId,
    totalRivalsDefeated:
      typeof existing?.totalRivalsDefeated === 'number' && Number.isFinite(existing.totalRivalsDefeated)
        ? Math.max(0, Math.round(existing.totalRivalsDefeated))
        : 0,
  };
}

export function exportCharacterAsShadowRivalCode(
  state: CharacterState,
  catalog: GameCatalog
): string {
  const currentJob = catalog.jobs.find((j) => j.id === state.currentJobId);
  const title = currentJob?.title ?? `Tier ${state.highestRankTier ?? 1} Legend`;
  const rankTier = clamp(Math.max(state.highestRankTier ?? 1, currentJob?.rankTier ?? 1), 1, 20);
  const avgStat = Math.round(
    (state.stats.combat + state.stats.intellect + state.stats.charisma) / 3
  );
  const payload = {
    v: 1,
    name: state.name.slice(0, 50),
    title: title.slice(0, 70),
    factionId: state.factionId,
    eraId: state.eraId,
    rankTier,
    specialty: inferSpecialty(state.factionId, title),
    powerRating: clamp(Math.round(avgStat * 0.65 + rankTier * 1.8), 52, 95),
    taunt: `House ${state.dynastyName ?? state.name} rules this corridor. Step aside or face me.`,
    bountyReward: Math.round(14000 + rankTier * 1400),
  };
  return `SW-RIVAL:${JSON.stringify(payload)}`;
}

export function importShadowRivalCode(
  state: CharacterState,
  rawCode: string,
  hallOfFameEntries: HallOfFameEntry[] = []
): { state: CharacterState; success: boolean; message: string; imported?: ShadowRivalDossier } {
  const trimmed = rawCode.trim();
  if (!trimmed || trimmed.length > 4000) {
    return {
      state,
      success: false,
      message: 'Paste a valid SW-RIVAL dossier code (under 4 KB).',
    };
  }
  const jsonPart = trimmed.startsWith('SW-RIVAL:') ? trimmed.slice('SW-RIVAL:'.length).trim() : trimmed;
  try {
    const parsed = JSON.parse(jsonPart, (key, value) =>
      FORBIDDEN_KEYS.has(key) ? undefined : value
    ) as Partial<ShadowRivalDossier>;
    if (!parsed || typeof parsed !== 'object' || typeof parsed.name !== 'string' || !parsed.name.trim()) {
      return { state, success: false, message: 'Rival dossier code is missing a valid name.' };
    }

    const baseState = ensureShadowGalaxyRivals(state, hallOfFameEntries);
    const id = `imp_${parsed.name.toLowerCase().replace(/[^a-z0-9]+/g, '_').slice(0, 24)}_${Date.now().toString(36)}`;
    const dossier: ShadowRivalDossier = {
      id,
      name: parsed.name.trim().slice(0, 55),
      title:
        typeof parsed.title === 'string' && parsed.title.trim()
          ? parsed.title.trim().slice(0, 75)
          : 'Shadow Galaxy Legend',
      factionId: typeof parsed.factionId === 'string' && parsed.factionId.trim() ? parsed.factionId.trim() : 'black_sun',
      eraId: typeof parsed.eraId === 'string' && parsed.eraId.trim() ? parsed.eraId.trim() : state.eraId,
      rankTier: clamp(typeof parsed.rankTier === 'number' && Number.isFinite(parsed.rankTier) ? Math.round(parsed.rankTier) : 12, 1, 20),
      specialty: parsed.specialty && VALID_MODES.includes(parsed.specialty) ? parsed.specialty : 'duel',
      powerRating: clamp(typeof parsed.powerRating === 'number' && Number.isFinite(parsed.powerRating) ? Math.round(parsed.powerRating) : 76, 50, 95),
      taunt:
        typeof parsed.taunt === 'string' && parsed.taunt.trim()
          ? parsed.taunt.trim().slice(0, 150)
          : 'Imported across the Shadow Galaxy to test your dynasty.',
      bountyReward: clamp(typeof parsed.bountyReward === 'number' && Number.isFinite(parsed.bountyReward) ? Math.round(parsed.bountyReward) : 24000, 6000, 70000),
      source: 'imported',
      defeatedCount: 0,
    };

    const nextRivals = [dossier, ...baseState.rivals].slice(0, 24);
    const nextState: CharacterState = {
      ...state,
      shadowRivals: {
        ...baseState,
        rivals: nextRivals,
        activeNemesisId: dossier.id,
      },
      chronicle: [
        {
          id: makeMonotonicChronicleId('sr_imp', state.currentYear, state.age, state.chronicle.length + 1),
          year: state.currentYear,
          age: state.age,
          type: 'faction' as const,
          title: `Shadow Rival Entered Sector: ${dossier.name}`,
          body: `${dossier.name} (${dossier.title}) arrived in the Shadow Galaxy roster as your active nemesis (${dossier.specialty.toUpperCase()} specialist, Power ${dossier.powerRating}).`,
        },
        ...state.chronicle,
      ].slice(0, 120),
    };

    return {
      state: nextState,
      success: true,
      imported: dossier,
      message: `Imported ${dossier.name} (${dossier.title}) into your Shadow Galaxy Rivals!`,
    };
  } catch {
    return {
      state,
      success: false,
      message: 'Could not decode rival dossier code. Copy the full SW-RIVAL:... string.',
    };
  }
}

export function recordShadowRivalShowdownResult(
  state: CharacterState,
  rivalId: string,
  won: boolean,
  hallOfFameEntries: HallOfFameEntry[] = []
): CharacterState {
  const base = ensureShadowGalaxyRivals(state, hallOfFameEntries);
  const nextRivals = base.rivals.map((r) => {
    if (r.id !== rivalId) return r;
    return {
      ...r,
      defeatedCount: won ? r.defeatedCount + 1 : r.defeatedCount,
      powerRating: won ? clamp(r.powerRating + 2, 50, 96) : r.powerRating,
      bloodFeudGeneration: won ? r.bloodFeudGeneration : (state.generation ?? 1),
    };
  });

  return {
    ...state,
    shadowRivals: {
      rivals: nextRivals,
      activeNemesisId: rivalId,
      totalRivalsDefeated: base.totalRivalsDefeated + (won ? 1 : 0),
    },
  };
}

export function inheritShadowRivalsForHeir(
  parentState: CharacterState
): ShadowGalaxyRivalState | undefined {
  if (!parentState.shadowRivals) return undefined;
  const activeId = parentState.shadowRivals.activeNemesisId;
  return {
    ...parentState.shadowRivals,
    rivals: parentState.shadowRivals.rivals.map((r) => ({
      ...r,
      bloodFeudGeneration:
        r.id === activeId && r.defeatedCount === 0
          ? parentState.generation ?? 1
          : r.bloodFeudGeneration,
    })),
  };
}
