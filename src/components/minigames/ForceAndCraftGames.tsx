import { RunMeter } from './RunMeter';
import React, { useEffect, useRef, useState } from 'react';
import { getEraCombatLore, type ResolvedEraCombatLore } from '../../engine/eraLoreProfile';
import {
  computeWaveCoherence,
  evaluateBeskarStrike,
  getBeskarBandForFold,
  quenchBeskarHeat,
} from '../../engine/minigameLogic';
import { playDatapadTone } from '../../engine/sound';
import {
  createStarfield,
  drawFacetedMonolith,
  drawHoloScanlinesAndBrackets,
  drawSpaceBackdrop,
} from './shared';

// ============================================================================
// 17. MANDALORIAN BESKAR FORGE (3 Narrowing Fold Windows + Oil Quench [Q] + Integrity!)
// ============================================================================
export const BeskarForgingGame: React.FC<{
  onFinish: (won: boolean, score: number) => void;
  lore?: ResolvedEraCombatLore;
}> = ({ onFinish, lore }) => {
  const eraLore = lore ?? getEraCombatLore();
  const [heat, setHeat] = useState(34);
  const [progress, setProgress] = useState(0);
  const [integrity, setIntegrity] = useState(100);
  const [foldIndex, setFoldIndex] = useState(0);
  const [strikesLeft, setStrikesLeft] = useState(5);
  const [status, setStatus] = useState(
    'Stoke the crucible into the tempering band, strike with the hammer, or Quench [Q] if overheated!'
  );
  const [sparkPulse, setSparkPulse] = useState(false);

  const stokeHeldRef = useRef(false);
  const heatRef = useRef(34);
  const scoreRef = useRef(22);
  const progRef = useRef(0);
  const integrityRef = useRef(100);
  const foldRef = useRef(0);
  const strikesRef = useRef(5);
  const doneRef = useRef(false);

  useEffect(() => {
    let last = performance.now();
    let raf = 0;
    const tick = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - last) / 1000));
      last = now;
      if (!doneRef.current) {
        const delta = stokeHeldRef.current ? 48 * dt : -18 * dt;
        heatRef.current = Math.max(12, Math.min(98, heatRef.current + delta));
        setHeat(Math.round(heatRef.current));
      }
      raf = window.requestAnimationFrame(tick);
    };
    raf = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(raf);
  }, []);

  const handleQuench = () => {
    if (doneRef.current) return;
    heatRef.current = quenchBeskarHeat(heatRef.current);
    setHeat(heatRef.current);
    setStatus('Oil Quench hissed! Crucible cooled by 28% for safe tempering.');
    playDatapadTone('train');
  };

  const hammerIngot = () => {
    if (doneRef.current) return;
    const band = getBeskarBandForFold(foldRef.current);
    const res = evaluateBeskarStrike(heatRef.current, band.min, band.max);
    progRef.current = Math.min(100, progRef.current + res.progressGain);
    scoreRef.current = Math.min(100, scoreRef.current + res.scoreDelta);
    integrityRef.current = Math.max(0, integrityRef.current + res.integrityDelta);
    strikesRef.current -= 1;

    const nextFold = progRef.current >= 68 ? 2 : progRef.current >= 34 ? 1 : 0;
    foldRef.current = nextFold;

    setProgress(progRef.current);
    setIntegrity(integrityRef.current);
    setFoldIndex(nextFold);
    setStrikesLeft(strikesRef.current);
    setSparkPulse(true);
    window.setTimeout(() => setSparkPulse(false), 260);

    if (res.quality === 'perfect') {
      setStatus('PURE BESKAR RING! Masterwork strike (+34% forged)!');
      playDatapadTone('forge');
    } else if (res.quality === 'good') {
      setStatus('Solid hammer blow inside the tempering band (+25%).');
      playDatapadTone('hit');
    } else if (res.quality === 'overheated') {
      setStatus('Crucible overheated — alloy blistered (-26% Integrity)! Use Oil Quench [Q]!');
      playDatapadTone('hazard');
    } else {
      setStatus(`Ingot too cool — stoke bellows into ${band.min}–${band.max}%!`);
      playDatapadTone('hazard');
    }

    heatRef.current = Math.max(18, heatRef.current - 12);

    if (integrityRef.current <= 0) {
      doneRef.current = true;
      playDatapadTone('alert');
      window.setTimeout(() => onFinish(false, Math.max(15, Math.round(progRef.current * 0.5))), 500);
    } else if (progRef.current >= 100) {
      doneRef.current = true;
      playDatapadTone('victory');
      const finalScore = Math.min(
        100,
        Math.max(82, Math.round(scoreRef.current + integrityRef.current * 0.12))
      );
      window.setTimeout(() => onFinish(true, finalScore), 520);
    } else if (strikesRef.current <= 0) {
      doneRef.current = true;
      const won = progRef.current >= 75 && integrityRef.current >= 40;
      playDatapadTone(won ? 'promote' : 'alert');
      window.setTimeout(() => onFinish(won, progRef.current), 520);
    }
  };

  useEffect(() => {
    const onDown = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() === 'w' || e.key === 'ArrowUp') {
        stokeHeldRef.current = true;
      } else if (e.key.toLowerCase() === 'q') {
        handleQuench();
      } else if (e.key === ' ' || e.key === 'Enter') {
        e.preventDefault();
        if (!e.repeat) hammerIngot();
      }
    };
    const onUp = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() === 'w' || e.key === 'ArrowUp') {
        stokeHeldRef.current = false;
      }
    };
    window.addEventListener('keydown', onDown);
    const release = () => { stokeHeldRef.current = false; };
    window.addEventListener('blur', release);
    window.addEventListener('keyup', onUp);
    return () => {
      window.removeEventListener('keydown', onDown);
      window.removeEventListener('blur', release);
      window.removeEventListener('keyup', onUp);
    };
  });

  const activeBand = getBeskarBandForFold(foldIndex);
  const inZone = heat >= activeBand.min && heat <= activeBand.max;

  return (
    <div className="space-y-3.5" data-testid="beskar-forging-game">
      <RunMeter label="Forged" value={progress} max={100}
        cue={integrity < 40 ? 'Fragile · time each strike' : progress >= 75 ? 'Hold integrity above 40' : 'Aim for at least 75'} alert={integrity < 40} />
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#3C2C22] bg-[#160F0B] px-2.5 py-1 font-mono-tabular text-[10px]">
        <span className="text-[#F4D18C] font-bold uppercase">
          Mandalorian Covert Foundry · {eraLore.eraLabel}
        </span>
        <span className="text-[#7DD3FC] uppercase">Armor Plate: {eraLore.allied.squadUnit}</span>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2 font-mono-tabular text-xs">
        <span className="text-[#4EBA87]">
          FOLD {foldIndex + 1}/3 · FORGED: {progress}%
        </span>
        <span className={integrity < 50 ? 'text-[#F07171] font-bold' : 'text-[#38BDF8]'}>
          INTEGRITY: {integrity}%
        </span>
        <span className="text-[#E0A43E]">STRIKES LEFT: {strikesLeft}</span>
      </div>

      <div className="rounded-2xl border border-[#3C2C22] bg-[#140E0C] p-4 space-y-3">
        <svg viewBox="0 0 360 110" className="w-full h-26 rounded-lg">
          <defs>
            <radialGradient id="forgeEmber" cx="50%" cy="62%" r="55%">
              <stop offset="0%" stopColor={heat > activeBand.max ? '#EF4444' : '#F59E0B'} stopOpacity="0.45" />
              <stop offset="100%" stopColor="#140E0C" stopOpacity="0" />
            </radialGradient>
            <linearGradient id="ingotMolten" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor={heat > activeBand.max ? '#DC2626' : inZone ? '#D97706' : '#7C2D12'} />
              <stop offset="50%" stopColor={heat > activeBand.max ? '#FCA5A5' : inZone ? '#FDE047' : '#C2410C'} />
              <stop offset="100%" stopColor={heat > activeBand.max ? '#DC2626' : inZone ? '#D97706' : '#7C2D12'} />
            </linearGradient>
          </defs>
          <rect x="0" y="0" width="360" height="110" fill="url(#forgeEmber)" />
          {/* Mandalorian Horned Anvil */}
          <path d="M44 74 L90 70 L270 70 L316 74 L286 90 L74 90 Z" fill="#1E293B" stroke="#64748B" strokeWidth="1.6" />
          <rect x="112" y="90" width="136" height="12" rx="2" fill="#0F172A" stroke="#475569" strokeWidth="1.2" />
          {/* Molten Beskar Ingot with Damascus Wave Striations */}
          <rect
            x="112"
            y="46"
            width="136"
            height="24"
            rx="5"
            fill="url(#ingotMolten)"
            stroke="#FEF08A"
            strokeWidth="2"
          />
          <path d="M124 54 Q150 50 180 54 T236 54" fill="none" stroke="#FFFBEB" strokeOpacity="0.55" strokeWidth="1.2" />
          <path d="M128 61 Q155 57 180 61 T232 61" fill="none" stroke="#FFFBEB" strokeOpacity="0.45" strokeWidth="1.2" />
          {sparkPulse && (
            <g transform="translate(180,44)">
              <circle r="24" fill="#FDE047" opacity="0.52" />
              <line x1="-34" y1="-18" x2="34" y2="14" stroke="#FEF08A" strokeWidth="2.8" />
              <line x1="34" y1="-18" x2="-34" y2="14" stroke="#FB923C" strokeWidth="2.8" />
              <line x1="0" y1="-26" x2="0" y2="20" stroke="#FFFFFF" strokeWidth="2" />
            </g>
          )}
        </svg>

        <div className="space-y-1">
          <div className="flex justify-between font-mono-tabular text-[11px]">
            <span className="text-[#94A3B8]">
              CRUCIBLE HEAT (TARGET {activeBand.min}–{activeBand.max}%)
            </span>
            <span
              className={
                inZone
                  ? 'text-[#4EBA87] font-bold'
                  : heat > activeBand.max
                    ? 'text-[#F07171]'
                    : 'text-[#E0A43E]'
              }
            >
              {heat}% {inZone ? '· TEMPER ZONE' : heat > activeBand.max ? '· OVERHEATED' : '· COLD'}
            </span>
          </div>
          <div className="relative h-6 w-full rounded-lg border border-[#2C3A4F] bg-[#0B1017] overflow-hidden">
            <div
              className="absolute top-0 bottom-0 bg-[#4EBA87]/25 border-x border-[#4EBA87]"
              style={{
                left: `${activeBand.min}%`,
                width: `${activeBand.max - activeBand.min}%`,
              }}
            />
            <div
              className="h-full transition-[width] duration-75"
              style={{
                width: `${heat}%`,
                backgroundColor: inZone
                  ? '#4EBA87'
                  : heat > activeBand.max
                    ? '#EF4444'
                    : '#E0A43E',
              }}
            />
          </div>
        </div>

        <p className="text-xs text-center text-[#CBD5E1]">{status}</p>
      </div>

      <div className="grid grid-cols-3 gap-2">
        <button
          type="button"
          onPointerDown={() => (stokeHeldRef.current = true)}
          onPointerUp={() => (stokeHeldRef.current = false)}
          onPointerLeave={() => (stokeHeldRef.current = false)}
          onPointerCancel={() => (stokeHeldRef.current = false)}
          style={{ touchAction: "none" }}
          className="min-h-[46px] rounded-xl border border-[#D97736] bg-[#29170E] text-xs font-bold text-[#FDBA74] active:scale-95"
        >
          Hold Bellows [W]
        </button>
        <button
          type="button"
          onClick={handleQuench}
          className="min-h-[46px] rounded-xl border border-[#38BDF8]/60 bg-[#0F2233] text-xs font-bold text-[#7DD3FC] hover:border-[#38BDF8] active:scale-95"
        >
          Oil Quench [Q]
        </button>
        <button
          type="button"
          onClick={hammerIngot}
          className="min-h-[46px] rounded-xl bg-[#E0A43E] text-xs font-bold text-[#0B0F14] hover:bg-[#EBBA61] active:scale-95"
        >
          Strike Anvil [Space]
        </button>
      </div>
    </div>
  );
};

