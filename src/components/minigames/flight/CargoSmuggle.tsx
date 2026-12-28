import React from 'react';
import type { MinigameScenario } from '../../../engine/minigameScenarios';
import { useEffect, useRef, useState } from 'react';
import { getEraCombatLore, type ResolvedEraCombatLore } from '../../../engine/eraLoreProfile';
import { playDatapadTone } from '../../../engine/sound';
import { BackdropCanvas } from '../BackdropCanvas';
import { RunMeter } from '../RunMeter';

// ============================================================================
// 16. HIDDEN CARGO — Durasteel Cargo Bay Loadmaster (zero SVG)
// ============================================================================
type CrateShapeId = 'single' | 'domino_h' | 'domino_v' | 'tri_h' | 'tri_v' | 'corner_l' | 'corner_l_90' | 'corner_l_180' | 'corner_l_270' | 'block_2x2';

const CRATE_OFFSETS: Record<CrateShapeId, Array<[number, number]>> = {
  single: [[0, 0]],
  domino_h: [[0, 0], [1, 0]],
  domino_v: [[0, 0], [0, 1]],
  tri_h: [[0, 0], [1, 0], [2, 0]],
  tri_v: [[0, 0], [0, 1], [0, 2]],
  corner_l: [[0, 0], [1, 0], [0, 1]],
  corner_l_90: [[0, 0], [1, 0], [1, 1]],
  corner_l_180: [[1, 0], [0, 1], [1, 1]],
  corner_l_270: [[0, 0], [0, 1], [1, 1]],
  block_2x2: [[0, 0], [1, 0], [0, 1], [1, 1]],
};

const CRATE_LABELS: Record<CrateShapeId, string> = {
  single: '1×1 Pod',
  domino_h: '2×1 Flat',
  domino_v: '1×2 Tall',
  tri_h: '3×1 Beam',
  tri_v: '1×3 Pillar',
  corner_l: 'L-Bracket',
  corner_l_90: 'L-Bracket ↻',
  corner_l_180: 'L-Bracket ↻↻',
  corner_l_270: 'L-Bracket ↻↻↻',
  block_2x2: '2×2 Heavy',
};

const SHIELDED_SLOTS = new Set([6, 8, 11, 13]);
const SECURED_SLOTS = new Set([0, 4, 15, 19]);
// A balanced, reproducible legal manifest makes the task solvable without lucky crate rolls.
const LEGAL_MANIFEST: readonly CrateShapeId[] = ['domino_h', 'corner_l', 'block_2x2', 'tri_h', 'domino_v', 'single', 'domino_h', 'corner_l', 'single'];

function randomCrateShape(): CrateShapeId {
  const pool: CrateShapeId[] = ['single', 'domino_h', 'domino_v', 'tri_h', 'corner_l', 'block_2x2'];
  return pool[Math.floor(Math.random() * pool.length)];
}

