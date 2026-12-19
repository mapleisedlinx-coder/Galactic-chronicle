import { DirectoryContext } from './wayfinding';
import { isOutOfActions } from '../engine/actionPoints';
import React from 'react';
import { PawPrint } from 'lucide-react';
import { CollapsibleSection } from './CollapsibleSection';
import { PetBreedingCard } from './LivingLifeOverhaulCards';
import { PetCreaturePortraitSvg } from './CommodityAndCompanionSvg';
import type { ExpansionCommitFn } from './ExpansionPanels';
import type { DatapadToneKind } from '../engine/sound';
import type { CharacterState, GameCatalog } from '../engine/types';
import {
  DROID_WORKSHOP_CATALOG,
  EXOTIC_CREATURES_CATALOG,
  adoptPet,
  bondWithExoticCreature,
  buildOrPurchaseCustomDroid,
  executeCustomDroidTask,
  interactWithPet,
  tameExoticCreature,
  upgradeCustomDroid,
} from '../engine/engine';

function SignalLink() {
  const link = React.useContext(DirectoryContext).find(d => d.id === 'jump-signal' && !d.locked);
  return link ? (
    <button type="button" data-testid="workshop-signal" onClick={link.action}
      className="w-full rounded-xl border border-teal-400/40 bg-teal-950/40 p-3 text-left text-sm font-semibold text-teal-200">
      Ghost Signal · Launch a salvage flight ↗
      <span className="block text-xs font-normal text-slate-200">Bring back a recorder and at least one pod to earn a rescue mark and +75 cr/year for your droid.</span>
    </button>
  ) : null;
}

interface LifePetsAndDroidsSectionProps {
  state: CharacterState;
  catalog: GameCatalog;
  open: boolean;
  onToggle: () => void;
  onRunExpansion: (
    res: { state: CharacterState; success: boolean; message: string },
    winTone?: DatapadToneKind,
    failTone?: DatapadToneKind
  ) => void;
  onCommitExpansionState?: ExpansionCommitFn;
}