// ============================================================================
// 18. MED-BAY BACTA SURGERY (6 Trauma Nodes + 3 Surgical Tools [Q/W/E] + Live ECG!)
// ============================================================================
type TraumaTool = 'bacta' | 'suture' | 'defib';

interface SurgeryNode {
  id: number;
  label: string;
  tool: TraumaTool;
  x: number;
  y: number;
  stable: boolean;
  critical: boolean;
}

export const BactaSurgeryGame: React.FC<{
  onFinish: (won: boolean, score: number) => void;
  lore?: ResolvedEraCombatLore;
}> = ({ onFinish, lore }) => {
  const eraLore = lore ?? getEraCombatLore();
  const ecgRef = useRef<HTMLCanvasElement | null>(null);
  const [activeTool, setActiveTool] = useState<TraumaTool>('bacta');
  const [nodes, setNodes] = useState<SurgeryNode[]>([
    { id: 0, label: 'Cardiac Arrest', tool: 'defib', x: 90, y: 42, stable: false, critical: true },
    { id: 1, label: 'Plasma Burn', tool: 'bacta', x: 190, y: 34, stable: false, critical: false },
    { id: 2, label: 'Arterial Tear', tool: 'suture', x: 290, y: 42, stable: false, critical: false },
    { id: 3, label: 'Lung Rupture', tool: 'suture', x: 115, y: 88, stable: false, critical: false },
    { id: 4, label: 'Neural Shock', tool: 'defib', x: 215, y: 88, stable: false, critical: false },
    { id: 5, label: 'Tissue Necrosis', tool: 'bacta', x: 310, y: 86, stable: false, critical: false },
  ]);
  const [stability, setStability] = useState(82);
  const stabilityRef = useRef(82);
  const doneRef = useRef(false);

  useEffect(() => {
    const id = window.setInterval(() => {
      if (doneRef.current) return;
      stabilityRef.current = Math.max(0, stabilityRef.current - 3.8);
      const val = Math.round(stabilityRef.current);
      setStability(val);
      if (val <= 0) {
        doneRef.current = true;
        window.clearInterval(id);
        playDatapadTone('alert');
        onFinish(false, 28);
      }
    }, 550);
    return () => window.clearInterval(id);
  }, [onFinish]);

  useEffect(() => {
    const c = ecgRef.current;
    if (!c) return;
    const ctx = c.getContext('2d');
    if (!ctx) return;
    let t = 0;
    let raf = 0;
    let last = performance.now();
    const draw = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      t += dt * 7;
      ctx.fillStyle = '#061114';
      ctx.fillRect(0, 0, c.width, c.height);
      // Medical holo-monitor grid
      ctx.strokeStyle = 'rgba(78, 186, 135, 0.14)';
      ctx.lineWidth = 1;
      for (let gx = 20; gx < c.width; gx += 24) {
        ctx.beginPath();
        ctx.moveTo(gx, 0);
        ctx.lineTo(gx, c.height);
        ctx.stroke();
      }
      ctx.beginPath();
      ctx.moveTo(0, c.height / 2);
      ctx.lineTo(c.width, c.height / 2);
      ctx.stroke();

      const col = stabilityRef.current < 35 ? '#F07171' : '#4EBA87';
      ctx.save();
      ctx.shadowColor = col;
      ctx.shadowBlur = 9;
      ctx.strokeStyle = col;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      for (let x = 0; x < c.width; x += 3) {
        const phase = (x * 0.06 + t) % (Math.PI * 2);
        const spike =
          phase > 2.8 && phase < 3.4 ? Math.sin((phase - 2.8) * 10) * 18 : Math.sin(phase) * 2;
        const y = c.height / 2 - spike;
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
      ctx.restore();
      raf = window.requestAnimationFrame(draw);
    };
    raf = window.requestAnimationFrame(draw);
    return () => window.cancelAnimationFrame(raf);
  }, []);

  const stabilize = (id: number) => {
    if (doneRef.current) return;
    setNodes((prev) => {
      const target = prev.find((n) => n.id === id);
      if (!target || target.stable) return prev;
      const matchedTool = target.tool === activeTool;
      playDatapadTone(target.critical ? 'promote' : matchedTool ? 'heal' : 'confirm');
      const gain = (target.critical ? 12 : 5) + (matchedTool ? 6 : 0);
      stabilityRef.current = Math.min(100, stabilityRef.current + gain);
      setStability(Math.round(stabilityRef.current));

      let promotedNext = false;
      const next = prev.map((n) => {
        if (n.id === id) return { ...n, stable: true, critical: false };
        if (!n.stable && !promotedNext) {
          promotedNext = true;
          return { ...n, critical: true };
        }
        return n;
      });

      if (next.every((n) => n.stable) && !doneRef.current) {
        doneRef.current = true;
        playDatapadTone('victory');
        const finalScore = Math.min(
          100,
          Math.max(82, Math.round(72 + stabilityRef.current * 0.28))
        );
        window.setTimeout(() => onFinish(true, finalScore), 350);
      }
      return next;
    });
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      if (k === 'q') {
        setActiveTool('bacta');
        playDatapadTone('nav');
      } else if (k === 'w') {
        setActiveTool('suture');
        playDatapadTone('nav');
      } else if (k === 'e') {
        setActiveTool('defib');
        playDatapadTone('nav');
      } else if (e.key >= '1' && e.key <= '6') {
        stabilize(Number(e.key) - 1);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const toolBadge = (t: TraumaTool) => (t === 'bacta' ? 'GEL' : t === 'suture' ? 'SUT' : 'DEF');

  return (
    <div className="space-y-3" data-testid="bacta-surgery-game">
      <RunMeter label="Treated" value={nodes.filter(n => n.stable).length} max={nodes.length}
        cue={stability < 40 ? 'Critical · treat urgent sites' : 'Match tools for extra stability'} alert={stability < 40} />
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#1E3B35] bg-[#081517] px-2.5 py-1 font-mono-tabular text-[10px]">
        <span className="text-[#7BE3B5] font-bold uppercase">
          Med-Bay: {eraLore.allied.capitalShip}
        </span>
        <span className="text-[#7DD3FC] uppercase">Surgical Droid: {eraLore.companionDroid}</span>
      </div>
      <div className="flex items-center justify-between font-mono-tabular text-xs">
        <span className="text-[#4EBA87]">
          STABILIZED: {nodes.filter((n) => n.stable).length}/{nodes.length}
        </span>
        <span className={stability < 40 ? 'text-[#F07171] font-bold' : 'text-[#E0A43E]'}>
          PATIENT VITALS: {stability}% · {stability >= 60 ? 'STABLE' : 'CRITICAL'}
        </span>
      </div>
      <canvas
        ref={ecgRef}
        width={520}
        height={64}
        className="w-full rounded-lg border border-[#1E3B35] block"
      />

      {/* Surgical Tool Selector Bar */}
      <div className="grid grid-cols-3 gap-2">
        {(
          [
            { id: 'bacta', label: '[Q] Bacta Gel (GEL)' },
            { id: 'suture', label: '[W] Laser Suture (SUT)' },
            { id: 'defib', label: '[E] Defib Pulse (DEF)' },
          ] as const
        ).map((t) => (
          <button
            key={t.id}
            aria-pressed={activeTool === t.id}
            type="button"
            onClick={() => {
              setActiveTool(t.id);
              playDatapadTone('nav');
            }}
            className={`min-h-[38px] rounded-xl border text-[11px] font-mono-tabular font-bold transition-all ${
              activeTool === t.id
                ? 'border-[#4EBA87] bg-[#112A24] text-[#7BE3B5]'
                : 'border-[#233834] bg-[#0B1719] text-[#94A3B8]'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      <div className="rounded-xl border border-[#233834] bg-[#081316] p-3">
        <svg viewBox="0 0 380 124" className="w-full h-30">
          <rect
            x="16"
            y="12"
            width="348"
            height="100"
            rx="12"
            fill="none"
            stroke="#1E3B35"
            strokeDasharray="4 4"
          />
          <line x1="50" y1="64" x2="330" y2="64" stroke="#183430" strokeWidth="2" />
          {nodes.map((n) => (
            <g key={n.id} onClick={() => stabilize(n.id)} className="cursor-pointer">
              <circle cx={n.x} cy={n.y} r="29" fill="transparent"
                stroke={!n.stable && n.tool === activeTool ? '#93dcff' : 'transparent'}
                strokeWidth="2" strokeDasharray="4 4" />
              <circle
                cx={n.x}
                cy={n.y}
                r={n.critical ? 21 : 18}
                fill={
                  n.stable
                    ? 'rgba(78,186,135,0.28)'
                    : n.critical
                      ? 'rgba(240,113,113,0.45)'
                      : 'rgba(224,164,62,0.28)'
                }
                stroke={n.stable ? '#4EBA87' : n.critical ? '#F07171' : '#E0A43E'}
                strokeWidth="2.5"
              />
              <text
                x={n.x}
                y={n.y - 2}
                textAnchor="middle"
                fill="#FFFFFF"
                fontSize="8.5"
                fontFamily="monospace"
                fontWeight="bold"
              >
                {n.stable ? 'SEALED' : `${n.id + 1}:${toolBadge(n.tool)}`}
              </text>
              <text
                x={n.x}
                y={n.y + 8}
                textAnchor="middle"
                fill="#CBD5E1"
                fontSize="7.5"
                fontFamily="monospace"
              >
                {n.stable ? 'OK' : n.critical ? 'CRIT!' : 'TREAT'}
              </text>
            </g>
          ))}
        </svg>
        <div className="grid grid-cols-3 gap-1.5">
          {nodes.map(n => <button key={n.id} type="button" disabled={n.stable} onClick={() => stabilize(n.id)}
            aria-label={n.label + ' · ' + toolBadge(n.tool)}
            className="min-h-[44px] rounded-lg bg-[#162838] text-xs disabled:opacity-50">
            {n.id + 1} · {n.stable ? 'OK' : toolBadge(n.tool)}
            {!n.stable && <span className="block text-[11px]" style={{ color: n.critical ? '#ff9385' : '#b6ddec' }}>
              {n.critical ? 'Urgent' : n.tool === activeTool ? 'Match' : 'Treat'}
            </span>}
          </button>)}
        </div>
      </div>
    </div>
  );
};

// ============================================================================
// 19. DAGOBAH 2D FORCE TELEKINESIS (2D X/Y Vortex + 4-Way Controls + Force Anchor [Space]!)
// ============================================================================
export const ForceTelekinesisGame: React.FC<{
  onFinish: (won: boolean, score: number) => void;
  lore?: ResolvedEraCombatLore;
}> = ({ onFinish, lore }) => {
  const eraLore = lore ?? getEraCombatLore();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [focusPct, setFocusPct] = useState(0);
  const [anchorReady, setAnchorReady] = useState(true);
  const orbRef = useRef({ x: 280, y: 125, vx: 38, vy: -24 });
  const keysRef = useRef(new Set<string>());
  const doneRef = useRef(false);

  const nudge = (dx: number, dy: number) => {
    orbRef.current.vx += dx * 95;
    orbRef.current.vy += dy * 85;
    playDatapadTone('force');
  };

  const triggerAnchor = () => {
    if (doneRef.current || !anchorReady) return;
    setAnchorReady(false);
    orbRef.current.x = (canvasRef.current?.width ?? 560) / 2;
    orbRef.current.y = (canvasRef.current?.height ?? 250) / 2;
    orbRef.current.vx = 0;
    orbRef.current.vy = 0;
    playDatapadTone('promote');
  };

  useEffect(() => {
    const onDown = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      keysRef.current.add(k);
      if (e.key === 'ArrowLeft' || k === 'a') nudge(-0.65, 0);
      else if (e.key === 'ArrowRight' || k === 'd') nudge(0.65, 0);
      else if (e.key === 'ArrowUp' || k === 'w') nudge(0, -0.65);
      else if (e.key === 'ArrowDown' || k === 's') nudge(0, 0.65);
      else if (e.key === ' ') {
        e.preventDefault();
        triggerAnchor();
      }
    };
    const onUp = (e: KeyboardEvent) => {
      keysRef.current.delete(e.key.toLowerCase());
    };
    window.addEventListener('keydown', onDown);
    window.addEventListener('keyup', onUp);
    return () => {
      window.removeEventListener('keydown', onDown);
      window.removeEventListener('keyup', onUp);
    };
  });

  useEffect(() => {
    const c = canvasRef.current;
    if (!c) return;
    const ctx = c.getContext('2d');
    if (!ctx) return;

    const stars = createStarfield(c.width, c.height, 44);
    let focus = 0;
    let lastFocus = 0;
    let elapsed = 0;
    let raf = 0;
    let last = performance.now();

    const loop = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - last) / 1000));
      last = now;
      elapsed += dt;
      const W = c.width;
      const H = c.height;
      const cx = W / 2;
      const cy = H / 2;

      drawSpaceBackdrop(ctx, W, H, stars, elapsed, [56, 189, 248], [78, 186, 135]);

      const dist = Math.hypot(orbRef.current.x - cx, orbRef.current.y - cy);
      const inRing = dist <= 54;

      // Concentric Rotating Force Vortex Rings
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(elapsed * 0.55);
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.22)';
      ctx.lineWidth = 1.4;
      ctx.setLineDash([12, 8]);
      ctx.beginPath();
      ctx.arc(0, 0, 80, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();

      const ringGlow = ctx.createRadialGradient(cx, cy, 10, cx, cy, 56);
      ringGlow.addColorStop(0, inRing ? 'rgba(78, 186, 135, 0.2)' : 'rgba(56, 189, 248, 0.1)');
      ringGlow.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = ringGlow;
      ctx.beginPath();
      ctx.arc(cx, cy, 56, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = inRing ? '#4EBA87' : '#E0A43E';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(cx, cy, 54, 0, Math.PI * 2);
      ctx.stroke();

      if (keysRef.current.has('arrowleft') || keysRef.current.has('a')) orbRef.current.vx -= 210 * dt;
      if (keysRef.current.has('arrowright') || keysRef.current.has('d')) orbRef.current.vx += 210 * dt;
      if (keysRef.current.has('arrowup') || keysRef.current.has('w')) orbRef.current.vy -= 190 * dt;
      if (keysRef.current.has('arrowdown') || keysRef.current.has('s')) orbRef.current.vy += 190 * dt;

      orbRef.current.vx += Math.sin(elapsed * 2.5) * 140 * dt + (Math.random() - 0.5) * 165 * dt;
      orbRef.current.vy += Math.cos(elapsed * 2.1) * 115 * dt + (Math.random() - 0.5) * 135 * dt;
      orbRef.current.vx *= Math.pow(0.28, dt);
      orbRef.current.vy *= Math.pow(0.28, dt);
      orbRef.current.x = Math.max(24, Math.min(W - 24, orbRef.current.x + orbRef.current.vx * dt));
      orbRef.current.y = Math.max(24, Math.min(H - 24, orbRef.current.y + orbRef.current.vy * dt));

      // A short trajectory gives the player a chance to brake before overshooting.
      ctx.save();
      ctx.strokeStyle = '#cbeaffbb';
      ctx.setLineDash([4, 5]);
      ctx.beginPath();
      ctx.moveTo(orbRef.current.x, orbRef.current.y);
      ctx.lineTo(orbRef.current.x + orbRef.current.vx * 0.4, orbRef.current.y + orbRef.current.vy * 0.4);
      ctx.stroke();
      ctx.restore();
      drawFacetedMonolith(ctx, orbRef.current.x, orbRef.current.y, inRing, elapsed);
      drawHoloScanlinesAndBrackets(ctx, W, H, inRing ? 'rgba(78, 186, 135, 0.45)' : 'rgba(56, 189, 248, 0.35)');

      if (inRing) focus += 28 * dt;
      else focus = Math.max(0, focus - 11 * dt);
      const nextFocus = Math.min(100, Math.round(focus));
      if (nextFocus !== lastFocus) {
        lastFocus = nextFocus;
        setFocusPct(nextFocus);
      }

      if (focus >= 100 && !doneRef.current) {
        doneRef.current = true;
        playDatapadTone('victory');
        onFinish(true, Math.min(100, Math.max(88, Math.round(100 - elapsed * 0.8))));
        return;
      }
      if (elapsed > 15 && !doneRef.current) {
        doneRef.current = true;
        playDatapadTone('alert');
        onFinish(false, Math.round(focus));
        return;
      }

      raf = window.requestAnimationFrame(loop);
    };
    raf = window.requestAnimationFrame(loop);
    return () => window.cancelAnimationFrame(raf);
  }, [onFinish]);

  return (
    <div className="space-y-3" data-testid="force-telekinesis-game">
      <RunMeter label="Focus" value={focusPct} max={100}
        cue={anchorReady ? 'Anchor to reset drift' : 'Use small corrections'} />
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#243447] bg-[#0B141F] px-2.5 py-1 font-mono-tabular text-[10px]">
        <span className="text-[#7DD3FC] font-bold uppercase">
          Meditation Site: {eraLore.duelArena}
        </span>
        <span className="text-[#E0A43E] uppercase">{eraLore.eraLabel}</span>
      </div>
      <div className="flex items-center justify-between font-mono-tabular text-xs">
        <span className="text-[#4EA8DE]">CENTER THE LEVITATING KYBER MONOLITH IN 2D VORTEX</span>
        <span className="text-[#4EBA87]">ATTUNEMENT: {focusPct}%</span>
      </div>
      <canvas
        ref={canvasRef}
        width={560}
        height={250}
        className="w-full rounded-xl border border-[#233447] block"
      />
      <div className="grid grid-cols-5 gap-1.5">
        <button
          type="button"
          onClick={() => nudge(-1, 0)}
          className="min-h-[44px] rounded-xl border border-[#2C3A4F] bg-[#14202E] text-xs font-bold text-white hover:border-[#4EA8DE]"
        >
          ← Pull
        </button>
        <button
          type="button"
          onClick={() => nudge(0, -1)}
          className="min-h-[44px] rounded-xl border border-[#2C3A4F] bg-[#14202E] text-xs font-bold text-white hover:border-[#4EA8DE]"
        >
          ↑ Lift
        </button>
        <button
          type="button"
          onClick={() => nudge(0, 1)}
          className="min-h-[44px] rounded-xl border border-[#2C3A4F] bg-[#14202E] text-xs font-bold text-white hover:border-[#4EA8DE]"
        >
          ↓ Ground
        </button>
        <button
          type="button"
          onClick={() => nudge(1, 0)}
          className="min-h-[44px] rounded-xl border border-[#2C3A4F] bg-[#14202E] text-xs font-bold text-white hover:border-[#4EA8DE]"
        >
          Push →
        </button>
        <button
          type="button"
          disabled={!anchorReady}
          onClick={triggerAnchor}
          className="min-h-[44px] rounded-xl bg-[#38BDF8] text-xs font-bold text-[#07131D] disabled:opacity-35"
        >
          Anchor [Space]
        </button>
      </div>
    </div>
  );
};

// ============================================================================
// 20. NEW: HOLOCRON KYBER RESONANCE (Dual Harmonic Wave Tuning + Focus Pulse!)
// ============================================================================
export const KyberResonanceGame: React.FC<{
  onFinish: (won: boolean, score: number) => void;
  lore?: ResolvedEraCombatLore;
}> = ({ onFinish, lore }) => {
  const eraLore = lore ?? getEraCombatLore();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [targetWave, setTargetWave] = useState(() => ({
    freq: 2 + Math.floor(Math.random() * 4),
    amp: 24 + Math.floor(Math.random() * 20),
  }));
  const [playerFreq, setPlayerFreq] = useState(3);
  const [playerAmp, setPlayerAmp] = useState(30);
  const [resonance, setResonance] = useState(0);
  const [coherence, setCoherence] = useState(0);

  const stateRef = useRef({
    targetFreq: targetWave.freq,
    targetAmp: targetWave.amp,
    playerFreq: 3,
    playerAmp: 30,
    resonance: 0,
    done: false,
  });

  stateRef.current.targetFreq = targetWave.freq;
  stateRef.current.targetAmp = targetWave.amp;

  const adjustWave = (dFreq: number, dAmp: number) => {
    const st = stateRef.current;
    if (st.done) return;
    const nf = Math.max(1, Math.min(7, Number((st.playerFreq + dFreq).toFixed(1))));
    const na = Math.max(12, Math.min(54, Math.round(st.playerAmp + dAmp)));
    st.playerFreq = nf;
    st.playerAmp = na;
    setPlayerFreq(nf);
    setPlayerAmp(na);
    playDatapadTone('force');
  };

  const channelPulse = () => {
    const st = stateRef.current;
    if (st.done) return;
    const coh = computeWaveCoherence(st.targetFreq, st.targetAmp, st.playerFreq, st.playerAmp);
    if (coh >= 75) {
      st.resonance = Math.min(100, st.resonance + 28);
      setResonance(Math.round(st.resonance));
      playDatapadTone('promote');
      if (st.resonance >= 100 && !st.done) {
        st.done = true;
        playDatapadTone('victory');
        onFinish(true, Math.min(100, Math.max(85, coh)));
        return;
      }
      // Shift crystal harmonic slightly after pulse
      const nextT = {
        freq: 2 + Math.floor(Math.random() * 4),
        amp: 20 + Math.floor(Math.random() * 26),
      };
      setTargetWave(nextT);
    } else {
      playDatapadTone('hazard');
    }
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      if (k === 'a' || e.key === 'ArrowLeft') adjustWave(-0.5, 0);
      else if (k === 'd' || e.key === 'ArrowRight') adjustWave(0.5, 0);
      else if (k === 'w' || e.key === 'ArrowUp') adjustWave(0, 4);
      else if (k === 's' || e.key === 'ArrowDown') adjustWave(0, -4);
      else if (e.key === ' ' || e.key === 'Enter') {
        e.preventDefault();
        channelPulse();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let phase = 0;
    let lastResUi = 0;
    let lastCohUi = 0;
    let lastTime = performance.now();
    let rafId = 0;

    const loop = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;
      phase += dt * 4.2;
      const st = stateRef.current;
      const W = canvas.width;
      const H = canvas.height;

      const coh = computeWaveCoherence(st.targetFreq, st.targetAmp, st.playerFreq, st.playerAmp);
      if (coh !== lastCohUi) {
        lastCohUi = coh;
        setCoherence(coh);
      }

      if (coh >= 78 && !st.done) {
        st.resonance = Math.min(100, st.resonance + 22 * dt);
        const rRound = Math.round(st.resonance);
        if (rRound !== lastResUi) {
          lastResUi = rRound;
          setResonance(rRound);
        }
        if (st.resonance >= 100) {
          st.done = true;
          playDatapadTone('victory');
          onFinish(true, Math.min(100, Math.max(86, coh)));
          return;
        }
      }

      const bgGrad = ctx.createRadialGradient(W / 2, H / 2, 12, W / 2, H / 2, W * 0.6);
      bgGrad.addColorStop(0, coh >= 78 ? '#0B2420' : '#0A192B');
      bgGrad.addColorStop(1, '#04080F');
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, W, H);

      // Rotating Crystal Mandala Centerpiece
      ctx.save();
      ctx.translate(W / 2, H / 2);
      ctx.rotate(phase * 0.14);
      ctx.strokeStyle = coh >= 78 ? 'rgba(78, 186, 135, 0.35)' : 'rgba(56, 189, 248, 0.22)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(0, 0, 58, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeRect(-38, -38, 76, 76);
      ctx.rotate(Math.PI / 4);
      ctx.strokeRect(-38, -38, 76, 76);
      ctx.restore();

      // Target Living Force Wave (Gold Dashed)
      ctx.strokeStyle = '#E0A43E';
      ctx.lineWidth = 2.2;
      ctx.setLineDash([6, 4]);
      ctx.beginPath();
      for (let x = 0; x <= W; x += 4) {
        const y =
          H / 2 + Math.sin((x / W) * Math.PI * 2 * st.targetFreq + phase) * st.targetAmp;
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
      ctx.setLineDash([]);

      // Player Kyber Wave (Luminous bloom + white core)
      const waveCol = coh >= 78 ? '#4EBA87' : '#38BDF8';
      ctx.save();
      ctx.shadowColor = waveCol;
      ctx.shadowBlur = 12;
      ctx.strokeStyle = waveCol;
      ctx.lineWidth = 3.6;
      ctx.beginPath();
      for (let x = 0; x <= W; x += 4) {
        const y =
          H / 2 + Math.sin((x / W) * Math.PI * 2 * st.playerFreq + phase) * st.playerAmp;
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
      ctx.shadowBlur = 0;
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 1.2;
      ctx.stroke();
      ctx.restore();

      drawHoloScanlinesAndBrackets(ctx, W, H, coh >= 78 ? 'rgba(78, 186, 135, 0.45)' : 'rgba(56, 189, 248, 0.35)');
      rafId = window.requestAnimationFrame(loop);
    };

    rafId = window.requestAnimationFrame(loop);
    return () => window.cancelAnimationFrame(rafId);
  }, [onFinish]);

  return (
    <div className="space-y-3" data-testid="kyber-resonance-game">
      <RunMeter label="Charge" value={resonance} max={100}
        cue={coherence >= 75 ? 'Pulse now' : 'Align frequency and height'} />
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#243447] bg-[#0B141F] px-2.5 py-1 font-mono-tabular text-[10px]">
        <span className="text-[#7DD3FC] font-bold uppercase">
          Kyber Attunement: {eraLore.duelWeaponTerm}
        </span>
        <span className="text-[#E0A43E] uppercase">{eraLore.duelArena}</span>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2 font-mono-tabular text-xs">
        <span className={coherence >= 75 ? 'text-[#4EBA87] font-bold' : 'text-[#38BDF8]'}>
          WAVE COHERENCE: {coherence}% {coherence >= 75 ? '· HARMONIC LOCK!' : '· TUNING'}
        </span>
        <span className="text-[#E0A43E]">CRYSTAL RESONANCE: {resonance}%</span>
      </div>

      <canvas
        ref={canvasRef}
        width={560}
        height={230}
        className="w-full rounded-xl border border-[#253549] bg-[#070D16] block"
      />

      <div className="grid grid-cols-2 gap-2.5">
        <div className="rounded-xl border border-[#233447] bg-[#0D1622] p-2.5 space-y-1.5">
          <div className="flex justify-between font-mono-tabular text-[11px]">
            <span className="text-[#94A3B8]">FREQUENCY [A/D]</span>
            <span className="text-[#7DD3FC] font-bold">
              {playerFreq.toFixed(1)} Hz (Target {targetWave.freq.toFixed(1)})
            </span>
          </div>
          <div className="grid grid-cols-2 gap-1.5">
            <button
              type="button"
              onClick={() => adjustWave(-0.5, 0)}
              className="min-h-[38px] rounded-lg border border-[#2C3A4F] bg-[#152232] text-xs font-bold text-white hover:border-[#38BDF8]"
            >
              -0.5 Hz [A]
            </button>
            <button
              type="button"
              onClick={() => adjustWave(0.5, 0)}
              className="min-h-[38px] rounded-lg border border-[#2C3A4F] bg-[#152232] text-xs font-bold text-white hover:border-[#38BDF8]"
            >
              +0.5 Hz [D]
            </button>
          </div>
        </div>

        <div className="rounded-xl border border-[#233447] bg-[#0D1622] p-2.5 space-y-1.5">
          <div className="flex justify-between font-mono-tabular text-[11px]">
            <span className="text-[#94A3B8]">AMPLITUDE [S/W]</span>
            <span className="text-[#F4D18C] font-bold">
              {playerAmp} mV (Target {targetWave.amp})
            </span>
          </div>
          <div className="grid grid-cols-2 gap-1.5">
            <button
              type="button"
              onClick={() => adjustWave(0, -4)}
              className="min-h-[38px] rounded-lg border border-[#2C3A4F] bg-[#152232] text-xs font-bold text-white hover:border-[#E0A43E]"
            >
              -4 mV [S]
            </button>
            <button
              type="button"
              onClick={() => adjustWave(0, 4)}
              className="min-h-[38px] rounded-lg border border-[#2C3A4F] bg-[#152232] text-xs font-bold text-white hover:border-[#E0A43E]"
            >
              +4 mV [W]
            </button>
          </div>
        </div>
      </div>

      <button
        type="button"
        onClick={channelPulse}
        className={`w-full min-h-[46px] rounded-xl text-xs font-bold uppercase tracking-wider transition-all ${
          coherence >= 75
            ? 'bg-[#4EBA87] text-[#07140E] shadow-[0_0_20px_rgba(78,186,135,0.4)]'
            : 'border border-[#2C3A4F] bg-[#16202C] text-[#94A3B8]'
        }`}
      >
        Channel Harmonic Focus Pulse ({coherence}% Coherence) [Space]
      </button>
    </div>
  );
};
