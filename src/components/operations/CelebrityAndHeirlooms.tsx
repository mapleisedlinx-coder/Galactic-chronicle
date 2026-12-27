import { isOutOfActions } from '../../engine/actionPoints';
import React from 'react';
import { Radio, Shield, Sparkles, Star } from 'lucide-react';
import type { CelebritySponsorshipId, CelebrityVentureId, CharacterState } from '../../engine/types';
import {
  CELEBRITY_SPONSORSHIPS_CATALOG,
  ensureCelebrityState,
  performCelebrityVenture,
  signCelebritySponsorship,
} from '../../engine/engine';
import { CollapsibleSection } from '../CollapsibleSection';
import { commitSystemAction } from './commit';
import type { Systems2To7CommitFn } from './commit';

// ============================================================================
// LIFE TAB SECTION: #6 GALACTIC CELEBRITY, SPORTS & HEIRLOOM VAULT SUMMARY
// ============================================================================

interface LifeCelebrityAndHeirloomProps {
  state: CharacterState;
  open: boolean;
  onToggle: () => void;
  onCommitState?: Systems2To7CommitFn;
}

export const LifeCelebrityAndHeirloomSection: React.FC<LifeCelebrityAndHeirloomProps> = React.memo(
  ({ state, open, onToggle, onCommitState }) => {
    const celeb = ensureCelebrityState(state);
    const activeSponsor = celeb.activeSponsorshipId
      ? CELEBRITY_SPONSORSHIPS_CATALOG.find((s) => s.id === celeb.activeSponsorshipId)
      : null;

    const locked = !state.alive || Boolean(state.prison);
    const noActions = isOutOfActions(state);
    const ventureUsed = celeb.lastVentureYear === state.currentYear;

    const ventures: Array<{
      id: CelebrityVentureId;
      title: string;
      detail: string;
      cost: number;
    }> = [
      {
        id: 'holodrama_role',
        title: 'Star in Core-World Holodrama',
        detail: 'Charisma · +12 Fame · +65k Followers · Up to 5,400+ cr',
        cost: 800,
      },
      {
        id: 'huttball_match',
        title: 'Nar Shaddaa Huttball Match',
        detail: 'Combat · +14 Fame · -6 Health · Up to 7,200+ cr',
        cost: 500,
      },
      {
        id: 'shockboxing_bout',
        title: 'Galactic Shockboxing Bout',
        detail: 'Combat · +15 Fame · -9 Health · Up to 9,500+ cr',
        cost: 500,
      },
      {
        id: 'coruscant_gala',
        title: 'Host Coruscant Opera Gala',
        detail: 'Charisma · +18 Fame · +110k Followers · Prestige Boost',
        cost: 4500,
      },
    ];

    const physicalRacer = state.racingState?.ownedRacer ?? null;
    const physicalFleet = state.fleetCommand ?? null;
    const physicalRelics = state.archaeology?.ownedRelics ?? [];
    const physicalHeirloomCount =
      (physicalRacer ? 1 : 0) + (physicalFleet ? 1 : 0) + physicalRelics.length;

    return (
      <CollapsibleSection
        testId="life-celebrity-fame-section"
        title="HoloNet Fame & Heirlooms"
        subtitle="Build galactic stardom, sign corporate endorsements, and track physical heirlooms passed to your heir"
        meta={`Fame ${celeb.fame}/100 · ${celeb.holoNetFollowers.toLocaleString()} Followers`}
        metaAccentClass={celeb.fame >= 40 ? 'text-[#E0A43E]' : 'text-[#94A3B8]'}
        icon={<Star className="w-5 h-5 text-[#E0A43E]" aria-hidden="true" />}
        open={open}
        onToggle={onToggle}
      >
        <div className="p-4 sm:p-5 space-y-5">
          {/* Celebrity Profile Readout */}
          <div className="rounded-xl border border-[#2C3A4F] bg-[#0D131B] p-4 space-y-2.5">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <div>
                <div className="font-display text-lg font-bold text-white tracking-wide">
                  {celeb.specialty}
                </div>
                <div className="text-xs text-[#94A3B8]">
                  {celeb.productionsCompleted}{' '}
                  {celeb.productionsCompleted === 1 ? 'Production' : 'Productions'} ·{' '}
                  {celeb.sportsVictories}{' '}
                  {celeb.sportsVictories === 1 ? 'League Win' : 'League Wins'} ·{' '}
                  {celeb.galasHosted} {celeb.galasHosted === 1 ? 'Gala' : 'Galas'}
                </div>
              </div>
              <div className="font-mono-tabular text-xs text-[#4EBA87]">
                {activeSponsor
                  ? `${activeSponsor.brandName} (+${activeSponsor.annualPayout.toLocaleString()} cr/yr)`
                  : 'No Active Endorsement'}
              </div>
            </div>

            <div className="space-y-1">
              <div className="flex items-center justify-between text-xs font-mono-tabular">
                <span className="text-[#94A3B8] uppercase">Galactic Fame</span>
                <span className="text-[#E0A43E] font-semibold">{celeb.fame} / 100</span>
              </div>
              <div className="h-2 w-full rounded-full bg-[#17212E] overflow-hidden">
                <div
                  className="h-full bg-[#E0A43E] transition-all"
                  style={{ width: `${celeb.fame}%` }}
                />
              </div>
            </div>
          </div>

          {/* Public Ventures */}
          <div className="space-y-2">
            <div className="text-xs font-mono-tabular uppercase text-[#94A3B8] flex items-center gap-1.5">
              <Radio className="w-3.5 h-3.5 text-[#7DD3FC]" aria-hidden="true" />
              <span>HoloNet Ventures &amp; Pro Leagues (1/yr)</span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {ventures.map((v) => {
                const disabled =
                  locked || noActions || ventureUsed || state.age < 16 || state.credits < v.cost;
                return (
                  <div
                    key={v.id}
                    className="rounded-xl border border-[#223042] bg-[#0D131B] p-3.5 flex flex-col justify-between gap-2.5"
                  >
                    <div className="space-y-1">
                      <div className="text-sm font-semibold text-white">{v.title}</div>
                      <div className="text-xs text-[#8FA0B5]">{v.detail}</div>
                    </div>
                    <button
                      type="button"
                      disabled={disabled}
                      onClick={() =>
                        commitSystemAction(
                          onCommitState,
                          performCelebrityVenture(state, v.id),
                          'victory'
                        )
                      }
                      className={`min-h-[44px] w-full rounded-lg px-3 text-xs font-semibold whitespace-nowrap ${
                        disabled
                          ? 'border border-[#253142] bg-[#141C26] text-[#64748B] cursor-not-allowed'
                          : 'bg-[#E0A43E] text-[#0B0F14] hover:bg-[#EBBA61]'
                      }`}
                    >
                      {ventureUsed
                        ? 'Headlined This Year'
                        : state.age < 16
                          ? 'Requires Age 16+'
                          : `Headline (${v.cost.toLocaleString()} cr)`}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Corporate Endorsements */}
          <div className="space-y-2">
            <div className="text-xs font-mono-tabular uppercase text-[#94A3B8] flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-[#E0A43E]" aria-hidden="true" />
              <span>Annual Corporate Sponsorships</span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {CELEBRITY_SPONSORSHIPS_CATALOG.map((sp) => {
                const isActive = celeb.activeSponsorshipId === sp.id;
                const fameLocked = celeb.fame < sp.minFame;
                const ageLocked = state.age < 16;
                const disabled = locked || isActive || fameLocked || ageLocked;
                return (
                  <div
                    key={sp.id}
                    className={`rounded-xl border p-3.5 flex flex-col justify-between gap-2.5 ${
                      isActive
                        ? 'border-[#4EBA87]/60 bg-[#10201A]'
                        : 'border-[#223042] bg-[#0D131B]'
                    }`}
                  >
                    <div className="space-y-1">
                      <div className="flex items-start justify-between gap-2">
                        <div className="text-sm font-semibold text-white">{sp.brandName}</div>
                        <span className="font-mono-tabular text-[11px] text-[#4EBA87] shrink-0">
                          +{sp.annualPayout.toLocaleString()} cr/yr
                        </span>
                      </div>
                      <p className="text-xs text-[#8FA0B5] leading-snug">{sp.flavor}</p>
                      <div className="font-mono-tabular text-[11px] text-[#94A3B8]">
                        Requires Age 16+ · Fame {sp.minFame}+
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={disabled}
                      onClick={() =>
                        commitSystemAction(
                          onCommitState,
                          signCelebritySponsorship(state, sp.id as CelebritySponsorshipId),
                          'victory'
                        )
                      }
                      className={`min-h-[44px] w-full rounded-lg px-3 text-xs font-semibold whitespace-nowrap ${
                        isActive
                          ? 'border border-[#275442] bg-[#122B22] text-[#4EBA87] cursor-default'
                          : disabled
                            ? 'border border-[#253142] bg-[#141C26] text-[#64748B] cursor-not-allowed'
                            : 'bg-[#4EA8DE] text-[#0B0F14] hover:bg-[#7DD3FC]'
                      }`}
                    >
                      {isActive
                        ? 'Active Contract'
                        : ageLocked
                          ? 'Requires Age 16+'
                          : fameLocked
                            ? `Need Fame ${sp.minFame}+`
                            : 'Sign Endorsement'}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Physical Dynasty Heirloom Vault Summary */}
          <div className="rounded-xl border border-[#2C3A4F] bg-[#0B1018] p-4 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-xs font-mono-tabular uppercase text-[#7DD3FC] inline-flex items-center gap-1.5">
                <Shield className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Physical Dynasty Heirloom Vault ({physicalHeirloomCount})</span>
              </div>
              <span className="text-[11px] text-[#7B8BA0]">
                Only physical ships, racers &amp; relics transfer to heirs
              </span>
            </div>

            {physicalHeirloomCount === 0 ? (
              <p className="text-xs text-[#8FA0B5]">
                No physical racers, commissioned fleet hulls, or excavated Unknown Regions relics stored yet. Fame, Guild ranks, and secret aliases stay with the current generation.
              </p>
            ) : (
              <div className="divide-y divide-[#1C2634] text-xs">
                {physicalRacer && (
                  <div className="py-2 flex flex-wrap items-center justify-between gap-2">
                    <span className="text-white font-semibold">
                      Racer: {physicalRacer.name}
                    </span>
                    <span className="font-mono-tabular text-[#94A3B8]">
                      Eng Mk{physicalRacer.engineLevel} · Cool Mk{physicalRacer.coolingLevel} ·
                      Steer Mk{physicalRacer.steeringLevel}
                      {physicalRacer.inheritedFromGeneration
                        ? ` · Gen ${physicalRacer.inheritedFromGeneration}`
                        : ''}
                    </span>
                  </div>
                )}
                {physicalFleet && (
                  <div className="py-2 flex flex-wrap items-center justify-between gap-2">
                    <span className="text-white font-semibold">
                      Hull: {physicalFleet.callsign} ({physicalFleet.hullName})
                    </span>
                    <span className="font-mono-tabular text-[#7DD3FC]">
                      Refit Mk{physicalFleet.upgradeLevel}
                      {physicalFleet.inheritedFromGeneration
                        ? ` · Gen ${physicalFleet.inheritedFromGeneration}`
                        : ''}
                    </span>
                  </div>
                )}
                {physicalRelics.map((r) => (
                  <div
                    key={r.id}
                    className="py-2 flex flex-wrap items-center justify-between gap-2"
                  >
                    <span className="text-white font-semibold">Relic: {r.name}</span>
                    <span className="font-mono-tabular text-[#E0A43E]">
                      {r.originCulture} · +{r.statBonus} {r.statKey}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </CollapsibleSection>
    );
  }
);
