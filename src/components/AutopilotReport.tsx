import React from 'react';
import { ChevronDown, History } from 'lucide-react';
import { formatGalacticYear } from '../engine/engine';
import type { AutopilotYear, CharacterState } from '../engine/types';

const STAT_LABELS: Record<keyof AutopilotYear['statDeltas'], string> = {
  health: 'HP',
  morale: 'Morale',
  intellect: 'Intellect',
  combat: 'Combat',
  charisma: 'Charisma',
  forceLevel: 'Force',
};

function formatSteps(steps: string[]): string {
  const counts = new Map<string, number>();
  for (const step of steps) counts.set(step, (counts.get(step) ?? 0) + 1);
  return Array.from(counts, ([step, count]) => count === 1 ? step : `${step} ×${count}`).join(' · ');
}

function Delta({ value, unit }: { value: number; unit: string }) {
  return (
    <span className={value < 0 ? 'text-[#F5A3A3]' : value > 0 ? 'text-[#86E6B6]' : 'text-[#CBD5E1]'}>
      {value > 0 ? '+' : ''}{value.toLocaleString()} {unit}
    </span>
  );
}

export function AutopilotReport({ state }: { state: CharacterState }) {
  const report = state.lastAutopilotRun;
  if (!report || report.characterId !== state.id || !report.years.length) return null;

  const { years, pauseReason } = report;
  const net = years.reduce((sum, year) => sum + year.creditDelta, 0);
  return (
    <details className="group border-t border-white/10" data-testid="autopilot-report">
      <summary className="flex min-h-[44px] cursor-pointer items-center gap-2 text-xs font-semibold text-[#CBD5E1] [&::-webkit-details-marker]:hidden">
        <History className="size-4 text-[#8DC3EB]" aria-hidden="true" />
        Last run · {years.length} {years.length === 1 ? 'year' : 'years'}
        <span className="ml-auto font-mono-tabular"><Delta value={net} unit="cr" /></span>
        <ChevronDown className="size-4 group-open:rotate-180" aria-hidden="true" />
      </summary>
      <div className="space-y-3 pb-1 text-xs text-[#A9B7C9]">
        {pauseReason && <p className="text-[#F4D18C]">{pauseReason}</p>}
        <ol className="space-y-3">
          {years.map((year) => (
            <li key={year.year} className="space-y-1.5 border-l-2 border-[#426587] pl-3">
              <div className="flex flex-wrap justify-between gap-1 font-mono-tabular font-semibold">
                <span className="text-[#E2E8F0]">Age {year.age} · {formatGalacticYear(year.year)}</span>
                <Delta value={year.creditDelta} unit="cr" />
              </div>
              <div className="flex flex-wrap gap-x-3 gap-y-1 font-mono-tabular">
                {(Object.keys(STAT_LABELS) as Array<keyof typeof STAT_LABELS>).map((stat) =>
                  year.statDeltas[stat] !== 0 && (
                    <Delta key={stat} value={year.statDeltas[stat]} unit={STAT_LABELS[stat]} />
                  )
                )}
              </div>
              <p className="leading-relaxed">
                {year.steps.length ? formatSteps(year.steps) : 'No automated actions this year.'}
              </p>
              <p className="text-[11px] text-[#91A3B9]">
                {year.actionsSpent} AP used · {year.trainingFees.toLocaleString()} cr in training fees
              </p>
            </li>
          ))}
        </ol>
        <p className="text-[11px]">Net changes include training, income, upkeep and annual events.</p>
      </div>
    </details>
  );
}
