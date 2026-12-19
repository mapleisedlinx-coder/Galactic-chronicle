import React, { useMemo, useState } from 'react';
import { ChevronDown, ChevronUp, Compass, History, Users } from 'lucide-react';
import { formatGalacticYear } from '../engine/engine';
import {
  getLivingGalaxy5DashboardBrief,
  resolveLivingGalaxy5Decision,
  type AutonomousNpc,
} from '../engine/livingGalaxy5';
import type { CharacterState, GameCatalog } from '../engine/types';
import { playDatapadTone } from '../engine/sound';
import { useCollapsiblePreference } from '../hooks/useCollapsiblePreference';
import type { ExpansionCommitFn } from './ExpansionPanels';

interface LivingGalaxy5CardProps {
  state: CharacterState;
  catalog: GameCatalog;
  onCommitState?: ExpansionCommitFn;
}

type CardTab = 'now' | 'people' | 'why';

function formatSignedPct(multiplier: number): string {
  const pct = Math.round((multiplier - 1) * 100);
  if (pct === 0) return 'Normal';
  return `${pct > 0 ? '+' : ''}${pct}%`;
}

function formatTrustLabel(trust: number): string {
  if (trust >= 65) return `Devoted (${trust})`;
  if (trust >= 35) return `Warm (${trust})`;
  if (trust >= 5) return `Cautious (${trust})`;
  if (trust >= -25) return `Strained (${trust})`;
  return `Hostile (${trust})`;
}

const NpcRow: React.FC<{ npc: AutonomousNpc }> = ({ npc }) => {
  const trustTone = !npc.alive
    ? 'text-[#96A3B3]'
    : npc.trust >= 35
      ? 'text-[#8CE0B5]'
      : npc.trust < 0
        ? 'text-[#F5A3A3]'
        : 'text-[#F4D18C]';

  return (
    <div
      className="rounded-lg border border-[#1E2E42] bg-[#0F1824] p-3"
      data-testid={`lg5-npc-${npc.role}`}
    >
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <div className="min-w-0">
          <div className="text-[13px] font-semibold text-[#E6EDF7]">{npc.name}</div>
          <div className="text-[11px] text-[#9FB0C4]">
            {npc.roleLabel} · {npc.career} · {npc.factionName}
          </div>
        </div>
        <div className={`text-[11px] font-medium whitespace-nowrap ${trustTone}`}>
          {npc.alive
            ? `${formatTrustLabel(npc.trust)} · ${npc.savings.toLocaleString()} cr`
            : `Deceased (${npc.deathYear !== null ? formatGalacticYear(npc.deathYear) : 'Past'})`}
        </div>
      </div>

      <p className="mt-1.5 text-[12px] leading-relaxed text-[#D0DCEB]">
        {npc.alive ? npc.lastAutonomousAction : `${npc.deathCause ?? 'Passed away.'} Cannot testify or return as a living contact.`}
      </p>

      <div className="mt-1.5 space-y-0.5 text-[11px] text-[#8EA2BA]">
        <div>
          <span className="text-[#A8B9CC]">Ambition:</span> {npc.ambition}
        </div>
        <div>
          <span className="text-[#A8B9CC]">Family:</span> {npc.familyStatus}
        </div>
      </div>
    </div>
  );
};

