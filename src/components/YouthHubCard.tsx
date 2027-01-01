import React, { useEffect, useMemo, useState } from 'react';
import {
  Award,
  Backpack,
  CheckCircle2,
  Compass,
  FastForward,
  Heart,
  Rocket,
  Shield,
  Sparkles,
  Trophy,
  Users,
  Wrench,
} from 'lucide-react';
import type { CharacterState } from '../engine/types';
import {
  YOUTH_CLUBS,
  YOUTH_FOCUS_TRACKS,
  YOUTH_KEEPSAKES,
  YOUTH_RITES,
  YOUTH_STAGES,
  completeYouthRiteOfPassage,
  ensureYouthJourneyState,
  getAvailableCapersForState,
  getYouthClubById,
  getYouthCaregiver,
  youthDrillAvailable,
  getYouthPacingSummary,
  getYouthStageForAge,
  joinYouthClub,
  resolveYouthCaperChoice,
  selectYouthFirstKeepsake,
  setYouthFocusTrack,
  type YouthActionResult,
  type YouthKeepsakeDef,
} from '../engine/youthEngine';
import { youthNavigation } from '../engine/navigation/youth';
import { CollapsibleSection } from './CollapsibleSection';
import type { ExpansionCommitFn } from './ExpansionPanels';
import { YouthRotatingDrill } from './YouthRotatingDrill';
import { lifeDecisionBusy } from '../engine/lifeAvailability';

