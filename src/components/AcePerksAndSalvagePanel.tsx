import React, { useMemo, useState } from 'react';
import { Award, Check, Crosshair, Lock, Shield, Sparkles, Wrench } from 'lucide-react';
import type { AcePerkBranch, CharacterState } from '../engine/types';
import {
  ACE_PERKS_CATALOG,
  MAX_EQUIPPED_ACE_PERKS,
  SALVAGE_REFITS_CATALOG,
  applySalvageShipRefit,
  computeAceRankTitle,
  ensureCombatProgression,
  getActiveAcePerkModifiers,
  getSalvageRefitCost,
  toggleEquipAcePerk,
  unlockAcePerk,
} from '../engine/acePerksEngine';
import type { DatapadToneKind } from '../engine/sound';
import { CollapsibleSection } from './CollapsibleSection';

interface AcePerksAndSalvagePanelProps {
  state: CharacterState;
  onRunExpansion: (
    res: { state: CharacterState; success: boolean; message: string },
    winTone?: DatapadToneKind,
    failTone?: DatapadToneKind
  ) => void;
  defaultOpen?: boolean;
}

const BRANCH_LABELS: Record<AcePerkBranch, { label: string; accent: string }> = {
  strike_wing: { label: 'Strike Wing', accent: 'text-[#FDE68A]' },
  capital_command: { label: 'Capital Command', accent: 'text-[#7DD3FC]' },
  defense_salvage: { label: 'Defense & Salvage', accent: 'text-[#86EFAC]' },
};

