import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  Download,
  Image as ImageIcon,
  Lock,
  MessageSquareText,
} from 'lucide-react';
import type {
  CharacterState,
  DivergenceThreadId,
  GameCatalog,
  LoreMasterHearingMode,
} from '../../engine/types';
import {
  DIVERGENCE_THREAD_META,
  ensureReactiveDivergenceState,
} from '../../engine/divergenceEngine';
import {
  conductLocalLoreMasterHearing,
  consultLoreMasterOnDivergence,
  ensureLocalLoreMasterState,
  getLoreMasterModeStatuses,
} from '../../engine/localLoreMaster';
import {
  previewOracleDirectiveRipple,
  type LiveOracleRipplePreview,
  type LiveRipplePulse,
} from '../../engine/divergenceRippleTrace';
import { formatGalacticYear } from '../../engine/engine';
import { playDatapadTone } from '../../engine/sound';

interface LoreOraclePaneProps {
  state: CharacterState;
  catalog: GameCatalog;
  selectedThreadId: DivergenceThreadId;
  compact?: boolean;
  draftPrompt?: string;
  onDraftPromptChange?: (prompt: string) => void;
  oracleMode?: LoreMasterHearingMode;
  onOracleModeChange?: (mode: LoreMasterHearingMode) => void;
  threadOverride?: DivergenceThreadId | 'auto';
  onThreadOverrideChange?: (override: DivergenceThreadId | 'auto') => void;
  oraclePreview?: LiveOracleRipplePreview | null;
  onSelectThread?: (threadId: DivergenceThreadId) => void;
  onPulse?: (pulse: LiveRipplePulse) => void;
  onCommit: (nextState: CharacterState, message: string) => void;
  onFeedback: (message: string) => void;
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
];