export const CargoSmuggleGame: React.FC<{
  onFinish: (won: boolean, score: number) => void;
  lore?: ResolvedEraCombatLore;
  scenario?: MinigameScenario;
}> = ({ onFinish, lore, scenario }) => {
  const legal = scenario?.kind === 'legal_cargo';
  const bonusSlots = legal ? SECURED_SLOTS : SHIELDED_SLOTS;
  const eraLore = lore ?? getEraCombatLore();
  const COLS = 5;
  const ROWS = 4;
  const TARGET_CELLS = 14;
  const [grid, setGrid] = useState<boolean[]>(() => Array(COLS * ROWS).fill(false));
  const [shape, setShape] = useState<CrateShapeId>('domino_h');
  const [nextShape, setNextShape] = useState<CrateShapeId>('corner_l');
  const [movesLeft, setMovesLeft] = useState(9);
  const [shieldBonus, setShieldBonus] = useState(0);
  const [placementNote, setPlacementNote] = useState('');
  const doneRef = useRef(false);

  const filledCount = grid.filter(Boolean).length;

  const rotatePiece = () => {
    setShape((cur) => {
      if (cur === 'domino_h') return 'domino_v';
      if (cur === 'domino_v') return 'domino_h';
      if (cur === 'tri_h') return 'tri_v';
      if (cur === 'tri_v') return 'tri_h';
      if (legal) {
        if (cur === 'corner_l') return 'corner_l_90';
        if (cur === 'corner_l_90') return 'corner_l_180';
        if (cur === 'corner_l_180') return 'corner_l_270';
        if (cur === 'corner_l_270') return 'corner_l';
      }
      return cur;
    });
    setPlacementNote('');
    playDatapadTone('nav');
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() === 'r') rotatePiece();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const advanceManifest = (next: boolean[], nextBonus: number) => {
    const nextMoves = movesLeft - 1;
    setMovesLeft(nextMoves);
    setShape(nextShape);
    setNextShape(legal ? LEGAL_MANIFEST[Math.min(LEGAL_MANIFEST.length - 1, 10 - nextMoves)] : randomCrateShape());

    const count = next.filter(Boolean).length;
    if (count >= TARGET_CELLS) {
      doneRef.current = true;
      playDatapadTone('victory');
      window.setTimeout(() => onFinish(true, Math.min(100, 82 + nextMoves * 3 + nextBonus * 3)), 320);
    } else if (nextMoves <= 0) {
      doneRef.current = true;
      const won = count >= 12;
      playDatapadTone(won ? 'promote' : 'alert');
      window.setTimeout(() => onFinish(won, legal ? Math.min(100, count * 6 + nextBonus * 2) : count * 6 + nextBonus * 2), 320);
    }
  };

  const deferCrate = () => {
    if (!legal || doneRef.current) return;
    setPlacementNote('Crate deferred for a later delivery. One manifest slot used.');
    playDatapadTone('nav');
    advanceManifest(grid, shieldBonus);
  };

  const placeAt = (idx: number) => {
    if (doneRef.current || (!legal && grid[idx])) return;
    const baseCol = idx % COLS;
    const baseRow = Math.floor(idx / COLS);
    // Legal cargo cannot be clipped at the edge or partially overlapped.
    // Reject invalid positions without consuming a crate or turn.
    if (legal && CRATE_OFFSETS[shape].some(([dc, dr]) => {
      const col = baseCol + dc;
      const row = baseRow + dr;
      return col >= COLS || row >= ROWS || grid[row * COLS + col];
    })) {
      setPlacementNote('Crate does not fit here. Rotate it or choose an empty berth; no move used.');
      playDatapadTone('alert');
      return;
    }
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
          if (bonusSlots.has(slot)) newShieldHits += 1;
        }
      }
    }
    if (!placedAny) return;
    playDatapadTone(newShieldHits > 0 ? 'credits' : 'confirm');
    const nextBonus = shieldBonus + newShieldHits;
    setShieldBonus(nextBonus);
    setGrid(next);
    if (legal) setPlacementNote(newShieldHits > 0 ? 'Crate secured in a priority position.' : 'Whole crate secured and entered in the manifest.');

    advanceManifest(next, nextBonus);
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
          {legal ? scenario.label : eraLore.cantinaVenue} · {filledCount}/{TARGET_CELLS} · {legal ? 'Secured priority' : 'Shielded'} +{shieldBonus}
        </span>
        <span className="text-amber-300">Moves left {movesLeft}</span>
      </div>
      {legal && <p className="text-xs text-slate-300">Load {scenario.subject}: place each complete crate without overlap. Gold-frame priority berths improve the manifest score.</p>}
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
          {legal && <button type="button" onClick={deferCrate} data-testid="legal-defer-crate"
            className="min-h-[44px] rounded-lg border border-slate-600 bg-slate-900/90 px-3.5 text-xs text-slate-200">Defer crate · 1 move</button>}
        </div>

        {legal && <div className="relative flex items-center justify-center gap-4 text-xs text-slate-300">
          <span>Crate footprint</span>
          <div className="grid grid-cols-3 gap-1" aria-label={`Active ${CRATE_LABELS[shape]} footprint`}>
            {Array.from({length:9}, (_,i) => <span key={i} className={`w-5 h-5 rounded border ${CRATE_OFFSETS[shape].some(([c,r])=>r*3+c===i) ? 'bg-amber-500/70 border-amber-300' : 'border-slate-700 bg-slate-950/50'}`}/>)}
          </div>
        </div>}
        <div className="relative grid grid-cols-5 gap-2 max-w-[340px] mx-auto">
          {grid.map((filled, idx) => {
            const isShieldBay = bonusSlots.has(idx);
            return (
              <button
                key={idx}
                type="button"
                onClick={() => placeAt(idx)}
                aria-label={legal ? `Anchor crate row ${Math.floor(idx / COLS) + 1} column ${idx % COLS + 1}, ${filled ? 'occupied' : isShieldBay ? 'secured priority berth' : 'empty berth'}` : undefined}
                data-testid={legal ? `legal-berth-${idx}` : undefined}
                className={`h-12 rounded-lg border font-mono-tabular text-xs font-bold transition-transform active:scale-95 ${
                  filled
                    ? 'border-amber-300 bg-gradient-to-br from-amber-600/80 via-amber-800/85 to-stone-900 text-amber-100 shadow-inner'
                    : isShieldBay
                      ? legal ? 'border-amber-400/75 bg-amber-950/75 text-amber-200 hover:border-amber-300'
                        : 'border-sky-400/75 bg-sky-950/75 text-sky-200 hover:border-sky-300'
                      : 'border-slate-600/70 bg-slate-900/75 text-slate-400 hover:border-sky-400'
                }`}
              >
                {filled ? 'BOX' : isShieldBay ? legal ? 'SEC' : '2×BAY' : `B${idx + 1}`}
              </button>
            );
          })}
        </div>
        {legal && <p role="status" className="relative text-[11px] text-center text-slate-300">{placementNote || 'Rotate or select an anchor position to load a crate.'}</p>}
      </div>
    </div>
  );
};
