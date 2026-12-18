import { isOutOfActions } from '../engine/actionPoints';
import React, { useMemo, useState } from 'react';
import {
  Award,
  BookOpen,
  Crosshair,
  Handshake,
  Shield,
  Sparkles,
  Swords,
  UserPlus,
} from 'lucide-react';
import type { CharacterState, GameCatalog, TrainableStatKey } from '../engine/types';
import {
  APPRENTICE_DOCTRINES,
  APPRENTICE_MISSIONS,
  attemptMasterTrialStage,
  dispatchApprenticeJointMission,
  executeRivalChapterStep,
  getNextMasterTrial,
  getRivalChapterDef,
  setApprenticeDoctrine,
} from '../engine/mentorshipRivals';
import {
  dismissMaster,
  ensureMentorshipState,
  getEraAccurateMasterCandidates,
  recruitApprentice,
  seekMaster,
  trainWithMaster,
} from '../engine/sandboxFeatures';
import { scanForRivalLead } from '../engine/engine';
import type { DatapadToneKind } from '../engine/sound';
import { CollapsibleSection } from './CollapsibleSection';

interface MentorshipAndRivalsSectionProps {
  state: CharacterState;
  catalog: GameCatalog;
  onCommitState?: (next: CharacterState, message: string, tone?: DatapadToneKind) => void;
}

const STAT_DISPLAY_LABELS: Record<string, string> = {
  forceLevel: 'Force',
  combat: 'Combat',
  intellect: 'Intellect',
  charisma: 'Charisma',
};

function formatSpecialtyStat(statKey: string): string {
  return STAT_DISPLAY_LABELS[statKey] ?? statKey;
}

