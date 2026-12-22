import React, { useMemo, useState } from 'react';
import { SheetGrabHandle } from './UnifiedSheetModal';
import {
  Cpu,
  Landmark,
  Lock,
  Shield,
  Sparkles,
  Swords,
  ToggleLeft,
  ToggleRight,
  X,
} from 'lucide-react';
import { makeMonotonicChronicleId } from '../engine/chronicleIds';
import { recordDivergenceInput } from '../engine/divergenceEngine';
import { applyScaledStatMods, enforceAttributeHardCaps } from '../engine/statGrowth';
import type { CharacterState, SkillEncounterKind } from '../engine/types';
import { playDatapadTone } from '../engine/sound';

export interface TacticalSkillEncounterModalProps {
  open: boolean;
  state: CharacterState;
  initialKind?: SkillEncounterKind;
  onCommitState: (nextState: CharacterState, notice?: string) => void;
  onClose: () => void;
  breadcrumbBar?: React.ReactNode;
}

type SaberStance = 'soresu' | 'djem_so' | 'makashi';

const SABER_STANCES: Array<{
  id: SaberStance;
  name: string;
  beats: SaberStance;
  hint: string;
}> = [
  { id: 'soresu', name: 'Form III: Soresu', beats: 'djem_so', hint: 'Tight defense that counters heavy Djem So power strikes.' },
  { id: 'djem_so', name: 'Form V: Djem So', beats: 'makashi', hint: 'Overwhelming kinetic sweeps that break refined Makashi fencing.' },
  { id: 'makashi', name: 'Form II: Makashi', beats: 'soresu', hint: 'Precision dueling thrusts that slip past Soresu guard.' },
];

const SLICE_GRID_CODES = ['A7', 'C4', 'E9', 'F2', 'B8', 'D1', 'G5', 'H3', 'K6'];

interface SenateBlock {
  id: string;
  name: string;
  stance: string;
  cost: number;
  votes: number;
  bribeHint: string;
}

const SENATE_BLOCKS: SenateBlock[] = [
  { id: 'core_worlds', name: 'Core Worlds Caucus', stance: 'Pro-Stability', cost: 2500, votes: 28, bribeHint: 'Promise tariff stability' },
  { id: 'mid_rim', name: 'Mid Rim Delegation', stance: 'Swing Vote', cost: 1600, votes: 22, bribeHint: 'Guarantee hyperlane patrols' },
  { id: 'outer_rim', name: 'Outer Rim Coalition', stance: 'Populist', cost: 1200, votes: 18, bribeHint: 'Fund colonial med-freighters' },
  { id: 'commerce_bloc', name: 'Trade & Banking Bloc', stance: 'Mercantile', cost: 3200, votes: 25, bribeHint: 'Grant customs charter' },
];

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

