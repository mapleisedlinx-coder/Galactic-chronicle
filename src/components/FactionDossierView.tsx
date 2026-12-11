import React, { useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Crown,
  Landmark,
  ScrollText,
  Shield,
  Swords,
} from 'lucide-react';
import type { FactionData, ForcePolicy } from '../engine/types';
import type { ResolvedFactionDossier } from '../engine/factionDossiers';
import { FactionCrestSvg, RankInsigniaPlaqueSvg } from './FactionAndRankSvg';

export type FactionDossierTabId = 'leaders' | 'culture' | 'forces' | 'ranks';

const FORCE_POLICY_LABELS: Record<ForcePolicy, string> = {
  encouraged: 'Force Training Encouraged',
  restricted: 'Force Tightly Regulated',
  hunted: 'Force Users Hunted',
  neutral: 'Force Tolerated / Neutral',
  dark_preferred: 'Dark Side Ascendant',
};

const DOSSIER_TABS: Array<{
  id: FactionDossierTabId;
  label: string;
}> = [
  { id: 'leaders', label: 'Leaders' },
  { id: 'culture', label: 'Culture' },
  { id: 'forces', label: 'Forces' },
  { id: 'ranks', label: 'Ranks' },
];

interface FactionDossierViewProps {
  faction: FactionData;
  dossier: ResolvedFactionDossier;
  eraName?: string;
  mode?: 'full' | 'creator';
  defaultTab?: FactionDossierTabId;
  pactSlot?: React.ReactNode;
}

