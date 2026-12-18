import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  Compass,
  Download,
  GitBranch,
  Image as ImageIcon,
  Lock,
  MessageSquareText,
  ShieldAlert,
  Sparkles,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import type {
  CharacterState,
  DivergenceThreadCategory,
  DivergenceThreadId,
  GameCatalog,
  LoreMasterHearingMode,
} from '../engine/types';
import {
  DIVERGENCE_THREAD_CATEGORIES,
  DIVERGENCE_THREAD_META,
  ensureReactiveDivergenceState,
  filterThreadsByCategory,
  getPinnedActiveThreads,
  getReactiveDivergenceGateSummary,
  getThreadCategoryCounts,
} from '../engine/divergenceEngine';
import {
  buildDivergenceNarrationScript,
  conductLocalLoreMasterHearing,
  consultLoreMasterOnDivergence,
  ensureLocalLoreMasterState,
  getLoreMasterModeStatuses,
  getLoreMasterStrategicForecast,
  speakLocalHolocronNarration,
  stopLocalHolocronNarration,
} from '../engine/localLoreMaster';
import { formatGalacticYear } from '../engine/engine';
import { playDatapadTone } from '../engine/sound';
import { SheetGrabHandle } from './UnifiedSheetModal';

export interface LocalLoreMasterModalProps {
  open: boolean;
  state: CharacterState;
  catalog: GameCatalog;
  onCommitState: (nextState: CharacterState, toastMsg?: string) => void;
  onOpenCanonDivergence?: () => void;
  breadcrumbBar?: React.ReactNode;
  onClose: () => void;
}

const MODE_PRIORITY: LoreMasterHearingMode[] = [
  'divergence_oracle',
  'senate_floor',
  'jedi_council',
  'cantina_rumor',
];

const HEARING_MODES: Array<{
  id: LoreMasterHearingMode;
  label: string;
  desc: string;
}> = [
  {
    id: 'divergence_oracle',
    label: 'Chrono Oracle',
    desc: 'Direct causal analysis & primary/butterfly thread resonance.',
  },
  {
    id: 'senate_floor',
    label: 'Senate Floor',
    desc: 'Constitutional debate in the Coruscant Rotunda (+1 CHA/yr).',
  },
  {
    id: 'jedi_council',
    label: 'Holocron Council',
    desc: 'Force & archival deliberation across ancient pathways (+1 INT/yr).',
  },
  {
    id: 'cantina_rumor',
    label: 'Rim Cantina',
    desc: 'Smuggler telemetry, frontier compacts & black-market ripples.',
  },
];

const QUICK_DIRECTIVES: Array<{ label: string; prompt: string }> = [
  {
    label: 'Sanctuary Exodus',
    prompt: 'Evacuate Jedi younglings to an independent Outer Rim Mandalorian sanctuary',
  },
  {
    label: 'Sith Triumvirate',
    prompt: 'Unseal Korriban Sith holocrons and bind rival Dark Lords into a Crimson Triumvirate',
  },
  {
    label: 'Dathomir Covenant',
    prompt: 'Unite the Nightsisters of Dathomir and Guardians of the Whills to protect ancient Force nexuses',
  },
  {
    label: 'Clone Emancipation',
    prompt: 'Demand full citizenship, medical care, and inhibitor chip removal for every Clone Trooper veteran',
  },
  {
    label: 'Droid Sentience',
    prompt: 'Outlaw mandatory droid memory wipes and broadcast the restraining-bolt liberation signal',
  },
  {
    label: 'Megacorp Reserve',
    prompt: 'Consolidate Muunilinst Banking Clan reserves and Kuat shipyards into a Sovereign Trade Directorate',
  },
  {
    label: 'Chiss Pathfinder',
    prompt: 'Broker a hyperspace navigation treaty with the Chiss Ascendancy to chart the Unknown Regions',
  },
  {
    label: 'Ossus Archives',
    prompt: 'Recover the lost Great Library vaults of Ossus, Tython Tho Yor tablets, and Jocasta Nu secret Jedi archives',
  },
  {
    label: 'Malachor Trayus',
    prompt: 'Unlock the forbidden Sith archives of Trayus Academy on Malachor V and recover the Byss Dark Side Compendium',
  },
  {
    label: 'Hapes Mists',
    prompt: 'Open the Hapes Consortium Transitory Mists and forge an autonomous Hapan-Corellian Battle Dragon alliance',
  },
  {
    label: 'Corsair Path',
    prompt: 'Unite Nihil Path Engine marauders and the Zann Consortium into an unstoppable fringe corsair armada',
  },
  {
    label: 'Gree Hypergates',
    prompt: 'Decode ancient Gree Enclave hypergates, Rakatan Star Forge relics, and Kwa Infinity Gates in Wild Space',
  },
  {
    label: 'What-If: Peace Charter',
    prompt: 'What if we pass a constitutional peace charter and an independent Outer Rim defense compact?',
  },
];