export const TacticalSkillEncounterModal: React.FC<TacticalSkillEncounterModalProps> = ({
  open,
  state,
  initialKind = 'lightsaber_forms',
  onCommitState,
  onClose,
  breadcrumbBar,
}) => {
  const [kind, setKind] = useState<SkillEncounterKind>(
    initialKind === 'lightsaber_forms' && !state.forceSensitive ? 'terminal_slicing' : initialKind
  );
  const [autoResolve, setAutoResolve] = useState<boolean>(
    Boolean(state.skillEncounterStats?.autoResolvePreferred)
  );
  const [feedback, setFeedback] = useState<string | null>(null);

  // 1. Lightsaber Stance Duel (3-round quick clash)
  const [duelRound, setDuelRound] = useState(1);
  const [duelPlayerScore, setDuelPlayerScore] = useState(0);
  const [duelEnemyScore, setDuelEnemyScore] = useState(0);
  const [duelLog, setDuelLog] = useState<string[]>([]);

  // 2. Terminal Slicing Grid (match 3 target hexes in sequence)
  const targetSeq = useMemo(
    () => [
      SLICE_GRID_CODES[(state.currentYear * 3 + 1000) % SLICE_GRID_CODES.length],
      SLICE_GRID_CODES[(state.age * 5 + 3) % SLICE_GRID_CODES.length],
      SLICE_GRID_CODES[(state.stats.intellect + 2) % SLICE_GRID_CODES.length],
    ],
    [state.currentYear, state.age, state.stats.intellect]
  );
  const [slicePicked, setSlicePicked] = useState<string[]>([]);
  const [sliceMistakes, setSliceMistakes] = useState(0);

  // 3. Backroom Senate Whipping (reach 51+ votes within budget)
  const [whippedIds, setWhippedIds] = useState<string[]>([]);

  if (!open) return null;

  const alreadyRanThisYear = state.skillEncounterStats?.lastEncounterYear === state.currentYear;

  const commitEncounterResult = (
    encounterKind: SkillEncounterKind,
    won: boolean,
    creditsDelta: number,
    statPatch: Partial<CharacterState['stats']>,
    summaryText: string,
    divergenceThread: 'order_survival' | 'diplomatic_reform' | 'syndicate_dominance'
  ) => {
    const prevStats = state.skillEncounterStats ?? {
      autoResolvePreferred: autoResolve,
      duelsWon: 0,
      terminalsSliced: 0,
      billsWhipped: 0,
      lastEncounterYear: null,
    };

    const moraleDelta = statPatch.morale ?? 0;
    const encScaled = applyScaledStatMods(state, {
      combat: statPatch.combat ?? 0,
      intellect: statPatch.intellect ?? 0,
      charisma: statPatch.charisma ?? 0,
      morale: moraleDelta,
    });

    let nextState: CharacterState = enforceAttributeHardCaps({
      ...state,
      credits: Math.max(0, state.credits + creditsDelta),
      stats: encScaled.stats,
      statProgress: encScaled.statProgress,
      annualStatGains: encScaled.annualStatGains,
      skillEncounterStats: {
        autoResolvePreferred: autoResolve,
        duelsWon: prevStats.duelsWon + (encounterKind === 'lightsaber_forms' && won ? 1 : 0),
        terminalsSliced: prevStats.terminalsSliced + (encounterKind === 'terminal_slicing' && won ? 1 : 0),
        billsWhipped: prevStats.billsWhipped + (encounterKind === 'senate_whipping' && won ? 1 : 0),
        lastEncounterYear: state.currentYear,
      },
      chronicle: [
        {
          id: makeMonotonicChronicleId('skill_enc', state.currentYear, state.age, state.chronicle.length + 1),
          year: state.currentYear,
          age: state.age,
          type: encounterKind === 'lightsaber_forms' ? ('event' as const) : ('career' as const),
          title:
            encounterKind === 'lightsaber_forms'
              ? won
                ? 'Lightsaber Form Duel Victory'
                : 'Lightsaber Form Sparring Defeat'
              : encounterKind === 'terminal_slicing'
                ? won
                  ? 'Imperial Data-Vault Sliced'
                  : 'Terminal Slicing Lockout'
                : won
                  ? 'Senate Coalition Whipped'
                  : 'Senate Floor Vote Stalled',
          body: summaryText,
        },
        ...state.chronicle,
      ].slice(0, 150),
    });

    nextState = recordDivergenceInput(nextState, {
      source: 'skill_encounter',
      threadId: divergenceThread,
      pressureDelta: won ? 7 : 3,
      divergenceDelta: won ? 4 : 1,
      summary: summaryText,
    });

    playDatapadTone(won ? 'victory' : 'alert');
    setFeedback(summaryText);
    onCommitState(nextState, summaryText);
  };

  const handleAutoResolve = () => {
    if (alreadyRanThisYear) {
      setFeedback('You already completed a tactical skill encounter this year. Return next year.');
      return;
    }
    if (kind === 'lightsaber_forms') {
      if (!state.forceSensitive) {
        setFeedback('Requires Force sensitivity to fight a lightsaber duel. Choose Slicing Grid or Senate Votes instead.');
        playDatapadTone('alert');
        return;
      }
      const score = state.stats.combat + state.forceLevel * 0.45;
      const won = score >= 45;
      commitEncounterResult(
        'lightsaber_forms',
        won,
        won ? 2800 : 400,
        won ? { combat: 4, morale: 3 } : { combat: 2 },
        won
          ? 'Auto-Resolved Form Duel: Your disciplined stance transitions overwhelmed the challenger (+4 Combat, +2,800 cr).'
          : 'Auto-Resolved Form Duel: The challenger edged your guard, though you absorbed valuable blade footwork (+2 Combat).',
        'order_survival'
      );
      return;
    }
    if (kind === 'terminal_slicing') {
      const won = state.stats.intellect >= 40;
      commitEncounterResult(
        'terminal_slicing',
        won,
        won ? 4200 : 0,
        won ? { intellect: 4 } : { intellect: 1 },
        won
          ? 'Auto-Resolved Slicing Run: You bypassed the Imperial encryption lattice cleanly (+4 Intellect, +4,200 cr intel payout).'
          : 'Auto-Resolved Slicing Run: Security ICE purged your spike before extraction (+1 Intellect).',
        'syndicate_dominance'
      );
      return;
    }
    const won = state.stats.charisma >= 42;
    commitEncounterResult(
      'senate_whipping',
      won,
      won ? 3500 : -500,
      won ? { charisma: 4 } : { charisma: 2 },
      won
        ? 'Auto-Resolved Senate Whipping: Your backroom concessions locked 58% of the floor (+4 Charisma, +3,500 cr lobbying grant).'
        : 'Auto-Resolved Senate Whipping: Rival whips blocked quorum, costing minor campaign reserves (+2 Charisma).',
      'diplomatic_reform'
    );
  };

  const handleDuelStance = (playerStance: SaberStance) => {
    if (!state.forceSensitive) {
      setFeedback('Requires Force sensitivity to fight a lightsaber duel. Choose Slicing Grid or Senate Votes instead.');
      playDatapadTone('alert');
      return;
    }
    if (alreadyRanThisYear) {
      setFeedback('You already completed a tactical skill encounter this year.');
      return;
    }
    const enemyPool: SaberStance[] = ['soresu', 'djem_so', 'makashi'];
    const enemyStance = enemyPool[(state.currentYear + duelRound + state.age) % 3];
    const pMeta = SABER_STANCES.find((s) => s.id === playerStance)!;
    const eMeta = SABER_STANCES.find((s) => s.id === enemyStance)!;

    let pGain = 0;
    let eGain = 0;
    let line = '';
    if (pMeta.beats === enemyStance) {
      pGain = 1;
      line = `Round ${duelRound}: ${pMeta.name} countered ${eMeta.name} cleanly!`;
    } else if (eMeta.beats === playerStance) {
      eGain = 1;
      line = `Round ${duelRound}: ${eMeta.name} broke through your ${pMeta.name} stance.`;
    } else {
      const statEdge = state.stats.combat + (state.forceSensitive ? state.forceLevel * 0.3 : 0) >= 50;
      if (statEdge) {
        pGain = 1;
        line = `Round ${duelRound}: Mirrored ${pMeta.name} blades clashed—your combat edge won the lock!`;
      } else {
        eGain = 1;
        line = `Round ${duelRound}: Mirrored ${pMeta.name} blades clashed—opponent forced you back.`;
      }
    }

    const nextP = duelPlayerScore + pGain;
    const nextE = duelEnemyScore + eGain;
    setDuelPlayerScore(nextP);
    setDuelEnemyScore(nextE);
    setDuelLog((prev) => [...prev, line]);
    playDatapadTone(pGain > 0 ? 'confirm' : 'alert');

    if (duelRound >= 3 || nextP >= 2 || nextE >= 2) {
      const won = nextP >= nextE;
      commitEncounterResult(
        'lightsaber_forms',
        won,
        won ? 3600 : 500,
        won ? { combat: 5, morale: 4 } : { combat: 2 },
        won
          ? `Tactical Lightsaber Form Victory (${nextP}-${nextE})! Your stance reads dominated the dueling ring (+5 Combat, +3,600 cr).`
          : `Fierce Lightsaber Form Clash (${nextP}-${nextE}). You yielded the ring with sharp combat lessons (+2 Combat).`,
        'order_survival'
      );
      setDuelRound(1);
      setDuelPlayerScore(0);
      setDuelEnemyScore(0);
    } else {
      setDuelRound((r) => r + 1);
    }
  };

  const handleSliceTile = (code: string) => {
    if (alreadyRanThisYear) {
      setFeedback('You already completed a tactical skill encounter this year.');
      return;
    }
    const expected = targetSeq[slicePicked.length];
    if (code === expected) {
      const nextPicked = [...slicePicked, code];
      setSlicePicked(nextPicked);
      playDatapadTone('confirm');
      if (nextPicked.length >= targetSeq.length) {
        commitEncounterResult(
          'terminal_slicing',
          true,
          5200,
          { intellect: 5, morale: 4 },
          `Sliced the encrypted data-vault sequence (${targetSeq.join(' → ')}) with zero trace! Extracted +5,200 cr in black-market intelligence (+5 Intellect).`,
          'syndicate_dominance'
        );
        setSlicePicked([]);
        setSliceMistakes(0);
      }
    } else {
      const nextMistakes = sliceMistakes + 1;
      setSliceMistakes(nextMistakes);
      playDatapadTone('alert');
      if (nextMistakes >= 2) {
        commitEncounterResult(
          'terminal_slicing',
          false,
          0,
          { intellect: 1 },
          'Imperial security ICE tripped after two mis-keyed hexes. You burned the spike before trace-lock (+1 Intellect).',
          'syndicate_dominance'
        );
        setSlicePicked([]);
        setSliceMistakes(0);
      }
    }
  };

  const toggleWhipBlock = (id: string) => {
    setWhippedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const totalWhipVotes = whippedIds.reduce(
    (sum, id) => sum + (SENATE_BLOCKS.find((b) => b.id === id)?.votes ?? 0),
    Math.min(18, Math.round(state.stats.charisma * 0.22))
  );
  const totalWhipCost = whippedIds.reduce(
    (sum, id) => sum + (SENATE_BLOCKS.find((b) => b.id === id)?.cost ?? 0),
    0
  );

  const handleCallSenateVote = () => {
    if (alreadyRanThisYear) {
      setFeedback('You already completed a tactical skill encounter this year.');
      return;
    }
    if (state.credits < totalWhipCost) {
      setFeedback(`Insufficient credits for those concessions (need ${totalWhipCost.toLocaleString()} cr).`);
      return;
    }
    const passed = totalWhipVotes >= 51;
    commitEncounterResult(
      'senate_whipping',
      passed,
      passed ? 6400 - totalWhipCost : -totalWhipCost,
      passed ? { charisma: 5, morale: 3 } : { charisma: 2 },
      passed
        ? `Senate Motion Passed with ${totalWhipVotes}% floor backing! Your coalition reshaped sector appropriations (+5 Charisma, net ${(6400 - totalWhipCost).toLocaleString()} cr).`
        : `Senate Motion Failed at ${totalWhipVotes}% (needed 51%). Concessions spent, though your name gained recognition in the rotunda.`,
      'diplomatic_reform'
    );
    setWhippedIds([]);
  };

  return (
    <div
      data-testid="skill-encounter-modal"
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/80 backdrop-blur-sm p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Tactical Star Wars Skill Encounters"
    >
      <div className="datapad-sheet-card w-full sm:max-w-2xl max-h-[92dvh] flex flex-col rounded-t-3xl sm:rounded-2xl border border-[#243449] bg-[#0B1018] shadow-2xl overflow-hidden pb-safe-bottom">
        <SheetGrabHandle className="bg-[#101824]" />
        {breadcrumbBar}
        <header className="shrink-0 flex items-center justify-between gap-3 px-4 py-3.5 border-b border-[#1E2C3E] bg-[#101824]">
          <div className="min-w-0">
            <div className="font-mono-tabular text-[10px] uppercase tracking-wider text-[#E0A43E]">
              Optional 15-Second Tactile Encounters · Auto-Resolve Supported
            </div>
            <h2 className="font-display text-lg font-bold text-white truncate">
              Star Wars Skill Encounters
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Skill Encounters"
            className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-xl border border-[#243449] bg-[#0B1018] text-[#CBD5E1]"
          >
            <X className="w-5 h-5" />
          </button>
        </header>

        {/* Mode Switcher */}
        <div className="shrink-0 grid grid-cols-3 border-b border-[#1E2C3E] bg-[#0D131D]">
          {(
            [
              { id: 'lightsaber_forms', label: 'Blade Forms', icon: Swords },
              { id: 'terminal_slicing', label: 'Slicing Grid', icon: Cpu },
              { id: 'senate_whipping', label: 'Senate Votes', icon: Landmark },
            ] as const
          ).map((t) => {
            const Icon = t.icon;
            const active = kind === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setKind(t.id)}
                className={`min-h-[46px] px-2 text-xs font-bold inline-flex items-center justify-center gap-1.5 border-b-2 transition-colors ${
                  active
                    ? 'border-[#E0A43E] text-[#FDE68A] bg-[#141D2A]'
                    : 'border-transparent text-[#8C9BAE]'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span className="truncate">{t.label}</span>
              </button>
            );
          })}
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          {/* Auto-Resolve Text Mode Toggle */}
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#243449] bg-[#0F1724] px-3.5 py-2.5">
            <div>
              <div className="text-xs font-bold text-white">Pure Text-Sim Auto-Resolve Mode</div>
              <div className="text-[11px] text-[#94A3B8]">
                Prefer instant stat-based resolution without playing the minigame? Toggle on or click instant resolve.
              </div>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setAutoResolve((v) => !v)}
                className="min-h-[40px] px-2.5 rounded-lg border border-[#243449] bg-[#0B1018] text-xs font-semibold text-[#CBD5E1] inline-flex items-center gap-1.5"
              >
                {autoResolve ? (
                  <ToggleRight className="w-5 h-5 text-[#3FA372]" aria-hidden="true" />
                ) : (
                  <ToggleLeft className="w-5 h-5 text-[#64748B]" aria-hidden="true" />
                )}
                <span>{autoResolve ? 'Text Mode On' : 'Tactile Mode'}</span>
              </button>
              <button
                type="button"
                data-testid="skill-encounter-autoresolve-btn"
                disabled={alreadyRanThisYear || (kind === 'lightsaber_forms' && !state.forceSensitive)}
                onClick={handleAutoResolve}
                className="min-h-[40px] px-3 rounded-lg bg-[#E0A43E] text-[#090D12] text-xs font-bold disabled:opacity-45"
              >
                Auto-Resolve Now
              </button>
            </div>
          </div>

          {feedback && (
            <div className="rounded-xl border border-[#38BDF8]/40 bg-[#0B1D30] px-3.5 py-2.5 text-xs text-[#E0F2FE]">
              {feedback}
            </div>
          )}

          {alreadyRanThisYear && (
            <div className="rounded-xl border border-white/[0.08] bg-[#101620] p-3 text-xs text-[#94A3B8]">
              Annual skill encounter completed for this year. Age up to run another duel, slice, or Senate vote.
            </div>
          )}

          {/* 1. Lightsaber Form Stance Duel */}
          {kind === 'lightsaber_forms' && (
            <div className="space-y-3" data-testid="skill-lightsaber-panel">
              {!state.forceSensitive && (
                <div
                  data-testid="skill-lightsaber-locked-banner"
                  className="rounded-xl border border-[#D98A2B]/40 bg-[#1B150E] px-3.5 py-2.5 flex items-center gap-2 text-xs text-[#F4D18C]"
                >
                  <Lock className="w-4 h-4 text-[#D98A2B] shrink-0" aria-hidden="true" />
                  <span>
                    Requires Force sensitivity to fight a lightsaber duel. Switch to Slicing Grid or Senate Votes.
                  </span>
                </div>
              )}
              <div className="rounded-xl border border-[#243449] bg-[#101824] p-3.5 flex items-center justify-between gap-2">
                <div>
                  <div className="text-sm font-bold text-white">Best-of-3 Lightsaber Form Stance Clash</div>
                  <div className="text-xs text-[#94A3B8]">
                    Soresu counters Djem So · Djem So breaks Makashi · Makashi pierces Soresu.
                  </div>
                </div>
                <div className="font-mono-tabular text-xs font-bold text-[#FDE68A] shrink-0">
                  R{duelRound} · You {duelPlayerScore} - {duelEnemyScore} Foe
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                {SABER_STANCES.map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    disabled={alreadyRanThisYear || !state.forceSensitive}
                    onClick={() => handleDuelStance(s.id)}
                    className="min-h-[82px] text-left rounded-xl border border-[#2A3C54] bg-[#0F1724] hover:border-[#E0A43E] p-3 space-y-1 transition-colors disabled:opacity-45 disabled:cursor-not-allowed"
                  >
                    <div className="font-bold text-xs text-[#FDE68A] inline-flex items-center gap-1.5">
                      <Shield className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>{s.name}</span>
                    </div>
                    <p className="text-[11px] text-[#94A3B8] leading-snug">{s.hint}</p>
                  </button>
                ))}
              </div>

              {duelLog.length > 0 && (
                <div className="space-y-1.5">
                  {duelLog.slice(-3).map((line, idx) => (
                    <div key={idx} className="rounded-lg border border-white/[0.06] bg-[#090F17] px-3 py-1.5 text-xs text-[#CBD5E1]">
                      {line}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* 2. Imperial Terminal Slicing Grid */}
          {kind === 'terminal_slicing' && (
            <div className="space-y-3" data-testid="skill-slicing-panel">
              <div className="rounded-xl border border-[#243449] bg-[#101824] p-3.5 space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-bold text-white">Imperial Encryption Lattice</span>
                  <span className="font-mono-tabular text-xs text-[#FCA5A5]">
                    ICE Alerts: {sliceMistakes}/2
                  </span>
                </div>
                <div className="font-mono-tabular text-xs text-[#7DD3FC]">
                  TARGET SEQUENCE: {targetSeq.map((c, i) => (i < slicePicked.length ? `[${c} ✓]` : c)).join(' → ')}
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2.5">
                {SLICE_GRID_CODES.map((code) => {
                  const matched = slicePicked.includes(code);
                  return (
                    <button
                      key={code}
                      type="button"
                      disabled={alreadyRanThisYear || matched}
                      onClick={() => handleSliceTile(code)}
                      className={`min-h-[56px] rounded-xl border font-mono-tabular text-sm font-bold transition-colors ${
                        matched
                          ? 'border-[#3FA372] bg-[#0D2118] text-[#6EE7B7]'
                          : 'border-[#243449] bg-[#0F1724] hover:border-[#38BDF8] text-white'
                      }`}
                    >
                      0x{code}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* 3. Backroom Senate Vote-Trading */}
          {kind === 'senate_whipping' && (
            <div className="space-y-3" data-testid="skill-senate-panel">
              <div className="rounded-xl border border-[#243449] bg-[#101824] p-3.5 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="text-sm font-bold text-white">Galactic Senate Floor Coalition</div>
                  <div className="text-xs text-[#94A3B8]">
                    Secure at least 51% floor support before calling the vote. Your charisma provides a base block.
                  </div>
                </div>
                <div className="font-mono-tabular text-xs text-right">
                  <div className={totalWhipVotes >= 51 ? 'text-[#6EE7B7] font-bold' : 'text-[#FDE68A]'}>
                    Projected Vote: {totalWhipVotes}% / 51%
                  </div>
                  <div className="text-[#94A3B8]">Cost: {totalWhipCost.toLocaleString()} cr</div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {SENATE_BLOCKS.map((b) => {
                  const active = whippedIds.includes(b.id);
                  return (
                    <button
                      key={b.id}
                      type="button"
                      disabled={alreadyRanThisYear}
                      onClick={() => toggleWhipBlock(b.id)}
                      className={`min-h-[68px] text-left rounded-xl border p-3 transition-colors ${
                        active
                          ? 'border-[#3FA372] bg-[#0D1E16]'
                          : 'border-[#243449] bg-[#0F1724] hover:border-[#3A4D66]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 text-xs font-bold text-white">
                        <span>{b.name}</span>
                        <span className="font-mono-tabular text-[#6EE7B7]">+{b.votes}%</span>
                      </div>
                      <div className="text-[11px] text-[#94A3B8] mt-0.5">
                        {b.bribeHint} · {b.cost.toLocaleString()} cr
                      </div>
                    </button>
                  );
                })}
              </div>

              <div className="flex justify-end">
                <button
                  type="button"
                  disabled={alreadyRanThisYear}
                  onClick={handleCallSenateVote}
                  className="min-h-[46px] px-5 rounded-xl bg-[#38BDF8] text-[#090D12] text-xs font-bold inline-flex items-center gap-1.5 disabled:opacity-45"
                >
                  <Sparkles className="w-4 h-4" aria-hidden="true" />
                  <span>Call Floor Vote ({totalWhipVotes}%)</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
