let chronicleSeqCounter = 0;

/**
 * Returns a monotonically increasing sequence number for the current runtime session.
 */
export function nextChronicleSeq(): number {
  chronicleSeqCounter += 1;
  return chronicleSeqCounter;
}

/**
 * Builds a chronicle entry ID using a monotonic counter so repeated actions in the same
 * galactic year never collide once `state.chronicle` reaches its 120-entry cap.
 */
export function makeMonotonicChronicleId(
  prefix: string,
  year: number,
  age: number,
  seq: number
): string {
  return `${prefix}_${year}_${age}_${seq}_${nextChronicleSeq()}`;
}

/**
 * Builds a chronicle entry ID that is guaranteed not to collide with any existing entry in
 * `existing` (including entries restored from localStorage across sessions) or any entry
 * previously emitted in the current session.
 */
export function makeUniqueChronicleId(
  prefix: string,
  year: number,
  existing: readonly { id: string }[] = [],
  age?: number
): string {
  const existingIds = new Set<string>();
  for (let i = 0; i < existing.length; i += 1) {
    existingIds.add(existing[i].id);
  }
  const basePrefix = age !== undefined ? `${prefix}_${year}_${age}` : `${prefix}_${year}`;
  let candidate = `${basePrefix}_${existing.length + 1}_${nextChronicleSeq()}`;
  while (existingIds.has(candidate)) {
    candidate = `${basePrefix}_${existing.length + 1}_${nextChronicleSeq()}`;
  }
  return candidate;
}

/**
 * Ensures every entry in a chronicle array has a unique `id`.
 * - Fast path: returns the original array untouched when no duplicates exist.
 * - Preserves older entries' original IDs by scanning oldest-to-newest and disambiguating
 *   newer colliding entries deterministically (important for migrating legacy saves).
 */
export function dedupeChronicleEntries<T extends { id: string }>(entries: T[]): T[] {
  if (!Array.isArray(entries) || entries.length <= 1) {
    return entries;
  }

  // Fast check for uniqueness to avoid allocating when already clean.
  const quickSeen = new Set<string>();
  let hasDuplicate = false;
  for (let i = 0; i < entries.length; i += 1) {
    const id = entries[i]?.id;
    if (typeof id !== 'string' || id.length === 0 || quickSeen.has(id)) {
      hasDuplicate = true;
      break;
    }
    quickSeen.add(id);
  }
  if (!hasDuplicate) {
    return entries;
  }

  // Walk oldest-to-newest so historical entries keep their original IDs and newer
  // duplicates receive deterministic unique suffixes.
  const result = entries.slice();
  const usedIds = new Set<string>();
  for (let i = result.length - 1; i >= 0; i -= 1) {
    const item = result[i];
    const baseId =
      typeof item?.id === 'string' && item.id.trim().length > 0
        ? item.id
        : `chron_entry_${i}`;
    let uniqueId = baseId;
    if (usedIds.has(uniqueId)) {
      let suffix = 2;
      while (usedIds.has(`${baseId}__${suffix}`)) {
        suffix += 1;
      }
      uniqueId = `${baseId}__${suffix}`;
    }
    usedIds.add(uniqueId);
    if (uniqueId !== item.id) {
      result[i] = { ...item, id: uniqueId };
    }
  }
  return result;
}
