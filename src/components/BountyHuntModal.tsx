import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Crosshair,
  FastForward,
  Lock,
  MapPin,
  Radar,
  ShieldAlert,
  Skull,
  Snowflake,
  X,
} from 'lucide-react';
import type { BountyHuntSession, CharacterState, GameCatalog } from '../engine/types';
import { checkBountyHuntAccess } from '../engine/ageAndRoleGates';
import { autoResolveBountyHunt } from '../engine/combatInteractive';
import { getEraCombatLore } from '../engine/eraLoreProfile';
import {
  commitBountyHuntOutcome,
  createBountyHuntSession,
  ensureGalacticExpansionState,
  EXPANSION_CATALOG,
  resolveBountyConfrontation,
  submitBountyLocationGuess,
  unlockBountyClue,
} from '../engine/galacticExpansion';
import { awardCombatProgression, getActiveAcePerkModifiers } from '../engine/acePerksEngine';
import { consumeCantinaHotLead, getUnusedHotLeads } from '../engine/underworldRackets';
import { playDatapadTone, playEraCombatSfx } from '../engine/sound';
import {
  applyCombatLootToCharacter,
  evaluateTimingStrike,
  getCombatPhaseTwist,
  isCombatTimingBarEnabled,
  rollCombatLoot,
  setCombatTimingBarEnabled,
  type CombatLootDrop,
  type TimingStrikeResult,
} from '../engine/combatOverhaul';
import {
  CombatClashCutIn,
  CombatLootCard,
  CombatTimingBar,
  phaseTwistToCutIn,
  type ClashCutInBanner,
} from './CombatOverhaulUI';
import {
  createStarfield,
  drawHoloScanlinesAndBrackets,
  drawSpaceBackdrop,
  prefersReducedMotion,
} from './minigames/shared';
import {
  spawnBurstParticles,
  updateAndDrawCombatVfx,
  type CombatParticle,
  type CombatShockwave,
  type FloatingCanvasCallout,
} from './minigames/combatCanvasShared';
import { XcomSquadArena } from './minigames/XcomSquadArena';

interface BountyHuntModalProps {
  open: boolean;
  state: CharacterState;
  catalog: GameCatalog;
  onCommitState: (nextState: CharacterState, toastMsg?: string) => void;
  onClose: () => void;
  breadcrumbBar?: React.ReactNode;
}

interface RadarNode {
  id: string;
  name: string;
  gridCoord: string;
  x: number;
  y: number;
  isTarget: boolean;
}

const RADAR_W = 640;
const RADAR_H = 300;

