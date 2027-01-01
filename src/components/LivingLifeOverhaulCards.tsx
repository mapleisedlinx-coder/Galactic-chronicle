import {activePredecessorDetention} from '../engine/dynasty/predecessorDetention';
import React, { useMemo, useState } from 'react';
import {
  Building2,
  GraduationCap,
  Heart,
  HeartHandshake,
  Home,
  ShieldAlert,
  Sparkles,
  Wrench,
} from 'lucide-react';
import type { CharacterState, PlanetaryDistrictId } from '../engine/types';
import type { ExpansionCommitFn } from './ExpansionPanels';
import {
  breedOwnedPets,
  enrollChildInAcademy,
  ensureLivingOverhaulState,
  maintainAllOwnedProperties,
  OVERHAUL_CATALOG,
  relocatePlanetaryDistrict,
  resolveNpcLifeCrisis,
  spendTimeWithAllRelatives,familyGatheringQuote,
  toggleEstateSteward,
} from '../engine/livingGalaxyOverhaul';
import { playDatapadTone } from '../engine/sound';
import { CollapsibleSection } from './CollapsibleSection';

interface OverhaulLifeCardProps {
  state: CharacterState;
  onCommitExpansionState?: ExpansionCommitFn;
}

export const FamilyOverhaulBar: React.FC<OverhaulLifeCardProps> = ({
  state,
  onCommitExpansionState,
}) => {
  const [expandedChildId, setExpandedChildId] = useState<string | null>(null);
  const gathering=useMemo(()=>familyGatheringQuote(state),[state]);

  if (!onCommitExpansionState) return null;

  const livingRels = state.relationships.filter((r) => r.alive !== false);
  const fallenRels = state.relationships.filter((r) => r.alive === false);
  const crisisRels = livingRels.filter((r) => r.detained || r.addiction);
  const academyChildren = livingRels.filter(
    (r) => r.isChild && (r.age ?? 0) >= 4 && (r.age ?? 0) <= 16
  );
  const alreadySpentAll=gathering.alreadySpent;

  const handleSpendAll = () => {
    const res = spendTimeWithAllRelatives(state);
    playDatapadTone(res.ok ? 'confirm' : 'alert');
    onCommitExpansionState(res.state, res.message);
  };

  const handleCrisis = (relId: string, action: 'visit' | 'bail' | 'intervention' | 'rehab') => {
    const res = resolveNpcLifeCrisis(state, relId, action);
    playDatapadTone(res.ok ? 'confirm' : 'alert');
    onCommitExpansionState(res.state, res.message);
  };

  const handleEnrollChild = (childId: string, academyId: string) => {
    const res = enrollChildInAcademy(state, childId, academyId);
    playDatapadTone(res.ok ? 'confirm' : 'alert');
    onCommitExpansionState(res.state, res.message);
    if (res.ok) setExpandedChildId(null);
  };

  return (
    <div className="space-y-3" data-testid="family-overhaul-bar">
      {/* One-Tap Spend Time With All */}
      <CollapsibleSection
        sectionKey="overhaul_family_gather_all"
        defaultOpen
        compact
        title="Gather with local family and friends"
        meta={`${gathering.contacts.length} local`}
        icon={<HeartHandshake className="w-4 h-4 text-[#E0A43E] shrink-0" aria-hidden="true" />}
        borderClass="border-[#243449]"
        bgClass="bg-[#0F1724]"
      >
        <div className="p-3.5 flex flex-wrap items-center justify-between gap-2.5">
          <p className="text-[11px] text-[#94A3B8] flex-1 min-w-[200px]">
            {gathering.lock||('Gather with '+gathering.contacts.length+' available contacts on your actual world (+8 affinity each, +Morale). Distant contacts can be reached by holo-call.')}
          </p>
          <button
            type="button"
            data-testid="spend-time-all-btn"
            disabled={!!gathering.lock}
            onClick={handleSpendAll}
            className="min-h-[44px] px-4 rounded-lg bg-[#E0A43E] text-[#090D12] text-xs font-bold hover:bg-[#EBBA61] disabled:opacity-40 whitespace-nowrap"
          >
            {alreadySpentAll ? 'Gathered This Year' : `Gather Locally (${gathering.contacts.length})`}
          </button>
        </div>
      </CollapsibleSection>

      {/* Autonomous NPC Crises (Detention / Spice Addiction) */}
      {crisisRels.length > 0 && (
        <CollapsibleSection
          sectionKey="overhaul_family_crises"
          defaultOpen
          compact
          testId="npc-crisis-panel"
          title="Active Family & Circle Crises"
          meta={`${crisisRels.length} Active`}
          metaAccentClass="text-[#FCA5A5]"
          icon={<ShieldAlert className="w-4 h-4 text-[#FCA5A5] shrink-0" aria-hidden="true" />}
          borderClass="border-[#5C292E]"
          bgClass="bg-[#191015]"
        >
          <div className="p-3.5 divide-y divide-[#2E1A20]">
            {crisisRels.map((rel) => (
              <div key={rel.id} className="py-2.5 first:pt-0 last:pb-0 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div>
                    <span className="font-semibold text-white">{rel.name}</span>
                    <span className="text-[#94A3B8] ml-1.5">· {rel.relationTitle ?? rel.role}</span>
                  </div>
                  <span className="font-mono-tabular text-[11px] text-[#FCA5A5]">
                    {rel.detained
                      ? `Detained (${rel.detentionReason ?? 'Sector Lockup'})`
                      : `Struggling with ${rel.addiction}`}
                  </span>
                </div>
                <div className="flex flex-wrap gap-2">
                  {rel.detained && (
                    <>
                      <button
                        type="button"
                        onClick={() => handleCrisis(rel.id, 'visit')}
                        className="min-h-[44px] px-3 rounded-lg border border-[#344A64] bg-[#121D2D] text-xs font-semibold text-[#CBD5E1] hover:text-white"
                      >
                        Visit Detention (+12 Bond)
                      </button>
                      {activePredecessorDetention(rel,state)?<span className="text-xs text-[#CBD5E1]">Recorded sentence: {activePredecessorDetention(rel,state)!.releaseYear-state.currentYear} year(s) remain.</span>:<button
                        type="button"
                        disabled={state.credits < (rel.bailCost ?? 1500)}
                        onClick={() => handleCrisis(rel.id, 'bail')}
                        className="min-h-[44px] px-3 rounded-lg bg-[#E0A43E] text-[#090D12] text-xs font-bold disabled:opacity-40"
                      >
                        Post Bail ({(rel.bailCost ?? 1500).toLocaleString()} cr)
                      </button>}
                    </>
                  )}
                  {rel.addiction && (
                    <>
                      <button
                        type="button"
                        onClick={() => handleCrisis(rel.id, 'intervention')}
                        className="min-h-[44px] px-3 rounded-lg border border-[#344A64] bg-[#121D2D] text-xs font-semibold text-[#CBD5E1] hover:text-white"
                      >
                        Stage Intervention
                      </button>
                      <button
                        type="button"
                        disabled={state.credits < 2200}
                        onClick={() => handleCrisis(rel.id, 'rehab')}
                        className="min-h-[44px] px-3 rounded-lg bg-[#4EBA87] text-[#071610] text-xs font-bold disabled:opacity-40"
                      >
                        Fund Med-Rehab (2,200 cr)
                      </button>
                    </>
                  )}
                </div>
              </div>
            ))}
          </div>
        </CollapsibleSection>
      )}

      {/* Child Development Academies */}
      {academyChildren.length > 0 && (
        <CollapsibleSection
          sectionKey="overhaul_family_academies"
          defaultOpen
          compact
          testId="child-academy-panel"
          title="Child Development Academies"
          subtitle="Shapes future heir stats and skills"
          meta={`${academyChildren.length} Eligible`}
          metaAccentClass="text-[#7DD3FC]"
          icon={<GraduationCap className="w-4 h-4 text-[#7DD3FC] shrink-0" aria-hidden="true" />}
          borderClass="border-[#1E2E42]"
          bgClass="bg-[#0D1522]"
        >
          <div className="p-3.5 space-y-2">
            {academyChildren.map((child) => {
              const currentAc = OVERHAUL_CATALOG.childAcademies.find((a) => a.id === child.academyId);
              const isOpen = expandedChildId === child.id;
              return (
                <div key={child.id} className="rounded-lg border border-[#1A2636] bg-[#101824] p-2.5 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="text-xs">
                      <span className="font-semibold text-white">{child.name}</span>
                      <span className="font-mono-tabular text-[11px] text-[#94A3B8] ml-1.5">
                        Age {child.age ?? 0} · {currentAc ? currentAc.name : 'No Academy Enrolled'}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setExpandedChildId(isOpen ? null : child.id)}
                      className="min-h-[40px] px-3 rounded-lg border border-[#2A3F57] bg-[#132032] text-[11px] font-semibold text-[#7DD3FC]"
                    >
                      {currentAc ? 'Switch Academy' : 'Enroll Child'}
                    </button>
                  </div>
                  {isOpen && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 pt-1">
                      {OVERHAUL_CATALOG.childAcademies.map((ac) => {
                        const lockedForce = ac.requiresForceSensitive && !child.forceSensitive && !state.forceSensitive;
                        const lockedAge = (child.age ?? 0) < ac.minAge || (child.age ?? 0) > ac.maxAge;
                        const canEnroll = !lockedForce && !lockedAge && state.credits >= ac.annualCost && child.academyId !== ac.id;
                        return (
                          <button
                            key={ac.id}
                            type="button"
                            disabled={!canEnroll}
                            onClick={() => handleEnrollChild(child.id, ac.id)}
                            className="min-h-[46px] p-2.5 rounded-lg border border-[#243449] bg-[#0C131F] text-left hover:border-[#38BDF8] disabled:opacity-40"
                          >
                            <div className="flex items-center justify-between gap-1 text-xs font-semibold text-white">
                              <span className="truncate">{ac.name}</span>
                              <span className="font-mono-tabular text-[11px] text-[#E0A43E] shrink-0">
                                {ac.annualCost.toLocaleString()} cr
                              </span>
                            </div>
                            <div className="text-[11px] text-[#94A3B8] mt-0.5">{ac.perkLabel}</div>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </CollapsibleSection>
      )}

      {/* Clean Collapsible Fallen Kin Memorial */}
      {fallenRels.length > 0 && (
        <CollapsibleSection
          sectionKey="overhaul_family_memorial"
          defaultOpen={false}
          compact
          title="Fallen Kin & Memorial Log"
          meta={`${fallenRels.length} Fallen`}
          metaAccentClass="text-[#94A3B8]"
          borderClass="border-[#1E2A3A]"
          bgClass="bg-[#0B111A]"
        >
          <div className="px-3.5 py-2.5 divide-y divide-[#16202E] text-xs">
            {fallenRels.map((rel) => (
              <div key={rel.id} className="py-1.5 flex flex-wrap items-center justify-between gap-2 text-[#94A3B8]">
                <span>
                  <strong className="text-[#CBD5E1]">{rel.name}</strong> · {rel.relationTitle ?? rel.role}
                </span>
                <span className="font-mono-tabular text-[11px]">
                  {rel.causeOfDeath ?? 'Joined the Force'}
                </span>
              </div>
            ))}
          </div>
        </CollapsibleSection>
      )}
    </div>
  );
};

export const DistrictAndStewardCard: React.FC<OverhaulLifeCardProps> = ({
  state,
  onCommitExpansionState,
}) => {
  const ovh = useMemo(() => ensureLivingOverhaulState(state), [state]);
  if (!onCommitExpansionState || state.age < 16) return null;

  const currentDist =
    OVERHAUL_CATALOG.planetaryDistricts.find((d) => d.id === ovh.currentDistrictId) ??
    OVERHAUL_CATALOG.planetaryDistricts[1];

  const handleMoveDistrict = (districtId: PlanetaryDistrictId) => {
    const res = relocatePlanetaryDistrict(state, districtId);
    playDatapadTone(res.ok ? 'confirm' : 'alert');
    onCommitExpansionState(res.state, res.message);
  };

  const handleToggleSteward = () => {
    const res = toggleEstateSteward(state);
    playDatapadTone('nav');
    onCommitExpansionState(res.state, res.message);
  };

  const handleMaintainAll = () => {
    const res = maintainAllOwnedProperties(state);
    playDatapadTone(res.ok ? 'confirm' : 'alert');
    onCommitExpansionState(res.state, res.message);
  };

  const holdingsCount =
    (state.ownedVenues?.length ?? 0) + (state.stronghold ? 1 : 0) + state.ownedAssetIds.length;

  return (
    <CollapsibleSection
      sectionKey="overhaul_life_district_steward"
      defaultOpen
      compact
      testId="district-and-steward-card"
      title={`${state.homeworld} Planetary District & Steward`}
      subtitle={`Current: ${currentDist.name} · Living Cost ×${currentDist.livingCostMult.toFixed(2)}`}
      meta={`${holdingsCount} holdings`}
      icon={<Building2 className="w-4 h-4 text-[#38BDF8] shrink-0" aria-hidden="true" />}
      borderClass="border-[#243449]"
      bgClass="bg-[#0E1622]"
    >
      <div className="p-3.5 space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          {OVERHAUL_CATALOG.planetaryDistricts.map((dist) => {
            const isCurrent = dist.id === ovh.currentDistrictId;
            const canAfford = state.credits >= dist.moveCost && state.alive && !state.prison;
            return (
              <button
                key={dist.id}
                type="button"
                data-testid={`district-btn-${dist.id}`}
                disabled={isCurrent || !canAfford}
                onClick={() => handleMoveDistrict(dist.id)}
                className={`min-h-[54px] p-2.5 rounded-lg border text-left transition-colors ${
                  isCurrent
                    ? 'border-[#38BDF8] bg-[#102438] text-white'
                    : 'border-[#223145] bg-[#101824] text-[#CBD5E1] hover:border-[#E0A43E] disabled:opacity-45'
                }`}
              >
                <div className="flex items-center justify-between gap-2 text-xs font-semibold">
                  <span className="truncate">{dist.name}</span>
                  <span className="font-mono-tabular text-[11px] text-[#E0A43E] shrink-0">
                    {isCurrent ? 'Home' : `${dist.moveCost.toLocaleString()} cr`}
                  </span>
                </div>
                <div className="font-mono-tabular text-[10px] text-[#94A3B8] mt-0.5">
                  Cost ×{dist.livingCostMult.toFixed(2)} · Morale {dist.annualMoraleDelta >= 0 ? `+${dist.annualMoraleDelta}` : dist.annualMoraleDelta}/yr
                </div>
              </button>
            );
          })}
        </div>

        {/* Estate Steward & Maintain All Holdings QoL */}
        <div className="border-t border-[#1C2838] pt-3 flex flex-wrap items-center justify-between gap-2">
          <div className="text-xs text-[#CBD5E1] flex items-center gap-1.5">
            <Home className="w-3.5 h-3.5 text-[#4EBA87] shrink-0" aria-hidden="true" />
            <span>Estate Management ({holdingsCount} holdings)</span>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              data-testid="estate-steward-toggle-btn"
              onClick={handleToggleSteward}
              className={`min-h-[44px] px-3 rounded-lg border text-xs font-semibold ${
                ovh.estateStewardEnabled
                  ? 'border-[#4EBA87] bg-[#0D251E] text-[#86EFAC]'
                  : 'border-[#2B3D54] bg-[#111A27] text-[#CBD5E1]'
              }`}
            >
              {ovh.estateStewardEnabled ? 'Droid Steward: Active' : 'Enable Droid Steward'}
            </button>
            <button
              type="button"
              data-testid="maintain-all-holdings-btn"
              disabled={holdingsCount === 0 || !state.alive}
              onClick={handleMaintainAll}
              className="min-h-[44px] px-3 rounded-lg bg-[#E0A43E] text-[#090D12] text-xs font-bold inline-flex items-center gap-1.5 disabled:opacity-40"
            >
              <Wrench className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Maintain All</span>
            </button>
          </div>
        </div>
      </div>
    </CollapsibleSection>
  );
};

export const PetBreedingCard: React.FC<OverhaulLifeCardProps> = ({
  state,
  onCommitExpansionState,
}) => {
  const pets = state.ownedPets ?? [];
  const [petAId, setPetAId] = useState<string>(pets[0]?.id ?? '');
  const [petBId, setPetBId] = useState<string>(pets[1]?.id ?? '');
  const [offspringName, setOffspringName] = useState('');
  const ovh = useMemo(() => ensureLivingOverhaulState(state), [state]);

  if (!onCommitExpansionState || pets.length < 2) return null;

  const effA = pets.some((p) => p.id === petAId) ? petAId : pets[0].id;
  const effB =
    pets.some((p) => p.id === petBId && p.id !== effA)
      ? petBId
      : (pets.find((p) => p.id !== effA)?.id ?? pets[1].id);
  const bredThisYear = ovh.lastPetBredYear === state.currentYear;

  const handleBreed = () => {
    const res = breedOwnedPets(state, effA, effB, offspringName);
    playDatapadTone(res.ok ? 'victory' : 'alert');
    onCommitExpansionState(res.state, res.message);
    if (res.ok) setOffspringName('');
  };

  return (
    <CollapsibleSection
      sectionKey="overhaul_life_pet_breeding"
      defaultOpen
      compact
      testId="pet-breeding-card"
      title="Companion Creature Breeding"
      meta={`${pets.length}/6 Menagerie`}
      metaAccentClass="text-[#F472B6]"
      icon={<Heart className="w-4 h-4 text-[#F472B6] shrink-0" aria-hidden="true" />}
      borderClass="border-[#243449]"
      bgClass="bg-[#0F1724]"
    >
      <div className="p-3.5 space-y-2.5">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
          <select
            value={effA}
            onChange={(e) => setPetAId(e.target.value)}
            className="min-h-[44px] rounded-lg border border-[#26384E] bg-[#0B111A] px-2.5 text-xs text-white"
          >
            {pets.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name} ({p.species})
              </option>
            ))}
          </select>
          <select
            value={effB}
            onChange={(e) => setPetBId(e.target.value)}
            className="min-h-[44px] rounded-lg border border-[#26384E] bg-[#0B111A] px-2.5 text-xs text-white"
          >
            {pets
              .filter((p) => p.id !== effA)
              .map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} ({p.species})
                </option>
              ))}
          </select>
          <input
            type="text"
            value={offspringName}
            onChange={(e) => setOffspringName(e.target.value)}
            placeholder="Name newborn (optional)"
            maxLength={28}
            className="min-h-[44px] rounded-lg border border-[#26384E] bg-[#0B111A] px-2.5 text-xs text-white placeholder-[#64748B]"
          />
        </div>
        <button
          type="button"
          data-testid="breed-pets-btn"
          disabled={bredThisYear || pets.length >= 6 || !state.alive}
          onClick={handleBreed}
          className="w-full sm:w-auto min-h-[44px] px-4 rounded-lg bg-[#E0A43E] text-[#090D12] text-xs font-bold inline-flex items-center justify-center gap-1.5 disabled:opacity-40"
        >
          <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
          <span>{bredThisYear ? 'Bred This Year' : 'Breed Companions'}</span>
        </button>
      </div>
    </CollapsibleSection>
  );
};
