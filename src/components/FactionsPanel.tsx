import React, { useState } from 'react';
import { BookOpen, ChevronDown, ChevronUp, Compass, Crosshair, GitBranch, History, Lock, Shield } from 'lucide-react';
import type { CharacterState, GameCatalog } from '../engine/types';
import {
  ADULT_AGE,
  canDefectToFaction,
  ensureGalacticTimelineState,
  evaluateLifeRibbons,
  executeFactionDiplomacy,
  formatGalacticYear,
  getActiveFactionsForEra,
  getEffectiveEraData,
  getFactionById,
  getFactionDiplomacyOptions,
  getLoreForEra,
  getLoreForFaction,
  getReputationStanding,
  getWarAndDiplomacyEconomyModifiers,
} from '../engine/engine';
import type { DiplomaticPosture, FactionDiplomacyActionId } from '../engine/types';
import { participateInSectorSiege } from '../engine/sandboxFeatures';
import { CollapsibleSection } from './CollapsibleSection';
import { EraBackdropImage } from './DatapadEmblem';
import { type ExpansionCommitFn } from './ExpansionPanels';
import { GalaxyMapPanel } from './GalaxyMapPanel';

interface FactionsPanelProps {
  state: CharacterState;
  catalog: GameCatalog;
  onDefect: (targetFactionId: string) => void;
  onTravelPlanet?: (planetId: string) => void;
  onCommitState?: ExpansionCommitFn;
}

const FORCE_POLICY_LABEL: Record<string, string> = {
  encouraged: 'Force Users Welcomed',
  restricted: 'Force Strictly Regulated',
  hunted: 'Jedi Hunted · Dark Enforcers Only',
  neutral: 'Indifferent to the Force',
  dark_preferred: 'Dark Side Advantageous',
};