export const MentorshipAndRivalsSection: React.FC<MentorshipAndRivalsSectionProps> = ({
  state,
  catalog,
  onCommitState,
}) => {
  const mentorship = useMemo(() => ensureMentorshipState(state), [state]);
  const masterCandidates = useMemo(
    () => getEraAccurateMasterCandidates(state.eraId),
    [state.eraId]
  );
  const nextTrial = useMemo(() => getNextMasterTrial(state), [state]);
  const activeRivals = useMemo(
    () => (state.rivals ?? []).filter((r) => r.status === 'active'),
    [state.rivals]
  );

  const [tab, setTab] = useState<'master' | 'apprentice' | 'rivals'>('master');

  if (!onCommitState) return null;

  const locked = !state.alive || Boolean(state.prison);
  const actionsLocked = locked || isOutOfActions(state);

  const runResult = (
    res: { state: CharacterState; success: boolean; message: string },
    winTone: DatapadToneKind = 'confirm',
    failTone: DatapadToneKind = 'alert'
  ) => {
    onCommitState(res.state, res.message, res.success ? winTone : failTone);
  };

  const activeMaster = mentorship.activeMaster;
  const apprentice = mentorship.apprentice;
  const masterStage = mentorship.masterStage ?? 0;
  const activeDoctrine = mentorship.apprenticeDoctrine ?? 'balanced';

  const summaryMeta = activeMaster
    ? `Stage ${masterStage}/4 · ${activeRivals.length} Rival${activeRivals.length === 1 ? '' : 's'}`
    : `${activeRivals.length} Active Rival${activeRivals.length === 1 ? '' : 's'}`;

  return (
    <CollapsibleSection
      id="path-mentorship-rivals"
      sectionKey="path_mentorship_rivals"
      defaultOpen
      testId="mentorship-rivals-section"
      title="Mentors, Apprentices & Rival Arcs"
      subtitle="Pass 4-stage Master Trials, train your own Apprentice under a doctrine, and settle 4-chapter Rival feuds"
      meta={summaryMeta}
      metaAccentClass="text-[#D98A2B]"
      icon={<Swords className="w-4 h-4 text-[#D98A2B]" aria-hidden="true" />}
      borderClass="border-[#243449]"
      bgClass="bg-[#111720]"
    >
      <div className="p-4 sm:p-5 space-y-4">
        {/* 3-Tab Switcher */}
        <div
          className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-[#0A0E14] border border-[#1E2937]"
          role="tablist"
          aria-label="Mentorship and rival sections"
        >
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'master'}
            data-testid="mr-tab-master"
            onClick={() => setTab('master')}
            className={`min-h-[44px] px-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
              tab === 'master'
                ? 'bg-[#D98A2B] text-[#090B0E]'
                : 'text-[#CBD5E1] hover:text-white'
            }`}
          >
            Master Trials
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'apprentice'}
            data-testid="mr-tab-apprentice"
            onClick={() => setTab('apprentice')}
            className={`min-h-[44px] px-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
              tab === 'apprentice'
                ? 'bg-[#D98A2B] text-[#090B0E]'
                : 'text-[#CBD5E1] hover:text-white'
            }`}
          >
            Apprentice
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'rivals'}
            data-testid="mr-tab-rivals"
            onClick={() => setTab('rivals')}
            className={`min-h-[44px] px-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
              tab === 'rivals'
                ? 'bg-[#D98A2B] text-[#090B0E]'
                : 'text-[#CBD5E1] hover:text-white'
            }`}
          >
            Rival Arcs ({activeRivals.length})
          </button>
        </div>

        {/* 1. Master Trials */}
        {tab === 'master' && (
          <div className="space-y-3" data-testid="master-trials-panel">
            {activeMaster ? (
              <div className="rounded-xl border border-[#D98A2B]/45 bg-[#15120D] p-3.5 space-y-3">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-sm font-bold text-white">{activeMaster.name}</div>
                    <div className="font-mono-tabular text-[11px] text-[#94A3B8]">
                      {activeMaster.title} · Focus: {formatSpecialtyStat(activeMaster.specialty)} · Bond{' '}
                      <strong className="text-[#4EBA87]">{activeMaster.bond}/100</strong>
                    </div>
                  </div>
                  <div className="font-mono-tabular text-xs font-bold text-[#E0A43E] shrink-0">
                    Trials {masterStage}/4
                  </div>
                </div>

                {(mentorship.unlockedManeuvers ?? []).length > 0 && (
                  <div className="text-[11px] text-[#7DD3FC]">
                    Signature Techniques:{' '}
                    {(mentorship.unlockedManeuvers ?? []).join(' · ')}
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <button
                    type="button"
                    data-testid="train-with-master-btn"
                    disabled={actionsLocked}
                    onClick={() => runResult(trainWithMaster(state), 'train')}
                    className="min-h-[44px] rounded-lg border border-[#38BDF8]/50 bg-[#0F2233] px-3 text-xs font-semibold text-[#93D5FF] hover:bg-[#16314A] disabled:opacity-40"
                  >
                    <BookOpen className="w-3.5 h-3.5 inline mr-1.5" aria-hidden="true" />
                    Spar &amp; Study (+22 Bond, 1 Action)
                  </button>

                  {nextTrial ? (
                    <button
                      type="button"
                      data-testid="attempt-master-trial-btn"
                      disabled={
                        actionsLocked ||
                        activeMaster.bond < nextTrial.bondRequired ||
                        state.credits < nextTrial.costCredits
                      }
                      onClick={() => runResult(attemptMasterTrialStage(state), 'promote')}
                      className="min-h-[44px] rounded-lg bg-[#E0A43E] px-3 text-xs font-bold text-[#090B0E] hover:bg-[#EBBA61] disabled:opacity-40"
                    >
                      <Award className="w-3.5 h-3.5 inline mr-1.5" aria-hidden="true" />
                      {activeMaster.bond < nextTrial.bondRequired
                        ? `Trial ${nextTrial.stage}: Need ${nextTrial.bondRequired} Bond`
                        : `Pass Trial ${nextTrial.stage}: ${nextTrial.title} (${nextTrial.costCredits.toLocaleString()} cr)`}
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={locked}
                      onClick={() => runResult(dismissMaster(state), 'confirm')}
                      className="min-h-[44px] rounded-lg border border-[#4EBA87]/50 bg-[#0F2119] px-3 text-xs font-semibold text-[#A7F3D0]"
                    >
                      Graduate &amp; Seek Next Master
                    </button>
                  )}
                </div>

                {nextTrial && (
                  <p className="text-[11px] text-[#94A3B8] leading-snug">
                    Next Trial: <strong className="text-[#ECEFF4]">{nextTrial.title}</strong> —{' '}
                    {nextTrial.trialPrompt} Unlocks{' '}
                    <span className="text-[#7DD3FC]">{nextTrial.signatureAbilityLabel}</span>.
                  </p>
                )}
              </div>
            ) : (
              <div className="space-y-2.5">
                <p className="text-xs text-[#94A3B8]">
                  Choose an era-accurate Master to study under. Build Bond through sessions to unlock four escalating Master Trials and permanent skill ceiling breakthroughs.
                </p>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                  {masterCandidates.slice(0, 6).map((cand) => {
                    const completed = mentorship.completedMasterIds.includes(cand.id);
                    const needsForce = Boolean(cand.requiresForceSensitive && !state.forceSensitive);
                    const disabled =
                      locked ||
                      completed ||
                      needsForce ||
                      state.age < cand.minAge ||
                      state.credits < cand.tuitionCost;
                    return (
                      <div
                        key={cand.id}
                        className="rounded-xl border border-[#253142] bg-[#0D131B] p-3 flex flex-col justify-between gap-2.5"
                      >
                        <div>
                          <div className="flex items-baseline justify-between gap-2">
                            <span className="text-xs font-bold text-white">{cand.name}</span>
                            <span className="font-mono-tabular text-[11px] text-[#E0A43E] shrink-0">
                              {completed ? 'Completed' : `${cand.tuitionCost.toLocaleString()} cr`}
                            </span>
                          </div>
                          <div className="font-mono-tabular text-[10px] text-[#7DD3FC] mt-0.5">
                            {cand.title} · +{cand.capBreakthrough} {formatSpecialtyStat(cand.specialty)} Cap · Age {cand.minAge}+
                          </div>
                        </div>
                        <button
                          type="button"
                          data-testid={`seek-master-${cand.id}`}
                          disabled={disabled}
                          onClick={() => runResult(seekMaster(state, cand.id), 'confirm')}
                          className="min-h-[44px] w-full rounded-lg border border-[#D98A2B]/55 bg-[#1C160E] px-3 text-xs font-semibold text-[#F4D18C] hover:border-[#D98A2B] disabled:opacity-40"
                        >
                          {completed
                            ? 'Lineage Mastered'
                            : needsForce
                              ? 'Force-Sensitive Only'
                              : state.age < cand.minAge
                                ? `Requires Age ${cand.minAge}+`
                                : 'Begin Apprenticeship'}
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        )}

        {/* 2. Apprentice Doctrine & Joint Missions */}
        {tab === 'apprentice' && (
          <div className="space-y-3" data-testid="apprentice-panel">
            {apprentice && apprentice.status === 'training' ? (
              <>
                <div className="rounded-xl border border-[#38BDF8]/40 bg-[#0D1A26] p-3.5 space-y-2">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <div>
                      <div className="text-sm font-bold text-white">
                        {apprentice.name} ({apprentice.species})
                      </div>
                      <div className="font-mono-tabular text-[11px] text-[#94A3B8]">
                        Focus: {formatSpecialtyStat(apprentice.specialty)} · Skill {apprentice.skill}/100 · Loyalty{' '}
                        <span className={apprentice.loyalty <= 35 ? 'text-[#F07171]' : 'text-[#4EBA87]'}>
                          {apprentice.loyalty}/100
                        </span>
                      </div>
                    </div>
                    <span className="font-mono-tabular text-[11px] text-[#7DD3FC]">
                      Missions Completed: {mentorship.apprenticeMissionsDone ?? 0}
                    </span>
                  </div>

                  {/* Doctrine Picker */}
                  <div className="space-y-1.5 pt-1">
                    <div className="text-[11px] font-semibold text-[#CBD5E1]">Training Doctrine</div>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                      {APPRENTICE_DOCTRINES.map((doc) => {
                        const selected = activeDoctrine === doc.id;
                        return (
                          <button
                            key={doc.id}
                            type="button"
                            data-testid={`apprentice-doctrine-${doc.id}`}
                            disabled={locked || selected}
                            onClick={() => runResult(setApprenticeDoctrine(state, doc.id), 'nav')}
                            className={`min-h-[44px] rounded-lg border px-2.5 py-1.5 text-left text-[11px] font-semibold transition-colors ${
                              selected
                                ? 'border-[#E0A43E] bg-[#211A0E] text-[#F4D18C]'
                                : 'border-[#253142] bg-[#0B111A] text-[#CBD5E1] hover:border-[#38BDF8]'
                            }`}
                          >
                            <div className="truncate">{doc.name}</div>
                            <div className="font-mono-tabular text-[10px] text-[#94A3B8] truncate">
                              +{doc.skillGainPerMission} Skill · {doc.loyaltyDeltaPerMission >= 0 ? '+' : ''}
                              {doc.loyaltyDeltaPerMission} Loy
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>

                {/* Joint Field Missions */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                  {APPRENTICE_MISSIONS.map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      data-testid={`dispatch-apprentice-${m.id}`}
                      disabled={actionsLocked || state.credits < m.costCredits}
                      onClick={() =>
                        runResult(dispatchApprenticeJointMission(state, m.id), 'victory')
                      }
                      className="min-h-[52px] rounded-xl border border-[#253142] bg-[#0D131B] p-3 text-left hover:border-[#E0A43E] disabled:opacity-45 space-y-1"
                    >
                      <div className="flex items-baseline justify-between gap-2">
                        <span className="text-xs font-bold text-white">{m.title}</span>
                        <span className="font-mono-tabular text-[11px] text-[#4EBA87] shrink-0">
                          +{m.rewardCredits.toLocaleString()} cr
                        </span>
                      </div>
                      <div className="font-mono-tabular text-[10px] text-[#7DD3FC]">
                        Outfit {m.costCredits} cr · +{m.readinessGain} Skill · +{m.meritGain} Merit ·{' '}
                        {m.loyaltyDelta >= 0 ? '+' : ''}
                        {m.loyaltyDelta} Loyalty
                      </div>
                    </button>
                  ))}
                </div>
              </>
            ) : (
              <div className="rounded-xl border border-[#253142] bg-[#0D131B] p-4 space-y-3">
                <div className="text-xs text-[#CBD5E1]">
                  {state.age < 22
                    ? 'You can sponsor and mentor your own Apprentice starting at Age 22 (900 cr).'
                    : 'Recruit a promising protégé (900 cr). Pick their specialty to begin joint missions and doctrine shaping.'}
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {(
                    [
                      { key: 'combat', label: 'Combat Disciple' },
                      { key: 'intellect', label: 'Tech Specialist' },
                      { key: 'charisma', label: 'Envoy Protégé' },
                      { key: 'forceLevel', label: 'Force Padawan' },
                    ] as Array<{ key: TrainableStatKey; label: string }>
                  ).map((opt) => {
                    const needsForce = opt.key === 'forceLevel' && !state.forceSensitive;
                    return (
                      <button
                        key={opt.key}
                        type="button"
                        data-testid={`recruit-apprentice-${opt.key}`}
                        disabled={locked || state.age < 22 || state.credits < 900 || needsForce}
                        onClick={() => runResult(recruitApprentice(state, opt.key), 'confirm')}
                        className="min-h-[44px] rounded-lg border border-[#38BDF8]/45 bg-[#0F2030] px-2.5 text-xs font-semibold text-[#93D5FF] hover:bg-[#163048] disabled:opacity-40 inline-flex items-center justify-center gap-1"
                      >
                        <UserPlus className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                        <span className="truncate">{opt.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        )}

        {/* 3. 4-Chapter Rival Nemesis Arcs */}
        {tab === 'rivals' && (
          <div className="space-y-3" data-testid="rival-arcs-panel">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs text-[#94A3B8]">
                Escalate feuds across four chapters — First Slight, Sabotage, Crossed Blades, and Final Reckoning or Truce.
              </span>
              <button
                type="button"
                data-testid="mr-scan-rival-btn"
                disabled={actionsLocked || state.age < 18}
                onClick={() => runResult(scanForRivalLead(state, catalog), 'crime')}
                className="min-h-[44px] px-3 rounded-lg border border-[#3B4B62] bg-[#16202C] text-xs font-semibold text-white hover:border-[#E0A43E] disabled:opacity-40 whitespace-nowrap shrink-0"
              >
                <Crosshair className="w-3.5 h-3.5 inline mr-1 text-[#E0A43E]" aria-hidden="true" />
                Track Sector Rival
              </button>
            </div>

            {activeRivals.length === 0 ? (
              <div className="rounded-xl border border-[#1E2937] bg-[#0D131B] p-4 text-xs text-[#94A3B8]">
                No active nemesis feuds right now. Track a rival above (Age 18+) or let career rivalries spark organically.
              </div>
            ) : (
              activeRivals.map((rival) => {
                const chapterDef = getRivalChapterDef(rival);
                return (
                  <article
                    key={rival.id}
                    data-testid={`rival-arc-${rival.id}`}
                    className="rounded-xl border border-[#4A252C] bg-[#150E12] p-3.5 space-y-3"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="text-sm font-bold text-white">
                          {rival.name} ·{' '}
                          <span className="text-[#F07171]">
                            Chapter {chapterDef.chapter}/4: {chapterDef.title}
                          </span>
                        </div>
                        <div className="font-mono-tabular text-[11px] text-[#94A3B8]">
                          {rival.title} · Threat {rival.threatLevel}/100 · Bounty{' '}
                          {rival.bountyAmount.toLocaleString()} cr
                        </div>
                      </div>
                    </div>

                    <p className="text-xs text-[#C7B3B7] leading-relaxed">
                      {rival.sabotageNote ?? chapterDef.summary}
                    </p>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                      <button
                        type="button"
                        data-testid={`rival-counter-${rival.id}`}
                        disabled={actionsLocked}
                        onClick={() =>
                          runResult(
                            executeRivalChapterStep(state, rival.id, 'counter_sabotage'),
                            'confirm'
                          )
                        }
                        className="min-h-[44px] rounded-lg border border-[#38BDF8]/45 bg-[#0F2030] px-2.5 text-xs font-semibold text-[#93D5FF] hover:bg-[#163048] disabled:opacity-40 inline-flex items-center justify-center gap-1.5"
                      >
                        <Shield className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                        <span>Counter-Intel</span>
                      </button>

                      <button
                        type="button"
                        data-testid={`rival-blades-${rival.id}`}
                        disabled={actionsLocked}
                        onClick={() =>
                          runResult(
                            executeRivalChapterStep(state, rival.id, 'cross_blades'),
                            'victory',
                            'hazard'
                          )
                        }
                        className="min-h-[44px] rounded-lg bg-[#B91C1C] px-2.5 text-xs font-bold text-white hover:bg-[#DC2626] disabled:opacity-40 inline-flex items-center justify-center gap-1.5"
                      >
                        <Sparkles className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                        <span>{chapterDef.chapter >= 3 ? 'Final Showdown' : 'Cross Blades'}</span>
                      </button>

                      <button
                        type="button"
                        data-testid={`rival-truce-${rival.id}`}
                        disabled={actionsLocked}
                        onClick={() =>
                          runResult(
                            executeRivalChapterStep(state, rival.id, 'broker_truce'),
                            'promote'
                          )
                        }
                        className="min-h-[44px] rounded-lg border border-[#4EBA87]/45 bg-[#0F2119] px-2.5 text-xs font-semibold text-[#A7F3D0] hover:border-[#4EBA87] disabled:opacity-40 inline-flex items-center justify-center gap-1.5"
                      >
                        <Handshake className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                        <span>Broker Truce</span>
                      </button>
                    </div>
                  </article>
                );
              })
            )}
          </div>
        )}
      </div>
    </CollapsibleSection>
  );
};
