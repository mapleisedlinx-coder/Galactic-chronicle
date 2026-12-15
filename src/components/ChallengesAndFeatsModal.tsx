import React, { useEffect, useMemo, useState } from 'react';
import { Award, CheckCircle2, Circle, Compass, Play, Trophy, X } from 'lucide-react';
import type { CharacterState, ScenarioDef } from '../engine/types';
import {
  evaluateLifetimeAchievements,
  evaluateScenarioProgress,
  getDeepLifeCatalog,
  getScenarioById,
  loadUnlockedAchievements,
} from '../engine/engine';
import { playDatapadTone } from '../engine/sound';

interface ChallengesAndFeatsModalProps {
  open: boolean;
  onClose: () => void;
  state?: CharacterState | null;
  initialTab?: 'scenarios' | 'achievements';
  onLaunchScenario?: (scenario: ScenarioDef) => void;
}

export const ChallengesAndFeatsModal: React.FC<ChallengesAndFeatsModalProps> = ({
  open,
  onClose,
  state = null,
  initialTab = 'scenarios',
  onLaunchScenario,
}) => {
  const [tab, setTab] = useState<'scenarios' | 'achievements'>(initialTab);
  const [categoryFilter, setCategoryFilter] = useState<string>('All');
  const catalog = useMemo(() => getDeepLifeCatalog(), []);

  const unlockedMap = useMemo(() => {
    if (!open) return {};
    if (state) {
      return evaluateLifetimeAchievements(state, loadUnlockedAchievements()).unlockedMap;
    }
    return loadUnlockedAchievements();
  }, [open, state]);

  const activeScenarioProgress = useMemo(
    () => (state ? evaluateScenarioProgress(state) : null),
    [state]
  );
  const activeScenarioDef = useMemo(
    () => (activeScenarioProgress ? getScenarioById(activeScenarioProgress.scenarioId) : null),
    [activeScenarioProgress]
  );

  const categories = useMemo(() => {
    const set = new Set<string>(['All']);
    for (const a of catalog.achievements) set.add(a.category);
    return Array.from(set);
  }, [catalog.achievements]);

  const filteredAchievements = useMemo(
    () =>
      categoryFilter === 'All'
        ? catalog.achievements
        : catalog.achievements.filter((a) => a.category === categoryFilter),
    [catalog.achievements, categoryFilter]
  );

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const unlockedCount = catalog.achievements.filter((a) => Boolean(unlockedMap[a.id])).length;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Scenarios and Lifetime Feats"
      data-testid="challenges-feats-modal"
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/80 sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-2xl max-h-[88dvh] flex flex-col rounded-t-2xl sm:rounded-lg border border-white/[0.14] bg-[#11151B] overflow-hidden">
        <div className="shrink-0 flex items-center justify-between border-b border-white/[0.1] px-4 py-3.5">
          <div>
            <h2 className="font-display text-xl font-bold text-[#ECEFF4]">
              Scenarios & Galactic Feats
            </h2>
            <p className="font-mono-tabular text-[11px] text-[#96A3B3]">
              {catalog.scenarios.length} Curated Scenarios · {unlockedCount}/{catalog.achievements.length} Lifetime Feats Unlocked
            </p>
          </div>
          <button
            type="button"
            aria-label="Close scenarios and feats"
            onClick={onClose}
            className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-md border border-white/[0.12] text-[#96A3B3] hover:text-white"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Mode Switcher */}
        <div className="shrink-0 px-4 pt-3 pb-2 border-b border-white/[0.08] flex gap-2">
          <button
            type="button"
            onClick={() => {
              playDatapadTone('nav');
              setTab('scenarios');
            }}
            className={`flex-1 min-h-[44px] rounded-md border text-xs font-bold inline-flex items-center justify-center gap-1.5 ${
              tab === 'scenarios'
                ? 'border-[#D98A2B] bg-[#D98A2B]/15 text-[#F4D18C]'
                : 'border-white/[0.1] bg-[#0B0F14] text-[#96A3B3]'
            }`}
          >
            <Compass className="w-4 h-4" aria-hidden="true" />
            <span>Curated Scenarios</span>
          </button>
          <button
            type="button"
            onClick={() => {
              playDatapadTone('nav');
              setTab('achievements');
            }}
            className={`flex-1 min-h-[44px] rounded-md border text-xs font-bold inline-flex items-center justify-center gap-1.5 ${
              tab === 'achievements'
                ? 'border-[#D98A2B] bg-[#D98A2B]/15 text-[#F4D18C]'
                : 'border-white/[0.1] bg-[#0B0F14] text-[#96A3B3]'
            }`}
          >
            <Trophy className="w-4 h-4" aria-hidden="true" />
            <span>Lifetime Feats ({unlockedCount}/{catalog.achievements.length})</span>
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-3">
          {tab === 'scenarios' && (
            <>
              {activeScenarioProgress && activeScenarioDef && (
                <section
                  data-testid="active-scenario-card"
                  className="rounded-lg border border-[#D98A2B]/45 bg-[#171D26] p-4 space-y-2.5"
                >
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <div>
                      <div className="font-mono-tabular text-[11px] text-[#D98A2B]">
                        ACTIVE SCENARIO · {activeScenarioProgress.completed ? 'VICTORY ACHIEVED' : `${activeScenarioProgress.completedGoalIds.length}/${activeScenarioDef.goals.length} GOALS`}
                      </div>
                      <h3 className="font-display text-lg font-bold text-[#ECEFF4]">
                        {activeScenarioDef.title}
                      </h3>
                    </div>
                    <span className="font-mono-tabular text-xs text-[#96A3B3]">
                      {activeScenarioDef.subtitle}
                    </span>
                  </div>
                  <div className="space-y-1.5">
                    {activeScenarioDef.goals.map((g) => {
                      const done = activeScenarioProgress.completedGoalIds.includes(g.id);
                      return (
                        <div key={g.id} className="flex items-center gap-2 text-xs">
                          {done ? (
                            <CheckCircle2 className="w-4 h-4 text-[#6EE7B7] shrink-0" aria-hidden="true" />
                          ) : (
                            <Circle className="w-4 h-4 text-[#64748B] shrink-0" aria-hidden="true" />
                          )}
                          <span className={done ? 'text-[#6EE7B7] font-semibold' : 'text-[#CBD5E1]'}>
                            {g.label}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </section>
              )}

              <div className="grid grid-cols-1 gap-3">
                {catalog.scenarios.map((sc) => (
                  <article
                    key={sc.id}
                    data-testid={`scenario-card-${sc.id}`}
                    className="rounded-lg border border-white/[0.1] bg-[#0B0F14] p-4 space-y-2.5"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="space-y-0.5">
                        <h3 className="font-display text-lg font-bold text-[#ECEFF4]">{sc.title}</h3>
                        <div className="font-mono-tabular text-[11px] text-[#8FA0B5]">
                          {sc.subtitle} · {sc.homeworld} · {sc.difficulty}
                        </div>
                      </div>
                      {onLaunchScenario && (
                        <button
                          type="button"
                          data-testid={`launch-scenario-${sc.id}`}
                          onClick={() => {
                            playDatapadTone('confirm');
                            onLaunchScenario(sc);
                          }}
                          className="min-h-[44px] px-4 rounded-md bg-[#D98A2B] text-[#090B0E] text-xs font-bold inline-flex items-center gap-1.5 hover:bg-[#E59B3E] whitespace-nowrap shrink-0"
                        >
                          <Play className="w-3.5 h-3.5 fill-current" aria-hidden="true" />
                          <span>Launch</span>
                        </button>
                      )}
                    </div>
                    <p className="text-xs text-[#A3B2C5] leading-relaxed">{sc.briefing}</p>
                    <div className="border-t border-white/[0.07] pt-2 space-y-1">
                      <div className="font-mono-tabular text-[10px] text-[#8FA0B5]">VICTORY OBJECTIVES</div>
                      {sc.goals.map((g) => (
                        <div key={g.id} className="text-xs text-[#CBD5E1]">
                          · {g.label}
                        </div>
                      ))}
                    </div>
                  </article>
                ))}
              </div>
            </>
          )}

          {tab === 'achievements' && (
            <div className="space-y-3">
              <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
                {categories.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => {
                      playDatapadTone('nav');
                      setCategoryFilter(cat);
                    }}
                    className={`min-h-[40px] px-3 rounded-md border text-xs font-semibold whitespace-nowrap shrink-0 ${
                      categoryFilter === cat
                        ? 'border-[#D98A2B] bg-[#D98A2B]/15 text-[#F4D18C]'
                        : 'border-white/[0.1] bg-[#0B0F14] text-[#96A3B3]'
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>

              <div className="divide-y divide-white/[0.07] border-t border-white/[0.07]">
                {filteredAchievements.map((ach) => {
                  const unlockedAt = unlockedMap[ach.id];
                  return (
                    <div key={ach.id} className="py-3 flex items-start justify-between gap-3">
                      <div className="flex items-start gap-2.5 min-w-0">
                        <Award
                          className={`w-4 h-4 mt-0.5 shrink-0 ${
                            unlockedAt ? 'text-[#F4D18C]' : 'text-[#475569]'
                          }`}
                          aria-hidden="true"
                        />
                        <div className="space-y-0.5 min-w-0">
                          <div
                            className={`text-xs font-bold ${
                              unlockedAt ? 'text-[#ECEFF4]' : 'text-[#8FA0B5]'
                            }`}
                          >
                            {ach.title}{' '}
                            <span className="font-mono-tabular font-normal text-[11px] text-[#64748B]">
                              · {ach.category}
                            </span>
                          </div>
                          <div className="text-[11px] text-[#96A3B3]">{ach.description}</div>
                        </div>
                      </div>
                      <span
                        className={`font-mono-tabular text-[11px] whitespace-nowrap shrink-0 ${
                          unlockedAt ? 'text-[#6EE7B7] font-semibold' : 'text-[#64748B]'
                        }`}
                      >
                        {unlockedAt ? 'Unlocked' : 'Locked'}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
