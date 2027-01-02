import {useGameState} from '../context/GameStateContext';
import React, { useMemo, useState } from 'react';
import { Award, Gavel, ShieldAlert, UserCheck } from 'lucide-react';
import type { CharacterState, GameCatalog } from '../engine/types';
import {
  OUTER_RIM_ALIAS_COST,
  adoptOuterRimAlias,
  canAdoptOuterRimAlias,
  evaluateCourtMartialAppealChance,
  redeemAssetBuyback,activeAssetBuybacks,assetBuybackQuote,
  resolveCourtMartialAppeal,
} from '../engine/recoveryArcs';
import { triggerDatapadHaptic } from '../engine/haptics';
import { formatGalacticYear } from '../engine/enginePrimitives';
import { CollapsibleSection } from './CollapsibleSection';

interface RecoveryAndAliasPanelProps {
  state: CharacterState;
  catalog: GameCatalog;
  onCommitState: (nextState: CharacterState, toastMsg?: string, tone?: 'confirm' | 'alert' | 'nav') => void;
}

export const RecoveryAndAliasPanel: React.FC<RecoveryAndAliasPanelProps> = ({
  state,
  catalog,
  onCommitState,
}) => {
  const {latestStateRef}=useGameState();
  const [aliasInput, setAliasInput] = useState('');
  const [feedback, setFeedback] = useState<string | null>(null);

  const lastingScars = state.lastingScars ?? [];
  const courtMartial = state.pendingCourtMartial ?? null;
  const buybacks = activeAssetBuybacks(state);
  const aliasGate = useMemo(() => canAdoptOuterRimAlias(state), [state]);
  const personalOdds = useMemo(
    () => (courtMartial ? evaluateCourtMartialAppealChance(state, 'personal_defense') : null),
    [courtMartial, state]
  );
  const counselOdds = useMemo(
    () => (courtMartial ? evaluateCourtMartialAppealChance(state, 'legal_counsel') : null),
    [courtMartial, state]
  );

  const hasAnySection =
    lastingScars.length > 0 ||
    Boolean(courtMartial) ||
    buybacks.length > 0 ||
    Boolean(state.outerRimAlias?.active) ||
    aliasGate.eligible;

  if (!hasAnySection) return null;

  const handleAppeal = (mode: 'personal_defense' | 'legal_counsel' | 'accept_sentence') => {
    const res = resolveCourtMartialAppeal(state, mode, catalog);
    setFeedback(res.message);
    if (res.success) {
      triggerDatapadHaptic(res.overturned ? 'promote' : 'alert');
      onCommitState(res.state, res.message, res.overturned ? 'confirm' : 'alert');
    }
  };

  const handleRedeem = (buybackId: string,signature:string) => {
    const latest=latestStateRef.current;if(!latest)return;
    const res = redeemAssetBuyback(latest, buybackId,signature);
    setFeedback(res.message);
    if (res.success) {
      triggerDatapadHaptic('confirm');
      onCommitState(res.state, res.message, 'confirm');
    }
  };

  const handleAdoptAlias = () => {
    const res = adoptOuterRimAlias(state, aliasInput, catalog);
    setFeedback(res.message);
    if (res.success) {
      triggerDatapadHaptic('confirm');
      setAliasInput('');
      onCommitState(res.state, res.message, 'confirm');
    }
  };

  return (
    <CollapsibleSection
      sectionKey="self_recovery_alias"
      defaultOpen={true}
      testId="recovery-and-alias-panel"
      title="Recovery & Redemptive Pathways"
      subtitle="Court-martial appeals, debtor asset redemptions, lasting scars, and Outer Rim aliases"
      meta={`${lastingScars.length} Scar${lastingScars.length === 1 ? '' : 's'} · ${buybacks.length} Active Lien${buybacks.length === 1 ? '' : 's'}`}
      icon={<ShieldAlert className="w-4 h-4 text-[#7DD3FC]" aria-hidden="true" />}
      borderClass="border-[#243449]"
      bgClass="bg-[#0D1520]"
      compact
    >
      <div className="p-3.5 sm:p-4 space-y-4">
        {feedback && (
          <div className="rounded-lg border border-[#2C3F59] bg-[#101A28] px-3 py-2 text-xs text-[#E2E8F0]">
            {feedback}
          </div>
        )}

        {/* 1. Court-Martial Preview & Formal Appeal */}
        {courtMartial && personalOdds && counselOdds && (
          <div
            data-testid="court-martial-preview-card"
            className="rounded-xl border border-[#7F1D1D] bg-[#1D0F14] p-3.5 space-y-3"
          >
            <div className="flex items-start gap-2.5">
              <Gavel className="w-4 h-4 text-[#FCA5A5] shrink-0 mt-0.5" aria-hidden="true" />
              <div className="min-w-0 space-y-1">
                <div className="text-xs font-semibold text-[#FECACA]">
                  Pending Court-Martial Tribunal · {courtMartial.currentJobTitle}
                </div>
                <p className="text-xs text-[#E2E8F0]">
                  Charge: {courtMartial.charge}. Proposed penalty: {courtMartial.proposedDemotionTitle} and{' '}
                  <span className="font-mono-tabular">{courtMartial.penaltyCredits.toLocaleString()} cr</span> fine.
                </p>
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <button
                type="button"
                data-testid="court-martial-personal-appeal-btn"
                onClick={() => handleAppeal('personal_defense')}
                className="min-h-[44px] px-3 py-2 rounded-lg border border-[#38BDF8]/50 bg-[#0F2133] text-xs font-semibold text-[#BAE6FD] hover:bg-[#173049]"
              >
                Personal Appeal · {personalOdds.chancePct}%
              </button>
              <button
                type="button"
                data-testid="court-martial-counsel-appeal-btn"
                disabled={state.credits < counselOdds.legalFee}
                onClick={() => handleAppeal('legal_counsel')}
                className="min-h-[44px] px-3 py-2 rounded-lg border border-[#E0A43E]/60 bg-[#251C0E] text-xs font-semibold text-[#FDE68A] hover:bg-[#332613] disabled:opacity-45"
              >
                Hire Counsel ({counselOdds.legalFee} cr) · {counselOdds.chancePct}%
              </button>
              <button
                type="button"
                data-testid="court-martial-accept-btn"
                onClick={() => handleAppeal('accept_sentence')}
                className="min-h-[44px] px-3 py-2 rounded-lg border border-[#334155] bg-[#111926] text-xs font-medium text-[#CBD5E1] hover:text-white"
              >
                Accept Sentence
              </button>
            </div>
          </div>
        )}

        {/* 2. Debtor Asset Buyback Windows */}
        {buybacks.length > 0 && (
          <div data-testid="debtor-buyback-list" className="space-y-2.5">
            <div className="text-xs font-semibold text-[#FDE68A] flex items-center gap-1.5">
              <ShieldAlert className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Debtor Asset Redemption Window</span>
            </div>
            {buybacks.map((lien) => {const q=assetBuybackQuote(state,lien.id);return (
              <div
                key={lien.id}
                data-testid={`buyback-card-${lien.assetId}`}
                className="rounded-lg border border-[#8A6525] bg-[#1C160C] p-3 flex flex-wrap items-center justify-between gap-2.5"
              >
                <div className="min-w-0 text-xs space-y-0.5">
                  <div className="font-semibold text-white">{lien.assetName}</div>
                  <div className="text-[#CBD5E1] font-mono-tabular">
                    {lien.lenderName} · Buyback {q.cost.toLocaleString()} cr · 0 AP · Deadline {formatGalacticYear(lien.deadlineYear)}
                  </div>
                  {q.lock&&<p className="text-[#F4D18C]">{q.lock}</p>}
                </div>
                <button
                  type="button"
                  data-testid={`redeem-buyback-btn-${lien.assetId}`}
                  disabled={!!q.lock}
                  onClick={() => handleRedeem(lien.id,q.signature)}
                  className="min-h-[44px] px-3.5 rounded-lg bg-[#E0A43E] text-[#090D12] text-xs font-bold hover:bg-[#EBBA61] disabled:opacity-45 shrink-0"
                >
                  Redeem Title
                </button>
              </div>
            );})}
          </div>
        )}

        {/* 3. Treated Lasting Scars (Distinct from Acute Injury Warnings) */}
        {lastingScars.length > 0 && (
          <div data-testid="lasting-scars-list" className="space-y-2">
            <div className="text-xs font-semibold text-[#86EFAC] flex items-center gap-1.5">
              <Award className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Healed Lasting Scars (No Active Warning)</span>
            </div>
            <div className="divide-y divide-[#1C2736] rounded-lg border border-[#1E2E42] bg-[#0B121C]">
              {lastingScars.map((scar) => (
                <div key={scar.id} className="px-3 py-2 flex items-center justify-between gap-2 text-xs">
                  <span className="text-[#E2E8F0]">
                    {scar.locationLabel} · Healed from {scar.sourceInjuryName}
                  </span>
                  <span className="font-mono-tabular text-[#86EFAC] shrink-0">
                    +{scar.gritBonus} Grit
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* 4. Outer Rim Alias Rebuild */}
        {(state.outerRimAlias?.active || aliasGate.eligible) && (
          <div
            data-testid="outer-rim-alias-card"
            className="rounded-xl border border-[#243449] bg-[#101824] p-3.5 space-y-2.5"
          >
            <div className="flex items-center gap-2 text-xs font-semibold text-[#7DD3FC]">
              <UserCheck className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>
                {state.outerRimAlias?.active
                  ? `Active Outer Rim Alias: ${state.outerRimAlias.aliasName}`
                  : 'Rebuild Under an Outer Rim Alias'}
              </span>
            </div>
            {state.outerRimAlias?.active ? (
              <p className="text-xs text-[#94A3B8]">
                Registered on {state.outerRimAlias.planetName} · Cleared{' '}
                <span className="font-mono-tabular text-[#86EFAC]">{state.outerRimAlias.heatCleared}</span> Heat and reset Rim warrants.
              </p>
            ) : (
              <>
                <p className="text-xs text-[#94A3B8]">
                  Disgraced or carrying heat? Purchase a forged Rim identichip for{' '}
                  <span className="font-mono-tabular text-white">{OUTER_RIM_ALIAS_COST.toLocaleString()} cr</span> to shed up to 45 Heat and rebuild cleanly on the frontier.
                </p>
                <div className="flex flex-col sm:flex-row gap-2">
                  <input
                    type="text"
                    value={aliasInput}
                    onChange={(e) => setAliasInput(e.target.value)}
                    placeholder="Enter Outer Rim alias name..."
                    aria-label="Outer Rim alias name"
                    className="flex-1 min-h-[44px] rounded-lg border border-[#2C3F59] bg-[#090F18] px-3 text-xs text-white placeholder-[#64748B]"
                  />
                  <button
                    type="button"
                    data-testid="adopt-rim-alias-btn"
                    onClick={handleAdoptAlias}
                    className="min-h-[44px] px-4 rounded-lg bg-[#38BDF8] text-[#07111A] text-xs font-bold hover:bg-[#7DD3FC] shrink-0"
                  >
                    Adopt Alias ({OUTER_RIM_ALIAS_COST} cr)
                  </button>
                </div>
              </>
            )}
          </div>
        )}
      </div>
    </CollapsibleSection>
  );
};