export const LivingGalaxy5Card: React.FC<LivingGalaxy5CardProps> = React.memo(
  ({ state, catalog, onCommitState }) => {
    const [isOpen, toggleOpen] = useCollapsiblePreference('story_living_galaxy_5', true);
    const [tab, setTab] = useState<CardTab>('now');
    const [errorMessage, setErrorMessage] = useState<string | null>(null);

    const brief = useMemo(() => getLivingGalaxy5DashboardBrief(state, catalog), [state, catalog]);
    const livingCount = useMemo(
      () => brief.closestPeople.filter((p) => p.alive).length,
      [brief.closestPeople]
    );

    const handleChoose = (choiceId: string, label: string) => {
      if (!onCommitState) return;
      const result = resolveLivingGalaxy5Decision(state, choiceId, catalog);
      if (!result.resolved) {
        setErrorMessage(result.error ?? 'Unable to resolve this decision right now.');
        playDatapadTone('nav');
        return;
      }
      setErrorMessage(null);
      playDatapadTone('confirm');
      onCommitState(result.state, `Living Galaxy: ${label}`, 'confirm');
    };

    // Remote crises must not be attributed to the player's current port.
    const condition = brief.currentCondition;
    const priceText = condition ? `${formatSignedPct(condition.priceMultiplier)} prices` : 'Normal prices';
    const payText = condition ? `${formatSignedPct(condition.salaryMultiplier)} wages` : 'Normal wages';

    return (
      <section
        id="living-galaxy-5-panel"
        data-testid="living-galaxy-5-panel"
        aria-label="The Living Galaxy"
        data-chapter={tab}
        className="rounded-xl border border-[#243449] bg-[#0B121C] p-3.5 sm:p-4"
      >
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0 flex-1">
            <div className="text-[11px] font-semibold uppercase tracking-[0.13em] text-[#6BA8D9]">
              The Living Galaxy · {brief.roleLensLabel.replace(/ Lens$/, '')}
            </div>
            <div className="mt-1 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[12px] text-[#9FB0C4]">
              <span className="font-medium text-[#E6EDF7]">{brief.currentPlanetName}</span>
              <span>·</span>
              <span
                className={
                  condition?.severity === 'high'
                    ? 'font-medium text-[#F4D18C]'
                    : condition?.kind === 'boom'
                      ? 'font-medium text-[#8CE0B5]'
                      : 'text-[#C5D2E2]'
                }
              >
                {condition?.label ?? 'Steady Trade Lanes'}
              </span>
              <span>·</span>
              <span>{priceText}</span>
              <span>·</span>
              <span>{payText}</span>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              playDatapadTone('nav');
              toggleOpen();
            }}
            aria-expanded={isOpen}
            className="inline-flex min-h-[44px] sm:min-h-[34px] items-center gap-1 rounded-lg border border-[#2A3D56] bg-[#101A28] px-2.5 sm:px-3 text-[12px] font-medium text-[#D0DCEB] hover:border-[#4A6B91] hover:text-white whitespace-nowrap shrink-0"
          >
            {isOpen ? 'Hide' : 'Expand'}
            {isOpen ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
          </button>
        </div>

        {isOpen && (
          <div className="mt-3 space-y-3">
            {/* Compact 3-way view selector — stays single-row on 390px mobile */}
            <div className="grid grid-cols-3 gap-1.5 border-b border-[#1D2B3D] pb-2.5 sm:flex sm:flex-wrap" role="tablist">
              <button
                type="button"
                role="tab"
                aria-selected={tab === 'now'}
                data-testid="lg5-tab-now"
                onClick={() => setTab('now')}
                className={`inline-flex min-h-[44px] sm:min-h-[34px] items-center justify-center gap-1 rounded-lg border px-2 sm:px-3 text-[11px] sm:text-[12px] font-medium whitespace-nowrap shrink-0 ${
                  tab === 'now'
                    ? 'border-[#6BA8D9] bg-[#132438] text-[#E6EDF7]'
                    : 'border-[#223247] bg-[#0E1622] text-[#9FB0C4] hover:text-[#E6EDF7]'
                }`}
              >
                <Compass size={13} className="shrink-0" />
                <span>{brief.activeBeat ? 'Decision' : 'World Now'}</span>
              </button>

              <button
                type="button"
                role="tab"
                aria-selected={tab === 'people'}
                data-testid="lg5-tab-people"
                onClick={() => setTab('people')}
                className={`inline-flex min-h-[44px] sm:min-h-[34px] items-center justify-center gap-1 rounded-lg border px-2 sm:px-3 text-[11px] sm:text-[12px] font-medium whitespace-nowrap shrink-0 ${
                  tab === 'people'
                    ? 'border-[#6BA8D9] bg-[#132438] text-[#E6EDF7]'
                    : 'border-[#223247] bg-[#0E1622] text-[#9FB0C4] hover:text-[#E6EDF7]'
                }`}
              >
                <Users size={13} className="shrink-0" />
                <span>People ({livingCount}/{brief.closestPeople.length})</span>
              </button>

              <button
                type="button"
                role="tab"
                aria-selected={tab === 'why'}
                data-testid="lg5-tab-why"
                onClick={() => setTab('why')}
                className={`inline-flex min-h-[44px] sm:min-h-[34px] items-center justify-center gap-1 rounded-lg border px-2 sm:px-3 text-[11px] sm:text-[12px] font-medium whitespace-nowrap shrink-0 ${
                  tab === 'why'
                    ? 'border-[#6BA8D9] bg-[#132438] text-[#E6EDF7]'
                    : 'border-[#223247] bg-[#0E1622] text-[#9FB0C4] hover:text-[#E6EDF7]'
                }`}
              >
                <History size={13} className="shrink-0" />
                <span className="sm:hidden">Why ({brief.recentDecisions.length})</span>
                <span className="hidden sm:inline">Why It Happened ({brief.recentDecisions.length})</span>
              </button>
            </div>

            {tab === 'now' && (
              <div className="space-y-3">
                {/* Active traceable story decision */}
                {state.alive && brief.activeBeat && (
                  <div
                    className="rounded-lg border border-[#365475] bg-[#0F1B2A] p-3.5"
                    data-testid="lg5-active-beat"
                  >
                    <div className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#D98A2B]">
                      {brief.activeBeat.eyebrow}
                    </div>
                    <h3 className="mt-1 text-[16px] font-semibold text-[#F0F5FC]">
                      {brief.activeBeat.title}
                    </h3>
                    <p className="mt-1.5 text-[13px] leading-relaxed text-[#D0DCEB]">
                      {brief.activeBeat.briefing}
                    </p>
                    <p className="mt-1.5 text-[11px] text-[#9FB0C4]">
                      Why this happened: {brief.activeBeat.whyTriggered}
                    </p>

                    {errorMessage && (
                      <div className="mt-2 rounded-md border border-[#DC4C4C]/45 bg-[#1B1014] px-2.5 py-1.5 text-[12px] text-[#F5A3A3]">
                        {errorMessage}
                      </div>
                    )}

                    <div className="mt-3 space-y-2">
                      {brief.activeBeat.choices.map((choice) => (
                        <button
                          key={choice.id}
                          type="button"
                          disabled={choice.disabled || !onCommitState}
                          data-testid={`lg5-choice-${choice.id}`}
                          onClick={() => handleChoose(choice.id, choice.label)}
                          className={`w-full rounded-lg border p-3 text-left transition-colors ${
                            choice.disabled
                              ? 'cursor-not-allowed border-[#233042] bg-[#0C131D] opacity-60'
                              : 'border-[#2C425E] bg-[#122033] hover:border-[#6BA8D9] hover:bg-[#172941]'
                          }`}
                        >
                          <div className="flex flex-wrap items-baseline justify-between gap-2">
                            <span className="text-[13px] font-semibold text-[#F0F5FC]">
                              {choice.label}
                            </span>
                            {choice.disabled && choice.disabledReason && (
                              <span className="text-[11px] font-medium text-[#F5A3A3]">
                                {choice.disabledReason}
                              </span>
                            )}
                          </div>
                          <p className="mt-1 text-[12px] leading-snug text-[#B8C7D9]">
                            {choice.summary}
                          </p>
                          <div className="mt-2 grid grid-cols-2 gap-x-3 gap-y-1 text-[11px] text-[#8EA2BA]">
                            <span>
                              <strong className="font-medium text-[#C5D2E2]">Civilians:</strong>{' '}
                              {choice.riskPreview.civilians}
                            </span>
                            <span>
                              <strong className="font-medium text-[#C5D2E2]">Supplies:</strong>{' '}
                              {choice.riskPreview.supplies}
                            </span>
                            <span>
                              <strong className="font-medium text-[#C5D2E2]">Trust:</strong>{' '}
                              {choice.riskPreview.trust}
                            </span>
                            <span>
                              <strong className="font-medium text-[#C5D2E2]">Rank:</strong>{' '}
                              {choice.riskPreview.rank}
                            </span>
                          </div>
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {/* Immediate traceable feedback after making a choice */}
                {brief.lastFeedback && (
                  <div
                    className="rounded-lg border border-[#284A3E] bg-[#0D1A16] p-3"
                    data-testid="lg5-last-feedback"
                  >
                    <div className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#8CE0B5]">
                      Latest Consequence · {formatGalacticYear(brief.lastFeedback.year)}
                    </div>
                    <div className="mt-1 text-[13px] font-semibold text-[#E6EDF7]">
                      {brief.lastFeedback.title}
                    </div>
                    <p className="mt-1 text-[12px] leading-relaxed text-[#C9DBCE]">
                      {brief.lastFeedback.summary}
                    </p>
                    <div className="mt-2 space-y-1 text-[11px] text-[#9BB8A8]">
                      <div>
                        <strong className="text-[#D8EBE0]">Who changed their mind:</strong>{' '}
                        {brief.lastFeedback.whoChangedMind}
                      </div>
                      <div>
                        <strong className="text-[#D8EBE0]">What you can do next:</strong>{' '}
                        {brief.lastFeedback.whatNext}
                      </div>
                    </div>
                  </div>
                )}

                {/* Funeral accounts when deceased */}
                {!state.alive && brief.funeralAccounts.length > 0 && (
                  <div
                    className="rounded-lg border border-[#3A3548] bg-[#12111B] p-3.5"
                    data-testid="lg5-funeral-accounts"
                  >
                    <div className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#C4B5FD]">
                      Memorial Accounts · Surviving Witnesses Only
                    </div>
                    <div className="mt-2 space-y-2.5">
                      {brief.funeralAccounts.map((acc) => (
                        <div
                          key={acc.speakerId}
                          className="rounded-md border border-[#28263A] bg-[#0D0D16] p-2.5"
                        >
                          <div className="text-[12px] font-semibold text-[#E6EDF7]">
                            {acc.speakerName} ·{' '}
                            <span className="font-normal text-[#A8B6C8]">
                              {acc.speakerRole} · {acc.perspective}
                            </span>
                          </div>
                          <p className="mt-1 text-[12px] italic text-[#D0DCEB]">{acc.quote}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Ambient world status when no decision is waiting */}
                {state.alive && !brief.activeBeat && (
                  <div className="rounded-lg border border-[#1E2E42] bg-[#0F1824] p-3">
                    <div className="text-[12px] font-semibold text-[#E6EDF7]">
                      {condition?.headline ?? `${brief.currentPlanetName} remains calm`}
                    </div>
                    <p className="mt-1 text-[12px] leading-relaxed text-[#B8C7D9]">
                      {condition?.summary ??
                        'Local lanes are operating normally while people across the sector pursue their own goals.'}
                    </p>
                    <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#8EA2BA]">
                      <span>Cause: {condition?.causedBy ?? 'Ongoing sector balance'}</span>
                      <span className="text-[#9FD0F5]">{brief.nextMilestoneHint}</span>
                    </div>
                  </div>
                )}
              </div>
            )}

            {tab === 'people' && (
              <div className="space-y-2" data-testid="lg5-people-list">
                {brief.closestPeople.map((npc) => (
                  <NpcRow key={npc.id} npc={npc} />
                ))}
              </div>
            )}

            {tab === 'why' && (
              <div className="space-y-3" data-testid="lg5-why-history">
                {brief.inheritedLegacy && (
                  <div className="rounded-lg border border-[#423A5C] bg-[#121221] p-3">
                    <div className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#C4B5FD]">
                      Inherited Dossier · {brief.inheritedLegacy.parentName} (
                      {formatGalacticYear(brief.inheritedLegacy.decisionYear)})
                    </div>
                    <div className="mt-1 text-[13px] font-semibold text-[#E6EDF7]">
                      {brief.inheritedLegacy.planetName} — {brief.inheritedLegacy.choiceLabel}
                    </div>
                    <p className="mt-1 text-[12px] text-[#C8D4E6]">
                      {brief.inheritedLegacy.classifiedSummary}
                    </p>
                    {brief.inheritedLegacy.funeralAccounts.length > 0 && (
                      <div className="mt-2 space-y-1.5 border-t border-[#2A2840] pt-2">
                        {brief.inheritedLegacy.funeralAccounts.map((acc) => (
                          <div key={acc.speakerId} className="text-[11px] text-[#B4C1D4]">
                            <strong className="text-[#E6EDF7]">{acc.speakerName}</strong> ({acc.perspective}):{' '}
                            {acc.quote}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {brief.recentDecisions.length === 0 ? (
                  <div className="rounded-lg border border-[#1E2E42] bg-[#0F1824] p-3 text-[12px] text-[#9FB0C4]">
                    No Living Galaxy turning points logged yet. {brief.nextMilestoneHint}
                  </div>
                ) : (
                  <div className="space-y-2">
                    {brief.recentDecisions.map((dec) => (
                      <div
                        key={dec.id}
                        className="rounded-lg border border-[#1E2E42] bg-[#0F1824] p-3"
                      >
                        <div className="flex flex-wrap items-baseline justify-between gap-2">
                          <span className="text-[12px] font-semibold text-[#E6EDF7]">
                            {dec.title} — {dec.choiceLabel}
                          </span>
                          <span className="text-[11px] text-[#8EA2BA]">
                            {formatGalacticYear(dec.year)} · Age {dec.age} · {dec.planetName}
                          </span>
                        </div>
                        <p className="mt-1 text-[12px] text-[#C5D2E2]">{dec.summary}</p>
                        <div className="mt-1.5 text-[11px] text-[#9FD0F5]">
                          Why it matters: {dec.whyItMatters}
                        </div>
                        <div className="mt-1 text-[11px] text-[#8EA2BA]">
                          Impact: {dec.immediateDeltaSummary}
                          {dec.peopleInvolved.length > 0
                            ? ` · People: ${dec.peopleInvolved.join(', ')}`
                            : ''}
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {brief.worldHistory.length > 0 && (
                  <div className="rounded-lg border border-[#1E2E42] bg-[#0D1520] p-3">
                    <div className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#8EA2BA]">
                      Recent World Shifts
                    </div>
                    <div className="mt-2 space-y-1.5">
                      {brief.worldHistory.slice(0, 5).map((entry, idx) => (
                        <div
                          key={`${entry.year}_${entry.kind}_${idx}`}
                          className="text-[12px] text-[#C5D2E2]"
                        >
                          <span className="font-medium text-[#E6EDF7]">
                            {formatGalacticYear(entry.year)} · {entry.planetName}:
                          </span>{' '}
                          {entry.summary}{' '}
                          <span className="text-[11px] text-[#8EA2BA]">({entry.causedBy})</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </section>
    );
  }
);

LivingGalaxy5Card.displayName = 'LivingGalaxy5Card';
