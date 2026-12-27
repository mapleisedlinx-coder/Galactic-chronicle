import { RunMeter } from '../RunMeter';
import { BackdropCanvas } from '../BackdropCanvas';
import { KyberCrystalCanvas } from '../PaintedGameWidgets';
import React from 'react';
import { useEffect, useRef, useState } from 'react';
import { createHolocronAlchemyState, scoreHolocronAlchemy, stepHolocronAlchemy } from '../../../engine/minigameLogic';
import { getEraCombatLore, type ResolvedEraCombatLore } from '../../../engine/eraLoreProfile';
import { playDatapadTone } from '../../../engine/sound';

// ============================================================================
// 25. HOLOCRON KYBER LATTICE ALCHEMY (3x3 Force Equilibrium Matrix)
// ============================================================================
export const HolocronAlchemyGame: React.FC<{
  onFinish: (won: boolean, score: number) => void;
  lore?: ResolvedEraCombatLore;
}> = ({ onFinish, lore }) => {
  const eraLore = lore ?? getEraCombatLore();
  const [st, setSt] = useState(() => createHolocronAlchemyState());
  const [mode, setMode] = useState<'cross' | 'single'>('cross');
  const doneRef = useRef(false);

  const litCount = st.grid.flat().filter(Boolean).length;

  const pulseNode = (r: number, c: number) => {
    if (doneRef.current || st.finished) return;
    playDatapadTone(mode === 'cross' ? 'force' : 'promote');
    const next = stepHolocronAlchemy(st, r, c, mode);
    setSt(next);
    if (next.finished && !doneRef.current) {
      doneRef.current = true;
      playDatapadTone(next.won ? 'victory' : 'alert');
      window.setTimeout(() => onFinish(next.won, scoreHolocronAlchemy(next)), 580);
    }
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (doneRef.current) return;
      if (e.key === ' ' || e.key.toLowerCase() === 'f') {
        e.preventDefault();
        setMode((prev) => (prev === 'cross' ? 'single' : 'cross'));
        playDatapadTone('nav');
      } else if (e.key >= '1' && e.key <= '9') {
        const idx = Number(e.key) - 1;
        pulseNode(Math.floor(idx / 3), idx % 3);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  return (
    <div className="space-y-3" data-testid="holocron-alchemy-game">
      <RunMeter label="Lit" value={litCount} max={9}
        cue={st.stability <= 35 ? 'Stability low' : (9 - litCount) + ' dark crystals'} alert={st.stability <= 35} />
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#243447] bg-[#0B141F] px-2.5 py-1 font-mono-tabular text-[10px]">
        <span className="text-[#7DD3FC] font-bold uppercase">
          Holocron Vault: {eraLore.duelArena}
        </span>
        <span className="text-[#E0A43E] uppercase">{eraLore.eraLabel}</span>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2 font-mono-tabular text-xs">
        <span className="text-[#38BDF8]">LATTICE HARMONY: {litCount}/9 CRYSTALS</span>
        <span className={st.stability <= 35 ? 'text-[#F07171] font-bold' : 'text-[#4EBA87]'}>
          STABILITY: {st.stability}%
        </span>
        <span className="text-[#E0A43E]">PULSES: {st.moves}</span>
      </div>

      <div className="relative rounded-2xl border border-sky-900/60 bg-[#070E18] p-4 space-y-3 overflow-hidden">
        <BackdropCanvas backdrop="sanctum" dim={0.44} moteCount={16} moteColor="rgba(125,211,252,0.48)" />

        <div className="relative grid grid-cols-3 gap-2.5 max-w-[264px] mx-auto">
          {st.grid.map((row, r) =>
            row.map((lit, c) => {
              const num = r * 3 + c + 1;
              return (
                <button
                  key={`${r}_${c}`}
                  type="button"
                  disabled={st.finished}
                  onClick={() => pulseNode(r, c)}
                  aria-pressed={lit}
                  aria-label={`Channel Kyber node ${num}`}
                  className={`aspect-square rounded-xl border flex flex-col items-center justify-center transition-all active:scale-95 ${
                    lit
                      ? 'border-[#38BDF8] bg-[#0E2B42] shadow-[0_0_18px_rgba(56,189,248,0.4)]'
                      : 'border-[#3B2632] bg-[#160F17] hover:border-[#E0A43E]/70'
                  }`}
                >
                  <KyberCrystalCanvas lit={lit} index={num} />
                </button>
              );
            })
          )}
        </div>

        <p className="relative text-xs text-center text-[#CBD5E1] font-medium">{st.lastNote}</p>
      </div>

      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          disabled={st.finished}
          onClick={() => {
            setMode('cross');
            playDatapadTone('nav');
          }}
          className={`min-h-[44px] rounded-xl border text-xs font-bold ${
            mode === 'cross'
              ? 'border-[#38BDF8] bg-[#10273A] text-[#7DD3FC]'
              : 'border-[#253142] bg-[#131C27] text-[#94A3B8]'
          }`}
        >
          Cross Pulse (-5% Stability) [Space]
        </button>
        <button
          type="button"
          disabled={st.finished}
          onClick={() => {
            setMode('single');
            playDatapadTone('nav');
          }}
          className={`min-h-[44px] rounded-xl border text-xs font-bold ${
            mode === 'single'
              ? 'border-[#E0A43E] bg-[#261D10] text-[#F4D18C]'
              : 'border-[#253142] bg-[#131C27] text-[#94A3B8]'
          }`}
        >
          Precision Single Node (-14%) [Space]
        </button>
      </div>
    </div>
  );
};
