import { FreeAlternative } from './FreeAlternative';
import React from 'react';
import { HeartPulse } from 'lucide-react';
import type { CharacterState, GameCatalog } from '../engine/types';
import { applyMedicalTreatment, getMedicalTreatmentOptions } from '../engine/engine';
import { CINEMATIC_SCENES } from '../engine/visualAtmosphere';
import { SceneBackdropBanner } from './SceneBackdropBanner';
import { RecoveryAndAliasPanel } from './RecoveryAndAliasPanel';
import { CollapsibleSection } from './CollapsibleSection';
import type { DatapadToneKind } from '../engine/sound';

interface LifeHealthSectionProps {
  state: CharacterState;
  catalog: GameCatalog;
  clinicCard: React.ReactNode;
  runExpansion: (
    result: { success: boolean; state: CharacterState; message: string },
    tone?: DatapadToneKind
  ) => void;
  onCommitExpansionState: (
    nextState: CharacterState,
    message: string,
    tone?: DatapadToneKind
  ) => void;
}

export const LifeHealthSection: React.FC<LifeHealthSectionProps> = ({
  state,
  catalog,
  clinicCard,
  runExpansion,
  onCommitExpansionState,
}) => {
  const needsAcuteCare = Boolean(state.activeInjury) || state.stats.health < 75;

  return (
    <>
      {/* Med-Bay Recovery: Bacta Tank Therapy vs. Cybernetic Prosthetic */}
      {needsAcuteCare ? (
        <CollapsibleSection
          id="medbay-recovery-panel"
          sectionKey="self_medbay_acute"
          testId="medbay-recovery-panel"
          title={
            state.activeInjury
              ? `Med-Bay Care · ${state.activeInjury.name}`
              : `Med-Bay Recovery · Health ${state.stats.health}/100`
          }
          subtitle="Organic Bacta Tank Immersion or Precision Cybernetic Replacement"
          meta="Choose a treatment"
          metaAccentClass="text-[#FCA5A5]"
          icon={<HeartPulse className="w-4 h-4 text-[#FCA5A5]" aria-hidden="true" />}
          borderClass="border-[#5A2D35]"
          bgClass="bg-[#1A1014]"
          defaultOpen={true}
          compact
        >
          <div className="p-3.5 space-y-2.5">
            <SceneBackdropBanner
              src={CINEMATIC_SCENES.medbaySanctum}
              alt="Orbital med-bay bacta tank recovery chamber"
              title={
                state.activeInjury
                  ? `Med-Bay Care · ${state.activeInjury.name}`
                  : `Med-Bay Recovery · Health ${state.stats.health}/100`
              }
              subtitle="Organic Bacta Tank Immersion or Precision Cybernetic Replacement"
              accentHex="#5EEAD4"
              heightClass="h-24"
            />
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {clinicCard}
              <FreeAlternative state={state} action="rest" run={runExpansion}/>
              {getMedicalTreatmentOptions(state).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  disabled={
                    !opt.available || Boolean(state.prison) || state.credits < opt.costCredits
                  }
                  onClick={() => runExpansion(applyMedicalTreatment(state, opt.id), 'heal')}
                  className="min-h-[44px] rounded-lg border border-[#3B4B61] bg-[#121A24] p-2.5 text-left hover:border-[#4EBA87] disabled:opacity-40"
                >
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="text-xs font-semibold text-white">{opt.title}</span>
                    <span className="font-mono-tabular text-[11px] text-[#E0A43E]">
                      {opt.costCredits.toLocaleString()} cr
                    </span>
                  </div>
                  <p className="text-[11px] text-[#9FB0C3] mt-0.5 leading-snug">{opt.summary}</p>
                </button>
              ))}
            </div>
          </div>
        </CollapsibleSection>
      ) : (
        <CollapsibleSection
          id="medbay-recovery-panel"
          sectionKey="self_medbay_nominal"
          testId="medbay-recovery-panel"
          title="Med-Bay & Recovery"
          subtitle="Bacta clinic visits and medical care"
          meta={`${state.stats.health}/100 HP`}
          metaAccentClass="text-[#6EE7B7]"
          icon={<HeartPulse className="w-4 h-4 text-[#6EE7B7]" aria-hidden="true" />}
          defaultOpen={false}
          compact
        >
          <div className="p-3 grid gap-2">
            {clinicCard || (
              <p className="text-xs text-[#94A3B8]">
                Vitals nominal ({state.stats.health}/100 HP). Specialized care activates
                automatically when injured or below 75 health.
              </p>
            )}
          </div>
        </CollapsibleSection>
      )}
      <RecoveryAndAliasPanel
        state={state}
        catalog={catalog}
        onCommitState={(next, msg, tone) =>
          onCommitExpansionState(
            next,
            msg ?? 'Updated recovery status.',
            tone === 'alert' ? 'hazard' : tone === 'nav' ? 'nav' : 'confirm'
          )
        }
      />
    </>
  );
};
