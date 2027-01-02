import { assetSaleQuote } from '../engine/simulation/assets';
import { InventoryItemArt } from './InventoryItemArt';
import { relationshipOffer } from '../engine/yearChoices';
import { FreeAlternative } from './FreeAlternative';
import { tuitionQuote } from '../engine/sharedLife';
import { isOutOfActions } from '../engine/actionPoints';
import React, { useState } from 'react';
import {
  Award,
  BookOpen,
  Coins,
  Crown,
  Dumbbell,
  GraduationCap,
  HeartHandshake,
  PawPrint,
  Scale,
  ShieldAlert,
  ShoppingBag,
  Skull,
  Sparkles,
  TrendingUp,
  Users,
} from 'lucide-react';
import type {
  CharacterState,
  GameCatalog,
  LifeAssetType,
  RelationshipInteractionType,
} from '../engine/types';
import {
  adoptPet,
  bribePrisonGuard,
  buyMarketAsset,
  donateGalacticCharity,
  enrollEducation,
  evaluateLifeRibbons,
  fundEndgameProject,
  getCharacterCareerTier,
  getCrimeRankLabel,
  getEducationSalaryMultiplier,
  getLegacyScore,
  getMarketPrice,
  hirePrisonLawyer,
  interactWithPet,
  interactWithRelationship,
  joinPrisonGang,
  launderCredits,
  prisonYardWorkout,
  publishHoloMemoirs,
  sellAsset,
  sellMarketAsset,
  startPrisonRiot,
} from '../engine/engine';

import { type DatapadToneKind } from '../engine/sound';
import { CollapsibleSection } from './CollapsibleSection';

export type ExpansionCommitFn = (
  next: CharacterState,
  message: string,
  tone?: DatapadToneKind
) => void;

interface ExpansionPanelsProps {
  state: CharacterState;
  catalog: GameCatalog;
  onCommit: ExpansionCommitFn;
}

type ExpansionTab =
  | 'shop_sell'
  | 'education'
  | 'pets'
  | 'exchange'
  | 'bitlife_rel'
  | 'underworld_hub'
  | 'endgame';

