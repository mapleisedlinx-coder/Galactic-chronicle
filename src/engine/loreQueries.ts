import type {
  CharacterState,
  ChronicleEntry,
  EventData,
  GameCatalog,
  LoreCategory,
  LoreEntry,
} from './types';

export function getAllLoreEntries(catalog: GameCatalog): LoreEntry[] {
  return catalog.lore ?? [];
}

export function getLoreForEra(eraId: string, catalog: GameCatalog): LoreEntry[] {
  return getAllLoreEntries(catalog).filter((entry) => entry.eraIds?.includes(eraId));
}

export function getLoreForFaction(factionId: string, catalog: GameCatalog): LoreEntry[] {
  return getAllLoreEntries(catalog).filter((entry) => entry.factionIds?.includes(factionId));
}

export function getLoreForPlanet(planetId: string, catalog: GameCatalog): LoreEntry[] {
  return getAllLoreEntries(catalog)
    .filter((entry) => entry.planetIds?.includes(planetId))
    .sort((a, b) => {
      // Dedicated planetary dossier first, then battles/legends, then era/faction context
      const rank = (cat: LoreCategory): number =>
        cat === 'worlds' ? 0 : cat === 'battles_legends' ? 1 : cat === 'eras' ? 2 : 3;
      return rank(a.category) - rank(b.category);
    });
}

export function getLoreForSpecies(speciesId: string, catalog: GameCatalog): LoreEntry[] {
  const normalized = speciesId.trim().toLowerCase();
  return getAllLoreEntries(catalog).filter((entry) =>
    entry.speciesIds?.some((sid) => sid.toLowerCase() === normalized)
  );
}

export function isLoreRelevantToCharacter(entry: LoreEntry, state: CharacterState): boolean {
  if (entry.category === 'eras') {
    return Boolean(entry.eraIds?.includes(state.eraId));
  }
  if (entry.eraIds?.includes(state.eraId)) return true;
  if (entry.factionIds?.includes(state.factionId)) return true;
  if (entry.planetIds?.includes(state.currentPlanetId)) return true;
  if (entry.speciesIds?.includes(state.speciesId)) return true;
  if (state.forceSensitive && entry.category === 'force_traditions') return true;
  if (
    (state.criminalRecord > 0 || (state.crimeNotoriety ?? 0) > 0 || Boolean(state.prison)) &&
    entry.category === 'underworld'
  ) {
    return true;
  }
  return false;
}

export function getRelevantLoreEntries(state: CharacterState, catalog: GameCatalog): LoreEntry[] {
  const procLore = state.galacticState?.proceduralLoreLog ?? [];
  const entries = getAllLoreEntries(catalog);
  const scored = entries
    .map((entry) => {
      let score = 0;
      if (entry.category === 'eras') {
        if (entry.eraIds?.includes(state.eraId)) score += 6;
        return { entry, score };
      }
      if (entry.eraIds?.includes(state.eraId)) score += 4;
      if (entry.factionIds?.includes(state.factionId)) score += 3;
      if (entry.planetIds?.includes(state.currentPlanetId)) score += entry.category === 'worlds' ? 5 : 3;
      if (entry.speciesIds?.includes(state.speciesId)) score += 4;
      if (entry.category === 'battles_legends' && entry.eraIds?.includes(state.eraId)) score += 2;
      if (state.forceSensitive && entry.category === 'force_traditions') score += 2;
      if (
        (state.criminalRecord > 0 || (state.crimeNotoriety ?? 0) > 0 || Boolean(state.prison)) &&
        entry.category === 'underworld'
      ) {
        score += 2;
      }
      return { entry, score };
    })
    .filter((item) => item.score > 0)
    .sort((a, b) => b.score - a.score);
  return [...procLore, ...scored.map((item) => item.entry)];
}

/**
 * Matches a triggered story EventData to the single most relevant Canon/Legends archive entry
 * using deterministic metadata and keyword scoring (never random fluff).
 */