export const AcePerksAndSalvagePanel: React.FC<AcePerksAndSalvagePanelProps> = ({
  state,
  onRunExpansion,
  defaultOpen = true,
}) => {
  const [subTab, setSubTab] = useState<'perks' | 'refits'>('perks');
  const prog = useMemo(() => ensureCombatProgression(state), [state]);
  const rankInfo = useMemo(() => computeAceRankTitle(prog.aceXp), [prog.aceXp]);
  const activeMods = useMemo(() => getActiveAcePerkModifiers(state), [state]);

  const locked = !state.alive || Boolean(state.prison);
  const metaText = `${rankInfo.title} · ${prog.aceXp} XP · ${prog.salvageParts} Salvage`;

  return (
    <CollapsibleSection
      id="ace-perks-salvage-deck"
      sectionKey="ace_perks_salvage_deck"
      defaultOpen={defaultOpen}
      testId="ace-perks-salvage-section"
      title="Ace Pilot Perks & Salvage Refits"
      subtitle="Spend Ace XP and salvaged warship parts from battles to unlock perks and reinforce your fleet"
      meta={metaText}
      metaAccentClass="text-[#7DD3FC]"
      icon={<Award className="w-4 h-4 text-[#E0A43E]" aria-hidden="true" />}
      borderClass="border-[#243B54]"
      bgClass="bg-[#0F1724]"
    >
      <div className="p-4 sm:p-5 space-y-4">
        {/* Live Telemetry Summary Strip (Zero-Pill Clean Grid) */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 font-mono-tabular text-xs">
          <div className="rounded-lg border border-[#1E2E42] bg-[#0B121D] px-3 py-2">
            <div className="text-[10px] text-[#64748B]">Ace Standing</div>
            <div className="font-semibold text-white truncate mt-0.5">{rankInfo.title}</div>
          </div>
          <div className="rounded-lg border border-[#1E2E42] bg-[#0B121D] px-3 py-2">
            <div className="text-[10px] text-[#64748B]">Ace XP</div>
            <div className="font-semibold text-[#7DD3FC] mt-0.5">
              {prog.aceXp}
              {rankInfo.nextThreshold ? ` / ${rankInfo.nextThreshold}` : ' MAX'}
            </div>
          </div>
          <div className="rounded-lg border border-[#1E2E42] bg-[#0B121D] px-3 py-2">
            <div className="text-[10px] text-[#64748B]">Salvage Parts</div>
            <div className="font-semibold text-[#E0A43E] mt-0.5">{prog.salvageParts} Parts</div>
          </div>
          <div className="rounded-lg border border-[#1E2E42] bg-[#0B121D] px-3 py-2">
            <div className="text-[10px] text-[#64748B]">Equipped Perks</div>
            <div className="font-semibold text-[#86EFAC] mt-0.5">
              {prog.equippedPerkIds.length}/{MAX_EQUIPPED_ACE_PERKS} Active
            </div>
          </div>
        </div>

        {/* Active Battle Modifiers Line */}
        <div className="rounded-lg border border-[#1E3346] bg-[#0B1622] px-3 py-2 text-[11px] font-mono-tabular text-[#CBD5E1] flex flex-wrap items-center gap-x-3 gap-y-1">
          <span className="text-[#7DD3FC] font-semibold">Live Battle Bonuses:</span>
          <span>Weapons +{activeMods.damagePct}%</span>
          <span aria-hidden="true" className="text-[#475569]">·</span>
          <span>Hardpoints +{activeMods.hardpointDamagePct}%</span>
          <span aria-hidden="true" className="text-[#475569]">·</span>
          <span>Shields +{activeMods.shieldCapacityPct}%</span>
          <span aria-hidden="true" className="text-[#475569]">·</span>
          <span>Cooldowns -{activeMods.cooldownReductionPct}%</span>
          {activeMods.bountyCaptureBonusPct > 0 && (
            <>
              <span aria-hidden="true" className="text-[#475569]">·</span>
              <span className="text-[#86EFAC]">Bounty Capture +{activeMods.bountyCaptureBonusPct}%</span>
            </>
          )}
        </div>

        {/* Sub-Tab Switcher */}
        <div
          className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-[#090F18] border border-[#1E2B3D]"
          role="tablist"
          aria-label="Ace perks and salvage refits"
        >
          <button
            type="button"
            role="tab"
            aria-selected={subTab === 'perks'}
            data-testid="ace-tab-perks"
            onClick={() => setSubTab('perks')}
            className={`min-h-[44px] px-3 rounded-lg text-xs font-semibold transition-colors ${
              subTab === 'perks'
                ? 'bg-[#38BDF8] text-[#070C14]'
                : 'text-[#CBD5E1] hover:text-white'
            }`}
          >
            Ace Perks ({prog.equippedPerkIds.length}/{MAX_EQUIPPED_ACE_PERKS})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={subTab === 'refits'}
            data-testid="ace-tab-refits"
            onClick={() => setSubTab('refits')}
            className={`min-h-[44px] px-3 rounded-lg text-xs font-semibold transition-colors ${
              subTab === 'refits'
                ? 'bg-[#E0A43E] text-[#090C12]'
                : 'text-[#CBD5E1] hover:text-white'
            }`}
          >
            Salvage Ship Refits
          </button>
        </div>

        {/* Tab 1: Ace Perks */}
        {subTab === 'perks' && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5" data-testid="ace-perks-grid">
            {ACE_PERKS_CATALOG.map((perk) => {
              const unlocked = prog.unlockedPerkIds.includes(perk.id);
              const equipped = prog.equippedPerkIds.includes(perk.id);
              const canUnlock =
                !locked &&
                !unlocked &&
                prog.aceXp >= perk.xpCost &&
                prog.salvageParts >= perk.salvageCost;
              const branchMeta = BRANCH_LABELS[perk.branch];

              return (
                <div
                  key={perk.id}
                  data-testid={`ace-perk-card-${perk.id}`}
                  className={`rounded-xl border p-3 flex flex-col justify-between gap-2.5 ${
                    equipped
                      ? 'border-[#38BDF8] bg-[#0D2134]'
                      : unlocked
                        ? 'border-[#2E5245] bg-[#0C1A19]'
                        : 'border-[#1F2D40] bg-[#0B121C]'
                  }`}
                >
                  <div className="space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className={`font-mono-tabular text-[10px] font-semibold uppercase ${branchMeta.accent}`}>
                        {branchMeta.label}
                      </span>
                      <span className="font-mono-tabular text-[10px] text-[#94A3B8]">
                        {equipped ? 'ACTIVE' : unlocked ? 'UNLOCKED' : `${perk.xpCost} XP · ${perk.salvageCost} Parts`}
                      </span>
                    </div>
                    <div className="text-sm font-semibold text-white">{perk.name}</div>
                    <p className="text-xs text-[#CBD5E1] leading-snug">{perk.summary}</p>
                    <p className="text-[11px] text-[#64748B] italic">{perk.loreNote}</p>
                  </div>

                  {unlocked ? (
                    <button
                      type="button"
                      data-testid={`ace-perk-toggle-${perk.id}`}
                      disabled={locked}
                      onClick={() => onRunExpansion(toggleEquipAcePerk(state, perk.id), 'confirm')}
                      className={`min-h-[44px] w-full px-3 rounded-lg border text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors ${
                        equipped
                          ? 'border-[#38BDF8] bg-[#12304C] text-white hover:bg-[#173B5C]'
                          : 'border-[#2D475E] bg-[#111E2D] text-[#CBD5E1] hover:text-white'
                      }`}
                    >
                      {equipped ? (
                        <>
                          <Check className="w-3.5 h-3.5 text-[#86EFAC]" aria-hidden="true" />
                          <span>Equipped (Tap to Unequip)</span>
                        </>
                      ) : (
                        <>
                          <Sparkles className="w-3.5 h-3.5 text-[#E0A43E]" aria-hidden="true" />
                          <span>Equip Perk</span>
                        </>
                      )}
                    </button>
                  ) : (
                    <button
                      type="button"
                      data-testid={`ace-perk-unlock-${perk.id}`}
                      disabled={!canUnlock}
                      onClick={() => onRunExpansion(unlockAcePerk(state, perk.id), 'victory')}
                      className="min-h-[44px] w-full px-3 rounded-lg border border-[#E0A43E]/60 bg-[#231B0E] text-xs font-semibold text-[#FDE68A] hover:border-[#E0A43E] disabled:opacity-45 inline-flex items-center justify-center gap-1.5"
                    >
                      {canUnlock ? (
                        <>
                          <Crosshair className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>
                            Unlock ({perk.xpCost} XP · {perk.salvageCost} Salvage)
                          </span>
                        </>
                      ) : (
                        <>
                          <Lock className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>
                            Need {perk.xpCost} XP &amp; {perk.salvageCost} Parts
                          </span>
                        </>
                      )}
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        )}

        {/* Tab 2: Salvage Ship Refits */}
        {subTab === 'refits' && (
          <div className="space-y-2.5" data-testid="salvage-refits-list">
            {SALVAGE_REFITS_CATALOG.map((refit) => {
              const lvl =
                refit.id === 'hull_reinforce'
                  ? prog.salvageRefits.hullReinforceLevel
                  : refit.id === 'shield_capacitor'
                    ? prog.salvageRefits.shieldCapacitorLevel
                    : prog.salvageRefits.targetingComputerLevel;
              const quote = getSalvageRefitCost(refit.id, lvl);
              const maxed = lvl >= quote.maxLevel;
              const affordable =
                !locked &&
                !maxed &&
                prog.salvageParts >= quote.salvageCost &&
                state.credits >= quote.creditCost;

              return (
                <div
                  key={refit.id}
                  className="rounded-xl border border-[#22344A] bg-[#0B121D] p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex items-center gap-2">
                      {refit.id === 'shield_capacitor' ? (
                        <Shield className="w-4 h-4 text-[#38BDF8] shrink-0" aria-hidden="true" />
                      ) : (
                        <Wrench className="w-4 h-4 text-[#E0A43E] shrink-0" aria-hidden="true" />
                      )}
                      <span className="text-sm font-semibold text-white">{refit.name}</span>
                      <span className="font-mono-tabular text-xs text-[#7DD3FC]">
                        Mk.{lvl}/{quote.maxLevel}
                      </span>
                    </div>
                    <p className="text-xs text-[#94A3B8]">{refit.bonusPerLevelSummary} per Mark</p>
                  </div>

                  <button
                    type="button"
                    data-testid={`salvage-refit-btn-${refit.id}`}
                    disabled={!affordable}
                    onClick={() => onRunExpansion(applySalvageShipRefit(state, refit.id), 'victory')}
                    className="min-h-[44px] px-4 rounded-lg border border-[#E0A43E]/60 bg-[#231B0E] text-xs font-semibold text-[#FDE68A] hover:border-[#E0A43E] disabled:opacity-45 whitespace-nowrap shrink-0"
                  >
                    {maxed
                      ? 'Max Mark Reached'
                      : `Refit (${quote.salvageCost} Parts · ${quote.creditCost.toLocaleString()} cr)`}
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </CollapsibleSection>
  );
};
