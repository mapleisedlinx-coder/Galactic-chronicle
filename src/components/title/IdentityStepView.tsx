import { CollapsibleSection } from '../CollapsibleSection';
import { Dice5, Search } from 'lucide-react';
import { CHARACTER_GENDERS, getGenderLabel, getSpeciesHeritageProfile } from '../../engine/engine';
import type { ForceSensitivityMode, NameGenerationStyle } from '../../engine/characterRandomizer';
import { STARTING_AGE_PRESETS } from '../../engine/youthFastTrack';
import { getEraPacingGuidance } from '../../engine/simulation/eraPacing';
import { playDatapadTone } from '../../engine/sound';
import { CharacterAvatar } from '../CharacterAvatar';
import type { useTitleScreen } from './useTitleScreen';

type Props = Pick<ReturnType<typeof useTitleScreen>,
  | 'viewMode'
  | 'speciesId'
  | 'setSpeciesId'
  | 'homeworld'
  | 'setHomeworld'
  | 'factionId'
  | 'nameStyle'
  | 'name'
  | 'setName'
  | 'suggestedNames'
  | 'forceMode'
  | 'setForceMode'
  | 'gender'
  | 'setGender'
  | 'sandboxRules'
  | 'setSandboxRules'
  | 'homeworldQuery'
  | 'setHomeworldQuery'
  | 'selectedEra'
  | 'selectedSpecies'
  | 'handleRandomizeName'
  | 'handleSelectNameStyle'
>;

