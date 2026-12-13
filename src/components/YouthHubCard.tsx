import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Award,
  Backpack,
  CheckCircle2,
  Compass,
  Heart,
  Rocket,
  Shield,
  Sparkles,
  Target,
  Trophy,
  Users,
  Wrench,
  Zap,
} from 'lucide-react';
import type { CharacterState } from '../engine/types';
import {
  YOUTH_CLUBS,
  YOUTH_KEEPSAKES,
  YOUTH_RITES,
  YOUTH_STAGES,
  completeYouthRiteOfPassage,
  ensureYouthJourneyState,
  getAvailableCapersForState,
  getYouthClubById,
  getYouthStageForAge,
  joinYouthClub,
  resolveYouthCaperChoice,
  resolveYouthReflexDrill,
  selectYouthFirstKeepsake,
  type YouthActionResult,
  type YouthKeepsakeDef,
} from '../engine/youthEngine';
import { CollapsibleSection } from './CollapsibleSection';
import type { ExpansionCommitFn } from './ExpansionPanels';
import { isReduceMotionEnabled } from '../engine/motionPreferences';

interface YouthHubCardProps {
  state: CharacterState;
  onCommitExpansionState?: ExpansionCommitFn;
  open: boolean;
  onToggle: () => void;
}

function renderKeepsakeIcon(icon: YouthKeepsakeDef['icon'], className = 'w-4 h-4') {
  switch (icon) {
    case 'rocket':
      return <Rocket className={className} aria-hidden="true" />;
    case 'heart':
      return <Heart className={className} aria-hidden="true" />;
    case 'wrench':
      return <Wrench className={className} aria-hidden="true" />;
    case 'shield':
      return <Shield className={className} aria-hidden="true" />;
    case 'sparkles':
    default:
      return <Sparkles className={className} aria-hidden="true" />;
  }
}