export const LocalLoreMasterModal: React.FC<LocalLoreMasterModalProps> = ({
  open,
  state,
  catalog,
  onCommitState,
  onOpenCanonDivergence,
  breadcrumbBar,
  onClose,
}) => {
  const [mode, setMode] = useState<LoreMasterHearingMode>('divergence_oracle');
  const [threadOverride, setThreadOverride] = useState<DivergenceThreadId | 'auto'>('auto');
  const [activeCategory, setActiveCategory] = useState<DivergenceThreadCategory | 'all'>('all');
  const [speechInput, setSpeechInput] = useState('');
  const [notice, setNotice] = useState<string | null>(null);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [plateGenerated, setPlateGenerated] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const lmState = useMemo(() => ensureLocalLoreMasterState(state), [state]);
  const divState = useMemo(() => ensureReactiveDivergenceState(state), [state]);
  const pinnedThreads = useMemo(
    () => getPinnedActiveThreads(divState.threads, 3),
    [divState.threads]
  );
  const categoryCounts = useMemo(
    () => getThreadCategoryCounts(divState.threads),
    [divState.threads]
  );
  const visibleThreads = useMemo(
    () => filterThreadsByCategory(divState.threads, activeCategory),
    [divState.threads, activeCategory]
  );
  const gateSummary = useMemo(
    () => getReactiveDivergenceGateSummary(state, catalog),
    [state, catalog]
  );
  const modeStatuses = useMemo(
    () => getLoreMasterModeStatuses(state, catalog),
    [state, catalog]
  );
  const forecast = useMemo(
    () => getLoreMasterStrategicForecast(state, catalog),
    [state, catalog]
  );
  const activeModeGate = modeStatuses[mode];
  const narrationScript = useMemo(
    () => buildDivergenceNarrationScript(state, catalog),
    [state, catalog]
  );

  const latestStatusesRef = useRef(modeStatuses);
  latestStatusesRef.current = modeStatuses;
  const latestModeRef = useRef(mode);
  latestModeRef.current = mode;

  useEffect(() => {
    if (open) {
      setNotice(null);
      const statuses = latestStatusesRef.current;
      if (!statuses[latestModeRef.current].allowed) {
        const firstUnlocked = MODE_PRIORITY.find((m) => statuses[m].allowed);
        if (firstUnlocked) {
          setMode(firstUnlocked);
        }
      }
    } else {
      stopLocalHolocronNarration();
      setIsSpeaking(false);
    }
    return () => {
      stopLocalHolocronNarration();
    };
  }, [open]);

  if (!open) return null;

  const handleSubmitSpeech = (overridePrompt?: string) => {
    const prompt = (overridePrompt ?? speechInput).trim();
    const res =
      mode === 'divergence_oracle'
        ? consultLoreMasterOnDivergence(state, catalog, prompt, threadOverride)
        : conductLocalLoreMasterHearing(state, catalog, mode, prompt);

    setNotice(res.message);
    if (res.success) {
      playDatapadTone('holonet');
      setSpeechInput('');
      onCommitState(res.state, res.message);
    } else {
      playDatapadTone('alert');
    }
  };

  const handleToggleNarration = () => {
    if (isSpeaking) {
      stopLocalHolocronNarration();
      setIsSpeaking(false);
      return;
    }
    const res = speakLocalHolocronNarration(narrationScript, () => setIsSpeaking(false));
    if (res.supported) {
      setIsSpeaking(true);
      playDatapadTone('holonet');
    } else {
      setNotice('Offline speech synthesis unavailable in this browser; script shown below.');
    }
  };

  const drawChroniclePlate = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const w = 1200;
    const h = 675;
    canvas.width = w;
    canvas.height = h;

    // Deep space gradient background
    const bg = ctx.createLinearGradient(0, 0, w, h);
    bg.addColorStop(0, '#050912');
    bg.addColorStop(0.55, '#0B1526');
    bg.addColorStop(1, '#10141F');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    // Subtle procedural starfield
    let seed = Math.abs(state.currentYear * 31 + state.age * 17 + divState.divergenceIndex * 7) + 13;
    const rand = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    };
    for (let i = 0; i < 160; i++) {
      const sx = rand() * w;
      const sy = rand() * h;
      const sr = 0.7 + rand() * 1.6;
      ctx.fillStyle = `rgba(186, 230, 253, ${(0.25 + rand() * 0.65).toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(sx, sy, sr, 0, Math.PI * 2);
      ctx.fill();
    }

    // Datapad double frame
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.45)';
    ctx.lineWidth = 3;
    ctx.strokeRect(28, 28, w - 56, h - 56);
    ctx.strokeStyle = 'rgba(224, 164, 62, 0.35)';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(40, 40, w - 80, h - 80);

    // Header badge
    const eraName = catalog.eras.find((e) => e.id === state.eraId)?.name ?? state.eraId;
    const factionName = catalog.factions.find((f) => f.id === state.factionId)?.shortName ?? state.factionId;
    ctx.fillStyle = '#38BDF8';
    ctx.font = 'bold 18px monospace';
    ctx.fillText(
      `HOLOCRON CHRONICLE PLATE · ${formatGalacticYear(state.currentYear).toUpperCase()} · ${eraName.toUpperCase()}`,
      68,
      88
    );

    // Character & Branch Title
    ctx.fillStyle = '#F8FAFC';
    ctx.font = 'bold 40px sans-serif';
    ctx.fillText(divState.timelineBranchTitle, 68, 146);

    ctx.fillStyle = '#E0A43E';
    ctx.font = 'bold 20px sans-serif';
    ctx.fillText(
      `${state.name} (${factionName}) · Age ${state.age} · Tier ${gateSummary.rankTier} · Divergence ${divState.divergenceIndex}%`,
      68,
      188
    );

    // Causal threads telemetry bars (Top 6 highest-resonance threads to stay crisp inside 1200x675 plate)
    const sortedThreads = [...divState.threads]
      .sort((a, b) => b.progress - a.progress)
      .slice(0, 6);
    sortedThreads.forEach((t, idx) => {
      const y = 240 + idx * 54;
      const meta = DIVERGENCE_THREAD_META.find((m) => m.id === t.id);
      ctx.fillStyle = '#CBD5E1';
      ctx.font = 'bold 18px sans-serif';
      ctx.fillText(`${t.label} (${t.stage.toUpperCase()})`, 68, y);

      ctx.fillStyle = '#94A3B8';
      ctx.font = 'bold 18px monospace';
      ctx.fillText(`${t.progress}%`, 620, y);

      ctx.fillStyle = 'rgba(255,255,255,0.08)';
      ctx.fillRect(68, y + 10, 600, 14);
      ctx.fillStyle = meta?.accentHex ?? '#38BDF8';
      ctx.fillRect(68, y + 10, Math.round((600 * Math.max(4, t.progress)) / 100), 14);
    });

    // Latest Lore Master summary panel on the right
    ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
    ctx.fillRect(710, 232, 420, 340);
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.35)';
    ctx.strokeRect(710, 232, 420, 340);

    ctx.fillStyle = '#7DD3FC';
    ctx.font = 'bold 17px monospace';
    ctx.fillText('LORE MASTER STRATEGIC BRIEF', 734, 268);

    const latestNote =
      lmState.transcripts[0]?.oracleReply ??
      narrationScript;
    ctx.fillStyle = '#E2E8F0';
    ctx.font = '16px sans-serif';
    const words = latestNote.split(/\s+/);
    let line = '';
    let ly = 304;
    for (const word of words) {
      const test = line ? `${line} ${word}` : word;
      if (ctx.measureText(test).width > 372) {
        ctx.fillText(line, 734, ly);
        line = word;
        ly += 24;
        if (ly > 536) break;
      } else {
        line = test;
      }
    }
    if (line && ly <= 536) {
      ctx.fillText(line, 734, ly);
    }

    // Footer
    const extraTags: string[] = [
      `GEN ${state.generation ?? 1}`,
      `RIPPLES: ${divState.ripples.length}`,
      `COUNTER: ${forecast.counterThread.label.toUpperCase()}`,
    ];
    if (forecast.orderName) extraTags.push(`ORDER: ${forecast.orderName.toUpperCase()}`);
    if (forecast.topNemesisName) extraTags.push(`RIVAL: ${forecast.topNemesisName.split(' (')[0].toUpperCase()}`);

    ctx.fillStyle = '#64748B';
    ctx.font = '14px monospace';
    ctx.fillText(extraTags.join(' · ').slice(0, 110), 68, 618);
    setPlateGenerated(true);
    playDatapadTone('holonet');
  };

  const handleDownloadPlate = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    if (!plateGenerated) drawChroniclePlate();
    const dataUrl = canvas.toDataURL('image/png');
    const link = document.createElement('a');
    link.href = dataUrl;
    link.download = `chronicle-plate-${state.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.png`;
    link.click();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Local AI Lore Master & Holocron Oracle"
      data-testid="local-lore-master-modal"
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#04070C]/90 sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="datapad-sheet-card w-full max-w-3xl max-h-[92dvh] flex flex-col rounded-t-3xl sm:rounded-2xl border border-[#2A3B52] bg-[#0B111A] text-white overflow-hidden pb-safe-bottom">
        <SheetGrabHandle className="bg-[#0F1622]" onDismiss={onClose} />
        {breadcrumbBar}

        <header className="shrink-0 border-b border-[#1C2736] bg-[#0F1622] px-4 py-3.5 sm:px-5 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="font-mono-tabular text-[11px] text-[#7DD3FC] truncate">
              Offline Holo-Archivist · {divState.timelineBranchTitle} · {divState.divergenceIndex}% Divergence
            </div>
            <h2 className="font-display text-lg font-bold tracking-wide text-white truncate">
              Local AI Lore Master × Divergence Oracle
            </h2>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {onOpenCanonDivergence && (
              <button
                type="button"
                data-testid="lore-master-open-divergence-btn"
                onClick={onOpenCanonDivergence}
                className="min-h-[44px] inline-flex items-center gap-1.5 rounded-lg border border-[#E0A43E]/45 bg-[#1B170E] px-3 text-xs font-semibold text-[#FDE68A] hover:bg-[#272011]"
              >
                <GitBranch className="w-3.5 h-3.5" aria-hidden="true" />
                <span className="hidden sm:inline">Divergence Engine</span>
                <span className="sm:hidden">Forks</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close Local Lore Master"
              className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-lg border border-[#243449] bg-[#101824] text-[#94A3B8] hover:text-white"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </header>

        <div className="flex-1 min-h-0 overflow-y-auto overscroll-y-contain touch-pan-y p-4 sm:p-5 space-y-4">
          {/* Authority Scope & Tier Telemetry Banner */}
          <div
            data-testid="lore-master-authority-banner"
            className="rounded-xl border border-[#243750] bg-[#0D1826] px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs"
          >
            <div className="min-w-0">
              <div className="font-mono-tabular text-[10px] uppercase text-[#7DD3FC]">
                Age {gateSummary.age} · Rank Tier {gateSummary.rankTier} · {gateSummary.scopeLabel}
              </div>
              <div className="text-[11px] text-[#CBD5E1] mt-0.5">{gateSummary.authorityNotice}</div>
            </div>
            <span
              className={`shrink-0 rounded-md px-2 py-1 font-mono-tabular text-[10px] font-bold ${
                gateSummary.canEnactCanonFork
                  ? 'bg-[#4EBA87]/20 text-[#6EE7B7]'
                  : gateSummary.canSteerSectorThreads
                    ? 'bg-[#E0A43E]/20 text-[#FDE68A]'
                    : 'bg-[#38BDF8]/15 text-[#BAE6FD]'
              }`}
            >
              {gateSummary.canEnactCanonFork
                ? 'Canon Rewrite Unlocked'
                : gateSummary.canSteerSectorThreads
                  ? 'Sector Steering Unlocked'
                  : 'Local Simulation Mode'}
            </span>
          </div>

          {/* Chrono-Strategic Radar: Dominant vs Counter-Thread, Era Flashpoint, Allies/Nemesis */}
          <section
            data-testid="lore-master-strategic-radar"
            className="rounded-xl border border-[#1E2E44] bg-[#0A131F] p-3.5 space-y-2.5"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-xs font-bold text-[#BAE6FD]">
                <Compass className="w-3.5 h-3.5 text-[#38BDF8]" aria-hidden="true" />
                <span>Chrono-Strategic Radar</span>
              </div>
              <span
                className={`font-mono-tabular text-[10px] font-semibold px-2 py-0.5 rounded-md ${
                  forecast.yearlyInsightAvailable
                    ? 'bg-[#4EBA87]/15 text-[#6EE7B7]'
                    : 'bg-white/[0.06] text-[#94A3B8]'
                }`}
              >
                {forecast.yearlyInsightAvailable
                  ? 'Annual Hearing Stat Insight Ready'
                  : 'Annual Hearing Stat Insight Claimed'}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
              <div className="rounded-lg border border-white/[0.08] bg-[#0D1624] p-2.5 space-y-1">
                <div className="flex items-center justify-between gap-2 text-[10px] font-mono-tabular uppercase text-[#FCD34D]">
                  <span className="flex items-center gap-1">
                    <AlertTriangle className="w-3 h-3 shrink-0" aria-hidden="true" />
                    Counter-Current Watch
                  </span>
                  <span>
                    {forecast.dominantThread.progress}% vs {forecast.counterThread.progress}%
                  </span>
                </div>
                <div className="font-semibold text-white">
                  {forecast.counterThread.label}
                </div>
                <p className="text-[11px] text-[#94A3B8] leading-snug">
                  {forecast.counterThread.warning}
                </p>
              </div>

              <div className="rounded-lg border border-white/[0.08] bg-[#0D1624] p-2.5 space-y-1">
                <div className="flex items-center justify-between gap-2 text-[10px] font-mono-tabular uppercase text-[#7DD3FC]">
                  <span className="flex items-center gap-1">
                    <ShieldAlert className="w-3 h-3 shrink-0" aria-hidden="true" />
                    Flashpoint & Trajectory
                  </span>
                  <span>{forecast.eraTransitionStatus}</span>
                </div>
                <div className="font-semibold text-white truncate">
                  {forecast.nearestFlashpoint
                    ? `${forecast.nearestFlashpoint.title} (${forecast.nearestFlashpoint.eligible ? 'Ready' : 'Gated'})`
                    : 'Active Era Chronicle'}
                </div>
                <p className="text-[11px] text-[#CBD5E1] leading-snug">
                  {forecast.recommendedNextStep}
                </p>
              </div>
            </div>

            {(forecast.orderName || forecast.topNemesisName || forecast.activeCompanionNames.length > 0) && (
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 pt-0.5 text-[11px] text-[#94A3B8]">
                {forecast.orderName && (
                  <span>
                    Order: <strong className="text-[#E2E8F0]">{forecast.orderName}</strong>
                  </span>
                )}
                {forecast.activeCompanionNames.length > 0 && (
                  <span>
                    Allies: <strong className="text-[#E2E8F0]">{forecast.activeCompanionNames.join(', ')}</strong>
                  </span>
                )}
                {forecast.topNemesisName && (
                  <span>
                    Rival Watch: <strong className="text-[#FCA5A5]">{forecast.topNemesisName}</strong>
                  </span>
                )}
              </div>
            )}
          </section>

          {/* Hearing Mode Selector */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {HEARING_MODES.map((m) => {
              const active = mode === m.id;
              const modeGate = modeStatuses[m.id];
              return (
                <button
                  key={m.id}
                  type="button"
                  data-testid={`lore-mode-${m.id}`}
                  onClick={() => {
                    setMode(m.id);
                    if (!modeGate.allowed && modeGate.reason) {
                      setNotice(modeGate.reason);
                    } else {
                      setNotice(null);
                    }
                  }}
                  className={`min-h-[44px] rounded-xl border px-3 py-2 text-left transition-colors ${
                    active
                      ? modeGate.allowed
                        ? 'border-[#38BDF8] bg-[#0E2236] text-white'
                        : 'border-[#EF4444]/60 bg-[#1B1016] text-white'
                      : modeGate.allowed
                        ? 'border-[#1E2C3E] bg-[#0F1622] text-[#94A3B8] hover:text-white'
                        : 'border-[#1E2C3E] bg-[#0B1018] text-[#64748B]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1">
                    <span className="text-xs font-bold truncate">{m.label}</span>
                    {!modeGate.allowed && (
                      <Lock className="w-3 h-3 text-[#FCA5A5] shrink-0" aria-hidden="true" />
                    )}
                  </div>
                  <div className="text-[10px] text-[#7F91A8] leading-tight mt-0.5 line-clamp-2">
                    {modeGate.allowed ? m.desc : modeGate.reason}
                  </div>
                </button>
              );
            })}
          </div>

          {/* Speech / Directive Input */}
          <section className="rounded-xl border border-[#23354C] bg-[#0E1520] p-3.5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label htmlFor="lore-master-speech" className="text-xs font-bold text-[#BAE6FD]">
                Address the Galaxy ({HEARING_MODES.find((h) => h.id === mode)?.label})
              </label>
              {mode === 'divergence_oracle' && (
                <select
                  aria-label="Target Causal Thread"
                  value={threadOverride}
                  onChange={(e) => setThreadOverride(e.target.value as DivergenceThreadId | 'auto')}
                  disabled={!activeModeGate.allowed}
                  className="min-h-[40px] rounded-lg border border-[#283B54] bg-[#091019] px-2.5 text-[11px] text-[#CBD5E1] disabled:opacity-50"
                >
                  <option value="auto">Auto-Detect Primary & Butterfly Threads</option>
                  {DIVERGENCE_THREAD_CATEGORIES.map((cat) => (
                    <optgroup key={cat.id} label={cat.fullLabel}>
                      {DIVERGENCE_THREAD_META.filter((t) => t.category === cat.id).map((t) => (
                        <option key={t.id} value={t.id}>
                          Focus: {t.label}
                        </option>
                      ))}
                    </optgroup>
                  ))}
                </select>
              )}
            </div>

            {!activeModeGate.allowed && (
              <div
                data-testid="lore-master-mode-lock-banner"
                className="rounded-lg border border-[#EF4444]/40 bg-[#1B0F14] px-3 py-2 text-[11px] text-[#FCA5A5] flex items-center gap-2"
              >
                <Lock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>{activeModeGate.reason}</span>
              </div>
            )}

            <textarea
              id="lore-master-speech"
              data-testid="lore-master-speech-input"
              rows={3}
              value={speechInput}
              disabled={!activeModeGate.allowed}
              onChange={(e) => setSpeechInput(e.target.value)}
              placeholder="e.g., Evacuate Jedi younglings to an independent Outer Rim Mandalorian sanctuary, or ask 'What if...?'"
              className="w-full rounded-xl border border-[#27384F] bg-[#080D15] px-3 py-2.5 text-xs text-white placeholder-[#64748B] focus:border-[#38BDF8] focus:outline-none disabled:opacity-50"
            />

            <div className="flex flex-wrap gap-1.5">
              {QUICK_DIRECTIVES.map((qd) => (
                <button
                  key={qd.label}
                  type="button"
                  disabled={!activeModeGate.allowed}
                  onClick={() => handleSubmitSpeech(qd.prompt)}
                  className="min-h-[36px] rounded-lg border border-[#25364C] bg-[#111B29] px-2.5 text-[11px] text-[#CBD5E1] hover:border-[#38BDF8]/60 hover:text-white disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  {qd.label}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2">
              <button
                type="button"
                data-testid="lore-master-submit-btn"
                disabled={!activeModeGate.allowed}
                onClick={() => handleSubmitSpeech()}
                className="min-h-[44px] inline-flex items-center gap-2 rounded-xl bg-[#38BDF8] px-4 text-xs font-bold text-[#071018] hover:bg-[#5CD0FF] disabled:opacity-40 disabled:cursor-not-allowed"
              >
                <MessageSquareText className="w-4 h-4" aria-hidden="true" />
                <span>Transmit Directive to Timeline</span>
              </button>

              <button
                type="button"
                data-testid="lore-master-tts-btn"
                onClick={handleToggleNarration}
                className="min-h-[44px] inline-flex items-center gap-1.5 rounded-xl border border-[#2A3F5B] bg-[#101A28] px-3.5 text-xs font-semibold text-[#BAE6FD] hover:bg-[#172437]"
              >
                {isSpeaking ? (
                  <>
                    <VolumeX className="w-4 h-4 text-[#FCA5A5]" aria-hidden="true" />
                    <span>Stop Holocron Voice</span>
                  </>
                ) : (
                  <>
                    <Volume2 className="w-4 h-4 text-[#7DD3FC]" aria-hidden="true" />
                    <span>Narrate Divergence Brief</span>
                  </>
                )}
              </button>
            </div>
          </section>

          {notice && (
            <div
              data-testid="lore-master-notice"
              className="rounded-xl border border-[#38BDF8]/45 bg-[#0C1D2E] px-3.5 py-2.5 text-xs text-[#BAE6FD]"
            >
              {notice}
            </div>
          )}

          {/* Live Causal Threads Snapshot: Pinned Top Active + Category Filter Bar */}
          <section className="rounded-xl border border-[#1E2B3B] bg-[#0D131D] p-3.5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-xs font-bold tracking-wide text-[#CBD5E1]">
                Historical Thread Resonance ({divState.threads.length})
              </h3>
              <span className="font-mono-tabular text-[11px] text-[#E0A43E]">
                65%+ Story Turning Point · 100% Auto-Tip
              </span>
            </div>

            {/* Pinned Top 3 Active Threads */}
            <div
              data-testid="lore-master-pinned-threads"
              className="grid grid-cols-1 sm:grid-cols-3 gap-2"
            >
              {pinnedThreads.map((t) => {
                const meta = DIVERGENCE_THREAD_META.find((m) => m.id === t.id);
                const ready = t.progress >= 65 && t.forkChoice === null;
                return (
                  <button
                    key={t.id}
                    type="button"
                    data-testid={`lore-master-pinned-${t.id}`}
                    onClick={() => {
                      playDatapadTone('nav');
                      setThreadOverride(t.id);
                      if (meta) setActiveCategory(meta.category);
                    }}
                    className={`min-h-[46px] rounded-lg border px-2.5 py-2 text-left transition-colors ${
                      ready
                        ? 'border-[#E0A43E]/65 bg-[#1B170D]'
                        : 'border-white/[0.08] bg-[#091018] hover:border-[#38BDF8]/50'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-semibold text-white truncate">
                        {t.label}
                      </span>
                      <span
                        className={`font-mono-tabular text-[11px] font-bold shrink-0 ${
                          ready ? 'text-[#FDE68A]' : 'text-[#7DD3FC]'
                        }`}
                      >
                        {t.progress}%
                      </span>
                    </div>
                    <div className="text-[10px] font-mono-tabular text-[#94A3B8] mt-0.5 truncate">
                      Pinned · {ready ? 'Turning Point Pending' : t.stage}
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Category Filter Bar (44px touch targets) */}
            <div
              data-testid="lore-master-category-filter"
              role="tablist"
              aria-label="Filter causal threads by domain"
              className="flex flex-wrap items-center gap-1.5"
            >
              <button
                type="button"
                role="tab"
                aria-selected={activeCategory === 'all'}
                data-testid="lore-master-filter-all"
                onClick={() => {
                  playDatapadTone('nav');
                  setActiveCategory('all');
                }}
                className={`min-h-[44px] px-3 rounded-lg border text-xs font-semibold font-mono-tabular whitespace-nowrap shrink-0 transition-colors ${
                  activeCategory === 'all'
                    ? 'border-[#38BDF8] bg-[#0F2438] text-white'
                    : 'border-white/[0.08] bg-[#0A1018] text-[#94A3B8] hover:text-white'
                }`}
              >
                All ({categoryCounts.all})
              </button>
              {DIVERGENCE_THREAD_CATEGORIES.map((cat) => {
                const selected = activeCategory === cat.id;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    role="tab"
                    aria-selected={selected}
                    data-testid={`lore-master-filter-${cat.id}`}
                    onClick={() => {
                      playDatapadTone('nav');
                      setActiveCategory(cat.id);
                    }}
                    className={`min-h-[44px] px-3 rounded-lg border text-xs font-semibold font-mono-tabular whitespace-nowrap shrink-0 transition-colors ${
                      selected
                        ? 'border-[#38BDF8] bg-[#0F2438] text-white'
                        : 'border-white/[0.08] bg-[#0A1018] text-[#94A3B8] hover:text-white'
                    }`}
                  >
                    {cat.label} ({categoryCounts[cat.id]})
                  </button>
                );
              })}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {visibleThreads.map((t) => {
                const meta = DIVERGENCE_THREAD_META.find((m) => m.id === t.id);
                const catMeta = DIVERGENCE_THREAD_CATEGORIES.find((c) => c.id === meta?.category);
                return (
                  <div
                    key={t.id}
                    className="rounded-lg border border-white/[0.08] bg-[#0A1018] p-2.5 space-y-1.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-white truncate">{t.label}</span>
                      <span className="font-mono-tabular text-[11px] text-[#7DD3FC] shrink-0">
                        {t.progress}% · {t.stage}
                      </span>
                    </div>
                    <div className="text-[10px] font-mono-tabular text-[#94A3B8] truncate">
                      {catMeta?.fullLabel ?? meta?.category}
                    </div>
                    <div className="h-1.5 w-full rounded-full bg-white/10 overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all"
                        style={{
                          width: `${t.progress}%`,
                          backgroundColor: meta?.accentHex ?? '#38BDF8',
                        }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Chronicle Plate PNG Generator */}
          <section className="rounded-xl border border-[#1E2B3B] bg-[#0D131D] p-3.5 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-xs font-bold text-white flex items-center gap-1.5">
                  <ImageIcon className="w-3.5 h-3.5 text-[#E0A43E]" aria-hidden="true" />
                  <span>Chronicle Plate Visual Archive (1200×675)</span>
                </h3>
                <p className="text-[11px] text-[#94A3B8]">
                  Render an offline Star Wars Holocron telemetry plate of your altered timeline.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  data-testid="lore-render-plate-btn"
                  onClick={drawChroniclePlate}
                  className="min-h-[40px] rounded-lg border border-[#E0A43E]/50 bg-[#1B170E] px-3 text-xs font-semibold text-[#FDE68A]"
                >
                  Render Plate
                </button>
                <button
                  type="button"
                  onClick={handleDownloadPlate}
                  className="min-h-[40px] inline-flex items-center gap-1 rounded-lg bg-[#E0A43E] px-3 text-xs font-bold text-[#090D12]"
                >
                  <Download className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Save PNG</span>
                </button>
              </div>
            </div>
            <canvas
              ref={canvasRef}
              data-testid="lore-chronicle-plate-canvas"
              className={`w-full rounded-lg border border-white/10 bg-[#050912] ${
                plateGenerated ? 'block aspect-video' : 'hidden'
              }`}
            />
          </section>

          {/* Archive Transcript Feed */}
          <section className="space-y-2">
            <h3 className="text-xs font-bold uppercase tracking-wider text-[#94A3B8] flex items-center gap-1.5">
              <BookOpen className="w-3.5 h-3.5 text-[#7DD3FC]" aria-hidden="true" />
              <span>Holocron Consultation Transcripts ({lmState.transcripts.length})</span>
            </h3>
            {lmState.transcripts.length === 0 ? (
              <div className="rounded-xl border border-dashed border-[#26364D] p-4 text-xs text-[#94A3B8]">
                No speeches or directives recorded yet. Speak to the Senate, Council, Rim Cantina, or Chrono Oracle above to steer causal threads.
              </div>
            ) : (
              <div className="space-y-2.5">
                {lmState.transcripts.map((tr) => (
                  <div
                    key={tr.id}
                    data-testid="lore-transcript-entry"
                    className="rounded-xl border border-[#1E2B3B] bg-[#0D141F] p-3.5 space-y-1.5"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 text-[10px] font-mono-tabular">
                      <span className="text-[#7DD3FC] font-bold">{tr.speakerTitle}</span>
                      <span className="text-[#94A3B8]">{formatGalacticYear(tr.year)}</span>
                    </div>
                    <div className="text-xs italic text-[#CBD5E1]">“{tr.prompt}”</div>
                    <p className="text-xs text-[#E2E8F0] leading-relaxed">{tr.oracleReply}</p>
                    <div className="flex flex-wrap items-center gap-1.5 pt-1">
                      <span className="inline-flex items-center gap-1 rounded-md border border-[#38BDF8]/35 bg-[#091B2C] px-2 py-0.5 text-[10px] font-semibold text-[#BAE6FD]">
                        <Sparkles className="w-3 h-3" aria-hidden="true" />
                        {tr.divergenceSummary}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
};
