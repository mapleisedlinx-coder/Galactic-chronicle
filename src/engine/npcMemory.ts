import type {
  CharacterState,
  EventChoice,
  EventData,
  GameCatalog,
  NpcMemoryEntry,
  NpcMemoryKind,
} from './types';
import { formatGalacticYear } from './engine';
import { generateRandomCitizenName } from './characterRandomizer';

const MAX_NPC_MEMORY_ENTRIES = 36;

export const NPC_MEMORY_KIND_META: Record<
  NpcMemoryKind,
  { label: string; toneClass: string }
> = {
  favor: { label: 'Blood Debt / Favor', toneClass: 'text-[#6EE7B7]' },
  debt: { label: 'Unpaid Ledger', toneClass: 'text-[#F4D18C]' },
  betrayal: { label: 'Broken Oath', toneClass: 'text-[#F87171]' },
  spared: { label: 'Mercy Shown', toneClass: 'text-[#7DD3FC]' },
  rivalry: { label: 'Sworn Vendetta', toneClass: 'text-[#FCA5A5]' },
  alliance: { label: 'Old Pact', toneClass: 'text-[#A7F3D0]' },
};

export function getNpcMemoryKindLabel(kind: NpcMemoryKind): string {
  return NPC_MEMORY_KIND_META[kind]?.label ?? 'Unresolved Tie';
}

export function ensureNpcMemoryLedger(state: CharacterState): NpcMemoryEntry[] {
  if (!Array.isArray(state.npcMemoryLedger)) return [];
  return state.npcMemoryLedger.filter(
    (item): item is NpcMemoryEntry =>
      Boolean(item) &&
      typeof item.id === 'string' &&
      typeof item.npcName === 'string' &&
      typeof item.originAge === 'number'
  );
}

export function getUnresolvedNpcMemories(state: CharacterState): NpcMemoryEntry[] {
  return ensureNpcMemoryLedger(state)
    .filter((entry) => !entry.resolved)
    .sort((a, b) => b.intensity - a.intensity || a.originAge - b.originAge);
}

export function recordNpcMemory(
  state: CharacterState,
  input: Omit<NpcMemoryEntry, 'id' | 'resolved'> & { id?: string; resolved?: boolean }
): CharacterState {
  const existing = ensureNpcMemoryLedger(state);
  const cleanName = input.npcName.trim();
  if (!cleanName) return state;

  const normalizedId =
    input.id ??
    `npc_mem_${cleanName.toLowerCase().replace(/[^a-z0-9]+/g, '_')}_${input.kind}_${input.originAge}`;

  const matchIdx = existing.findIndex(
    (entry) =>
      entry.id === normalizedId ||
      (!entry.resolved &&
        entry.npcName.toLowerCase() === cleanName.toLowerCase() &&
        entry.kind === input.kind)
  );

  const clampedIntensity = Math.max(10, Math.min(100, Math.round(input.intensity)));
  let nextLedger: NpcMemoryEntry[];

  if (matchIdx >= 0) {
    const prev = existing[matchIdx];
    nextLedger = existing.map((entry, idx) =>
      idx === matchIdx
        ? {
            ...prev,
            intensity: Math.min(100, Math.max(prev.intensity, clampedIntensity) + 8),
            summary: input.summary || prev.summary,
            planetId: input.planetId ?? prev.planetId,
          }
        : entry
    );
  } else {
    const newEntry: NpcMemoryEntry = {
      id: normalizedId,
      npcName: cleanName,
      role: input.role,
      factionId: input.factionId,
      planetId: input.planetId,
      kind: input.kind,
      intensity: clampedIntensity,
      originAge: input.originAge,
      originYear: input.originYear,
      summary: input.summary,
      resolved: Boolean(input.resolved),
      lastEchoAge: input.lastEchoAge,
    };
    nextLedger = [newEntry, ...existing].slice(0, MAX_NPC_MEMORY_ENTRIES);
  }

  return {
    ...state,
    npcMemoryLedger: nextLedger,
  };
}

export function resolveNpcMemoryById(
  state: CharacterState,
  memoryId: string,
  resolvedAge?: number
): CharacterState {
  const existing = ensureNpcMemoryLedger(state);
  if (existing.length === 0) return state;
  let changed = false;
  const next = existing.map((entry) => {
    if (entry.id === memoryId && !entry.resolved) {
      changed = true;
      return {
        ...entry,
        resolved: true,
        lastEchoAge: resolvedAge ?? state.age,
      };
    }
    return entry;
  });
  return changed ? { ...state, npcMemoryLedger: next } : state;
}

