/** Repeat-free playlist cycles. The already-playing track counts as the first
 * item in a newly started shuffle; future cycles include every track. */
export class ShuffleBag<T extends string> {
  private pool: T[] = [];
  private remaining: T[] = [];

  constructor(private readonly random: () => number = Math.random) {}

  reset(): void {
    this.pool = [];
    this.remaining = [];
  }

  next(ids: readonly T[], current: T | null): T | undefined {
    const pool = [...new Set(ids)];
    if (pool.length === 0) return undefined;
    const changed = this.pool.length !== pool.length || pool.some(id => !this.pool.includes(id));
    if (!changed && current) this.remaining = this.remaining.filter(id => id !== current);
    if (changed || this.remaining.length === 0) {
      this.pool = pool;
      // On the first cycle, don't replay the track that is already playing.
      this.remaining = changed ? pool.filter(id => id !== current) : [...pool];
      if (!this.remaining.length) this.remaining = [...pool];
      for (let i = this.remaining.length - 1; i > 0; i--) {
        const j = Math.floor(this.random() * (i + 1));
        [this.remaining[i], this.remaining[j]] = [this.remaining[j], this.remaining[i]];
      }
      // Prevent a repeat at the boundary between two complete cycles.
      if (this.remaining.length > 1 && this.remaining[0] === current) {
        const j = 1 + Math.floor(this.random() * (this.remaining.length - 1));
        [this.remaining[0], this.remaining[j]] = [this.remaining[j], this.remaining[0]];
      }
    }
    return this.remaining.shift();
  }
}