const TabbedDossierContent: React.FC<{
  faction: FactionData;
  dossier: ResolvedFactionDossier;
  eraName?: string;
  activeTab: FactionDossierTabId;
  onChangeTab: (tab: FactionDossierTabId) => void;
}> = ({ faction, dossier, eraName, activeTab, onChangeTab }) => {
  const forcePolicyText =
    FORCE_POLICY_LABELS[dossier.forcePolicy] ?? dossier.forcePolicy;

  return (
    <div className="space-y-3">
      {/* Segmented 4-Tab Bar */}
      <div
        role="tablist"
        aria-label={`${faction.name} dossier sections`}
        className="grid grid-cols-4 rounded-md border border-white/[0.1] bg-[#090B0E] p-0.5 gap-0.5"
      >
        {DOSSIER_TABS.map((tab) => {
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              data-testid={`faction-dossier-tab-${tab.id}`}
              onClick={() => onChangeTab(tab.id)}
              className={`min-h-[40px] px-1.5 rounded text-[11px] font-semibold whitespace-nowrap transition-colors ${
                isActive
                  ? 'bg-[#1A212C] text-[#ECEFF4] border border-[#D98A2B]/60'
                  : 'text-[#8C99AA] hover:text-[#ECEFF4] border border-transparent'
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* TAB 1: LEADERS & HIGH COMMAND */}
      {activeTab === 'leaders' && (
        <div
          role="tabpanel"
          data-testid={`faction-dossier-leaders-${faction.id}`}
          className="space-y-3"
        >
          {/* Supreme Leader */}
          <div
            className="border-l-2 pl-3 space-y-1"
            style={{
              borderColor: dossier.playerIsLeader
                ? '#D98A2B'
                : faction.accentColor,
            }}
          >
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 font-mono-tabular text-[10px] uppercase tracking-wider">
              {dossier.playerIsLeader ? (
                <span className="inline-flex items-center gap-1 font-bold text-[#D98A2B]">
                  <Crown className="w-3 h-3 shrink-0" aria-hidden="true" />
                  <span>
                    You Lead This Faction · Tier {dossier.playerActiveRankTier}
                  </span>
                </span>
              ) : (
                <span className="text-[#96A3B3]">
                  Supreme Leader{eraName ? ` · ${eraName}` : ''}
                </span>
              )}
            </div>

            <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
              <span className="text-sm font-bold text-[#ECEFF4]">
                {dossier.activeLeader.name}
              </span>
              <span className="text-xs font-semibold text-[#D98A2B]">
                {dossier.activeLeader.title}
              </span>
            </div>

            <div className="font-mono-tabular text-[11px] text-[#96A3B3]">
              {dossier.activeLeader.species} · {dossier.activeLeader.reignNote}
            </div>

            <p className="text-xs text-[#B8C4D4] leading-relaxed">
              {dossier.activeLeader.bio}
            </p>

            {dossier.canonicalPredecessor && (
              <div className="pt-0.5 font-mono-tabular text-[11px] text-[#6BA8D9]">
                Succeeded: {dossier.canonicalPredecessor.name} (
                {dossier.canonicalPredecessor.title})
              </div>
            )}
          </div>

          {dossier.eraNote && (
            <div className="text-[11px] text-[#96A3B3] leading-relaxed border-t border-white/[0.07] pt-2">
              <span className="font-mono-tabular uppercase tracking-wider text-[10px] text-[#6BA8D9] mr-1.5">
                Era Posture:
              </span>
              {dossier.eraNote}
            </div>
          )}

          {/* High Command Roster */}
          {dossier.highCommand.length > 0 && (
            <div className="border-t border-white/[0.08] pt-2.5 space-y-1.5">
              <div className="font-mono-tabular text-[10px] uppercase tracking-wider text-[#96A3B3]">
                High Command &amp; Inner Circle ({dossier.highCommand.length})
              </div>
              <div className="divide-y divide-white/[0.06]">
                {dossier.highCommand.map((member) => (
                  <div
                    key={`${member.name}-${member.title}`}
                    className="py-1.5 first:pt-0.5 last:pb-0 space-y-0.5"
                  >
                    <div className="flex flex-wrap items-baseline justify-between gap-x-2">
                      <span className="text-xs font-semibold text-[#ECEFF4]">
                        {member.name}
                      </span>
                      <span className="text-[11px] text-[#6BA8D9]">
                        {member.title}
                      </span>
                    </div>
                    <div className="text-[11px] text-[#96A3B3]">
                      {member.species} · {member.specialty}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 2: CULTURE, IDEOLOGY, LAWS & DAILY LIFE */}
      {activeTab === 'culture' && (
        <div
          role="tabpanel"
          data-testid={`faction-dossier-culture-${faction.id}`}
          className="divide-y divide-white/[0.07] text-xs"
        >
          <div className="pb-2.5 space-y-1">
            <div className="font-mono-tabular text-[10px] uppercase tracking-wider text-[#96A3B3]">
              Ideology &amp; Charter
            </div>
            <p className="text-[#D5DEE9] leading-relaxed">{dossier.ideology}</p>
          </div>

          <div className="py-2.5 space-y-1">
            <div className="font-mono-tabular text-[10px] uppercase tracking-wider text-[#96A3B3]">
              Laws &amp; Justice
            </div>
            <p className="text-[#B8C4D4] leading-relaxed">
              {dossier.lawsAndJustice}
            </p>
          </div>

          <div className="py-2.5 space-y-1">
            <div className="font-mono-tabular text-[10px] uppercase tracking-wider text-[#96A3B3]">
              Daily Life Under Their Rule
            </div>
            <p className="text-[#B8C4D4] leading-relaxed">{dossier.dailyLife}</p>
          </div>

          <div className="pt-2.5 font-mono-tabular text-[11px] text-[#96A3B3] space-y-0.5">
            <div>
              Government:{' '}
              <span className="text-[#ECEFF4]">{dossier.governmentType}</span>
            </div>
            <div>
              Force Policy:{' '}
              <span className="text-[#ECEFF4]">{forcePolicyText}</span>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: FORCES, STRONGHOLDS, ALLIES & RIVALS */}
      {activeTab === 'forces' && (
        <div
          role="tabpanel"
          data-testid={`faction-dossier-forces-${faction.id}`}
          className="divide-y divide-white/[0.07] text-xs"
        >
          <div className="pb-2.5 space-y-1">
            <div className="flex items-center gap-1.5 font-mono-tabular text-[10px] uppercase tracking-wider text-[#96A3B3]">
              <Landmark className="w-3 h-3 text-[#D98A2B]" aria-hidden="true" />
              <span>Capital &amp; Key Strongholds</span>
            </div>
            <div className="text-[#ECEFF4] font-semibold">
              Capital: {dossier.capitalWorld}
            </div>
            <div className="text-[11px] text-[#B8C4D4]">
              Strongholds: {dossier.strongholds.join(' · ')}
            </div>
          </div>

          <div className="py-2.5 space-y-2">
            <div className="flex items-center gap-1.5 font-mono-tabular text-[10px] uppercase tracking-wider text-[#96A3B3]">
              <Swords className="w-3 h-3 text-[#6BA8D9]" aria-hidden="true" />
              <span>Signature Fleets</span>
            </div>
            <ul className="space-y-1 text-[#D5DEE9]">
              {dossier.signatureFleets.map((item) => (
                <li key={item} className="flex items-start gap-2">
                  <span
                    aria-hidden="true"
                    className="mt-1.5 w-1 h-1 rounded-full bg-[#6BA8D9] shrink-0"
                  />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="py-2.5 space-y-2">
            <div className="font-mono-tabular text-[10px] uppercase tracking-wider text-[#96A3B3]">
              Armies &amp; Ground Forces
            </div>
            <ul className="space-y-1 text-[#B8C4D4]">
              {dossier.groundForces.map((item) => (
                <li key={item} className="flex items-start gap-2">
                  <span
                    aria-hidden="true"
                    className="mt-1.5 w-1 h-1 rounded-full bg-[#96A3B3] shrink-0"
                  />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="py-2.5 space-y-2">
            <div className="flex items-center gap-1.5 font-mono-tabular text-[10px] uppercase tracking-wider text-[#96A3B3]">
              <Shield className="w-3 h-3 text-[#D98A2B]" aria-hidden="true" />
              <span>Special &amp; Elite Units</span>
            </div>
            <ul className="space-y-1 text-[#ECEFF4]">
              {dossier.specialUnits.map((item) => (
                <li key={item} className="flex items-start gap-2">
                  <span
                    aria-hidden="true"
                    className="mt-1.5 w-1 h-1 rounded-full bg-[#D98A2B] shrink-0"
                  />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="pt-2.5 font-mono-tabular text-[11px] space-y-1">
            <div>
              <span className="text-[#3FA372] uppercase text-[10px] mr-1.5">
                Allies:
              </span>
              <span className="text-[#D5DEE9]">
                {dossier.allies.length > 0
                  ? dossier.allies.map((a) => a.name).join(' · ')
                  : 'None formally bound'}
              </span>
            </div>
            <div>
              <span className="text-[#F5A3A3] uppercase text-[10px] mr-1.5">
                Rivals:
              </span>
              <span className="text-[#D5DEE9]">
                {dossier.rivals.length > 0
                  ? dossier.rivals.map((r) => r.name).join(' · ')
                  : 'No sworn galactic rivals'}
              </span>
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: RANK LADDER & DEFECTION LORE */}
      {activeTab === 'ranks' && (
        <div
          role="tabpanel"
          data-testid={`faction-dossier-ranks-${faction.id}`}
          className="space-y-3 text-xs"
        >
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="space-y-0.5">
                <div className="font-mono-tabular text-[10px] uppercase tracking-wider text-[#96A3B3]">
                  Rank Ladder ({dossier.rankLadder.length} Tiers)
                </div>
                <div className="font-mono-tabular text-[10px] text-[#D98A2B]">
                  Tier {dossier.topLeadershipThreshold}+ assumes faction leadership
                </div>
              </div>
              <RankInsigniaPlaqueSvg
                rankTier={dossier.playerActiveRankTier ?? dossier.topLeadershipThreshold}
                factionId={faction.id}
                compact
              />
            </div>

            <div className="divide-y divide-white/[0.06] border-t border-b border-white/[0.07]">
              {dossier.rankLadder.map((rung) => (
                <div
                  key={rung.tier}
                  className={`py-1.5 flex items-baseline justify-between gap-2 ${
                    rung.isCurrent ? 'text-[#D98A2B] font-semibold' : ''
                  }`}
                >
                  <div className="flex items-baseline gap-2 min-w-0">
                    <span className="font-mono-tabular text-[10px] text-[#8C99AA] w-9 shrink-0">
                      T{rung.tier}
                    </span>
                    <span
                      className={`truncate ${
                        rung.isCurrent
                          ? 'text-[#F4D18C]'
                          : rung.isApex
                            ? 'text-[#ECEFF4] font-semibold'
                            : 'text-[#B8C4D4]'
                      }`}
                    >
                      {rung.title}
                    </span>
                  </div>
                  <div className="font-mono-tabular text-[10px] shrink-0">
                    {rung.isCurrent ? (
                      <span className="text-[#D98A2B] uppercase font-bold">
                        Current
                      </span>
                    ) : rung.isApex ? (
                      <span className="text-[#6BA8D9] uppercase">Apex</span>
                    ) : null}
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center gap-1.5 font-mono-tabular text-[10px] uppercase tracking-wider text-[#96A3B3]">
              <ScrollText className="w-3 h-3 text-[#6BA8D9]" aria-hidden="true" />
              <span>Defection Protocol &amp; Lore</span>
            </div>
            <div className="font-mono-tabular text-[11px] text-[#96A3B3] flex flex-wrap gap-x-2 gap-y-0.5">
              <span>
                Min Rep{' '}
                <strong className="text-[#ECEFF4]">
                  {dossier.defectionRules.minRepRequired >= 0
                    ? `+${dossier.defectionRules.minRepRequired}`
                    : dossier.defectionRules.minRepRequired}
                </strong>
              </span>
              <span>
                · Old Faction{' '}
                <strong className="text-[#F5A3A3]">
                  {dossier.defectionRules.repPenaltyToOld}
                </strong>
              </span>
              <span>
                · Desertion Risk{' '}
                <strong className="text-[#ECEFF4]">
                  {Math.round(dossier.defectionRules.desertionRisk * 100)}%
                </strong>
              </span>
            </div>
            <p className="text-[#B8C4D4] leading-relaxed">
              {dossier.defectionRules.loreNote}
            </p>
            {dossier.canDefectTo.length > 0 && (
              <div className="text-[11px] text-[#96A3B3]">
                Known Defection Paths:{' '}
                <span className="text-[#ECEFF4]">
                  {dossier.canDefectTo.map((f) => f.shortName).join(' · ')}
                </span>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export const FactionDossierView: React.FC<FactionDossierViewProps> = ({
  faction,
  dossier,
  eraName,
  mode = 'full',
  defaultTab = 'leaders',
  pactSlot,
}) => {
  const [activeTab, setActiveTab] = useState<FactionDossierTabId>(defaultTab);
  const [creatorExpanded, setCreatorExpanded] = useState(false);

  const forcePolicyText =
    FORCE_POLICY_LABELS[dossier.forcePolicy] ?? dossier.forcePolicy;

  if (mode === 'creator') {
    return (
      <div
        data-testid={`creator-faction-dossier-${faction.id}`}
        className="rounded-lg border border-white/[0.11] bg-[#11151B] px-3.5 py-3 space-y-2.5"
      >
        {/* Header Identity */}
        <div className="flex items-start gap-3">
          <FactionCrestSvg factionId={faction.id} factionName={faction.name} size={42} />
          <div className="min-w-0 flex-1 space-y-1">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <span className="text-sm font-bold text-[#ECEFF4] truncate">
                {faction.name}
              </span>
              <span className="font-mono-tabular text-[11px] text-[#96A3B3]">
                Capital: <strong className="text-[#ECEFF4]">{dossier.capitalWorld}</strong>
              </span>
            </div>
            <div className="text-[11px] text-[#96A3B3]">
              {dossier.governmentType} · {forcePolicyText}
            </div>
            <div className="text-[11px] italic text-[#CBD5E1]">
              “{dossier.motto}”
            </div>
          </div>
        </div>

        {/* Compact Era Leadership Briefing */}
        <div
          className="border-l-2 pl-3 space-y-1"
          style={{ borderColor: faction.accentColor }}
        >
          <div className="font-mono-tabular text-[10px] uppercase tracking-wider text-[#96A3B3]">
            Era Leader{eraName ? ` · ${eraName}` : ''}
          </div>
          <div className="flex flex-wrap items-baseline gap-x-2">
            <span className="text-sm font-bold text-[#ECEFF4]">
              {dossier.activeLeader.name}
            </span>
            <span className="text-xs font-semibold text-[#D98A2B]">
              {dossier.activeLeader.title}
            </span>
            <span className="font-mono-tabular text-[11px] text-[#8C99AA]">
              ({dossier.activeLeader.species})
            </span>
          </div>
          <p className="text-xs text-[#B8C4D4] leading-relaxed">
            {dossier.activeLeader.bio}
          </p>
          {dossier.highCommand.length > 0 && (
            <div className="text-[11px] text-[#96A3B3] pt-0.5">
              High Command:{' '}
              <span className="text-[#D5DEE9]">
                {dossier.highCommand
                  .slice(0, 3)
                  .map((m) => m.name)
                  .join(' · ')}
              </span>
            </div>
          )}
        </div>

        {/* Snapshot Summary */}
        <div className="border-t border-white/[0.07] pt-2 space-y-1 text-[11px] text-[#96A3B3]">
          <div>
            Strongholds:{' '}
            <span className="text-[#D5DEE9]">
              {dossier.strongholds.slice(0, 4).join(' · ')}
            </span>
          </div>
          <div>
            Signature Forces:{' '}
            <span className="text-[#D5DEE9]">
              {[dossier.signatureFleets[0], dossier.specialUnits[0]]
                .filter(Boolean)
                .join(' · ')}
            </span>
          </div>
          <p className="text-[#B8C4D4] leading-relaxed pt-0.5">
            {dossier.dailyLife}
          </p>
        </div>

        {/* Expandable Full Dossier Toggle */}
        <button
          type="button"
          data-testid="creator-faction-dossier-toggle"
          aria-expanded={creatorExpanded}
          onClick={() => setCreatorExpanded((prev) => !prev)}
          className="w-full min-h-[44px] rounded-md border border-white/[0.12] bg-[#0D1117] px-3 text-xs font-semibold text-[#6BA8D9] hover:border-[#6BA8D9]/50 hover:text-[#ECEFF4] inline-flex items-center justify-center gap-1.5 transition-colors"
        >
          <span>
            {creatorExpanded
              ? 'Hide Full Dossier & Rank Ladder'
              : 'Full Dossier, Forces & Rank Ladder'}
          </span>
          {creatorExpanded ? (
            <ChevronUp className="w-3.5 h-3.5" aria-hidden="true" />
          ) : (
            <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
          )}
        </button>

        {creatorExpanded && (
          <div className="pt-2 border-t border-white/[0.08]">
            <TabbedDossierContent
              faction={faction}
              dossier={dossier}
              eraName={eraName}
              activeTab={activeTab}
              onChangeTab={setActiveTab}
            />
          </div>
        )}
      </div>
    );
  }

  return (
    <div
      data-testid={`faction-dossier-panel-${faction.id}`}
      className="pt-2.5 border-t border-white/[0.08] space-y-3 text-xs"
    >
      {/* Motto + Government / Capital Summary */}
      <div className="flex items-start gap-3">
        <FactionCrestSvg factionId={faction.id} factionName={faction.name} size={36} />
        <div className="min-w-0 flex-1 space-y-1">
          <div className="text-[11px] italic text-[#CBD5E1]">“{dossier.motto}”</div>
          <div className="font-mono-tabular text-[11px] text-[#96A3B3]">
            {dossier.governmentType} · Capital:{' '}
            <span className="text-[#ECEFF4]">{dossier.capitalWorld}</span> ·{' '}
            {forcePolicyText}
          </div>
        </div>
      </div>

      <TabbedDossierContent
        faction={faction}
        dossier={dossier}
        eraName={eraName}
        activeTab={activeTab}
        onChangeTab={setActiveTab}
      />

      {pactSlot && (
        <div className="pt-2.5 border-t border-white/[0.08] space-y-2.5">
          {pactSlot}
        </div>
      )}
    </div>
  );
};
