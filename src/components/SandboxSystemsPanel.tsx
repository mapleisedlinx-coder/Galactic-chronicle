import React, { useMemo, useState } from 'react';
import {
  Building2,
  Cpu,
  GraduationCap,
  Package,
  Rocket,
  Shield,
  Sparkles,
  Swords,
  Users,
  Wrench,
} from 'lucide-react';
import type {
  CharacterState,
  GameCatalog,
  LoadoutSlotType,
  TrainableStatKey,
} from '../engine/types';
import {
  buyLoadoutItem,
  buyTradeCargo,
  dismissMaster,
  ensureLoadoutState,
  ensureMentorshipState,
  ensureTradeManifest,
  equipLoadoutItem,
  establishStronghold,
  getEffectiveShipStats,
  getEraAccurateMasterCandidates,
  getLoadoutCapModifiers,
  getLoadoutCheckBonuses,
  getMaxCargoCapacity,
  getPlanetCommodityQuotes,
  getStrongholdAnnualEconomy,
  getUsedCargoSpace,
  installStarshipUpgrade,
  LOADOUT_CATALOG,
  mentorApprentice,
  recruitApprentice,
  seekMaster,
  sellTradeCargo,
  STARSHIP_UPGRADES,
  STRONGHOLD_TEMPLATES,
  STRONGHOLD_WINGS,
  TRADE_COMMODITIES,
  trainWithMaster,
  upgradeStrongholdWing,
} from '../engine/sandboxFeatures';
import { getCurrentPlanet } from '../engine/engine';
import type { DatapadToneKind } from '../engine/sound';
import { CollapsibleSection } from './CollapsibleSection';
import { ShipModuleAndGearSvg } from './StarshipBlueprintSvg';

export type SandboxSectionId = 'lineage' | 'trade' | 'stronghold' | 'loadout';

interface SandboxSystemsPanelProps {
  state: CharacterState;
  catalog: GameCatalog;
  actionsLocked: boolean;
  isSectionVisible: (id: SandboxSectionId) => boolean;
  isSectionOpen: (id: SandboxSectionId) => boolean;
  toggleSection: (id: SandboxSectionId) => void;
  runExpansion: (
    res: { state: CharacterState; success: boolean; message: string },
    winTone?: DatapadToneKind,
    failTone?: DatapadToneKind
  ) => void;
}

const STAT_LABEL: Record<TrainableStatKey, string> = {
  intellect: 'Intellect',
  combat: 'Combat',
  charisma: 'Charisma',
  forceLevel: 'Force',
};

const SLOT_META: Record<LoadoutSlotType, { label: string; short: string }> = {
  weapon_relic: { label: 'Weapon / Relic', short: 'Weapon' },
  armor_chassis: { label: 'Armor / Regalia', short: 'Armor' },
  cyber_implant: { label: 'Cybernetic Implant', short: 'Cybernetics' },
  kyber_crystal: { label: 'Kyber Focus Crystal', short: 'Kyber' },
};

const TREND_LABEL: Record<'surplus' | 'steady' | 'shortage' | 'blockade_boom', { text: string; cls: string }> = {
  surplus: { text: 'Surplus (Low)', cls: 'text-[#4EBA87]' },
  steady: { text: 'Steady', cls: 'text-[#94A3B8]' },
  shortage: { text: 'Shortage (High)', cls: 'text-[#E0A43E]' },
  blockade_boom: { text: 'Blockade Surge', cls: 'text-[#F87171]' },
};