export function IdentityStepView({ panel }: { panel: Props }) {
  const {
    viewMode,
    speciesId,
    setSpeciesId,
    homeworld,
    setHomeworld,
    factionId,
    nameStyle,
    name,
    setName,
    suggestedNames,
    forceMode,
    setForceMode,
    gender,
    setGender,
    sandboxRules,
    setSandboxRules,
    homeworldQuery,
    setHomeworldQuery,
    selectedEra,
    selectedSpecies,
    handleRandomizeName,
    handleSelectNameStyle,
  } = panel;
  const selectedStartingAge = sandboxRules.startingAge ?? 0;

  return (
    <>
          {viewMode === 'step2' && (
            <div className="space-y-6" data-testid="creator-step-2">
              {/* Live Portrait Dossier Header */}
              <div className="sb-mobile-portrait rounded-lg border border-white/[0.12] bg-[#11151B] p-4 flex items-center gap-4">
                <CharacterAvatar
                  name={name || 'Citizen'}
                  gender={gender}
                  speciesId={speciesId} droidChassis={speciesId==='droid'&&selectedEra.id==='clone_wars'&&factionId==='cis_separatists'?'battle':undefined} eraId={selectedEra.id}
                  factionId={factionId}
                  age={selectedStartingAge}
                  forceSensitive={forceMode === 'yes'}
                  forceAlignment={0}
                  forceLevel={forceMode === 'yes' ? 35 : 0}
                  size="lg"
                />
                <div className="min-w-0 space-y-1">
                  <div className="font-mono-tabular text-[11px] text-[#D98A2B]">
                    CITIZEN DOSSIER · {selectedEra.name} · AGE {selectedStartingAge}
                  </div>
                  <div className="font-display text-2xl font-bold text-[#ECEFF4] truncate">
                    {name.trim() || 'Unnamed Citizen'}
                  </div>
                  <div className="font-mono-tabular text-xs text-[#96A3B3]">
                    {selectedSpecies?.name} · {homeworld} · {getGenderLabel(gender)}
                  </div>
                </div>
              </div>

              {/* Name & Generator */}
              <CollapsibleSection
                sectionKey="creator_character_name"
                defaultOpen={true}
                title="Character Name"
                meta={name.trim() || 'Unnamed'}
                borderClass="border-white/[0.1]"
                bgClass="bg-[#11151B]"
                compact
              >
                <div className="p-4 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <label htmlFor="character-name-input" className="text-xs font-semibold text-[#CBD5E1]">
                      Given &amp; Family Name
                    </label>
                    <button
                      type="button"
                      onClick={handleRandomizeName}
                      className="min-h-[38px] px-3 rounded-md border border-white/[0.12] bg-[#090B0E] text-xs font-semibold text-[#D98A2B] inline-flex items-center gap-1.5"
                    >
                      <Dice5 className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Reroll Name</span>
                    </button>
                  </div>
                  <input
                    id="character-name-input"
                    data-testid="character-name-input"
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    maxLength={40}
                    placeholder="Enter character name"
                    className="w-full min-h-[46px] rounded-md border border-white/[0.15] bg-[#090B0E] px-3.5 text-sm font-medium text-[#ECEFF4] focus:border-[#D98A2B] focus:outline-none"
                  />
                  <div className="flex flex-wrap gap-1.5">
                    {(
                      [
                        { id: 'species_era', label: 'Lore Matched' },
                        { id: 'core_world', label: 'Core World' },
                        { id: 'outer_rim', label: 'Outer Rim' },
                        { id: 'force_mystic', label: 'Force Mystic' },
                      ] as Array<{ id: NameGenerationStyle; label: string }>
                    ).map((st) => (
                      <button
                        key={st.id}
                        type="button"
                        onClick={() => handleSelectNameStyle(st.id)}
                        className={`min-h-[34px] px-2.5 rounded-md border text-[11px] font-semibold ${
                          nameStyle === st.id
                            ? 'border-[#D98A2B] bg-[#D98A2B]/15 text-[#F4D18C]'
                            : 'border-white/[0.08] bg-[#090B0E] text-[#96A3B3]'
                        }`}
                      >
                        {st.label}
                      </button>
                    ))}
                  </div>
                  <div className="flex flex-wrap gap-1.5 pt-1 border-t border-white/[0.06]">
                    {suggestedNames.map((sug) => (
                      <button
                        key={sug}
                        type="button"
                        onClick={() => {
                          playDatapadTone('nav');
                          setName(sug);
                        }}
                        className="min-h-[34px] px-2.5 rounded-md border border-white/[0.08] bg-[#090B0E] text-xs text-[#CBD5E1] hover:border-[#D98A2B]"
                      >
                        {sug}
                      </button>
                    ))}
                  </div>
                </div>
              </CollapsibleSection>

              {/* Gender & Force Sensitivity */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <CollapsibleSection
                  sectionKey="creator_gender"
                  defaultOpen={true}
                  title="Gender"
                  meta={getGenderLabel(gender)}
                  borderClass="border-white/[0.1]"
                  bgClass="bg-[#11151B]"
                  compact
                >
                  <div className="p-4">
                    <div className="grid grid-cols-3 gap-2">
                      {CHARACTER_GENDERS.map((g) => (
                        <button
                          key={g}
                          type="button"
                          onClick={() => {
                            playDatapadTone('nav');
                            setGender(g);
                          }}
                          className={`min-h-[44px] rounded-md border text-xs font-semibold ${
                            gender === g
                              ? 'border-[#D98A2B] bg-[#D98A2B]/15 text-[#F4D18C]'
                              : 'border-white/[0.1] bg-[#090B0E] text-[#96A3B3]'
                          }`}
                        >
                          {getGenderLabel(g)}
                        </button>
                      ))}
                    </div>
                  </div>
                </CollapsibleSection>

                <CollapsibleSection
                  sectionKey="creator_force_sensitivity"
                  defaultOpen={true}
                  title="Force Sensitivity"
                  meta={
                    forceMode === 'yes'
                      ? 'Force-Attuned'
                      : forceMode === 'no'
                        ? 'Non-Force'
                        : 'Chance'
                  }
                  metaAccentClass="text-[#6BA8D9]"
                  borderClass="border-white/[0.1]"
                  bgClass="bg-[#11151B]"
                  compact
                >
                  <div className="p-4">
                    <div className="grid grid-cols-3 gap-2">
                      {(
                        [
                          { id: 'random', label: 'Chance' },
                          { id: 'yes', label: 'Force-Attuned' },
                          { id: 'no', label: 'Non-Force' },
                        ] as Array<{ id: ForceSensitivityMode; label: string }>
                      ).map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => {
                            playDatapadTone('nav');
                            setForceMode(opt.id);
                          }}
                          className={`min-h-[44px] px-2 rounded-md border text-xs font-semibold ${
                            forceMode === opt.id
                              ? 'border-[#6BA8D9] bg-[#6BA8D9]/15 text-[#BAE6FD]'
                              : 'border-white/[0.1] bg-[#090B0E] text-[#96A3B3]'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </CollapsibleSection>
              </div>

              {/* Starting Age Preset */}
              <CollapsibleSection
                sectionKey="creator_starting_age"
                defaultOpen={true}
                title="Starting Age & Pacing"
                meta={`Age ${selectedStartingAge}`}
                metaAccentClass="text-[#F4D18C]"
                borderClass="border-white/[0.1]"
                bgClass="bg-[#11151B]"
                compact
              >
                <div className="p-4 space-y-2" data-testid="starting-age-selector">
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    {STARTING_AGE_PRESETS.map((preset) => {
                      const active = selectedStartingAge === preset.age;
                      return (
                        <button
                          key={preset.id}
                          type="button"
                          data-testid={`starting-age-${preset.age}`}
                          aria-pressed={active}
                          onClick={() => {
                            playDatapadTone('nav');
                            setSandboxRules((prev) => ({ ...prev, startingAge: preset.age }));
                          }}
                          className={`min-h-[60px] rounded-md border p-3 text-left space-y-1 transition-colors ${
                            active
                              ? 'border-[#D98A2B] bg-[#D98A2B]/15 text-[#F4D18C]'
                              : 'border-white/[0.1] bg-[#090B0E] text-[#CBD5E1] hover:border-[#D98A2B]/60'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-bold">{preset.label}</span>
                            <span className="font-mono-tabular text-[10px] text-[#7DD3FC]">{preset.tag}</span>
                          </div>
                          <p className="text-[11px] text-[#96A3B3] leading-snug">{preset.subtitle}</p>
                        </button>
                      );
                    })}
                  </div>
                  {(() => {
                    const pacing = getEraPacingGuidance(selectedEra);
                    if (!pacing.isShortEra || !pacing.noteText) return null;
                    return (
                      <div
                        data-testid="creator-short-era-guidance"
                        className="mt-2 flex flex-wrap items-center justify-between gap-2 rounded-md border border-[#D98A2B]/35 bg-[#D98A2B]/10 px-3 py-2 text-[11px] text-[#F4D18C]"
                      >
                        <span className="leading-snug flex-1 min-w-[200px]">{pacing.noteText}</span>
                        {selectedStartingAge !== 18 && (
                          <button
                            type="button"
                            data-testid="use-age-18-btn"
                            onClick={() => {
                              playDatapadTone('confirm');
                              setSandboxRules((prev) => ({ ...prev, startingAge: 18 }));
                            }}
                            className="shrink-0 min-h-[34px] px-3 rounded-md border border-[#D98A2B] bg-[#090B0E] text-[11px] font-semibold text-[#F4D18C] hover:bg-[#D98A2B]/20"
                          >
                            Use Age 18 Start
                          </button>
                        )}
                      </div>
                    );
                  })()}
                </div>
              </CollapsibleSection>

              {/* Species & Homeworld */}
              <CollapsibleSection
                sectionKey="creator_species_homeworld"
                defaultOpen={true}
                title="Species & Birth Homeworld"
                meta={`${selectedSpecies?.name ?? ''} · ${homeworld}`}
                borderClass="border-white/[0.1]"
                bgClass="bg-[#11151B]"
                compact
              >
                <div className="p-4 space-y-3">
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                    {selectedEra.speciesPool.map((sp) => {
                      const active = sp.id === speciesId;
                      return (
                        <button
                          key={sp.id}
                          type="button"
                          onClick={() => {
                            playDatapadTone('nav');
                            setSpeciesId(sp.id);
                            if (sp.homeworlds[0]) setHomeworld(sp.homeworlds[0]);
                          }}
                          className={`min-h-[46px] text-left rounded-md border px-3 py-2 ${
                            active
                              ? 'border-[#D98A2B] bg-[#171D26] text-[#ECEFF4]'
                              : 'border-white/[0.1] bg-[#090B0E] text-[#96A3B3] hover:text-white'
                          }`}
                        >
                          <div className="text-xs font-bold text-[#ECEFF4] truncate">{sp.name}</div>
                          <div className="font-mono-tabular text-[10px] text-[#96A3B3]">
                            Lifespan {sp.lifespanMin}–{sp.lifespanMax} yrs
                          </div>
                        </button>
                      );
                    })}
                  </div>

                  {speciesId==='clone' && <p className="rounded-lg border border-[#B68C51]/40 p-3 text-xs text-[#F4D18C]">Clone characters start in age-eligible assigned service. During the Clone Wars, your original posting is to the Galactic Republic. You can leave that service independently at age 18, with lasting consequences.</p>}
                  {selectedSpecies && (
                    <div className="rounded-md border border-white/[0.08] bg-[#0B0F14] px-3 py-2 text-[11px] text-[#A3B2C5]">
                      <span className="font-semibold text-[#F4D18C]">
                        {getSpeciesHeritageProfile(selectedSpecies.id).title}:
                      </span>{' '}
                      {getSpeciesHeritageProfile(selectedSpecies.id).passiveNote}
                    </div>
                  )}

                  {selectedSpecies && selectedSpecies.homeworlds.length > 0 && (() => {
                    const q = homeworldQuery.trim().toLowerCase();
                    const filteredHomeworlds = q
                      ? selectedSpecies.homeworlds.filter((hw) => hw.toLowerCase().includes(q))
                      : selectedSpecies.homeworlds;
                    return (
                      <div className="pt-2 border-t border-white/[0.07] space-y-2.5" data-testid="birth-homeworld-picker">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="text-xs font-semibold text-[#96A3B3]">
                            Birth Homeworld ({selectedSpecies.homeworlds.length} charted worlds)
                          </div>
                          {selectedSpecies.homeworlds.length > 8 && (
                            <div className="relative w-full sm:w-56">
                              <Search
                                className="w-3.5 h-3.5 text-[#64748B] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none"
                                aria-hidden="true"
                              />
                              <input
                                type="text"
                                value={homeworldQuery}
                                onChange={(e) => setHomeworldQuery(e.target.value)}
                                placeholder={`Filter ${selectedSpecies.homeworlds.length} worlds...`}
                                aria-label="Filter birth homeworlds"
                                data-testid="homeworld-search-input"
                                className="w-full min-h-[38px] rounded-md border border-white/[0.12] bg-[#090B0E] pl-8 pr-2.5 text-xs text-[#ECEFF4] placeholder:text-[#64748B]"
                              />
                            </div>
                          )}
                        </div>
                        <div className="max-h-48 overflow-y-auto pr-1 flex flex-wrap gap-1.5">
                          {filteredHomeworlds.map((hw) => (
                            <button
                              key={hw}
                              type="button"
                              onClick={() => {
                                playDatapadTone('nav');
                                setHomeworld(hw);
                              }}
                              className={`min-h-[38px] px-3 rounded-md border text-xs font-semibold ${
                                homeworld === hw
                                  ? 'border-[#D98A2B] bg-[#D98A2B]/15 text-[#F4D18C]'
                                  : 'border-white/[0.1] bg-[#090B0E] text-[#96A3B3] hover:text-white'
                              }`}
                            >
                              {hw}
                            </button>
                          ))}
                          {filteredHomeworlds.length === 0 && (
                            <div className="text-xs text-[#64748B] py-1">
                              No matching birth worlds for &ldquo;{homeworldQuery}&rdquo;.
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })()}
                </div>
              </CollapsibleSection>
            </div>
          )}
    </>
  );
}