export const LoreOraclePane: React.FC<LoreOraclePaneProps> = ({
  state,
  catalog,
  selectedThreadId,
  compact = false,
  draftPrompt,
  onDraftPromptChange,
  oracleMode,
  onOracleModeChange,
  threadOverride: controlledThreadOverride,
  onThreadOverrideChange,
  oraclePreview: providedPreview,
  onSelectThread,
  onPulse,
  onCommit,
  onFeedback,
}) => {
  const modeStatuses = useMemo(
    () => getLoreMasterModeStatuses(state, catalog),
    [state, catalog]
  );

  const [localMode, setLocalMode] = useState<LoreMasterHearingMode>(
    () => MODE_PRIORITY.find((m) => modeStatuses[m].allowed) ?? 'divergence_oracle'
  );
  const [localThreadOverride, setLocalThreadOverride] = useState<DivergenceThreadId | 'auto'>('auto');
  const [localSpeechInput, setLocalSpeechInput] = useState('');
  const [plateGenerated, setPlateGenerated] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const mode = oracleMode ?? localMode;
  const setMode = (next: LoreMasterHearingMode) => {
    setLocalMode(next);
    onOracleModeChange?.(next);
  };

  const threadOverride = controlledThreadOverride ?? localThreadOverride;
  const setThreadOverride = (next: DivergenceThreadId | 'auto') => {
    setLocalThreadOverride(next);
    onThreadOverrideChange?.(next);
  };

  const speechInput = draftPrompt ?? localSpeechInput;
  const setSpeechInput = (next: string) => {
    setLocalSpeechInput(next);
    onDraftPromptChange?.(next);
  };

  const lmState = useMemo(() => ensureLocalLoreMasterState(state), [state]);
  const divState = useMemo(() => ensureReactiveDivergenceState(state), [state]);
  const activeModeGate = modeStatuses[mode];

  const livePreview = useMemo(
    () =>
      providedPreview !== undefined
        ? providedPreview
        : previewOracleDirectiveRipple(state, catalog, speechInput, mode, threadOverride),
    [providedPreview, state, catalog, speechInput, mode, threadOverride]
  );

  useEffect(() => {
    if (!modeStatuses[mode].allowed) {
      const unlocked = MODE_PRIORITY.find((m) => modeStatuses[m].allowed);
      if (unlocked) setMode(unlocked);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, modeStatuses]);

  const handleSubmit = (overridePrompt?: string) => {
    const prompt = (overridePrompt ?? speechInput).trim();
    const res =
      mode === 'divergence_oracle'
        ? consultLoreMasterOnDivergence(state, catalog, prompt, threadOverride)
        : conductLocalLoreMasterHearing(state, catalog, mode, prompt);

    if (res.success) {
      playDatapadTone('holonet');
      setSpeechInput('');
      const primaryThread = res.entry?.linkedThreadId ?? selectedThreadId;
      onSelectThread?.(primaryThread);
      if (res.entry) {
        onPulse?.({
          id: `pulse_lm_${res.entry.id}`,
          kind: 'oracle',
          label: `Lore Oracle · ${res.entry.divergenceSummary}`,
          summary: res.entry.oracleReply.slice(0, 140),
          threadId: res.entry.linkedThreadId,
          secondaryThreadId: res.entry.secondaryThreadId,
          deltaText: `+${res.entry.pressureApplied}%`,
        });
      }
      onCommit(res.state, res.message);
    } else {
      playDatapadTone('alert');
      onFeedback(res.message);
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

    const bg = ctx.createLinearGradient(0, 0, w, h);
    bg.addColorStop(0, '#050912');
    bg.addColorStop(0.55, '#0B1526');
    bg.addColorStop(1, '#10141F');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    ctx.strokeStyle = 'rgba(56, 189, 248, 0.45)';
    ctx.lineWidth = 3;
    ctx.strokeRect(28, 28, w - 56, h - 56);

    const eraName = catalog.eras.find((e) => e.id === state.eraId)?.name ?? state.eraId;
    ctx.fillStyle = '#38BDF8';
    ctx.font = 'bold 18px monospace';
    ctx.fillText(
      `HOLOCRON CHRONICLE PLATE · ${formatGalacticYear(state.currentYear)} · ${eraName}`,
      64,
      86
    );

    ctx.fillStyle = '#F8FAFC';
    ctx.font = 'bold 40px sans-serif';
    ctx.fillText(state.name, 64, 146);

    ctx.fillStyle = '#E0A43E';
    ctx.font = '600 22px sans-serif';
    ctx.fillText(
      `${divState.timelineBranchTitle} · Divergence ${divState.divergenceIndex}%`,
      64,
      192
    );

    const topThreads = [...divState.threads]
      .sort((a, b) => b.progress - a.progress)
      .slice(0, 5);
    let y = 264;
    ctx.font = '600 18px monospace';
    for (const th of topThreads) {
      ctx.fillStyle = '#CBD5E1';
      ctx.fillText(`${th.label}: ${th.progress}% (${th.stage})`, 64, y);
      y += 42;
    }

    const splinters = divState.splinters ?? [];
    if (splinters.length > 0) {
      ctx.fillStyle = '#7DD3FC';
      ctx.font = '600 18px sans-serif';
      ctx.fillText(
        `Active Splinters: ${splinters.map((s) => `${s.name} (${s.homeworldName})`).slice(0, 3).join(' · ')}`,
        64,
        y + 30
      );
    }

    setPlateGenerated(true);
    playDatapadTone('confirm');
  };

  const handleDownloadPlate = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const link = document.createElement('a');
    link.download = `chronicle_plate_${state.name.toLowerCase().replace(/[^a-z0-9]+/g, '_')}.png`;
    link.href = canvas.toDataURL('image/png');
    link.click();
  };

  const visibleTranscripts = compact
    ? lmState.transcripts.slice(0, 3)
    : lmState.transcripts.slice(0, 8);

  return (
    <div className="space-y-3.5" data-testid="divergence-oracle-pane">
      {/* Hearing Chamber Selector */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2">
        {HEARING_MODES.map((m) => {
          const status = modeStatuses[m.id];
          const active = mode === m.id;
          return (
            <button
              key={m.id}
              type="button"
              data-testid={`oracle-mode-${m.id}`}
              onClick={() => setMode(m.id)}
              className={`min-h-[44px] rounded-xl border p-2.5 text-left transition-colors ${
                active
                  ? 'border-[#38BDF8] bg-[#102033]'
                  : 'border-white/10 bg-[#0D1420] hover:border-white/25'
              } ${!status.allowed ? 'opacity-65' : ''}`}
            >
              <div className="flex items-center justify-between gap-1 text-xs font-semibold text-[#F8FAFC]">
                <span className="truncate">{m.label}</span>
                {!status.allowed && (
                  <Lock className="w-3.5 h-3.5 text-[#8FA0B5] shrink-0" aria-hidden="true" />
                )}
              </div>
              {!compact && (
                <div className="text-[11px] text-[#8FA0B5] line-clamp-2 mt-0.5">{m.desc}</div>
              )}
            </button>
          );
        })}
      </div>

      {/* Directive Input Form with Live Ripple Projection */}
      <div className="rounded-xl border border-white/10 bg-[#0D1420] p-3.5 space-y-3">
        {!activeModeGate.allowed ? (
          <p className="text-xs text-[#FDA4AF]">{activeModeGate.reason}</p>
        ) : (
          <>
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <label
                htmlFor="oracle-thread-select"
                className="text-xs font-semibold text-[#CBD5E1]"
              >
                Target Historical Thread
              </label>
              <select
                id="oracle-thread-select"
                data-testid="oracle-thread-select"
                value={threadOverride}
                onChange={(e) => setThreadOverride(e.target.value as DivergenceThreadId | 'auto')}
                className="min-h-[44px] rounded-lg border border-white/15 bg-[#070B12] px-2.5 text-xs text-[#F8FAFC]"
              >
                <option value="auto">Auto-Detect Primary &amp; Butterfly Threads</option>
                <option value={selectedThreadId}>
                  Focused Thread (
                  {DIVERGENCE_THREAD_META.find((t) => t.id === selectedThreadId)?.label})
                </option>
                {DIVERGENCE_THREAD_META.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {QUICK_DIRECTIVES.map((qd) => (
                <button
                  key={qd.label}
                  type="button"
                  data-testid={`oracle-quick-${qd.label.toLowerCase().replace(/\s+/g, '-')}`}
                  onClick={() => setSpeechInput(qd.prompt)}
                  className="min-h-[38px] px-2.5 rounded-lg border border-white/10 bg-[#121D2D] hover:border-[#38BDF8]/60 text-xs text-[#CBD5E1] whitespace-nowrap"
                >
                  {qd.label}
                </button>
              ))}
            </div>

            <div className="flex flex-col sm:flex-row gap-2">
              <input
                type="text"
                data-testid="oracle-prompt-input"
                value={speechInput}
                onChange={(e) => setSpeechInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') handleSubmit();
                }}
                placeholder="Type a decree, testimony, or what-if — watch its ripple trace live above…"
                className="flex-1 min-h-[44px] rounded-lg border border-white/15 bg-[#070B12] px-3 text-xs text-[#F8FAFC] placeholder:text-[#64748B]"
              />
              <button
                type="button"
                data-testid="oracle-submit-btn"
                onClick={() => handleSubmit()}
                className="min-h-[44px] px-4 rounded-lg border border-[#38BDF8]/70 bg-[#0F2438] hover:border-[#7DD3FC] text-xs font-bold text-[#E0F2FE] whitespace-nowrap"
              >
                Run Hearing
              </button>
            </div>

            {livePreview && (
              <div
                data-testid="oracle-live-projection"
                className="rounded-lg border border-[#38BDF8]/35 bg-[#091828] px-3 py-2 text-xs text-[#BAE6FD] space-y-1"
              >
                <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 font-mono tabular-nums text-[11px]">
                  <span className="font-semibold text-[#7DD3FC]">{livePreview.intentLabel}</span>
                  <span aria-hidden="true">·</span>
                  <span>
                    Primary: <strong className="text-[#F8FAFC]">{livePreview.primaryThreadLabel}</strong>{' '}
                    (+{livePreview.projectedPrimaryDelta}%)
                  </span>
                  {livePreview.secondaryThreadLabel && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="text-[#DDD6FE]">
                        Butterfly: {livePreview.secondaryThreadLabel} (+
                        {livePreview.projectedSecondaryDelta}%)
                      </span>
                    </>
                  )}
                  <span aria-hidden="true">·</span>
                  <span className="text-[#FDA4AF]">
                    Backlash: {livePreview.counterThreadLabel}
                  </span>
                </div>
              </div>
            )}
          </>
        )}
      </div>

      {/* Recent Transcripts (clickable to trace linked thread) */}
      <div className="space-y-2">
        <div className="text-xs font-semibold text-[#CBD5E1] flex items-center gap-1.5">
          <MessageSquareText className="w-3.5 h-3.5 text-[#38BDF8]" aria-hidden="true" />
          <span>Archive Testimony ({lmState.transcripts.length})</span>
        </div>
        {visibleTranscripts.length === 0 ? (
          <p className="text-xs text-[#8FA0B5]">
            No testimony recorded yet. Submit a directive above to fire live ripples across the Causal Web.
          </p>
        ) : (
          <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
            {visibleTranscripts.map((tr) => (
              <button
                key={tr.id}
                type="button"
                onClick={() => onSelectThread?.(tr.linkedThreadId)}
                className="w-full text-left rounded-xl border border-white/10 bg-[#0B121D] hover:border-[#38BDF8]/50 p-3 space-y-1 text-xs transition-colors"
              >
                <div className="flex items-baseline justify-between gap-2 text-[11px] text-[#8FA0B5]">
                  <span className="font-semibold text-[#7DD3FC] truncate">{tr.speakerTitle}</span>
                  <span className="font-mono tabular-nums shrink-0">
                    {formatGalacticYear(tr.year)} · +{tr.pressureApplied}%
                  </span>
                </div>
                <p className="text-[#E2EAF4]">“{tr.prompt}”</p>
                <p className="text-[#94A3B8] leading-relaxed line-clamp-3">{tr.oracleReply}</p>
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Chronicle Plate Export */}
      <div className="rounded-xl border border-white/10 bg-[#0D1420] p-3.5 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="text-xs font-semibold text-[#E2EAF4] flex items-center gap-1.5">
            <BookOpen className="w-3.5 h-3.5 text-[#E0A43E]" aria-hidden="true" />
            <span>Chronicle Plate Archive</span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              data-testid="oracle-generate-plate-btn"
              onClick={drawChroniclePlate}
              className="min-h-[44px] px-3 rounded-lg border border-white/15 bg-[#121D2D] hover:border-[#E0A43E]/60 text-xs font-semibold text-[#E2EAF4] inline-flex items-center gap-1.5 whitespace-nowrap"
            >
              <ImageIcon className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Render Plate</span>
            </button>
            {plateGenerated && (
              <button
                type="button"
                onClick={handleDownloadPlate}
                className="min-h-[44px] px-3 rounded-lg border border-[#4EBA87]/60 bg-[#0F241C] text-xs font-semibold text-[#6EE7B7] inline-flex items-center gap-1.5 whitespace-nowrap"
              >
                <Download className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Download PNG</span>
              </button>
            )}
          </div>
        </div>
        <canvas
          ref={canvasRef}
          className={plateGenerated ? 'w-full rounded-lg border border-white/10 block' : 'hidden'}
        />
      </div>
    </div>
  );
};
