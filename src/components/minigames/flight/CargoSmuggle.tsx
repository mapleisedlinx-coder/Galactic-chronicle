import React from 'react';
import { useEffect, useRef, useState } from 'react';
import { getEraCombatLore, type ResolvedEraCombatLore } from '../../../engine/eraLoreProfile';
import { playDatapadTone } from '../../../engine/sound';
import { BackdropCanvas } from '../BackdropCanvas';
import { RunMeter } from '../RunMeter';

// ============================================================================
// 16. HIDDEN CARGO — Durasteel Cargo Bay Loadmaster (zero SVG)
// ============================================================================
type CrateShapeId = 'single' | 'domino_h' | 'domino_v' | 'tri_h' | 'tri_v' | 'corner_l' | 'block_2x2';

const CRATE_OFFSETS: Record<CrateShapeId, Array<[number, number]>> = {
  single: [[0, 0]],
  domino_h: [[0, 0], [1, 0]],
  domino_v: [[0, 0], [0, 1]],
  tri_h: [[0, 0], [1, 0], [2, 0]],
  tri_v: [[0, 0], [0, 1], [0, 2]],
  corner_l: [[0, 0], [1, 0], [0, 1]],
  block_2x2: [[0, 0], [1, 0], [0, 1], [1, 1]],
};

const CRATE_LABELS: Record<CrateShapeId, string> = {
  single: '1×1 Pod',
  domino_h: '2×1 Flat',
  domino_v: '1×2 Tall',
  tri_h: '3×1 Beam',
  tri_v: '1×3 Pillar',
  corner_l: 'L-Bracket',
  block_2x2: '2×2 Heavy',
};

const SHIELDED_SLOTS = new Set([6, 8, 11, 13]);

function randomCrateShape(): CrateShapeId {
  const pool: CrateShapeId[] = ['single', 'domino_h', 'domino_v', 'tri_h', 'corner_l', 'block_2x2'];
  return pool[Math.floor(Math.random() * pool.length)];
}

export const CargoSmuggleGame: React.FC<{
  onFinish: (won: boolean, score: number) => void;
  lore?: ResolvedEraCombatLore;
}> = ({ onFinish, lore }) => {
  const eraLore = lore ?? getEraCombatLore();
  const COLS = 5;
  const ROWS = 4;
  const TARGET_CELLS = 14;
  const [grid, setGrid] = useState<boolean[]>(() => Array(COLS * ROWS).fill(false));
  const [shape, setShape] = useState<CrateShapeId>('domino_h');
  const [nextShape, setNextShape] = useState<CrateShapeId>('corner_l');
  const [movesLeft, setMovesLeft] = useState(9);
  const [shieldBonus, setShieldBonus] = useState(0);
  const doneRef = useRef(false);

  const filledCount = grid.filter(Boolean).length;

  const rotatePiece = () => {
    setShape((cur) => {
      if (cur === 'domino_h') return 'domino_v';
      if (cur === 'domino_v') return 'domino_h';
      if (cur === 'tri_h') return 'tri_v';
      if (cur === 'tri_v') return 'tri_h';
      return cur;
    });
    playDatapadTone('nav');
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() === 'r') rotatePiece();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const placeAt = (idx: number) => {
    if (doneRef.current || grid[idx]) return;
    const baseCol = idx % COLS;
    const baseRow = Math.floor(idx / COLS);
    const next = [...grid];
    let placedAny = false;
    let newShieldHits = 0;

    for (const [dc, dr] of CRATE_OFFSETS[shape]) {
      const c = baseCol + dc;
      const r = baseRow + dr;
      if (c >= 0 && c < COLS && r >= 0 && r < ROWS) {
        const slot = r * COLS + c;
        if (!next[slot]) {
          next[slot] = true;
          placedAny = true;
          if (SHIELDED_SLOTS.has(slot)) newShieldHits += 1;
        }
      }
    }
    if (!placedAny) return;
    playDatapadTone(newShieldHits > 0 ? 'credits' : 'confirm');
    const nextBonus = shieldBonus + newShieldHits;
    setShieldBonus(nextBonus);
    setGrid(next);

    const nextMoves = movesLeft - 1;
    setMovesLeft(nextMoves);
    setShape(nextShape);
    setNextShape(randomCrateShape());

    const count = next.filter(Boolean).length;
    if (count >= TARGET_CELLS) {
      doneRef.current = true;
      playDatapadTone('victory');
      window.setTimeout(() => onFinish(true, Math.min(100, 82 + nextMoves * 3 + nextBonus * 3)), 320);
    } else if (nextMoves <= 0) {
      doneRef.current = true;
      const won = count >= 12;
      playDatapadTone(won ? 'promote' : 'alert');
      window.setTimeout(() => onFinish(won, count * 6 + nextBonus * 2), 320);
    }
  };

  return (
    <div className="space-y-3" data-testid="cargo-smuggle-game">
      <RunMeter
        label="Packed"
        value={filledCount}
        max={TARGET_CELLS}
        cue={filledCount >= 12 ? 'Minimum met · aim for 14' : 'Need ' + (12 - filledCount) + ' more cells'}
        alert={movesLeft <= 2}
      />
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono-tabular text-slate-300">
        <span className="text-emerald-300 font-semibold">
          {eraLore.cantinaVenue} · {filledCount}/{TARGET_CELLS} · Shielded +{shieldBonus}
        </span>
        <span className="text-amber-300">Moves left {movesLeft}</span>
      </div>
      <div className="relative overflow-hidden rounded-2xl border border-slate-700/80 p-3.5 space-y-3">
        <BackdropCanvas backdrop="durasteel" dim={0.55} moteCount={8} moteColor="rgba(251,191,36,0.3)" />
        <div className="relative flex flex-wrap items-center justify-between gap-2 text-xs font-mono-tabular">
          <div className="space-x-2">
            <span className="text-sky-300 font-bold">Active: {CRATE_LABELS[shape]}</span>
            <span className="text-slate-400">· Next: {CRATE_LABELS[nextShape]}</span>
          </div>
          <button
            type="button"
            onClick={rotatePiece}
            className="min-h-[44px] rounded-lg border border-slate-600 bg-slate-900/90 px-3.5 text-xs font-bold text-white hover:border-amber-400 whitespace-nowrap"
          >
            Rotate [R]
          </button>
        </div>

        <div className="relative grid grid-cols-5 gap-2 max-w-[340px] mx-auto">
          {grid.map((filled, idx) => {
            const isShieldBay = SHIELDED_SLOTS.has(idx);
            return (
              <button
                key={idx}
                type="button"
                onClick={() => placeAt(idx)}
                className={`h-12 rounded-lg border font-mono-tabular text-xs font-bold transition-transform active:scale-95 ${
                  filled
                    ? 'border-amber-300 bg-gradient-to-br from-amber-600/80 via-amber-800/85 to-stone-900 text-amber-100 shadow-inner'
                    : isShieldBay
                      ? 'border-sky-400/75 bg-sky-950/75 text-sky-200 hover:border-sky-300'
                      : 'border-slate-600/70 bg-slate-900/75 text-slate-400 hover:border-sky-400'
                }`}
              >
                {filled ? 'BOX' : isShieldBay ? '2×BAY' : `B${idx + 1}`}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
