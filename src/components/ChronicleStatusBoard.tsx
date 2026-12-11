import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ChevronDown,
  ChevronUp,
  Clock,
  Compass,
  Dices,
  Flame,
  Lock,
  Sparkles,
  Users,
} from 'lucide-react';
import { AGE_GATES } from '../engine/ageAndRoleGates';
import type {
  CharacterState,
  GalacticDirectorProfileId,
  GameCatalog,
  ProgressClockSlotType,
} from '../engine/types';
import {
  adoptTransformationArc,
  assignFateDie,
  ensureChronicleSystems,
  getBreakingPointChoices,
  getCreedTraitDefs,
  getFateDieSlots,
  getGalacticDirectorProfile,
  getGalacticDirectorProfiles,
  getStarNpcsSummary,
  getTransformationArcTemplates,
  resolveBreakingPoint,
  setGalacticDirectorProfile,
} from '../engine/chronicleSystems';
import { ConceptToken } from './HolocronConceptPopover';
import { playDatapadTone } from '../engine/sound';

interface ChronicleStatusBoardProps {
  state: CharacterState;
  catalog: GameCatalog;
  onCommitState: (nextState: CharacterState, toastMessage?: string) => void;
}

const SLOT_STYLE: Record<
  ProgressClockSlotType,
  { label: string; accent: string; bar: string }
> = {
  short_arc: {
    label: 'Short Arc',
    accent: 'text-sky-300',
    bar: 'bg-sky-400',
  },
  project: {
    label: 'Project',
    accent: 'text-amber-300',
    bar: 'bg-amber-400',
  },
  threat: {
    label: 'Threat',
    accent: 'text-rose-300',
    bar: 'bg-rose-500',
  },
  galactic: {
    label: 'Galactic',
    accent: 'text-emerald-300',
    bar: 'bg-emerald-400',
  },
};