export const SandboxSystemsPanel: React.FC<SandboxSystemsPanelProps> = React.memo(
  ({
    state,
    catalog,
    actionsLocked,
    isSectionVisible,
    isSectionOpen,
    toggleSection,
    runExpansion,
  }) => {
    const [loadoutFilter, setLoadoutFilter] = useState<'all' | LoadoutSlotType>('all');
    const [apprenticeSpec, setApprenticeSpec] = useState<TrainableStatKey>('combat');

    const mentorship = useMemo(() => ensureMentorshipState(state), [state]);
    const manifest = useMemo(() => ensureTradeManifest(state), [state]);
    const loadout = useMemo(() => ensureLoadoutState(state), [state]);

    const currentPlanet = getCurrentPlanet(state, catalog);
    const maxCargo = useMemo(() => getMaxCargoCapacity(state, catalog), [state, catalog]);
    const usedCargo = useMemo(() => getUsedCargoSpace(state), [state]);
    const quotes = useMemo(
      () => getPlanetCommodityQuotes(state, state.currentPlanetId, catalog),
      [state, catalog]
    );
    const strongholdEcon = useMemo(() => getStrongholdAnnualEconomy(state), [state]);
    const checkBonuses = useMemo(() => getLoadoutCheckBonuses(state), [state]);
    const capModifiers = useMemo(() => getLoadoutCapModifiers(state), [state]);
    const masterCandidates = useMemo(
      () => getEraAccurateMasterCandidates(state.eraId),
      [state.eraId]
    );

    const ownedShips = useMemo(
      () =>
        (state.ownedStarshipIds ?? [])
          .map((id) => catalog.starships.find((s) => s.id === id))
          .filter((s): s is NonNullable<typeof s> => Boolean(s)),
      [state.ownedStarshipIds, catalog.starships]
    );

    const filteredLoadoutItems = useMemo(
      () =>
        LOADOUT_CATALOG.filter((item) =>
          loadoutFilter === 'all' ? true : item.slot === loadoutFilter
        ),
      [loadoutFilter]
    );

    const equippedCount = Object.values(loadout.equippedBySlot).filter(Boolean).length;
    const activeSiegeOnPlanet = (state.activeSieges ?? []).find(
      (s) => s.planetId === state.currentPlanetId
    );
    const noSpendLock = !state.alive || Boolean(state.prison);

    const effectiveApprenticeSpec: TrainableStatKey =
      apprenticeSpec === 'forceLevel' && !state.forceSensitive ? 'combat' : apprenticeSpec;

    return (
      <>
        {/* 1. Master & Apprentice Lineage */}
        {isSectionVisible('lineage') && (
          <CollapsibleSection
            testId="life-lineage-section"
            title="Master & Apprentice Lineage"
            subtitle="Train under a legendary Master to shatter stat ceilings (+6 Cap), or mentor an Apprentice"
            meta={
              mentorship.activeMaster
                ? `Master Bond ${mentorship.activeMaster.bond}/100`
                : mentorship.apprentice?.status === 'training'
                  ? `Apprentice Skill ${mentorship.apprentice.skill}/100`
                  : `${mentorship.completedMasterIds.length}/${masterCandidates.length} Breakthroughs`
            }
            metaAccentClass="text-[#38BDF8]"
            icon={<GraduationCap className="w-5 h-5 text-[#38BDF8]" aria-hidden="true" />}
            open={isSectionOpen('lineage')}
            onToggle={() => toggleSection('lineage')}
          >
            <div className="p-4 sm:p-5 space-y-5">
              {/* Active Master Card */}
              <div className="space-y-3">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <h4 className="font-mono-tabular text-xs font-semibold uppercase tracking-wider text-[#E0A43E]">
                    Personal Master Mentorship
                  </h4>
                  <span className="font-mono-tabular text-xs text-[#94A3B8]">
                    Breakthroughs Earned: {mentorship.completedMasterIds.length}/{masterCandidates.length}
                  </span>
                </div>

                {mentorship.activeMaster ? (
                  <div
                    data-testid="active-master-card"
                    className="rounded-xl border border-[#2C3A4F] bg-[#0D141E] p-4 space-y-3"
                  >
                    <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2">
                      <div>
                        <div className="text-sm font-bold text-white">
                          {mentorship.activeMaster.name}
                        </div>
                        <div className="font-mono-tabular text-xs text-[#94A3B8]">
                          {mentorship.activeMaster.title} · {mentorship.activeMaster.species} · Focus:{' '}
                          <span className="text-[#38BDF8]">
                            {STAT_LABEL[mentorship.activeMaster.specialty]}
                          </span>
                        </div>
                      </div>
                      <span className="font-mono-tabular text-xs font-semibold text-[#E0A43E]">
                        {mentorship.activeMaster.breakthroughUnlocked
                          ? `+${mentorship.activeMaster.capBonusGranted} Cap Unlocked`
                          : `Bond ${mentorship.activeMaster.bond}/80 to Breakthrough`}
                      </span>
                    </div>

                    <div className="space-y-1">
                      <div className="h-2 w-full rounded-full bg-[#192330] overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all duration-300 ${
                            mentorship.activeMaster.breakthroughUnlocked
                              ? 'bg-[#4EBA87]'
                              : 'bg-[#38BDF8]'
                          }`}
                          style={{ width: `${Math.min(100, mentorship.activeMaster.bond)}%` }}
                        />
                      </div>
                      <div className="font-mono-tabular text-[11px] text-[#7B8BA0]">
                        {mentorship.activeMaster.trainedYears} yrs together · Reach 80 Bond to permanently expand your{' '}
                        {STAT_LABEL[mentorship.activeMaster.specialty]} stat ceiling by +6.
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        data-testid="train-with-master-btn"
                        disabled={actionsLocked}
                        onClick={() => runExpansion(trainWithMaster(state), 'victory')}
                        className="min-h-[42px] px-4 rounded-lg bg-[#E0A43E] text-xs font-bold text-[#0B0F14] hover:bg-[#EBBA61] disabled:bg-[#192330] disabled:text-[#64748B] disabled:cursor-not-allowed"
                      >
                        Train with Master (1 Action · +22 Bond)
                      </button>
                      <button
                        type="button"
                        data-testid="dismiss-master-btn"
                        disabled={noSpendLock}
                        onClick={() => runExpansion(dismissMaster(state), 'nav')}
                        className="min-h-[42px] px-3.5 rounded-lg border border-[#2C3A4F] bg-[#141D29] text-xs font-semibold text-[#CBD5E1] hover:border-[#F87171] hover:text-white disabled:opacity-45"
                      >
                        Conclude Mentorship
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                    {masterCandidates.map((cand) => {
                      const completed = mentorship.completedMasterIds.includes(cand.id);
                      const forceLocked = Boolean(cand.requiresForceSensitive && !state.forceSensitive);
                      const ageLocked = state.age < cand.minAge;
                      const creditLocked = state.credits < cand.tuitionCost;
                      const disabled = noSpendLock || completed || forceLocked || ageLocked || creditLocked;

                      return (
                        <div
                          key={cand.id}
                          data-testid={`master-candidate-${cand.id}`}
                          className="rounded-xl border border-[#233042] bg-[#0D131B] p-3.5 flex flex-col justify-between gap-2.5"
                        >
                          <div className="space-y-1">
                            <div className="flex items-baseline justify-between gap-2">
                              <span className="text-sm font-bold text-white">{cand.name}</span>
                              <span className="font-mono-tabular text-xs font-semibold text-[#E0A43E] shrink-0">
                                {cand.tuitionCost.toLocaleString()} cr
                              </span>
                            </div>
                            <div className="font-mono-tabular text-[11px] text-[#7DD3FC]">
                              {cand.title} · +{cand.capBreakthrough} {STAT_LABEL[cand.specialty]} Cap
                            </div>
                            <p className="text-xs text-[#94A3B8] leading-relaxed">{cand.loreNote}</p>
                          </div>

                          <button
                            type="button"
                            disabled={disabled}
                            onClick={() => runExpansion(seekMaster(state, cand.id), 'confirm')}
                            className={`min-h-[40px] rounded-lg text-xs font-bold transition-colors ${
                              completed
                                ? 'border border-[#275442] bg-[#11241C] text-[#4EBA87]'
                                : disabled
                                  ? 'bg-[#151D27] text-[#5B6B7F] cursor-not-allowed'
                                  : 'bg-[#E0A43E] text-[#0B0F14] hover:bg-[#EBBA61]'
                            }`}
                          >
                            {completed
                              ? 'Breakthrough Completed'
                              : forceLocked
                                ? 'Requires Force Sensitivity'
                                : ageLocked
                                  ? `Requires Age ${cand.minAge}+`
                                  : creditLocked
                                    ? `Need ${cand.tuitionCost.toLocaleString()} cr`
                                    : 'Pledge as Student'}
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Apprentice / Padawan Section */}
              <div className="border-t border-[#1E2937] pt-4 space-y-3">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <h4 className="font-mono-tabular text-xs font-semibold uppercase tracking-wider text-[#4EA8DE] inline-flex items-center gap-1.5">
                    <Users className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span>Apprentice / Padawan Mentorship</span>
                  </h4>
                  <span className="font-mono-tabular text-[11px] text-[#94A3B8]">
                    Graduates at 90 Skill &amp; 45+ Loyalty · Turns Rival at ≤18 Loyalty
                  </span>
                </div>

                {mentorship.apprentice && mentorship.apprentice.status === 'training' ? (
                  <div
                    data-testid="active-apprentice-card"
                    className="rounded-xl border border-[#263549] bg-[#0D141E] p-4 space-y-3"
                  >
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <div>
                        <div className="text-sm font-bold text-white">
                          {mentorship.apprentice.name}{' '}
                          <span className="font-mono-tabular text-xs font-normal text-[#94A3B8]">
                            ({mentorship.apprentice.species}, Age {mentorship.apprentice.age})
                          </span>
                        </div>
                        <div className="font-mono-tabular text-xs text-[#7DD3FC]">
                          Discipline: {STAT_LABEL[mentorship.apprentice.specialty]} ·{' '}
                          {mentorship.apprentice.yearsTrained} yrs trained
                        </div>
                      </div>
                      <span className="font-mono-tabular text-xs text-[#CBD5E1]">
                        Skill <strong className="text-[#4EBA87]">{mentorship.apprentice.skill}/100</strong> · Loyalty{' '}
                        <strong
                          className={
                            mentorship.apprentice.loyalty <= 35 ? 'text-[#F87171]' : 'text-[#38BDF8]'
                          }
                        >
                          {mentorship.apprentice.loyalty}/100
                        </strong>
                      </span>
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <div className="space-y-1">
                        <div className="font-mono-tabular text-[10px] uppercase text-[#94A3B8]">
                          Mastery Skill ({mentorship.apprentice.skill}%)
                        </div>
                        <div className="h-1.5 w-full rounded-full bg-[#192330] overflow-hidden">
                          <div
                            className="h-full rounded-full bg-[#4EBA87]"
                            style={{ width: `${mentorship.apprentice.skill}%` }}
                          />
                        </div>
                      </div>
                      <div className="space-y-1">
                        <div className="font-mono-tabular text-[10px] uppercase text-[#94A3B8]">
                          Loyalty ({mentorship.apprentice.loyalty}%)
                        </div>
                        <div className="h-1.5 w-full rounded-full bg-[#192330] overflow-hidden">
                          <div
                            className={`h-full rounded-full ${
                              mentorship.apprentice.loyalty <= 35 ? 'bg-[#F87171]' : 'bg-[#38BDF8]'
                            }`}
                            style={{ width: `${mentorship.apprentice.loyalty}%` }}
                          />
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        data-testid="mentor-balanced-btn"
                        disabled={actionsLocked}
                        onClick={() => runExpansion(mentorApprentice(state, 'balanced'), 'confirm')}
                        className="min-h-[42px] px-4 rounded-lg bg-[#1C2A3B] border border-[#38BDF8]/50 text-xs font-semibold text-[#BAE6FD] hover:bg-[#23364C] disabled:opacity-45 disabled:cursor-not-allowed"
                      >
                        Balanced Guidance (1 Action · +14 Skill, +10 Loyalty)
                      </button>
                      <button
                        type="button"
                        data-testid="mentor-rigorous-btn"
                        disabled={actionsLocked}
                        onClick={() => runExpansion(mentorApprentice(state, 'rigorous'), 'confirm')}
                        className="min-h-[42px] px-4 rounded-lg bg-[#251A1C] border border-[#F87171]/45 text-xs font-semibold text-[#FCA5A5] hover:bg-[#312124] disabled:opacity-45 disabled:cursor-not-allowed"
                      >
                        Rigorous Drill (1 Action · +20 Skill, -5 Loyalty)
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="rounded-xl border border-[#233042] bg-[#0D131B] p-3.5 space-y-3">
                    {mentorship.apprentice && (
                      <div className="font-mono-tabular text-xs text-[#94A3B8] border-b border-[#1E2937] pb-2">
                        Previous Apprentice: <strong className="text-white">{mentorship.apprentice.name}</strong> —{' '}
                        <span
                          className={
                            mentorship.apprentice.status === 'graduated_ally'
                              ? 'text-[#4EBA87]'
                              : 'text-[#F87171]'
                          }
                        >
                          {mentorship.apprentice.status === 'graduated_ally'
                            ? 'Graduated as Sworn Ally'
                            : 'Turned Bitter Rival'}
                        </span>
                      </div>
                    )}
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="space-y-1.5">
                        <div className="text-xs text-[#B2C0D0]">
                          Sponsor a promising youth (Age 22+ · 900 cr) to train in your discipline.
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          {(['combat', 'intellect', 'charisma', 'forceLevel'] as TrainableStatKey[])
                            .filter((k) => k !== 'forceLevel' || state.forceSensitive)
                            .map((spec) => (
                              <button
                                key={spec}
                                type="button"
                                onClick={() => setApprenticeSpec(spec)}
                                className={`min-h-[34px] rounded-md px-2.5 text-xs font-mono-tabular transition-colors ${
                                  effectiveApprenticeSpec === spec
                                    ? 'bg-[#38BDF8] text-[#0B0F14] font-bold'
                                    : 'border border-[#253142] bg-[#131C28] text-[#9FB0C3] hover:text-white'
                                }`}
                              >
                                {STAT_LABEL[spec]}
                              </button>
                            ))}
                        </div>
                      </div>

                      <button
                        type="button"
                        data-testid="recruit-apprentice-btn"
                        disabled={noSpendLock || state.age < 22 || state.credits < 900}
                        onClick={() =>
                          runExpansion(recruitApprentice(state, effectiveApprenticeSpec), 'confirm')
                        }
                        className="min-h-[42px] px-4 rounded-lg bg-[#E0A43E] text-xs font-bold text-[#0B0F14] hover:bg-[#EBBA61] disabled:bg-[#192330] disabled:text-[#64748B] disabled:cursor-not-allowed whitespace-nowrap shrink-0"
                      >
                        {state.age < 22
                          ? 'Requires Age 22+'
                          : state.credits < 900
                            ? 'Need 900 cr'
                            : 'Recruit Apprentice (900 cr)'}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </CollapsibleSection>
        )}

        {/* 2. Planetary Trade & Contraband Exchange */}
        {isSectionVisible('trade') && (
          <CollapsibleSection
            testId="life-trade-section"
            title="Planetary Trade & Contraband Exchange"
            subtitle={`Buy surplus commodities on ${currentPlanet?.name ?? 'current world'}, haul via starships, and sell into shortages or blockades`}
            meta={`${usedCargo}/${maxCargo}t Hold · ${manifest.totalProfitEarned.toLocaleString()} cr Profit`}
            metaAccentClass="text-[#4EBA87]"
            icon={<Package className="w-5 h-5 text-[#4EBA87]" aria-hidden="true" />}
            open={isSectionOpen('trade')}
            onToggle={() => toggleSection('trade')}
          >
            <div className="p-4 sm:p-5 space-y-4">
              {/* Hold & Planet Status Header */}
              <div className="rounded-xl border border-[#1E2937] bg-[#0D131B] p-3.5 space-y-2">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <span className="text-xs font-semibold text-white">
                    Port Exchange: {currentPlanet?.name ?? state.currentPlanetId} ({currentPlanet?.region ?? 'Galaxy'})
                  </span>
                  <span className="font-mono-tabular text-xs text-[#94A3B8]">
                    Cargo Hold: <strong className="text-[#E0A43E]">{usedCargo}/{maxCargo} tons</strong> · Smuggling Runs:{' '}
                    <strong className="text-[#CBD5E1]">{manifest.smugglingRunsCompleted}</strong>
                  </span>
                </div>

                <div className="h-1.5 w-full rounded-full bg-[#192330] overflow-hidden">
                  <div
                    className="h-full rounded-full bg-[#4EBA87] transition-all duration-200"
                    style={{ width: `${Math.min(100, Math.round((usedCargo / Math.max(1, maxCargo)) * 100))}%` }}
                  />
                </div>

                {activeSiegeOnPlanet ? (
                  <p className="font-mono-tabular text-[11px] text-[#F87171]">
                    Orbital Siege Active on {currentPlanet?.name}: {activeSiegeOnPlanet.blockadeActive ? 'Blockade Surge pricing (+55% war supplies & +45% contraband)' : 'Warfront scarcity pricing (+32%)'}.
                  </p>
                ) : (
                  <p className="text-[11px] text-[#8FA0B5]">
                    Expand hold capacity by buying starships, installing Smuggling Baffles (+12t), or upgrading your Stronghold Orbital Hangar (+10t/Lv).
                  </p>
                )}
                {state.age < 18 && (
                  <div
                    data-testid="trade-age-gate-banner"
                    className="rounded-lg border border-[#3B2E1E] bg-[#18130C] px-3 py-2 text-xs text-[#F4D18C]"
                  >
                    Requires Age 18+ for Interstellar Commodity &amp; Contraband Trading.
                  </div>
                )}
              </div>

              {/* Commodity Quotes Table */}
              <div className="divide-y divide-[#1E2937] rounded-xl border border-[#1E2937] bg-[#0D131B]">
                {TRADE_COMMODITIES.map((def) => {
                  const quote = quotes.find((q) => q.commodityId === def.id);
                  const price = quote?.price ?? def.basePrice;
                  const deltaPct = quote?.deltaPct ?? 0;
                  const trend = TREND_LABEL[quote?.trend ?? 'steady'];
                  const ownedQty = manifest.cargo[def.id] ?? 0;
                  const avgCost = manifest.avgCost[def.id] ?? price;
                  const tradeAgeOk = state.age >= 18;
                  const canBuy1 = tradeAgeOk && !noSpendLock && state.credits >= price && usedCargo + def.unitMass <= maxCargo;
                  const canBuy5 = tradeAgeOk && !noSpendLock && state.credits >= price * 5 && usedCargo + def.unitMass * 5 <= maxCargo;
                  const canSell = tradeAgeOk && !noSpendLock && ownedQty > 0;

                  return (
                    <div
                      key={def.id}
                      data-testid={`trade-row-${def.id}`}
                      className="p-3.5 flex flex-col lg:flex-row lg:items-center justify-between gap-3"
                    >
                      <div className="min-w-0 space-y-0.5">
                        <div className="flex flex-wrap items-baseline gap-x-2">
                          <span className="text-sm font-bold text-white">{def.name}</span>
                          <span className={`font-mono-tabular text-xs font-semibold ${trend.cls}`}>
                            {trend.text} ({deltaPct >= 0 ? `+${deltaPct}%` : `${deltaPct}%`})
                          </span>
                          {def.contraband && (
                            <span className="font-mono-tabular text-[11px] font-semibold text-[#F87171]">
                              · Customs Risk
                            </span>
                          )}
                        </div>
                        <div className="font-mono-tabular text-xs text-[#94A3B8]">
                          Quote: <strong className="text-[#E0A43E]">{price.toLocaleString()} cr</strong> · {def.unitMass}t/unit
                          {ownedQty > 0 && (
                            <>
                              {' '}· In Hold: <strong className="text-[#4EBA87]">{ownedQty}×</strong> (Avg {avgCost.toLocaleString()} cr)
                            </>
                          )}
                        </div>
                        <p className="text-[11px] text-[#7B8BA0]">{def.description}</p>
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          data-testid={`trade-buy1-${def.id}`}
                          disabled={!canBuy1}
                          onClick={() => runExpansion(buyTradeCargo(state, def.id, 1, catalog), 'credits')}
                          className="min-h-[38px] px-3 rounded-lg bg-[#162332] border border-[#2C3E55] text-xs font-semibold text-[#E6EDF5] hover:border-[#E0A43E] hover:text-[#E0A43E] disabled:opacity-40 disabled:cursor-not-allowed whitespace-nowrap"
                        >
                          Buy 1
                        </button>
                        <button
                          type="button"
                          data-testid={`trade-buy5-${def.id}`}
                          disabled={!canBuy5}
                          onClick={() => runExpansion(buyTradeCargo(state, def.id, 5, catalog), 'credits')}
                          className="min-h-[38px] px-3 rounded-lg bg-[#162332] border border-[#2C3E55] text-xs font-semibold text-[#E6EDF5] hover:border-[#E0A43E] hover:text-[#E0A43E] disabled:opacity-40 disabled:cursor-not-allowed whitespace-nowrap"
                        >
                          Buy 5
                        </button>
                        <button
                          type="button"
                          data-testid={`trade-sell1-${def.id}`}
                          disabled={!canSell}
                          onClick={() => runExpansion(sellTradeCargo(state, def.id, 1, catalog), 'credits')}
                          className="min-h-[38px] px-3 rounded-lg bg-[#12261F] border border-[#275442] text-xs font-semibold text-[#4EBA87] hover:bg-[#19352A] disabled:opacity-35 disabled:cursor-not-allowed whitespace-nowrap"
                        >
                          Sell 1
                        </button>
                        <button
                          type="button"
                          data-testid={`trade-sellall-${def.id}`}
                          disabled={!canSell}
                          onClick={() =>
                            runExpansion(sellTradeCargo(state, def.id, ownedQty, catalog), 'credits')
                          }
                          className="min-h-[38px] px-3 rounded-lg bg-[#E0A43E] text-xs font-bold text-[#0B0F14] hover:bg-[#EBBA61] disabled:bg-[#192330] disabled:text-[#5B6B7F] disabled:cursor-not-allowed whitespace-nowrap"
                        >
                          Sell All
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </CollapsibleSection>
        )}

        {/* 3. Personal Stronghold & Starship Hardware Refits */}
        {isSectionVisible('stronghold') && (
          <CollapsibleSection
            testId="life-stronghold-section"
            title="Personal Stronghold & Starship Refits"
            subtitle="Charter a fortified headquarters with modular wings and upgrade your owned starship hardware"
            meta={
              state.stronghold
                ? `${state.stronghold.name} · +${(strongholdEcon.income - strongholdEcon.upkeep).toLocaleString()} cr/yr`
                : `${ownedShips.length} Ships Ready for Refit`
            }
            metaAccentClass="text-[#E0A43E]"
            icon={<Building2 className="w-5 h-5 text-[#E0A43E]" aria-hidden="true" />}
            open={isSectionOpen('stronghold')}
            onToggle={() => toggleSection('stronghold')}
          >
            <div className="p-4 sm:p-5 space-y-5">
              {/* Stronghold Subsection */}
              {!state.stronghold ? (
                <div className="space-y-3">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <h4 className="font-mono-tabular text-xs font-semibold uppercase tracking-wider text-[#E0A43E]">
                      Charter Personal Headquarters (Age 18+)
                    </h4>
                    <span className="font-mono-tabular text-[11px] text-[#94A3B8]">
                      Choose 1 sovereign base per lifetime
                    </span>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                    {STRONGHOLD_TEMPLATES.map((tpl) => {
                      const ageLocked = state.age < 18;
                      const creditLocked = state.credits < tpl.cost;
                      const disabled = noSpendLock || ageLocked || creditLocked;
                      const netYr = tpl.annualIncome - tpl.annualUpkeep;

                      return (
                        <div
                          key={tpl.id}
                          data-testid={`stronghold-tpl-${tpl.id}`}
                          className="rounded-xl border border-[#253142] bg-[#0D131B] p-3.5 flex flex-col justify-between gap-2.5"
                        >
                          <div className="space-y-1">
                            <div className="flex items-baseline justify-between gap-2">
                              <span className="text-sm font-bold text-white">{tpl.name}</span>
                              <span className="font-mono-tabular text-xs font-semibold text-[#E0A43E] shrink-0">
                                {tpl.cost.toLocaleString()} cr
                              </span>
                            </div>
                            <div className="font-mono-tabular text-[11px] text-[#7DD3FC]">
                              {tpl.tagline} · World: {tpl.planetId.replace('_', ' ').toUpperCase()} · Net{' '}
                              <span className="text-[#4EBA87]">+{netYr.toLocaleString()} cr/yr</span>
                            </div>
                            <p className="text-xs text-[#94A3B8] leading-relaxed">{tpl.description}</p>
                          </div>

                          <button
                            type="button"
                            disabled={disabled}
                            onClick={() => runExpansion(establishStronghold(state, tpl.id), 'victory')}
                            className={`min-h-[40px] rounded-lg text-xs font-bold transition-colors ${
                              disabled
                                ? 'bg-[#151D27] text-[#5B6B7F] cursor-not-allowed'
                                : 'bg-[#E0A43E] text-[#0B0F14] hover:bg-[#EBBA61]'
                            }`}
                          >
                            {ageLocked
                              ? 'Requires Age 18+'
                              : creditLocked
                                ? `Need ${tpl.cost.toLocaleString()} cr`
                                : `Establish Stronghold (${tpl.cost.toLocaleString()} cr)`}
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ) : (
                <div data-testid="active-stronghold-panel" className="space-y-3">
                  <div className="rounded-xl border border-[#E0A43E]/45 bg-[#16130D] p-4 space-y-1.5">
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <span className="text-base font-bold text-white">{state.stronghold.name}</span>
                      <span className="font-mono-tabular text-xs font-semibold text-[#4EBA87]">
                        +{strongholdEcon.income.toLocaleString()} cr/yr · -{strongholdEcon.upkeep.toLocaleString()} cr upkeep
                      </span>
                    </div>
                    <div className="font-mono-tabular text-xs text-[#CBD5E1]">
                      Passive Annual Effects: +{strongholdEcon.healthRegen} Health · +{strongholdEcon.moraleRegen} Morale · -
                      {strongholdEcon.heatReduction} Galactic Heat
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                    {STRONGHOLD_WINGS.map((wing) => {
                      const lv = state.stronghold?.wingLevels?.[wing.id] ?? 0;
                      const maxed = lv >= wing.maxLevel;
                      const nextCost = wing.baseCost * (lv + 1);
                      const disabled = noSpendLock || maxed || state.credits < nextCost;

                      return (
                        <div
                          key={wing.id}
                          data-testid={`stronghold-wing-${wing.id}`}
                          className="rounded-xl border border-[#253142] bg-[#0D131B] p-3.5 flex flex-col justify-between gap-2.5"
                        >
                          <div className="space-y-1">
                            <div className="flex items-baseline justify-between gap-2">
                              <span className="text-sm font-bold text-white">{wing.name}</span>
                              <span className="font-mono-tabular text-xs font-semibold text-[#38BDF8] shrink-0">
                                Lv {lv}/{wing.maxLevel}
                              </span>
                            </div>
                            <p className="text-xs text-[#94A3B8] leading-relaxed">{wing.effectSummary}</p>
                          </div>

                          <button
                            type="button"
                            disabled={disabled}
                            onClick={() => runExpansion(upgradeStrongholdWing(state, wing.id), 'confirm')}
                            className={`min-h-[40px] rounded-lg text-xs font-bold transition-colors ${
                              maxed
                                ? 'border border-[#275442] bg-[#11241C] text-[#4EBA87]'
                                : disabled
                                  ? 'bg-[#151D27] text-[#5B6B7F] cursor-not-allowed'
                                  : 'bg-[#E0A43E] text-[#0B0F14] hover:bg-[#EBBA61]'
                            }`}
                          >
                            {maxed
                              ? `Max Level (${wing.maxLevel}/${wing.maxLevel})`
                              : state.credits < nextCost
                                ? `Need ${nextCost.toLocaleString()} cr`
                                : `Upgrade to Lv ${lv + 1} (${nextCost.toLocaleString()} cr)`}
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Starship Hardware Refits Subsection */}
              <div className="border-t border-[#1E2937] pt-4 space-y-3">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <h4 className="font-mono-tabular text-xs font-semibold uppercase tracking-wider text-[#38BDF8] inline-flex items-center gap-1.5">
                    <Wrench className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span>Starship Hardware Refits</span>
                  </h4>
                  <span className="font-mono-tabular text-[11px] text-[#94A3B8]">
                    Permanent per-vessel modular upgrades
                  </span>
                </div>

                {ownedShips.length === 0 ? (
                  <div className="rounded-xl border border-[#1E2937] bg-[#0D131B] p-3.5 text-xs text-[#94A3B8]">
                    Purchase any starship in the Shipyard section below to install Class-0.75 Coaxium Hyperdrive Coils, Deflector Plating, Smuggling Baffles, or Quad-Laser Turrets.
                  </div>
                ) : (
                  <div className="space-y-3">
                    {ownedShips.map((ship) => {
                      const eff = getEffectiveShipStats(state, ship);
                      return (
                        <div
                          key={ship.id}
                          data-testid={`ship-refit-card-${ship.id}`}
                          className="rounded-xl border border-[#253142] bg-[#0D131B] p-3.5 space-y-2.5"
                        >
                          <div className="flex flex-wrap items-baseline justify-between gap-2">
                            <span className="text-sm font-bold text-white inline-flex items-center gap-1.5">
                              <Rocket className="w-3.5 h-3.5 text-[#E0A43E] shrink-0" aria-hidden="true" />
                              {ship.name}
                            </span>
                            <span className="font-mono-tabular text-xs text-[#7DD3FC]">
                              Hyperdrive{' '}
                              {eff.hyperdriveRating !== null
                                ? `Class ${eff.hyperdriveRating}${ship.hyperdrive_rating === null ? ' (Retrofit)' : ''}`
                                : 'Sublight Only'}{' '}
                              · Cargo {eff.cargoCapacity}t · Combat {eff.combatRating}
                            </span>
                          </div>

                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                            {STARSHIP_UPGRADES.map((upg) => {
                              const installed = eff.installedUpgrades.includes(upg.id);
                              const ageLocked = state.age < 16;
                              const disabled = noSpendLock || ageLocked || installed || state.credits < upg.price;
                              return (
                                <button
                                  key={upg.id}
                                  type="button"
                                  data-testid={`install-refit-${ship.id}-${upg.id}`}
                                  disabled={disabled}
                                  onClick={() =>
                                    runExpansion(installStarshipUpgrade(state, ship.id, upg.id, catalog), 'confirm')
                                  }
                                  className={`min-h-[48px] rounded-lg border p-2.5 text-left transition-colors ${
                                    installed
                                      ? 'border-[#275442] bg-[#10241C] text-[#4EBA87]'
                                      : disabled
                                        ? 'border-[#1E2937] bg-[#121923] text-[#64748B] cursor-not-allowed'
                                        : 'border-[#2C3E55] bg-[#142030] text-white hover:border-[#E0A43E]'
                                  }`}
                                >
                                  <div className="flex items-baseline justify-between gap-2 text-xs font-semibold">
                                    <span className="truncate">{upg.name}</span>
                                    <span className="font-mono-tabular shrink-0 text-[#E0A43E]">
                                      {installed
                                        ? 'Installed'
                                        : ageLocked
                                          ? 'Age 16+'
                                          : `${upg.price.toLocaleString()} cr`}
                                    </span>
                                  </div>
                                  <div className="font-mono-tabular text-[11px] opacity-85 mt-0.5">
                                    {upg.summary}
                                  </div>
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          </CollapsibleSection>
        )}

        {/* 4. Cybernetics & Loadout Equipment Slots */}
        {isSectionVisible('loadout') && (
          <CollapsibleSection
            testId="life-loadout-section"
            title="Cybernetics & Equipment Loadout"
            subtitle="Equip relics, armor, kyber focus crystals, or high-power cybernetics with Force-cap tradeoffs"
            meta={`${equippedCount}/4 Slots Active`}
            metaAccentClass="text-[#C084FC]"
            icon={<Cpu className="w-5 h-5 text-[#C084FC]" aria-hidden="true" />}
            open={isSectionOpen('loadout')}
            onToggle={() => toggleSection('loadout')}
          >
            <div className="p-4 sm:p-5 space-y-4">
              {/* Active 4 Slots Overview */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                {(['weapon_relic', 'armor_chassis', 'cyber_implant', 'kyber_crystal'] as LoadoutSlotType[]).map(
                  (slot) => {
                    const equippedId = loadout.equippedBySlot[slot] ?? null;
                    const item = equippedId
                      ? LOADOUT_CATALOG.find((i) => i.id === equippedId)
                      : undefined;
                    return (
                      <div
                        key={slot}
                        data-testid={`loadout-slot-${slot}`}
                        className="rounded-xl border border-[#253142] bg-[#0D131B] p-3 flex flex-col justify-between gap-2"
                      >
                        <div className="space-y-1">
                          <div className="font-mono-tabular text-[10px] uppercase tracking-wider text-[#94A3B8] inline-flex items-center gap-1">
                            {slot === 'weapon_relic' && <Swords className="w-3 h-3 text-[#E0A43E]" />}
                            {slot === 'armor_chassis' && <Shield className="w-3 h-3 text-[#38BDF8]" />}
                            {slot === 'cyber_implant' && <Cpu className="w-3 h-3 text-[#F87171]" />}
                            {slot === 'kyber_crystal' && <Sparkles className="w-3 h-3 text-[#C084FC]" />}
                            <span>{SLOT_META[slot].label}</span>
                          </div>
                          {item ? (
                            <div className="flex items-start gap-2">
                              <ShipModuleAndGearSvg id={item.id} name={item.name} slot={item.slot} size={46}/>
                              <div className="min-w-0">
                                <div className="text-xs font-bold text-white leading-snug break-words">{item.name}</div>
                                <div className="font-mono-tabular text-[10px] text-[#7DD3FC] leading-snug">
                                  {item.summary}
                                </div>
                              </div>
                            </div>
                          ) : (
                            <div className="text-xs text-[#64748B]">Empty Slot</div>
                          )}
                        </div>
                        {item && (
                          <button
                            type="button"
                            disabled={noSpendLock}
                            onClick={() => runExpansion(equipLoadoutItem(state, slot, null), 'nav')}
                            className="min-h-[34px] rounded-md border border-[#334155] bg-[#151F2C] text-[11px] font-semibold text-[#CBD5E1] hover:border-[#F87171] hover:text-white"
                          >
                            Unequip
                          </button>
                        )}
                      </div>
                    );
                  }
                )}
              </div>

              {/* Combined Active Telemetry Strip */}
              <div className="rounded-xl border border-[#1E2937] bg-[#0B111A] px-3.5 py-2.5 font-mono-tabular text-xs text-[#CBD5E1] flex flex-wrap items-center gap-x-4 gap-y-1">
                <span>
                  Active Check Bonuses: All +{checkBonuses.all} · Combat +{checkBonuses.combat} · Int +
                  {checkBonuses.intellect} · Cha +{checkBonuses.charisma} · Force +{checkBonuses.forceLevel}
                </span>
                {(capModifiers.forceLevel ?? 0) < 0 && (
                  <span className="text-[#F87171] font-semibold">
                    Cybernetic Force Penalty: {capModifiers.forceLevel} Force Cap
                  </span>
                )}
              </div>

              {/* Filter Tabs */}
              <div className="flex flex-wrap gap-1.5">
                {(['all', 'weapon_relic', 'armor_chassis', 'cyber_implant', 'kyber_crystal'] as const).map(
                  (tab) => (
                    <button
                      key={tab}
                      type="button"
                      onClick={() => setLoadoutFilter(tab)}
                      className={`min-h-[34px] rounded-md px-2.5 text-xs font-mono-tabular transition-colors ${
                        loadoutFilter === tab
                          ? 'bg-[#E0A43E] text-[#0B0F14] font-bold'
                          : 'border border-[#253142] bg-[#121A26] text-[#9FB0C3] hover:text-white'
                      }`}
                    >
                      {tab === 'all' ? 'All Slots (10)' : SLOT_META[tab].short}
                    </button>
                  )
                )}
              </div>

              {/* Equipment Catalog */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                {filteredLoadoutItems.map((item) => {
                  const owned = loadout.ownedItemIds.includes(item.id);
                  const equipped = loadout.equippedBySlot[item.slot] === item.id;
                  const forceLocked = Boolean(item.requiresForceSensitive && !state.forceSensitive);
                  const ageLocked = state.age < item.minAge;
                  const creditLocked = !owned && state.credits < item.price;
                  const disabled = noSpendLock || equipped || forceLocked || ageLocked || creditLocked;

                  return (
                    <div
                      key={item.id}
                      data-testid={`loadout-item-${item.id}`}
                      className={`rounded-xl border p-3.5 flex flex-col justify-between gap-2.5 ${
                        equipped
                          ? 'border-[#E0A43E]/60 bg-[#1B170F]'
                          : 'border-[#253142] bg-[#0D131B]'
                      }`}
                    >
                      <div className="flex items-start gap-3">
                        <ShipModuleAndGearSvg id={item.id} name={item.name} slot={item.slot} size={64}/>
                        <div className="space-y-1 min-w-0 flex-1">
                          <div className="flex flex-wrap items-baseline justify-between gap-1">
                            <span className="text-sm font-bold text-white break-words">{item.name}</span>
                            <span className="font-mono-tabular text-xs font-semibold text-[#E0A43E] shrink-0">
                              {owned ? 'Owned' : `${item.price.toLocaleString()} cr`}
                            </span>
                          </div>
                          <div className="font-mono-tabular text-[11px] text-[#94A3B8]">
                            {SLOT_META[item.slot].label} · Age {item.minAge}+
                            {item.isCybernetic && (
                              <span className="text-[#F87171] font-semibold"> · Cybernetic Tradeoff</span>
                            )}
                            {item.requiresForceSensitive && (
                              <span className="text-[#C084FC] font-semibold"> · Force Sensitive</span>
                            )}
                          </div>
                          <div className="font-mono-tabular text-xs text-[#7DD3FC]">{item.summary}</div>
                          <p className="text-xs text-[#8FA0B5] leading-relaxed">{item.description}</p>
                        </div>
                      </div>

                      <button
                        type="button"
                        disabled={disabled}
                        onClick={() =>
                          owned
                            ? runExpansion(equipLoadoutItem(state, item.slot, item.id), 'confirm')
                            : runExpansion(buyLoadoutItem(state, item.id), 'credits')
                        }
                        className={`min-h-[40px] rounded-lg text-xs font-bold transition-colors ${
                          equipped
                            ? 'border border-[#275442] bg-[#11241C] text-[#4EBA87]'
                            : disabled
                              ? 'bg-[#151D27] text-[#5B6B7F] cursor-not-allowed'
                              : owned
                                ? 'bg-[#38BDF8] text-[#0B0F14] hover:bg-[#7DD3FC]'
                                : 'bg-[#E0A43E] text-[#0B0F14] hover:bg-[#EBBA61]'
                        }`}
                      >
                        {equipped
                          ? 'Currently Equipped'
                          : forceLocked
                            ? 'Requires Force Sensitivity'
                            : ageLocked
                              ? `Requires Age ${item.minAge}+`
                              : owned
                                ? 'Equip Item'
                                : creditLocked
                                  ? `Need ${item.price.toLocaleString()} cr`
                                  : `Buy & Equip (${item.price.toLocaleString()} cr)`}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          </CollapsibleSection>
        )}
      </>
    );
  }
);
