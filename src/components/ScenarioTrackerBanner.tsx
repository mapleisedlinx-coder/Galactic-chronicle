import React, { useMemo, useState } from 'react';
import { CheckCircle2, ChevronDown, ChevronUp, Circle, Compass, Trophy } from 'lucide-react';
import type { CharacterState } from '../engine/types';
import { evaluateCuratedScenarioView } from '../engine/curatedScenarios';
import { formatGalacticYear } from '../engine/engine';

interface ScenarioTrackerBannerProps {
  state: CharacterState;
}

export const ScenarioTrackerBanner: React.FC<ScenarioTrackerBannerProps> = ({ state }) => {
  const view = useMemo(() => evaluateCuratedScenarioView(state), [state]);
  const [expanded, setExpanded] = useState<boolean>(true);

  if (!view) return null;

  const pct = view.totalCount > 0 ? Math.round((view.completedCount / view.totalCount) * 100) : 0;

  return (
    <section
      data-testid="scenario-tracker-banner"
      aria-label="Active scenario milestones"
      className="col-span-full rounded-xl border border-white/[0.12] bg-[#0D1624] px-3.5 py-3 space-y-2.5"
      style={{ gridColumn: '1 / -1' }}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0 flex-1 space-y-0.5">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] font-mono-tabular text-[#E2A138]">
            {view.completed ? (
              <Trophy className="w-3.5 h-3.5 shrink-0 text-[#4EBA87]" aria-hidden="true" />
            ) : (
              <Compass className="w-3.5 h-3.5 shrink-0 text-[#E2A138]" aria-hidden="true" />
            )}
            <span>{view.completed ? 'SCENARIO COMPLETE' : 'ACTIVE SCENARIO'}</span>
            <span aria-hidden="true">·</span>
            <span>{view.difficulty}</span>
            <span aria-hidden="true">·</span>
            <span data-testid="scenario-progress-count">
              {view.completedCount} / {view.totalCount} Goals
            </span>
          </div>
          <h3 className="text-sm font-bold text-[#F4F7FB] truncate">{view.title}</h3>
          <p className="text-xs text-[#9AA9BC] truncate">{view.subtitle}</p>
        </div>

        <button
          type="button"
          data-testid="scenario-tracker-toggle"
          aria-expanded={expanded}
          onClick={() => setExpanded((v) => !v)}
          className="min-h-[44px] px-3 rounded-lg border border-white/[0.12] bg-[#121E30] hover:border-[#38BDF8]/60 text-xs font-semibold text-[#D6E3F0] inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
        >
          <span>{expanded ? 'Hide Goals' : 'View Goals'}</span>
          {expanded ? <ChevronUp className="w-4 h-4" aria-hidden="true" /> : <ChevronDown className="w-4 h-4" aria-hidden="true" />}
        </button>
      </div>

      {/* Slim linear milestone progress bar */}
      <div className="h-1.5 w-full rounded-sm bg-white/[0.08] overflow-hidden" aria-hidden="true">
        <div
          className={`h-full transition-all duration-300 ${
            view.completed ? 'bg-[#4EBA87]' : 'bg-[#D98A2B]'
          }`}
          style={{ width: `${pct}%` }}
        />
      </div>

      {expanded && (
        <div className="space-y-1.5 pt-0.5" data-testid="scenario-goals-list">
          {view.completed && view.completedYear != null && (
            <p className="text-xs font-semibold text-[#6EE7B7]">
              All milestones achieved in {formatGalacticYear(view.completedYear)}. Continue playing or pass the torch to your heir.
            </p>
          )}
          {view.goals.map((goal) => (
            <div
              key={goal.id}
              data-testid={`scenario-goal-${goal.id}`}
              className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-white/[0.07] bg-[#0A111C] px-3 py-2 text-xs"
            >
              <div className="flex items-center gap-2 min-w-0 flex-1">
                {goal.completed ? (
                  <CheckCircle2 className="w-4 h-4 text-[#4EBA87] shrink-0" aria-hidden="true" />
                ) : (
                  <Circle className="w-4 h-4 text-[#64748B] shrink-0" aria-hidden="true" />
                )}
                <span className={goal.completed ? 'text-[#A7F3D0] line-through' : 'text-[#E2EAF4]'}>
                  {goal.label}
                </span>
              </div>
              <span
                className={`font-mono-tabular text-[11px] whitespace-nowrap shrink-0 ${
                  goal.completed ? 'text-[#4EBA87] font-semibold' : 'text-[#94A3B8]'
                }`}
              >
                {goal.progressText}
              </span>
            </div>
          ))}
        </div>
      )}
    </section>
  );
};
