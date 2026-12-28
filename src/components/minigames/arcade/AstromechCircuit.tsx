import { RunMeter } from '../RunMeter';
import { BackdropCanvas } from '../BackdropCanvas';
import { ConduitTileCanvas } from '../PaintedGameWidgets';
import React from 'react';
import type { MinigameScenario } from '../../../engine/minigameScenarios';
import { useRef, useState } from 'react';
import {
  createAstromechCircuitPuzzle,
  evaluateCircuitPower,
  getTilePorts,
  rotateCircuitTile,
  scoreAstromechCircuit,
} from '../../../engine/minigameLogic';
import { getEraCombatLore, type ResolvedEraCombatLore } from '../../../engine/eraLoreProfile';
import { playDatapadTone } from '../../../engine/sound';

// ============================================================================
// 22. ASTROMECH CONDUIT CIRCUIT (4x4 Directional Power Relay Routing)
// ============================================================================
export const AstromechCircuitGame: React.FC<{
  onFinish: (won: boolean, score: number) => void;
  lore?: ResolvedEraCombatLore;
  scenario?: MinigameScenario;
}> = ({ onFinish, lore, scenario }) => {
  const equipment = scenario?.kind === 'power_circuit';
  const eraLore = lore ?? getEraCombatLore();
  const [grid, setGrid] = useState(() => createAstromechCircuitPuzzle());
  const [moves, setMoves] = useState(0);
  const doneRef = useRef(false);

  const power = evaluateCircuitPower(grid);
  const poweredSet = new Set(power.connectedKeys);

  const handleRotate = (r: number, c: number) => {
    if (doneRef.current) return;
    playDatapadTone('nav');
    const nextGrid = rotateCircuitTile(grid, r, c);
    const nextMoves = moves + 1;
    setGrid(nextGrid);
    setMoves(nextMoves);

    const nextPower = evaluateCircuitPower(nextGrid);
    if (nextPower.poweredOutput && !doneRef.current) {
      doneRef.current = true;
      playDatapadTone('victory');
      const finalScore = scoreAstromechCircuit(nextMoves, nextPower.boostersPowered, true);
      window.setTimeout(() => onFinish(true, finalScore), 520);
    }
  };

  return (
    <div className="space-y-3" data-testid="astromech-circuit-game">
      <RunMeter label="Boosters" value={power.boostersPowered} max={2}
        cue={poweredSet.size + ' tiles powered · ' + moves + ' moves'} />
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#243447] bg-[#0B141F] px-2.5 py-1 font-mono-tabular text-[10px]">
        <span className="text-[#7DD3FC] font-bold uppercase">
          {equipment ? scenario.label : `Astromech Interface: ${eraLore.companionDroid}`}
        </span>
        <span className="text-[#E0A43E] uppercase">{equipment ? `Device: ${scenario.subject}` : `Bus: ${eraLore.allied.capitalShip}`}</span>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2 font-mono-tabular text-xs">
        <span className="text-[#38BDF8]">
          IN (TOP-LEFT) → OUT (BOTTOM-RIGHT) · MOVES: {moves}
        </span>
        <span className="text-[#E0A43E]">
          BOOSTERS POWERED: {power.boostersPowered}/2 · {power.poweredOutput ? 'ONLINE!' : 'ROUTING'}
        </span>
      </div>

      <div className="relative overflow-hidden rounded-2xl border border-slate-700/80 p-3.5 space-y-2.5">
        <BackdropCanvas backdrop="durasteel" dim={0.58} moteCount={8} moteColor="rgba(56,189,248,0.35)" />
        <div className="relative flex items-center justify-between font-mono-tabular text-[10px] uppercase text-[#7DD3FC]">
          <span>▶ POWER INTAKE (ROW 1, COL 1 WEST)</span>
          <span className={power.poweredOutput ? 'text-[#4EBA87] font-bold' : 'text-[#94A3B8]'}>
            {equipment ? 'DEVICE RELAY' : 'HYPERDRIVE RELAY'} (ROW 4, COL 4 EAST) ▶
          </span>
        </div>

        <div className="relative grid grid-cols-4 gap-2 max-w-[336px] mx-auto">
          {grid.map((row, r) =>
            row.map((tile, c) => {
              const key = `${r},${c}`;
              const powered = poweredSet.has(key);
              const [n, e, s, w] = getTilePorts(tile);
              const isIntake = r === 0 && c === 0;
              const isRelay = r === 3 && c === 3;

              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => handleRotate(r, c)}
                  aria-label={`Rotate ${equipment ? scenario.subject + ' ' : ''}conduit row ${r + 1} col ${c + 1}`}
                  aria-description={[powered ? 'Powered' : 'Offline', tile.booster ? 'Booster' : '',
                    n && 'North', e && 'East', s && 'South', w && 'West'].filter(Boolean).join(' ')}
                  className={`relative aspect-square rounded-xl border p-1 transition-all active:scale-95 ${
                    powered
                      ? 'border-[#38BDF8]/80 bg-[#0D2234] shadow-[0_0_14px_rgba(56,189,248,0.28)]'
                      : tile.booster
                        ? 'border-[#E0A43E]/55 bg-[#1B160D] hover:border-[#E0A43E]'
                        : 'border-[#253447] bg-[#0D1622] hover:border-[#4EA8DE]'
                  }`}
                >
                  <ConduitTileCanvas
                    ports={[n, e, s, w]}
                    powered={powered}
                    booster={tile.booster}
                    isIntake={isIntake}
                    isRelay={isRelay}
                    relayLit={power.poweredOutput}
                  />
                </button>
              );
            })
          )}
        </div>
        <p className="text-[11px] text-center text-[#94A3B8]">
          Tap any conduit tile to rotate 90° clockwise. Route cyan power from the green Intake arrow to {equipment ? `the ${scenario.subject} relay` : 'the gold Relay arrow'} (lit ⚡ Boosters add bonus mastery!).
        </p>
      </div>
    </div>
  );
};
