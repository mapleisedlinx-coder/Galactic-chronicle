import { ChildMortalityControl } from '../ChildMortalityControl';
import { WorldSetup } from '../WorldSetup';
import { DifficultyControl, difficultyLabel } from '../DifficultyControl';
import { CollapsibleSection } from '../CollapsibleSection';
import { Crown, Edit3, Sliders, Users } from 'lucide-react';
import type { FamilyStructureType } from '../../engine/types';
import { formatGalacticYear, getFamilyStructureLabel } from '../../engine/engine';
import { playDatapadTone } from '../../engine/sound';
import type { useTitleScreen } from './useTitleScreen';

type Props = Pick<ReturnType<typeof useTitleScreen>,
  | 'viewMode'
  | 'homeworld'
  | 'factionId'
  | 'name'
  | 'selectedHeirloomId'
  | 'setSelectedHeirloomId'
  | 'editFamilyOpen'
  | 'setEditFamilyOpen'
  | 'familySeed'
  | 'sandboxRules'
  | 'setSandboxRules'
  | 'unlockedHeirlooms'
  | 'clampedStartYear'
  | 'selectedSpecies'
  | 'selectedFaction'
  | 'handleRerollFamily'
  | 'handleUpdateParentField'
>;

export function ReviewStepView({ panel }: { panel: Props }) {
  const {
    viewMode,
    homeworld,
    factionId,
    name,
    selectedHeirloomId,
    setSelectedHeirloomId,
    editFamilyOpen,
    setEditFamilyOpen,
    familySeed,
    sandboxRules,
    setSandboxRules,
    unlockedHeirlooms,
    clampedStartYear,
    selectedSpecies,
    selectedFaction,
    handleRerollFamily,
    handleUpdateParentField,
  } = panel;

  return (
    <>
          {viewMode === 'step3' && (
            <div className="space-y-5" data-testid="creator-step-3">
              <section className="rounded-lg border border-[#D98A2B]/40 bg-[#14181F] p-4 space-y-2">
                <h2 className="font-display text-base font-bold text-[#ECEFF4]">Choose your challenge</h2>
                <DifficultyControl value={sandboxRules.difficulty ?? 'standard'}
                  onChange={difficulty => setSandboxRules(previous => ({ ...previous, difficulty }))}
                  testId="creator-difficulty-select" />
                <ChildMortalityControl value={sandboxRules.childMortality??'difficulty-default'} onChange={childMortality=>setSandboxRules(previous=>({...previous,childMortality}))} testId="creator-child-mortality-select"/>
                <p className="text-xs text-[#96A3B3]">Choose before launch. Ordinary lives can change difficulty later in the Game menu.</p>
              </section>
              {/* Family Background */}
              <CollapsibleSection
                sectionKey="creator_family_background"
                defaultOpen={true}
                title="Family Background"
                subtitle={getFamilyStructureLabel(familySeed.structure)}
                icon={<Users className="w-4 h-4 text-[#D98A2B]" aria-hidden="true" />}
                borderClass="border-white/[0.12]"
                bgClass="bg-[#11151B]"
                compact
              >
                <div className="p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-end gap-1.5">
                    <button
                      type="button"
                      onClick={() => handleRerollFamily()}
                      className="min-h-[38px] px-2.5 rounded-md border border-white/[0.12] bg-[#090B0E] text-xs font-semibold text-[#D98A2B]"
                    >
                      Reroll
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditFamilyOpen((v) => !v)}
                      className="min-h-[38px] px-2.5 rounded-md border border-white/[0.12] bg-[#090B0E] text-xs font-semibold text-[#CBD5E1] inline-flex items-center gap-1"
                    >
                      <Edit3 className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>{editFamilyOpen ? 'Done' : 'Edit'}</span>
                    </button>
                  </div>

                  <p className="text-xs text-[#CBD5E1] leading-relaxed">
                    {familySeed.familyPrologue}
                  </p>

                  <div className="flex flex-wrap gap-1.5">
                    {(
                      [
                        { id: 'two_parent', label: 'Two Parents' },
                        { id: 'single_parent', label: 'Single Parent' },
                        { id: 'orphan', label: 'Orphan / Foundling' },
                      ] as Array<{ id: FamilyStructureType; label: string }>
                    ).map((st) => (
                      <button
                        key={st.id}
                        type="button"
                        onClick={() => handleRerollFamily(st.id)}
                        className={`min-h-[36px] px-2.5 rounded-md border text-[11px] font-semibold ${
                          familySeed.structure === st.id
                            ? 'border-[#D98A2B] bg-[#D98A2B]/15 text-[#F4D18C]'
                            : 'border-white/[0.08] bg-[#090B0E] text-[#96A3B3]'
                        }`}
                      >
                        {st.label}
                      </button>
                    ))}
                  </div>

                  {editFamilyOpen && familySeed.parents.length > 0 && (
                    <div className="space-y-2.5 border-t border-white/[0.08] pt-3">
                      {familySeed.parents.map((p) => (
                        <div
                          key={p.id}
                          className="grid grid-cols-1 sm:grid-cols-3 gap-2 rounded-md border border-white/[0.08] bg-[#090B0E] p-2.5"
                        >
                          <input
                            type="text"
                            value={p.name}
                            onChange={(e) =>
                              handleUpdateParentField(p.id, { name: e.target.value })
                            }
                            aria-label="Parent name"
                            className="min-h-[38px] rounded border border-white/[0.1] bg-[#11151B] px-2.5 text-xs text-white"
                          />
                          <input
                            type="text"
                            value={p.occupation}
                            onChange={(e) =>
                              handleUpdateParentField(p.id, { occupation: e.target.value })
                            }
                            aria-label="Parent occupation"
                            className="min-h-[38px] rounded border border-white/[0.1] bg-[#11151B] px-2.5 text-xs text-white"
                          />
                          <button
                            type="button"
                            onClick={() => handleUpdateParentField(p.id, { alive: !p.alive })}
                            className={`min-h-[38px] rounded border text-xs font-semibold ${
                              p.alive
                                ? 'border-[#3FA372]/50 bg-[#102019] text-[#7FE0AE]'
                                : 'border-[#DC4C4C]/50 bg-[#231215] text-[#F5A3A3]'
                            }`}
                          >
                            {p.alive ? 'Status: Living' : 'Status: Deceased'}
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </CollapsibleSection>

              {/* Dynasty Heirlooms (if unlocked) */}
              {unlockedHeirlooms.length > 0 && (
                <CollapsibleSection
                  sectionKey="creator_dynasty_heirloom"
                  defaultOpen={true}
                  title="Dynasty Heirloom"
                  meta={
                    selectedHeirloomId
                      ? unlockedHeirlooms.find((h) => h.heirloom.id === selectedHeirloomId)?.heirloom.name ?? 'Selected'
                      : 'None'
                  }
                  icon={<Crown className="w-4 h-4 text-[#D98A2B]" aria-hidden="true" />}
                  borderClass="border-white/[0.12]"
                  bgClass="bg-[#11151B]"
                  compact
                >
                  <div className="p-4 flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => setSelectedHeirloomId('')}
                      className={`min-h-[38px] px-3 rounded-md border text-xs font-semibold ${
                        selectedHeirloomId === ''
                          ? 'border-[#D98A2B] bg-[#D98A2B]/15 text-[#F4D18C]'
                          : 'border-white/[0.08] bg-[#090B0E] text-[#96A3B3]'
                      }`}
                    >
                      None
                    </button>
                    {unlockedHeirlooms.map((h) => (
                      <button
                        key={h.heirloom.id}
                        type="button"
                        onClick={() => setSelectedHeirloomId(h.heirloom.id)}
                        className={`min-h-[38px] px-3 rounded-md border text-xs font-semibold ${
                          selectedHeirloomId === h.heirloom.id
                            ? 'border-[#D98A2B] bg-[#D98A2B]/15 text-[#F4D18C]'
                            : 'border-white/[0.08] bg-[#090B0E] text-[#96A3B3]'
                        }`}
                      >
                        {h.heirloom.name}
                      </button>
                    ))}
                  </div>
                </CollapsibleSection>
              )}

              {/* Custom Sandbox & Challenge Rules */}
              <CollapsibleSection
                sectionKey="creator_sandbox_rules"
                defaultOpen={true}
                testId="sandbox-rules-section"
                title="Sandbox & Challenge Rules"
                subtitle="Storyteller pacing, Ironman rules, lifespan, and starting credits"
                icon={<Sliders className="w-4 h-4 text-[#6BA8D9]" aria-hidden="true" />}
                borderClass="border-white/[0.12]"
                bgClass="bg-[#11151B]"
                compact
              >
                <div className="p-4 space-y-3">
                  <WorldSetup rules={sandboxRules} set={setSandboxRules}/>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <label className="min-h-[44px] flex items-center gap-2.5 rounded-md border border-white/[0.1] bg-[#0B0F14] px-3 py-2 text-xs text-[#CBD5E1] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={Boolean(sandboxRules.ironman)}
                        onChange={(e) =>
                          setSandboxRules((prev) => ({ ...prev, ironman: e.target.checked }))
                        }
                        className="w-4 h-4 accent-[#D98A2B]"
                      />
                      <span>Ironman · permanent death</span>
                    </label>
                    <label className="min-h-[44px] flex items-center gap-2.5 rounded-md border border-white/[0.1] bg-[#0B0F14] px-3 py-2 text-xs text-[#CBD5E1] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={Boolean(sandboxRules.noAgeLimit)}
                        onChange={(e) =>
                          setSandboxRules((prev) => ({ ...prev, noAgeLimit: e.target.checked }))
                        }
                        className="w-4 h-4 accent-[#D98A2B]"
                      />
                      <span>No Age Limit (disable natural old-age death)</span>
                    </label>
                  </div>
                  <div className="space-y-1.5">
                    <div className="text-xs text-[#96A3B3]">Starting Credits Preset</div>
                    <div className="flex flex-wrap gap-1.5">
                      {[
                        { label: 'Standard', value: 0 },
                        { label: '5,000 cr', value: 5000 },
                        { label: '25,000 cr', value: 25000 },
                        { label: '100,000 cr', value: 100000 },
                      ].map((opt) => (
                        <button
                          key={opt.value}
                          type="button"
                          onClick={() => {
                            playDatapadTone('nav');
                            setSandboxRules((prev) => ({ ...prev, startingCreditsOverride: opt.value }));
                          }}
                          className={`min-h-[40px] px-3 rounded-md border font-mono-tabular text-xs font-semibold ${
                            (sandboxRules.startingCreditsOverride ?? 0) === opt.value
                              ? 'border-[#D98A2B] bg-[#D98A2B]/15 text-[#F4D18C]'
                              : 'border-white/[0.1] bg-[#090B0E] text-[#96A3B3]'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              </CollapsibleSection>

              {/* Final Launch Dossier Summary */}
              <section className="rounded-lg border border-[#D98A2B]/40 bg-[#14181F] p-4">
                <div className="font-mono-tabular text-[11px] text-[#D98A2B] mb-2">
                  DEPLOYMENT BRIEF · READY FOR LAUNCH
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                  <div>
                    <div className="text-[#64748B]">Citizen</div>
                    <div className="font-semibold text-[#ECEFF4] truncate">
                      {name.trim() || 'Kaelen Vey'}
                    </div>
                  </div>
                  <div>
                    <div className="text-[#64748B]">Era & Year</div>
                    <div className="font-mono-tabular font-semibold text-[#ECEFF4] truncate">
                      {formatGalacticYear(clampedStartYear)}
                    </div>
                  </div>
                  <div>
                    <div className="text-[#64748B]">World & Species</div>
                    <div className="font-semibold text-[#ECEFF4] truncate">
                      {selectedSpecies?.name} · {homeworld}
                    </div>
                  </div>
                  <div>
                    <div className="text-[#64748B]">Difficulty</div>
                    <div data-testid="creator-difficulty-summary" className="font-semibold text-[#ECEFF4]">
                      {difficultyLabel(sandboxRules.difficulty ?? 'standard')}
                    </div>
                  </div>
                  <div>
                    <div className="text-[#64748B]">Allegiance</div>
                    <div className="font-semibold text-[#ECEFF4] truncate">
                      {selectedFaction?.shortName ?? factionId}
                    </div>
                  </div>
                </div>
              </section>
            </div>
          )}
    </>
  );
}