export function getLoreForEvent(
  event: EventData,
  state: CharacterState,
  catalog: GameCatalog
): LoreEntry | null {
  const procLore = state.galacticState?.proceduralLoreLog ?? [];
  const entries = [...procLore, ...getAllLoreEntries(catalog)];
  if (entries.length === 0) return null;

  const haystack = `${event.title} ${event.prompt} ${event.category}`.toLowerCase();
  const cat = event.category.toLowerCase();

  let best: LoreEntry | null = null;
  let bestScore = 0;

  for (const entry of entries) {
    let score = 0;

    // Keyword & tag resonance with event title/prompt
    const tags = entry.tags ?? [];
    for (const tag of tags) {
      if (tag.length >= 3 && haystack.includes(tag.toLowerCase())) {
        score += 6;
      }
    }
    for (const fig of entry.keyFigures) {
      const token = fig.split(' ')[0]?.toLowerCase() ?? '';
      if (token.length >= 4 && haystack.includes(token)) {
        score += 4;
      }
    }
    for (const pid of entry.planetIds ?? []) {
      const pName = pid.replace(/_/g, ' ');
      if (pName.length >= 4 && haystack.includes(pName)) {
        score += 7;
      }
    }

    // Category alignment
    if (cat === 'force' && (entry.category === 'force_traditions' || entry.category === 'factions')) score += 7;
    if ((cat === 'crime' || cat === 'underworld') && entry.category === 'underworld') score += 6;
    if (cat === 'faction' && (entry.category === 'factions' || entry.category === 'battles_legends')) score += 5;
    if (cat === 'war' && entry.category === 'battles_legends') score += 6;
    if (cat === 'career' && (entry.category === 'galactic_society' || entry.category === 'species_tech')) score += 3;
    if (cat === 'galactic' && (entry.category === 'eras' || entry.category === 'battles_legends')) score += 6;

    // Active character context & era consistency
    const hasEraList = Array.isArray(entry.eraIds) && entry.eraIds.length > 0;
    const matchesCurrentEra = hasEraList && entry.eraIds!.includes(state.eraId);
    if (matchesCurrentEra) {
      score += 6;
    } else if (
      hasEraList &&
      (entry.category === 'eras' || entry.category === 'battles_legends')
    ) {
      // Avoid matching an anachronistic battle or era dossier from millennia away unless directly titled
      score -= 12;
    }
    if (entry.planetIds?.includes(state.currentPlanetId)) score += 2;
    if (entry.factionIds?.includes(state.factionId)) score += 3;
    if (entry.speciesIds?.includes(state.speciesId)) score += 1;

    if (score > bestScore) {
      bestScore = score;
      best = entry;
    }
  }

  return bestScore >= 4 ? best : getRelevantLoreEntries(state, catalog)[0] ?? entries[0] ?? null;
}

// Catalog entries are immutable. Reuse their search terms across feed rows and turns.
const loreTerms = new WeakMap<LoreEntry, [string, number][]>();
function getLoreTerms(entry: LoreEntry): [string, number][] {
  const cached = loreTerms.get(entry);
  if (cached) return cached;
  const terms: [string, number][] = [];
  for (const tag of entry.tags ?? []) if (tag.length >= 4) terms.push([tag.toLowerCase(), 6]);
  for (const pid of entry.planetIds ?? []) if (pid.length >= 4) terms.push([pid.replace(/_/g, ' '), 6]);
  for (const fig of entry.keyFigures) if (fig.length >= 5) terms.push([fig.toLowerCase(), 7]);
  for (const word of entry.title.toLowerCase().split(/[^a-z0-9']+/)) {
    if (word.length >= 5 && !['galactic', 'order', 'empire', 'republic', 'battle', 'siege'].includes(word)) {
      terms.push([word, 4]);
    }
  }
  loreTerms.set(entry, terms);
  return terms;
}

/**
 * Finds the best matching archive entry for a Life Chronicle entry (milestones, faction shifts,
 * events, or career turning points) so players can open inline historical context.
 */
export function getLoreForChronicleEntry(
  chronicleEntry: ChronicleEntry,
  state: CharacterState,
  catalog: GameCatalog
): LoreEntry | null {
  const procLore = state.galacticState?.proceduralLoreLog ?? [];
  const entries = [...procLore, ...getAllLoreEntries(catalog)];
  if (entries.length === 0) return null;

  const haystack = `${chronicleEntry.title} ${chronicleEntry.body}`.toLowerCase();
  let best: LoreEntry | null = null;
  let bestScore = 0;

  for (const entry of entries) {
    let score = 0;

    for (const [term, weight] of getLoreTerms(entry)) {
      if (haystack.includes(term)) score += weight;
    }

    if (chronicleEntry.type === 'milestone' && (entry.category === 'eras' || entry.category === 'battles_legends')) {
      if (entry.eraIds?.includes(state.eraId)) score += 5;
    }
    if (chronicleEntry.type === 'faction' && entry.factionIds?.includes(state.factionId)) {
      score += 3;
    }
    if (entry.eraIds?.includes(state.eraId)) score += 1;

    if (score > bestScore) {
      bestScore = score;
      best = entry;
    }
  }

  return bestScore >= 6 ? best : null;
}

export function filterLoreEntries(
  catalog: GameCatalog,
  options: {
    category?: LoreCategory | 'all' | 'relevant';
    query?: string;
    state?: CharacterState;
  }
): LoreEntry[] {
  const { category = 'all', query = '', state } = options;
  const procLore = state?.galacticState?.proceduralLoreLog ?? [];
  let base: LoreEntry[];
  if (category === 'relevant' && state) {
    base = getRelevantLoreEntries(state, catalog);
  } else if (category !== 'all' && category !== 'relevant') {
    base = [...procLore, ...getAllLoreEntries(catalog)].filter((e) => e.category === category);
  } else {
    base = [...procLore, ...getAllLoreEntries(catalog)];
  }

  const trimmed = query.trim().toLowerCase();
  if (!trimmed) return base;
  return base.filter(
    (entry) =>
      entry.title.toLowerCase().includes(trimmed) ||
      entry.subtitle.toLowerCase().includes(trimmed) ||
      entry.summary.toLowerCase().includes(trimmed) ||
      entry.body.toLowerCase().includes(trimmed) ||
      entry.keyFigures.some((fig) => fig.toLowerCase().includes(trimmed)) ||
      (entry.tags ?? []).some((tag) => tag.toLowerCase().includes(trimmed)) ||
      (entry.speciesIds ?? []).some((sid) => sid.toLowerCase().includes(trimmed))
  );
}