export const YouthHubCard: React.FC<YouthHubCardProps> = React.memo(
  ({ state, onCommitExpansionState, open, onToggle }) => {
    const journey = useMemo(() => ensureYouthJourneyState(state), [state]);
    const stage = useMemo(() => getYouthStageForAge(state.age), [state.age]);
    const activeClub = useMemo(() => getYouthClubById(journey.clubId), [journey.clubId]);
    const capers = useMemo(() => getAvailableCapersForState(state), [state]);

    const [lastOutcome, setLastOutcome] = useState<{
      headline: string;
      narrative: string;
      rewardSummary: string;
      success: boolean;
    } | null>(null);
    const [showClubs, setShowClubs] = useState(false);

    // Interactive Reflex Drill live cursor (0..1 oscillating)
    const drillDoneThisYear = journey.drillPlayedAge === state.age;
    const caperDoneThisYear = journey.caperPlayedAge === state.age;
    const [drillPos, setDrillPos] = useState(0.5);
    const drillPosRef = useRef(0.5);
    const drillDirRef = useRef(1);
    const reduceMotion = isReduceMotionEnabled();

    useEffect(() => {
      if (!open || drillDoneThisYear || !state.alive || reduceMotion) return;
      let rafId = 0;
      let prev = performance.now();
      const speed = stage.drillSpeed;

      const tick = (now: number) => {
        const dt = Math.min(0.05, (now - prev) / 1000);
        prev = now;
        let next = drillPosRef.current + drillDirRef.current * speed * dt;
        if (next >= 1) {
          next = 1;
          drillDirRef.current = -1;
        } else if (next <= 0) {
          next = 0;
          drillDirRef.current = 1;
        }
        drillPosRef.current = next;
        setDrillPos(next);
        rafId = window.requestAnimationFrame(tick);
      };
      rafId = window.requestAnimationFrame(tick);
      return () => window.cancelAnimationFrame(rafId);
    }, [open, drillDoneThisYear, state.alive, stage.drillSpeed, reduceMotion]);

    const commitYouthResult = (res: YouthActionResult) => {
      setLastOutcome({
        headline: res.headline,
        narrative: res.narrative,
        rewardSummary: res.rewardSummary,
        success: res.success,
      });
      if (res.state !== state && onCommitExpansionState) {
        onCommitExpansionState(res.state, `${res.headline}: ${res.rewardSummary}`, res.tone);
      }
    };

    const handleSnapDrill = () => {
      const samplePos = reduceMotion ? 0.5 : drillPosRef.current;
      commitYouthResult(resolveYouthReflexDrill(state, samplePos));
    };

    const yearsToAdult = Math.max(0, 17 - state.age);
    const showRiteSection = state.age >= 15 && state.age <= 16;
    const remainingActions =
      (caperDoneThisYear ? 0 : 1) +
      (drillDoneThisYear ? 0 : 1) +
      (!journey.firstKeepsakeId ? 1 : 0) +
      (showRiteSection && !journey.riteCompletedId ? 1 : 0);

    return (
      <CollapsibleSection
        testId="youth-hub-card"
        title={stage.title}
        subtitle={`Growing Up · Age ${state.age} · ${yearsToAdult === 0 ? 'Adulthood next year!' : `${yearsToAdult} yr${yearsToAdult === 1 ? '' : 's'} to Age 17`}`}
        meta={
          remainingActions > 0
            ? `${remainingActions} Fun Action${remainingActions === 1 ? '' : 's'} Ready`
            : 'All Done This Year'
        }
        metaAccentClass={remainingActions > 0 ? 'text-[#E0A43E]' : 'text-[#4EBA87]'}
        icon={<Sparkles className="w-4 h-4 text-[#E0A43E]" aria-hidden="true" />}
        open={open}
        onToggle={onToggle}
      >
        <div className="datapad-card-body space-y-3.5">
          {/* 1. Four-Stage Childhood Roadmap Progress */}
          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
              <span className="text-[#CBD5E1] leading-snug">{stage.tagline}</span>
              <span className="font-mono-tabular text-[#94A3B8] shrink-0">
                Gold Drills: <strong className="text-[#E0A43E]">{journey.drillWins}</strong>
              </span>
            </div>
            <div className="grid grid-cols-4 gap-1.5">
              {YOUTH_STAGES.map((s) => {
                const isCurrent = s.id === stage.id;
                const isDone = state.age > s.maxAge;
                return (
                  <div
                    key={s.id}
                    className={`rounded-lg border px-2 py-1.5 text-center transition-colors ${
                      isCurrent
                        ? 'bg-[#121D2E] text-white'
                        : isDone
                          ? 'border-[#223A32] bg-[#0D1A17] text-[#4EBA87]'
                          : 'border-white/8 bg-[#0B1018] text-[#64748B]'
                    }`}
                    style={isCurrent ? { borderColor: s.accentHex } : undefined}
                  >
                    <div className="font-mono-tabular text-[10px] font-bold">
                      Age {s.minAge}–{s.maxAge}
                    </div>
                    <div className="text-[10px] truncate opacity-90">
                      {s.id === 'cradle'
                        ? 'Cradle'
                        : s.id === 'youngling'
                          ? 'Youngling'
                          : s.id === 'padawan_crew'
                            ? 'Crew'
                            : 'Teen'}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Live Outcome Feedback Banner */}
          {lastOutcome && (
            <div
              data-testid="youth-outcome-banner"
              className={`rounded-xl border px-3.5 py-2.5 space-y-1 ${
                lastOutcome.success
                  ? 'border-[#E0A43E]/50 bg-[#18160E] text-[#F8FAFC]'
                  : 'border-[#38BDF8]/40 bg-[#0E1824] text-[#E2E8F0]'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-[#F4D18C]">{lastOutcome.headline}</span>
                <span className="font-mono-tabular text-[10px] font-semibold text-[#4EBA87]">
                  {lastOutcome.rewardSummary}
                </span>
              </div>
              <p className="text-xs text-[#CBD5E1] leading-snug">{lastOutcome.narrative}</p>
            </div>
          )}

          {/* 2. First Childhood Keepsake Pick (once per life, Ages 0-16) */}
          {!journey.firstKeepsakeId && (
            <div
              data-testid="youth-first-keepsake"
              className="rounded-xl border border-[#38BDF8]/35 bg-[#0B1522] p-3 space-y-2.5"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="text-xs font-bold text-white flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-[#38BDF8]" aria-hidden="true" />
                  <span>Choose Your First Childhood Keepsake</span>
                </div>
                <span className="font-mono-tabular text-[10px] text-[#7DD3FC]">Permanent Bonus</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {YOUTH_KEEPSAKES.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    disabled={!state.alive}
                    onClick={() => commitYouthResult(selectYouthFirstKeepsake(state, item.id))}
                    className="min-h-[48px] rounded-lg border border-[#243449] bg-[#101824] p-2.5 text-left hover:border-[#38BDF8] active:scale-[0.99] transition-all flex items-start gap-2.5"
                  >
                    <div className="w-8 h-8 rounded-lg border border-[#38BDF8]/35 bg-[#0F2233] text-[#7DD3FC] flex items-center justify-center shrink-0">
                      {renderKeepsakeIcon(item.icon)}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="text-xs font-bold text-white leading-tight">{item.name}</div>
                      <div className="text-[11px] text-[#94A3B8] leading-snug">{item.tagline}</div>
                      <div className="font-mono-tabular text-[10px] font-semibold text-[#4EBA87] mt-0.5">
                        {item.bonusSummary}
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* 3. Interactive Yearly Reflex Drill */}
          <div
            data-testid="youth-reflex-drill"
            className="rounded-xl border border-[#243449] bg-[#0B111B] p-3 space-y-2.5"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="text-xs font-bold text-white flex items-center gap-1.5">
                  <Target className="w-3.5 h-3.5 text-[#E0A43E] shrink-0" aria-hidden="true" />
                  <span className="truncate">{stage.drillTitle}</span>
                </div>
                <p className="text-[11px] text-[#94A3B8] leading-snug">{stage.drillSubtitle}</p>
              </div>
              <span className="font-mono-tabular text-[10px] font-semibold text-[#E0A43E] shrink-0">
                Up to +{stage.drillCredits} cr
              </span>
            </div>

            <div className="relative h-8 rounded-lg border border-[#243449] bg-[#070B13] overflow-hidden select-none">
              {/* Silver Zone */}
              <div
                className="absolute inset-y-0 bg-emerald-500/20 border-x border-emerald-400/35"
                style={{ left: '28%', width: '44%' }}
              />
              {/* Gold Sweet Spot */}
              <div
                className="absolute inset-y-0 bg-amber-400/35 border-x border-amber-300 flex items-center justify-center"
                style={{ left: '39%', width: '22%' }}
              >
                <span className="font-mono-tabular text-[9px] font-black tracking-wider text-amber-200">
                  GOLD
                </span>
              </div>
              {/* Moving Target Marker */}
              <div
                className="absolute top-1 bottom-1 w-2.5 -ml-1.5 rounded-full bg-white shadow-[0_0_12px_rgba(255,255,255,0.9)]"
                style={{ left: `${Math.round(drillPos * 1000) / 10}%` }}
              />
            </div>

            {(() => {
              const goldAchieved = journey.drillBestTier === 'gold' && journey.drillPlayedAge === state.age;
              const playedThisYear = journey.drillPlayedAge === state.age;
              return (
                <button
                  type="button"
                  data-testid="youth-drill-snap-btn"
                  disabled={!state.alive || goldAchieved}
                  onClick={handleSnapDrill}
                  className={`w-full min-h-[44px] rounded-xl font-bold text-xs uppercase tracking-wider flex items-center justify-center gap-2 transition-all ${
                    goldAchieved
                      ? 'border border-[#223A32] bg-[#0D1A17] text-[#4EBA87] cursor-default'
                      : 'bg-gradient-to-r from-amber-500 to-amber-400 text-[#090D12] hover:brightness-110 active:scale-[0.99]'
                  }`}
                >
                  {goldAchieved ? (
                    <>
                      <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                      <span>Gold Drill Complete for Age {state.age}</span>
                    </>
                  ) : playedThisYear ? (
                    <>
                      <Zap className="w-4 h-4" aria-hidden="true" />
                      <span>Try Again for Gold (Best: {journey.drillBestTier.toUpperCase()})</span>
                    </>
                  ) : (
                    <>
                      <Zap className="w-4 h-4" aria-hidden="true" />
                      <span>{reduceMotion ? 'Complete Yearly Reflex Drill' : 'Tap to Snap in Gold!'}</span>
                    </>
                  )}
                </button>
              );
            })()}
          </div>

          {/* 4. Yearly Multi-Choice Childhood Adventures */}
          <div data-testid="youth-capers-section" className="space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <div className="text-xs font-bold text-white flex items-center gap-1.5">
                <Compass className="w-3.5 h-3.5 text-[#38BDF8]" aria-hidden="true" />
                <span>Age {state.age} Childhood Adventures</span>
              </div>
              <span className="font-mono-tabular text-[10px] text-[#94A3B8]">
                {caperDoneThisYear ? '1/1 Explored · Age up for more!' : 'Pick 1 adventure this year'}
              </span>
            </div>

            {caperDoneThisYear ? (
              <div className="rounded-xl border border-[#223A32] bg-[#0C1715] px-3.5 py-2.5 text-xs text-[#A7F3D0] flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-[#4EBA87] shrink-0" aria-hidden="true" />
                <span>
                  You already went on an adventure at age {state.age}. Tap{' '}
                  <strong className="text-white">+1 Year</strong> when ready for fresh capers!
                </span>
              </div>
            ) : (
              <div className="space-y-2.5">
                {capers.map((caper) => (
                  <div
                    key={caper.id}
                    className="rounded-xl border border-[#243449] bg-[#0C131E] p-3 space-y-2.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="text-xs font-bold text-white leading-snug">{caper.title}</div>
                      <span className="font-mono-tabular text-[10px] font-semibold uppercase tracking-wider text-[#7DD3FC] shrink-0">
                        {caper.category}
                      </span>
                    </div>
                    <p className="text-xs text-[#CBD5E1] leading-relaxed">{caper.prompt}</p>
                    <div className="grid grid-cols-1 gap-1.5">
                      {caper.choices.map((ch) => (
                        <button
                          key={ch.id}
                          type="button"
                          disabled={!state.alive || caperDoneThisYear}
                          onClick={() =>
                            commitYouthResult(resolveYouthCaperChoice(state, caper.id, ch.id))
                          }
                          className="min-h-[44px] rounded-lg border border-[#2A3B52] bg-[#111B2B] px-3 py-2 text-left hover:border-[#E0A43E] hover:bg-[#162336] active:scale-[0.99] transition-all flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1"
                        >
                          <span className="text-xs font-semibold text-white">{ch.label}</span>
                          <span className="font-mono-tabular text-[10px] text-[#E0A43E] shrink-0">
                            {ch.hint}
                          </span>
                        </button>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* 5. Youth Crew / Club Selector (Ages 6-16) */}
          {state.age >= 6 && (
            <div className="rounded-xl border border-[#243449] bg-[#0B111B] p-3 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="text-xs font-bold text-white flex items-center gap-1.5">
                    <Users className="w-3.5 h-3.5 text-[#4EBA87] shrink-0" aria-hidden="true" />
                    <span>Youth Crew &amp; After-School Club</span>
                  </div>
                  <div className="text-[11px] text-[#94A3B8] truncate">
                    {activeClub
                      ? `Active: ${activeClub.name} (+${activeClub.annualCredits} cr/yr)`
                      : 'Join a crew for yearly stats & pocket credits'}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setShowClubs((v) => !v)}
                  className="min-h-[38px] px-3 rounded-lg border border-[#2B3E57] bg-[#101824] text-[11px] font-semibold text-[#7DD3FC] hover:border-[#38BDF8] shrink-0"
                >
                  {showClubs ? 'Hide' : activeClub ? 'Switch' : 'Pick Crew'}
                </button>
              </div>

              {(showClubs || !activeClub) && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                  {YOUTH_CLUBS.map((club) => {
                    const isCurrent = journey.clubId === club.id;
                    const locked = Boolean(club.requiresForceSensitive && !state.forceSensitive);
                    return (
                      <button
                        key={club.id}
                        type="button"
                        disabled={!state.alive || locked || isCurrent}
                        onClick={() => {
                          commitYouthResult(joinYouthClub(state, club.id));
                          setShowClubs(false);
                        }}
                        className={`min-h-[46px] rounded-lg border p-2.5 text-left transition-all ${
                          isCurrent
                            ? 'border-[#4EBA87] bg-[#0E1E1A] text-white'
                            : 'border-[#243449] bg-[#101824] text-[#CBD5E1] hover:border-[#E0A43E] disabled:opacity-40'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-1.5">
                          <span className="text-xs font-bold text-white leading-tight">
                            {club.name}
                          </span>
                          <span className="font-mono-tabular text-[10px] text-[#E0A43E] shrink-0">
                            {locked
                              ? 'Force'
                              : isCurrent
                                ? 'Active'
                                : club.annualCredits > 0
                                  ? `+${club.annualCredits} cr/yr`
                                  : '+Force/yr'}
                          </span>
                        </div>
                        <div className="text-[11px] text-[#94A3B8] leading-snug mt-0.5">
                          {club.subtitle}
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* 6. Age 15-16 Signature Coming-of-Age Rite of Passage */}
          {showRiteSection && (
            <div
              data-testid="youth-rite-section"
              className="rounded-xl border-2 border-[#E0A43E]/60 bg-[#14110B] p-3.5 space-y-2.5"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="text-xs font-black uppercase tracking-wider text-[#F4D18C] flex items-center gap-1.5">
                  <Trophy className="w-4 h-4 text-[#E0A43E]" aria-hidden="true" />
                  <span>Coming-of-Age Rite of Passage</span>
                </div>
                {journey.riteBadgeTitle && (
                  <span className="font-mono-tabular text-[10px] font-bold text-[#4EBA87]">
                    Earned: {journey.riteBadgeTitle}
                  </span>
                )}
              </div>

              {journey.riteCompletedId ? (
                <div className="text-xs text-[#E2E8F0] flex items-center gap-2">
                  <Award className="w-4 h-4 text-[#E0A43E] shrink-0" aria-hidden="true" />
                  <span>
                    Rite complete! You step into adulthood as{' '}
                    <strong className="text-[#F4D18C]">{journey.riteBadgeTitle}</strong>.
                  </span>
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-2">
                  {YOUTH_RITES.map((rite) => {
                    const locked = Boolean(rite.requiresForceSensitive && !state.forceSensitive);
                    return (
                      <button
                        key={rite.id}
                        type="button"
                        disabled={!state.alive || locked}
                        onClick={() => commitYouthResult(completeYouthRiteOfPassage(state, rite.id))}
                        className="min-h-[48px] rounded-lg border border-[#3B301E] bg-[#19150E] p-2.5 text-left hover:border-[#E0A43E] disabled:opacity-40 transition-all space-y-0.5"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-bold text-white">{rite.title}</span>
                          <span className="font-mono-tabular text-[10px] font-semibold text-[#E0A43E] shrink-0">
                            {locked ? 'Force Only' : `+${rite.creditsBonus.toLocaleString()} cr`}
                          </span>
                        </div>
                        <p className="text-[11px] text-[#CBD5E1] leading-snug">{rite.subtitle}</p>
                        <div className="font-mono-tabular text-[10px] text-[#7DD3FC]">
                          Unlocks Title: {rite.badge} · Keepsake: {rite.treasure}
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* 7. Childhood Keepsake Satchel */}
          {journey.treasures.length > 0 && (
            <div className="rounded-xl border border-white/10 bg-[#0A0F18] px-3 py-2.5 space-y-1.5">
              <div className="text-[11px] font-semibold text-[#94A3B8] flex items-center gap-1.5">
                <Backpack className="w-3.5 h-3.5 text-[#E0A43E]" aria-hidden="true" />
                <span>Childhood Keepsake Satchel ({journey.treasures.length})</span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {journey.treasures.map((item) => (
                  <span
                    key={item}
                    className="rounded-md border border-[#2B3E57] bg-[#111B2B] px-2 py-1 text-[11px] font-medium text-[#E2E8F0]"
                  >
                    {item}
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>
      </CollapsibleSection>
    );
  }
);