interface YouthHubCardProps {
  state: CharacterState;
  onCommitExpansionState?: ExpansionCommitFn;
  onFastForwardYears?: (years: number) => void;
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
  ({ state, onCommitExpansionState, onFastForwardYears, open, onToggle }) => {
    const journey = useMemo(() => ensureYouthJourneyState(state), [state]);
    const stage = useMemo(() => getYouthStageForAge(state.age), [state.age]);
    const pacing = useMemo(() => getYouthPacingSummary(state), [state]);
    const activeClub = useMemo(() => getYouthClubById(journey.clubId), [journey.clubId]);
    const capers = useMemo(() => getAvailableCapersForState(state), [state]);

    const [lastOutcome, setLastOutcome] = useState<{
      headline: string;
      narrative: string;
      rewardSummary: string;
      success: boolean;
    } | null>(null);
    const [showClubs, setShowClubs] = useState(!activeClub);

    useEffect(() => {
      setLastOutcome(null);
    }, [state.id, state.age]);

    useEffect(() => {
      setShowClubs(!activeClub);
    }, [state.id, state.age, activeClub]);

    const caperDoneThisYear = journey.caperPlayedAge === state.age;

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

    const busy = lifeDecisionBusy(state);
    const caregiver = getYouthCaregiver(state);
    const supervisionBlocked = state.age <= 5 && !caregiver;
    const actionBlocked = busy || supervisionBlocked;
    const yearsToAdult = Math.max(0, 18-state.age);
    const showRiteSection = state.age >= 15 && state.age <= 16;
    const { next } = youthNavigation(state);

    return (
      <CollapsibleSection
        testId="youth-hub-card"
        title={stage.title}
        subtitle={`Growing Up · Age ${state.age} · ${
          yearsToAdult === 0
            ? 'Adulthood reached'
            : `${yearsToAdult} yr${yearsToAdult === 1 ? '' : 's'} to Age 18`
        }`}
        meta={
          busy ? 'Resolve current decision' : next ? 'Optional activities' : 'No optional activities ready'
        }
        metaAccentClass={next ? 'text-[#E0A43E]' : 'text-[#4EBA87]'}
        icon={<Sparkles className="w-4 h-4 text-[#E0A43E]" aria-hidden="true" />}
        open={open}
        onToggle={onToggle}
      >
        <div className="datapad-card-body space-y-3">
          {state.age <= 5 && <p className="text-xs leading-relaxed text-[#CBD5E1]">{caregiver ? `Caregiver-guided play with ${caregiver.name}.` : 'Supervised drills need a local caregiver. You can choose a keepsake once and enjoy quiet play once a year.'} Activities are optional and confer no adult authority.</p>}
          {busy && <p className="text-xs text-[#F4D18C]">Resolve your current decision before optional activities.</p>}
          {/* 1. Four-Stage Childhood Roadmap & Chapter Pacing Strip */}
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
            <div
              data-testid="youth-pacing-strip"
              className="rounded-xl border border-[#243449] bg-[#09111C] px-3 py-2 flex flex-wrap items-center justify-between gap-2"
            >
              <div className="min-w-0 space-y-0.5">
                <div className="text-[11px] font-semibold text-white">
                  {pacing.nextMilestoneAge !== null
                    ? `Next: ${pacing.nextMilestoneLabel} (Age ${pacing.nextMilestoneAge})`
                    : 'Coming-of-age milestone reached'}
                </div>
                <div className="font-mono-tabular text-[10px] text-[#4EBA87]">
                  Head Start: +{pacing.projectedCreditsBonus.toLocaleString()} cr · +
                  {pacing.projectedMeritHeadStart} Merit · {pacing.readinessPct}% Ready
                </div>
              </div>
              {onFastForwardYears && !busy && pacing.yearsToMilestone >= 1 && (
                <button
                  type="button"
                  data-testid="youth-jump-milestone-btn"
                  onClick={() => onFastForwardYears(Math.min(5, pacing.yearsToMilestone))}
                  className="min-h-[44px] px-2.5 inline-flex items-center gap-1 rounded-lg border border-[#E0A43E]/55 bg-[#19150E] text-[11px] font-bold text-[#F4D18C] hover:border-[#E0A43E] shrink-0"
                >
                  <FastForward className="w-3.5 h-3.5 text-[#E0A43E]" aria-hidden="true" />
                  <span>
                    +{Math.min(5, pacing.yearsToMilestone)} Yr
                    {Math.min(5, pacing.yearsToMilestone) === 1 ? '' : 's'} to Chapter
                  </span>
                </button>
              )}
            </div>
          </div>

          {/* 1B. Streamlined Yearly Youth Focus (Auto-Grows Stats on Every Age Up) */}
          <div
            data-testid="youth-focus-selector"
            className="rounded-xl border border-[#243449] bg-[#0B121D] p-3 space-y-2"
          >
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <span className="text-xs font-bold text-white">{state.age <= 5 ? 'Caregiver-guided upbringing' : 'Yearly upbringing focus'}</span>
              <span className="font-mono-tabular text-[10px] text-[#4EBA87]">
                Auto-applies every year on Age Up
              </span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-1.5">
              {YOUTH_FOCUS_TRACKS.map((track) => {
                const selected = (journey.focusTrackId ?? 'scholarly') === track.id;
                const locked = Boolean(track.requiresForceSensitive && !state.forceSensitive);
                return (
                  <button
                    key={track.id}
                    type="button"
                    data-testid={`youth-focus-${track.id}`}
                    disabled={actionBlocked || locked || selected}
                    onClick={() => commitYouthResult(setYouthFocusTrack(state, track.id))}
                    className={`min-h-[44px] rounded-lg border px-2.5 py-1.5 text-left transition-colors ${
                      selected
                        ? 'border-[#4EBA87] bg-[#0F2119] text-[#A7F3D0]'
                        : 'border-[#253142] bg-[#0F1724] text-[#CBD5E1] hover:border-[#E0A43E] disabled:opacity-40'
                    }`}
                  >
                    <div className="text-xs font-bold truncate">{track.label}</div>
                    <div className="font-mono-tabular text-[9.5px] text-[#94A3B8] truncate">
                      {locked ? 'Force Only' : selected ? 'Active' : 'Select'}
                    </div>
                  </button>
                );
              })}
            </div>
            <div className="text-[11px] text-[#94A3B8]">
              {YOUTH_FOCUS_TRACKS.find((t) => t.id === (journey.focusTrackId ?? 'scholarly'))?.subtitle}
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
              data-testid="youth-first-keepsake" role="group" aria-label="First keepsake"
              className="rounded-xl border border-[#38BDF8]/35 bg-[#0B1522] p-3 space-y-2.5"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="text-xs font-bold text-white flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-[#38BDF8]" aria-hidden="true" />
                  <span>{state.age <= 5 ? (caregiver?'Caregiver chooses a first keepsake':'Choose a first keepsake from your belongings') : 'Choose a first childhood keepsake'}</span>
                </div>
                <span className="font-mono-tabular text-[10px] text-[#7DD3FC]">Permanent Bonus</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {YOUTH_KEEPSAKES.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    data-testid={`youth-keepsake-${item.id}`}
                    disabled={busy || !onCommitExpansionState}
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

          {/* 3. Rotating Yearly Skill Drills (Reflex, Memory, Holo-Targets, Datapad Slicing) */}
          {youthDrillAvailable(state) && <YouthRotatingDrill state={state} open={open} onCommitResult={commitYouthResult} />}

          {/* 4. Yearly Multi-Choice Childhood Adventures */}
          <div data-testid="youth-capers-section" role="group" aria-label="Childhood adventures" className="space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <div className="text-xs font-bold text-white flex items-center gap-1.5">
                <Compass className="w-3.5 h-3.5 text-[#38BDF8]" aria-hidden="true" />
                <span>Age {state.age} · {state.age <= 5 ? (caregiver?'Caregiver-guided play':'Quiet play') : 'Optional adventures'}</span>
              </div>
              <span className="font-mono-tabular text-[10px] text-[#94A3B8]">
                {caperDoneThisYear ? '1/1 Explored · Age up for more!' : 'At most one adventure this year'}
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
                          data-testid={`youth-caper-${caper.id}-${ch.id}`}
                          disabled={busy || caperDoneThisYear || !onCommitExpansionState}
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
            <div data-testid="youth-crew-section" role="group" aria-label="Youth crew" className="rounded-xl border border-[#243449] bg-[#0B111B] p-3 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="text-xs font-bold text-white flex items-center gap-1.5">
                    <Users className="w-3.5 h-3.5 text-[#4EBA87] shrink-0" aria-hidden="true" />
                    <span>Youth Crew &amp; After-School Club</span>
                  </div>
                  <div className="text-[11px] text-[#94A3B8] break-words">
                    {activeClub
                      ? `Active: ${activeClub.name} (+${activeClub.annualCredits} cr/yr)`
                      : 'Join a crew for yearly stats & pocket credits'}
                  </div>
                </div>
                <button
                  type="button"
                  aria-expanded={showClubs}
                  aria-controls="youth-crew-options"
                  onClick={() => setShowClubs((v) => !v)}
                  className="min-h-[44px] px-3 rounded-lg border border-[#2B3E57] bg-[#101824] text-[11px] font-semibold text-[#7DD3FC] hover:border-[#38BDF8] shrink-0"
                >
                  {showClubs ? 'Hide' : activeClub ? 'Switch' : 'Pick Crew'}
                </button>
              </div>

              {showClubs && (
                <div id="youth-crew-options" className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                  {YOUTH_CLUBS.map((club) => {
                    const isCurrent = journey.clubId === club.id;
                    const locked = Boolean(club.requiresForceSensitive && !state.forceSensitive) || state.age < club.minAge || journey.clubJoinedYear === state.currentYear;
                    return (
                      <button
                        key={club.id}
                        type="button"
                        disabled={actionBlocked || locked || isCurrent}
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
                              ? (state.age < club.minAge ? `Age ${club.minAge}+` : journey.clubJoinedYear === state.currentYear ? 'Chosen this year' : 'Force only')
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

          {/* 6. Age 15-16 Signature Coming-of-Age Rite of Passage (Compact Preview Before 15) */}
          {showRiteSection ? (
            <div
              data-testid="youth-rite-section" role="group" aria-label="Rite of passage"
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
                    Rite complete! You carry the honor{' '}
                    <strong className="text-[#F4D18C]">{journey.riteBadgeTitle}</strong> into
                    adulthood.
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
                        disabled={actionBlocked || locked}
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
          ) : (
            <div className="rounded-lg border border-white/10 bg-[#0A1018] px-3 py-2 flex items-center justify-between gap-2 text-[11px] text-[#94A3B8]">
              <span className="inline-flex items-center gap-1.5 min-w-0 truncate">
                <Trophy className="w-3.5 h-3.5 text-[#E0A43E] shrink-0" aria-hidden="true" />
                <span>Coming-of-Age Rite unlocks at Age 15</span>
              </span>
              <span className="font-mono-tabular text-[10px] text-[#E0A43E] shrink-0">
                {Math.max(1, 15 - state.age)} yr{15 - state.age === 1 ? '' : 's'}
              </span>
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