export const LifePetsAndDroidsSection: React.FC<LifePetsAndDroidsSectionProps> = ({
  state,
  catalog,
  open,
  onToggle,
  onRunExpansion,
  onCommitExpansionState,
}) => (
  <CollapsibleSection
    id="life-pets"
    testId="life-pets-section"
    title="Pets & Companion Droids"
    subtitle="Adopt creatures and droids across the galaxy for morale and combat bonuses"
    meta={`${(state.ownedPets ?? []).length}/6 Bonded`}
    metaAccentClass="text-[#4EBA87]"
    icon={<PawPrint className="w-5 h-5 text-[#4EBA87]" aria-hidden="true" />}
    open={open}
    onToggle={onToggle}
  >
    <div className="p-4 sm:p-5 space-y-4">
      <PetBreedingCard state={state} onCommitExpansionState={onCommitExpansionState} />
      {(state.ownedPets ?? []).length > 0 && (
        <div className="space-y-2">
          <div className="font-mono-tabular text-xs uppercase text-[#4EBA87]">
            Bonded Companions ({(state.ownedPets ?? []).length}/6)
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
            {(state.ownedPets ?? []).map((pet, petIdx) => {
              const ownedPetGallery = (state.ownedPets ?? []).map((p) => ({
                kind: 'svg' as const,
                svgVariant: 'creature' as const,
                id: p.id,
                name: p.name,
                species: p.species,
                title: p.name,
                subtitle: `${p.species} · Age ${p.age}/${p.maxLifespan}`,
              }));
              return (
                <div key={pet.id} className="rounded-xl border border-[#243B35] bg-[#0D1619] p-3.5 space-y-2.5">
                  <div className="flex items-center justify-between gap-2.5">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <PetCreaturePortraitSvg
                        id={pet.id}
                        name={pet.name}
                        species={pet.species}
                        size={44}
                        lightboxTitle={pet.name}
                        lightboxSubtitle={`${pet.species} · Age ${pet.age}/${pet.maxLifespan}`}
                        lightboxGallery={ownedPetGallery}
                        lightboxIndex={petIdx}
                        className="shrink-0"
                      />
                      <div className="min-w-0">
                        <div className="text-sm font-bold text-white truncate">{pet.name}</div>
                        <div className="text-[11px] font-mono-tabular text-[#94A3B8]">
                          {pet.species} · Age {pet.age}/{pet.maxLifespan} · Upkeep {pet.annualUpkeep} cr/yr
                        </div>
                      </div>
                    </div>
                    <span className="font-mono-tabular text-xs text-[#4EBA87] shrink-0">
                      Happy {pet.happiness}%
                    </span>
                  </div>
                  <div className="grid grid-cols-3 gap-1.5">
                    <button
                      type="button"
                      disabled={isOutOfActions(state) || Boolean(state.prison)}
                      onClick={() => onRunExpansion(interactWithPet(state, pet.id, 'play'), 'heal')}
                      className="min-h-[36px] rounded-lg border border-[#2C3A4F] bg-[#16202C] text-[11px] font-semibold text-white hover:border-[#4EBA87] disabled:opacity-40"
                    >
                      Play
                    </button>
                    <button
                      type="button"
                      disabled={isOutOfActions(state) || Boolean(state.prison)}
                      onClick={() => onRunExpansion(interactWithPet(state, pet.id, 'train'), 'train')}
                      className="min-h-[36px] rounded-lg border border-[#2C3A4F] bg-[#16202C] text-[11px] font-semibold text-white hover:border-[#E0A43E] disabled:opacity-40"
                    >
                      Train
                    </button>
                    <button
                      type="button"
                      disabled={isOutOfActions(state) || state.credits < 180 || Boolean(state.prison)}
                      onClick={() => onRunExpansion(interactWithPet(state, pet.id, 'treat'), 'heal')}
                      className="min-h-[36px] rounded-lg border border-[#2C3A4F] bg-[#16202C] text-[11px] font-semibold text-white hover:border-[#4EA8DE] disabled:opacity-40"
                    >
                      Vet (180)
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
        {(catalog.life.pets ?? []).map((p, petCatalogIdx) => {
          const minAge = p.minAge ?? 4;
          const ageLocked = state.age < minAge;
          const disabled =
            ageLocked ||
            state.credits < p.price ||
            (state.ownedPets ?? []).length >= 6 ||
            Boolean(state.prison) ||
            !state.alive;
          const petCatalogGallery = (catalog.life.pets ?? []).map((item) => ({
            kind: 'svg' as const,
            svgVariant: 'creature' as const,
            id: item.id,
            name: item.name,
            species: item.species,
            title: item.name,
            subtitle: `${item.species} · ${item.price.toLocaleString()} cr`,
          }));
          return (
            <div key={p.id} className="rounded-xl border border-[#223042] bg-[#0D131B] p-3 flex flex-col justify-between gap-2">
              <div className="flex items-start gap-2.5">
                <PetCreaturePortraitSvg
                  id={p.id}
                  name={p.name}
                  species={p.species}
                  size={42}
                  lightboxTitle={p.name}
                  lightboxSubtitle={`${p.species} · ${p.price.toLocaleString()} cr`}
                  lightboxGallery={petCatalogGallery}
                  lightboxIndex={petCatalogIdx}
                  className="shrink-0 mt-0.5"
                />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-semibold text-white truncate">{p.name}</span>
                    <span className="font-mono-tabular text-xs text-[#E0A43E] shrink-0">{p.price.toLocaleString()} cr</span>
                  </div>
                  <p className="text-xs text-[#94A3B8] mt-1">{p.description}</p>
                  <div className="font-mono-tabular text-[11px] text-[#7B8BA0] mt-1">
                    Age {minAge}+ · +{p.moraleBonus} Morale · +{p.combatBonus} Combat · {p.annualUpkeep} cr/yr
                  </div>
                </div>
              </div>
              <button
                type="button"
                disabled={disabled}
                onClick={() => onRunExpansion(adoptPet(state, p.id, catalog), 'promote')}
                className="min-h-[38px] rounded-lg bg-[#E0A43E] text-xs font-bold text-[#0B0F14] hover:bg-[#EBBA61] disabled:bg-[#151D27] disabled:text-[#5B6B7F]"
              >
                {ageLocked ? `Requires Age ${minAge}+` : `Adopt ${p.name}`}
              </button>
            </div>
          );
        })}
      </div>

      {/* Personal Droid Workshop */}
      {onCommitExpansionState && (
        <div
          data-testid="droid-workshop-section"
          className="rounded-xl border border-[#243B4E] bg-[#0B111A] p-3.5 space-y-3"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="text-xs font-bold uppercase tracking-wider text-[#38BDF8]">
                Personal Droid Workshop ({(state.customDroids ?? []).length}/4 Active Units)
              </div>
              <p className="text-[11px] text-[#94A3B8]">
                Assemble custom droids with unwiped heuristic memory cores that pass down intact to your heirs across generations.
              </p>
            </div>
          </div>

          <SignalLink />
          {(state.customDroids ?? []).length > 0 && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
              {(state.customDroids ?? []).map((droid, droidIdx) => {
                const modelDef = DROID_WORKSHOP_CATALOG.find((m) => m.id === droid.modelId);
                const taskDoneThisYear = droid.lastTaskYear === state.currentYear;
                const nextUpgradeCost = droid.markLevel === 1 ? 950 : 1850;
                const droidGallery = (state.customDroids ?? []).map((d) => ({
                  kind: 'svg' as const,
                  svgVariant: 'creature' as const,
                  id: d.id,
                  name: d.designation,
                  species: `droid ${d.modelName}`,
                  title: d.designation,
                  subtitle: `${d.modelName} · ${d.personalityQuirk}`,
                }));
                return (
                  <div
                    key={droid.id}
                    data-testid={`active-custom-droid-${droid.id}`}
                    className="rounded-xl border border-[#27465E] bg-[#0F1824] p-3 space-y-2"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-start gap-2.5 min-w-0">
                        <PetCreaturePortraitSvg
                          id={droid.id}
                          name={droid.designation}
                          species={`droid ${droid.modelName}`}
                          size={42}
                          lightboxTitle={droid.designation}
                          lightboxSubtitle={`${droid.modelName} · ${droid.personalityQuirk}`}
                          lightboxGallery={droidGallery}
                          lightboxIndex={droidIdx}
                          className="shrink-0 mt-0.5"
                        />
                        <div className="min-w-0">
                          <div className="text-sm font-bold text-white flex items-center gap-1.5 flex-wrap">
                            <span>{droid.designation}</span>
                            <span className="rounded bg-[#182B3C] px-1.5 py-0.5 font-mono-tabular text-[10px] text-[#38BDF8]">
                              Mk {droid.markLevel === 1 ? 'I' : droid.markLevel === 2 ? 'II' : 'III'}
                            </span>
                          </div>
                          <div className="font-mono-tabular text-[11px] text-[#94A3B8]">
                            {droid.modelName} · {droid.personalityQuirk}
                          </div>
                        </div>
                      </div>
                      <span className="font-mono-tabular text-xs font-semibold text-[#4EBA87] shrink-0">
                        +{droid.annualDividend} cr/yr
                      </span>
                    </div>
                    <div className="font-mono-tabular text-[11px] text-[#7DD3FC]">
                      {!!droid.rescueMarks && <div className="text-teal-200">Rescue marks · {droid.rescueMarks} · +{droid.rescueMarks * 75} cr/yr included</div>}
                      Unwiped Memory: {droid.memoryYearsIntact} yr{droid.memoryYearsIntact === 1 ? '' : 's'} (Gen {droid.inheritedFromGeneration}) · {droid.passiveBonusLabel}
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 pt-1">
                      <button
                        type="button"
                        data-testid={`droid-task-btn-${droid.id}`}
                        disabled={
                          state.age < 14 ||
                          taskDoneThisYear ||
                          isOutOfActions(state) ||
                          Boolean(state.prison) ||
                          !state.alive
                        }
                        onClick={() => {
                          const res = executeCustomDroidTask(
                            state,
                            droid.id,
                            modelDef?.signatureTaskId ?? 'slice_terminal'
                          );
                          onRunExpansion(
                            { state: res.state, success: res.state !== state, message: res.summary },
                            'train'
                          );
                        }}
                        className="min-h-[36px] rounded-lg border border-[#2B4C66] bg-[#162736] px-2.5 text-[11px] font-semibold text-[#7DD3FC] hover:border-[#38BDF8] disabled:opacity-40"
                      >
                        {state.age < 14
                          ? 'Requires Age 14+'
                          : taskDoneThisYear
                            ? 'Task Complete This Year'
                            : modelDef?.signatureTaskLabel ?? 'Run Field Protocol'}
                      </button>
                      <button
                        type="button"
                        data-testid={`droid-upgrade-btn-${droid.id}`}
                        disabled={
                          state.age < 14 ||
                          droid.markLevel >= 3 ||
                          state.credits < nextUpgradeCost ||
                          Boolean(state.prison) ||
                          !state.alive
                        }
                        onClick={() => {
                          const res = upgradeCustomDroid(state, droid.id);
                          onRunExpansion(
                            { state: res.state, success: res.state !== state, message: res.summary },
                            'promote'
                          );
                        }}
                        className="min-h-[36px] rounded-lg border border-[#3C3222] bg-[#221B12] px-2.5 text-[11px] font-semibold text-[#F4D18C] hover:border-[#E0A43E] disabled:opacity-40"
                      >
                        {droid.markLevel >= 3
                          ? 'Peak Mk III Core'
                          : state.age < 14
                            ? 'Requires Age 14+'
                            : `Upgrade Mk ${droid.markLevel + 1 === 2 ? 'II' : 'III'} (${nextUpgradeCost.toLocaleString()} cr)`}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
            {DROID_WORKSHOP_CATALOG.map((model) => {
              const bayFull = (state.customDroids ?? []).length >= 4;
              const cantAfford = state.credits < model.cost;
              const ageLocked = state.age < 14;
              return (
                <div
                  key={model.id}
                  className="rounded-xl border border-[#1E2D3D] bg-[#0E1520] p-3 flex flex-col justify-between gap-2"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-white">{model.name}</span>
                      <span className="font-mono-tabular text-xs font-semibold text-[#E0A43E]">
                        {model.cost.toLocaleString()} cr
                      </span>
                    </div>
                    <p className="text-[11px] text-[#94A3B8] mt-1">{model.description}</p>
                    <div className="font-mono-tabular text-[11px] text-[#4EBA87] mt-1">
                      {model.passiveBonusLabel} · +{model.baseAnnualDividend} cr/yr dividend
                    </div>
                  </div>
                  <button
                    type="button"
                    data-testid={`build-droid-${model.id}`}
                    disabled={ageLocked || bayFull || cantAfford || Boolean(state.prison) || !state.alive}
                    onClick={() => {
                      const res = buildOrPurchaseCustomDroid(state, model.id);
                      onRunExpansion(
                        { state: res.state, success: res.state !== state, message: res.summary },
                        'promote'
                      );
                    }}
                    className="min-h-[36px] rounded-lg bg-[#38BDF8] text-xs font-bold text-[#0B0F14] hover:bg-[#7DD3FC] disabled:bg-[#151D27] disabled:text-[#5B6B7F]"
                  >
                    {ageLocked
                      ? 'Requires Age 14+'
                      : bayFull
                        ? 'Droid Bay Full (4/4)'
                        : `Assemble ${model.defaultPrefix} Unit`}
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Exotic Star Wars Creatures Menagerie */}
      {onCommitExpansionState && (
        <div
          data-testid="exotic-creatures-section"
          className="rounded-xl border border-[#243B35] bg-[#0B1414] p-3.5 space-y-3"
        >
          <div>
            <div className="text-xs font-bold uppercase tracking-wider text-[#4EBA87]">
              Exotic Star Wars Creatures Menagerie ({(state.tamedCreatures ?? []).length}/{EXOTIC_CREATURES_CATALOG.length} Tamed)
            </div>
            <p className="text-[11px] text-[#94A3B8]">
              Imprint iconic planet-authentic creatures—from Loth-cats and Voorpaks to Blurrg mounts and Juvenile Rancors.
            </p>
          </div>

          {(state.tamedCreatures ?? []).length > 0 && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
              {(state.tamedCreatures ?? []).map((creature) => (
                <div
                  key={creature.id}
                  className="rounded-xl border border-[#284D42] bg-[#0E1C19] p-3 flex items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <div className="text-sm font-bold text-white">
                      {creature.name} ({creature.speciesName})
                    </div>
                    <div className="font-mono-tabular text-[11px] text-[#86EFAC]">
                      Bond {creature.bondLevel}% · +{creature.moraleBonus} Morale · +{creature.combatBonus} Combat · {creature.annualUpkeep} cr/yr
                    </div>
                  </div>
                  <button
                    type="button"
                    data-testid={`bond-creature-${creature.speciesId}`}
                    disabled={state.age < 18 || isOutOfActions(state) || Boolean(state.prison) || !state.alive}
                    onClick={() => {
                      const res = bondWithExoticCreature(state, creature.id);
                      onRunExpansion(
                        { state: res.state, success: res.state !== state, message: res.summary },
                        'heal'
                      );
                    }}
                    className="min-h-[36px] rounded-lg border border-[#2E5B4E] bg-[#142923] px-3 text-xs font-bold text-[#86EFAC] hover:border-[#4EBA87] disabled:opacity-40 shrink-0"
                  >
                    {state.age < 18 ? 'Age 18+' : 'Patrol & Bond'}
                  </button>
                </div>
              ))}
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
            {EXOTIC_CREATURES_CATALOG.map((creatureDef) => {
              const alreadyTamed = (state.tamedCreatures ?? []).some(
                (c) => c.speciesId === creatureDef.id
              );
              const ageLocked = state.age < 18;
              const disabled =
                ageLocked ||
                alreadyTamed ||
                state.credits < creatureDef.tameCost ||
                Boolean(state.prison) ||
                !state.alive;
              return (
                <div
                  key={creatureDef.id}
                  className="rounded-xl border border-[#1E2E2B] bg-[#0D1414] p-3 flex flex-col justify-between gap-2"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-white">{creatureDef.name}</span>
                      <span className="font-mono-tabular text-xs text-[#E0A43E]">
                        {creatureDef.tameCost.toLocaleString()} cr
                      </span>
                    </div>
                    <p className="text-[11px] text-[#94A3B8] mt-1">{creatureDef.description}</p>
                    <div className="font-mono-tabular text-[11px] text-[#4EBA87] mt-1">
                      Homeworld: {creatureDef.homeworld} · +{creatureDef.moraleBonus} Morale · +{creatureDef.combatBonus} Combat · +{creatureDef.charismaBonus} Charisma
                    </div>
                  </div>
                  <button
                    type="button"
                    data-testid={`tame-creature-${creatureDef.id}`}
                    disabled={disabled}
                    onClick={() => {
                      const res = tameExoticCreature(state, creatureDef.id);
                      onRunExpansion(
                        { state: res.state, success: res.state !== state, message: res.summary },
                        'promote'
                      );
                    }}
                    className="min-h-[36px] rounded-lg bg-[#4EBA87] text-xs font-bold text-[#0B0F14] hover:bg-[#6EE7B7] disabled:bg-[#151D27] disabled:text-[#5B6B7F]"
                  >
                    {alreadyTamed
                      ? 'Tamed & Bonded'
                      : ageLocked
                        ? 'Requires Age 18+'
                        : `Tame ${creatureDef.name}`}
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  </CollapsibleSection>
);
