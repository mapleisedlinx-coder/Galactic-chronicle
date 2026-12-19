import React, { useEffect, useMemo, useState } from 'react';
import { Home, Lock, ShieldCheck, UserMinus, UserPlus, Users, X } from 'lucide-react';
import type { CharacterState } from '../engine/types';
import { checkCrewActionAccess } from '../engine/ageAndRoleGates';
import { SheetGrabHandle } from './UnifiedSheetModal';
import {
  activateStrongholdSafeHouse,
  dismissCompanion,
  ensureGalacticExpansionState,
  EXPANSION_CATALOG,
  getCrewPassiveBonuses,
  performCrewAction,
  recruitCompanion,
} from '../engine/galacticExpansion';
import {
  advanceCompanionLoyaltyMission,
  ensureSagaExpansionState,
  getLoyaltyArcForCompanion,
  performEverydayLifeMilestone,
  SAGA_EXPANSION_CATALOG,
} from '../engine/sagaExpansionEngine';
import { playDatapadTone } from '../engine/sound';
import { CompanionPortraitSvg } from './CommodityAndCompanionSvg';

interface CrewAndStrongholdModalProps {
  open: boolean;
  state: CharacterState;
  onCommitState: (nextState: CharacterState, toastMsg?: string) => void;
  onClose: () => void;
  breadcrumbBar?: React.ReactNode;
}

