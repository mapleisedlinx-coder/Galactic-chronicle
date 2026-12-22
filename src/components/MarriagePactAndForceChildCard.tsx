import React, { useMemo, useState } from 'react';
import { HeartHandshake, Sparkles } from 'lucide-react';
import type { CharacterState, GameCatalog, MarriagePactId } from '../engine/types';
import {
  getForceChildEraPrompt,
  getMarriagePactOptions,
  proposeMarriageWithPact,
  resolveForceChildEraChoice,
} from '../engine/dynastyPactsAndMilestones';
import { getActiveLivingSpouse, isAdultCompanion, isKinIneligibleForRomance } from '../engine/deepLifeEngine';
import { capture, recordAnswer } from '../engine/butterfly';
import { getActiveSaveSlotId } from '../engine/saveSlots';
import { triggerDatapadHaptic } from '../engine/haptics';
import { CollapsibleSection } from './CollapsibleSection';

interface MarriagePactAndForceChildCardProps {
  state: CharacterState;
  catalog: GameCatalog;
  onCommitState: (nextState: CharacterState, toastMsg?: string, tone?: 'confirm' | 'alert' | 'nav') => void;
}

export const MarriagePactAndForceChildCard: React.FC<MarriagePactAndForceChildCardProps> = ({
  state,
  catalog,
  onCommitState,
}) => {
  const [selectedPartnerId, setSelectedPartnerId] = useState<string>('');
  const [selectedPactId, setSelectedPactId] = useState<MarriagePactId>('merchant_guild');
  const [withPrenup, setWithPrenup] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const livingSpouse = useMemo(() => getActiveLivingSpouse(state), [state]);
  const eligiblePartners = useMemo(
    () =>
      (state.relationships ?? []).filter(
        (r) =>
          r.alive !== false &&
          isAdultCompanion(r) &&
          !isKinIneligibleForRomance(r) &&
          r.affinity >= 55 &&
          !/spouse/i.test(r.role ?? '')
      ),
    [state.relationships]
  );

  const effectivePartnerId =
    selectedPartnerId && eligiblePartners.some((p) => p.id === selectedPartnerId)
      ? selectedPartnerId
      : (eligiblePartners[0]?.id ?? '');

  const pactOptions = useMemo(
    () => getMarriagePactOptions(state, withPrenup),
    [state, withPrenup]
  );
  const activeOption = pactOptions.find((p) => p.id === selectedPactId) ?? pactOptions[0];

  const forceChildPrompts = useMemo(() => {
    return (state.relationships ?? [])
      .filter((r) => r.alive !== false && (r.isChild || /child|son|daughter|heir/i.test(r.role ?? '')))
      .map((child) => getForceChildEraPrompt(state, child, catalog))
      .filter((p): p is NonNullable<typeof p> => Boolean(p));
  }, [state, catalog]);

  const showPactBuilder = !livingSpouse && state.age >= 18 && eligiblePartners.length > 0;
  const showPactPreview = !livingSpouse && state.age >= 18 && eligiblePartners.length === 0 && !state.activeMarriagePact;
  const showActivePact = Boolean(state.activeMarriagePact);
  if (!showPactBuilder && !showPactPreview && !showActivePact && forceChildPrompts.length === 0) return null;

  const handleSealPact = () => {
    if (!effectivePartnerId) return;
    const res = proposeMarriageWithPact(state, effectivePartnerId, selectedPactId, withPrenup);
    setNotice(res.message);
    if (res.ok) {
      const decision = {
        kind: 'Story' as const,
        key: `marriage_pact:${selectedPactId}:${effectivePartnerId}`,
        title: `House Marriage Pact (${activeOption?.houseLabel ?? selectedPactId})`,
        choice: activeOption?.title ?? selectedPactId,
      };
      capture(getActiveSaveSlotId(), state, decision, () => {});
      const committed = recordAnswer(res.state, decision);
      triggerDatapadHaptic('promote');
      onCommitState(committed, res.message, 'confirm');
    } else {
      triggerDatapadHaptic('alert');
    }
  };

  const handleForceChoice = (childId: string, choiceId: string) => {
    const res = resolveForceChildEraChoice(state, childId, choiceId, catalog);
    setNotice(res.message);
    if (res.success) {
      triggerDatapadHaptic(res.honoredPreference ? 'confirm' : 'nav');
      onCommitState(res.state, res.message, 'confirm');
    }
  };

  return (
    <CollapsibleSection
      sectionKey="self_marriage_pact_force_child"
      defaultOpen={true}
      testId="marriage-pact-and-force-child-section"
      title="House Marriage Pact & Force Heir"
      subtitle="Dynastic alliance terms and era-specific decisions for Force-sensitive children"
      meta={
        forceChildPrompts.length > 0
          ? `${forceChildPrompts.length} Force Heir${forceChildPrompts.length === 1 ? '' : 's'}`
          : state.activeMarriagePact
            ? state.activeMarriagePact.houseLabel
            : showPactPreview
              ? 'Preview · Need 55+ Bond'
              : 'Alliance Available'
      }
      icon={<HeartHandshake className="w-4 h-4 text-[#E0A43E]" aria-hidden="true" />}
      borderClass="border-[#243449]"
      bgClass="bg-[#0D1520]"
      compact
    >
      <div className="p-3.5 sm:p-4 space-y-4">
        {notice && (
          <div className="rounded-lg border border-[#2C3F59] bg-[#101A28] px-3 py-2 text-xs text-[#E2E8F0]">
            {notice}
          </div>
        )}

        {/* Active House Marriage Pact */}
        {state.activeMarriagePact && (
          <div
            data-testid="active-marriage-pact-card"
            className="rounded-xl border border-[#3B4C66] bg-[#0F1724] p-3.5 space-y-1.5 text-xs"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="font-semibold text-[#FDE68A] flex items-center gap-1.5">
                <HeartHandshake className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>{state.activeMarriagePact.houseLabel} Pact · {state.activeMarriagePact.spouseName}</span>
              </span>
              <span className="font-mono-tabular text-[#7DD3FC]">
                +{state.activeMarriagePact.votesBonus} Coalition Votes
              </span>
            </div>
            <p className="text-[#CBD5E1]">Obligations: {state.activeMarriagePact.obligations}</p>
            <p className="text-[#94A3B8]">Estate Rights: {state.activeMarriagePact.estateRights}</p>
            <p className="text-[#FCA5A5]">Inherited Feud: {state.activeMarriagePact.inheritedFeud}</p>
          </div>
        )}

        {/* Preview of House Marriage Pacts before reaching 55+ bond with an adult companion */}
        {showPactPreview && (
          <div
            data-testid="marriage-pact-preview-card"
            className="rounded-xl border border-[#243449] bg-[#0B121C] p-3.5 space-y-2.5"
          >
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <div className="text-xs font-bold text-[#FDE68A]">
                Dynastic Marriage Pacts (Unlock at 55+ Companion Bond)
              </div>
              <span className="font-mono-tabular text-[10px] text-[#7DD3FC]">
                Coalition Votes · Estate Rights · Feuds
              </span>
            </div>
            <p className="text-[11px] text-[#94A3B8] leading-relaxed">
              Court any adult companion to 55+ closeness to sign a formal House Pact that grants Senate coalition leverage and estate dowries—or keep independent vows with zero inherited feuds.
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {pactOptions.map((opt) => (
                <div
                  key={opt.id}
                  className="rounded-lg border border-[#1E2E42] bg-[#0E1724] p-2.5 text-[11px] space-y-1"
                >
                  <div className="flex items-start justify-between gap-2">
                    <span className="font-semibold text-white min-w-0">{opt.title}</span>
                    <span className="font-mono-tabular text-[10px] text-[#E0A43E] whitespace-nowrap shrink-0">
                      {opt.costCredits.toLocaleString()} cr
                    </span>
                  </div>
                  <div className="text-[#86EFAC]">{opt.politicalSupport}</div>
                  <div className="text-[#FCA5A5]">Feud: {opt.inheritedFeud}</div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* House Marriage Pact Proposal Builder */}
        {showPactBuilder && activeOption && (
          <div
            data-testid="marriage-pact-builder"
            className="rounded-xl border border-[#243449] bg-[#0B121C] p-3.5 space-y-3"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h4 className="text-sm font-semibold text-white flex items-center gap-1.5">
                <HeartHandshake className="w-4 h-4 text-[#E0A43E]" aria-hidden="true" />
                <span>House Marriage Pact &amp; Alliance Terms</span>
              </h4>
              <select
                aria-label="Choose partner for marriage pact"
                value={effectivePartnerId}
                onChange={(e) => setSelectedPartnerId(e.target.value)}
                className="min-h-[44px] rounded-lg border border-[#2C3F59] bg-[#090F18] px-3 text-xs text-white"
              >
                {eligiblePartners.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} ({p.affinity}% closeness)
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {pactOptions.map((opt) => {
                const active = opt.id === selectedPactId;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    data-testid={`marriage-pact-option-${opt.id}`}
                    aria-pressed={active}
                    onClick={() => setSelectedPactId(opt.id)}
                    className={`min-h-[44px] rounded-lg border px-2.5 py-2 text-left text-xs transition-colors ${
                      active
                        ? 'border-[#E0A43E] bg-[#241B0D] text-[#FDE68A] font-semibold'
                        : 'border-[#243449] bg-[#101824] text-[#CBD5E1] hover:border-[#3A4F6B]'
                    }`}
                  >
                    <div className="truncate">{opt.title.replace(' Pact', '').replace(' Accord', '')}</div>
                    <div className="font-mono-tabular text-[11px] text-[#94A3B8]">
                      {opt.costCredits.toLocaleString()} cr
                    </div>
                  </button>
                );
              })}
            </div>

            <div className="rounded-lg border border-[#1E2E42] bg-[#0A111A] p-3 text-xs space-y-1.5">
              <div className="font-semibold text-white">
                {activeOption.title} · {activeOption.houseLabel}
              </div>
              <p className="text-[#CBD5E1]">
                <strong className="text-[#94A3B8]">Obligations:</strong> {activeOption.obligations}
              </p>
              <p className="text-[#86EFAC]">
                <strong className="text-[#94A3B8]">Political Support:</strong> {activeOption.politicalSupport}
              </p>
              <p className="text-[#CBD5E1]">
                <strong className="text-[#94A3B8]">Estate Rights:</strong> {activeOption.estateRights}
              </p>
              <p className="text-[#FCA5A5]">
                <strong className="text-[#94A3B8]">Inherited Feud:</strong> {activeOption.inheritedFeud}
              </p>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2.5">
              <label className="inline-flex items-center gap-2 text-xs text-[#CBD5E1] cursor-pointer min-h-[44px]">
                <input
                  type="checkbox"
                  checked={withPrenup}
                  onChange={(e) => setWithPrenup(e.target.checked)}
                  className="w-4 h-4 accent-[#E0A43E]"
                />
                <span>Include Asset Prenup (+250 cr · caps separation at 10%)</span>
              </label>
              <button
                type="button"
                data-testid="seal-marriage-pact-btn"
                disabled={!state.alive || Boolean(state.prison) || !activeOption.canAfford}
                onClick={handleSealPact}
                className="min-h-[44px] px-4 rounded-lg bg-[#E0A43E] text-[#090D12] text-xs font-bold hover:bg-[#EBBA61] disabled:opacity-45"
              >
                Seal Pact ({activeOption.costCredits.toLocaleString()} cr)
              </button>
            </div>
          </div>
        )}

        {/* Era-Specific Force-Sensitive Child Decisions */}
        {forceChildPrompts.map((prompt) => (
          <div
            key={prompt.childId}
            data-testid={`force-child-card-${prompt.childId}`}
            className="rounded-xl border border-[#3B2E58] bg-[#131022] p-4 space-y-3"
          >
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <div className="text-sm font-semibold text-[#E9D5FF] flex items-center gap-1.5">
                <Sparkles className="w-4 h-4 text-[#C084FC]" aria-hidden="true" />
                <span>Force-Sensitive Child: {prompt.childName} (Age {prompt.childAge})</span>
              </div>
              <span className="text-xs font-mono-tabular text-[#A78BFA]">
                {prompt.eraContextLabel}
              </span>
            </div>

            <p className="text-xs text-[#DDD6FE] italic">{prompt.childQuote}</p>
            <div className="text-xs text-[#C4B5FD]">
              Child&apos;s expressed preference: <strong className="text-white">{prompt.childPreferenceLabel}</strong>
            </div>

            {prompt.existingDecision ? (
              <div className="rounded-lg border border-[#4C3B73] bg-[#1B1630] p-3 text-xs text-[#E2E8F0]">
                <div className="font-semibold text-[#FDE68A]">
                  Decided: {prompt.existingDecision.choiceLabel}
                </div>
                <div className="text-[#CBD5E1] mt-0.5">
                  {prompt.existingDecision.honoredPreference
                    ? `${prompt.childName} remembers with gratitude that you honored their preference.`
                    : `${prompt.childName} remembers you chose differently from their preference.`}
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {prompt.options.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    data-testid={`force-child-choice-${prompt.childId}-${opt.id}`}
                    disabled={!state.alive || Boolean(state.prison) || state.credits < opt.costCredits}
                    onClick={() => handleForceChoice(prompt.childId, opt.id)}
                    className="min-h-[48px] rounded-lg border border-[#4C3B73] bg-[#1A1530] hover:border-[#C084FC] p-3 text-left space-y-1 transition-colors disabled:opacity-45"
                  >
                    <div className="text-xs font-semibold text-white">
                      {opt.label}
                      {opt.id === prompt.childPreferenceId ? ' · Child Prefers' : ''}
                    </div>
                    <div className="text-[11px] text-[#CBD5E1]">{opt.detail}</div>
                    <div className="text-[11px] font-mono-tabular text-[#A78BFA]">
                      {opt.effectSummary}
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>
        ))}
      </div>
    </CollapsibleSection>
  );
};
