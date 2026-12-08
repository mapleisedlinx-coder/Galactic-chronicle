import React, { useMemo, useState } from 'react';
import {
  Activity,
  Award,
  BookOpen,
  Clock,
  Compass,
  Eye,
  HeartPulse,
  KeyRound,
  Network,
  Shield,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import type {
  CharacterState,
  CountdownClockRecord,
  GameCatalog,
  HallOfLegendsEntry,
  LivingMemoryKind,
  StorytellerDirectorId,
} from '../engine/types';
import {
  COPING_MECHANISMS,
  STORYTELLER_DIRECTORS,
  actOnCountdownClock,
  ensureStoryEngineState,
  executeCopingMechanism,
  executeSecretOrHookAction,
  formatGalacticYear,
  getLegacyScore,
  getPersonalityTrait,
  getStorytellerDirector,
  getStressStatusInfo,
  interveneInNpcScheme,
  investigateNpcSecret,
  loadHallOfLegends,
  recordCharacterToHallOfLegends,
  removeHallOfLegendsEntry,
  setStorytellerDirector,
  toggleHallOfLegendsCameo,
} from '../engine/engine';
import type { ExpansionCommitFn } from './ExpansionPanels';
import { playDatapadTone } from '../engine/sound';

export type StoryEngineModalTab =
  | 'director'
  | 'psyche'
  | 'secrets'
  | 'memories'
  | 'legends';

interface StoryEngineModalProps {
  open: boolean;
  state: CharacterState;
  catalog: GameCatalog;
  initialTab?: StoryEngineModalTab;
  onCommitState: ExpansionCommitFn;
  onClose: () => void;
  breadcrumbBar?: React.ReactNode;
}

const MODAL_TABS: Array<{
  id: StoryEngineModalTab;
  label: string;
  Icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'director', label: 'Director & Clocks', Icon: Clock },
  { id: 'psyche', label: 'Psyche & Scars', Icon: HeartPulse },
  { id: 'secrets', label: 'Secrets & Hooks', Icon: KeyRound },
  { id: 'memories', label: 'Memories & Schemes', Icon: Network },
  { id: 'legends', label: 'Hall of Legends', Icon: Award },
];

const MEMORY_FILTERS: Array<{ id: 'all' | LivingMemoryKind; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'triumph', label: 'Triumphs' },
  { id: 'bond', label: 'Bonds' },
  { id: 'betrayal', label: 'Betrayals' },
  { id: 'loss', label: 'Losses' },
  { id: 'scar', label: 'Scars' },
  { id: 'secret', label: 'Secrets' },
];

const ClockWheelSvg: React.FC<{
  segments: number;
  maxSegments: number;
  kind: CountdownClockRecord['kind'];
  size?: number;
}> = ({ segments, maxSegments, kind, size = 44 }) => {
  const safeMax = Math.max(2, maxSegments);
  const cx = size / 2;
  const cy = size / 2;
  const r = size / 2 - 4;
  const filledColor = kind === 'threat' ? '#F87171' : '#38BDF8';
  const emptyColor = '#1E2A3A';

  const wedges = [];
  for (let i = 0; i < safeMax; i++) {
    const startAngle = ((i / safeMax) * 360 - 90) * (Math.PI / 180);
    const endAngle = (((i + 1) / safeMax) * 360 - 90) * (Math.PI / 180);
    const gap = 0.08;
    const a1 = startAngle + gap;
    const a2 = endAngle - gap;
    const x1 = cx + r * Math.cos(a1);
    const y1 = cy + r * Math.sin(a1);
    const x2 = cx + r * Math.cos(a2);
    const y2 = cy + r * Math.sin(a2);
    const largeArc = a2 - a1 > Math.PI ? 1 : 0;
    const d = `M ${cx} ${cy} L ${x1.toFixed(2)} ${y1.toFixed(2)} A ${r} ${r} 0 ${largeArc} 1 ${x2.toFixed(2)} ${y2.toFixed(2)} Z`;
    wedges.push(
      <path
        key={i}
        d={d}
        fill={i < segments ? filledColor : emptyColor}
        opacity={i < segments ? 0.92 : 0.65}
      />
    );
  }

  return (
    <svg
      width={size}
      height={size}
      viewBox={`0 0 ${size} ${size}`}
      aria-hidden="true"
      className="shrink-0"
    >
      <circle cx={cx} cy={cy} r={r + 1.5} fill="#0A1018" stroke="#263549" strokeWidth="1" />
      {wedges}
      <circle cx={cx} cy={cy} r={r * 0.44} fill="#0C131D" />
      <text
        x={cx}
        y={cy + 3.5}
        textAnchor="middle"
        fontSize="10"
        fontWeight="700"
        fill="#F8FAFC"
        fontFamily="monospace"
      >
        {segments}/{safeMax}
      </text>
    </svg>
  );
};

