import React, { useMemo } from 'react';
import { BookMarked, CheckCircle2, Sparkles, Users } from 'lucide-react';
import type { CharacterState, GameCatalog } from '../engine/types';
import {
  ensureFrontierState,
  formatGalacticYear,
  getActivePersonalArcView,
  getEligiblePersonalArcs,
  getNpcMemoryKindLabel,
  getUnresolvedNpcMemories,
  resolvePersonalArcChapter,
  startPersonalStoryArc,
} from '../engine/engine';
import {
  ensureSagaExpansionState,
  resolveMultiYearSagaChapter,
  SAGA_EXPANSION_CATALOG,
  startMultiYearSaga,
} from '../engine/sagaExpansionEngine';
import type { DatapadToneKind } from '../engine/sound';
import { CollapsibleSection } from './CollapsibleSection';

interface PersonalStoryArcsSectionProps {
  state: CharacterState;
  catalog: GameCatalog;
  onRunExpansion: (
    res: { state: CharacterState; success: boolean; message: string },
    winTone?: DatapadToneKind,
    failTone?: DatapadToneKind
  ) => void;
}

export const PersonalStoryArcsSection: React.FC<PersonalStoryArcsSectionProps> = ({
  state,
  catalog,
  onRunExpansion,
}) => {
  const frontier = useMemo(() => ensureFrontierState(state), [state]);
  const sagaState = useMemo(() => ensureSagaExpansionState(state, catalog), [state, catalog]);
  const eligible = useMemo(() => getEligiblePersonalArcs(state, catalog), [state, catalog]);
  const unresolvedMemories = useMemo(() => getUnresolvedNpcMemories(state), [state]);
  const activeViews = useMemo(
    () =>
      frontier.activePersonalArcs
        .map((rec) => getActivePersonalArcView(state, rec.arcId, catalog))
        .filter((v): v is NonNullable<typeof v> => Boolean(v)),
    [frontier.activePersonalArcs, state, catalog]
  );

  const locked = !state.alive || Boolean(state.prison);

  return (
    <CollapsibleSection
      id="frontier-personal-arcs"
      sectionKey="self_personal_arcs"
      defaultOpen={false}
      testId="personal-arcs-section"
      title="Personal & Family Story Arcs"
      subtitle="Multi-year 3-chapter sagas dynamically starring your real parents, partner, roommate, crew, and rivals"
      meta={`Active: ${activeViews.length}/2 · Done: ${frontier.completedPersonalArcIds.length}`}
      metaAccentClass="text-[#7DD3FC]"
      icon={<BookMarked className="w-4 h-4 text-[#D98A2B]" aria-hidden="true" />}
      borderClass="border-[#223042]"
      bgClass="bg-[#111720]"
    >
      <div className="p-4 sm:p-5 space-y-4">
        {/* Active Personal Story Arcs */}
        {activeViews.map((arc) => (
          <div
            key={arc.arcId}
            data-testid={`active-personal-arc-${arc.arcId}`}
            className="rounded-xl border border-[#344A64] bg-[#0D141F] p-4 space-y-3"
          >
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <div>
                <div className="font-mono-tabular text-[11px] text-[#E0A43E]">
                  {arc.chapterTitle} ({arc.chapterNumber}/{arc.totalChapters}) · Starring {arc.castNpcName}
                </div>
                <h4 className="text-sm font-bold text-white mt-0.5">{arc.displayTitle}</h4>
              </div>
              {arc.playedThisYear && (
                <span className="font-mono-tabular text-[11px] text-[#4EBA87]">
                  Next chapter unlocks next year
                </span>
              )}
            </div>

            <p className="text-xs sm:text-sm text-[#D5E0EC] leading-relaxed">{arc.prompt}</p>

            {!arc.playedThisYear && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {arc.choices.map((choice) => (
                  <button
                    key={choice.id}
                    type="button"
                    data-testid={`personal-arc-choice-${arc.arcId}-${choice.id}`}
                    disabled={locked || !choice.canAfford}
                    onClick={() => {
                      const res = resolvePersonalArcChapter(state, arc.arcId, choice.id, catalog);
                      onRunExpansion(res, res.completed ? 'victory' : 'confirm');
                    }}
                    className="min-h-[44px] rounded-xl border border-[#2C4059] bg-[#141E2B] px-3.5 py-2.5 text-left hover:border-[#E0A43E] disabled:opacity-45 transition-colors"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-white">{choice.label}</span>
                      {choice.checkChancePct !== null ? (
                        <span className="font-mono-tabular text-[11px] text-[#7DD3FC] whitespace-nowrap">
                          {choice.checkChancePct}%
                        </span>
                      ) : (
                        <span className="font-mono-tabular text-[11px] text-[#4EBA87] whitespace-nowrap">
                          Sure
                        </span>
                      )}
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>
        ))}

        {/* Available Story Arcs Cast From Live NPCs */}
        {eligible.length > 0 && activeViews.length < 2 && (
          <div className="space-y-2">
            <div className="text-[11px] font-bold uppercase tracking-wider text-[#94A3B8]">
              Available Sagas From Your Inner Circle
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
              {eligible.map((cand) => (
                <div
                  key={cand.template.id}
                  className="rounded-xl border border-[#253142] bg-[#0D131B] p-3.5 flex flex-col justify-between gap-3"
                >
                  <div className="space-y-1">
                    <div className="font-mono-tabular text-[10px] uppercase tracking-wider text-[#7DD3FC]">
                      Cast: {cand.castNpcName} ({cand.template.castSlot})
                    </div>
                    <div className="text-xs font-bold text-white">{cand.displayTitle}</div>
                    <p className="text-[11px] text-[#A5B4C6] leading-snug">
                      {cand.displaySubtitle}
                    </p>
                  </div>
                  <button
                    type="button"
                    data-testid={`start-personal-arc-${cand.template.id}`}
                    disabled={locked}
                    onClick={() =>
                      onRunExpansion(startPersonalStoryArc(state, cand.template.id, catalog), 'confirm')
                    }
                    className="min-h-[44px] w-full rounded-lg border border-[#2E4159] bg-[#14202E] px-3 text-xs font-semibold text-[#E6EDF5] hover:border-[#E0A43E] hover:text-[#E0A43E] disabled:opacity-40 whitespace-nowrap"
                  >
                    Begin 3-Chapter Story
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {activeViews.length === 0 && eligible.length === 0 && (
          <div className="rounded-xl border border-[#1E2937] bg-[#0D131B]/70 p-3.5 flex items-start gap-2.5 text-xs text-[#94A3B8]">
            {frontier.completedPersonalArcIds.length > 0 ? (
              <>
                <CheckCircle2 className="w-4 h-4 text-[#4EBA87] shrink-0 mt-0.5" aria-hidden="true" />
                <span>
                  You have completed {frontier.completedPersonalArcIds.length} personal saga(s). Invite a roommate, court a partner, recruit ship crew, or track a rival to unlock more stories.
                </span>
              </>
            ) : (
              <>
                <Users className="w-4 h-4 text-[#4EA8DE] shrink-0 mt-0.5" aria-hidden="true" />
                <span>
                  Personal story arcs dynamically star your living parents, roommate, partner, ship crew, or active rivals. Build one of those bonds to unlock 3-chapter sagas!
                </span>
              </>
            )}
          </div>
        )}

        {frontier.completedPersonalArcIds.length > 0 && activeViews.length + eligible.length > 0 && (
          <div className="inline-flex items-center gap-1.5 text-[11px] text-[#4EBA87]">
            <Sparkles className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>
              {frontier.completedPersonalArcIds.length} personal saga(s) etched into your Holocron Legacy.
            </span>
          </div>
        )}

        {/* Branching Multi-Year Galactic Sagas */}
        <div className="pt-3 border-t border-[#1E2937] space-y-3" data-testid="galactic-multi-year-sagas">
          <div className="flex items-center justify-between gap-2">
            <div className="text-xs font-bold uppercase tracking-wider text-[#E0A43E]">
              Branching Multi-Year Galactic Sagas
            </div>
            <span className="font-mono-tabular text-[11px] text-[#94A3B8]">
              {sagaState.completedSagaIds.length}/{SAGA_EXPANSION_CATALOG.multiYearSagas.length} Completed
            </span>
          </div>

          {sagaState.activeSagas.map((active) => {
            const def = SAGA_EXPANSION_CATALOG.multiYearSagas.find((s) => s.id === active.sagaId);
            const chap = def?.chapters.find((c) => c.chapter === active.currentChapter);
            if (!def || !chap) return null;
            const playedThisYear = active.lastPlayedYear === state.currentYear;
            return (
              <div
                key={active.sagaId}
                className="rounded-xl border border-[#E0A43E]/55 bg-[#15120D] p-4 space-y-2.5"
              >
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <div>
                    <div className="font-mono-tabular text-[11px] text-[#E0A43E]">
                      Chapter {active.currentChapter}/{def.chapters.length} · {chap.title}
                    </div>
                    <div className="text-sm font-bold text-white">{def.title}</div>
                  </div>
                  {playedThisYear && (
                    <span className="font-mono-tabular text-[11px] text-[#4EBA87]">
                      Next chapter next year
                    </span>
                  )}
                </div>
                <p className="text-xs text-[#CBD5E1] leading-relaxed">{chap.prompt}</p>
                {!playedThisYear && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {chap.choices.map((ch) => (
                      <button
                        key={ch.id}
                        type="button"
                        disabled={locked}
                        onClick={() =>
                          onRunExpansion(
                            resolveMultiYearSagaChapter(state, active.sagaId, ch.id),
                            'victory'
                          )
                        }
                        className="min-h-[44px] rounded-xl border border-[#2C4059] bg-[#141E2B] px-3 py-2 text-left hover:border-[#E0A43E] transition-colors"
                      >
                        <div className="text-xs font-semibold text-white">{ch.label}</div>
                        <div className="font-mono-tabular text-[10px] text-[#7DD3FC] mt-0.5">
                          Check: {ch.stat.toUpperCase()} {ch.threshold}+ · +{ch.creditsDelta.toLocaleString()} cr
                        </div>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            );
          })}

          <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
            {SAGA_EXPANSION_CATALOG.multiYearSagas
              .filter(
                (s) =>
                  !sagaState.completedSagaIds.includes(s.id) &&
                  !sagaState.activeSagas.some((a) => a.sagaId === s.id)
              )
              .map((s) => (
                <div
                  key={s.id}
                  className="rounded-xl border border-[#253142] bg-[#0D131B] p-3 flex flex-col justify-between gap-2.5"
                >
                  <div>
                    <div className="font-mono-tabular text-[10px] uppercase text-[#7DD3FC]">
                      {s.category} · 3 Chapters
                    </div>
                    <div className="text-xs font-bold text-white mt-0.5">{s.title}</div>
                    <p className="text-[11px] text-[#94A3B8] mt-0.5 leading-snug">{s.summary}</p>
                  </div>
                  <button
                    type="button"
                    data-testid={`start-galactic-saga-${s.id}`}
                    disabled={locked || state.age < s.minAge}
                    onClick={() => onRunExpansion(startMultiYearSaga(state, s.id), 'confirm')}
                    className="min-h-[42px] w-full rounded-lg border border-[#E0A43E]/60 bg-[#221A0E] text-[#FDE68A] text-xs font-semibold disabled:opacity-40"
                  >
                    {state.age < s.minAge ? `Age ${s.minAge}+ Required` : 'Launch Saga'}
                  </button>
                </div>
              ))}
          </div>
        </div>

        {/* Unresolved NPC Memory & Multi-Decade Echoes */}
        <div
          data-testid="npc-memory-ledger-section"
          className="border-t border-[#223042] pt-4 space-y-2.5"
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#7DD3FC]">
              <Users className="w-3.5 h-3.5 text-[#D98A2B]" aria-hidden="true" />
              <span>NPC Memory &amp; Multi-Decade Echoes</span>
            </div>
            <span className="font-mono-tabular text-[11px] text-[#94A3B8]">
              {unresolvedMemories.length} Open Ties
            </span>
          </div>

          {unresolvedMemories.length === 0 ? (
            <div className="rounded-xl border border-[#1E2937] bg-[#0D131B]/70 p-3 text-xs text-[#94A3B8]">
              No unresolved off-world debts, spared foes, or broken oaths yet. Pivotal faction defections and moral event choices leave echoes that return decades later.
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {unresolvedMemories.slice(0, 6).map((mem) => {
                const elapsed = Math.max(0, state.age - mem.originAge);
                return (
                  <div
                    key={mem.id}
                    data-testid={`npc-memory-item-${mem.id}`}
                    className="rounded-xl border border-[#253142] bg-[#0D131B] p-3 space-y-1"
                  >
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="text-xs font-bold text-white truncate">{mem.npcName}</span>
                      <span className="font-mono-tabular text-[10px] text-[#E0A43E] shrink-0">
                        {getNpcMemoryKindLabel(mem.kind)}
                      </span>
                    </div>
                    <div className="font-mono-tabular text-[10px] text-[#8FA0B5]">
                      {mem.role} · Age {mem.originAge} ({formatGalacticYear(mem.originYear)})
                      {elapsed > 0 ? ` · ${elapsed} yr${elapsed === 1 ? '' : 's'} ago` : ''}
                    </div>
                    <p className="text-[11px] text-[#C8D4E2] leading-snug line-clamp-2">
                      {mem.summary}
                    </p>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </CollapsibleSection>
  );
};
