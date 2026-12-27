import type { RngFn } from '../../enginePrimitives';
import type { CharacterState, EventChoice, RelationshipRecord, StatCheck } from '../../types';

const FIRST_NAMES = [
  'Kaelen', 'Sera', 'Tavin', 'Lyra', 'Orin', 'Nadia', 'Dax', 'Veyra',
  'Milo', 'Talia', 'Ronan', 'Elara', 'Joren', 'Zara', 'Corin', 'Nyra',
  'Bram', 'Kira', 'Cade', 'Mira', 'Soren', 'Eira', 'Garrick', 'Tessa',
  'Landon', 'Sabine', 'Hollis', 'Vesper', 'Kellan', 'Yara', 'Torin', 'Cora',
];

const LAST_NAMES = [
  'Voss', 'Solis', 'Korr', 'Dren', 'Tark', 'Valen', 'Renn', 'Marek',
  'Sato', 'Kael', 'Ordo', 'Vane', 'Brenn', 'Calder', 'Zane', 'Harrow',
  'Lorne', 'Kestrel', 'Draven', 'Thorne', 'Ryloth', 'Serrano', 'Vex', 'Arden',
];

export function pick<T>(arr: readonly T[], rng: RngFn): T {
  return arr[Math.floor(rng() * arr.length) % arr.length];
}

export function makeUniqueNpcName(existing: RelationshipRecord[], rng: RngFn, forcedSurname?: string): string {
  const taken = new Set(existing.map((r) => r.name.toLowerCase()));
  for (let i = 0; i < 16; i++) {
    const first = pick(FIRST_NAMES, rng);
    const last = forcedSurname ?? pick(LAST_NAMES, rng);
    const full = `${first} ${last}`;
    if (!taken.has(full.toLowerCase())) return full;
  }
  return `${pick(FIRST_NAMES, rng)} ${forcedSurname ?? pick(LAST_NAMES, rng)}-${Math.floor(rng() * 90 + 10)}`;
}

export function getSeenTitles(state: CharacterState): Set<string> {
  return new Set((state.chronicle ?? []).map((c) => c.title));
}

export function getSeenIds(state: CharacterState): Set<string> {
  return new Set(state.triggeredUniqueEvents ?? []);
}

export function makePulseChoice(
  id: string,
  label: string,
  text: string,
  opts: {
    credits_delta?: number;
    stat_changes?: Partial<{ health: number; morale: number; intellect: number; combat: number; charisma: number }>;
    reputation_delta?: Record<string, number>;
    heat_delta?: number;
    risk_hint?: string;
    stat_check?: StatCheck;
    failure_text?: string;
    failure_credits_delta?: number;
    failure_stat_changes?: Partial<{ health: number; morale: number; intellect: number; combat: number; charisma: number }>;
  } = {}
): EventChoice {
  return {
    id,
    label,
    risk_hint: opts.risk_hint,
    stat_check: opts.stat_check,
    success_outcome: {
      text,
      credits_delta: opts.credits_delta ?? 0,
      stat_changes: opts.stat_changes ?? {},
      reputation_delta: opts.reputation_delta ?? {},
      heat_delta: opts.heat_delta,
      death_chance: 0,
    },
    ...(opts.stat_check
      ? {
          failure_outcome: {
            text: opts.failure_text ?? 'It did not go as planned, costing you momentum and pride.',
            credits_delta: opts.failure_credits_delta ?? 0,
            stat_changes: opts.failure_stat_changes ?? { morale: -5 },
            reputation_delta: {},
            death_chance: 0,
          },
        }
      : {}),
  };
}