export const CrewAndStrongholdModal: React.FC<CrewAndStrongholdModalProps> = ({
  open,
  state,
  onCommitState,
  onClose,
  breadcrumbBar,
}) => {
  const [subTab, setSubTab] = useState<'roster' | 'loyalty' | 'recruit' | 'safehouse'>('roster');
  const [notice, setNotice] = useState<string | null>(null);

  const exp = useMemo(() => ensureGalacticExpansionState(state), [state]);
  const saga = useMemo(() => ensureSagaExpansionState(state), [state]);
  const passives = useMemo(() => getCrewPassiveBonuses(state), [state]);
  const crewGate = useMemo(() => checkCrewActionAccess(state), [state]);

  useEffect(() => {
    if (!open) {
      setNotice(null);
    }
  }, [open, state.id]);

  if (!open) return null;

  const recruitedIds = new Set(exp.crew.map((c) => c.id));
  const availableRecruits = EXPANSION_CATALOG.companionRoster.filter(
    (c) => !recruitedIds.has(c.id)
  );

  const handleRecruit = (id: string) => {
    const res = recruitCompanion(state, id);
    setNotice(res.message);
    if (res.success) {
      playDatapadTone('victory');
      onCommitState(res.state, res.message);
      setSubTab('roster');
    } else {
      playDatapadTone('alert');
    }
  };

  const handleCrewAction = (companionId: string, actionId: string) => {
    const res = performCrewAction(state, companionId, actionId);
    setNotice(res.message);
    if (res.success) {
      playDatapadTone('confirm');
      onCommitState(res.state, res.message);
    } else {
      playDatapadTone('alert');
    }
  };

  const handleDismiss = (companionId: string) => {
    const res = dismissCompanion(state, companionId);
    setNotice(res.message);
    if (res.success) {
      playDatapadTone('nav');
      onCommitState(res.state, res.message);
    }
  };

  const handleSafeHouse = () => {
    const res = activateStrongholdSafeHouse(state);
    setNotice(res.message);
    if (res.success) {
      playDatapadTone('victory');
      onCommitState(res.state, res.message);
    } else {
      playDatapadTone('alert');
    }
  };

  const hasStronghold = Boolean(state.stronghold);
  const safeHouseCost = hasStronghold ? 400 : 1100;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Crew Roster and Stronghold Safe-House"
      data-testid="crew-stronghold-modal"
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#04070C]/90 sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="datapad-sheet-card w-full max-w-3xl max-h-[92dvh] flex flex-col rounded-t-3xl sm:rounded-2xl border border-[#243449] bg-[#0B111A] text-white overflow-hidden pb-safe-bottom">
        <SheetGrabHandle className="bg-[#0F1622]" onDismiss={onClose} />
        {breadcrumbBar}
        {/* Header */}
        <header className="shrink-0 border-b border-[#1C2736] bg-[#0F1622] px-4 py-3.5 sm:px-5 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="font-mono-tabular text-[11px] text-[#94A3B8]">
              Everyday Galactic Life · {exp.crew.length}/4 Crew · {state.credits.toLocaleString()} cr
            </div>
            <h2 className="text-base sm:text-lg font-semibold text-white truncate">
              Companions, Loyalty &amp; Safe-House
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Crew and Safe-House"
            className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-lg border border-[#243449] bg-[#101824] text-[#94A3B8] hover:text-white"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </header>

        {/* Sub-tab switcher */}
        <div className="shrink-0 px-4 pt-3 sm:px-5 flex items-center gap-1.5 border-b border-[#182230] pb-3 overflow-x-auto">
          {[
            { id: 'roster' as const, label: `Active Crew (${exp.crew.length})` },
            { id: 'loyalty' as const, label: 'Loyalty Quests & Outings' },
            { id: 'recruit' as const, label: `Recruit (${availableRecruits.length})` },
            { id: 'safehouse' as const, label: 'Stronghold Cover' },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              data-testid={`crew-tab-${tab.id}`}
              onClick={() => {
                playDatapadTone('nav');
                setSubTab(tab.id);
              }}
              className={`min-h-[40px] px-3 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors ${
                subTab === tab.id
                  ? 'bg-[#E0A43E] text-[#0B0F14]'
                  : 'border border-[#233246] bg-[#101824] text-[#9FB0C3] hover:text-white'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Body */}
        <div className="flex-1 min-h-0 max-h-[calc(92dvh-8.5rem)] overflow-y-auto overscroll-y-contain touch-pan-y px-4 py-4 sm:px-5 space-y-4">
          {notice && (
            <div className="rounded-lg border border-[#2B435E] bg-[#101C2B] px-3.5 py-2.5 text-xs text-[#CBD5E1]">
              {notice}
            </div>
          )}

          {!crewGate.allowed && (
            <div
              data-testid="crew-locked-banner"
              className="rounded-lg border border-[#7F2929] bg-[#211116] px-3.5 py-2.5 text-xs text-[#FCA5A5] flex items-start gap-2"
            >
              <Lock className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
              <span>{crewGate.reason}</span>
            </div>
          )}

          {/* Live Passive Crew Bonus Strip */}
          <div className="rounded-xl border border-[#1E2C3E] bg-[#0F1622] px-3.5 py-2.5 font-mono-tabular text-[11px] text-[#94A3B8] flex flex-wrap items-center gap-x-4 gap-y-1">
            <span className="font-semibold text-white">Active Crew Synergy:</span>
            <span>
              Attack <strong className="text-[#86EFAC]">+{passives.combatAttackPct}%</strong>
            </span>
            <span>
              Defense <strong className="text-[#7DD3FC]">+{passives.combatDefensePct}%</strong>
            </span>
            <span>
              Duel Focus <strong className="text-[#C4B5FD]">+{passives.duelFocusPct}%</strong>
            </span>
            <span>
              Bounty <strong className="text-[#FDBA74]">+{passives.bountyPowerPct}%</strong>
            </span>
            <span>
              Convoy <strong className="text-[#E0A43E]">+{passives.convoySafetyPct}%</strong>
            </span>
            <span>
              Espionage <strong className="text-[#99F6E4]">+{passives.espionageEdgePct}%</strong>
            </span>
          </div>

          {subTab === 'roster' && (
            <div className="space-y-3">
              {exp.crew.length === 0 ? (
                <div className="rounded-xl border border-[#1E2C3E] bg-[#101824] p-6 text-center space-y-3">
                  <Users className="w-7 h-7 text-[#4EA8DE] mx-auto" aria-hidden="true" />
                  <div className="text-sm font-semibold text-white">No Companions Aboard Yet</div>
                  <p className="text-xs text-[#94A3B8] max-w-md mx-auto">
                    Recruit droids, co-pilots, Mandalorian bodyguards, or Force-sensitive scouts to unlock loyalty reactions and passive bonuses across combat, convoys, and bounties.
                  </p>
                  <button
                    type="button"
                    onClick={() => setSubTab('recruit')}
                    className="min-h-[44px] px-4 rounded-lg bg-[#E0A43E] text-[#0B0F14] text-xs font-bold"
                  >
                    Browse Companions
                  </button>
                </div>
              ) : (
                exp.crew.map((member, memberIdx) => {
                  const crewGallery = exp.crew.map((m) => ({
                    kind: 'svg' as const,
                    svgVariant: 'companion' as const,
                    id: m.id,
                    name: m.name,
                    role: m.role,
                    species: m.species,
                    title: m.name,
                    subtitle: `${m.role} · ${m.species} · Loyalty ${m.loyalty}/100`,
                  }));
                  return (
                  <div
                    key={member.id}
                    data-testid={`crew-member-${member.id}`}
                    className="rounded-xl border border-[#1E2C3E] bg-[#101824] p-4 space-y-3"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="flex items-center gap-3 min-w-0">
                        <CompanionPortraitSvg
                          id={member.id}
                          name={member.name}
                          role={member.role}
                          species={member.species}
                          size={48}
                          lightboxTitle={member.name}
                          lightboxSubtitle={`${member.role} · ${member.species} · Loyalty ${member.loyalty}/100`}
                          lightboxGallery={crewGallery}
                          lightboxIndex={memberIdx}
                          className="shrink-0"
                        />
                        <div className="min-w-0">
                          <div className="text-sm font-semibold text-white truncate">{member.name}</div>
                          <div className="font-mono-tabular text-[11px] text-[#94A3B8]">
                            {member.role} · {member.species} · Outlook: {member.alignment}
                          </div>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleDismiss(member.id)}
                        className="min-h-[36px] px-2.5 rounded-lg border border-[#3B2630] bg-[#1F1218] text-[11px] text-[#FCA5A5] hover:bg-[#2B1720] inline-flex items-center gap-1"
                      >
                        <UserMinus className="w-3.5 h-3.5" aria-hidden="true" />
                        Dismiss
                      </button>
                    </div>

                    {/* Loyalty bar */}
                    <div className="space-y-1">
                      <div className="flex items-center justify-between font-mono-tabular text-[11px]">
                        <span className="text-[#86EFAC]">{member.bonusLabel}</span>
                        <span className="text-[#E0A43E] font-semibold">
                          Loyalty {member.loyalty}/100
                        </span>
                      </div>
                      <div className="h-2 w-full rounded-full bg-[#1B2534] overflow-hidden">
                        <div
                          className={`h-full transition-all duration-200 ${
                            member.loyalty >= 75
                              ? 'bg-[#4EBA87]'
                              : member.loyalty >= 40
                                ? 'bg-[#E0A43E]'
                                : 'bg-[#F87171]'
                          }`}
                          style={{ width: `${member.loyalty}%` }}
                        />
                      </div>
                    </div>

                    <p className="text-xs italic text-[#B2C0D0]">&ldquo;{member.lastReaction}&rdquo;</p>

                    {/* Crew interaction buttons */}
                    <div className="flex flex-wrap gap-2 pt-1 border-t border-[#1A2534]">
                      {member.interactedThisYear ? (
                        <div className="font-mono-tabular text-[11px] text-[#86EFAC] py-1">
                          Already bonded with {member.name} this year — advance a year to bond again.
                        </div>
                      ) : (
                        EXPANSION_CATALOG.crewActions.map((act) => (
                          <button
                            key={act.id}
                            type="button"
                            data-testid={`crew-action-${member.id}-${act.id}`}
                            disabled={!crewGate.allowed || state.credits < act.cost}
                            onClick={() => handleCrewAction(member.id, act.id)}
                            className="min-h-[40px] px-3 rounded-lg border border-[#243449] bg-[#0D1420] hover:border-[#E0A43E] text-xs font-medium text-[#CBD5E1] hover:text-white disabled:opacity-45 disabled:cursor-not-allowed transition-colors"
                          >
                            {act.label} ({act.cost} cr · +{act.loyaltyGain}% Loyalty)
                          </button>
                        ))
                      )}
                    </div>
                  </div>
                  );
                })
              )}
            </div>
          )}

          {subTab === 'recruit' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {availableRecruits.map((cand, candIdx) => {
                const canAfford =
                  crewGate.allowed && state.credits >= cand.hireCost && exp.crew.length < 4;
                const recruitGallery = availableRecruits.map((c) => ({
                  kind: 'svg' as const,
                  svgVariant: 'companion' as const,
                  id: c.id,
                  name: c.name,
                  role: c.role,
                  species: c.species,
                  title: c.name,
                  subtitle: `${c.role} · ${c.species} · ${c.hireCost.toLocaleString()} cr`,
                }));
                return (
                  <div
                    key={cand.id}
                    className="rounded-xl border border-[#1E2C3E] bg-[#101824] p-4 flex flex-col justify-between gap-3"
                  >
                    <div className="space-y-2">
                      <div className="flex items-start gap-3">
                        <CompanionPortraitSvg
                          id={cand.id}
                          name={cand.name}
                          role={cand.role}
                          species={cand.species}
                          size={46}
                          lightboxTitle={cand.name}
                          lightboxSubtitle={`${cand.role} · ${cand.species} · ${cand.hireCost.toLocaleString()} cr`}
                          lightboxGallery={recruitGallery}
                          lightboxIndex={candIdx}
                          className="shrink-0 mt-0.5"
                        />
                        <div className="min-w-0 flex-1 space-y-1">
                          <div className="flex items-baseline justify-between gap-2">
                            <h3 className="text-sm font-semibold text-white truncate">{cand.name}</h3>
                            <span className="font-mono-tabular text-xs font-semibold text-[#E0A43E] shrink-0">
                              {cand.hireCost.toLocaleString()} cr
                            </span>
                          </div>
                          <div className="font-mono-tabular text-[11px] text-[#94A3B8]">
                            {cand.role} · {cand.species} · {cand.alignment}
                          </div>
                        </div>
                      </div>
                      <p className="text-xs text-[#CBD5E1] leading-relaxed">{cand.bio}</p>
                      <div className="font-mono-tabular text-[11px] text-[#86EFAC]">
                        {cand.bonusLabel}
                      </div>
                    </div>

                    <button
                      type="button"
                      data-testid={`recruit-btn-${cand.id}`}
                      disabled={!canAfford}
                      onClick={() => handleRecruit(cand.id)}
                      className={`min-h-[44px] w-full rounded-lg text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-colors ${
                        canAfford
                          ? 'bg-[#E0A43E] text-[#0B0F14] hover:bg-[#EBBA61]'
                          : 'bg-[#192330] text-[#64748B] cursor-not-allowed'
                      }`}
                    >
                      {crewGate.allowed ? (
                        <UserPlus className="w-4 h-4" aria-hidden="true" />
                      ) : (
                        <Lock className="w-4 h-4" aria-hidden="true" />
                      )}
                      {!crewGate.allowed
                        ? `Requires Age ${crewGate.minAge ?? 16}+`
                        : exp.crew.length >= 4
                          ? 'Crew Full (4/4)'
                          : state.credits < cand.hireCost
                            ? `Need ${cand.hireCost.toLocaleString()} cr`
                            : `Recruit ${cand.name.split(' ')[0]}`}
                    </button>
                  </div>
                );
              })}
            </div>
          )}

          {subTab === 'safehouse' && (
            <div className="rounded-xl border border-[#1E2C3E] bg-[#101824] p-4 space-y-4">
              <div className="flex items-start justify-between gap-3">
                <div className="space-y-1">
                  <div className="inline-flex items-center gap-2 text-sm font-semibold text-white">
                    <Home className="w-4 h-4 text-[#E0A43E]" aria-hidden="true" />
                    <span>
                      {state.stronghold
                        ? `${state.stronghold.name || 'Personal Stronghold'} Safe-House`
                        : 'Outer Rim Covert Safe-House'}
                    </span>
                  </div>
                  <p className="text-xs text-[#9FB0C3] leading-relaxed">
                    {state.stronghold
                      ? 'Your stronghold shields your ship transponder and conceals crew operations from Imperial, Republic, and Bounty Guild sweeps (-32 Galactic Heat).'
                      : 'You do not yet own a permanent Stronghold (available under Empire → Gear), so you can lease a temporary Outer Rim covert bunker to scrub heat (-18 Galactic Heat).'}
                  </p>
                </div>
                <div className="font-mono-tabular text-right shrink-0">
                  <div className="text-[11px] text-[#94A3B8]">Galactic Heat</div>
                  <div
                    className={`text-lg font-bold ${
                      (state.galactic_heat ?? 0) >= 50 ? 'text-[#F87171]' : 'text-[#86EFAC]'
                    }`}
                  >
                    {state.galactic_heat ?? 0}%
                  </div>
                </div>
              </div>

              <button
                type="button"
                data-testid="activate-safehouse-btn"
                disabled={
                  !crewGate.allowed ||
                  exp.strongholdSafeHouseActive ||
                  state.credits < safeHouseCost
                }
                onClick={handleSafeHouse}
                className={`min-h-[46px] w-full rounded-xl text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-2 transition-colors ${
                  crewGate.allowed &&
                  !exp.strongholdSafeHouseActive &&
                  state.credits >= safeHouseCost
                    ? 'bg-[#4EBA87] text-[#07150F] hover:bg-[#5FD09B]'
                    : 'bg-[#192330] text-[#64748B] cursor-not-allowed'
                }`}
              >
                <ShieldCheck className="w-4 h-4" aria-hidden="true" />
                {!crewGate.allowed
                  ? `Locked · Requires Age ${crewGate.minAge ?? 16}+`
                  : exp.strongholdSafeHouseActive
                    ? 'Safe-House Cover Already Active This Year'
                    : `Lay Low & Scrub Transponders (${safeHouseCost.toLocaleString()} cr · ${hasStronghold ? '-32' : '-18'} Heat)`}
              </button>
            </div>
          )}

          {subTab === 'loyalty' && (
            <div data-testid="crew-loyalty-quests-panel" className="space-y-4">
              <div className="space-y-2.5">
                <h3 className="text-xs font-bold uppercase tracking-wider text-[#E0A43E]">
                  3-Stage Companion Loyalty Arcs (Unlock Sworn Ally Combat &amp; Heist Perks)
                </h3>
                {exp.crew.length === 0 ? (
                  <div className="rounded-xl border border-[#1E2C3E] bg-[#101824] p-4 text-xs text-[#94A3B8]">
                    Recruit a companion first to begin their 3-stage Loyalty Quest and unlock Sworn Ally XCOM/Space RTS/Heist synergies.
                  </div>
                ) : (
                  exp.crew.map((member, memberIdx) => {
                    const arc = getLoyaltyArcForCompanion(member.id);
                    const prog = saga.loyaltyProgress[member.id] ?? {
                      companionId: member.id,
                      stageCompleted: 0,
                      swornAlly: false,
                      swornPerkId: null,
                      swornPerkLabel: null,
                      lastMissionYear: null,
                    };
                    const nextStage = arc.stages[prog.stageCompleted];
                    const playedThisYear = prog.lastMissionYear === state.currentYear;
                    const loyaltyGallery = exp.crew.map((m) => ({
                      kind: 'svg' as const,
                      svgVariant: 'companion' as const,
                      id: m.id,
                      name: m.name,
                      role: m.role,
                      species: m.species,
                      title: m.name,
                      subtitle: `${m.role} · ${getLoyaltyArcForCompanion(m.id).arcTitle}`,
                    }));
                    return (
                      <div
                        key={member.id}
                        className={`rounded-xl border p-4 space-y-2.5 ${
                          prog.swornAlly
                            ? 'border-[#10B981]/60 bg-[#0D201A]'
                            : 'border-[#243449] bg-[#101824]'
                        }`}
                      >
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div className="flex items-center gap-3 min-w-0">
                            <CompanionPortraitSvg
                              id={member.id}
                              name={member.name}
                              role={member.role}
                              species={member.species}
                              size={42}
                              lightboxTitle={member.name}
                              lightboxSubtitle={`${member.role} · ${arc.arcTitle}`}
                              lightboxGallery={loyaltyGallery}
                              lightboxIndex={memberIdx}
                              className="shrink-0"
                            />
                            <div className="min-w-0">
                              <div className="font-mono-tabular text-[11px] text-[#7DD3FC]">
                                {member.name} · {arc.arcTitle}
                              </div>
                              <div className="text-sm font-bold text-white">
                                {prog.swornAlly
                                  ? 'SWORN ALLY — LOYALTY MAXED'
                                  : `Stage ${prog.stageCompleted + 1}/3: ${nextStage?.title ?? ''}`}
                              </div>
                            </div>
                          </div>
                          <span className="font-mono-tabular text-xs font-bold text-[#E0A43E]">
                            {prog.stageCompleted}/3 Complete
                          </span>
                        </div>

                        {prog.swornAlly ? (
                          <div className="text-xs text-[#86EFAC] font-medium">
                            Active Synergy: {arc.swornPerkLabel}
                          </div>
                        ) : nextStage ? (
                          <>
                            <p className="text-xs text-[#CBD5E1] leading-relaxed">
                              {nextStage.briefing}
                            </p>
                            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                              <span className="font-mono-tabular text-[11px] text-[#94A3B8]">
                                Check: {nextStage.stat.toUpperCase()} {nextStage.threshold}+ · Reward +{nextStage.rewardCredits.toLocaleString()} cr
                              </span>
                              <button
                                type="button"
                                data-testid={`run-loyalty-${member.id}`}
                                disabled={playedThisYear}
                                onClick={() => {
                                  const res = advanceCompanionLoyaltyMission(state, member.id);
                                  setNotice(res.message);
                                  playDatapadTone(res.success ? 'victory' : 'alert');
                                  if (res.success) onCommitState(res.state, res.message);
                                }}
                                className="min-h-[44px] px-4 rounded-lg bg-[#E0A43E] text-[#090D12] text-xs font-bold disabled:opacity-45 hover:bg-[#EBBA61]"
                              >
                                {playedThisYear
                                  ? 'Next Stage Unlocks Next Year'
                                  : `Run Stage ${nextStage.stage}${nextStage.costCredits > 0 ? ` (${nextStage.costCredits} cr)` : ''}`}
                              </button>
                            </div>
                          </>
                        ) : null}
                      </div>
                    );
                  })
                )}
              </div>

              <div className="space-y-2.5 pt-2 border-t border-[#1A2534]">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-[#86EFAC]">
                    Everyday Life &amp; Relationship Outings (1 per year)
                  </h3>
                  {saga.lastLifeMilestoneYear === state.currentYear && (
                    <span className="font-mono-tabular text-[11px] text-[#94A3B8]">Done this year</span>
                  )}
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {SAGA_EXPANSION_CATALOG.everydayLifeMilestones.map((m) => (
                    <div
                      key={m.id}
                      className="rounded-xl border border-[#1E2C3E] bg-[#0F1724] p-3 flex flex-col justify-between gap-2"
                    >
                      <div>
                        <div className="text-xs font-bold text-white">{m.title}</div>
                        <p className="text-[11px] text-[#94A3B8] mt-0.5">{m.summary}</p>
                      </div>
                      <button
                        type="button"
                        disabled={
                          saga.lastLifeMilestoneYear === state.currentYear ||
                          state.credits < m.costCredits
                        }
                        onClick={() => {
                          const res = performEverydayLifeMilestone(state, m.id);
                          setNotice(res.message);
                          playDatapadTone(res.success ? 'confirm' : 'alert');
                          if (res.success) onCommitState(res.state, res.message);
                        }}
                        className="min-h-[42px] w-full rounded-lg border border-[#4EBA87]/60 bg-[#0D211A] text-[#86EFAC] text-xs font-semibold disabled:opacity-40 hover:bg-[#133227]"
                      >
                        {state.credits < m.costCredits
                          ? `Need ${m.costCredits.toLocaleString()} cr`
                          : `Host Outing (${m.costCredits.toLocaleString()} cr)`}
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
