import { Sparkles } from 'lucide-react';
import {
  checkForcePowerEligibility,
  ensureHolocronLegacyState,
  executeHolocronLegacyAction,
} from '../../engine/engine';
import { isOutOfActions } from '../../engine/actionPoints';
import { CollapsibleSection } from '../CollapsibleSection';
import type { useLifePanel } from './useLifePanel';

type Props = Pick<ReturnType<typeof useLifePanel>,
  | 'state'
  | 'catalog'
  | 'onMedbayTreat'
  | 'onTrainForcePower'
  | 'onCommitExpansionState'
  | 'activeTile'
  | 'forceFilter'
  | 'setForceFilter'
  | 'toggleSection'
  | 'isSectionVisible'
  | 'isSectionOpen'
  | 'runExpansion'
  | 'combatReadiness'
  | 'currentPlanet'
  | 'filteredForcePowers'
>;

export function EquipmentView({ panel }: { panel: Props }) {
  const {
    state,
    catalog,
    onMedbayTreat,
    onTrainForcePower,
    onCommitExpansionState,
    activeTile,
    forceFilter,
    setForceFilter,
    toggleSection,
    isSectionVisible,
    isSectionOpen,
    runExpansion,
    combatReadiness,
    currentPlanet,
    filteredForcePowers,
  } = panel;

  return (
    <>
      {activeTile === 'gear' && (
        <CollapsibleSection
          sectionKey="life_combat_readiness"
          defaultOpen
          compact
          testId="combat-readiness-strip"
          title="Tactical Loadout & Readiness"
          subtitle={combatReadiness.readinessLabel}
          meta={`CMB ${combatReadiness.effectiveCombat} · HP ${combatReadiness.health}`}
          metaAccentClass={
            combatReadiness.readinessTier === 'critical'
              ? 'text-[#FCA5A5]'
              : combatReadiness.readinessTier === 'caution'
                ? 'text-[#F4D18C]'
                : 'text-[#86EFAC]'
          }
          borderClass="border-white/[0.11]"
          bgClass="bg-[#11151B]"
        >
          <div className="p-3.5 space-y-3">
            {combatReadiness.needsMedbay && onMedbayTreat && (
              <div className="flex justify-end">
                <button
                  type="button"
                  data-testid="gear-quick-medbay-btn"
                  disabled={!combatReadiness.canAffordMedbay}
                  onClick={onMedbayTreat}
                  className="min-h-[44px] px-3 rounded-lg border border-[#4EBA87]/60 bg-[#12261F] text-xs font-semibold text-[#86EFAC] hover:bg-[#19352B] disabled:opacity-45"
                >
                  Emergency Bacta ({combatReadiness.medbayPatchCost} cr)
                </button>
              </div>
            )}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 font-mono-tabular text-xs">
              <div className="rounded-lg border border-white/[0.08] bg-[#0B0F14] px-2.5 py-2">
                <div className="text-[10px] text-[#8FA0B5] uppercase">Combat</div>
                <div className="text-sm font-bold text-white">{combatReadiness.effectiveCombat}</div>
              </div>
              <div className="rounded-lg border border-white/[0.08] bg-[#0B0F14] px-2.5 py-2">
                <div className="text-[10px] text-[#8FA0B5] uppercase">Vitals</div>
                <div className="text-sm font-bold text-white">{combatReadiness.health}/100</div>
              </div>
              <div className="rounded-lg border border-white/[0.08] bg-[#0B0F14] px-2.5 py-2">
                <div className="text-[10px] text-[#8FA0B5] uppercase">Weapon</div>
                <div className="text-[11px] font-semibold text-[#F4D18C] truncate">{combatReadiness.weaponLabel}</div>
              </div>
              <div className="rounded-lg border border-white/[0.08] bg-[#0B0F14] px-2.5 py-2">
                <div className="text-[10px] text-[#8FA0B5] uppercase">
                  {state.forceSensitive ? 'Force' : 'Armor'}
                </div>
                <div className="text-[11px] font-semibold text-[#8CD1FF] truncate">
                  {state.forceSensitive
                    ? `Lv.${combatReadiness.effectiveForce} · ${combatReadiness.forceAlignmentLabel}`
                    : combatReadiness.armorLabel}
                </div>
              </div>
            </div>
          </div>
        </CollapsibleSection>
      )}

      {/* 9. Force Powers Grimoire (Force-Sensitive Characters Only) */}
      {state.forceSensitive && catalog.forcePowers.length > 0 && isSectionVisible('force') && (
        <CollapsibleSection
          id="life-force"
          testId="force-powers-panel"
          title="Force Powers Grimoire"
          subtitle={
            currentPlanet?.force_nexus
              ? `${currentPlanet.name} Force Nexus halves training risk!`
              : 'Train Light, Neutral, or Dark powers for permanent passive bonuses'
          }
          meta={`${(state.learnedForcePowerIds ?? []).length}/${catalog.forcePowers.length} · Force ${state.forceLevel}/100`}
          metaAccentClass="text-[#4EA8DE]"
          icon={<Sparkles className="w-5 h-5 text-[#4EA8DE]" aria-hidden="true" />}
          open={isSectionOpen('force')}
          onToggle={() => toggleSection('force')}
          borderClass="border-[#26384E]"
          bgClass="bg-[#0F1724]"
        >
          <div className="divide-y divide-[#1B2838]">
            <div className="px-4 sm:px-5 py-3 bg-[#0B111A]">
              <div className="flex items-center gap-1 rounded-lg bg-[#0D131B] p-1 border border-[#1E2D40]">
                {(['all', 'light', 'neutral', 'dark'] as const).map((tab) => (
                  <button
                    key={tab}
                    type="button"
                    onClick={() => setForceFilter(tab)}
                    className={`flex-1 min-h-[36px] rounded-md text-xs font-semibold capitalize transition-colors ${
                      forceFilter === tab
                        ? 'bg-[#213247] text-white'
                        : 'text-[#8FA0B5] hover:text-white'
                    }`}
                  >
                    {tab}
                  </button>
                ))}
              </div>
            </div>

            {/* Force Ghost & Holocron Legacy System (Multi-Generation Dynasty) */}
            {onCommitExpansionState && (() => {
              const holocronLegacy = ensureHolocronLegacyState(state);
              const personal = holocronLegacy.personalHolocron;
              const inheritedList = holocronLegacy.inheritedHolocrons;
              const ghost = holocronLegacy.ancestorGhost;
              return (
                <div
                  data-testid="holocron-legacy-section"
                  className="p-4 sm:px-5 bg-[#0B131E] space-y-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <div className="text-xs font-bold uppercase tracking-wider text-[#7DD3FC]">
                        Force Ghost &amp; Holocron Dynasty Legacy
                      </div>
                      <p className="text-[11px] text-[#94A3B8]">
                        Inscribe your mastered Force techniques into a crystalline Holocron or attune to immortal Force Ghost consciousness so your heirs inherit your wisdom.
                      </p>
                    </div>
                    {holocronLegacy.attunedForceGhost && (
                      <span className="rounded-lg border border-[#38BDF8]/50 bg-[#13283C] px-2.5 py-1 font-mono-tabular text-[11px] font-bold text-[#7DD3FC]">
                        {holocronLegacy.ghostTradition === 'sith'
                          ? 'Sith Essence Wraith Attuned'
                          : 'Luminous Force Ghost Attuned'}
                      </span>
                    )}
                  </div>

                  {(personal || inheritedList.length > 0 || ghost) && (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                      {personal && (
                        <div className="rounded-xl border border-[#294866] bg-[#101C2B] p-3 space-y-1">
                          <div className="text-xs font-bold text-white">{personal.title}</div>
                          <div className="font-mono-tabular text-[11px] text-[#7DD3FC]">
                            Chapter {personal.chaptersRecorded}/3 · {personal.recordedPowerIds.length} Force Techniques Encoded
                          </div>
                        </div>
                      )}
                      {ghost && (
                        <div className="rounded-xl border border-[#3A2E54] bg-[#151324] p-3 space-y-1">
                          <div className="text-xs font-bold text-[#C4B5FD]">
                            Guiding Spirit: {ghost.ancestorName} (Gen {ghost.ancestorGeneration})
                          </div>
                          <div className="text-[11px] italic text-[#A5B4C6]">
                            &ldquo;{ghost.epitaph}&rdquo;
                          </div>
                        </div>
                      )}
                    </div>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <button
                      type="button"
                      data-testid="holocron-record-btn"
                      disabled={
                        isOutOfActions(state) ||
                        state.forceLevel < 30 ||
                        (personal?.chaptersRecorded ?? 0) >= 3 ||
                        Boolean(state.prison)
                      }
                      onClick={() => {
                        const res = executeHolocronLegacyAction(state, 'record_personal_holocron', catalog);
                        runExpansion(
                          { state: res.state, success: res.state !== state, message: res.summary },
                          'force'
                        );
                      }}
                      className="min-h-[38px] rounded-lg border border-[#2C4766] bg-[#142233] px-3 py-1.5 text-left text-xs font-semibold text-[#7DD3FC] hover:border-[#38BDF8] disabled:opacity-40"
                    >
                      <div>
                        {personal
                          ? personal.chaptersRecorded >= 3
                            ? 'Personal Holocron Complete (Ch. III)'
                            : `Inscribe Holocron Chapter ${personal.chaptersRecorded + 1}/3`
                          : 'Inscribe Personal Force Holocron (Req: Force 30+)'}
                      </div>
                      <div className="font-mono-tabular text-[10px] text-[#94A3B8]">
                        Pass Mastered Powers to Heirs · +5 Force · +4 Intellect
                      </div>
                    </button>

                    <button
                      type="button"
                      data-testid="holocron-ghost-attune-btn"
                      disabled={
                        isOutOfActions(state) ||
                        state.forceLevel < 65 ||
                        holocronLegacy.attunedForceGhost ||
                        Boolean(state.prison)
                      }
                      onClick={() => {
                        const res = executeHolocronLegacyAction(state, 'attune_force_ghost', catalog);
                        runExpansion(
                          { state: res.state, success: res.state !== state, message: res.summary },
                          'force'
                        );
                      }}
                      className="min-h-[38px] rounded-lg border border-[#3B2E58] bg-[#191429] px-3 py-1.5 text-left text-xs font-semibold text-[#C4B5FD] hover:border-[#A78BFA] disabled:opacity-40"
                    >
                      <div>
                        {holocronLegacy.attunedForceGhost
                          ? 'Immortal Force Consciousness Attuned'
                          : 'Attune to Force Ghost Immortality (Req: Force 65+)'}
                      </div>
                      <div className="font-mono-tabular text-[10px] text-[#94A3B8]">
                        Guide Future Generations After Passing · +8 Force
                      </div>
                    </button>

                    <button
                      type="button"
                      data-testid="holocron-study-btn"
                      disabled={isOutOfActions(state) || Boolean(state.prison)}
                      onClick={() => {
                        const res = executeHolocronLegacyAction(state, 'study_holocron', catalog);
                        runExpansion(
                          { state: res.state, success: res.state !== state, message: res.summary },
                          'force'
                        );
                      }}
                      className="min-h-[38px] rounded-lg border border-[#27463E] bg-[#11221F] px-3 py-1.5 text-left text-xs font-semibold text-[#86EFAC] hover:border-[#4EBA87] disabled:opacity-40"
                    >
                      <div>
                        {inheritedList.length > 0
                          ? `Study ${inheritedList[0].title}`
                          : 'Unearth & Study Ancient Vault Holocron'}
                      </div>
                      <div className="font-mono-tabular text-[10px] text-[#94A3B8]">
                        Learn Recorded Force Technique · +7 Force · +5 Intellect
                      </div>
                    </button>

                    <button
                      type="button"
                      data-testid="holocron-commune-ghost-btn"
                      disabled={
                        isOutOfActions(state) ||
                        holocronLegacy.lastCommuneYear === state.currentYear ||
                        Boolean(state.prison)
                      }
                      onClick={() => {
                        const res = executeHolocronLegacyAction(state, 'commune_ancestor_ghost', catalog);
                        runExpansion(
                          { state: res.state, success: res.state !== state, message: res.summary },
                          'force'
                        );
                      }}
                      className="min-h-[38px] rounded-lg border border-[#3C3222] bg-[#221C12] px-3 py-1.5 text-left text-xs font-semibold text-[#F4D18C] hover:border-[#E0A43E] disabled:opacity-40"
                    >
                      <div>
                        {ghost
                          ? `Commune with ${ghost.ancestorName}'s Spirit`
                          : 'Commune with Luminous Force Ghost'}
                      </div>
                      <div className="font-mono-tabular text-[10px] text-[#94A3B8]">
                        Inherit Mastered Force Technique · +9 Force · +9 Morale
                      </div>
                    </button>
                  </div>
                </div>
              );
            })()}

            {filteredForcePowers.map((power) => {
              const learned = (state.learnedForcePowerIds ?? []).includes(power.id);
              const check = checkForcePowerEligibility(state, power);
              const effRisk = currentPlanet?.force_nexus
                ? Math.max(2, Math.round(power.training_risk * 0.5))
                : power.training_risk;
              const alignColor =
                power.alignment === 'light'
                  ? 'text-[#4EA8DE]'
                  : power.alignment === 'dark'
                    ? 'text-[#E06C6C]'
                    : 'text-[#E0A43E]';

              return (
                <div
                  key={power.id}
                  className="p-4 sm:px-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-baseline gap-x-2">
                      <span className="text-sm font-semibold text-white">{power.name}</span>
                      <span className={`font-mono-tabular text-xs font-semibold uppercase ${alignColor}`}>
                        T{power.tier} {power.alignment}
                      </span>
                      <span className="font-mono-tabular text-[11px] text-[#94A3B8]">
                        Force {power.min_force_stat}+ · Risk {effRisk}%
                      </span>
                    </div>
                    <p className="text-xs text-[#A5B4C6] leading-relaxed">{power.description}</p>
                    <div className="font-mono-tabular text-[11px] text-[#4EBA87]">
                      Passive: {power.passive_bonus.summary}
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={learned || !check.eligible}
                    onClick={() => onTrainForcePower(power.id)}
                    className={`min-h-[44px] px-4 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 ${
                      learned
                        ? 'bg-[#1A2823] text-[#4EBA87] cursor-default'
                        : check.eligible
                          ? 'bg-[#4EA8DE] text-[#0B0F14] hover:bg-[#71BDF0]'
                          : 'bg-[#17202C] text-[#64748B] cursor-not-allowed'
                    }`}
                  >
                    {learned ? 'Mastered' : check.eligible ? 'Train Power' : check.reasons[0]}
                  </button>
                </div>
              );
            })}
          </div>
        </CollapsibleSection>
      )}
    </>
  );
}
