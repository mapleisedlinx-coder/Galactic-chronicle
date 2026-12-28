import { actionCostLabel } from '../engine/actionCostLabel';
import { isOutOfActions } from '../engine/actionPoints';
import React, { useMemo, useState } from 'react';
import {
  Beer,
  Coins,
  Crosshair,
  Dices,
  Flame,
  Music,
  ShieldAlert,
  Sparkles,
  TrendingUp,
  Users,
  Wrench,
  Zap,
} from 'lucide-react';
import type { CharacterState } from '../engine/types';
import {
  CANTINA_REGULARS,
  SYNDICATE_RACKETS,
  UNDERWORLD_HUSTLES,
  computeRacketAnnualPayout,
  ensureUnderworldCantinaState,
  executeUnderworldHustle,
  getCantinaNightOutEncounter,
  getUnusedHotLeads,
  interactCantinaLife,
  openSyndicateRacket,
  operateSyndicateRacket,
  resolveCantinaNightOutChoice,
  upgradeSyndicateRacket,
} from '../engine/underworldRackets';
import { AGE_GATES } from '../engine/ageAndRoleGates';
import type { DatapadToneKind } from '../engine/sound';
import type { GameActionId } from './ActionLauncherGrid';
import { CollapsibleSection } from './CollapsibleSection';

interface RacketsAndCantinaSectionProps {
  state: CharacterState;
  onRunExpansion: (
    res: { state: CharacterState; success: boolean; message: string },
    winTone?: DatapadToneKind,
    failTone?: DatapadToneKind
  ) => void;
  onSelectAction?: (actionId: GameActionId) => void;
}