export const ExpansionPanels: React.FC<ExpansionPanelsProps> = ({
  state,
  catalog,
  onCommit,
}) => {
  const [tab, setTab] = useState<ExpansionTab>('education');
  const [assetFilter, setAssetFilter] = useState<'all' | LifeAssetType>('all');

  const legacyScore = getLegacyScore(state, catalog);
  const ribbons = catalog.life.ribbons ?? [];
  const unlockedRibbons = new Set(state.unlockedRibbonIds ?? []);
  const notoriety = state.crimeNotoriety ?? 0;
  const crimeRank = getCrimeRankLabel(notoriety);
  const eduMult = getEducationSalaryMultiplier(state, catalog);

  const playerTier = getCharacterCareerTier(state, catalog);

  const runAction = (
    res: { state: CharacterState; success: boolean; message: string },
    winTone: DatapadToneKind = 'confirm',
    failTone: DatapadToneKind = 'alert'
  ) => {
    const synced = res.success
      ? { ...res.state, unlockedRibbonIds: evaluateLifeRibbons(res.state, catalog).unlockedRibbonIds }
      : res.state;
    onCommit(synced, res.message, res.success ? winTone : failTone);
  };

  const tabs: Array<{ id: ExpansionTab; label: string; icon: React.ReactNode }> = [
    { id: 'education', label: 'Academies', icon: <GraduationCap className="w-3.5 h-3.5" /> },
    { id: 'pets', label: 'Pets & Droids', icon: <PawPrint className="w-3.5 h-3.5" /> },
    { id: 'exchange', label: 'Exchange', icon: <TrendingUp className="w-3.5 h-3.5" /> },
    { id: 'shop_sell', label: 'Portfolio & Sell', icon: <ShoppingBag className="w-3.5 h-3.5" /> },
    { id: 'bitlife_rel', label: 'Deep Social', icon: <HeartHandshake className="w-3.5 h-3.5" /> },
    { id: 'underworld_hub', label: 'Crime & Prison', icon: <Skull className="w-3.5 h-3.5" /> },
    { id: 'endgame', label: 'Endgame & Ribbons', icon: <Crown className="w-3.5 h-3.5" /> },
  ];

  return (
    <CollapsibleSection
      id="expansion-hub"
      sectionKey="path_expansion_hub"
      defaultOpen
      testId="expansion-hub"
      title="Galactic Life & Endgame Hub"
      subtitle="Academies, Pets, Exchange, Underworld & Legacy"
      meta={`Legacy ${legacyScore.toLocaleString()} · ${unlockedRibbons.size}/${ribbons.length} Ribbons`}
      metaAccentClass="text-[#D98A2B]"
      icon={<Sparkles className="w-4 h-4 text-[#D98A2B]" aria-hidden="true" />}
      borderClass="border-[#2C3A4F]"
      bgClass="bg-[#111720]"
    >
      {/* Sub-Navigation Tabs */}
      <div className="flex flex-wrap gap-1.5 p-3 border-b border-[#1E2937] bg-[#0D131B]">
        {tabs.map((t) => {
          const active = tab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`inline-flex items-center gap-1.5 min-h-[36px] rounded-lg px-3 text-xs font-semibold transition-colors ${
                active
                  ? 'bg-[#E0A43E] text-[#0B0F14]'
                  : 'border border-[#253142] bg-[#141D28] text-[#94A3B8] hover:border-[#4EA8DE] hover:text-white'
              }`}
            >
              {t.icon}
              {t.label}
            </button>
          );
        })}
      </div>

      <div className="p-4 sm:p-5 space-y-4">
        {/* 1. EDUCATION & ACADEMIES */}
        {tab === 'education' && (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="text-[#94A3B8]">
                Earn degrees to gain permanent stat boosts &amp; career salary multipliers.
              </span>
              <span className="font-mono-tabular text-[#4EBA87] font-semibold">
                Salary Bonus: +{Math.round((eduMult - 1) * 100)}%
              </span>
            </div>

            {state.activeEducation && (
              <div className="rounded-xl border border-[#4EA8DE]/40 bg-[#0F2030] p-3 text-xs flex items-center justify-between">
                <div>
                  <div className="font-semibold text-white">
                    Currently Studying: {state.activeEducation.programName}
                  </div>
                  <div className="text-[#93D5FF] font-mono-tabular mt-0.5">
                    {state.activeEducation.yearsRemaining} year(s) until graduation (progresses on Age Up)
                  </div>
                </div>
                <BookOpen className="w-5 h-5 text-[#4EA8DE] shrink-0" />
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
              {(catalog.life.educationPrograms ?? []).map((prog) => {
                const done = (state.completedEducationIds ?? []).includes(prog.id);
                const studying = state.activeEducation?.programId === prog.id;
                const { sponsor, cost, scholarship } = tuitionQuote(state, prog.cost);
                const canAfford = state.credits >= cost;
                const ageOk = state.age >= prog.minAge;
                const forceOk = !prog.requiresForceSensitive || state.forceSensitive;
                const disabled = done || Boolean(state.activeEducation) || !canAfford || !ageOk || !forceOk || Boolean(state.prison) || !state.alive;

                return (
                  <div
                    key={prog.id}
                    className="rounded-xl border border-[#223042] bg-[#0D131B] p-3.5 flex flex-col justify-between gap-2.5"
                  >
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <div className="text-sm font-semibold text-white">{prog.name}</div>
                        <span className="font-mono-tabular text-[11px] text-[#4EBA87] shrink-0">
                          +{prog.salaryBonusPct}% Pay
                        </span>
                      </div>
                      <p className="text-xs text-[#94A3B8] mt-1">{prog.description}</p>
                      <div className="font-mono-tabular text-[11px] text-[#7B8BA0] mt-1.5">
                        {prog.years} yrs · Age {prog.minAge}+ · Tuition {cost.toLocaleString()} cr
                        {scholarship>0 && !done && !studying && <span className="text-[#4EBA87]"> · School scholarship −{scholarship} cr</span>}
                        {sponsor && !done && !studying && <span className="text-[#4EBA87]"> · {sponsor.name} saved you {prog.cost - cost - scholarship} cr</span>}
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={disabled}
                      onClick={() => runAction(enrollEducation(state, prog.id, catalog), 'promote')}
                      className={`min-h-[38px] rounded-lg text-xs font-bold ${
                        done
                          ? 'bg-[#122B22] text-[#4EBA87] border border-[#275442]'
                          : studying
                            ? 'bg-[#12263A] text-[#7DD3FC] border border-[#2A4C6E]'
                            : disabled
                              ? 'bg-[#151D27] text-[#5B6B7F] cursor-not-allowed'
                              : 'bg-[#E0A43E] text-[#0B0F14] hover:bg-[#EBBA61]'
                      }`}
                    >
                      {done ? 'Degree Earned' : studying ? 'Enrolled' : `Enroll (${cost.toLocaleString()} cr)`}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* 2. PETS & COMPANION DROIDS */}
        {tab === 'pets' && (
          <div className="space-y-4">
            {(state.ownedPets ?? []).length > 0 && (
              <div className="space-y-2">
                <div className="font-mono-tabular text-xs uppercase text-[#4EBA87]">
                  Your Bonded Pets &amp; Droids ({(state.ownedPets ?? []).length}/6)
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                  {(state.ownedPets ?? []).map((pet) => (
                    <div
                      key={pet.id}
                      className="rounded-xl border border-[#243B35] bg-[#0D1619] p-3.5 space-y-2.5"
                    >
                      <div className="flex items-center justify-between">
                        <div>
                          <div className="text-sm font-bold text-white">{pet.name}</div>
                          <div className="text-[11px] font-mono-tabular text-[#94A3B8]">
                            {pet.species} · Age {pet.age}/{pet.maxLifespan} · Upkeep {pet.annualUpkeep} cr/yr
                          </div>
                        </div>
                        <span className="font-mono-tabular text-xs text-[#4EBA87]">
                          Happy {pet.happiness}%
                        </span>
                      </div>
                      <div className="grid grid-cols-3 gap-1.5">
                        <button
                          type="button"
                          disabled={isOutOfActions(state) || Boolean(state.prison)}
                          onClick={() => runAction(interactWithPet(state, pet.id, 'play'), 'heal')}
                          className="min-h-[34px] rounded-lg border border-[#2C3A4F] bg-[#16202C] text-[11px] font-semibold text-white hover:border-[#4EBA87] disabled:opacity-40"
                        >
                          Play
                        </button>
                        <button
                          type="button"
                          disabled={isOutOfActions(state) || Boolean(state.prison)}
                          onClick={() => runAction(interactWithPet(state, pet.id, 'train'), 'train')}
                          className="min-h-[34px] rounded-lg border border-[#2C3A4F] bg-[#16202C] text-[11px] font-semibold text-white hover:border-[#E0A43E] disabled:opacity-40"
                        >
                          Train
                        </button>
                        <button
                          type="button"
                          disabled={isOutOfActions(state) || state.credits < 180 || Boolean(state.prison)}
                          onClick={() => runAction(interactWithPet(state, pet.id, 'treat'), 'heal')}
                          className="min-h-[34px] rounded-lg border border-[#2C3A4F] bg-[#16202C] text-[11px] font-semibold text-white hover:border-[#4EA8DE] disabled:opacity-40"
                        >
                          Vet (180)
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="space-y-2">
              <div className="font-mono-tabular text-xs uppercase text-[#E0A43E]">
                Galactic Menagerie &amp; Droid Adoption
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                {(catalog.life.pets ?? []).map((p) => {
                  const disabled = state.credits < p.price || (state.ownedPets ?? []).length >= 6 || Boolean(state.prison) || !state.alive;
                  return (
                    <div key={p.id} className="rounded-xl border border-[#223042] bg-[#0D131B] p-3 flex flex-col justify-between gap-2">
                      <div>
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-sm font-semibold text-white">{p.name}</span>
                          <span className="font-mono-tabular text-xs text-[#E0A43E]">{p.price.toLocaleString()} cr</span>
                        </div>
                        <p className="text-xs text-[#94A3B8] mt-1">{p.description}</p>
                        <div className="font-mono-tabular text-[11px] text-[#7B8BA0] mt-1">
                          +{p.moraleBonus} Morale · +{p.combatBonus} Combat · {p.annualUpkeep} cr/yr
                        </div>
                      </div>
                      <button
                        type="button"
                        disabled={disabled}
                        onClick={() => runAction(adoptPet(state, p.id, catalog), 'promote')}
                        className="min-h-[36px] rounded-lg bg-[#E0A43E] text-xs font-bold text-[#0B0F14] hover:bg-[#EBBA61] disabled:bg-[#151D27] disabled:text-[#5B6B7F]"
                      >
                        Adopt {p.name}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* 3. GALACTIC EXCHANGE (STOCKS & COMMODITIES) */}
        {tab === 'exchange' && (
          <div className="space-y-3">
            <div className="text-xs text-[#94A3B8]">
              Trade Core Worlds shipyards, Beskar bullion, and Coaxium futures. Prices fluctuate and pay annual dividends every Age Up!
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
              {(catalog.life.galacticMarket ?? []).map((sec) => {
                const price = getMarketPrice(state, sec);
                const diffPct = Math.round(((price - sec.basePrice) / sec.basePrice) * 100);
                const holding = state.portfolio?.[sec.id];
                const shares = holding?.shares ?? 0;
                return (
                  <div key={sec.id} className="rounded-xl border border-[#223042] bg-[#0D131B] p-3.5 space-y-2.5">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="text-sm font-bold text-white">
                          <span className="font-mono-tabular text-[#E0A43E] mr-1.5">{sec.ticker}</span>
                          {sec.name}
                        </div>
                        <div className="text-[11px] text-[#94A3B8]">{sec.sector} · Div {(sec.dividendYield * 100).toFixed(1)}%/yr</div>
                      </div>
                      <div className="text-right font-mono-tabular">
                        <div className="text-sm font-bold text-white">{price.toLocaleString()} cr</div>
                        <div className={`text-[11px] ${diffPct >= 0 ? 'text-[#4EBA87]' : 'text-[#F07171]'}`}>
                          {diffPct >= 0 ? `+${diffPct}%` : `${diffPct}%`}
                        </div>
                      </div>
                    </div>
                    {shares > 0 && (
                      <div className="font-mono-tabular text-[11px] text-[#7DD3FC]">
                        Owned: {shares} shares (Val {(shares * price).toLocaleString()} cr · Avg {holding?.avgCost.toLocaleString()} cr)
                      </div>
                    )}
                    <div className="grid grid-cols-4 gap-1.5">
                      <button
                        type="button"
                        disabled={state.credits < price || Boolean(state.prison)}
                        onClick={() => runAction(buyMarketAsset(state, sec.id, 1, catalog), 'credits')}
                        className="min-h-[34px] rounded-lg bg-[#163129] border border-[#2B5D4A] text-[11px] font-bold text-[#7BE3B5] disabled:opacity-35"
                      >
                        Buy 1
                      </button>
                      <button
                        type="button"
                        disabled={state.credits < price * 5 || Boolean(state.prison)}
                        onClick={() => runAction(buyMarketAsset(state, sec.id, 5, catalog), 'credits')}
                        className="min-h-[34px] rounded-lg bg-[#163129] border border-[#2B5D4A] text-[11px] font-bold text-[#7BE3B5] disabled:opacity-35"
                      >
                        Buy 5
                      </button>
                      <button
                        type="button"
                        disabled={shares < 1 || Boolean(state.prison)}
                        onClick={() => runAction(sellMarketAsset(state, sec.id, 1, catalog), 'credits')}
                        className="min-h-[34px] rounded-lg bg-[#2D1A1E] border border-[#5A2D35] text-[11px] font-bold text-[#F4A6A6] disabled:opacity-35"
                      >
                        Sell 1
                      </button>
                      <button
                        type="button"
                        disabled={shares < 1 || Boolean(state.prison)}
                        onClick={() => runAction(sellMarketAsset(state, sec.id, shares, catalog), 'credits')}
                        className="min-h-[34px] rounded-lg bg-[#2D1A1E] border border-[#5A2D35] text-[11px] font-bold text-[#F4A6A6] disabled:opacity-35"
                      >
                        Sell All
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* 4. OWNED ASSETS PORTFOLIO & RESALE */}
        {tab === 'shop_sell' && (
          <div className="space-y-3">
            <div className="flex flex-wrap gap-1.5">
              {(['all', 'housing', 'vehicle', 'starship', 'droid', 'cybernetic', 'collectible'] as const).map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setAssetFilter(cat)}
                  className={`rounded-lg px-2.5 py-1 text-[11px] font-mono-tabular uppercase ${
                    assetFilter === cat ? 'bg-[#E0A43E] text-[#0B0F14] font-bold' : 'bg-[#0D131B] border border-[#253142] text-[#94A3B8]'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
            <div className="space-y-2">
              {catalog.life.assets
                .filter((a) => state.ownedAssetIds.includes(a.id) && (assetFilter === 'all' || a.type === assetFilter))
                .map((asset) => {
                  const sale=assetSaleQuote(state,asset.id,catalog),resale=sale.salePrice;
                  return (
                    <div key={asset.id} className="rounded-xl border border-[#223042] bg-[#0D131B] p-3 flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-start min-w-0 gap-2 flex-1">
                        <InventoryItemArt item={asset} />
                        <div className="min-w-0">
                        <div className="text-sm font-semibold text-white break-words">{asset.name}</div>
                        <div className="font-mono-tabular text-[11px] text-[#94A3B8]">
                          {asset.type.toUpperCase()} · Upkeep {asset.annualUpkeep} cr/yr
                          {asset.annualIncomeBonus ? ` · Income +${asset.annualIncomeBonus.toLocaleString()} cr/yr` : ''}
                        </div>
                        </div>
                      </div>
                      {asset.price > 0 && (
                        <button
                          type="button"
                          disabled={!sale.eligible}
                          title={sale.reason||undefined}
                          onClick={() => runAction(sellAsset(state, asset.id, catalog), 'credits')}
                          className="min-h-[34px] rounded-lg border border-[#5A2D35] bg-[#261619] px-3 text-xs font-bold text-[#F4A6A6] hover:bg-[#3A1E24] disabled:opacity-40"
                        >
                          {sale.lien?'Title lien — redeem first':state.age < (asset.minAge ?? 0) ? `In trust until Age ${asset.minAge}+` : `Sell (+${resale.toLocaleString()} cr)`}
                        </button>
                      )}
                    </div>
                  );
                })}
            </div>
          </div>
        )}

        {/* 5. BITLIFE DEEP RELATIONSHIP INTERACTIONS */}
        {tab === 'bitlife_rel' && (
          <div className="space-y-3">
            {state.relationships.length === 0 ? (
              <div className="text-xs text-[#94A3B8]">
                Meet companions via Cantina Networking, Local Promenade, or Coruscant Opera Galas first!
              </div>
            ) : (
              <div className="space-y-2.5">
                {state.relationships.map((rel) => {
                  const actions: Array<{ id: RelationshipInteractionType; label: string }> = [
                    { id: 'compliment', label: 'Compliment' },
                    { id: 'deep_talk', label: 'Deep Talk' },
                    { id: 'gift', label: 'Give a gift' },
                    ...(rel.isChild ? [{ id: 'mentor_child' as const, label: 'Mentor Child' }] : [{ id: 'ask_loan' as const, label: 'Ask Loan' }]),
                    { id: 'argue', label: 'Argue' },
                    ...(!rel.isChild ? [{ id: 'breakup' as const, label: rel.married ? 'Divorce' : 'Break Up' }] : []),
                  ];
                  return (
                    <div key={rel.id} className="rounded-xl border border-[#223042] bg-[#0D131B] p-3.5 space-y-2">
                      <div className="flex items-center justify-between">
                        <div className="text-sm font-semibold text-white">
                          {rel.name} <span className="text-xs font-normal text-[#94A3B8]">· {rel.role} ({rel.species})</span>
                        </div>
                        <span className="font-mono-tabular text-xs text-[#E0A43E]">Affinity {rel.affinity}%</span>
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {actions.map((act) => (
                          <button
                            key={act.id}
                            type="button"
                            disabled={!!relationshipOffer(state,rel,act.id).lock}
                            onClick={() =>
                              runAction(
                                interactWithRelationship(state, rel.id, act.id),
                                act.id === 'argue' || act.id === 'breakup'
                                  ? 'defect'
                                  : act.id === 'ask_loan' || act.id === 'gift'
                                    ? 'credits'
                                    : 'heal'
                              )
                            }
                            className={`min-h-[32px] rounded-lg px-2.5 text-[11px] font-semibold border disabled:opacity-40 ${
                              act.id === 'argue' || act.id === 'breakup'
                                ? 'border-[#5A2D35] bg-[#221316] text-[#F4A6A6]'
                                : 'border-[#253142] bg-[#16202C] text-[#CBD5E1] hover:border-[#E0A43E]'
                            }`}
                          >
                            {act.label} · {relationshipOffer(state,rel,act.id).label}
                          </button>
                        ))}
                        {relationshipOffer(state,rel,'gift').lock &&
                          <FreeAlternative state={state} action="keepsake" person={rel} run={runAction}/>}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* 6. UNDERWORLD NOTORIETY & DEEP PRISON HUB */}
        {tab === 'underworld_hub' && (
          <div className="space-y-4">
            <div className="rounded-xl border border-[#3B262B] bg-[#161116] p-4 space-y-2.5">
              <div className="flex items-center justify-between">
                <div>
                  <div className="text-[11px] font-mono-tabular uppercase text-[#F07171]">Underworld Standing</div>
                  <div className="text-lg font-display font-bold text-white">{crimeRank}</div>
                </div>
                <span className="font-mono-tabular text-sm font-bold text-[#E0A43E]">
                  Notoriety {notoriety}/100
                </span>
              </div>
              <div className="h-2 rounded-full bg-[#24181E] overflow-hidden">
                <div className="h-full bg-gradient-to-r from-[#E0A43E] to-[#F07171]" style={{ width: `${notoriety}%` }} />
              </div>
              <div className="flex flex-wrap gap-2 pt-1">
                <button
                  type="button"
                  disabled={state.credits < 2500 || Boolean(state.prison) || !state.alive}
                  onClick={() => runAction(launderCredits(state), 'crime')}
                  className="min-h-[38px] rounded-lg border border-[#3C3222] bg-[#241D12] px-3 text-xs font-bold text-[#F4D18C] hover:border-[#E0A43E] disabled:opacity-40"
                >
                  Launder Credits &amp; Scrub Heat (-35 Heat · 2,500 cr)
                </button>
              </div>
            </div>

            {state.prison ? (
              <div className="rounded-xl border border-[#5A2429] bg-[#1C1013] p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="text-sm font-bold text-[#FF9C9C] inline-flex items-center gap-1.5">
                    <ShieldAlert className="w-4 h-4" />
                    Expanded Cellblock Actions ({state.prison.facilityName})
                  </div>
                  {state.prisonGang && (
                    <span className="font-mono-tabular text-[11px] text-[#E0A43E]">Gang: {state.prisonGang}</span>
                  )}
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  <button
                    type="button"
                    disabled={isOutOfActions(state)}
                    onClick={() => runAction(prisonYardWorkout(state), 'train')}
                    className="min-h-[42px] rounded-lg border border-[#2C3A4F] bg-[#15202D] text-xs font-semibold text-white inline-flex items-center justify-center gap-1.5 disabled:opacity-40"
                  >
                    <Dumbbell className="w-3.5 h-3.5 text-[#4EBA87]" /> Yard Workout
                  </button>
                  <button
                    type="button"
                    disabled={isOutOfActions(state) || state.credits < 3500}
                    onClick={() => runAction(bribePrisonGuard(state), 'credits')}
                    className="min-h-[42px] rounded-lg border border-[#3C3222] bg-[#241C11] text-xs font-semibold text-[#F4D18C] inline-flex items-center justify-center gap-1.5 disabled:opacity-40"
                  >
                    <Coins className="w-3.5 h-3.5" /> Bribe Guard (3.5k)
                  </button>
                  <button
                    type="button"
                    disabled={isOutOfActions(state) || state.credits < 6000}
                    onClick={() => runAction(hirePrisonLawyer(state), 'confirm')}
                    className="min-h-[42px] rounded-lg border border-[#233447] bg-[#102030] text-xs font-semibold text-[#7DD3FC] inline-flex items-center justify-center gap-1.5 disabled:opacity-40"
                  >
                    <Scale className="w-3.5 h-3.5" /> Holo-Lawyer (6k)
                  </button>
                  <button
                    type="button"
                    disabled={isOutOfActions(state) || Boolean(state.prisonGang)}
                    onClick={() => runAction(joinPrisonGang(state, 'Black Sun Cellblock'), 'crime')}
                    className="min-h-[42px] rounded-lg border border-[#4A2535] bg-[#24121B] text-xs font-semibold text-[#F4A6A6] inline-flex items-center justify-center gap-1.5 disabled:opacity-40"
                  >
                    <Users className="w-3.5 h-3.5" /> Join Prison Gang
                  </button>
                  <button
                    type="button"
                    disabled={isOutOfActions(state)}
                    onClick={() => runAction(startPrisonRiot(state), 'victory', 'hazard')}
                    className="min-h-[42px] rounded-lg bg-[#991B1B] text-xs font-bold text-white hover:bg-[#B91C1C] col-span-2 sm:col-span-2 disabled:opacity-40"
                  >
                    Start Cellblock Riot (ONE WAY OUT!)
                  </button>
                </div>
              </div>
            ) : (
              <div className="text-xs text-[#94A3B8]">
                Not currently incarcerated. Commit crimes from the Underworld Operations deck above to build Notoriety toward Galactic Kingpin!
              </div>
            )}
          </div>
        )}

        {/* 7. ENDGAME MEGASTRUCTURES, MEMOIRS, PHILANTHROPY & LIFE RIBBONS */}
        {tab === 'endgame' && (
          <div className="space-y-5">
            {/* Endgame Apex Actions */}
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                disabled={Boolean(state.memoirsPublished) || state.age < 35 || Boolean(state.prison) || !state.alive}
                onClick={() => runAction(publishHoloMemoirs(state), 'promote')}
                className="min-h-[40px] rounded-xl border border-[#3C3222] bg-[#241C11] px-3.5 text-xs font-bold text-[#F4D18C] hover:border-[#E0A43E] disabled:opacity-40"
              >
                {state.memoirsPublished ? 'Holo-Memoirs Published' : 'Publish Bestselling Holo-Memoirs (Age 35+)'}
              </button>
              <button
                type="button"
                disabled={state.credits < 10000 || Boolean(state.prison) || !state.alive}
                onClick={() => runAction(donateGalacticCharity(state, 10000), 'promote')}
                className="min-h-[40px] rounded-xl border border-[#243B35] bg-[#10241E] px-3.5 text-xs font-bold text-[#7BE3B5] hover:border-[#4EBA87] disabled:opacity-40"
              >
                Donate 10,000 cr to Galactic Relief
              </button>
            </div>

            {/* Endgame Megastructure Projects */}
            <div className="space-y-2">
              <div className="font-mono-tabular text-xs uppercase text-[#E0A43E]">
                Endgame Megastructures &amp; Empire Holdings
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                {(catalog.life.endgameProjects ?? []).map((proj) => {
                  const owned = (state.ownedEndgameProjectIds ?? []).includes(proj.id);
                  const tierLocked = playerTier < proj.minRankTier;
                  const forceLocked = Boolean(proj.requiresForceSensitive && !state.forceSensitive);
                  const creditsLocked = state.credits < proj.cost;
                  const disabled = owned || tierLocked || forceLocked || creditsLocked || Boolean(state.prison) || !state.alive;
                  const lockLabel = owned
                    ? 'Constructed'
                    : forceLocked
                      ? 'Requires Force Sensitivity'
                      : tierLocked
                        ? `Requires Tier ${proj.minRankTier}+ (Current: ${playerTier})`
                        : `Fund Project (${proj.cost.toLocaleString()} cr)`;
                  return (
                    <div key={proj.id} className="rounded-xl border border-[#2C3A4F] bg-[#0D131B] p-3.5 flex flex-col justify-between gap-2.5">
                      <div>
                        <div className="flex items-start justify-between gap-2">
                          <div className="text-sm font-bold text-white">{proj.name}</div>
                          <span className="font-mono-tabular text-[11px] text-[#E0A43E] shrink-0">
                            +{proj.legacyPoints} Leg.
                          </span>
                        </div>
                        <p className="text-xs text-[#94A3B8] mt-1">{proj.description}</p>
                        <div className="font-mono-tabular text-[11px] text-[#4EBA87] mt-1.5">
                          +{proj.annualIncome.toLocaleString()} cr/yr · Tier {proj.minRankTier}+ · {proj.cost.toLocaleString()} cr
                        </div>
                      </div>
                      <button
                        type="button"
                        disabled={disabled}
                        onClick={() => runAction(fundEndgameProject(state, proj.id, catalog), 'promote')}
                        className={`min-h-[38px] rounded-lg text-xs font-bold ${
                          owned
                            ? 'bg-[#122B22] text-[#4EBA87] border border-[#275442]'
                            : disabled
                              ? 'bg-[#151D27] text-[#5B6B7F] cursor-not-allowed'
                              : 'bg-[#E0A43E] text-[#0B0F14] hover:bg-[#EBBA61]'
                        }`}
                      >
                        {lockLabel}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* 20 BitLife-Style Life Ribbons */}
            <div className="space-y-2">
              <div className="font-mono-tabular text-xs uppercase text-[#7DD3FC]">
                Galactic Life Ribbons &amp; Achievements ({unlockedRibbons.size}/{ribbons.length})
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {ribbons.map((r) => {
                  const got = unlockedRibbons.has(r.id);
                  return (
                    <div
                      key={r.id}
                      title={r.description}
                      className={`rounded-xl border p-2.5 text-xs ${
                        got
                          ? 'border-[#E0A43E]/60 bg-[#221B10] text-white'
                          : 'border-[#1E2937] bg-[#0B1017] text-[#64748B]'
                      }`}
                    >
                      <div className="font-semibold flex items-center gap-1.5">
                        <Award className={`w-3.5 h-3.5 shrink-0 ${got ? 'text-[#E0A43E]' : 'text-[#475569]'}`} />
                        <span className="truncate">{r.name}</span>
                      </div>
                      <div className="text-[10px] mt-1 leading-snug opacity-85">{r.description}</div>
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