export const StoryEngineModal: React.FC<StoryEngineModalProps> = ({
  open,
  state,
  catalog,
  initialTab = 'director',
  onCommitState,
  onClose,
  breadcrumbBar,
}) => {
  const [activeTab, setActiveTab] = useState<StoryEngineModalTab>(initialTab);
  const [memoryFilter, setMemoryFilter] = useState<'all' | LivingMemoryKind>('all');
  const [legends, setLegends] = useState<HallOfLegendsEntry[]>(() => loadHallOfLegends());
  const [localNotice, setLocalNotice] = useState<string | null>(null);

  React.useEffect(() => {
    if (open) {
      setActiveTab(initialTab);
      setLegends(loadHallOfLegends());
      setLocalNotice(null);
    }
  }, [open, initialTab]);

  const se = useMemo(() => ensureStoryEngineState(state), [state]);
  const director = useMemo(() => getStorytellerDirector(se.directorId), [se.directorId]);
  const stressInfo = useMemo(() => getStressStatusInfo(se.stress), [se.stress]);

  const activeClocks = useMemo(
    () => se.clocks.filter((c) => c.status === 'active'),
    [se.clocks]
  );
  const resolvedClocks = useMemo(
    () => se.clocks.filter((c) => c.status !== 'active').slice(0, 4),
    [se.clocks]
  );
  const activeHooks = useMemo(
    () => se.hooks.filter((h) => !h.used),
    [se.hooks]
  );
  const activeSchemes = useMemo(
    () => se.npcSchemes.filter((s) => s.status === 'active'),
    [se.npcSchemes]
  );
  const resolvedSchemes = useMemo(
    () => se.npcSchemes.filter((s) => s.status !== 'active').slice(0, 4),
    [se.npcSchemes]
  );
  const filteredMemories = useMemo(() => {
    if (memoryFilter === 'all') return se.memories;
    return se.memories.filter((m) => m.kind === memoryFilter);
  }, [se.memories, memoryFilter]);

  if (!open) return null;

  const canAct = state.alive && !state.prison;

  const handleSelectDirector = (id: StorytellerDirectorId) => {
    const res = setStorytellerDirector(state, id);
    playDatapadTone('nav');
    setLocalNotice(res.message);
    onCommitState(res.state, res.message, 'nav');
  };

  const handleClockAction = (clockId: string, useHookId?: string) => {
    const res = actOnCountdownClock(state, clockId, useHookId);
    playDatapadTone(res.success ? 'confirm' : 'alert');
    setLocalNotice(res.message);
    if (res.success) {
      onCommitState(res.state, res.message, 'confirm');
    }
  };

  const handleCoping = (copingId: (typeof COPING_MECHANISMS)[number]['id']) => {
    const res = executeCopingMechanism(state, copingId);
    playDatapadTone(res.success ? 'confirm' : 'alert');
    setLocalNotice(res.message);
    if (res.success) {
      onCommitState(res.state, res.message, 'confirm');
    }
  };

  const handleInvestigateSecret = () => {
    const res = investigateNpcSecret(state, catalog);
    playDatapadTone(res.success ? 'promote' : 'alert');
    setLocalNotice(res.message);
    if (res.success) {
      onCommitState(res.state, res.message, 'promote');
    }
  };

  const handleSecretOrHookAction = (
    secretId: string,
    action: 'blackmail' | 'call_in_favor' | 'expose_holonet' | 'bury_secret'
  ) => {
    const res = executeSecretOrHookAction(state, secretId, action, catalog);
    playDatapadTone(res.success ? 'confirm' : 'alert');
    setLocalNotice(res.message);
    if (res.success) {
      onCommitState(res.state, res.message, 'confirm');
    }
  };

  const handleSchemeIntervention = (
    schemeId: string,
    action: 'sabotage' | 'fund' | 'expose'
  ) => {
    const res = interveneInNpcScheme(state, schemeId, action, catalog);
    playDatapadTone(res.success ? 'confirm' : 'alert');
    setLocalNotice(res.message);
    if (res.success) {
      onCommitState(res.state, res.message, 'confirm');
    }
  };

  const handleArchiveCurrentLegend = () => {
    const score = getLegacyScore(state, catalog);
    const archived = recordCharacterToHallOfLegends(state, catalog, score);
    setLegends(loadHallOfLegends());
    playDatapadTone('promote');
    setLocalNotice(
      `Archived ${archived.name} into the Galactic Hall of Legends (${score.toLocaleString()} pts). Future runs can encounter their legacy.`
    );
  };

  const handleToggleCameo = (entryId: string) => {
    const next = toggleHallOfLegendsCameo(entryId);
    setLegends(next);
    playDatapadTone('nav');
  };

  const handleRemoveLegend = (entryId: string) => {
    const next = removeHallOfLegendsEntry(entryId);
    setLegends(next);
    playDatapadTone('alert');
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="story-engine-modal-title"
      data-testid="story-engine-modal"
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#04070D]/82 backdrop-blur-md sm:p-4"
    >
      <div className="modal-cinema-enter w-full max-w-4xl max-h-[92dvh] flex flex-col overflow-hidden rounded-t-2xl sm:rounded-2xl border border-[#2A3B52] bg-[#0B111A] text-[#E6EDF5] shadow-2xl">
        {breadcrumbBar}
        {/* Header */}
        <div className="shrink-0 flex items-center justify-between gap-3 border-b border-[#1E2B3D] bg-[#0E1622] px-4 py-3.5 sm:px-5">
          <div className="min-w-0 space-y-0.5">
            <div className="font-mono-tabular text-[11px] font-semibold text-[#E0A43E] truncate">
              {director.name} · Tension {se.dramaticTension}/100 · {se.pacingPhase.toUpperCase()}
            </div>
            <h2
              id="story-engine-modal-title"
              className="font-display text-xl sm:text-2xl font-bold tracking-wide text-white truncate"
            >
              Living Story Engine
            </h2>
          </div>
          <button
            type="button"
            aria-label="Close Story Engine"
            onClick={onClose}
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg border border-[#253447] bg-[#131E2C] text-[#94A3B8] hover:border-[#E0A43E] hover:text-white shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Single-line horizontal scrollable tabs */}
        <div
          role="tablist"
          aria-label="Story Engine sections"
          className="shrink-0 flex items-center gap-1.5 overflow-x-auto border-b border-[#1A2535] bg-[#090E16] px-4 py-2 no-scrollbar"
        >
          {MODAL_TABS.map(({ id, label, Icon }) => {
            const active = activeTab === id;
            const count =
              id === 'director'
                ? activeClocks.length
                : id === 'psyche'
                  ? se.traits.length
                  : id === 'secrets'
                    ? se.secrets.length
                    : id === 'memories'
                      ? activeSchemes.length
                      : legends.length;
            return (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={active}
                data-testid={`story-engine-tab-${id}`}
                onClick={() => {
                  playDatapadTone('nav');
                  setActiveTab(id);
                }}
                className={`min-h-[40px] inline-flex items-center gap-1.5 rounded-lg border px-3 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? 'border-[#E0A43E] bg-[#1C1A12] text-[#F4D18C]'
                    : 'border-[#1E2B3D] bg-[#0F1723] text-[#94A3B8] hover:border-[#344861] hover:text-white'
                }`}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>{label}</span>
                {count > 0 && (
                  <span className="font-mono-tabular text-[11px] opacity-80">({count})</span>
                )}
              </button>
            );
          })}
        </div>

        {/* Body */}
        <div className="flex-1 min-h-0 overflow-y-auto overscroll-y-contain touch-pan-y p-4 sm:p-5 space-y-4">
          {localNotice && (
            <div
              data-testid="story-engine-notice"
              className="rounded-xl border border-[#2B435E] bg-[#0F1D2C] px-3.5 py-2.5 text-xs text-[#CFE6FA] leading-relaxed"
            >
              {localNotice}
            </div>
          )}

          {/* TAB 1: DIRECTOR & CLOCKS */}
          {activeTab === 'director' && (
            <div className="space-y-4">
              {/* Storyteller Director Selector */}
              <section className="space-y-2.5">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <h3 className="text-sm font-bold text-white">Storyteller AI Director</h3>
                  <span className="font-mono-tabular text-[11px] text-[#94A3B8]">
                    Switch pacing style anytime · Actions left: {state.actionsRemaining}/{state.maxActionsPerYear}
                  </span>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
                  {STORYTELLER_DIRECTORS.map((dir) => {
                    const selected = dir.id === se.directorId;
                    return (
                      <button
                        key={dir.id}
                        type="button"
                        data-testid={`select-director-${dir.id}`}
                        onClick={() => handleSelectDirector(dir.id)}
                        className={`min-h-[84px] rounded-xl border p-3.5 text-left transition-colors space-y-1.5 ${
                          selected
                            ? 'border-[#E0A43E] bg-[#1B1810]'
                            : 'border-[#213044] bg-[#0F1723] hover:border-[#3A506D]'
                        }`}
                      >
                        <div className="flex items-baseline justify-between gap-2">
                          <span className="text-xs font-bold text-white">{dir.name}</span>
                          <span
                            className={`font-mono-tabular text-[11px] font-semibold whitespace-nowrap ${
                              selected ? 'text-[#E0A43E]' : 'text-[#8FA0B5]'
                            }`}
                          >
                            {dir.shortLabel}
                          </span>
                        </div>
                        <p className="text-[11px] text-[#A8B7C9] leading-snug">
                          {dir.tagline}
                        </p>
                      </button>
                    );
                  })}
                </div>

                {/* Tension Meter */}
                <div className="rounded-xl border border-[#202F42] bg-[#0D1520] p-3.5 space-y-2">
                  <div className="flex flex-wrap items-baseline justify-between gap-2 font-mono-tabular text-xs">
                    <span className="text-[#CBD5E1] font-semibold">
                      Galactic Dramatic Tension
                    </span>
                    <span className="text-[#E0A43E]">
                      {se.dramaticTension}/100 · Phase: {se.pacingPhase}
                    </span>
                  </div>
                  <div className="h-2 w-full rounded-full bg-[#192434] overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all"
                      style={{
                        width: `${Math.min(100, Math.max(4, se.dramaticTension))}%`,
                        background:
                          se.dramaticTension >= 70
                            ? '#F87171'
                            : se.dramaticTension >= 40
                              ? '#E0A43E'
                              : '#38BDF8',
                      }}
                    />
                  </div>
                  <div className="text-[11px] text-[#8FA0B5]">
                    {director.tagline}
                  </div>
                </div>
              </section>

              {/* Active Countdown Clocks */}
              <section className="space-y-2.5">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <h3 className="text-sm font-bold text-white">
                    Active Countdown Clocks ({activeClocks.length})
                  </h3>
                  <span className="font-mono-tabular text-[11px] text-[#94A3B8]">
                    Threats tick closer each year · Spend 1 action or burn a Hook
                  </span>
                </div>

                {activeClocks.length === 0 ? (
                  <div className="rounded-xl border border-[#1E2B3D] bg-[#0D1520] p-4 text-xs text-[#94A3B8]">
                    No active Countdown Clocks right now. As galactic heat, faction rivalry, or story choices escalate, Threat and Opportunity Clocks will appear here.
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {activeClocks.map((clock) => {
                      const isThreat = clock.kind === 'threat';
                      const firstHook = activeHooks[0];
                      return (
                        <div
                          key={clock.id}
                          data-testid={`clock-card-${clock.id}`}
                          className="rounded-xl border border-[#243449] bg-[#0E1622] p-3.5 space-y-3"
                        >
                          <div className="flex items-start gap-3">
                            <ClockWheelSvg
                              segments={clock.segments}
                              maxSegments={clock.maxSegments}
                              kind={clock.kind}
                            />
                            <div className="min-w-0 flex-1 space-y-1">
                              <div className="font-mono-tabular text-[11px] font-semibold">
                                <span className={isThreat ? 'text-[#FCA5A5]' : 'text-[#7DD3FC]'}>
                                  {isThreat ? 'Threat Clock' : 'Opportunity Clock'}
                                </span>
                                <span className="text-[#475569]"> · </span>
                                <span className="text-[#94A3B8]">
                                  Started {formatGalacticYear(clock.startedYear)}
                                </span>
                              </div>
                              <div className="text-sm font-bold text-white leading-snug">
                                {clock.title}
                              </div>
                              <p className="text-xs text-[#A8B7C9] leading-relaxed">
                                {clock.summary}
                              </p>
                              <div className="text-[11px] text-[#8FA0B5]">
                                If filled: <span className="text-[#E6EDF5]">{clock.completionSummary}</span>
                              </div>
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center gap-2 pt-1 border-t border-[#1A2637]">
                            <button
                              type="button"
                              disabled={!canAct || state.actionsRemaining <= 0}
                              onClick={() => handleClockAction(clock.id)}
                              className={`min-h-[42px] flex-1 rounded-lg px-3 text-xs font-bold transition-colors disabled:opacity-40 whitespace-nowrap ${
                                isThreat
                                  ? 'bg-[#E0A43E] text-[#0B0F14] hover:bg-[#EBBA61]'
                                  : 'bg-[#38BDF8] text-[#0B0F14] hover:bg-[#7DD3FC]'
                              }`}
                            >
                              {isThreat ? 'Defuse (-1 Segment · 1 Act)' : 'Advance (+1 Segment · 1 Act)'}
                            </button>
                            {firstHook && (
                              <button
                                type="button"
                                disabled={!canAct}
                                onClick={() => handleClockAction(clock.id, firstHook.id)}
                                className="min-h-[42px] rounded-lg border border-[#3B526E] bg-[#132030] px-3 text-xs font-semibold text-[#F4D18C] hover:border-[#E0A43E] disabled:opacity-40 whitespace-nowrap"
                              >
                                Burn Hook (0 Act)
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>

              {/* Delayed Ripple Queue */}
              <section className="space-y-2">
                <h3 className="text-sm font-bold text-white">
                  Pending Consequence Ripples ({se.pendingRipples.length})
                </h3>
                {se.pendingRipples.length === 0 ? (
                  <p className="text-xs text-[#8FA0B5]">
                    Major choices quietly queue 2–6 year delayed consequences across the galaxy.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {se.pendingRipples.map((ripple) => {
                      const yearsLeft = Math.max(1, ripple.triggerYear - state.currentYear);
                      return (
                        <div
                          key={ripple.id}
                          className="rounded-xl border border-[#1E2B3D] bg-[#0D1520] px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2"
                        >
                          <div className="min-w-0">
                            <div className="text-xs font-semibold text-white">
                              {ripple.title}
                            </div>
                            <div className="text-[11px] text-[#94A3B8]">
                              Origin: {ripple.originTitle}
                            </div>
                          </div>
                          <span className="font-mono-tabular text-[11px] text-[#F4D18C] whitespace-nowrap">
                            ~{yearsLeft} yr{yearsLeft === 1 ? '' : 's'} ({formatGalacticYear(ripple.triggerYear)})
                          </span>
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>

              {resolvedClocks.length > 0 && (
                <section className="space-y-1.5 pt-2 border-t border-[#192434]">
                  <div className="text-xs font-semibold text-[#8FA0B5]">Recent Resolved Clocks</div>
                  {resolvedClocks.map((c) => (
                    <div
                      key={c.id}
                      className="flex flex-wrap items-baseline justify-between gap-2 text-xs text-[#94A3B8]"
                    >
                      <span className="text-[#CBD5E1]">{c.title}</span>
                      <span className="font-mono-tabular text-[11px]">
                        {c.status === 'defused' ? 'Defused' : 'Completed'}
                      </span>
                    </div>
                  ))}
                </section>
              )}
            </div>
          )}

          {/* TAB 2: PSYCHE & SCARS */}
          {activeTab === 'psyche' && (
            <div className="space-y-5">
              {/* Stress Gauge */}
              <section className="rounded-xl border border-[#243449] bg-[#0E1622] p-4 space-y-2.5">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <div className="space-y-0.5">
                    <h3 className="text-sm font-bold text-white">Psychological Stress</h3>
                    <div className="text-xs text-[#94A3B8]">
                      Acting against your Personality Traits raises Stress; honoring them relieves it.
                    </div>
                  </div>
                  <div className="font-mono-tabular text-sm font-bold text-white">
                    {se.stress}/100 ·{' '}
                    <span
                      className={
                        stressInfo.level === 'critical'
                          ? 'text-[#FCA5A5]'
                          : stressInfo.level === 'strained'
                            ? 'text-[#FDE68A]'
                            : stressInfo.level === 'tense'
                              ? 'text-[#7DD3FC]'
                              : 'text-[#86EFAC]'
                      }
                    >
                      {stressInfo.label}
                    </span>
                  </div>
                </div>
                <div className="h-2.5 w-full rounded-full bg-[#192434] overflow-hidden">
                  <div
                    className="h-full rounded-full transition-all"
                    style={{
                      width: `${Math.min(100, Math.max(3, se.stress))}%`,
                      background:
                        se.stress >= 80
                          ? '#F87171'
                          : se.stress >= 55
                            ? '#E0A43E'
                            : se.stress >= 30
                              ? '#38BDF8'
                              : '#4EBA87',
                    }}
                  />
                </div>
                <div className="font-mono-tabular text-[11px] text-[#8FA0B5]">
                  Stress Breaks Survived: {se.stressBreaksCount}
                  {se.lastCopingYear === state.currentYear
                    ? ' · Coping Mechanism used this year'
                    : ' · 1 Coping Mechanism available this year'}
                </div>
              </section>

              {/* Active Personality Traits */}
              <section className="space-y-2.5">
                <h3 className="text-sm font-bold text-white">
                  Personality Traits ({se.traits.length}/3)
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
                  {se.traits.map((traitId) => {
                    const trait = getPersonalityTrait(traitId);
                    if (!trait) return null;
                    const bonuses = Object.entries(trait.statBonuses)
                      .map(([k, v]) => `${Number(v) > 0 ? '+' : ''}${v} ${k.slice(0, 3).toUpperCase()}`)
                      .join(' · ');
                    return (
                      <div
                        key={trait.id}
                        className="rounded-xl border border-[#243449] bg-[#0E1622] p-3.5 space-y-1.5"
                      >
                        <div className="flex items-baseline justify-between gap-2">
                          <span className="text-sm font-bold text-white">{trait.name}</span>
                          {bonuses && (
                            <span className="font-mono-tabular text-[11px] text-[#7DD3FC] whitespace-nowrap">
                              {bonuses}
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-[#A8B7C9] leading-snug">
                          {trait.summary}
                        </p>
                        <div className="font-mono-tabular text-[11px] text-[#8FA0B5] pt-1">
                          Honors: <span className="text-[#86EFAC]">{trait.honoredTags.slice(0, 3).join(', ')}</span>
                          {' · '}
                          Clashes: <span className="text-[#FCA5A5]">{trait.clashedTags.slice(0, 3).join(', ')}</span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>

              {/* Coping Mechanisms */}
              <section className="space-y-2.5">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <h3 className="text-sm font-bold text-white">Coping Mechanisms</h3>
                  <span className="font-mono-tabular text-[11px] text-[#94A3B8]">
                    Relieve Stress once per year (1 action)
                  </span>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                  {COPING_MECHANISMS.map((coping) => {
                    const lockedForce = Boolean(coping.requiresForce && !state.forceSensitive);
                    const usedThisYear = se.lastCopingYear === state.currentYear;
                    const cantAfford = state.credits < coping.costCredits;
                    const disabled =
                      !canAct ||
                      lockedForce ||
                      usedThisYear ||
                      cantAfford ||
                      state.actionsRemaining <= 0;
                    return (
                      <div
                        key={coping.id}
                        className="rounded-xl border border-[#202F42] bg-[#0D1520] p-3.5 flex flex-col justify-between gap-3"
                      >
                        <div className="space-y-1">
                          <div className="flex items-baseline justify-between gap-2">
                            <span className="text-xs font-bold text-white">{coping.name}</span>
                            <span className="font-mono-tabular text-[11px] text-[#86EFAC] whitespace-nowrap">
                              -{coping.stressRelief} Stress
                              {coping.costCredits > 0 ? ` · ${coping.costCredits.toLocaleString()} cr` : ''}
                            </span>
                          </div>
                          <p className="text-xs text-[#A8B7C9] leading-snug">
                            {coping.summary}
                          </p>
                          <div className="text-[11px] text-[#8FA0B5]">
                            Requires Stress {coping.minStress}+
                          </div>
                        </div>
                        <button
                          type="button"
                          data-testid={`coping-btn-${coping.id}`}
                          disabled={disabled}
                          onClick={() => handleCoping(coping.id)}
                          className="min-h-[42px] w-full rounded-lg border border-[#2C3F57] bg-[#142030] px-3 text-xs font-semibold text-white hover:border-[#E0A43E] hover:text-[#F4D18C] disabled:opacity-40"
                        >
                          {lockedForce
                            ? 'Requires Force Sensitivity'
                            : usedThisYear
                              ? 'Used This Year'
                              : cantAfford
                                ? `Need ${coping.costCredits.toLocaleString()} cr`
                                : `Use ${coping.name}`}
                        </button>
                      </div>
                    );
                  })}
                </div>
              </section>

              {/* Battle Scars & Reputation Marks */}
              <section className="space-y-2.5">
                <h3 className="text-sm font-bold text-white">
                  Battle Scars &amp; Reputation Marks ({se.scars.length})
                </h3>
                {se.scars.length === 0 ? (
                  <div className="rounded-xl border border-[#1E2B3D] bg-[#0D1520] p-4 text-xs text-[#94A3B8]">
                    No permanent scars or galactic marks yet. Close brushes with death, high-stakes duels, and infamy leave lasting marks that NPCs recognize across your chronicle.
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                    {se.scars.map((scar) => (
                      <div
                        key={scar.id}
                        className="rounded-xl border border-[#352630] bg-[#161119] p-3.5 space-y-1"
                      >
                        <div className="flex items-baseline justify-between gap-2">
                          <span className="text-xs font-bold text-[#F4D18C]">{scar.name}</span>
                          <span className="font-mono-tabular text-[11px] text-[#94A3B8]">
                            {formatGalacticYear(scar.acquiredYear)} · {scar.planetName}
                          </span>
                        </div>
                        <p className="text-xs text-[#CBD5E1] leading-snug">{scar.originNote}</p>
                        <div className="font-mono-tabular text-[11px] text-[#94A3B8]">
                          {scar.kind === 'physical_scar' ? 'Physical Scar' : 'Reputation Mark'}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            </div>
          )}

          {/* TAB 3: SECRETS & HOOKS */}
          {activeTab === 'secrets' && (
            <div className="space-y-4">
              <div className="rounded-xl border border-[#243449] bg-[#0E1622] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="space-y-0.5">
                  <h3 className="text-sm font-bold text-white">Covert Intel &amp; Leverage</h3>
                  <p className="text-xs text-[#94A3B8]">
                    Uncover NPC secrets to gain Weak or Strong Hooks. Blackmail for credits, call in political favors, expose rivals on the HoloNet, or burn Hooks to instantly defuse Countdown Clocks.
                  </p>
                </div>
                <button
                  type="button"
                  data-testid="investigate-secret-btn"
                  disabled={!canAct || state.actionsRemaining <= 0}
                  onClick={handleInvestigateSecret}
                  className="min-h-[44px] rounded-lg bg-[#E0A43E] px-4 text-xs font-bold text-[#0B0F14] hover:bg-[#EBBA61] disabled:opacity-40 whitespace-nowrap shrink-0"
                >
                  Investigate Secret (1 Act)
                </button>
              </div>

              {/* Active Leverage Hooks */}
              <div className="space-y-2">
                <h4 className="text-xs font-bold uppercase tracking-wider text-[#94A3B8]">
                  Active Leverage Hooks ({activeHooks.length})
                </h4>
                {activeHooks.length === 0 ? (
                  <p className="text-xs text-[#8FA0B5]">
                    No unspent Leverage Hooks yet. Investigate secrets or win high-stakes events to acquire hooks.
                  </p>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {activeHooks.map((hook) => (
                      <div
                        key={hook.id}
                        className="rounded-xl border border-[#2B3E56] bg-[#101A28] p-3 space-y-1"
                      >
                        <div className="flex items-baseline justify-between gap-2">
                          <span className="text-xs font-bold text-white">{hook.targetName}</span>
                          <span className="font-mono-tabular text-[11px] font-semibold text-[#F4D18C] uppercase">
                            {hook.strength} Hook
                          </span>
                        </div>
                        <p className="text-[11px] text-[#A8B7C9]">{hook.reason}</p>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Secrets Ledger */}
              <div className="space-y-2.5">
                <h4 className="text-xs font-bold uppercase tracking-wider text-[#94A3B8]">
                  Secrets Ledger ({se.secrets.length})
                </h4>
                {se.secrets.length === 0 ? (
                  <div className="rounded-xl border border-[#1E2B3D] bg-[#0D1520] p-4 text-xs text-[#94A3B8]">
                    Your dossier holds no active secrets yet. Click Investigate Secret above to uncover leverage on rivals, superiors, or faction figures.
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    {se.secrets.map((secret) => (
                      <div
                        key={secret.id}
                        data-testid={`secret-card-${secret.id}`}
                        className="rounded-xl border border-[#243449] bg-[#0E1622] p-3.5 space-y-3"
                      >
                        <div className="space-y-1">
                          <div className="flex flex-wrap items-baseline justify-between gap-2">
                            <span className="text-sm font-bold text-white">{secret.title}</span>
                            <span className="font-mono-tabular text-[11px] text-[#94A3B8]">
                              {secret.isPlayerSecret ? 'Your Own Secret' : `Target: ${secret.subjectName}`} ·{' '}
                              {secret.severity.toUpperCase()} ·{' '}
                              {secret.exposed ? 'EXPOSED' : 'Concealed'}
                            </span>
                          </div>
                          <p className="text-xs text-[#A8B7C9] leading-relaxed">{secret.summary}</p>
                        </div>

                        {!secret.exposed && (
                          <div className="flex flex-wrap items-center gap-2 pt-1 border-t border-[#1A2637]">
                            {!secret.isPlayerSecret ? (
                              <>
                                <button
                                  type="button"
                                  disabled={!canAct}
                                  onClick={() => handleSecretOrHookAction(secret.id, 'blackmail')}
                                  className="min-h-[40px] flex-1 rounded-lg border border-[#3B4E68] bg-[#142030] px-3 text-xs font-semibold text-[#F4D18C] hover:border-[#E0A43E] disabled:opacity-40 whitespace-nowrap"
                                >
                                  Blackmail (Credits)
                                </button>
                                <button
                                  type="button"
                                  disabled={!canAct}
                                  onClick={() => handleSecretOrHookAction(secret.id, 'call_in_favor')}
                                  className="min-h-[40px] flex-1 rounded-lg border border-[#2B4E68] bg-[#10202E] px-3 text-xs font-semibold text-[#7DD3FC] hover:border-[#38BDF8] disabled:opacity-40 whitespace-nowrap"
                                >
                                  Call In Favor (Merit &amp; Rep)
                                </button>
                                <button
                                  type="button"
                                  disabled={!canAct}
                                  onClick={() => handleSecretOrHookAction(secret.id, 'expose_holonet')}
                                  className="min-h-[40px] flex-1 rounded-lg border border-[#5B2E36] bg-[#221318] px-3 text-xs font-semibold text-[#FCA5A5] hover:border-[#F87171] disabled:opacity-40 whitespace-nowrap"
                                >
                                  Expose on HoloNet
                                </button>
                              </>
                            ) : (
                              <button
                                type="button"
                                disabled={!canAct || state.credits < 1200}
                                onClick={() => handleSecretOrHookAction(secret.id, 'bury_secret')}
                                className="min-h-[40px] rounded-lg border border-[#3B4E68] bg-[#142030] px-3 text-xs font-semibold text-[#CBD5E1] hover:border-[#E0A43E] disabled:opacity-40 whitespace-nowrap"
                              >
                                Bury Secret (1,200 cr)
                              </button>
                            )}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TAB 4: MEMORIES & SCHEMES */}
          {activeTab === 'memories' && (
            <div className="space-y-5">
              {/* Autonomous NPC Schemes */}
              <section className="space-y-2.5">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <h3 className="text-sm font-bold text-white">
                    Autonomous NPC Schemes ({activeSchemes.length})
                  </h3>
                  <span className="font-mono-tabular text-[11px] text-[#94A3B8]">
                    Rivals and allies pursue off-screen plots each year
                  </span>
                </div>

                {activeSchemes.length === 0 ? (
                  <div className="rounded-xl border border-[#1E2B3D] bg-[#0D1520] p-4 text-xs text-[#94A3B8]">
                    No active NPC schemes detected in your sector right now. Advance years to watch figures around the galaxy launch plots you can sabotage, fund, or expose.
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {activeSchemes.map((scheme) => (
                      <div
                        key={scheme.id}
                        data-testid={`scheme-card-${scheme.id}`}
                        className="rounded-xl border border-[#243449] bg-[#0E1622] p-3.5 space-y-3"
                      >
                        <div className="space-y-1">
                          <div className="flex items-baseline justify-between gap-2 font-mono-tabular text-[11px]">
                            <span
                              className={
                                scheme.stance === 'hostile'
                                  ? 'text-[#FCA5A5] font-semibold'
                                  : scheme.stance === 'friendly'
                                    ? 'text-[#86EFAC] font-semibold'
                                    : 'text-[#FDE68A] font-semibold'
                              }
                            >
                              {scheme.actorName} · {scheme.actorRole}
                            </span>
                            <span className="text-[#CBD5E1] whitespace-nowrap">
                              {scheme.progress}/{scheme.maxProgress}
                            </span>
                          </div>
                          <div className="text-sm font-bold text-white">{scheme.agendaTitle}</div>
                          <p className="text-xs text-[#A8B7C9] leading-snug">{scheme.summary}</p>
                        </div>

                        <div className="h-1.5 w-full rounded-full bg-[#192434] overflow-hidden">
                          <div
                            className="h-full rounded-full"
                            style={{
                              width: `${Math.min(100, Math.round((scheme.progress / Math.max(1, scheme.maxProgress)) * 100))}%`,
                              background:
                                scheme.stance === 'hostile'
                                  ? '#F87171'
                                  : scheme.stance === 'friendly'
                                    ? '#4EBA87'
                                    : '#E0A43E',
                            }}
                          />
                        </div>

                        <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-[#1A2637]">
                          <button
                            type="button"
                            disabled={!canAct || state.actionsRemaining <= 0}
                            onClick={() => handleSchemeIntervention(scheme.id, 'sabotage')}
                            className="min-h-[40px] flex-1 rounded-lg border border-[#5B2E36] bg-[#221318] px-2.5 text-xs font-semibold text-[#FCA5A5] hover:border-[#F87171] disabled:opacity-40 whitespace-nowrap"
                          >
                            Sabotage
                          </button>
                          <button
                            type="button"
                            disabled={!canAct || state.actionsRemaining <= 0 || state.credits < 1500}
                            onClick={() => handleSchemeIntervention(scheme.id, 'fund')}
                            className="min-h-[40px] flex-1 rounded-lg border border-[#2B5A45] bg-[#10241C] px-2.5 text-xs font-semibold text-[#86EFAC] hover:border-[#4EBA87] disabled:opacity-40 whitespace-nowrap"
                          >
                            Fund (1.5k)
                          </button>
                          <button
                            type="button"
                            disabled={!canAct || state.actionsRemaining <= 0}
                            onClick={() => handleSchemeIntervention(scheme.id, 'expose')}
                            className="min-h-[40px] flex-1 rounded-lg border border-[#2A4C6E] bg-[#101D2B] px-2.5 text-xs font-semibold text-[#7DD3FC] hover:border-[#38BDF8] disabled:opacity-40 whitespace-nowrap"
                          >
                            Expose
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {resolvedSchemes.length > 0 && (
                  <div className="space-y-1 pt-1">
                    {resolvedSchemes.map((s) => (
                      <div key={s.id} className="text-[11px] text-[#8FA0B5]">
                        Resolved: <span className="text-[#CBD5E1]">{s.actorName} — {s.agendaTitle}</span> ({s.status})
                      </div>
                    ))}
                  </div>
                )}
              </section>

              {/* Living Memory Graph Timeline */}
              <section className="space-y-2.5 pt-2 border-t border-[#1A2637]">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <h3 className="text-sm font-bold text-white">
                    Living Memory Graph ({se.memories.length})
                  </h3>
                  <span className="font-mono-tabular text-[11px] text-[#94A3B8]">
                    Future events quote these people, worlds &amp; years
                  </span>
                </div>

                <div className="flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar">
                  {MEMORY_FILTERS.map((f) => {
                    const active = memoryFilter === f.id;
                    return (
                      <button
                        key={f.id}
                        type="button"
                        onClick={() => setMemoryFilter(f.id)}
                        className={`min-h-[34px] rounded-lg border px-2.5 text-[11px] font-semibold whitespace-nowrap shrink-0 ${
                          active
                            ? 'border-[#E0A43E] bg-[#1D1810] text-[#F4D18C]'
                            : 'border-[#1E2B3D] bg-[#0D1520] text-[#94A3B8] hover:text-white'
                        }`}
                      >
                        {f.label}
                      </button>
                    );
                  })}
                </div>

                <div className="space-y-2">
                  {filteredMemories.length === 0 ? (
                    <p className="text-xs text-[#8FA0B5]">No memories recorded in this category yet.</p>
                  ) : (
                    filteredMemories.slice(0, 18).map((mem) => (
                      <div
                        key={mem.id}
                        className="rounded-xl border border-[#1E2B3D] bg-[#0D1520] p-3 space-y-1"
                      >
                        <div className="flex flex-wrap items-baseline justify-between gap-2">
                          <span className="text-xs font-bold text-white">{mem.title}</span>
                          <span className="font-mono-tabular text-[11px] text-[#94A3B8]">
                            {formatGalacticYear(mem.year)} · Age {mem.age} · {mem.planetName}
                            {mem.callbackUsedCount > 0 ? ` · Referenced ${mem.callbackUsedCount}x` : ''}
                          </span>
                        </div>
                        <p className="text-xs text-[#A8B7C9] leading-snug">{mem.summary}</p>
                      </div>
                    ))
                  )}
                </div>
              </section>
            </div>
          )}

          {/* TAB 5: HALL OF LEGENDS */}
          {activeTab === 'legends' && (
            <div className="space-y-4">
              <div className="rounded-xl border border-[#243449] bg-[#0E1622] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="space-y-0.5">
                  <h3 className="text-sm font-bold text-white">Galactic Hall of Legends</h3>
                  <p className="text-xs text-[#94A3B8]">
                    Completed lives (and archived heroes) persist across playthroughs. Legends with Cameos enabled can surface in future runs through Holocron relics, cantina ballads, and historical echoes.
                  </p>
                </div>
                <button
                  type="button"
                  data-testid="archive-current-legend-btn"
                  onClick={handleArchiveCurrentLegend}
                  className="min-h-[44px] rounded-lg bg-[#E0A43E] px-4 text-xs font-bold text-[#0B0F14] hover:bg-[#EBBA61] whitespace-nowrap shrink-0"
                >
                  Archive Current Legend
                </button>
              </div>

              {legends.length === 0 ? (
                <div className="rounded-xl border border-[#1E2B3D] bg-[#0D1520] p-4 text-xs text-[#94A3B8]">
                  No legends archived yet. Finish a life, pass the torch to an heir, or click Archive Current Legend above to seed cross-run cameos.
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {legends.map((entry) => (
                    <div
                      key={entry.id}
                      data-testid={`legend-card-${entry.id}`}
                      className="rounded-xl border border-[#243449] bg-[#0E1622] p-3.5 space-y-2.5"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="text-sm font-bold text-white truncate">{entry.name}</div>
                          <div className="font-mono-tabular text-[11px] text-[#E0A43E]">
                            {entry.finalTitle} · {entry.legacyScore.toLocaleString()} pts
                          </div>
                        </div>
                        <button
                          type="button"
                          aria-label={`Remove ${entry.name} from Hall of Legends`}
                          onClick={() => handleRemoveLegend(entry.id)}
                          className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg border border-[#3B262B] bg-[#1C1216] text-[#F4A6A6] hover:border-[#F87171] shrink-0"
                        >
                          <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                      </div>

                      <div className="font-mono-tabular text-[11px] text-[#94A3B8]">
                        {entry.speciesName} · {entry.eraLabel} ({formatGalacticYear(entry.archivedYear)}) · {entry.signatureTrait}
                      </div>
                      <p className="text-xs text-[#CBD5E1] leading-snug">{entry.notableDeed}</p>

                      <div className="flex items-center justify-between gap-2 pt-2 border-t border-[#1A2637]">
                        <span className="font-mono-tabular text-[11px] text-[#8FA0B5]">
                          Cameos Triggered: {entry.cameoCount}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleToggleCameo(entry.id)}
                          className={`min-h-[36px] rounded-lg border px-3 text-[11px] font-semibold whitespace-nowrap ${
                            entry.cameosEnabled
                              ? 'border-[#2B664E] bg-[#10241C] text-[#9BEBC5]'
                              : 'border-[#2A3748] bg-[#111924] text-[#94A3B8]'
                          }`}
                        >
                          {entry.cameosEnabled ? 'Cameos Enabled' : 'Cameos Paused'}
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