export const FactionsPanel: React.FC<FactionsPanelProps> = React.memo(({ state, catalog, onDefect, onTravelPlanet, onCommitState }) => {
  const [openEraOverview, setOpenEraOverview] = useState(true);
  const [openSieges, setOpenSieges] = useState(true);
  const [openFactions, setOpenFactions] = useState(true);
  const [openTimeline, setOpenTimeline] = useState(true);
  const [expandedFactionLore, setExpandedFactionLore] = useState<Record<string, boolean>>({});

  const era = getEffectiveEraData(state, catalog);
  const galacticState = ensureGalacticTimelineState(state, catalog);
  const activeFactions = getActiveFactionsForEra(catalog, state.eraId);
  const currentFaction = activeFactions.find((f) => f.id === state.factionId);
  const eraLore = era ? getLoreForEra(state.eraId, catalog) : [];
  const activeSieges = state.activeSieges ?? [];
  const isChild = state.age < ADULT_AGE;
  const yearsUntilConflictAge = Math.max(0, ADULT_AGE - state.age);
  const siegeActionsLocked =
    isChild ||
    !state.alive ||
    Boolean(state.prison) ||
    state.actionsRemaining <= 0 ||
    Boolean(state.pendingEventId) ||
    Boolean(state.pendingTransitionId) ||
    Boolean(state.pendingCareerMilestoneId);
  const siegeLockTitle = isChild
    ? `Requires Age ${ADULT_AGE}+ to participate in sector conflicts (Current Age: ${state.age})`
    : undefined;

  const handleSiegeAction = (
    siegeId: string,
    action: 'rally_defense' | 'spearhead_assault' | 'run_blockade'
  ) => {
    if (!onCommitState) return;
    const res = participateInSectorSiege(state, siegeId, action, catalog);
    const synced = res.success
      ? { ...res.state, unlockedRibbonIds: evaluateLifeRibbons(res.state, catalog).unlockedRibbonIds }
      : res.state;
    onCommitState(synced, res.message, res.success ? 'victory' : 'alert');
  };

  const handleDiplomacyAction = (targetFactionId: string, actionId: FactionDiplomacyActionId) => {
    if (!onCommitState) return;
    const res = executeFactionDiplomacy(state, targetFactionId, actionId, catalog);
    onCommitState(res.state, res.message, res.success ? 'promote' : 'alert');
  };

  const warEconomy = getWarAndDiplomacyEconomyModifiers(state);
  const postureLabels: Record<DiplomaticPosture, string> = {
    neutral: 'Neutral Relations',
    trade_pact: 'Trade Pact (+2,800 cr/yr)',
    ceasefire: 'Active Ceasefire',
    allied: 'Grand Coalition (+4,500 cr/yr)',
    war: 'Open Galactic War',
  };

  const allExpanded = openEraOverview && openSieges && openFactions && openTimeline;
  const setAll = (next: boolean) => {
    setOpenEraOverview(next);
    setOpenSieges(next);
    setOpenFactions(next);
    setOpenTimeline(next);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 px-1">
        <span className="font-mono-tabular text-xs text-[#94A3B8]">
          {activeFactions.length} Active Factions · Allegiance: {currentFaction?.shortName ?? state.factionId} ·{' '}
          <span className={galacticState.timelineMode === 'divergent' ? 'text-[#38BDF8] font-semibold' : 'text-[#E0A43E]'}>
            {galacticState.timelineMode === 'divergent' ? 'Divergent Timeline Active' : 'Canonical Timeline'}
          </span>{' '}
          · <span className="text-[#CBD5E1]">{warEconomy.summaryLabel}</span>
        </span>
        <button
          type="button"
          onClick={() => setAll(!allExpanded)}
          className="min-h-[36px] rounded-lg border border-[#253142] bg-[#111720] px-3 text-xs font-semibold text-[#CBD5E1] hover:border-[#E0A43E] hover:text-white whitespace-nowrap"
        >
          {allExpanded ? 'Collapse All' : 'Expand All Categories'}
        </button>
      </div>

      {/* 1. Current Era Overview & Lore Briefing */}
      {era && (
        <CollapsibleSection
          testId="factions-era-overview"
          title={era.name}
          subtitle={`${formatGalacticYear(era.startYear)} – ${formatGalacticYear(era.endYear)} · ${era.currencyName}`}
          meta={
            galacticState.timelineMode === 'divergent'
              ? `Divergence ×${galacticState.divergenceCount}`
              : formatGalacticYear(state.currentYear)
          }
          metaAccentClass={galacticState.timelineMode === 'divergent' ? 'text-[#38BDF8]' : 'text-[#E0A43E]'}
          icon={<Compass className="w-5 h-5 text-[#E0A43E]" aria-hidden="true" />}
          open={openEraOverview}
          onToggle={() => setOpenEraOverview((v) => !v)}
        >
          <div>
            <div className="relative h-36 sm:h-44 w-full">
              <EraBackdropImage
                src={era.bannerImage}
                alt={era.name}
                title={era.name}
                className="h-full w-full"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#111720] via-[#111720]/70 to-[#111720]/10" />
              <div className="absolute bottom-3 left-4 right-4 sm:left-5 sm:right-5">
                <div className="font-mono-tabular text-xs font-medium text-[#E0A43E]">
                  {formatGalacticYear(state.currentYear)} · {formatGalacticYear(era.startYear)} – {formatGalacticYear(era.endYear)} · {era.currencyName}
                </div>
                <div className="font-display text-2xl font-bold tracking-wide text-white">
                  {era.name}
                </div>
              </div>
            </div>
            <div className="p-4 sm:p-5 space-y-3">
              {galacticState.activeAlternateEra && (
                <div
                  data-testid="factions-alternate-timeline-banner"
                  className="rounded-xl border border-[#38BDF8]/50 bg-[#0D1E2E] p-3.5 space-y-1.5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 font-mono-tabular text-xs font-bold uppercase tracking-wider text-[#38BDF8]">
                      <GitBranch className="w-3.5 h-3.5 shrink-0" />
                      Procedural Alternate Era · Diverged in {formatGalacticYear(galacticState.activeAlternateEra.divergedYear)}
                    </span>
                    <span className="font-mono-tabular text-[11px] text-[#F4D18C]">
                      Architect: {galacticState.activeAlternateEra.founderTitle} {galacticState.activeAlternateEra.founderName}
                    </span>
                  </div>
                  <p className="text-xs text-[#BAE6FD] leading-relaxed">
                    {galacticState.activeAlternateEra.loreTradition} — Predetermined era shifts have been superseded by your high-tier sovereign trajectory.
                  </p>
                </div>
              )}

              <p className="text-sm text-[#B2C0D0] leading-relaxed">{era.summary}</p>

              {/* Interactive Galactic Territory Map (36 Worlds) */}
              <GalaxyMapPanel
                state={state}
                catalog={catalog}
                onTravelPlanet={onTravelPlanet}
              />

              {eraLore[0] && (
                <div className="rounded-xl border border-[#1E2937] bg-[#0D131B] p-3.5 space-y-1.5">
                  <div className="text-xs font-semibold text-[#4EA8DE] inline-flex items-center gap-1.5">
                    <BookOpen className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    {eraLore[0].title}
                  </div>
                  <p className="text-xs text-[#A5B4C6] leading-relaxed">{eraLore[0].body}</p>
                </div>
              )}
              {currentFaction && (
                <p className="text-xs text-[#94A3B8] border-t border-[#1E2937] pt-3">
                  Current Allegiance Protocol ({currentFaction.shortName}): {currentFaction.defectionRules.loreNote}
                </p>
              )}
            </div>
          </div>
        </CollapsibleSection>
      )}

      {/* 1.5 Dynamic Sector Sieges & Shifting Map Control */}
      <CollapsibleSection
        testId="factions-sieges-section"
        title="Dynamic Sector Sieges & Warfronts"
        subtitle="Intervene in active orbital sieges to flip planetary ownership on the Galaxy Map or run trade blockades"
        meta={
          activeSieges.length > 0
            ? `${activeSieges.length} Active Flashpoint${activeSieges.length === 1 ? '' : 's'}${isChild ? ` · Age ${ADULT_AGE}+` : ''}`
            : isChild
              ? `Read-Only · Age ${ADULT_AGE}+`
              : 'Sectors Quiet'
        }
        metaAccentClass={activeSieges.length > 0 ? 'text-[#F87171]' : 'text-[#94A3B8]'}
        icon={<Crosshair className="w-5 h-5 text-[#F87171]" aria-hidden="true" />}
        open={openSieges}
        onToggle={() => setOpenSieges((v) => !v)}
      >
        <div className="p-4 sm:p-5 space-y-3">
          {isChild && (
            <div
              data-testid="siege-child-restriction-notice"
              role="note"
              className="flex items-start gap-2.5 rounded-xl border border-[#E0A43E]/40 bg-[#1B160D] px-3.5 py-2.5 text-xs text-[#F4D18C]"
            >
              <Lock className="mt-0.5 h-4 w-4 shrink-0 text-[#E0A43E]" aria-hidden="true" />
              <div className="leading-relaxed">
                <span className="font-semibold text-[#E0A43E]">
                  Youth Conflict Restriction (Age {ADULT_AGE}+ Required):
                </span>{' '}
                Children cannot intervene in orbital sieges, planetary assaults, or blockade runs. You can follow active conflicts read-only now and participate once you reach Age {ADULT_AGE}{' '}
                <span className="font-mono-tabular text-[#CBD5E1]">
                  (Current Age: {state.age} · {yearsUntilConflictAge} yr{yearsUntilConflictAge === 1 ? '' : 's'} remaining)
                </span>
                .
              </div>
            </div>
          )}

          {activeSieges.length === 0 ? (
            <div className="rounded-xl border border-[#1E2937] bg-[#0D131B] p-3.5 text-xs text-[#94A3B8] leading-relaxed">
              No active orbital sieges this year. As galactic years advance, rival powers launch dynamic sector sieges that surge local trade commodity prices and shift territory control across the 36-world map.
            </div>
          ) : (
            activeSieges.map((siege) => {
              const atk = getFactionById(catalog, siege.attackerFactionId);
              const def = getFactionById(catalog, siege.defenderFactionId);
              const atkName = atk?.shortName ?? siege.attackerFactionId;
              const defName = def?.shortName ?? siege.defenderFactionId;
              return (
                <div
                  key={siege.id}
                  data-testid={`siege-card-${siege.planetId}`}
                  className="rounded-xl border border-[#49252D] bg-[#130E12] p-4 space-y-3"
                >
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <div>
                      <h4 className="text-sm font-bold text-white">
                        Siege of {siege.planetName}
                      </h4>
                      <div className="font-mono-tabular text-xs text-[#CBD5E1]">
                        <span style={{ color: atk?.accentColor ?? '#F87171' }}>{atkName}</span> Assault vs{' '}
                        <span style={{ color: def?.accentColor ?? '#38BDF8' }}>{defName}</span> Garrison · Intensity{' '}
                        {siege.intensity}/5
                        {siege.blockadeActive && (
                          <span className="text-[#F87171] font-semibold"> · Trade Blockade Active</span>
                        )}
                      </div>
                    </div>
                    <span className="font-mono-tabular text-xs font-semibold text-[#E0A43E]">
                      Warfront {siege.warfrontProgress}% Attacker Control
                    </span>
                  </div>

                  {/* Warfront Progress Bar */}
                  <div className="space-y-1">
                    <div className="flex items-center justify-between font-mono-tabular text-[10px] text-[#94A3B8]">
                      <span>0% {defName} Holds</span>
                      <span>100% {atkName} Captures World</span>
                    </div>
                    <div className="h-2 w-full rounded-full bg-[#1C2634] overflow-hidden">
                      <div
                        className="h-full rounded-full bg-[#F87171] transition-all duration-300"
                        style={{ width: `${siege.warfrontProgress}%` }}
                      />
                    </div>
                  </div>

                  {/* Campaign Actions */}
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      data-testid={`siege-defend-${siege.planetId}`}
                      disabled={siegeActionsLocked || !onCommitState}
                      title={siegeLockTitle}
                      onClick={() => handleSiegeAction(siege.id, 'rally_defense')}
                      className="min-h-[40px] px-3.5 rounded-lg border border-[#38BDF8]/50 bg-[#122233] text-xs font-semibold text-[#BAE6FD] hover:bg-[#193047] disabled:opacity-45 disabled:cursor-not-allowed"
                    >
                      Rally {defName} Defense (1 Action · -28%)
                    </button>
                    <button
                      type="button"
                      data-testid={`siege-attack-${siege.planetId}`}
                      disabled={siegeActionsLocked || !onCommitState}
                      title={siegeLockTitle}
                      onClick={() => handleSiegeAction(siege.id, 'spearhead_assault')}
                      className="min-h-[40px] px-3.5 rounded-lg border border-[#F87171]/55 bg-[#2A1419] text-xs font-semibold text-[#FCA5A5] hover:bg-[#3A1B22] disabled:opacity-45 disabled:cursor-not-allowed"
                    >
                      Spearhead {atkName} Assault (1 Action · +28%)
                    </button>
                    <button
                      type="button"
                      data-testid={`siege-blockade-${siege.planetId}`}
                      disabled={siegeActionsLocked || !onCommitState}
                      title={siegeLockTitle}
                      onClick={() => handleSiegeAction(siege.id, 'run_blockade')}
                      className="min-h-[40px] px-3.5 rounded-lg bg-[#E0A43E] text-xs font-bold text-[#0B0F14] hover:bg-[#EBBA61] disabled:bg-[#192330] disabled:text-[#5B6B7F] disabled:cursor-not-allowed"
                    >
                      Run Blockade (1 Action · Credits)
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </CollapsibleSection>

      {/* 2. Active Factions Standing, Lore & Defection */}
      <CollapsibleSection
        testId="factions-list-section"
        title="Active Galactic Factions"
        subtitle="Inspect faction doctrines, galactic hegemony, rank ladders, standing meters, or defect to rival banners"
        meta={`${activeFactions.length} Powers`}
        metaAccentClass="text-[#4EA8DE]"
        icon={<Shield className="w-5 h-5 text-[#4EA8DE]" aria-hidden="true" />}
        open={openFactions}
        onToggle={() => setOpenFactions((v) => !v)}
      >
        <div className="divide-y divide-[#1E2937]">
          {activeFactions.map((fac) => {
            const rep = state.factionRep[fac.id] ?? 0;
            const standing = getReputationStanding(rep);
            const hegemony = galacticState.factionPowerBalance[fac.id] ?? 50;
            const isAligned = state.factionId === fac.id;
            const defectCheck = canDefectToFaction(state, fac.id, catalog);
            const barPercent = Math.round(((rep + 100) / 200) * 100);
            const facLore = getLoreForFaction(fac.id, catalog);
            const loreOpen = Boolean(expandedFactionLore[fac.id]);

            return (
              <article key={fac.id} className="p-4 sm:p-5 space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-baseline gap-x-2">
                      <h4 className="text-base font-semibold text-white">{fac.name}</h4>
                      {isAligned && (
                        <span className="font-mono-tabular text-xs font-semibold text-[#E0A43E]">
                          Active Allegiance
                        </span>
                      )}
                      <span className="font-mono-tabular text-xs text-[#38BDF8]">
                        Hegemony {hegemony}%
                      </span>
                    </div>
                    <div className="font-mono-tabular text-xs text-[#94A3B8]">
                      HQ: {fac.headquarters} · {FORCE_POLICY_LABEL[fac.forcePolicy] ?? fac.forcePolicy}
                    </div>
                  </div>

                  {!isAligned && (
                    <button
                      type="button"
                      disabled={!defectCheck.eligible}
                      onClick={() => onDefect(fac.id)}
                      aria-label={`Defect to ${fac.name}`}
                      className={`min-h-[44px] px-4 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                        defectCheck.eligible
                          ? 'border border-[#E0A43E] text-[#E0A43E] hover:bg-[#E0A43E] hover:text-[#0B0F14]'
                          : 'border border-[#253142] text-[#64748B] cursor-not-allowed'
                      }`}
                    >
                      Pledge / Defect
                    </button>
                  )}
                </div>

                <p className="text-sm text-[#A5B4C6] leading-relaxed">{fac.description}</p>

                {/* Multi-Tier Rank Ladder & Rivals Metadata */}
                <div className="space-y-1 text-xs text-[#94A3B8]">
                  <div className="leading-relaxed">
                    <span className="font-medium text-[#CBD5E1]">
                      Rank Ladder ({fac.rank_ladder.length} Tiers):
                    </span>{' '}
                    {fac.rank_ladder.join(' → ')}
                  </div>
                  {fac.rivals.length > 0 && (
                    <div>
                      <span className="font-medium text-[#CBD5E1]">Rivals:</span>{' '}
                      {fac.rivals
                        .map((rid) => getFactionById(catalog, rid)?.shortName ?? rid)
                        .join(' · ')}
                    </div>
                  )}
                </div>

                {/* Expandable Faction Lore & Doctrine */}
                {facLore.length > 0 && (
                  <div>
                    <button
                      type="button"
                      onClick={() =>
                        setExpandedFactionLore((prev) => ({ ...prev, [fac.id]: !prev[fac.id] }))
                      }
                      aria-expanded={loreOpen}
                      className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#4EA8DE] hover:text-[#7CC4EE]"
                    >
                      <BookOpen className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      <span>{loreOpen ? 'Hide Doctrine & Lore' : `Read Doctrine & Lore (${facLore.length})`}</span>
                      {loreOpen ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                    </button>
                    {loreOpen && (
                      <div className="mt-2 space-y-2 rounded-xl border border-[#1E2937] bg-[#0D131B] p-3">
                        {facLore.map((entry) => (
                          <div key={entry.id} className="space-y-1 text-xs">
                            <div className="font-semibold text-white">{entry.title}</div>
                            <p className="text-[#9FB0C3] leading-relaxed">{entry.body}</p>
                            {entry.keyFigures.length > 0 && (
                              <div className="font-mono-tabular text-[11px] text-[#E0A43E]">
                                Notable Figures: {entry.keyFigures.join(' · ')}
                              </div>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {/* Reputation Meter */}
                <div className="space-y-1.5">
                  <div className="flex items-baseline justify-between text-xs">
                    <span className="text-[#94A3B8]">Reputation Standing</span>
                    <span className="font-mono-tabular font-medium text-[#E6EDF5]">
                      {rep > 0 ? `+${rep}` : rep} · {standing}
                    </span>
                  </div>
                  <div className="relative h-2 w-full rounded-full bg-[#1C2634] overflow-hidden">
                    <div className="absolute top-0 bottom-0 left-1/2 w-px bg-[#475569]" aria-hidden="true" />
                    <div
                      className="h-full rounded-full transition-[width] duration-200"
                      style={{ width: `${barPercent}%`, backgroundColor: fac.accentColor }}
                    />
                  </div>
                </div>

                {!isAligned && !defectCheck.eligible && (
                  <p className="text-xs text-[#D68989]">{defectCheck.reasons[0]}</p>
                )}

                {/* Active Faction Diplomacy Console */}
                {!isAligned && onCommitState && (() => {
                  const diplomacyOptions = getFactionDiplomacyOptions(state, fac.id, catalog);
                  const posture: DiplomaticPosture = galacticState.diplomaticPacts?.[fac.id] ?? 'neutral';
                  const postureColor =
                    posture === 'war'
                      ? 'text-[#F87171]'
                      : posture === 'allied' || posture === 'trade_pact'
                        ? 'text-[#4EBA87]'
                        : posture === 'ceasefire'
                          ? 'text-[#38BDF8]'
                          : 'text-[#94A3B8]';
                  return (
                    <div
                      data-testid={`faction-diplomacy-${fac.id}`}
                      className="rounded-xl border border-[#1E2937] bg-[#0D131B] p-3 space-y-2"
                    >
                      <div className="flex flex-wrap items-baseline justify-between gap-2 text-xs">
                        <span className="font-semibold text-[#E6EDF5]">Diplomatic Channels</span>
                        <span className={`font-mono-tabular ${postureColor}`}>
                          {postureLabels[posture]}
                        </span>
                      </div>
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                        {diplomacyOptions.map((opt) => {
                          const disabled =
                            !opt.unlocked ||
                            siegeActionsLocked ||
                            state.credits < opt.costCredits;
                          const shortLabel =
                            opt.id === 'trade_pact'
                              ? 'Trade Pact'
                              : opt.id === 'ceasefire'
                                ? 'Ceasefire'
                                : opt.id === 'coalition'
                                  ? 'Coalition'
                                  : 'Declare War';
                          return (
                            <button
                              key={opt.id}
                              type="button"
                              disabled={disabled}
                              title={opt.lockReason ?? opt.description}
                              onClick={() => handleDiplomacyAction(fac.id, opt.id)}
                              className={`min-h-[40px] rounded-lg border px-2.5 text-[11px] font-semibold transition-colors disabled:opacity-40 disabled:cursor-not-allowed ${
                                opt.id === 'declare_war'
                                  ? 'border-[#5A2D35] bg-[#211318] text-[#FCA5A5] hover:border-[#F87171]'
                                  : 'border-[#28384D] bg-[#141D29] text-[#E2E8F0] hover:border-[#38BDF8]'
                              }`}
                            >
                              {shortLabel} ({opt.costCredits.toLocaleString()} cr)
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  );
                })()}
              </article>
            );
          })}
        </div>
      </CollapsibleSection>

      {/* 3. Galactic Historical Timeline */}
      {era && (
        <CollapsibleSection
          testId="factions-timeline-section"
          title="Era Historical Timeline"
          subtitle="Canonical turning points across your current galactic epoch"
          meta={`${era.galacticMilestones.filter((m) => state.currentYear >= m.year).length}/${era.galacticMilestones.length} Reached`}
          icon={<History className="w-5 h-5 text-[#E0A43E]" aria-hidden="true" />}
          open={openTimeline}
          onToggle={() => setOpenTimeline((v) => !v)}
        >
          <div className="px-4 sm:px-5 divide-y divide-[#1E2937]">
            {era.galacticMilestones.map((ms, idx) => {
              const reached = state.currentYear >= ms.year;
              return (
                <div key={`${era.id}_${ms.year}_${ms.title}_${idx}`} className="py-3 space-y-1">
                  <div className="flex items-baseline justify-between gap-3">
                    <span
                      className={`text-sm font-semibold ${
                        reached ? 'text-white' : 'text-[#64748B]'
                      }`}
                    >
                      {ms.title}
                    </span>
                    <span
                      className={`font-mono-tabular text-xs whitespace-nowrap ${
                        reached ? 'text-[#E0A43E]' : 'text-[#64748B]'
                      }`}
                    >
                      {formatGalacticYear(ms.year)} · {reached ? 'Occurred' : 'Upcoming'}
                    </span>
                  </div>
                  <p className={`text-xs leading-relaxed ${reached ? 'text-[#9FB0C3]' : 'text-[#546478]'}`}>
                    {reached ? ms.description : 'Galactic intelligence has not yet witnessed this turning point.'}
                  </p>
                </div>
              );
            })}
          </div>
        </CollapsibleSection>
      )}
    </div>
  );
});