const ROLE_BY_KIND: Record<NpcMemoryKind, string[]> = {
  betrayal: ['Former Sector Commander', 'Intelligence Handler', 'Squad Leader'],
  spared: ['Outer Rim Smuggler Captain', 'Captured Courier', 'Defeated Mercenary'],
  debt: ['Cantina Syndicate Factor', 'Hyper-Broker', 'Dockmaster'],
  favor: ['Republic Logistics Officer', 'Medbay Surgeon', 'Cantina Fixer'],
  rivalry: ['Ambitious Duelist', 'Competing Operative', 'Rim Bounty Marshal'],
  alliance: ['Veteran Wingmate', 'Guild Envoy', 'Archivist Contact'],
};

/**
 * Automatically captures persistent NPC memories after impactful event choices
 * or resolves multi-decade callback events when they complete.
 */
export function syncNpcMemoryFromEventResolution(
  state: CharacterState,
  event: EventData,
  choice: EventChoice,
  passed: boolean,
  catalog: GameCatalog,
  rng: () => number = Math.random
): CharacterState {
  let next = state;

  if (event.id.startsWith('multi_decade_callback_')) {
    const memId = event.id.slice('multi_decade_callback_'.length);
    next = resolveNpcMemoryById(next, memId, state.age);
  }

  // Only seed new memories from significant choices (adult/teen events with risk or rep shifts)
  if (state.age < 12 || event.id.startsWith('multi_decade_callback_')) {
    return next;
  }

  const labelLower = `${event.title} ${choice.label}`.toLowerCase();
  let inferredKind: NpcMemoryKind | null = null;
  if (/spare|mercy|release|let .* go|forgive|rescue|save/.test(labelLower)) {
    inferredKind = 'spared';
  } else if (/betray|frame|sell out|abandon|burn|leak/.test(labelLower)) {
    inferredKind = 'betrayal';
  } else if (/loan|debt|smuggl|bribe|owe|syndicate|borrow/.test(labelLower)) {
    inferredKind = 'debt';
  } else if (/rival|duel|challenge|humiliate|outsmart/.test(labelLower)) {
    inferredKind = 'rivalry';
  } else if (/aid|protect|shield|cover|fund|back /.test(labelLower) && passed) {
    inferredKind = 'favor';
  } else if (choice.stat_check && passed && rng() < 0.24) {
    inferredKind = 'alliance';
  }

  if (!inferredKind) return next;

  const existingUnresolved = getUnresolvedNpcMemories(next);
  if (existingUnresolved.length >= 10) return next;

  // Pick a plausible living contact if one matches, else mint an authentic era Star Wars NPC
  const npcName = generateRandomCitizenName(undefined, rng, {
    factionId: state.factionId,
    eraId: state.eraId,
    style: 'species_era',
  });
  const roles = ROLE_BY_KIND[inferredKind];
  const role = roles[Math.floor(rng() * roles.length)] ?? 'Galactic Contact';
  const planet = catalog.planets.find((p) => p.id === state.currentPlanetId);

  return recordNpcMemory(next, {
    npcName,
    role,
    factionId: state.factionId,
    planetId: planet?.id ?? state.currentPlanetId,
    kind: inferredKind,
    intensity: inferredKind === 'betrayal' || inferredKind === 'rivalry' ? 76 : 62,
    originAge: state.age,
    originYear: state.currentYear,
    summary: `${choice.label} during "${event.title}" on ${planet?.name ?? 'the frontier'}.`,
  });
}

/**
 * Evaluates unresolved NPC memories that have aged at least 8 years (up to 35+ years)
 * and builds a bespoke Star Wars multi-decade callback event referencing the original deed.
 */
