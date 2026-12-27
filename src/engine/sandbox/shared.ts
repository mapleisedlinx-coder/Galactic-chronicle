import { makeMonotonicChronicleId } from '../chronicleIds';

export type { RngFn } from '../enginePrimitives';

export function makeSandboxLogId(prefix: string, year: number, age: number, seq: number): string {
  return makeMonotonicChronicleId(prefix, year, age, seq);
}

export function hashSeed(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}
