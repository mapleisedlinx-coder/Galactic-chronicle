import {quoteLivingCompanionQuest} from '../engine/livingCompanions';
import React, { useMemo, useState } from 'react';
import { Bot, HeartHandshake, MessageSquareQuote, ShieldCheck, UserMinus, UserPlus, X } from 'lucide-react';
import type { CharacterState } from '../engine/types';
import {
  bondWithLivingCompanion,
  dismissLivingCompanion,
  ensureLivingCompanionState,
  getAllLivingCompanions,
  getCompanionLoyaltyTier,
  getLivingCompanionBonuses,
  getLivingCompanionDef,
  pickCompanionBanter,
  recruitLivingCompanion,
  resolveLivingCompanionQuest,
} from '../engine/engine';
import { playDatapadTone } from '../engine/sound';
import { CompanionPortraitSvg } from './CommodityAndCompanionSvg';

interface LivingCompanionsViewProps {
  state: CharacterState;
  inline?: boolean;
  onCommitState: (nextState: CharacterState, toastMsg?: string) => void;
  onClose?: () => void;
  breadcrumbBar?: React.ReactNode;
}

export const LivingCompanionsView: React.FC<LivingCompanionsViewProps> = ({
  state,
  inline = false,
  onCommitState,
  onClose,
  breadcrumbBar,
}) => {
  const [tab, setTab] = useState<'quarters' | 'recruit'>('quarters');
  const [expandedQuestKey, setExpandedQuestKey] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const sys = useMemo(() => ensureLivingCompanionState(state), [state]);
  const bonuses = useMemo(() => getLivingCompanionBonuses(state), [state]);
  const banter = useMemo(() => pickCompanionBanter(state), [state]);
  const allDefs = useMemo(() => getAllLivingCompanions(), []);

  const recruitedIds = new Set(sys.roster.map((r) => r.companionId));
  const availableToRecruit = allDefs.filter((d) => !recruitedIds.has(d.id));

  const runAction = (res: { state: CharacterState; success: boolean; message: string }, tone: 'confirm' | 'tap') => {
    setFeedback(res.message);
    if (res.success) {
      playDatapadTone(tone);
      onCommitState(res.state, res.message);
    } else {
      playDatapadTone('alert');
    }
  };

  return (
    <div
      data-testid={inline ? 'living-companions-inline' : undefined}
      className={
        inline
          ? 'w-full flex flex-col rounded-2xl border border-[#243449] bg-[#0B111A] text-white overflow-hidden'
          : 'w-full max-w-3xl max-h-[92dvh] flex flex-col rounded-t-3xl sm:rounded-2xl border border-[#243449] bg-[#0B111A] text-white overflow-hidden'
      }
    >
      {!inline && (
        <div className="sm:hidden pt-2.5 pb-1 flex justify-center bg-[#0F1622]">
          <div className="w-10 h-1.5 rounded-full bg-[#334155]" aria-hidden="true" />
        </div>
      )}
      {breadcrumbBar}

      <header className="shrink-0 border-b border-[#1C2736] bg-[#0F1622] px-4 py-3.5 sm:px-5 flex items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="font-mono-tabular text-[11px] text-[#94A3B8] truncate">
            Crew {sys.roster.length}/4 · {state.credits.toLocaleString()} cr
            {bonuses.hasBloodOathShield ? ' · Blood-Oath Shield Active' : ''}
          </div>
          <h2 className="text-base sm:text-lg font-bold text-white truncate">
            Companions &amp; Shipboard Bonds
          </h2>
        </div>
        {!inline && onClose && (
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Companions"
            className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-lg border border-[#243449] bg-[#101824] text-[#94A3B8] hover:text-white shrink-0"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        )}
      </header>

        {/* Segmented Tabs */}
        <div className="shrink-0 border-b border-[#1C2736] bg-[#0D141F] px-4 py-2 flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              playDatapadTone('nav');
              setTab('quarters');
            }}
            className={`min-h-[44px] px-4 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors ${
              tab === 'quarters'
                ? 'bg-[#E0A43E] text-[#090D12] font-bold'
                : 'border border-[#243449] bg-[#101824] text-[#CBD5E1] hover:text-white'
            }`}
          >
            Active Crew ({sys.roster.length}/4)
          </button>
          <button
            type="button"
            onClick={() => {
              playDatapadTone('nav');
              setTab('recruit');
            }}
            className={`min-h-[44px] px-4 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors ${
              tab === 'recruit'
                ? 'bg-[#E0A43E] text-[#090D12] font-bold'
                : 'border border-[#243449] bg-[#101824] text-[#CBD5E1] hover:text-white'
            }`}
          >
            Recruit Specialists ({availableToRecruit.length})
          </button>
        </div>

        {/* Summary Strip */}
        <div className="shrink-0 border-b border-[#1A2433] bg-[#0D131D] px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs text-[#CBD5E1] font-mono-tabular">
          <span>
            Showdown Edge <strong className="text-[#E0A43E]">+{bonuses.showdownBonus}</strong> · Smuggling{' '}
            <strong className="text-[#6EE7B7]">+{bonuses.smugglingYieldBonusPct}%</strong> · Heat{' '}
            <strong className="text-[#7DD3FC]">-{bonuses.heatReduction}</strong>
          </span>
          <span className="text-[#94A3B8]">
            Annual Support +{bonuses.annualCreditBonus.toLocaleString()} cr/yr
          </span>
        </div>

        <div className={inline ? 'p-4 sm:p-5 space-y-4' : 'flex-1 overflow-y-auto p-4 sm:p-5 space-y-4'}>
          {feedback && (
            <div className="rounded-xl border border-[#2B4360] bg-[#101B2A] px-3.5 py-2.5 text-xs text-[#E6EDF5]">
              {feedback}
            </div>
          )}

          {banter && tab === 'quarters' && (
            <section className="rounded-xl border border-[#1E2C3E] bg-[#0F1622] p-4 space-y-1.5">
              <div className="flex items-center gap-2 text-xs text-[#E0A43E] font-semibold">
                <MessageSquareQuote className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>Shipboard Dispatch · {banter.companionName}</span>
              </div>
              <p className="text-sm text-[#E2E8F0] leading-relaxed italic">
                “{banter.line}”
              </p>
            </section>
          )}

          {tab === 'quarters' && (
            <div className="space-y-3">
              {sys.roster.length === 0 ? (
                <div className="rounded-xl border border-[#1E2C3E] bg-[#0F1622] p-5 text-center space-y-3">
                  <p className="text-sm text-[#CBD5E1]">
                    No companions aboard yet. Recruit droids and specialists to unlock loyalty quests, shipboard banter, and a life-saving Blood-Oath shield.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      playDatapadTone('nav');
                      setTab('recruit');
                    }}
                    className="min-h-[44px] px-4 rounded-xl bg-[#E0A43E] text-[#090D12] text-xs font-bold"
                  >
                    Browse Available Companions
                  </button>
                </div>
              ) : (
                sys.roster.map((member, memberIdx) => {
                  const def = getLivingCompanionDef(member.companionId);
                  if (!def) return null;
                  const tier = getCompanionLoyaltyTier(member.loyalty, member.bloodOathActive);
                  const quest1=quoteLivingCompanionQuest(state,def.id,1),quest2=quoteLivingCompanionQuest(state,def.id,2);
                  const stageOneReady=quest1.unlocked,stageTwoReady=quest2.unlocked;
                  const interactedThisYear = member.lastInteractionYear === state.currentYear;
                  const questKey1 = `${def.id}:1`;
                  const questKey2 = `${def.id}:2`;
                  const rosterGallery = sys.roster
                    .map((entry) => {
                      const d = getLivingCompanionDef(entry.companionId);
                      if (!d) return null;
                      return {
                        kind: 'svg' as const,
                        svgVariant: 'companion' as const,
                        id: d.id,
                        name: d.name,
                        role: d.archetype,
                        species: d.species,
                        title: d.name,
                        subtitle: `${d.archetype} · ${d.species} · Loyalty ${entry.loyalty}/100`,
                      };
                    })
                    .filter((x): x is NonNullable<typeof x> => x !== null);
                  const galleryIdx = Math.max(
                    0,
                    rosterGallery.findIndex((item) => item.id === def.id)
                  );

                  return (
                    <article
                      key={def.id}
                      className="rounded-xl border border-[#1E2C3E] bg-[#0F1622] p-4 space-y-3"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-start gap-3 min-w-0">
                          <CompanionPortraitSvg
                            id={def.id}
                            name={def.name}
                            role={def.archetype}
                            species={def.species}
                            size={52}
                            lightboxTitle={def.name}
                            lightboxSubtitle={`${def.archetype} · ${def.species}`}
                            lightboxGallery={rosterGallery}
                            lightboxIndex={galleryIdx >= 0 ? galleryIdx : memberIdx}
                          />
                          <div className="min-w-0">
                            <div className="text-xs text-[#94A3B8]">
                              {def.archetype} · {def.species}
                              {def.isDroid ? ' · Heirloom Droid' : ''}
                              {member.inheritedFromGeneration
                                ? ` · Served Gen ${member.inheritedFromGeneration}`
                                : ''}
                            </div>
                            <h3 className="text-sm sm:text-base font-bold text-white truncate">
                              {def.name}
                            </h3>
                            <div className="text-xs text-[#CBD5E1] mt-0.5">{def.perkLabel}</div>
                          </div>
                        </div>
                        <div className="text-right shrink-0">
                          <div className={`text-xs font-semibold ${tier.toneClass}`}>{tier.label}</div>
                          <div className="font-mono-tabular text-xs text-[#94A3B8]">
                            Loyalty {member.loyalty}/100
                          </div>
                        </div>
                      </div>

                      {/* Clean Loyalty Progress Track */}
                      <div className="h-1.5 w-full rounded-full bg-[#172130] overflow-hidden">
                        <div
                          className="h-full bg-[#E0A43E] transition-all"
                          style={{ width: `${Math.max(4, Math.min(100, Math.round((member.loyalty + 100) / 2)))}%` }}
                        />
                      </div>

                      {member.bloodOathActive && (
                        <div className="flex items-center gap-2 text-xs text-[#6EE7B7]">
                          <ShieldCheck className="w-4 h-4 shrink-0" aria-hidden="true" />
                          <span>
                            {member.bloodOathUsed
                              ? 'Blood-Oath honored — already saved your life once this generation.'
                              : 'Blood-Oath Active — will intercept one lethal non-aging blow to keep you alive.'}
                          </span>
                        </div>
                      )}

                      <div className="flex flex-wrap items-center gap-2 pt-1">
                        <button
                          type="button"
                          disabled={interactedThisYear || !state.alive}
                          onClick={() =>
                            runAction(bondWithLivingCompanion(state, def.id), 'confirm')
                          }
                          className="min-h-[44px] px-3.5 rounded-lg border border-[#2C425E] bg-[#132033] text-xs font-semibold text-white hover:border-[#E0A43E] disabled:opacity-45 inline-flex items-center gap-1.5"
                        >
                          <HeartHandshake className="w-3.5 h-3.5 text-[#E0A43E]" aria-hidden="true" />
                          <span>{interactedThisYear ? 'Briefed This Year' : 'Shipboard Briefing'}</span>
                        </button>

                        {stageOneReady && (
                          <button
                            type="button"
                            onClick={() =>
                              setExpandedQuestKey(expandedQuestKey === questKey1 ? null : questKey1)
                            }
                            className="min-h-[44px] px-3.5 rounded-lg bg-[#E0A43E] text-[#090D12] text-xs font-bold"
                          >
                            {quest1.ready?'Quest I: ':'Review Quest I: '}{def.stageOneQuest.title}
                          </button>
                        )}

                        {stageTwoReady && (
                          <button
                            type="button"
                            onClick={() =>
                              setExpandedQuestKey(expandedQuestKey === questKey2 ? null : questKey2)
                            }
                            className="min-h-[44px] px-3.5 rounded-lg bg-[#38BDF8] text-[#090D12] text-xs font-bold"
                          >
                            {quest2.ready?'Blood-Oath Quest: ':'Review Blood-Oath Quest: '}{def.stageTwoQuest.title}
                          </button>
                        )}

                        {!member.stageOneCompleted && member.loyalty < 40 && (
                          <span className="text-xs text-[#8FA0B5]">
                            Reach Loyalty 40 to unlock Quest I
                          </span>
                        )}
                        {member.stageOneCompleted && !member.stageTwoCompleted && member.loyalty < 70 && (
                          <span className="text-xs text-[#8FA0B5]">
                            Reach Loyalty 70 to unlock Blood-Oath Quest
                          </span>
                        )}

                        <button
                          type="button"
                          onClick={() => runAction(dismissLivingCompanion(state, def.id), 'tap')}
                          className="min-h-[44px] px-3 rounded-lg border border-[#3B2630] bg-[#191117] text-xs text-[#FCA5A5] hover:border-[#DC2626] ml-auto inline-flex items-center gap-1"
                        >
                          <UserMinus className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Dismiss</span>
                        </button>
                      </div>

                      {/* Stage I Quest Drawer */}
                      {expandedQuestKey === questKey1 && stageOneReady && (
                        <div className="pt-3 border-t border-[#1D2B3D] space-y-2.5">
                          <div className="text-xs font-bold text-[#E0A43E]">
                            Personal Quest I · {def.stageOneQuest.title}
                          </div>
                          <p className="text-xs text-[#CBD5E1] leading-relaxed">
                            {def.stageOneQuest.prompt}
                          </p>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                            {quest1.choices.map((ch) => (
                              <button
                                key={ch.id}
                                type="button"
                                disabled={!ch.affordable}
                                onClick={() => {
                                  setExpandedQuestKey(null);
                                  runAction(
                                    resolveLivingCompanionQuest(state, def.id, 1, ch.id),
                                    'confirm'
                                  );
                                }}
                                className="min-h-[44px] text-left rounded-lg border border-[#2C425E] bg-[#111C2C] hover:border-[#E0A43E] p-3 transition-colors disabled:opacity-40"
                              >
                                <div className="text-xs font-semibold text-white">{ch.label}</div>
                                <div className="font-mono-tabular text-[11px] text-[#94A3B8] mt-1">
                                  Loyalty {ch.loyaltyDelta >= 0 ? `+${ch.loyaltyDelta}` : ch.loyaltyDelta} ·{' '}
                                  {ch.creditsDelta >= 0
                                    ? `+${ch.creditsDelta.toLocaleString()}`
                                    : ch.creditsDelta.toLocaleString()}{' '}
                                  cr
                                </div>
                              </button>
                            ))}
                          </div>
                        </div>
                      )}

                      {/* Stage II Blood-Oath Quest Drawer */}
                      {expandedQuestKey === questKey2 && stageTwoReady && (
                        <div className="pt-3 border-t border-[#1D2B3D] space-y-2.5">
                          <div className="text-xs font-bold text-[#7DD3FC]">
                            Blood-Oath Quest · {def.stageTwoQuest.title}
                          </div>
                          <p className="text-xs text-[#CBD5E1] leading-relaxed">
                            {def.stageTwoQuest.prompt}
                          </p>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                            {quest2.choices.map((ch) => (
                              <button
                                key={ch.id}
                                type="button"
                                disabled={!ch.affordable}
                                onClick={() => {
                                  setExpandedQuestKey(null);
                                  runAction(
                                    resolveLivingCompanionQuest(state, def.id, 2, ch.id),
                                    'confirm'
                                  );
                                }}
                                className="min-h-[44px] text-left rounded-lg border border-[#2C425E] bg-[#111C2C] hover:border-[#38BDF8] p-3 transition-colors disabled:opacity-40"
                              >
                                <div className="text-xs font-semibold text-white">{ch.label}</div>
                                <div className="font-mono-tabular text-[11px] text-[#94A3B8] mt-1">
                                  Loyalty {ch.loyaltyDelta >= 0 ? `+${ch.loyaltyDelta}` : ch.loyaltyDelta} ·{' '}
                                  {ch.creditsDelta >= 0
                                    ? `+${ch.creditsDelta.toLocaleString()}`
                                    : ch.creditsDelta.toLocaleString()}{' '}
                                  cr
                                </div>
                              </button>
                            ))}
                          </div>
                        </div>
                      )}
                    </article>
                  );
                })
              )}
            </div>
          )}

          {tab === 'recruit' && (
            <div className="space-y-3">
              {availableToRecruit.length === 0 ? (
                <div className="rounded-xl border border-[#1E2C3E] bg-[#0F1622] p-5 text-center text-sm text-[#CBD5E1]">
                  Every available Star Wars companion has already been recruited!
                </div>
              ) : (
                availableToRecruit.map((def, defIdx) => {
                  const former = sys.departed?.entries.find(r => r.companionId === def.id);
                  const cooldown = former?.lastRecruitYear === state.currentYear;
                  const canAfford = !cooldown && state.credits >= def.hireCost && sys.roster.length < 4 && state.age >= 14;
                  const recruitGallery = availableToRecruit.map((d) => ({
                    kind: 'svg' as const,
                    svgVariant: 'companion' as const,
                    id: d.id,
                    name: d.name,
                    role: d.archetype,
                    species: d.species,
                    title: d.name,
                    subtitle: `${d.archetype} · ${d.species} · ${d.hireCost.toLocaleString()} cr`,
                  }));
                  return (
                    <article
                      key={def.id}
                      className="rounded-xl border border-[#1E2C3E] bg-[#0F1622] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div className="flex items-start gap-3 min-w-0">
                        <CompanionPortraitSvg
                          id={def.id}
                          name={def.name}
                          role={def.archetype}
                          species={def.species}
                          size={52}
                          lightboxTitle={def.name}
                          lightboxSubtitle={`${def.archetype} · ${def.species}`}
                          lightboxGallery={recruitGallery}
                          lightboxIndex={defIdx}
                        />
                        <div className="space-y-1 min-w-0">
                          <div className="text-xs text-[#94A3B8] flex items-center gap-1.5">
                            {def.isDroid && <Bot className="w-3.5 h-3.5 text-[#7DD3FC] shrink-0" aria-hidden="true" />}
                            <span>
                              {def.archetype} · {def.species}
                              {def.isDroid ? ' · Persists Across Generations' : ''}
                            </span>
                          </div>
                          <h3 className="text-sm sm:text-base font-bold text-white">{def.name}</h3>
                          <p className="text-xs text-[#CBD5E1] leading-relaxed italic">
                            “{def.greeting}”
                          </p>
                          <div className="text-xs text-[#E0A43E] font-medium">
                            {def.perkLabel} · +{def.annualCreditBonus.toLocaleString()} cr/yr
                          </div>
                        </div>
                      </div>
                      <button
                        type="button"
                        disabled={!canAfford || !state.alive}
                        onClick={() => runAction(recruitLivingCompanion(state, def.id), 'confirm')}
                        className="min-h-[44px] px-4 rounded-xl bg-[#E0A43E] text-[#090D12] text-xs font-bold whitespace-nowrap shrink-0 disabled:opacity-40 inline-flex items-center justify-center gap-1.5"
                      >
                        <UserPlus className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>{cooldown ? 'Available next year' : `${former ? 'Rehire' : 'Recruit'} (${def.hireCost.toLocaleString()} cr)`}</span>
                      </button>
                    </article>
                  );
                })
              )}
            </div>
          )}
        </div>
      </div>
  );
};

interface LivingCompanionsModalProps {
  open: boolean;
  state: CharacterState;
  onCommitState: (nextState: CharacterState, toastMsg?: string) => void;
  onClose: () => void;
  breadcrumbBar?: React.ReactNode;
}

export const LivingCompanionsModal: React.FC<LivingCompanionsModalProps> = ({
  open,
  state,
  onCommitState,
  onClose,
  breadcrumbBar,
}) => {
  if (!open) return null;
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Shipboard Companions & Droid Bonds"
      data-testid="living-companions-modal"
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#04070C]/85 sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <LivingCompanionsView
        state={state}
        onCommitState={onCommitState}
        onClose={onClose}
        breadcrumbBar={breadcrumbBar}
      />
    </div>
  );
};