export const RacketsAndCantinaSection: React.FC<RacketsAndCantinaSectionProps> = ({
  state,
  onRunExpansion,
  onSelectAction,
}) => {
  const uc = useMemo(() => ensureUnderworldCantinaState(state), [state]);
  const [tab, setTab] = useState<'rackets' | 'cantina'>('cantina');

  const locked = !state.alive || Boolean(state.prison);
  const actionsLocked = locked || isOutOfActions(state);
  const cantinaDone = uc.lastCantinaYear === state.currentYear;
  const nightOutDone = uc.lastNightOutYear === state.currentYear;
  const hustleDone = uc.lastHustleYear === state.currentYear;
  const openRumors = uc.activeRumors.filter((r) => !r.claimed);
  const activeHotLeads = useMemo(() => getUnusedHotLeads(state), [state]);
  const nightEncounter = useMemo(() => getCantinaNightOutEncounter(state), [state]);

  const metaSummary =
    uc.rackets.length > 0
      ? `${uc.rackets.length} Racket${uc.rackets.length === 1 ? '' : 's'} · ${activeHotLeads.length} Hot Lead${activeHotLeads.length === 1 ? '' : 's'}`
      : `${activeHotLeads.length} Hot Lead${activeHotLeads.length === 1 ? '' : 's'} · ${openRumors.length} Rumor${openRumors.length === 1 ? '' : 's'}`;

  return (
    <CollapsibleSection
      id="life-rackets-cantina"
      sectionKey="self_rackets_cantina"
      defaultOpen={false}
      testId="rackets-cantina-section"
      title="Cantina Life & Underworld Rackets"
      subtitle="Interactive Cantina Nights Out, Hot Leads for Bounty & Sabacc, Underworld Side-Hustles, and Tier I–III rackets"
      meta={metaSummary}
      metaAccentClass="text-[#E0A43E]"
      icon={<Beer className="w-4 h-4 text-[#E0A43E]" aria-hidden="true" />}
      borderClass="border-[#332724]"
      bgClass="bg-[#12141A]"
    >
      <div className="p-4 sm:p-5 space-y-4">
        {/* Top Switcher + Quick Launchers */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div
            className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-[#0A0E14] border border-[#1E2937] flex-1"
            role="tablist"
            aria-label="Cantina and rackets views"
          >
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'cantina'}
              data-testid="uc-tab-cantina"
              onClick={() => setTab('cantina')}
              className={`min-h-[44px] px-3 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                tab === 'cantina'
                  ? 'bg-[#D98A2B] text-[#090B0E]'
                  : 'text-[#CBD5E1] hover:text-white'
              }`}
            >
              Cantina Floor ({openRumors.length + activeHotLeads.length})
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'rackets'}
              data-testid="uc-tab-rackets"
              onClick={() => setTab('rackets')}
              className={`min-h-[44px] px-3 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                tab === 'rackets'
                  ? 'bg-[#D98A2B] text-[#090B0E]'
                  : 'text-[#CBD5E1] hover:text-white'
              }`}
            >
              Hustles &amp; Rackets ({uc.rackets.length})
            </button>
          </div>

          {onSelectAction && (
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                data-testid="open-sabacc-from-cantina"
                disabled={locked}
                onClick={() => onSelectAction('cantina_sabacc')}
                className="min-h-[44px] px-3.5 rounded-lg border border-[#E0A43E]/55 bg-[#1E170D] text-xs font-bold text-[#F4D18C] hover:border-[#E0A43E] inline-flex items-center justify-center gap-1.5 whitespace-nowrap"
              >
                <Dices className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>Sabacc</span>
              </button>
              <button
                type="button"
                data-testid="open-bounty-from-cantina"
                disabled={locked}
                onClick={() => onSelectAction('bounty_hunt')}
                className="min-h-[44px] px-3.5 rounded-lg border border-[#38BDF8]/50 bg-[#0D1E2E] text-xs font-bold text-[#93D5FF] hover:border-[#38BDF8] inline-flex items-center justify-center gap-1.5 whitespace-nowrap"
              >
                <Crosshair className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>Bounties</span>
              </button>
            </div>
          )}
        </div>

        {/* Active Cantina Hot Leads Strip (cross-system tokens) */}
        {activeHotLeads.length > 0 && (
          <div
            data-testid="cantina-hot-leads-strip"
            className="rounded-xl border border-[#38BDF8]/40 bg-[#0A1826] p-3 space-y-2"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold text-[#93D5FF] inline-flex items-center gap-1.5">
                <Zap className="w-3.5 h-3.5 text-[#38BDF8]" aria-hidden="true" />
                Active Hot Leads ({activeHotLeads.length})
              </span>
              <span className="font-mono-tabular text-[10px] text-[#94A3B8]">
                Auto-applied on matching Bounty or Hustle
              </span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {activeHotLeads.slice(0, 4).map((lead) => (
                <div
                  key={lead.id}
                  className="rounded-lg border border-[#1E3A54] bg-[#0D1E2F] px-2.5 py-2 flex items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <div className="text-[11px] font-bold text-white truncate">
                      {lead.title} (+{lead.bonusPct}%)
                    </div>
                    <div className="text-[10px] text-[#94A3B8] leading-snug">{lead.summary}</div>
                  </div>
                  {lead.kind === 'bounty_intel' && onSelectAction ? (
                    <button
                      type="button"
                      onClick={() => onSelectAction('bounty_hunt')}
                      className="min-h-[44px] px-2.5 rounded-lg bg-[#38BDF8] text-[#04101B] text-[11px] font-bold whitespace-nowrap shrink-0"
                    >
                      Hunt
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setTab('rackets')}
                      className="min-h-[44px] px-2.5 rounded-lg border border-[#E0A43E]/50 bg-[#1F170C] text-[#F4D18C] text-[11px] font-bold whitespace-nowrap shrink-0"
                    >
                      Use
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        {/* 1. Cantina Floor: Night Out Encounter, Buy Round, Live Set, Active Rumors, Regulars */}
        {tab === 'cantina' && (
          <div className="space-y-4" data-testid="cantina-life-panel">
            {/* Interactive Tonight's Cantina Night Out Encounter */}
            {nightEncounter && (
              <div
                data-testid="cantina-night-out-card"
                className="rounded-xl border border-[#473822] bg-[#16120B] p-3.5 space-y-2.5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="font-mono-tabular text-[10px] uppercase tracking-wider text-[#E0A43E] font-bold">
                      Cantina Night Out · Interactive Vignette
                    </div>
                    <div className="text-sm font-bold text-white mt-0.5">{nightEncounter.title}</div>
                  </div>
                  <span className="font-mono-tabular text-[11px] text-[#94A3B8]">
                    {nightOutDone ? 'Resolved This Year' : '1× / Year'}
                  </span>
                </div>
                <p className="text-xs text-[#CBD5E1] leading-relaxed">{nightEncounter.subtitle}</p>
                <div className="grid grid-cols-1 gap-2">
                  {nightEncounter.choices.map((choice) => {
                    const cantAfford = state.credits < choice.costCredits;
                    return (
                      <button
                        key={choice.id}
                        type="button"
                        data-testid={`night-out-choice-${choice.id}`}
                        disabled={locked || nightOutDone || cantAfford}
                        onClick={() =>
                          onRunExpansion(
                            resolveCantinaNightOutChoice(state, nightEncounter.id, choice.id),
                            'confirm',
                            'alert'
                          )
                        }
                        className="min-h-[48px] w-full rounded-xl border border-[#3B3020] bg-[#1D170E] px-3 py-2.5 text-left hover:border-[#E0A43E] disabled:opacity-45 transition-colors space-y-0.5"
                      >
                        <div className="flex items-baseline justify-between gap-2">
                          <span className="text-xs font-bold text-white">{choice.label}</span>
                          {choice.costCredits > 0 && (
                            <span className="font-mono-tabular text-[11px] text-[#E0A43E] shrink-0">
                              {choice.costCredits} cr
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] text-[#94A3B8] leading-snug">{choice.hint}</div>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <button
                type="button"
                data-testid="cantina-buy-round-btn"
                disabled={locked || cantinaDone || state.credits < 180}
                onClick={() => onRunExpansion(interactCantinaLife(state, 'buy_round'), 'confirm')}
                className="min-h-[52px] rounded-xl border border-[#E0A43E]/45 bg-[#17130D] p-3 text-left hover:border-[#E0A43E] disabled:opacity-45 space-y-0.5"
              >
                <div className="flex items-baseline justify-between gap-2">
                  <span className="text-xs font-bold text-white inline-flex items-center gap-1.5">
                    <Beer className="w-3.5 h-3.5 text-[#E0A43E]" aria-hidden="true" />
                    Buy a Round for Spacers
                  </span>
                  <span className="font-mono-tabular text-[11px] text-[#E0A43E]">
                    {cantinaDone ? 'Visited' : '180 cr'}
                  </span>
                </div>
                <p className="text-[11px] text-[#94A3B8]">
                  Uncover a fresh planetary rumor lead · +5 Morale · +2 Charisma
                </p>
              </button>

              <button
                type="button"
                data-testid="cantina-stage-set-btn"
                disabled={locked || cantinaDone}
                onClick={() => onRunExpansion(interactCantinaLife(state, 'stage_set'), 'victory')}
                className="min-h-[52px] rounded-xl border border-[#38BDF8]/40 bg-[#0D1A26] p-3 text-left hover:border-[#38BDF8] disabled:opacity-45 space-y-0.5"
              >
                <div className="flex items-baseline justify-between gap-2">
                  <span className="text-xs font-bold text-white inline-flex items-center gap-1.5">
                    <Music className="w-3.5 h-3.5 text-[#7DD3FC]" aria-hidden="true" />
                    Play Twilight Stage Set
                  </span>
                  <span className="font-mono-tabular text-[11px] text-[#7DD3FC]">
                    Streak {uc.stageStreak}
                  </span>
                </div>
                <p className="text-[11px] text-[#94A3B8]">
                  Earn tip credits scaling with Charisma &amp; streak · +3 Charisma · +6 Morale
                </p>
              </button>
            </div>

            {/* Active Rumor Leads */}
            {openRumors.length > 0 && (
              <div className="space-y-2">
                <div className="text-xs font-bold text-[#ECEFF4]">Active Rumor Leads</div>
                <div className="grid grid-cols-1 gap-2">
                  {openRumors.map((lead) => (
                    <div
                      key={lead.id}
                      data-testid={`cantina-rumor-${lead.id}`}
                      className="rounded-xl border border-[#3C3222] bg-[#16130E] p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-[#F4D18C]">{lead.title}</div>
                        <p className="text-[11px] text-[#CBD5E1] mt-0.5 leading-snug">
                          {lead.summary}
                        </p>
                        <div className="font-mono-tabular text-[10px] text-[#4EBA87] mt-1">
                          +{lead.creditBonus.toLocaleString()} cr
                          {lead.heatDelta !== 0
                            ? ` · ${lead.heatDelta > 0 ? '+' : ''}${lead.heatDelta} Heat`
                            : ''}
                        </div>
                      </div>
                      <button
                        type="button"
                        data-testid={`claim-rumor-${lead.id}`}
                        disabled={locked}
                        onClick={() =>
                          onRunExpansion(
                            interactCantinaLife(state, 'claim_rumor', lead.id),
                            'credits'
                          )
                        }
                        className="min-h-[44px] px-3.5 rounded-lg bg-[#4EBA87] text-[#07120C] text-xs font-bold hover:bg-[#6EE7B7] disabled:opacity-40 whitespace-nowrap shrink-0"
                      >
                        Claim Lead
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Cantina Regulars Circle */}
            <div className="space-y-2">
              <div className="flex items-baseline justify-between gap-2">
                <span className="text-xs font-bold text-[#ECEFF4] inline-flex items-center gap-1.5">
                  <Users className="w-3.5 h-3.5 text-[#4EBA87]" aria-hidden="true" />
                  Cantina Regulars ({uc.bondedRegularIds.length}/{CANTINA_REGULARS.length})
                </span>
                <span className="font-mono-tabular text-[11px] text-[#94A3B8]">
                  Permanent passive perks
                </span>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                {CANTINA_REGULARS.map((reg) => {
                  const bonded = uc.bondedRegularIds.includes(reg.id);
                  return (
                    <button
                      key={reg.id}
                      type="button"
                      data-testid={`bond-regular-${reg.id}`}
                      disabled={locked || bonded || state.credits < reg.giftCost}
                      onClick={() =>
                        onRunExpansion(
                          interactCantinaLife(state, 'bond_regular', reg.id),
                          'confirm'
                        )
                      }
                      className={`min-h-[48px] rounded-xl border p-3 text-left transition-colors ${
                        bonded
                          ? 'border-[#4EBA87]/50 bg-[#0F2119] text-[#A7F3D0]'
                          : 'border-[#253142] bg-[#0D131B] text-[#CBD5E1] hover:border-[#E0A43E] disabled:opacity-45'
                      }`}
                    >
                      <div className="flex items-baseline justify-between gap-2">
                        <span className="text-xs font-bold text-white truncate">
                          {reg.name} · {reg.role}
                        </span>
                        <span className="font-mono-tabular text-[11px] text-[#E0A43E] shrink-0">
                          {bonded ? 'Bonded' : `${reg.giftCost} cr`}
                        </span>
                      </div>
                      <div className="text-[11px] text-[#94A3B8] mt-0.5 leading-snug">
                        {reg.perkSummary}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* 2. Underworld Side-Hustles & Syndicate Rackets */}
        {tab === 'rackets' && (
          <div className="space-y-4" data-testid="syndicate-rackets-panel">
            {state.age < AGE_GATES.ADULT_ROUTINES && (
              <div className="rounded-xl border border-[#3B301E] bg-[#17130D] p-3 text-xs text-[#F4D18C]">
                Underworld side-hustles &amp; syndicate rackets unlock at Age {AGE_GATES.ADULT_ROUTINES}+.
              </div>
            )}

            {/* Underworld Side-Hustles (1×/yr, synergizes with Hot Leads & awards Salvage Parts!) */}
            {UNDERWORLD_HUSTLES.length > 0 && (
              <div className="space-y-2" data-testid="underworld-hustles-panel">
                <div className="flex items-baseline justify-between gap-2">
                  <span className="text-xs font-bold text-[#ECEFF4] inline-flex items-center gap-1.5">
                    <Wrench className="w-3.5 h-3.5 text-[#E0A43E]" aria-hidden="true" />
                    Underworld Side-Hustles
                  </span>
                  <span className="font-mono-tabular text-[11px] text-[#94A3B8]">
                    {hustleDone ? 'Done This Year' : '1× / Year · No Action Cost'}
                  </span>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                  {UNDERWORLD_HUSTLES.map((hustle) => {
                    const hasSynergyLead = hustle.leadSynergyKind
                      ? activeHotLeads.some((l) => l.kind === hustle.leadSynergyKind)
                      : false;
                    const effectiveCost =
                      hustle.id === 'hustle_customs_scrub' && hasSynergyLead ? 0 : hustle.costCredits;
                    const disabled =
                      locked ||
                      hustleDone ||
                      state.age < AGE_GATES.ADULT_ROUTINES ||
                      state.credits < effectiveCost;
                    return (
                      <div
                        key={hustle.id}
                        className="rounded-xl border border-[#2A3342] bg-[#0D131C] p-3 flex flex-col justify-between gap-2"
                      >
                        <div>
                          <div className="flex items-baseline justify-between gap-2">
                            <span className="text-xs font-bold text-white">{hustle.name}</span>
                            <span className="font-mono-tabular text-[11px] text-[#4EBA87] shrink-0">
                              {hustle.basePayout > 0
                                ? `~${hustle.basePayout.toLocaleString()} cr`
                                : `${hustle.heatDelta} Heat`}
                            </span>
                          </div>
                          <p className="text-[11px] text-[#94A3B8] mt-0.5 leading-snug">
                            {hustle.subtitle}
                          </p>
                          <div className="font-mono-tabular text-[10px] text-[#CBD5E1] mt-1">
                            {actionCostLabel(state, 0, effectiveCost)}
                            {hustle.salvageParts > 0 ? ` · +${hustle.salvageParts} Salvage Part` : ''}
                            {hasSynergyLead ? ' · Uses your hot lead' : ''}
                          </div>
                        </div>
                        <button
                          type="button"
                          data-testid={`run-hustle-${hustle.id}`}
                          disabled={disabled}
                          onClick={() =>
                            onRunExpansion(
                              executeUnderworldHustle(state, hustle.id),
                              hustle.heatDelta < 0 ? 'confirm' : 'credits',
                              'alert'
                            )
                          }
                          className={`min-h-[44px] w-full rounded-lg px-3 text-xs font-bold transition-colors disabled:opacity-40 ${
                            hasSynergyLead
                              ? 'bg-[#38BDF8] text-[#04101B] hover:bg-[#7DD3FC]'
                              : 'border border-[#E0A43E]/55 bg-[#1F170C] text-[#F4D18C] hover:border-[#E0A43E]'
                          }`}
                        >
                          {hustleDone
                            ? 'Hustle Done'
                            : hasSynergyLead
                              ? 'Run With Hot Lead Bonus'
                              : `Run Hustle${effectiveCost > 0 ? ` (${effectiveCost} cr)` : ''}`}
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Active Rackets */}
            {uc.rackets.length > 0 && (
              <div className="space-y-2.5">
                <div className="flex items-baseline justify-between gap-2">
                  <span className="text-xs font-bold text-[#ECEFF4]">Operating Network</span>
                  <span className="font-mono-tabular text-[11px] text-[#4EBA87]">
                    Lifetime Revenue: {uc.totalRacketRevenue.toLocaleString()} cr
                  </span>
                </div>
                {uc.rackets.map((racket) => {
                  const def = SYNDICATE_RACKETS.find((d) => d.id === racket.racketId);
                  const payout = computeRacketAnnualPayout(racket, uc);
                  const upgradeCost =
                    racket.tier < 3 ? (def?.upgradeCosts[racket.tier as 1 | 2] ?? 0) : 0;
                  const busted = Boolean(
                    racket.bustedUntilYear && state.currentYear < racket.bustedUntilYear
                  );
                  const opDone = racket.lastOpYear === state.currentYear;
                  return (
                    <article
                      key={racket.id}
                      data-testid={`active-racket-${racket.racketId}`}
                      className="rounded-xl border border-[#47252C] bg-[#160F13] p-3.5 space-y-2.5"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div>
                          <div className="text-sm font-bold text-white">{racket.name}</div>
                          <div className="font-mono-tabular text-[11px] text-[#94A3B8]">
                            Tier {racket.tier}/3 · Est. {payout.income.toLocaleString()} cr/yr · Heat{' '}
                            <span
                              className={
                                racket.heatLevel >= 65 ? 'text-[#F07171] font-semibold' : 'text-[#E0A43E]'
                              }
                            >
                              {racket.heatLevel}%
                            </span>
                            {busted ? ` · Sealed until ${racket.bustedUntilYear}` : ''}
                          </div>
                        </div>
                        <span className="font-mono-tabular text-[11px] text-[#4EBA87]">
                          Earned {racket.totalEarned.toLocaleString()} cr
                        </span>
                      </div>

                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          data-testid={`skim-racket-${racket.racketId}`}
                          disabled={actionsLocked || opDone || busted}
                          onClick={() =>
                            onRunExpansion(
                              operateSyndicateRacket(state, racket.id, 'skim_profit'),
                              'credits',
                              'hazard'
                            )
                          }
                          className="min-h-[44px] px-3 rounded-lg bg-[#E0A43E] text-[#090B0E] text-xs font-bold hover:bg-[#EBBA61] disabled:opacity-40 inline-flex items-center gap-1.5"
                        >
                          <Coins className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                          <span>{opDone ? 'Op Done' : 'Skim Cut (1 Action)'}</span>
                        </button>

                        <button
                          type="button"
                          data-testid={`cool-racket-${racket.racketId}`}
                          disabled={locked || opDone || busted || state.credits < 350 * racket.tier}
                          onClick={() =>
                            onRunExpansion(
                              operateSyndicateRacket(state, racket.id, 'lay_low'),
                              'confirm'
                            )
                          }
                          className="min-h-[44px] px-3 rounded-lg border border-[#38BDF8]/45 bg-[#0F2030] text-xs font-semibold text-[#93D5FF] disabled:opacity-40 inline-flex items-center gap-1.5"
                        >
                          <ShieldAlert className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                          <span>Lay Low ({(350 * racket.tier).toLocaleString()} cr)</span>
                        </button>

                        {racket.tier < 3 && (
                          <button
                            type="button"
                            data-testid={`upgrade-racket-${racket.racketId}`}
                            disabled={locked || state.credits < upgradeCost}
                            onClick={() =>
                              onRunExpansion(upgradeSyndicateRacket(state, racket.id), 'promote')
                            }
                            className="min-h-[44px] px-3 rounded-lg border border-[#4EBA87]/50 bg-[#0F2119] text-xs font-semibold text-[#A7F3D0] disabled:opacity-40 inline-flex items-center gap-1.5"
                          >
                            <TrendingUp className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                            <span>Expand T{racket.tier + 1} ({upgradeCost.toLocaleString()} cr)</span>
                          </button>
                        )}
                      </div>
                    </article>
                  );
                })}
              </div>
            )}

            {/* Open New Racket Blueprints */}
            <div className="space-y-2">
              <div className="text-xs font-bold text-[#ECEFF4]">Establish New Planetary Racket</div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                {SYNDICATE_RACKETS.map((def) => {
                  const alreadyOpen = uc.rackets.some((r) => r.racketId === def.id);
                  const disabled =
                    locked ||
                    alreadyOpen ||
                    state.age < AGE_GATES.ADULT_ROUTINES ||
                    state.credits < def.setupCost;
                  return (
                    <div
                      key={def.id}
                      className="rounded-xl border border-[#253142] bg-[#0D131B] p-3 flex flex-col justify-between gap-2.5"
                    >
                      <div>
                        <div className="flex items-baseline justify-between gap-2">
                          <span className="text-xs font-bold text-white inline-flex items-center gap-1.5">
                            <Flame className="w-3.5 h-3.5 text-[#F07171]" aria-hidden="true" />
                            {def.name}
                          </span>
                          <span className="font-mono-tabular text-[11px] text-[#4EBA87] shrink-0">
                            ~{def.baseIncome.toLocaleString()} cr/yr
                          </span>
                        </div>
                        <p className="text-[11px] text-[#94A3B8] mt-0.5 leading-snug">
                          {def.description}
                        </p>
                        <div className="font-mono-tabular text-[10px] text-[#E0A43E] mt-1">
                          Base Heat +{def.baseHeat}/yr · Seed {def.setupCost.toLocaleString()} cr
                        </div>
                      </div>
                      <button
                        type="button"
                        data-testid={`open-racket-${def.id}`}
                        disabled={disabled}
                        onClick={() => onRunExpansion(openSyndicateRacket(state, def.id), 'crime')}
                        className="min-h-[44px] w-full rounded-lg border border-[#8A3642] bg-[#241218] px-3 text-xs font-bold text-[#FCA5A5] hover:bg-[#331820] disabled:opacity-40 inline-flex items-center justify-center gap-1.5"
                      >
                        <Sparkles className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                        <span>
                          {alreadyOpen ? 'Operating' : `Fund Racket (${def.setupCost.toLocaleString()} cr)`}
                        </span>
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}
      </div>
    </CollapsibleSection>
  );
};
