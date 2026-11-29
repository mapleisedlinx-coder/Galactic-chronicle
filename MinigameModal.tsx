import React, { useEffect, useRef, useState } from 'react';
import { Crosshair, Cpu, Shield, Sparkles, Swords, X, Zap } from 'lucide-react';
import type { MinigameType } from '../engine/types';
import { playDatapadTone } from '../engine/sound';

export interface ActiveMinigameConfig {
  mode: 'fun' | 'job' | 'crime' | 'escape';
  id: string;
  type: MinigameType;
  title: string;
  subtitle: string;
}

interface MinigameModalProps {
  config: ActiveMinigameConfig;
  onComplete: (result: { won: boolean; score: number }) => void;
  onCancel: () => void;
}

// 1. Corellian Spike Sabacc
const SabaccGame: React.FC<{ onFinish: (won: boolean, score: number) => void }> = ({
  onFinish,
}) => {
  const drawCard = () => {
    const deck = [-6, -5, -4, -3, -2, -1, 1, 2, 3, 4, 5, 6];
    return deck[Math.floor(Math.random() * deck.length)];
  };

  const [hand, setHand] = useState<number[]>(() => [drawCard(), drawCard()]);
  const [dealerHand] = useState<number[]>(() => [drawCard(), drawCard()]);
  const [round, setRound] = useState(1);
  const [finished, setFinished] = useState(false);

  const playerTotal = hand.reduce((s, n) => s + n, 0);
  const dealerTotal = dealerHand.reduce((s, n) => s + n, 0);

  const conclude = (finalHand: number[]) => {
    if (finished) return;
    setFinished(true);
    const pTot = finalHand.reduce((s, n) => s + n, 0);
    const pDist = Math.abs(pTot);
    const dDist = Math.abs(dealerTotal);
    const won = pDist <= dDist;
    const score = Math.max(10, 100 - pDist * 14);
    playDatapadTone(won ? 'promote' : 'alert');
    window.setTimeout(() => onFinish(won, score), 900);
  };

  const handleDraw = () => {
    playDatapadTone('tap');
    const next = [...hand, drawCard()];
    setHand(next);
    if (round >= 3) {
      conclude(next);
    } else {
      setRound((r) => r + 1);
    }
  };

  const handleSwap = () => {
    playDatapadTone('tap');
    const next = [...hand];
    // Replace card furthest from zero
    let worstIdx = 0;
    for (let i = 1; i < next.length; i++) {
      if (Math.abs(next[i]) > Math.abs(next[worstIdx])) worstIdx = i;
    }
    next[worstIdx] = drawCard();
    setHand(next);
    if (round >= 3) {
      conclude(next);
    } else {
      setRound((r) => r + 1);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between text-xs text-[#94A3B8] font-mono-tabular">
        <span>Round {round} of 3</span>
        <span>Goal: Closest to 0 (Pure Sabacc)</span>
      </div>

      <div className="rounded-xl border border-[#253142] bg-[#0B1017] p-4 space-y-3">
        <div className="text-xs text-[#94A3B8]">Your Sabacc Staves</div>
        <div className="flex flex-wrap items-center gap-2.5">
          {hand.map((val, idx) => (
            <div
              key={`${idx}_${val}`}
              className={`w-14 h-20 rounded-lg border flex flex-col items-center justify-center font-mono-tabular text-xl font-bold ${
                val > 0
                  ? 'border-[#38BDF8]/50 bg-[#0F2030] text-[#7DD3FC]'
                  : 'border-[#E0A43E]/50 bg-[#241B10] text-[#F4D18C]'
              }`}
            >
              {val > 0 ? `+${val}` : val}
            </div>
          ))}
        </div>
        <div className="font-mono-tabular text-sm text-white pt-1">
          Current Sum:{' '}
          <span className={playerTotal === 0 ? 'text-[#4EBA87] font-bold' : 'text-[#E0A43E] font-bold'}>
            {playerTotal > 0 ? `+${playerTotal}` : playerTotal}
          </span>
        </div>
      </div>

      {finished ? (
        <div className="rounded-xl border border-[#E0A43E]/40 bg-[#171E28] p-3 text-sm text-center text-white">
          Dealer revealed <strong className="font-mono-tabular">{dealerTotal}</strong> vs your{' '}
          <strong className="font-mono-tabular">{playerTotal}</strong> —{' '}
          {Math.abs(playerTotal) <= Math.abs(dealerTotal) ? (
            <span className="text-[#4EBA87] font-bold">You Win the Pot!</span>
          ) : (
            <span className="text-[#F2A0A5] font-bold">Dealer Takes the Hand</span>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-3 gap-2">
          <button
            type="button"
            onClick={handleDraw}
            className="min-h-[48px] rounded-xl border border-[#2C3A4F] bg-[#16202C] text-xs font-semibold text-white hover:border-[#E0A43E]"
          >
            Draw Card
          </button>
          <button
            type="button"
            onClick={handleSwap}
            className="min-h-[48px] rounded-xl border border-[#2C3A4F] bg-[#16202C] text-xs font-semibold text-white hover:border-[#E0A43E]"
          >
            Swap Worst
          </button>
          <button
            type="button"
            onClick={() => conclude(hand)}
            className="min-h-[48px] rounded-xl bg-[#E0A43E] text-xs font-bold text-[#0B0F14] hover:bg-[#EBBA61]"
          >
            Stand & Reveal
          </button>
        </div>
      )}
    </div>
  );
};

// 2. Smuggler / Swoop 3-Lane Evasion Run
const SmugglerRunGame: React.FC<{ onFinish: (won: boolean, score: number) => void }> = ({
  onFinish,
}) => {
  const TOTAL_GATES = 5;
  const makeSafeLane = () => Math.floor(Math.random() * 3);
  const [gate, setGate] = useState(1);
  const [safeLane, setSafeLane] = useState<number>(() => makeSafeLane());
  const [hits, setHits] = useState(0);
  const [shields, setShields] = useState(2);
  const [timeLeft, setTimeLeft] = useState(12);
  const doneRef = useRef(false);

  useEffect(() => {
    const id = window.setInterval(() => {
      setTimeLeft((t) => {
        if (t <= 1) {
          window.clearInterval(id);
          if (!doneRef.current) {
            doneRef.current = true;
            onFinish(false, 25);
          }
          return 0;
        }
        return t - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [onFinish]);

  const pickLane = (lane: number) => {
    if (doneRef.current) return;
    if (lane === safeLane) {
      playDatapadTone('tap');
      const nextHits = hits + 1;
      setHits(nextHits);
      if (gate >= TOTAL_GATES) {
        doneRef.current = true;
        playDatapadTone('promote');
        onFinish(true, 70 + shields * 15);
        return;
      }
      setGate((g) => g + 1);
      setSafeLane(makeSafeLane());
    } else {
      playDatapadTone('alert');
      const nextShields = shields - 1;
      setShields(nextShields);
      if (nextShields <= 0) {
        doneRef.current = true;
        onFinish(false, hits * 15);
        return;
      }
      setSafeLane(makeSafeLane());
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between font-mono-tabular text-xs text-[#94A3B8]">
        <span>Gate {gate}/{TOTAL_GATES}</span>
        <span>Shields: {'●'.repeat(shields)}{'○'.repeat(Math.max(0, 2 - shields))}</span>
        <span className="text-[#E0A43E]">{timeLeft}s</span>
      </div>

      <p className="text-xs text-[#CBD5E1]">
        Tap the <strong className="text-[#4EBA87]">CLEAR VECTOR</strong> lane to weave past hazards!
      </p>

      <div className="grid grid-cols-3 gap-3">
        {['Port', 'Center', 'Starboard'].map((label, idx) => {
          const isSafe = idx === safeLane;
          return (
            <button
              key={label}
              type="button"
              onClick={() => pickLane(idx)}
              className={`min-h-[96px] rounded-xl border p-3 flex flex-col items-center justify-center gap-2 transition-transform active:scale-95 ${
                isSafe
                  ? 'border-[#4EBA87] bg-[#10261F] text-[#7BE3B5]'
                  : 'border-[#5A2429] bg-[#221216] text-[#F29C9C]'
              }`}
            >
              <span className="text-xs font-mono-tabular uppercase">{label}</span>
              <span className="text-sm font-bold">{isSafe ? 'CLEAR' : 'HAZARD'}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
};

// 3. Starfighter / Bounty Targeting HUD Lock
const StarfighterLockGame: React.FC<{ onFinish: (won: boolean, score: number) => void }> = ({
  onFinish,
}) => {
  const TARGET_GOAL = 5;
  const [targetIdx, setTargetIdx] = useState(() => Math.floor(Math.random() * 9));
  const [locked, setLocked] = useState(0);
  const [timeLeft, setTimeLeft] = useState(11);
  const doneRef = useRef(false);

  useEffect(() => {
    const id = window.setInterval(() => {
      setTimeLeft((t) => {
        if (t <= 1) {
          window.clearInterval(id);
          if (!doneRef.current) {
            doneRef.current = true;
            onFinish(false, locked * 16);
          }
          return 0;
        }
        return t - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [locked, onFinish]);

  const tapCell = (idx: number) => {
    if (doneRef.current) return;
    if (idx === targetIdx) {
      playDatapadTone('tap');
      const next = locked + 1;
      setLocked(next);
      if (next >= TARGET_GOAL) {
        doneRef.current = true;
        playDatapadTone('promote');
        onFinish(true, 65 + timeLeft * 4);
        return;
      }
      let nextIdx = Math.floor(Math.random() * 9);
      if (nextIdx === idx) nextIdx = (nextIdx + 1) % 9;
      setTargetIdx(nextIdx);
    } else {
      playDatapadTone('alert');
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between font-mono-tabular text-xs text-[#94A3B8]">
        <span>Locks Acquired: {locked}/{TARGET_GOAL}</span>
        <span className="text-[#E0A43E]">{timeLeft}s remaining</span>
      </div>

      <div className="grid grid-cols-3 gap-2.5">
        {Array.from({ length: 9 }).map((_, idx) => {
          const isHostile = idx === targetIdx;
          return (
            <button
              key={idx}
              type="button"
              onClick={() => tapCell(idx)}
              aria-label={isHostile ? 'Lock hostile target' : 'Empty sector'}
              className={`min-h-[68px] rounded-xl border flex flex-col items-center justify-center transition-all active:scale-95 ${
                isHostile
                  ? 'border-[#E0A43E] bg-[#2D1F0D] text-[#F4D18C] shadow-[0_0_16px_rgba(224,164,62,0.3)]'
                  : 'border-[#1F2A38] bg-[#0D131B] text-[#334155]'
              }`}
            >
              <Crosshair className={`w-5 h-5 ${isHostile ? 'animate-pulse' : 'opacity-30'}`} />
              <span className="font-mono-tabular text-[10px] mt-1">
                {isHostile ? 'LOCK' : `0${idx + 1}`}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
};

// 4. Slicer Security Override (4-step memory sequence)
const SlicerOverrideGame: React.FC<{ onFinish: (won: boolean, score: number) => void }> = ({
  onFinish,
}) => {
  const NODES = ['A7', 'C4', 'F9', 'X2'];
  const [sequence] = useState<number[]>(() =>
    Array.from({ length: 4 }, () => Math.floor(Math.random() * 4))
  );
  const [phase, setPhase] = useState<'showing' | 'input' | 'done'>('showing');
  const [litNode, setLitNode] = useState<number | null>(null);
  const [inputIdx, setInputIdx] = useState(0);

  useEffect(() => {
    if (phase !== 'showing') return;
    let step = 0;
    const timeouts: number[] = [];

    const runStep = () => {
      if (step >= sequence.length) {
        setLitNode(null);
        setPhase('input');
        return;
      }
      setLitNode(sequence[step]);
      playDatapadTone('tap');
      const off = window.setTimeout(() => {
        setLitNode(null);
        step += 1;
        const nextT = window.setTimeout(runStep, 240);
        timeouts.push(nextT);
      }, 480);
      timeouts.push(off);
    };

    const startT = window.setTimeout(runStep, 320);
    timeouts.push(startT);
    return () => timeouts.forEach((t) => window.clearTimeout(t));
  }, [phase, sequence]);

  const tapNode = (nodeIdx: number) => {
    if (phase !== 'input') return;
    setLitNode(nodeIdx);
    window.setTimeout(() => setLitNode(null), 180);

    if (nodeIdx === sequence[inputIdx]) {
      playDatapadTone('tap');
      const next = inputIdx + 1;
      setInputIdx(next);
      if (next >= sequence.length) {
        setPhase('done');
        playDatapadTone('promote');
        window.setTimeout(() => onFinish(true, 95), 400);
      }
    } else {
      setPhase('done');
      playDatapadTone('alert');
      window.setTimeout(() => onFinish(false, inputIdx * 20), 400);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between font-mono-tabular text-xs">
        <span className="text-[#4EA8DE]">
          {phase === 'showing'
            ? 'Memorize Cipher Sequence...'
            : phase === 'input'
              ? `Repeat Sequence (${inputIdx}/${sequence.length})`
              : 'Signal Processed'}
        </span>
        <span className="text-[#94A3B8]">
          Keys: {sequence.map((s, i) => (i < inputIdx ? NODES[s] : '••')).join(' - ')}
        </span>
      </div>

      <div className="grid grid-cols-2 gap-3">
        {NODES.map((code, idx) => {
          const active = litNode === idx;
          return (
            <button
              key={code}
              type="button"
              disabled={phase !== 'input'}
              onClick={() => tapNode(idx)}
              className={`min-h-[76px] rounded-xl border font-mono-tabular text-lg font-bold transition-all ${
                active
                  ? 'border-[#4EA8DE] bg-[#163650] text-white scale-[0.98] shadow-[0_0_18px_rgba(78,168,222,0.45)]'
                  : 'border-[#253142] bg-[#0F1620] text-[#94A3B8] hover:border-[#4EA8DE]/60'
              }`}
            >
              NODE {code}
            </button>
          );
        })}
      </div>
    </div>
  );
};

// 5. Lightsaber / Close-Quarters Combat Duel (3-round stance telegraph)
const DUEL_ROUNDS = [
  {
    telegraph: 'Opponent raises for a heavy Overhead Cleave!',
    correct: 'soresu',
  },
  {
    telegraph: 'Opponent locks into a tight Defensive Guard!',
    correct: 'makashi',
  },
  {
    telegraph: 'Opponent lunges with a reckless Flank Feint!',
    correct: 'djemso',
  },
];

const LightsaberDuelGame: React.FC<{ onFinish: (won: boolean, score: number) => void }> = ({
  onFinish,
}) => {
  const [roundIdx, setRoundIdx] = useState(0);
  const [wins, setWins] = useState(0);
  const [note, setNote] = useState<string | null>(null);
  const [seq] = useState(() =>
    Array.from({ length: 3 }, () => DUEL_ROUNDS[Math.floor(Math.random() * DUEL_ROUNDS.length)])
  );

  const pickForm = (form: string) => {
    const current = seq[roundIdx];
    const hit = form === current.correct;
    const nextWins = wins + (hit ? 1 : 0);
    setWins(nextWins);
    setNote(hit ? 'Clean counter-strike! Advantage yours.' : 'Opponent slipped your guard!');
    playDatapadTone(hit ? 'tap' : 'alert');

    if (roundIdx + 1 >= seq.length) {
      const won = nextWins >= 2;
      window.setTimeout(() => {
        playDatapadTone(won ? 'promote' : 'alert');
        onFinish(won, nextWins * 33);
      }, 500);
    } else {
      setRoundIdx((r) => r + 1);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between font-mono-tabular text-xs text-[#94A3B8]">
        <span>Exchange {roundIdx + 1} of 3</span>
        <span className="text-[#4EBA87]">Bouts Won: {wins}</span>
      </div>

      <div className="rounded-xl border border-[#2C3A4F] bg-[#0D131B] p-4 space-y-1.5">
        <div className="text-xs font-mono-tabular uppercase text-[#E0A43E]">Enemy Telegraph</div>
        <div className="text-sm font-semibold text-white">{seq[roundIdx].telegraph}</div>
        {note && <div className="text-xs text-[#94A3B8] pt-1">{note}</div>}
      </div>

      <div className="space-y-2">
        <button
          type="button"
          onClick={() => pickForm('soresu')}
          className="w-full min-h-[48px] rounded-xl border border-[#253142] bg-[#16202C] px-4 text-left hover:border-[#4EA8DE]"
        >
          <div className="text-sm font-semibold text-white">Soresu Parry</div>
          <div className="text-[11px] text-[#94A3B8]">Counters Overhead Cleave</div>
        </button>
        <button
          type="button"
          onClick={() => pickForm('makashi')}
          className="w-full min-h-[48px] rounded-xl border border-[#253142] bg-[#16202C] px-4 text-left hover:border-[#E0A43E]"
        >
          <div className="text-sm font-semibold text-white">Makashi Feint</div>
          <div className="text-[11px] text-[#94A3B8]">Breaks Defensive Guard</div>
        </button>
        <button
          type="button"
          onClick={() => pickForm('djemso')}
          className="w-full min-h-[48px] rounded-xl border border-[#253142] bg-[#16202C] px-4 text-left hover:border-[#4EBA87]"
        >
          <div className="text-sm font-semibold text-white">Djem So Riposte</div>
          <div className="text-[11px] text-[#94A3B8]">Punishes Flank Feint</div>
        </button>
      </div>
    </div>
  );
};

// 6. Hyperdrive / Kyber Resonance Calibration (3 oscillating meters)
const HyperdriveCalibGame: React.FC<{ onFinish: (won: boolean, score: number) => void }> = ({
  onFinish,
}) => {
  const [stage, setStage] = useState(0);
  const [pos, setPos] = useState(15);
  const [hits, setHits] = useState(0);
  const dirRef = useRef(1);
  const doneRef = useRef(false);

  useEffect(() => {
    const id = window.setInterval(() => {
      setPos((p) => {
        const speed = 3.2 + stage * 0.9;
        let next = p + dirRef.current * speed;
        if (next >= 96) {
          next = 96;
          dirRef.current = -1;
        } else if (next <= 4) {
          next = 4;
          dirRef.current = 1;
        }
        return next;
      });
    }, 32);
    return () => window.clearInterval(id);
  }, [stage]);

  const lockDial = () => {
    if (doneRef.current) return;
    const inZone = pos >= 34 && pos <= 66;
    const nextHits = hits + (inZone ? 1 : 0);
    setHits(nextHits);
    playDatapadTone(inZone ? 'tap' : 'alert');

    if (stage + 1 >= 3) {
      doneRef.current = true;
      const won = nextHits >= 2;
      playDatapadTone(won ? 'promote' : 'alert');
      window.setTimeout(() => onFinish(won, nextHits * 33), 350);
    } else {
      setStage((s) => s + 1);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between font-mono-tabular text-xs text-[#94A3B8]">
        <span>Coupling {stage + 1} of 3</span>
        <span className="text-[#4EBA87]">Aligned: {hits}/3</span>
      </div>

      <div className="space-y-2">
        <div className="relative h-12 w-full rounded-xl border border-[#2C3A4F] bg-[#0B1017] overflow-hidden">
          {/* Sweet spot 34% - 66% */}
          <div
            className="absolute top-0 bottom-0 bg-[#4EBA87]/25 border-x border-[#4EBA87]"
            style={{ left: '34%', width: '32%' }}
          />
          {/* Moving marker */}
          <div
            className="absolute top-1 bottom-1 w-2.5 rounded-sm bg-[#E0A43E] shadow-[0_0_12px_#E0A43E]"
            style={{ left: `calc(${pos}% - 5px)` }}
          />
        </div>
        <div className="text-center font-mono-tabular text-xs text-[#94A3B8]">
          Tap LOCK while the amber needle passes through the emerald band
        </div>
      </div>

      <button
        type="button"
        onClick={lockDial}
        className="w-full min-h-[52px] rounded-xl bg-[#E0A43E] text-sm font-bold text-[#0B0F14] hover:bg-[#EBBA61] active:scale-[0.98]"
      >
        LOCK FREQUENCY ({stage + 1}/3)
      </button>
    </div>
  );
};

// 7. Senate Diplomacy & Dejarik Tactical Counter
const TACTIC_PROMPTS = [
  {
    prompt: 'Rival opens with an Aggressive Brute Push (Savrip / Tariff Threat).',
    correct: 'flank',
  },
  {
    prompt: 'Rival stalls behind a Bureaucratic Shield Wall (Ngok / Filibuster).',
    correct: 'leverage',
  },
  {
    prompt: 'Rival attempts a Cunning Side-Flank Gambit (Strider / Backroom Deal).',
    correct: 'pressure',
  },
];

const DiplomacyDejarikGame: React.FC<{ onFinish: (won: boolean, score: number) => void }> = ({
  onFinish,
}) => {
  const [roundIdx, setRoundIdx] = useState(0);
  const [wins, setWins] = useState(0);
  const [seq] = useState(() =>
    Array.from({ length: 3 }, (_, i) => TACTIC_PROMPTS[(i + Math.floor(Math.random() * 3)) % 3])
  );

  const pick = (move: string) => {
    const ok = move === seq[roundIdx].correct;
    const nextWins = wins + (ok ? 1 : 0);
    setWins(nextWins);
    playDatapadTone(ok ? 'tap' : 'alert');
    if (roundIdx + 1 >= seq.length) {
      const won = nextWins >= 2;
      window.setTimeout(() => {
        playDatapadTone(won ? 'promote' : 'alert');
        onFinish(won, nextWins * 33);
      }, 350);
    } else {
      setRoundIdx((r) => r + 1);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between font-mono-tabular text-xs text-[#94A3B8]">
        <span>Move {roundIdx + 1} of 3</span>
        <span className="text-[#4EBA87]">Points: {wins}</span>
      </div>

      <div className="rounded-xl border border-[#2C3A4F] bg-[#0D131B] p-4">
        <div className="text-xs font-mono-tabular uppercase text-[#4EA8DE] mb-1">Board Readout</div>
        <div className="text-sm font-semibold text-white">{seq[roundIdx].prompt}</div>
      </div>

      <div className="space-y-2">
        <button
          type="button"
          onClick={() => pick('flank')}
          className="w-full min-h-[48px] rounded-xl border border-[#253142] bg-[#16202C] px-4 text-left hover:border-[#4EA8DE]"
        >
          <div className="text-sm font-semibold text-white">Agile Flank Counter</div>
          <div className="text-[11px] text-[#94A3B8]">Outmaneuvers Aggressive Brute Push</div>
        </button>
        <button
          type="button"
          onClick={() => pick('leverage')}
          className="w-full min-h-[48px] rounded-xl border border-[#253142] bg-[#16202C] px-4 text-left hover:border-[#E0A43E]"
        >
          <div className="text-sm font-semibold text-white">Coalition Leverage Play</div>
          <div className="text-[11px] text-[#94A3B8]">Shatters Bureaucratic Shield Wall</div>
        </button>
        <button
          type="button"
          onClick={() => pick('pressure')}
          className="w-full min-h-[48px] rounded-xl border border-[#253142] bg-[#16202C] px-4 text-left hover:border-[#4EBA87]"
        >
          <div className="text-sm font-semibold text-white">Direct Center Pressure</div>
          <div className="text-[11px] text-[#94A3B8]">Shuts down Cunning Side-Flank Gambit</div>
        </button>
      </div>
    </div>
  );
};

export const MinigameModal: React.FC<MinigameModalProps> = ({
  config,
  onComplete,
  onCancel,
}) => {
  const iconMap: Record<MinigameType, React.ReactNode> = {
    sabacc: <Sparkles className="w-5 h-5 text-[#E0A43E]" />,
    smuggler_run: <Zap className="w-5 h-5 text-[#4EBA87]" />,
    starfighter_lock: <Crosshair className="w-5 h-5 text-[#E0A43E]" />,
    slicer_override: <Cpu className="w-5 h-5 text-[#4EA8DE]" />,
    lightsaber_duel: <Swords className="w-5 h-5 text-[#F4A6A6]" />,
    hyperdrive_calib: <Shield className="w-5 h-5 text-[#4EBA87]" />,
    diplomacy_senate: <Sparkles className="w-5 h-5 text-[#4EA8DE]" />,
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="minigame-modal-title"
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/85 sm:p-6"
    >
      <div className="w-full max-w-md max-h-[92dvh] overflow-y-auto rounded-t-2xl sm:rounded-2xl border border-[#2C3A4F] bg-[#111720] p-5 text-[#E6EDF5] shadow-2xl space-y-4">
        <div className="flex items-start justify-between gap-3 border-b border-[#1E2937] pb-3.5">
          <div className="flex items-start gap-2.5 min-w-0">
            <div className="mt-0.5 shrink-0">{iconMap[config.type]}</div>
            <div className="min-w-0">
              <div className="font-mono-tabular text-[11px] uppercase tracking-wider text-[#E0A43E]">
                {config.mode === 'job'
                  ? 'Duty Minigame'
                  : config.mode === 'crime'
                    ? 'Underworld Heist'
                    : config.mode === 'escape'
                      ? 'Prison Breakout Override'
                      : 'Holo-Minigame'}
              </div>
              <h2
                id="minigame-modal-title"
                className="font-display text-xl font-bold tracking-wide text-white leading-snug"
              >
                {config.title}
              </h2>
              <p className="text-xs text-[#94A3B8] mt-0.5">{config.subtitle}</p>
            </div>
          </div>
          <button
            type="button"
            aria-label="Abort minigame"
            onClick={onCancel}
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg text-[#94A3B8] hover:bg-[#19222E] hover:text-white shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {config.type === 'sabacc' && (
          <SabaccGame onFinish={(won, score) => onComplete({ won, score })} />
        )}
        {config.type === 'smuggler_run' && (
          <SmugglerRunGame onFinish={(won, score) => onComplete({ won, score })} />
        )}
        {config.type === 'starfighter_lock' && (
          <StarfighterLockGame onFinish={(won, score) => onComplete({ won, score })} />
        )}
        {config.type === 'slicer_override' && (
          <SlicerOverrideGame onFinish={(won, score) => onComplete({ won, score })} />
        )}
        {config.type === 'lightsaber_duel' && (
          <LightsaberDuelGame onFinish={(won, score) => onComplete({ won, score })} />
        )}
        {config.type === 'hyperdrive_calib' && (
          <HyperdriveCalibGame onFinish={(won, score) => onComplete({ won, score })} />
        )}
        {config.type === 'diplomacy_senate' && (
          <DiplomacyDejarikGame onFinish={(won, score) => onComplete({ won, score })} />
        )}
      </div>
    </div>
  );
};