export const BountyHuntModal: React.FC<BountyHuntModalProps> = ({
  open,
  state,
  catalog,
  onCommitState,
  onClose,
  breadcrumbBar,
}) => {
  const lore = useMemo(
    () => getEraCombatLore(state.eraId, state.factionId),
    [state.eraId, state.factionId]
  );

  const [session, setSession] = useState<BountyHuntSession | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [confrontTool, setConfrontTool] = useState<'carbonite' | 'eliminate'>('carbonite');
  const [timingEnabled, setTimingEnabled] = useState<boolean>(() => isCombatTimingBarEnabled());
  const [lastTiming, setLastTiming] = useState<TimingStrikeResult | null>(null);
  const [cutIn, setCutIn] = useState<ClashCutInBanner | null>(null);
  const [lootDrops, setLootDrops] = useState<CombatLootDrop[]>([]);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const sessionRef = useRef<BountyHuntSession | null>(null);
  sessionRef.current = session;
  const timingCursorRef = useRef<number>(50);

  const simRef = useRef({
    probeX: RADAR_W / 2,
    probeY: RADAR_H / 2,
    dragging: false,
    particles: [] as CombatParticle[],
    shockwaves: [] as CombatShockwave[],
    callouts: [] as FloatingCanvasCallout[],
  });

  useEffect(() => {
    if (!open) {
      setSession(null);
      setNotice(null);
      setCutIn(null);
      setLootDrops([]);
      setLastTiming(null);
    }
  }, [open, state.id]);

  const radarNodes: RadarNode[] = useMemo(() => {
    if (!session) return [];
    return session.candidatePlanetIds.map((pid, idx) => {
      const planet = catalog.planets.find((p) => p.id === pid);
      const col = idx % 2;
      const row = Math.floor(idx / 2);
      const jitterX = ((pid.charCodeAt(0) % 7) - 3) * 18;
      const jitterY = (((pid.charCodeAt(pid.length - 1) || 5) % 5) - 2) * 14;
      return {
        id: pid,
        name: planet?.name ?? pid,
        gridCoord: planet?.gridCoord ?? 'S-12',
        x: Math.max(92, Math.min(RADAR_W - 92, 175 + col * 290 + jitterX)),
        y: Math.max(58, Math.min(RADAR_H - 54, 90 + row * 124 + jitterY)),
        isTarget: pid === session.targetPlanetId,
      };
    });
  }, [session, catalog.planets]);

  const radarNodesRef = useRef(radarNodes);
  radarNodesRef.current = radarNodes;

  const aceMods = useMemo(() => getActiveAcePerkModifiers(state), [state]);
  const bountyHotLeads = useMemo(() => getUnusedHotLeads(state, 'bounty_intel'), [state]);

  const commitFinalHunt = (resolved: BountyHuntSession, perfectDraw = false) => {
    const committed = commitBountyHuntOutcome(state, resolved);
    let finalState = committed.state;
    const msgParts: string[] = [committed.message];

    if (committed.success) {
      // Consume active Cantina Bounty Intel Hot Lead if held
      const leadRes = consumeCantinaHotLead(finalState, 'bounty_intel');
      if (leadRes.consumedLead) {
        const leadBonusCredits = Math.round(
          resolved.basePayout * (leadRes.consumedLead.bonusPct / 100)
        );
        finalState = {
          ...leadRes.state,
          credits: leadRes.state.credits + leadBonusCredits,
        };
        msgParts.push(
          `[${leadRes.consumedLead.title} +${leadBonusCredits.toLocaleString()} cr]`
        );
      }

      // Apply Ace Perk bounty capture bonus for live Carbonite captures
      if (resolved.outcome === 'captured_alive' && aceMods.bountyCaptureBonusPct > 0) {
        const perkBonus = Math.round(
          resolved.basePayout * (aceMods.bountyCaptureBonusPct / 100)
        );
        finalState = { ...finalState, credits: finalState.credits + perkBonus };
        msgParts.push(`[Ace Capture Bonus +${perkBonus.toLocaleString()} cr]`);
      }

      const drops = rollCombatLoot({
        mode: 'bounty_hunt',
        eraId: state.eraId,
        enemyName: resolved.targetName,
        crushingVictory: perfectDraw || resolved.outcome === 'captured_alive',
        overdriveUsed: perfectDraw,
        forceSensitive: state.forceSensitive,
      });
      const lootRes = applyCombatLootToCharacter(finalState, drops);
      finalState = lootRes.state;
      if (aceMods.lootCreditsBonusPct > 0) {
        const extraLoot = Math.round(
          drops.reduce((acc, d) => acc + (d.credits ?? 0), 0) *
            (aceMods.lootCreditsBonusPct / 100)
        );
        if (extraLoot > 0) {
          finalState = { ...finalState, credits: finalState.credits + extraLoot };
        }
      }
      setLootDrops(drops);
      if (lootRes.summary) {
        msgParts.push(lootRes.summary);
      }

      const progRes = awardCombatProgression(finalState, {
        won: true,
        theater: 'bounty',
        capturedAlive: resolved.outcome === 'captured_alive',
        difficulty:
          resolved.difficulty >= 4 ? 'elite' : resolved.difficulty >= 3 ? 'veteran' : 'standard',
      });
      finalState = progRes.state;
      msgParts.push(progRes.summary);
      playEraCombatSfx('loot_drop', state.eraId);
    } else {
      const progRes = awardCombatProgression(finalState, {
        won: false,
        theater: 'bounty',
        difficulty: 'standard',
      });
      finalState = progRes.state;
      msgParts.push(progRes.summary);
      setLootDrops([]);
      playDatapadTone('alert');
    }

    const finalMsg = msgParts.join(' ');
    setNotice(finalMsg);
    onCommitState(finalState, finalMsg);
  };

  const handleAccept = (contractId: string) => {
    if (!checkBountyHuntAccess(state).allowed) {
      playDatapadTone('alert');
      setNotice(checkBountyHuntAccess(state).reason);
      return;
    }
    playDatapadTone('confirm');
    setNotice(null);
    setCutIn(null);
    setLootDrops([]);
    setLastTiming(null);
    simRef.current.particles = [];
    simRef.current.shockwaves = [];
    simRef.current.callouts = [];
    setSession(createBountyHuntSession(state, catalog, contractId));
  };

  const handleScanClue = () => {
    const cur = sessionRef.current;
    if (!cur) return;
    playDatapadTone('nav');
    const next = unlockBountyClue(cur);
    setSession(next);
    const targetNode = radarNodesRef.current.find((n) => n.isTarget);
    if (targetNode) {
      simRef.current.shockwaves.push({
        x: targetNode.x,
        y: targetNode.y,
        radius: 8,
        maxRadius: 60,
        life: 0.55,
        maxLife: 0.55,
        color: '#38BDF8',
      });
    }
  };

  const handleGuessWorld = (planetId: string) => {
    const cur = sessionRef.current;
    if (!cur || cur.stage !== 'track') return;
    const next = submitBountyLocationGuess(cur, planetId);
    setSession(next);
    playDatapadTone(next.stage === 'confront' ? 'victory' : 'alert');
    if (next.stage === 'confront') {
      const twist = getCombatPhaseTwist('bounty_hunt', 2, next.targetName, state.eraId);
      setCutIn(phaseTwistToCutIn(twist));
      playEraCombatSfx('blaster', state.eraId);
    }
    const node = radarNodesRef.current.find((n) => n.id === planetId);
    if (node) {
      spawnBurstParticles(
        simRef.current.particles,
        node.x,
        node.y,
        next.stage === 'confront' ? '#4EBA87' : '#F07171',
        18,
        125
      );
    }
  };

  const handleConfront = (approach: 'carbonite' | 'eliminate' | 'counter_rival') => {
    const cur = sessionRef.current;
    if (!cur || cur.stage !== 'confront') return;
    const timing = timingEnabled ? evaluateTimingStrike(timingCursorRef.current) : null;
    if (timing) setLastTiming(timing);

    const next = resolveBountyConfrontation(cur, state, approach);
    setSession(next);

    if (next.stage === 'resolved') {
      if (timing?.grade === 'perfect') {
        playEraCombatSfx('timing_perfect', state.eraId);
      }
      commitFinalHunt(next, timing?.grade === 'perfect');
    } else {
      playEraCombatSfx(next.rivalDefeated ? 'crit_finisher' : 'blaster', state.eraId);
    }
  };

  const handleQuickHunt = () => {
    const cur = sessionRef.current;
    if (!cur || cur.stage === 'resolved') return;
    playDatapadTone('hyperspace');
    const resolved = autoResolveBountyHunt(cur, state, confrontTool === 'carbonite');
    setSession(resolved);
    commitFinalHunt(resolved);
  };

  // Stage 1: 60fps Astrogation Sector Radar Canvas
  useEffect(() => {
    if (!open || !session || session.stage !== 'track') return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const reduced = prefersReducedMotion();
    const stars = createStarfield(RADAR_W, RADAR_H, 68);
    let time = 0;
    let lastNow = performance.now();
    let rafId = 0;

    const loop = (now: number) => {
      const dt = reduced ? 0.016 : Math.min(0.05, Math.max(0.001, (now - lastNow) / 1000));
      lastNow = now;
      time += dt;

      const cur = sessionRef.current;
      if (!cur || cur.stage !== 'track') return;
      const sim = simRef.current;

      drawSpaceBackdrop(ctx, RADAR_W, RADAR_H, stars, time, [56, 189, 248], [224, 164, 62]);

      // Astrogation Sector Grid & Rotating Radar Sweep
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.14)';
      ctx.lineWidth = 1;
      for (let gx = 64; gx < RADAR_W; gx += 64) {
        ctx.beginPath();
        ctx.moveTo(gx, 0);
        ctx.lineTo(gx, RADAR_H);
        ctx.stroke();
      }
      for (let gy = 50; gy < RADAR_H; gy += 50) {
        ctx.beginPath();
        ctx.moveTo(0, gy);
        ctx.lineTo(RADAR_W, gy);
        ctx.stroke();
      }

      const sweepAngle = time * 1.45;
      ctx.save();
      ctx.translate(RADAR_W / 2, RADAR_H / 2);
      ctx.fillStyle = 'rgba(56, 189, 248, 0.09)';
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.arc(0, 0, 290, sweepAngle - 0.35, sweepAngle);
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      const nodes = radarNodesRef.current;
      if (nodes.length >= 2) {
        ctx.strokeStyle = 'rgba(224, 164, 62, 0.28)';
        ctx.lineWidth = 1.5;
        ctx.setLineDash([6, 5]);
        ctx.beginPath();
        nodes.forEach((n, idx) => {
          if (idx === 0) ctx.moveTo(n.x, n.y);
          else ctx.lineTo(n.x, n.y);
        });
        ctx.stroke();
        ctx.setLineDash([]);
      }

      nodes.forEach((n) => {
        const distToProbe = Math.hypot(sim.probeX - n.x, sim.probeY - n.y);
        const highlighted = distToProbe <= 44;
        const revealedHint = cur.cluesUnlocked >= 2 && n.isTarget;

        if (revealedHint) {
          ctx.strokeStyle =
            cur.cluesUnlocked >= 3 ? 'rgba(78, 186, 135, 0.82)' : 'rgba(224, 164, 62, 0.65)';
          ctx.lineWidth = 2.2;
          ctx.beginPath();
          ctx.arc(n.x, n.y, 22 + Math.sin(time * 5) * 3.5, 0, Math.PI * 2);
          ctx.stroke();
        }

        ctx.fillStyle = highlighted ? '#E0A43E' : revealedHint ? '#4EBA87' : '#38BDF8';
        ctx.beginPath();
        ctx.arc(n.x, n.y, highlighted ? 12 : 9, 0, Math.PI * 2);
        ctx.fill();

        ctx.font = 'bold 11px monospace';
        ctx.textAlign = 'center';
        ctx.fillStyle = '#E2E8F0';
        ctx.fillText(`${n.name} [${n.gridCoord}]`, n.x, n.y - 16);
      });

      // Triangulation Sensor Reticle
      ctx.strokeStyle = '#38BDF8';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(sim.probeX, sim.probeY, 18, 0, Math.PI * 2);
      ctx.moveTo(sim.probeX - 24, sim.probeY);
      ctx.lineTo(sim.probeX + 24, sim.probeY);
      ctx.moveTo(sim.probeX, sim.probeY - 24);
      ctx.lineTo(sim.probeX, sim.probeY + 24);
      ctx.stroke();

      updateAndDrawCombatVfx(ctx, dt, sim.particles, sim.shockwaves, sim.callouts);
      drawHoloScanlinesAndBrackets(ctx, RADAR_W, RADAR_H, 'rgba(224, 164, 62, 0.4)');

      rafId = window.requestAnimationFrame(loop);
    };

    rafId = window.requestAnimationFrame(loop);
    return () => window.cancelAnimationFrame(rafId);
  }, [open, session?.id, session?.stage]);

  const toCanvasPoint = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) * RADAR_W) / Math.max(1, rect.width),
      y: ((e.clientY - rect.top) * RADAR_H) / Math.max(1, rect.height),
    };
  };

  const handleRadarPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const cur = sessionRef.current;
    if (!cur || cur.stage !== 'track') return;
    e.currentTarget.setPointerCapture(e.pointerId);
    const pt = toCanvasPoint(e);
    simRef.current.dragging = true;
    simRef.current.probeX = pt.x;
    simRef.current.probeY = pt.y;
    simRef.current.shockwaves.push({
      x: pt.x,
      y: pt.y,
      radius: 5,
      maxRadius: 38,
      life: 0.35,
      maxLife: 0.35,
      color: '#38BDF8',
    });
  };

  const handleRadarPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!simRef.current.dragging) return;
    const pt = toCanvasPoint(e);
    simRef.current.probeX = pt.x;
    simRef.current.probeY = pt.y;
  };

  const handleRadarPointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!simRef.current.dragging) return;
    const pt = toCanvasPoint(e);
    simRef.current.dragging = false;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    const cur = sessionRef.current;
    if (!cur || cur.stage !== 'track') return;
    const hitNode = radarNodesRef.current.find((n) => Math.hypot(pt.x - n.x, pt.y - n.y) <= 34);
    if (hitNode) {
      handleGuessWorld(hitNode.id);
    } else if (cur.cluesUnlocked < 3) {
      handleScanClue();
    }
  };

  if (!open) return null;

  const exp = ensureGalacticExpansionState(state, catalog);
  const bountyGate = checkBountyHuntAccess(state);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Interactive Bounty Hunting Contracts"
      data-testid="bounty-hunt-modal"
      className="fixed inset-0 z-50 pt-safe-top flex flex-col bg-[#05080F] text-white h-[100dvh] w-full overflow-hidden"
    >
      <CombatClashCutIn banner={cutIn} onDismiss={() => setCutIn(null)} />
      <div className="w-full max-w-6xl mx-auto h-full flex flex-col bg-[#080D16] sm:border-x sm:border-[#1E2B3D] overflow-hidden">
        {breadcrumbBar}
        {/* Compact Top Header */}
        <header className="shrink-0 border-b border-[#1C2736] bg-[#0C1320] px-3.5 py-2.5 sm:px-5 flex items-center justify-between gap-2.5">
          <div className="min-w-0">
            <div className="font-mono-tabular text-[11px] text-[#94A3B8]">
              {lore.eraLabel} · Guild Contracts · Completed {exp.bountyStats.huntsCompleted} · Carbonite{' '}
              {exp.bountyStats.capturedAliveCount}
            </div>
            <h2 className="text-sm sm:text-base font-semibold text-white truncate">
              Sector Tracking &amp; XCOM Squad Takedown
            </h2>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {session && session.stage !== 'resolved' && (
              <button
                type="button"
                data-testid="bounty-quick-play-btn"
                onClick={handleQuickHunt}
                className="min-h-[44px] px-3 rounded-lg border border-[#38BDF8]/50 bg-[#102233] text-[#7DD3FC] text-xs font-semibold hover:bg-[#173047] inline-flex items-center gap-1.5"
              >
                <FastForward className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Quick Hunt</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                setSession(null);
                onClose();
              }}
              aria-label="Close Bounty Contracts"
              className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-lg border border-[#243449] bg-[#101824] text-[#94A3B8] hover:text-white"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </header>

        {/* Scrollable Full-Viewport Body */}
        <div className="flex-1 min-h-0 overflow-y-auto overscroll-y-contain touch-pan-y px-3.5 py-3.5 sm:px-5 space-y-3.5">
          {notice && (
            <div className="rounded-lg border border-[#2B435E] bg-[#101C2B] px-3.5 py-2.5 text-xs text-[#CBD5E1]">
              {notice}
            </div>
          )}

          {!session && (
            <div className="max-w-3xl mx-auto space-y-3">
              {!bountyGate.allowed && (
                <div
                  data-testid="bounty-locked-banner"
                  className="rounded-lg border border-[#7F2929] bg-[#211116] px-3.5 py-2.5 text-xs text-[#FCA5A5] flex items-start gap-2"
                >
                  <Lock className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                  <span>{bountyGate.reason}</span>
                </div>
              )}

              {(bountyHotLeads.length > 0 || aceMods.bountyCaptureBonusPct > 0) && (
                <div
                  data-testid="bounty-active-bonuses"
                  className="rounded-xl border border-[#38BDF8]/40 bg-[#0A1826] px-3.5 py-2.5 text-xs text-[#CBD5E1] flex flex-wrap items-center gap-2"
                >
                  <span className="font-bold text-[#7DD3FC]">Active Guild Edge:</span>
                  {bountyHotLeads.length > 0 && (
                    <span className="font-mono-tabular text-[11px] text-[#4EBA87]">
                      Cantina Hot Lead ({bountyHotLeads[0].title}: +{bountyHotLeads[0].bonusPct}% Payout)
                    </span>
                  )}
                  {aceMods.bountyCaptureBonusPct > 0 && (
                    <span className="font-mono-tabular text-[11px] text-[#F4D18C]">
                      Ace Perks (+{aceMods.bountyCaptureBonusPct}% Live Capture Bonus)
                    </span>
                  )}
                </div>
              )}

              <p className="text-xs text-[#9FB0C3]">
                Accept a holopuck, triangulate the target world on the Astrogation Radar, then breach their hideout in a full{' '}
                <strong className="text-white">XCOM 2-style 8×6 Squad Cover Takedown</strong> to freeze them in{' '}
                <strong className="text-[#7DD3FC]">Carbonite (+40% Payout)</strong> or eliminate them. Every completed hunt awards{' '}
                <strong className="text-[#E0A43E]">Ace XP &amp; Salvage Parts</strong>.
              </p>

              {EXPANSION_CATALOG.bountyContracts.map((contract) => (
                <div
                  key={contract.id}
                  className="rounded-xl border border-[#1E2C3E] bg-[#101824] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-baseline gap-2">
                      <span className="text-sm font-semibold text-white">{contract.targetName}</span>
                      <span className="font-mono-tabular text-[11px] text-[#94A3B8]">
                        {contract.species} · Threat Tier {contract.difficulty}
                      </span>
                    </div>
                    <p className="text-xs text-[#CBD5E1]">{contract.charge}</p>
                    <div className="font-mono-tabular text-[11px] text-[#E0A43E]">
                      Base {contract.basePayout.toLocaleString()} cr · Alive Carbonite{' '}
                      {Math.round(contract.basePayout * 1.4).toLocaleString()} cr
                    </div>
                  </div>
                  <button
                    type="button"
                    data-testid={`accept-bounty-${contract.id}`}
                    disabled={!bountyGate.allowed}
                    onClick={() => handleAccept(contract.id)}
                    className="min-h-[44px] px-4 rounded-xl bg-[#E0A43E] text-[#0B0F14] text-xs font-bold hover:bg-[#EBBA61] disabled:bg-[#192330] disabled:text-[#64748B] disabled:cursor-not-allowed inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0"
                  >
                    {bountyGate.allowed ? (
                      <Crosshair className="w-4 h-4" aria-hidden="true" />
                    ) : (
                      <Lock className="w-4 h-4" aria-hidden="true" />
                    )}
                    {bountyGate.allowed ? 'Take Puck' : `Age ${bountyGate.minAge ?? 16}+`}
                  </button>
                </div>
              ))}
            </div>
          )}

          {session && (
            <div data-testid="bounty-active-hunt" className="max-w-5xl mx-auto space-y-3">
              {/* Target Dossier */}
              <div className="rounded-xl border border-[#243449] bg-[#101824] p-3 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="text-sm font-semibold text-white">
                    Target: {session.targetName} ({session.species})
                  </div>
                  <div className="text-xs text-[#9FB0C3]">{session.summaryText}</div>
                </div>
                <span className="font-mono-tabular text-xs font-semibold text-[#E0A43E]">
                  Alive: {Math.round(session.basePayout * 1.4).toLocaleString()} cr · Dead:{' '}
                  {session.basePayout.toLocaleString()} cr
                </span>
              </div>

              {session.stage === 'track' && (
                <div className="space-y-3">
                  {/* Large Animated Astrogation Radar */}
                  <div className="rounded-xl border border-[#28394E] bg-[#090F18] p-2.5 sm:p-3 space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span className="font-mono-tabular text-[11px] text-[#E0A43E] font-semibold">
                        STAGE 1/2 · ASTROGATION RADAR ({session.cluesUnlocked}/3 CLUES)
                      </span>
                      {session.cluesUnlocked < 3 && (
                        <button
                          type="button"
                          data-testid="bounty-scan-clue-btn"
                          onClick={handleScanClue}
                          className="min-h-[44px] px-3.5 rounded-lg border border-[#38BDF8]/50 bg-[#0E2030] text-xs font-semibold text-[#9ED8FF] inline-flex items-center gap-1.5"
                        >
                          <Radar className="w-3.5 h-3.5" aria-hidden="true" />
                          Run Sector Ping
                        </button>
                      )}
                    </div>

                    <canvas
                      ref={canvasRef}
                      width={RADAR_W}
                      height={RADAR_H}
                      data-testid="bounty-arena-canvas"
                      onPointerDown={handleRadarPointerDown}
                      onPointerMove={handleRadarPointerMove}
                      onPointerUp={handleRadarPointerUp}
                      onPointerCancel={() => {
                        simRef.current.dragging = false;
                      }}
                      className="w-full rounded-xl border border-[#253549] bg-[#060B12] cursor-crosshair block touch-none"
                    />

                    <div className="space-y-1 text-xs text-[#CBD5E1] px-1">
                      <div>
                        <span className="font-mono-tabular text-[11px] text-[#E0A43E] mr-1.5">Clue 1:</span>
                        {session.hyperlaneHint}
                      </div>
                      {session.cluesUnlocked >= 2 && (
                        <div>
                          <span className="font-mono-tabular text-[11px] text-[#38BDF8] mr-1.5">Clue 2:</span>
                          {session.sectorHint}
                        </div>
                      )}
                      {session.cluesUnlocked >= 3 && (
                        <div>
                          <span className="font-mono-tabular text-[11px] text-[#86EFAC] mr-1.5">Clue 3:</span>
                          {session.localIntel} — Confirmed world:{' '}
                          <strong>
                            {session.targetPlanetName} [{session.targetGridCoord}]
                          </strong>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Candidate Sector Planets */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
                    {session.candidatePlanetIds.map((pid) => {
                      const planet = catalog.planets.find((p) => p.id === pid);
                      return (
                        <button
                          key={pid}
                          type="button"
                          data-testid={`bounty-guess-${pid}`}
                          onClick={() => handleGuessWorld(pid)}
                          className="min-h-[48px] p-2.5 rounded-xl border border-[#233246] bg-[#101824] hover:border-[#E0A43E] text-left flex items-center justify-between gap-2 transition-colors"
                        >
                          <div>
                            <div className="text-xs font-semibold text-white">{planet?.name ?? pid}</div>
                            <div className="font-mono-tabular text-[10px] text-[#94A3B8]">
                              {planet?.region ?? 'Outer Rim'}
                            </div>
                          </div>
                          <span className="font-mono-tabular text-xs font-bold text-[#E0A43E] inline-flex items-center gap-1">
                            <MapPin className="w-3.5 h-3.5" aria-hidden="true" />
                            {planet?.gridCoord ?? '—'}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {session.stage === 'confront' && (
                <div className="space-y-3">
                  {/* Capture Mode Selector (Carbonite Stun vs Lethal Elimination) */}
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#243449] bg-[#0F1622] px-3 py-2">
                    <span className="font-mono-tabular text-[11px] text-[#E0A43E] font-semibold">
                      STAGE 2/2 · XCOM SQUAD BREACH ({session.targetPlanetName})
                    </span>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setConfrontTool('carbonite')}
                        className={`min-h-[44px] px-3 rounded-lg text-xs font-bold border inline-flex items-center gap-1.5 ${
                          confrontTool === 'carbonite'
                            ? 'border-[#38BDF8] bg-[#102638] text-[#7DD3FC]'
                            : 'border-[#253142] bg-[#111924] text-[#94A3B8]'
                        }`}
                      >
                        <Snowflake className="w-3.5 h-3.5" aria-hidden="true" />
                        Carbonite Stun (+40%)
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfrontTool('eliminate')}
                        className={`min-h-[44px] px-3 rounded-lg text-xs font-bold border inline-flex items-center gap-1.5 ${
                          confrontTool === 'eliminate'
                            ? 'border-[#E0A43E] bg-[#261D10] text-[#FDE68A]'
                            : 'border-[#253142] bg-[#111924] text-[#94A3B8]'
                        }`}
                      >
                        <Skull className="w-3.5 h-3.5" aria-hidden="true" />
                        Lethal Takedown
                      </button>
                    </div>
                  </div>

                  {/* Embedded Full XCOM 2 Squad Cover Takedown Arena! */}
                  <XcomSquadArena
                    lore={lore}
                    mode="bounty"
                    quarryName={session.targetName}
                    rivalName={session.rivalHunterName}
                    includeRival={session.rivalAmbushActive}
                    playerCombatStat={state.stats.combat}
                    planetName={session.targetPlanetName}
                    locationName={session.targetPlanetName}
                    allowTurn1MapReroll
                    canvasTestId="bounty-arena-canvas"
                    onFinish={(res) => {
                      const cur = sessionRef.current;
                      if (!cur || cur.stage !== 'confront') return;
                      let working = cur;
                      if (working.rivalAmbushActive && res.won) {
                        working = resolveBountyConfrontation(working, state, 'counter_rival');
                      }
                      if (working.stage === 'confront') {
                        const final = resolveBountyConfrontation(working, state, confrontTool);
                        setSession(final);
                        if (final.stage === 'resolved') {
                          commitFinalHunt(final);
                        }
                      }
                    }}
                  />

                  {/* Preserved Direct Resolution Fallback Buttons */}
                  {session.rivalAmbushActive && (
                    <div className="rounded-xl border border-[#7F2929] bg-[#211116] p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="text-xs text-[#FCA5A5] inline-flex items-center gap-1.5 font-semibold">
                        <ShieldAlert className="w-4 h-4 shrink-0" aria-hidden="true" />
                        Rival Ambush Active: {session.rivalHunterName} (+800 cr Guild bonus if outdrawn)
                      </div>
                      <button
                        type="button"
                        data-testid="bounty-counter-rival-btn"
                        onClick={() => handleConfront('counter_rival')}
                        className="min-h-[44px] px-4 rounded-lg bg-[#F87171] text-[#1A080C] text-xs font-bold whitespace-nowrap shrink-0"
                      >
                        Direct Outdraw Rival
                      </button>
                    </div>
                  )}

                  {/* Quick-Draw Timing Bar for Direct Standoff Buttons */}
                  <CombatTimingBar
                    enabled={timingEnabled}
                    onToggle={(next) => {
                      setTimingEnabled(next);
                      setCombatTimingBarEnabled(next);
                    }}
                    cursorRef={timingCursorRef}
                    lastResult={lastTiming}
                    label="Quick-Draw Takedown Timing"
                  />

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <button
                      type="button"
                      data-testid="bounty-carbonite-btn"
                      onClick={() => handleConfront('carbonite')}
                      className="min-h-[48px] px-3 py-2 rounded-xl border border-[#38BDF8] bg-[#0E2030] hover:bg-[#132B40] text-left flex items-center justify-between gap-2"
                    >
                      <span className="text-xs font-bold text-[#7DD3FC] inline-flex items-center gap-1.5">
                        <Snowflake className="w-4 h-4" aria-hidden="true" />
                        Direct Carbonite Freeze (+40%)
                      </span>
                      <span className="font-mono-tabular text-[11px] text-[#CBD5E1]">
                        {Math.round(session.basePayout * 1.4).toLocaleString()} cr
                      </span>
                    </button>

                    <button
                      type="button"
                      data-testid="bounty-eliminate-btn"
                      onClick={() => handleConfront('eliminate')}
                      className="min-h-[48px] px-3 py-2 rounded-xl border border-[#E0A43E] bg-[#1F180D] hover:bg-[#2A2010] text-left flex items-center justify-between gap-2"
                    >
                      <span className="text-xs font-bold text-[#FDE68A] inline-flex items-center gap-1.5">
                        <Skull className="w-4 h-4" aria-hidden="true" />
                        Direct Elimination (Dead)
                      </span>
                      <span className="font-mono-tabular text-[11px] text-[#CBD5E1]">
                        {session.basePayout.toLocaleString()} cr
                      </span>
                    </button>
                  </div>
                </div>
              )}

              {session.stage === 'resolved' && (
                <div className="space-y-3">
                  {lootDrops.length > 0 && <CombatLootCard drops={lootDrops} />}
                  <div className="flex flex-wrap gap-2.5">
                    <button
                      type="button"
                      onClick={() => setSession(null)}
                      className="min-h-[46px] flex-1 rounded-xl bg-[#E0A43E] text-[#0B0F14] text-xs sm:text-sm font-bold"
                    >
                      Return to Bounty Board
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setSession(null);
                        onClose();
                      }}
                      className="min-h-[46px] px-4 rounded-xl border border-[#243449] bg-[#101824] text-xs font-semibold text-[#CBD5E1]"
                    >
                      Close
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