export function evaluateMultiDecadeCallbackEvent(
  state: CharacterState,
  catalog: GameCatalog,
  rng: () => number = Math.random
): EventData | null {
  if (!state.alive || state.age < 20) return null;
  const seen = new Set(state.triggeredUniqueEvents ?? []);
  const ledger = ensureNpcMemoryLedger(state);

  const candidates = ledger.filter((entry) => {
    if (entry.resolved) return false;
    const yearsElapsed = state.age - entry.originAge;
    if (yearsElapsed < 8) return false;
    const evId = `multi_decade_callback_${entry.id}`;
    return !seen.has(evId);
  });

  if (candidates.length === 0) return null;

  // Prioritize the oldest/highest-intensity callback (~28% base trigger chance per eligible year, guaranteed if waiting >= 18 years)
  const sorted = [...candidates].sort(
    (a, b) => state.age - b.originAge + (b.intensity - a.intensity) * 0.15
  );
  const target = sorted[0];
  const yearsElapsed = state.age - target.originAge;
  const triggerChance = yearsElapsed >= 18 ? 0.85 : 0.34;
  if (rng() > triggerChance) return null;

  const evId = `multi_decade_callback_${target.id}`;
  const originPlanet = catalog.planets.find((p) => p.id === target.planetId)?.name ?? 'the Outer Rim';
  const originYearLabel = formatGalacticYear(target.originYear);
  const curPlanet = catalog.planets.find((p) => p.id === state.currentPlanetId)?.name ?? 'orbit';
  const oldFaction = catalog.factions.find((f) => f.id === target.factionId)?.shortName ?? 'the sector';

  switch (target.kind) {
    case 'spared':
      return {
        id: evId,
        title: `Echoes of Mercy: ${target.npcName} Returns`,
        category: 'personal',
        min_age: 18,
        force_sensitive_only: false,
        unique: true,
        weight: 26,
        prompt: `${yearsElapsed} years after you showed mercy on ${originPlanet} (${originYearLabel}, when you were ${target.originAge}), a seasoned ${target.role} named ${target.npcName} hails your docking bay on ${curPlanet}. "I never forgot what you spared me back then," ${target.npcName} says, sliding an encrypted data-rod across the bulkhead.`,
        choices: [
          {
            id: `${evId}_c1`,
            label: `Accept ${target.npcName}'s Repayment & Forged Hyperspace Routes`,
            risk_hint: 'Guaranteed credits, standing & lasting gratitude',
            stat_check: { stat: 'charisma', threshold: 25 },
            success_outcome: {
              text: `${target.npcName} transfers an unmarked cargo manifest and discreetly clears your transponder codes across ${oldFaction} checkpoints.`,
              stat_changes: { morale: 12, charisma: 4 },
              credits_delta: 4200,
              reputation_delta: { [state.factionId]: 12, independent_civilian: 10 },
              death_chance: 0,
            },
            fail_outcome: {
              text: `Old nerves surface at first, yet ${target.npcName} insists on settling the debt with modest travel credits and safe passage.`,
              stat_changes: { morale: 6 },
              credits_delta: 1600,
              reputation_delta: { independent_civilian: 6 },
              death_chance: 0,
            },
          },
          {
            id: `${evId}_c2`,
            label: `Recruit ${target.npcName}'s Network Into Your Current Operations`,
            risk_hint: 'Intellect check · High faction leverage',
            stat_check: { stat: 'intellect', threshold: 40 },
            success_outcome: {
              text: `${target.npcName}'s outer-sector informants swear quiet loyalty to your banner—closing a ${yearsElapsed}-year circle in triumph.`,
              stat_changes: { intellect: 5, morale: 10 },
              credits_delta: 2000,
              reputation_delta: { [state.factionId]: 18 },
              death_chance: 0,
            },
            fail_outcome: {
              text: `Their crew balks at formal oaths, though ${target.npcName} buys a final round and bids you clear skies.`,
              stat_changes: { morale: 4 },
              credits_delta: 600,
              reputation_delta: {},
              death_chance: 0,
            },
          },
        ],
      };

    case 'betrayal':
      return {
        id: evId,
        title: `Ghost of ${originYearLabel}: ${target.npcName}'s Reckoning`,
        category: 'faction',
        min_age: 20,
        force_sensitive_only: false,
        unique: true,
        weight: 28,
        prompt: `For ${yearsElapsed} years, ${target.npcName}—once ${target.role} of ${oldFaction}—carried the scars of your break back on ${originPlanet} at age ${target.originAge}. Tonight their silhouette blocks the airlock on ${curPlanet}, blaster safety clicked off.`,
        choices: [
          {
            id: `${evId}_c1`,
            label: 'Outdraw & Disarm Your Old Adversary Before Backup Arrives',
            risk_hint: 'Combat check · Settles the vendetta permanently',
            stat_check: { stat: 'combat', threshold: 48 },
            success_outcome: {
              text: `Years of hard living sharpen your reflexes. You stun ${target.npcName} cleanly and seal the ${yearsElapsed}-year vendetta for good.`,
              stat_changes: { combat: 6, morale: 10 },
              credits_delta: 1800,
              reputation_delta: { [state.factionId]: 14 },
              death_chance: 0,
            },
            fail_outcome: {
              text: `A grazing scorch-bolt clips your shoulder as you fight free into the lower concourse.`,
              stat_changes: { health: -14, morale: -6 },
              credits_delta: 0,
              reputation_delta: {},
              death_chance: 0,
            },
          },
          {
            id: `${evId}_c2`,
            label: `Meet ${target.npcName} Openly & Buy Out the Grievance`,
            risk_hint: 'Charisma check · Costs credits, clears heat & conscience',
            stat_check: { stat: 'charisma', threshold: 42 },
            success_outcome: {
              text: `You own the history of ${originYearLabel} without flinching and settle old restitution. ${target.npcName} lowers their weapon with a weary nod.`,
              stat_changes: { charisma: 5, morale: 8 },
              credits_delta: -2200,
              reputation_delta: { [target.factionId]: 8, independent_civilian: 6 },
              heat_delta: -12,
              death_chance: 0,
            },
            fail_outcome: {
              text: `Credits satisfy only part of their bitterness, though ${target.npcName} walks away leaving the corridor clear.`,
              stat_changes: { morale: -4 },
              credits_delta: -2600,
              reputation_delta: {},
              death_chance: 0,
            },
          },
        ],
      };

    case 'rivalry':
      return {
        id: evId,
        title: `Decades Later: ${target.npcName}'s Challenge`,
        category: 'personal',
        min_age: 20,
        force_sensitive_only: false,
        unique: true,
        weight: 24,
        prompt: `${yearsElapsed} years since your clash at age ${target.originAge} (${originYearLabel}), ${target.npcName} has risen to become ${target.role}. Recognizing your name on ${curPlanet}'s manifest, they send a crisp holo-challenge to test who aged sharper.`,
        choices: [
          {
            id: `${evId}_c1`,
            label: 'Accept the Duel / Tactical Contest & Prove Your Mastery',
            risk_hint: 'Combat check · High prestige & prize purse',
            stat_check: { stat: 'combat', threshold: 45 },
            success_outcome: {
              text: `Decades of experience tell in seconds—you outmaneuver ${target.npcName} cleanly and toast the long rivalry afterward.`,
              stat_changes: { combat: 6, morale: 12 },
              credits_delta: 3200,
              reputation_delta: { [state.factionId]: 14 },
              death_chance: 0,
            },
            fail_outcome: {
              text: `${target.npcName} takes the match by a hair, though sharing war stories from ${originYearLabel} softens the sting.`,
              stat_changes: { morale: -3, health: -5 },
              credits_delta: 0,
              reputation_delta: {},
              death_chance: 0,
            },
          },
          {
            id: `${evId}_c2`,
            label: 'Turn the Old Rivalry Into a Joint Strategic Pact',
            risk_hint: 'Charisma check · Turns a rival into a veteran ally',
            stat_check: { stat: 'charisma', threshold: 42 },
            success_outcome: {
              text: `Laughing over how young you both were on ${originPlanet}, you and ${target.npcName} sign a mutual protection accord.`,
              stat_changes: { charisma: 6, intellect: 3, morale: 12 },
              credits_delta: 1500,
              reputation_delta: { [state.factionId]: 12, independent_civilian: 10 },
              death_chance: 0,
            },
            fail_outcome: {
              text: `Old pride dies hard, yet you part with wary mutual respect.`,
              stat_changes: { morale: 2 },
              credits_delta: 0,
              reputation_delta: {},
              death_chance: 0,
            },
          },
        ],
      };

    case 'debt':
      return {
        id: evId,
        title: `Compounded Interest: ${target.npcName}'s Ledger`,
        category: 'underworld',
        min_age: 20,
        force_sensitive_only: false,
        unique: true,
        weight: 24,
        prompt: `An encrypted notice chimes on your datapad: ${target.npcName} (${target.role}) holds an unresolved marker you left on ${originPlanet} ${yearsElapsed} years ago (${originYearLabel}). With compounding galactic interest, syndicates never forget.`,
        choices: [
          {
            id: `${evId}_c1`,
            label: 'Pay Off the Aged Ledger & Clear Your Name',
            risk_hint: 'Credits cost · Restores clean underworld standing',
            stat_check: { stat: 'intellect', threshold: 30 },
            success_outcome: {
              text: `You negotiate down the penalty and stamp the ${yearsElapsed}-year marker PAID IN FULL across the guild relay.`,
              stat_changes: { morale: 8, intellect: 3 },
              credits_delta: -1800,
              reputation_delta: { hutt_cartel: 12, independent_civilian: 8 },
              heat_delta: -8,
              death_chance: 0,
            },
            fail_outcome: {
              text: `The collector extracts every credit of interest before releasing your transponder clearance.`,
              stat_changes: { morale: -4 },
              credits_delta: -2800,
              reputation_delta: {},
              death_chance: 0,
            },
          },
          {
            id: `${evId}_c2`,
            label: 'Outsmart the Factor With Counter-Leverage From Old Contacts',
            risk_hint: 'Intellect check · Erase the debt & pocket a kickback',
            stat_check: { stat: 'intellect', threshold: 50 },
            success_outcome: {
              text: `Armed with incriminating shipping logs from ${originYearLabel}, you flip the ledger and walk away ahead.`,
              stat_changes: { intellect: 6, morale: 10 },
              credits_delta: 2500,
              reputation_delta: { [state.factionId]: 10 },
              death_chance: 0,
            },
            fail_outcome: {
              text: `${target.npcName}'s enforcers rattle your hangar crew and seize collateral before vanishing.`,
              stat_changes: { morale: -8, health: -6 },
              credits_delta: -2000,
              reputation_delta: {},
              heat_delta: 8,
              death_chance: 0,
            },
          },
        ],
      };

    case 'favor':
    case 'alliance':
    default:
      return {
        id: evId,
        title: `A Promise Kept Across ${yearsElapsed} Years`,
        category: 'personal',
        min_age: 20,
        force_sensitive_only: false,
        unique: true,
        weight: 24,
        prompt: `${target.npcName} (${target.role}) steps off a Core-bound shuttle on ${curPlanet} holding an aging holo-chip from ${originYearLabel}—when you were ${target.originAge} on ${originPlanet}. "You stood by me ${yearsElapsed} years ago," they smile. "Now it's my turn."`,
        choices: [
          {
            id: `${evId}_c1`,
            label: `Accept ${target.npcName}'s Patronage & Sector Endorsement`,
            risk_hint: 'Charisma check · Career merit & faction boost',
            stat_check: { stat: 'charisma', threshold: 28 },
            success_outcome: {
              text: `${target.npcName} puts their full weight behind your name across ${curPlanet}'s command circles.`,
              stat_changes: { charisma: 5, morale: 14 },
              credits_delta: 3000,
              reputation_delta: { [state.factionId]: 16, independent_civilian: 10 },
              death_chance: 0,
            },
            fail_outcome: {
              text: `Bureaucracy slows their pull, yet ${target.npcName} still gifts you a grateful stipend.`,
              stat_changes: { morale: 8 },
              credits_delta: 1200,
              reputation_delta: {},
              death_chance: 0,
            },
          },
          {
            id: `${evId}_c2`,
            label: 'Co-Invest in a Long-Range Frontier Venture Together',
            risk_hint: 'Intellect check · High credit dividend',
            stat_check: { stat: 'intellect', threshold: 38 },
            success_outcome: {
              text: `Your ${yearsElapsed}-year bond powers a clean spice-free medical convoy that pays out handsomely.`,
              stat_changes: { intellect: 4, morale: 11 },
              credits_delta: 5200,
              reputation_delta: { independent_civilian: 14 },
              death_chance: 0,
            },
            fail_outcome: {
              text: `Tariffs trim the margins, though reconnecting with ${target.npcName} warms the year.`,
              stat_changes: { morale: 6 },
              credits_delta: 1100,
              reputation_delta: {},
              death_chance: 0,
            },
          },
        ],
      };
  }
}