export const ChronicleStatusBoard: React.FC<ChronicleStatusBoardProps> = ({
  state,
  catalog,
  onCommitState,
}) => {
  const sys = useMemo(() => ensureChronicleSystems(state, catalog), [state, catalog]);
  const director = getGalacticDirectorProfile(sys.directorProfileId);
  const allDirectors = getGalacticDirectorProfiles();
  const fateSlots = getFateDieSlots();
  const creedDefs = getCreedTraitDefs();
  const breakingChoices = getBreakingPointChoices();
  const starNpcs = useMemo(() => getStarNpcsSummary(state), [state]);
  const transformationArcs = getTransformationArcTemplates();

  const [selectedDieId, setSelectedDieId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [showDirectorPicker, setShowDirectorPicker] = useState(false);
  const [showLedger, setShowLedger] = useState(false);

  useEffect(() => {
    setFeedback(null);
  }, [state.currentYear]);

  const unusedDice = sys.fateDice.filter((d) => !d.used);
  const activeDieId =
    selectedDieId && unusedDice.some((d) => d.id === selectedDieId)
      ? selectedDieId
      : (unusedDice[0]?.id ?? null);
  const activeDie = sys.fateDice.find((d) => d.id === activeDieId) ?? null;

  const activeCreeds = creedDefs.filter((c) => sys.creedTraitIds.includes(c.id));

  const stateWithSys = useMemo(
    () => (state.chronicleSystems ? state : { ...state, chronicleSystems: sys }),
    [state, sys]
  );

  const handleAssignSlot = (slotId: string) => {
    if (!activeDie) return;
    playDatapadTone(activeDie.value >= 5 ? 'confirm' : activeDie.value >= 3 ? 'tap' : 'alert');
    const res = assignFateDie(stateWithSys, activeDie.id, slotId, catalog);
    setFeedback(res.message);
    if (res.success) {
      setSelectedDieId(null);
      onCommitState(res.state, res.message);
    }
  };

  const handleBreakingPoint = (optionId: string) => {
    playDatapadTone('alert');
    const res = resolveBreakingPoint(stateWithSys, optionId);
    setFeedback(res.message);
    if (res.success) {
      onCommitState(res.state, res.message);
    }
  };

  const handleSwitchDirector = (profileId: GalacticDirectorProfileId) => {
    playDatapadTone('tap');
    const next = setGalacticDirectorProfile(stateWithSys, profileId);
    const prof = getGalacticDirectorProfile(profileId);
    setShowDirectorPicker(false);
    setFeedback(`Galactic Director switched to ${prof.name}.`);
    onCommitState(next, `Galactic Director: ${prof.name}`);
  };

  const handleAdoptArc = (arcId: string) => {
    playDatapadTone('confirm');
    const res = adoptTransformationArc(stateWithSys, arcId);
    setFeedback(res.message);
    if (res.success) {
      onCommitState(res.state, res.message);
    }
  };

  const stressTone =
    sys.stressTier >= 3
      ? 'bg-rose-500'
      : sys.stressTier === 2
        ? 'bg-orange-400'
        : sys.stressTier === 1
          ? 'bg-amber-400'
          : 'bg-sky-400';

  if (state.age < AGE_GATES.ADULT_ROUTINES) {
    return (
      <section
        data-testid="chronicle-youth-gate"
        className="rounded-xl border border-slate-700/70 bg-[#0D131D]/95 p-3.5 sm:p-4"
        aria-label="Youth Chronicle Notice"
      >
        <div className="flex items-start gap-2.5">
          <Lock className="w-4 h-4 text-sky-400 shrink-0 mt-0.5" aria-hidden="true" />
          <div className="space-y-1 min-w-0">
            <div className="text-xs font-semibold text-slate-100">
              Chronicle Tactical Board · Unlocks at Age {AGE_GATES.ADULT_ROUTINES}+
            </div>
            <p className="text-xs text-slate-400 leading-relaxed">
              Annual Fate Dice, Progress Clocks, Creed Stress Breaking Points, and Transformation
              Arcs activate once your character enters galactic adulthood at Age{' '}
              {AGE_GATES.ADULT_ROUTINES} (currently Age {state.age}).
            </p>
          </div>
        </div>
      </section>
    );
  }

  return (
    <section
      data-testid="chronicle-status-board"
      className="rounded-xl border border-slate-700/70 bg-[#0D131D]/95 p-3.5 sm:p-4 space-y-3.5"
      aria-label="Chronicle Tactical Status Board"
    >
      {/* 1. Director & Creed Stress Header Strip */}
      <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-slate-800/80">
        <div className="flex items-center gap-2 min-w-0">
          <Compass className="w-4 h-4 text-sky-400 shrink-0" />
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs">
              <ConceptToken termId="galactic_director" label={director.name} className="font-semibold" />
              <span className="text-slate-500">·</span>
              {sys.directorPhase === 'relief' ? (
                <ConceptToken
                  termId="relief_year"
                  label={`Relief Year (${sys.reliefYearsRemaining} left)`}
                  className="text-emerald-300 border-emerald-400/60 font-medium"
                />
              ) : (
                <span className="text-[11px] font-mono text-amber-300">
                  Pressure Yr {sys.consecutivePressureYears}/{director.pressureYearsBeforeRelief} · Threat {sys.threatBudget}
                </span>
              )}
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={() => {
            playDatapadTone('tap');
            setShowDirectorPicker((v) => !v);
          }}
          className="min-h-[44px] px-2.5 rounded-lg border border-slate-700/80 bg-slate-900/70 text-[11px] font-mono text-slate-200 hover:border-sky-400/50 active:scale-[0.97] inline-flex items-center gap-1"
        >
          <span>Director</span>
          {showDirectorPicker ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
        </button>
      </div>

      {showDirectorPicker && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pb-2 border-b border-slate-800/80">
          {allDirectors.map((prof) => {
            const active = prof.id === sys.directorProfileId;
            return (
              <button
                key={prof.id}
                type="button"
                onClick={() => handleSwitchDirector(prof.id)}
                className={`min-h-[48px] text-left p-2.5 rounded-lg border transition-colors active:scale-[0.98] ${
                  active
                    ? 'border-sky-400 bg-sky-950/40 text-white'
                    : 'border-slate-700/70 bg-slate-900/50 text-slate-300 hover:border-slate-500'
                }`}
              >
                <div className="text-xs font-bold">{prof.name}</div>
                <div className="text-[11px] text-slate-400 leading-snug mt-0.5">{prof.tagline}</div>
              </button>
            );
          })}
        </div>
      )}

      {/* 2. Creed Traits & Persona Stress Bar */}
      <div className="space-y-1.5">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-1.5">
            <Flame className="w-3.5 h-3.5 text-amber-400" />
            <ConceptToken termId="creed_stress" label="Creed Stress" className="font-semibold" />
            <span className="text-[11px] font-mono text-slate-300">
              {sys.creedStress}/100 (Tier {sys.stressTier})
            </span>
          </div>
          <div className="text-[11px] text-slate-400 truncate">
            {activeCreeds.map((c) => c.shortLabel).join(' · ')}
            {sys.permanentStressTraits.length > 0 && ` · ${sys.permanentStressTraits.join(', ')}`}
          </div>
        </div>
        <div className="h-2 w-full rounded-full bg-slate-800 overflow-hidden">
          <div
            className={`h-full transition-all duration-300 ${stressTone}`}
            style={{ width: `${Math.max(4, sys.creedStress)}%` }}
          />
        </div>
      </div>

      {/* Inline Breaking Point Sheet when Stress Tier triggers */}
      {sys.pendingBreakingPoint && (
        <div
          data-testid="breaking-point-panel"
          className="rounded-lg border border-rose-500/60 bg-rose-950/30 p-3 space-y-2.5"
        >
          <div className="flex items-center gap-2 text-rose-200 text-xs font-bold">
            <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" />
            <span>
              <ConceptToken termId="breaking_point" label="Creed Breaking Point" className="text-rose-200 border-rose-400/70" /> — Choose a high-friction coping outlet
            </span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {breakingChoices.map((choice) => {
              const cantAfford = choice.creditsCost > 0 && state.credits < choice.creditsCost;
              const ageBlocked =
                choice.id === 'bp_cantina_excess' && state.age < AGE_GATES.SABACC_GAMBLING;
              const disabled = cantAfford || ageBlocked;
              return (
                <button
                  key={choice.id}
                  type="button"
                  disabled={disabled}
                  onClick={() => handleBreakingPoint(choice.id)}
                  className={`min-h-[48px] p-2.5 rounded-lg border text-left transition-colors active:scale-[0.98] ${
                    disabled
                      ? 'border-slate-800 bg-slate-900/40 text-slate-500 cursor-not-allowed'
                      : 'border-rose-400/40 bg-slate-900/80 hover:border-rose-300 text-slate-100'
                  }`}
                >
                  <div className="text-xs font-bold">{choice.title}</div>
                  <div className="text-[11px] text-amber-300 mt-0.5">
                    {ageBlocked ? `Requires Age ${AGE_GATES.SABACC_GAMBLING}+` : choice.costLabel}
                  </div>
                  <div className="text-[11px] text-slate-300 mt-0.5 leading-snug">{choice.effectSummary}</div>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* 3. Annual Fate Dice Tray (Citizen Sleeper upfront dice budgeting) */}
      <div className="space-y-2 pt-1 border-t border-slate-800/80">
        <div className="flex items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-1.5">
            <Dices className="w-4 h-4 text-sky-400" />
            <ConceptToken termId="fate_dice" label="Annual Fate Dice" className="font-semibold" />
            <span className="text-[11px] font-mono text-slate-400">
              {unusedDice.length}/{sys.fateDice.length} left
            </span>
          </div>
          {activeDie && (
            <span className="text-[11px] font-mono text-slate-300">
              Selected [{activeDie.value}]:{' '}
              {activeDie.value >= 5
                ? 'Clean Success (+2)'
                : activeDie.value >= 3
                  ? 'At-a-Cost (+1)'
                  : 'Complication'}
            </span>
          )}
        </div>

        {/* Dice buttons (>=48px tap targets) */}
        <div className="flex flex-wrap items-center gap-2">
          {sys.fateDice.map((die) => {
            const isSelected = activeDie?.id === die.id;
            const tone = die.used
              ? 'border-slate-800 bg-slate-900/40 text-slate-600 line-through'
              : die.value >= 5
                ? isSelected
                  ? 'border-emerald-300 bg-emerald-500/25 text-emerald-100 ring-2 ring-emerald-400/50'
                  : 'border-emerald-500/50 bg-emerald-950/40 text-emerald-200 hover:border-emerald-300'
                : die.value >= 3
                  ? isSelected
                    ? 'border-amber-300 bg-amber-500/25 text-amber-100 ring-2 ring-amber-400/50'
                    : 'border-amber-500/50 bg-amber-950/40 text-amber-200 hover:border-amber-300'
                  : isSelected
                    ? 'border-rose-300 bg-rose-500/25 text-rose-100 ring-2 ring-rose-400/50'
                    : 'border-rose-500/50 bg-rose-950/40 text-rose-200 hover:border-rose-300';
            return (
              <button
                key={die.id}
                type="button"
                disabled={die.used}
                data-testid={`fate-die-${die.value}`}
                onClick={() => {
                  playDatapadTone('tap');
                  setSelectedDieId(die.id);
                }}
                className={`min-h-[48px] min-w-[48px] rounded-xl border font-mono text-base font-bold transition-transform active:scale-[0.95] ${tone}`}
                aria-label={`Fate Die ${die.value}${die.used ? ' (spent)' : ''}`}
              >
                {die.value}
              </button>
            );
          })}
        </div>

        {/* Tactical Assignment Slots (thumb-friendly row) */}
        {activeDie && (
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-1.5">
            {fateSlots.map((slot) => (
              <button
                key={slot.id}
                type="button"
                data-testid={`fate-slot-${slot.id}`}
                onClick={() => handleAssignSlot(slot.id)}
                className="min-h-[48px] px-2.5 py-1.5 rounded-lg border border-slate-700/80 bg-slate-900/75 hover:border-sky-400/60 hover:bg-sky-950/35 text-left transition-colors active:scale-[0.97]"
                title={slot.description}
              >
                <div className="text-xs font-semibold text-slate-100 truncate">{slot.shortLabel}</div>
                <div className="text-[10px] font-mono text-slate-400 uppercase truncate">
                  {slot.clockSlot === 'threat' ? 'Burn Threat' : `+${SLOT_STYLE[slot.clockSlot].label}`}
                </div>
              </button>
            ))}
          </div>
        )}
      </div>

      {/* 4. 4-Slot Progress Clocks (Hard-capped at 4 chunks per Cowan's Law) */}
      <div className="space-y-2 pt-1 border-t border-slate-800/80">
        <div className="flex items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-1.5">
            <Clock className="w-3.5 h-3.5 text-amber-400" />
            <ConceptToken termId="progress_clocks" label="4-Slot Progress Clocks" className="font-semibold" />
          </div>
          <ConceptToken termId="breakthrough_accelerator" label="Breakthroughs +2" className="text-[11px]" />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          {sys.clocks.slice(0, 4).map((clk) => {
            const meta = SLOT_STYLE[clk.slot];
            return (
              <div
                key={clk.id}
                data-testid={`progress-clock-${clk.slot}`}
                className="rounded-lg border border-slate-800 bg-slate-900/60 p-2.5 space-y-1.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className={`text-[10px] font-mono uppercase tracking-[0.14em] ${meta.accent}`}>
                    {meta.label}
                  </span>
                  <span className="text-[11px] font-mono text-slate-300">
                    {clk.filled}/{clk.segments}
                  </span>
                </div>
                <div className="text-xs font-semibold text-slate-100 truncate">{clk.title}</div>
                <div className="flex items-center gap-1">
                  {Array.from({ length: clk.segments }).map((_, segIdx) => (
                    <span
                      key={segIdx}
                      className={`h-1.5 flex-1 rounded-sm transition-colors ${
                        segIdx < clk.filled ? meta.bar : 'bg-slate-800'
                      }`}
                    />
                  ))}
                </div>
                <div className="text-[10px] text-slate-400 leading-snug line-clamp-1">
                  {clk.rewardSummary}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {feedback && (
        <div className="rounded-lg border border-sky-500/35 bg-sky-950/30 px-3 py-2 text-xs text-sky-100 leading-relaxed">
          {feedback}
        </div>
      )}

      {/* Collapsible Star NPCs, Nemesis Memory Ledger & Scars Drawer */}
      <div className="pt-1 border-t border-slate-800/80">
        <div className="min-h-[44px] w-full flex items-center justify-between gap-2 text-xs text-slate-300">
          <span className="inline-flex items-center gap-1.5 font-semibold min-w-0">
            <Users className="w-3.5 h-3.5 text-sky-400 shrink-0" />
            <ConceptToken termId="star_npcs" label="Star NPCs & Scar Ledger" />
            <span className="text-slate-400 font-normal truncate">
              ({starNpcs.length} active · {sys.scarsAndTransformations.length} scars)
            </span>
          </span>
          <button
            type="button"
            onClick={() => {
              playDatapadTone('tap');
              setShowLedger((v) => !v);
            }}
            className="min-h-[44px] px-2.5 rounded-lg text-slate-300 hover:text-white hover:bg-slate-800/70 inline-flex items-center gap-1 shrink-0"
            aria-expanded={showLedger}
          >
            <span className="text-[11px] font-mono">{showLedger ? 'Hide' : 'Show'}</span>
            {showLedger ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
          </button>
        </div>

        {showLedger && (
          <div className="mt-2 space-y-2.5">
            {starNpcs.length > 0 ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {starNpcs.map((npc) => (
                  <div
                    key={npc.id}
                    className={`rounded-lg border p-2.5 space-y-1 ${
                      npc.kind === 'nemesis'
                        ? 'border-rose-500/35 bg-rose-950/20'
                        : 'border-slate-800 bg-slate-900/60'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-white truncate">{npc.name}</span>
                      <span
                        className={`text-[10px] font-mono uppercase ${
                          npc.kind === 'nemesis' ? 'text-rose-300' : 'text-emerald-300'
                        }`}
                      >
                        {npc.kind === 'nemesis' ? 'Nemesis' : 'Star Ally'}
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-400">{npc.role}</div>
                    <div className="text-[11px] text-slate-300 leading-snug">{npc.synergyLabel}</div>
                    {npc.tags.length > 0 && (
                      <div className="text-[10px] font-mono text-sky-300/90 truncate">
                        {npc.tags.join(' · ')}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs text-slate-400">
                Build bonds in Life & Crew or cross swords with rivals to populate your Star NPC Memory Ledger.
              </p>
            )}

            {/* Scars & Optional Transformation Arcs */}
            <div className="rounded-lg border border-slate-800 bg-slate-900/50 p-2.5 space-y-2">
              <div className="flex items-center gap-1.5 text-[11px] font-mono uppercase tracking-[0.14em] text-amber-300">
                <Sparkles className="w-3.5 h-3.5" />
                <span>Narrative Scars & Transformation Arcs</span>
              </div>
              {sys.scarsAndTransformations.length > 0 && (
                <div className="space-y-1">
                  {sys.scarsAndTransformations.map((s) => (
                    <div key={s.id} className="text-xs text-slate-200 flex items-center justify-between gap-2">
                      <span className="font-semibold">{s.title}</span>
                      <span className="text-[11px] text-emerald-300">{s.bonusSummary}</span>
                    </div>
                  ))}
                </div>
              )}
              {(state.activeInjury || state.age >= 24) &&
                sys.scarsAndTransformations.length < transformationArcs.length && (
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {transformationArcs
                      .filter(
                        (a) =>
                          !sys.scarsAndTransformations.some((s) => s.arcId === a.id) &&
                          (a.id !== 'force_echo_mark' || state.forceSensitive)
                      )
                      .slice(0, 2)
                      .map((arc) => (
                        <button
                          key={arc.id}
                          type="button"
                          onClick={() => handleAdoptArc(arc.id)}
                          className="min-h-[44px] px-2.5 py-1.5 rounded-lg border border-amber-500/40 bg-amber-950/30 hover:border-amber-300 text-left text-[11px] text-amber-100 active:scale-[0.97]"
                        >
                          <span className="font-semibold block">Claim: {arc.title}</span>
                          <span className="text-[10px] text-amber-200/80">{arc.bonusSummary}</span>
                        </button>
                      ))}
                  </div>
                )}
            </div>
          </div>
        )}
      </div>
    </section>
  );
};
