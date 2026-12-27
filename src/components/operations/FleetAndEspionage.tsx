import { isOutOfActions } from '../../engine/actionPoints';
import React from 'react';
import { useState } from 'react';
import { EyeOff } from 'lucide-react';
import type { CharacterState, EspionageOpId, GameCatalog, SecretHandlerId } from '../../engine/types';
import {
  establishSecretIdentity,
  executeEspionageOp,
  getEraAccurateSecretHandlers,
  retireSecretIdentity,
} from '../../engine/engine';
import { CollapsibleSection } from '../CollapsibleSection';
import { FleetCommandDeck } from '../FleetCommandDeck';
import { AcePerksAndSalvagePanel } from '../AcePerksAndSalvagePanel';
import { useCollapsiblePreference } from '../../hooks/useCollapsiblePreference';
import { commitSystemAction } from './commit';
import type { Systems2To7CommitFn } from './commit';

// ============================================================================
// CAREER TAB SECTIONS: #3 STARFIGHTER SQUADRON & FLAGSHIP + #5 ESPIONAGE
// ============================================================================

interface CareerFleetAndEspionageProps {
  state: CharacterState;
  catalog: GameCatalog;
  onCommitState?: Systems2To7CommitFn;
  defaultOpen?: boolean;
}

export const CareerFleetAndEspionageSections: React.FC<CareerFleetAndEspionageProps> = React.memo(
  ({ state, catalog, onCommitState, defaultOpen = true }) => {
    const [openEspionage, toggleEspionage] = useCollapsiblePreference(
      'path_career_espionage',
      defaultOpen
    );
    const [selectedHandlerId, setSelectedHandlerId] = useState<SecretHandlerId>('rebel_fulcrum');
    const [codenameInput, setCodenameInput] = useState('');

    const esp = state.espionage;
    const locked = !state.alive || Boolean(state.prison);
    const noActions = isOutOfActions(state);

    const espOps: Array<{
      id: EspionageOpId;
      title: string;
      meta: string;
      accent?: string;
    }> = [
      {
        id: 'leak_classified_intel',
        title: 'Leak Fleet Schedules',
        meta: '+7,200 cr · +2 Intellect · Moderate Cover Risk',
      },
      {
        id: 'sabotage_supply_line',
        title: 'Sabotage Supply Depot',
        meta: '+12,800 cr · +2 Intellect · High Cover Risk',
      },
      {
        id: 'siphon_black_budget',
        title: 'Siphon Black Budget',
        meta: '+18,500 cr · +1 Intellect · Extreme Cover Risk',
      },
      {
        id: 'reinforce_cover',
        title: 'Reinforce Cover & Scrub Logs',
        meta: 'Cost 1,800 cr · Restores +26–38% Cover Integrity',
        accent: 'emerald',
      },
    ];

    return (
      <>
        {/* #3 EXPANDED NAVAL FLEET COMMAND DECK */}
        <FleetCommandDeck
          state={state}
          catalog={catalog}
          onCommitState={onCommitState}
          defaultOpen={defaultOpen}
        />

        {onCommitState && (
          <AcePerksAndSalvagePanel
            state={state}
            defaultOpen={false}
            onRunExpansion={(res, winTone = 'confirm', failTone = 'alert') =>
              onCommitState(res.state, res.message, res.success ? winTone : failTone)
            }
          />
        )}

        {/* #5 SECRET IDENTITY, DOUBLE-AGENT ESPIONAGE & FULCRUM NETWORK */}
        <CollapsibleSection
          testId="career-espionage-section"
          title="Secret Identity & Espionage"
          subtitle="Run a covert double life, leak sector intel, siphon black budgets, and maintain Cover Integrity"
          meta={
            esp?.active
              ? `${esp.codename} · Cover ${esp.coverIntegrity}%`
              : esp?.compromised
                ? 'Previous Cover Blown'
                : 'Inactive'
          }
          metaAccentClass={
            esp?.active
              ? esp.coverIntegrity >= 55
                ? 'text-[#4EBA87]'
                : 'text-[#F07171]'
              : 'text-[#94A3B8]'
          }
          icon={<EyeOff className="w-5 h-5 text-[#E0A43E]" aria-hidden="true" />}
          open={openEspionage}
          onToggle={toggleEspionage}
        >
          <div className="p-4 sm:p-5 space-y-4">
            {esp?.active ? (
              <div className="space-y-4">
                <div className="rounded-xl border border-[#2C3A4F] bg-[#0D131B] p-4 space-y-3">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <div>
                      <div className="font-display text-lg font-bold text-white tracking-wide">
                        Codename: {esp.codename}
                      </div>
                      <div className="text-xs text-[#94A3B8]">
                        Handler: {esp.handlerName} · {esp.opsCompleted} Ops Completed ·{' '}
                        {esp.creditsSiphoned.toLocaleString()} cr Siphoned
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={locked || state.age < 18}
                      onClick={() =>
                        commitSystemAction(onCommitState, retireSecretIdentity(state), 'nav')
                      }
                      className="min-h-[44px] rounded-lg border border-[#3D252A] bg-[#1D1216] px-3 text-xs font-semibold text-[#F07171] hover:bg-[#2A171C] disabled:opacity-45 whitespace-nowrap"
                    >
                      Burn Alias &amp; Retire
                    </button>
                  </div>

                  {/* Cover Integrity Bar */}
                  <div className="space-y-1">
                    <div className="flex items-center justify-between text-xs font-mono-tabular">
                      <span className="text-[#94A3B8] uppercase">Cover Integrity</span>
                      <span
                        className={
                          esp.coverIntegrity >= 60
                            ? 'text-[#4EBA87] font-semibold'
                            : esp.coverIntegrity >= 30
                              ? 'text-[#E0A43E] font-semibold'
                              : 'text-[#F07171] font-semibold'
                        }
                      >
                        {esp.coverIntegrity}% {esp.coverIntegrity <= 30 ? '· Danger of Exposure' : ''}
                      </span>
                    </div>
                    <div className="h-2 w-full rounded-full bg-[#17212E] overflow-hidden">
                      <div
                        className={`h-full transition-all ${
                          esp.coverIntegrity >= 60
                            ? 'bg-[#4EBA87]'
                            : esp.coverIntegrity >= 30
                              ? 'bg-[#E0A43E]'
                              : 'bg-[#F07171]'
                        }`}
                        style={{ width: `${esp.coverIntegrity}%` }}
                      />
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {espOps.map((op) => {
                    const isReinforce = op.id === 'reinforce_cover';
                    const opUsed = !isReinforce && esp.lastOpYear === state.currentYear;
                    const cantAfford = isReinforce && state.credits < 1800;
                    const ageLocked = state.age < 18;
                    const disabled = locked || ageLocked || noActions || opUsed || cantAfford;
                    return (
                      <div
                        key={op.id}
                        className="rounded-xl border border-[#223042] bg-[#0D131B] p-3.5 flex flex-col justify-between gap-2.5"
                      >
                        <div className="space-y-1">
                          <div className="text-sm font-semibold text-white">{op.title}</div>
                          <div className="text-xs text-[#8FA0B5]">{op.meta}</div>
                        </div>
                        <button
                          type="button"
                          disabled={disabled}
                          onClick={() =>
                            commitSystemAction(
                              onCommitState,
                              executeEspionageOp(state, op.id),
                              isReinforce ? 'confirm' : 'victory'
                            )
                          }
                          className={`min-h-[44px] w-full rounded-lg px-3 text-xs font-semibold transition-colors whitespace-nowrap ${
                            disabled
                              ? 'border border-[#253142] bg-[#141C26] text-[#64748B] cursor-not-allowed'
                              : op.accent === 'emerald'
                                ? 'border border-[#2E694D] bg-[#122920] text-[#4EBA87] hover:bg-[#19392C]'
                                : 'bg-[#E0A43E] text-[#0B0F14] hover:bg-[#EBBA61]'
                          }`}
                        >
                          {ageLocked
                            ? 'Requires Age 18+'
                            : opUsed
                              ? 'Covert Op Logged This Year'
                              : isReinforce
                                ? 'Scrub Logs'
                                : 'Execute Op'}
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            ) : (
              <div className="space-y-3">
                <p className="text-xs text-[#8FA0B5] leading-relaxed">
                  Adopt a covert alias (2,200 cr, Age 18+) to feed intelligence to a hidden network. Cover Integrity decays by 6% each year—if it reaches 0%, your cover is blown (+35 Heat).
                </p>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {getEraAccurateSecretHandlers(state.eraId).map((handler) => {
                    const selected = selectedHandlerId === handler.id;
                    return (
                      <button
                        key={handler.id}
                        type="button"
                        onClick={() => setSelectedHandlerId(handler.id)}
                        className={`min-h-[52px] rounded-xl border p-3 text-left transition-colors ${
                          selected
                            ? 'border-[#E0A43E] bg-[#1E1910]'
                            : 'border-[#223042] bg-[#0D131B] hover:border-[#3A4D66]'
                        }`}
                      >
                        <div className="text-xs font-semibold text-white">{handler.name}</div>
                        <div className="text-[11px] text-[#8FA0B5] mt-0.5 leading-snug">
                          {handler.tagline}
                        </div>
                      </button>
                    );
                  })}
                </div>

                <div className="flex flex-col sm:flex-row gap-2">
                  <label htmlFor="espionage-codename-input" className="sr-only">
                    Covert Codename
                  </label>
                  <input
                    id="espionage-codename-input"
                    type="text"
                    maxLength={24}
                    value={codenameInput}
                    onChange={(e) => setCodenameInput(e.target.value)}
                    placeholder="Optional Codename (e.g. Fulcrum-Nine, Whisper)"
                    className="min-h-[44px] flex-1 rounded-lg border border-[#253142] bg-[#0A0F16] px-3 text-sm text-white placeholder-[#64748B] focus:border-[#E0A43E] focus:outline-none"
                  />
                  <button
                    type="button"
                    disabled={locked || state.age < 18 || state.credits < 2200}
                    onClick={() =>
                      commitSystemAction(
                        onCommitState,
                        establishSecretIdentity(state, selectedHandlerId, codenameInput),
                        'victory'
                      )
                    }
                    className={`min-h-[44px] rounded-lg px-4 text-xs font-semibold whitespace-nowrap ${
                      locked || state.age < 18 || state.credits < 2200
                        ? 'border border-[#253142] bg-[#141C26] text-[#64748B] cursor-not-allowed'
                        : 'bg-[#E0A43E] text-[#0B0F14] hover:bg-[#EBBA61]'
                    }`}
                  >
                    {state.age < 18 ? 'Requires Age 18+' : 'Activate Double Life (2,200 cr)'}
                  </button>
                </div>
              </div>
            )}
          </div>
        </CollapsibleSection>
      </>
    );
  }
);
