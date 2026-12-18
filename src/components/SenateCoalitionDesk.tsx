import React, { useMemo, useState } from 'react';
import { Globe2, Landmark, ShieldAlert } from 'lucide-react';
import type { CharacterState, GameCatalog, SenateCoalitionMeasureId } from '../engine/types';
import {
  getActiveSenateCoalitionMeasures,
  getBorderAuthorityQuote,
  getSenateCoalitionMeasurePreviews,
  proposeSenateCoalitionMeasure,
} from '../engine/senateCoalition';
import { triggerDatapadHaptic } from '../engine/haptics';
import { formatGalacticYear } from '../engine/enginePrimitives';
import { CollapsibleSection } from './CollapsibleSection';

interface SenateCoalitionDeskProps {
  state: CharacterState;
  catalog: GameCatalog;
  onCommitState: (nextState: CharacterState, toastMsg?: string, tone?: 'confirm' | 'alert' | 'nav') => void;
}

export const SenateCoalitionDesk: React.FC<SenateCoalitionDeskProps> = ({
  state,
  catalog,
  onCommitState,
}) => {
  const [feedback, setFeedback] = useState<string | null>(null);

  const previews = useMemo(
    () => getSenateCoalitionMeasurePreviews(state, catalog),
    [state, catalog]
  );
  const activeMeasures = useMemo(
    () => getActiveSenateCoalitionMeasures(state),
    [state]
  );
  const currentPlanet = useMemo(
    () => (catalog.planets ?? []).find((p) => p.id === state.currentPlanetId) ?? catalog.planets?.[0],
    [catalog.planets, state.currentPlanetId]
  );
  const borderQuote = useMemo(
    () => (currentPlanet ? getBorderAuthorityQuote(state, currentPlanet, catalog) : null),
    [state, currentPlanet, catalog]
  );

  const handlePropose = (measureId: SenateCoalitionMeasureId) => {
    const res = proposeSenateCoalitionMeasure(state, measureId, catalog);
    setFeedback(res.message);
    if (res.success) {
      triggerDatapadHaptic(res.passed ? 'promote' : 'alert');
      onCommitState(res.state, res.message, res.passed ? 'confirm' : 'alert');
    } else {
      triggerDatapadHaptic('alert');
    }
  };

  return (
    <CollapsibleSection
      sectionKey="galaxy_senate_coalition"
      defaultOpen={true}
      testId="senate-coalition-desk"
      title="Coalition Floor Measures"
      subtitle="Emergency Senate bills, tariffs, and border authority oversight"
      meta={`${activeMeasures.length} Active Measure${activeMeasures.length === 1 ? '' : 's'}`}
      metaAccentClass="text-[#F4D18C]"
      icon={<Landmark className="w-4 h-4 text-[#E0A43E]" aria-hidden="true" />}
      borderClass="border-[#243449]"
      bgClass="bg-[#0C1420]"
      compact
    >
      <div className="p-3.5 sm:p-4 space-y-4">
        {borderQuote && (
          <div
            data-testid="border-authority-quote-strip"
            className="rounded-lg border border-[#1E2E42] bg-[#0A111A] px-3 py-2.5 text-xs flex flex-wrap items-center justify-between gap-2"
          >
            <div className="flex items-center gap-2 text-[#CBD5E1]">
              <Globe2 className="w-4 h-4 text-[#38BDF8] shrink-0" aria-hidden="true" />
              <span>
                <strong className="text-white">{borderQuote.planetName}</strong> · Governed by{' '}
                <strong className="text-[#7DD3FC]">{borderQuote.controllerName}</strong> ({borderQuote.stance})
              </span>
            </div>
            <div className="font-mono-tabular text-[#94A3B8]">
              Tariff {borderQuote.tariffPct}% · Inspection Risk {borderQuote.inspectionRiskPct}%
            </div>
          </div>
        )}

        {feedback && (
          <div className="rounded-lg border border-[#2C3F59] bg-[#101A28] px-3 py-2 text-xs text-[#E2E8F0]">
            {feedback}
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {previews.map((m) => (
            <article
              key={m.id}
              data-testid={`coalition-measure-${m.id}`}
              className={`rounded-xl border p-3.5 flex flex-col justify-between gap-3 ${
                m.activeRecord
                  ? 'border-[#2E6F52] bg-[#0D1E18]'
                  : 'border-[#243449] bg-[#101824]'
              }`}
            >
              <div className="space-y-1.5">
                <div className="flex items-baseline justify-between gap-2">
                  <h5 className="text-xs font-semibold text-white">{m.title}</h5>
                  <span className="font-mono-tabular text-[11px] text-[#7DD3FC] shrink-0">
                    {m.activeRecord
                      ? `Active · Expires ${formatGalacticYear(m.activeRecord.expiresYear)}`
                      : `${m.durationYears} yrs`}
                  </span>
                </div>
                <p className="text-xs text-[#94A3B8] leading-relaxed">{m.summary}</p>
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] font-mono-tabular pt-1">
                  <span className="text-[#86EFAC]">Projected Vote {m.projectedVotePct}%</span>
                  <span className="text-[#FCA5A5] inline-flex items-center gap-1">
                    <ShieldAlert className="w-3 h-3" aria-hidden="true" />
                    Confidence Risk {m.confidenceRiskPct}%
                  </span>
                  <span className="text-[#CBD5E1]">{m.creditCost.toLocaleString()} cr · 1 AP</span>
                </div>
              </div>

              <button
                type="button"
                data-testid={`propose-coalition-${m.id}`}
                disabled={!m.canPropose}
                onClick={() => handlePropose(m.id)}
                className="w-full min-h-[44px] rounded-lg border border-[#E0A43E]/60 bg-[#241B0D] text-xs font-semibold text-[#FDE68A] hover:bg-[#312512] disabled:opacity-45 transition-colors"
              >
                {m.activeRecord
                  ? `Enacted (${m.activeRecord.votePct}% Aye)`
                  : m.canPropose
                    ? 'Call Coalition Vote'
                    : (m.lockReason ?? 'Locked')}
              </button>
            </article>
          ))}
        </div>
      </div>
    </CollapsibleSection>
  );
};
