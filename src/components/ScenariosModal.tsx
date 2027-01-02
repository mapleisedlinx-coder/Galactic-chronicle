import React, { useEffect, useMemo, useState, useRef } from 'react';
import { ArrowRight, Compass, ShieldAlert, Sparkles, X } from 'lucide-react';
import type { CreateCharacterOptions, GameCatalog, ScenarioDef } from '../engine/types';
import { getAllCuratedScenarios } from '../engine/curatedScenarios';
import { formatGalacticYear } from '../engine/engine';
import { ReplayTemplatesPanel } from './ReplayTemplatesPanel';
import { playDatapadTone } from '../engine/sound';

interface ScenariosModalProps {
  open: boolean;
  suspended?:boolean;
  rulerFirst?:boolean;
  catalog: GameCatalog;
  onLaunchScenario: (scenarioId: string) => void;
  onLaunchReplay: (options: CreateCharacterOptions,fingerprint?:string) => void;
  onClose: () => void;
}

type DifficultyFilter = 'all' | 'Standard' | 'Hard';

export const ScenariosModal: React.FC<ScenariosModalProps> = ({
  open,suspended=false,rulerFirst=false,
  catalog,
  onLaunchScenario,onLaunchReplay,
  onClose,
}) => {
  const [filter, setFilter] = useState<DifficultyFilter>('all');
  const scenarios = useMemo(() => getAllCuratedScenarios(), []);
  const opener=useRef<HTMLElement|null>(null),wasSuspended=useRef(false);
  const remember=()=>{opener.current=document.activeElement instanceof HTMLElement?document.activeElement:null;};
  useEffect(()=>{if(wasSuspended.current&&!suspended)opener.current?.focus();wasSuspended.current=suspended;},[suspended]);

  useEffect(() => {
    if (!open||suspended) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open,suspended,onClose]);

  if (!open) return null;

  const filtered: ScenarioDef[] =
    filter === 'all' ? scenarios : scenarios.filter((s) => s.difficulty === filter);

  const eraName = (eraId: string) =>
    catalog.eras.find((e) => e.id === eraId)?.name ?? eraId.replace(/_/g, ' ');

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-3 sm:p-5"
      style={suspended?{display:'none'}:undefined}
      aria-hidden={suspended||undefined}
      role="dialog"
      aria-modal={!suspended}
      aria-label={rulerFirst?"Optional Sovereign Mode":"Curated Scenarios"}
      data-testid="scenarios-modal"
      onClick={onClose}
    >
      <div
        className="w-full max-w-4xl max-h-[90vh] flex flex-col rounded-2xl border border-white/[0.14] bg-[#0B121D] text-[#E6EEF8] shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <header className="flex items-start justify-between gap-3 border-b border-white/[0.09] bg-[#0F1826] px-4 py-3.5 sm:px-6">
          <div className="min-w-0 space-y-0.5">
            <div className="flex items-center gap-1.5 font-mono-tabular text-[11px] uppercase tracking-[0.12em] text-[#E2A138]">
              <Compass className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>Curated Scenarios · {scenarios.length} Playable Runs</span>
            </div>
            <h2 className="font-display text-xl sm:text-2xl font-bold text-white tracking-wide">
              {rulerFirst?"Choose a lawful governing office":"Step Directly Into a Defining Chapter"}
            </h2>
            <p className="text-xs text-[#94A3B8]">
              {rulerFirst?"Start immediately in a supported office with public obligations and finite authority. Ordinary birth remains the main game.":"Choose a seeded starting life or one of the existing authored scenarios. Ordinary birth remains the main game."}
            </p>
          </div>
          <button
            type="button"
            data-testid="scenarios-close-btn"
            aria-label="Close scenarios"
            onClick={() => {
              playDatapadTone('nav');
              onClose();
            }}
            className="min-h-[44px] min-w-[44px] rounded-lg border border-white/[0.12] bg-[#131F30] text-[#CBD5E1] hover:text-white hover:border-white/30 inline-flex items-center justify-center shrink-0"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </header>

        {/* Scenario Cards Grid */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6">
          <ReplayTemplatesPanel catalog={catalog} rulerFirst={rulerFirst} onLaunch={(options,fingerprint)=>{remember();onLaunchReplay(options,fingerprint);}}/>
          <h3 className="font-semibold text-sm text-[#CBD5E1] mb-3">Existing curated scenarios</h3>
        {/* Interactive Difficulty Filter Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.08] bg-[#0C1420] px-4 py-2.5 sm:px-6">
          <div className="flex items-center gap-2" role="group" aria-label="Filter scenarios by difficulty">
            {(['all', 'Standard', 'Hard'] as const).map((level) => {
              const active = filter === level;
              return (
                <button
                  key={level}
                  type="button"
                  data-testid={`scenarios-filter-${level.toLowerCase()}`}
                  aria-pressed={active}
                  onClick={() => {
                    playDatapadTone('nav');
                    setFilter(level);
                  }}
                  className={`min-h-[44px] px-3.5 rounded-lg text-xs font-semibold transition-colors ${
                    active
                      ? 'bg-[#D98A2B] text-[#090B0E]'
                      : 'border border-white/[0.12] bg-[#111B2B] text-[#B4C3D4] hover:text-white'
                  }`}
                >
                  {level === 'all' ? `All (${scenarios.length})` : level}
                </button>
              );
            })}
          </div>
          <span className="font-mono-tabular text-[11px] text-[#8FA0B5]">
            Showing {filtered.length} {filtered.length === 1 ? 'scenario' : 'scenarios'}
          </span>
        </div>


          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            {filtered.map((scenario) => (
              <article
                key={scenario.id}
                data-testid={`scenario-card-${scenario.id}`}
                className="flex flex-col justify-between gap-3 rounded-xl border border-white/[0.11] bg-[#101A29] p-4 hover:border-[#E0A43E]/50 transition-colors"
              >
                <div className="space-y-2.5">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 font-mono-tabular text-[11px]">
                      <span className={scenario.difficulty === 'Hard' ? 'text-[#FCA5A5] font-semibold' : 'text-[#7DD3FC] font-semibold'}>
                        {scenario.difficulty === 'Hard' ? (
                          <span className="inline-flex items-center gap-1">
                            <ShieldAlert className="w-3 h-3" aria-hidden="true" />
                            Hard
                          </span>
                        ) : (
                          'Standard'
                        )}
                      </span>
                      <span className="text-[#475569]" aria-hidden="true">·</span>
                      <span className="text-[#CBD5E1]">{eraName(scenario.eraId)}</span>
                      <span className="text-[#475569]" aria-hidden="true">·</span>
                      <span className="text-[#94A3B8]">{formatGalacticYear(scenario.startingYear)}</span>
                    </div>
                    <h3 className="font-display text-lg font-bold text-white leading-snug">
                      {scenario.title}
                    </h3>
                    <div className="font-mono-tabular text-[11px] text-[#94A3B8]">
                      {scenario.homeworld} · Age {scenario.startingAge} · at least {scenario.startingCredits.toLocaleString()} cr
                      {scenario.forceSensitive ? ' · Force-Sensitive' : ''}
                    </div>
                  </div>

                  <p className="text-xs text-[#CBD5E1] leading-relaxed">
                    {scenario.briefing}
                  </p>

                  <div className="space-y-1 pt-1 border-t border-white/[0.07]">
                    <div className="font-mono-tabular text-[10px] uppercase tracking-[0.1em] text-[#8FA0B5]">
                      3 Scenario Milestones
                    </div>
                    <ul className="space-y-1 text-xs text-[#D6E3F0]">
                      {scenario.goals.map((g) => (
                        <li key={g.id} className="flex items-start gap-1.5">
                          <Sparkles className="w-3 h-3 text-[#E2A138] shrink-0 mt-0.5" aria-hidden="true" />
                          <span>{g.label}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>

                <button
                  type="button"
                  data-testid={`launch-scenario-${scenario.id}`}
                  onClick={() => {
                    playDatapadTone('confirm');
                    remember();onLaunchScenario(scenario.id);
                  }}
                  className="w-full min-h-[44px] px-4 rounded-lg bg-[#D98A2B] hover:bg-[#EBBA61] text-[#090B0E] text-xs font-bold inline-flex items-center justify-center gap-2 transition-colors"
                >
                  <span>Launch Scenario</span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </button>
              </article>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
