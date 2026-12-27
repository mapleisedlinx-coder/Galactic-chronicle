import { prependChronicle } from '../chronicle/entries';
import type { RngFn } from '../enginePrimitives';
import { clampInteger as clamp } from '../limits';
import type {
  ActivePersonalArcRecord,
  CharacterState,
  GameCatalog,
  PersonalArcCastSlot,
  PersonalArcChoiceDef,
  PersonalArcTemplateDef,
} from '../types';
import { getActiveRoommate } from '../dailyLife';
import { checkPersonalArcAccess } from '../ageAndRoleGates';
import { getLoadoutCheckBonuses } from '../sandbox/loadouts';
import {
  ensureFrontierState,
  getPersonalArcTemplates,
  makeChronicle,
  resolveCurrentPlanet,
} from './state';
import { applyFrontierEffects } from './hyperspace';

// ============================================================================
// 5. MULTI-YEAR PERSONAL & FAMILY STORY ARCS (REAL-CAST NPCs)
// ============================================================================
function findCastNpcForSlot(
  state: CharacterState,
  slot: PersonalArcCastSlot
): { id: string; name: string } | null {
  if (slot === 'roommate') {
    const rm = getActiveRoommate(state);
    return rm ? { id: rm.id, name: rm.name } : null;
  }
  if (slot === 'parent') {
    const parent = state.relationships.find(
      (r) => (r.role === 'Parent' || r.role === 'Guardian') && r.alive !== false
    );
    return parent ? { id: parent.id, name: parent.name } : null;
  }
  if (slot === 'partner') {
    const partner = state.relationships.find(
      (r) => (r.role === 'Spouse' || r.role === 'Partner' || r.married) && r.alive !== false
    );
    return partner ? { id: partner.id, name: partner.name } : null;
  }
  if (slot === 'rival') {
    const rival = (state.rivals ?? []).find((rv) => rv.status === 'active');
    return rival ? { id: rival.id, name: rival.name } : null;
  }
  if (slot === 'crew') {
    const crew = (state.shipCrew ?? [])[0];
    return crew ? { id: crew.id, name: crew.name } : null;
  }
  return null;
}

export interface EligiblePersonalArcCandidate {
  template: PersonalArcTemplateDef;
  castNpcId: string;
  castNpcName: string;
  displayTitle: string;
  displaySubtitle: string;
}

export function getEligiblePersonalArcs(
  state: CharacterState,
  catalog?: GameCatalog
): EligiblePersonalArcCandidate[] {
  const templates = getPersonalArcTemplates(catalog);
  const frontier = ensureFrontierState(state);
  const planetName = resolveCurrentPlanet(state, catalog)?.name ?? state.homeworld;
  const activeIds = new Set(frontier.activePersonalArcs.map((a) => a.arcId));
  const completedIds = new Set(frontier.completedPersonalArcIds);

  const results: EligiblePersonalArcCandidate[] = [];
  for (const tpl of templates) {
    if (activeIds.has(tpl.id) || completedIds.has(tpl.id)) continue;
    if (!checkPersonalArcAccess(tpl, state.age).allowed) continue;
    const cast = findCastNpcForSlot(state, tpl.castSlot);
    if (!cast) continue;
    results.push({
      template: tpl,
      castNpcId: cast.id,
      castNpcName: cast.name,
      displayTitle: tpl.title.replace(/\{npc\}/g, cast.name).replace(/\{planet\}/g, planetName),
      displaySubtitle: tpl.subtitle
        .replace(/\{npc\}/g, cast.name)
        .replace(/\{planet\}/g, planetName),
    });
  }
  return results;
}

export function startPersonalStoryArc(
  state: CharacterState,
  arcId: string,
  catalog?: GameCatalog
): { state: CharacterState; success: boolean; message: string } {
  if (!state.alive || state.prison) {
    return { state, success: false, message: 'Cannot start a personal story right now.' };
  }
  const frontier = ensureFrontierState(state);
  if (frontier.activePersonalArcs.length >= 2) {
    return { state, success: false, message: 'Finish one of your 2 active personal stories first.' };
  }
  const candidate = getEligiblePersonalArcs(state, catalog).find(
    (c) => c.template.id === arcId
  );
  if (!candidate) {
    return { state, success: false, message: 'Story arc requirements are not currently met.' };
  }
  const planetName = resolveCurrentPlanet(state, catalog)?.name ?? state.homeworld;
  const record: ActivePersonalArcRecord = {
    arcId: candidate.template.id,
    castSlot: candidate.template.castSlot,
    castNpcId: candidate.castNpcId,
    castNpcName: candidate.castNpcName,
    planetName,
    currentChapter: 1,
    startedYear: state.currentYear,
    lastPlayedYear: null,
  };

  return {
    state: {
      ...state,
      frontier: {
        ...frontier,
        activePersonalArcs: [...frontier.activePersonalArcs, record],
      },
      chronicle: prependChronicle(makeChronicle(
          state,
          'personal_arc_start',
          'life',
          `Story Begun: ${candidate.displayTitle}`,
          candidate.displaySubtitle
        ), state.chronicle),
    },
    success: true,
    message: `Started "${candidate.displayTitle}" (Chapter 1 ready).`,
  };
}

export interface ResolvedPersonalArcChapterView {
  arcId: string;
  displayTitle: string;
  castNpcName: string;
  chapterNumber: number;
  totalChapters: number;
  chapterTitle: string;
  prompt: string;
  playedThisYear: boolean;
  choices: Array<
    PersonalArcChoiceDef & {
      checkChancePct: number | null;
      canAfford: boolean;
    }
  >;
}

export function getActivePersonalArcView(
  state: CharacterState,
  arcId: string,
  catalog?: GameCatalog
): ResolvedPersonalArcChapterView | null {
  const frontier = ensureFrontierState(state);
  const active = frontier.activePersonalArcs.find((a) => a.arcId === arcId);
  if (!active) return null;
  const tpl = getPersonalArcTemplates(catalog).find((t) => t.id === arcId);
  if (!tpl) return null;
  const chapter = tpl.chapters.find((c) => c.chapterNumber === active.currentChapter);
  if (!chapter) return null;

  const interp = (txt: string) =>
    txt.replace(/\{npc\}/g, active.castNpcName).replace(/\{planet\}/g, active.planetName);

  const checkBonuses = getLoadoutCheckBonuses(state);
  return {
    arcId: active.arcId,
    displayTitle: interp(tpl.title),
    castNpcName: active.castNpcName,
    chapterNumber: active.currentChapter,
    totalChapters: tpl.chapters.length,
    chapterTitle: interp(chapter.title),
    prompt: interp(chapter.prompt),
    playedThisYear: active.lastPlayedYear === state.currentYear,
    choices: chapter.choices.map((c) => {
      let checkChancePct: number | null = null;
      if (c.statCheck) {
        const statKey = c.statCheck.stat;
        const effStat =
          (state.stats[statKey] ?? 30) +
          checkBonuses.all +
          (statKey === 'combat'
            ? checkBonuses.combat
            : statKey === 'intellect'
              ? checkBonuses.intellect
              : statKey === 'charisma'
                ? checkBonuses.charisma
                : 0);
        checkChancePct = clamp(55 + (effStat - c.statCheck.threshold) * 2.2, 20, 96);
      }
      return {
        ...c,
        label: interp(c.label),
        successText: interp(c.successText),
        failText: interp(c.failText),
        checkChancePct,
        canAfford: !c.costCredits || state.credits >= c.costCredits,
      };
    }),
  };
}

export function resolvePersonalArcChapter(
  state: CharacterState,
  arcId: string,
  choiceId: string,
  catalog?: GameCatalog,
  rng: RngFn = Math.random
): { state: CharacterState; success: boolean; completed: boolean; message: string } {
  const view = getActivePersonalArcView(state, arcId, catalog);
  const frontier = ensureFrontierState(state);
  const active = frontier.activePersonalArcs.find((a) => a.arcId === arcId);
  if (!view || !active) {
    return { state, success: false, completed: false, message: 'Active story arc not found.' };
  }
  if (view.playedThisYear) {
    return {
      state,
      success: false,
      completed: false,
      message: 'Wait until next year to advance the next chapter of this story.',
    };
  }
  const choice = view.choices.find((c) => c.id === choiceId);
  if (!choice) {
    return { state, success: false, completed: false, message: 'Choice not found.' };
  }
  if (choice.costCredits && state.credits < choice.costCredits) {
    return {
      state,
      success: false,
      completed: false,
      message: `Need ${choice.costCredits.toLocaleString()} cr for this choice.`,
    };
  }

  let working = choice.costCredits
    ? { ...state, credits: state.credits - choice.costCredits }
    : state;

  const passed =
    choice.checkChancePct === null ? true : rng() * 100 < choice.checkChancePct;
  const effects = passed ? choice.successEffects : choice.failEffects;
  const applied = applyFrontierEffects(working, effects, active.castNpcId);
  working = applied.state;

  const narrative = passed ? choice.successText : choice.failText;
  const summary =
    applied.deltaTags.length > 0 ? `${narrative} (${applied.deltaTags.join(' · ')})` : narrative;

  const isFinal = active.currentChapter >= view.totalChapters;
  const nextActiveArcs = isFinal
    ? frontier.activePersonalArcs.filter((a) => a.arcId !== arcId)
    : frontier.activePersonalArcs.map((a) =>
        a.arcId === arcId
          ? { ...a, currentChapter: a.currentChapter + 1, lastPlayedYear: state.currentYear }
          : a
      );
  const nextCompletedIds = isFinal
    ? Array.from(new Set([...frontier.completedPersonalArcIds, arcId]))
    : frontier.completedPersonalArcIds;

  return {
    state: {
      ...working,
      frontier: {
        ...ensureFrontierState(working),
        activePersonalArcs: nextActiveArcs,
        completedPersonalArcIds: nextCompletedIds,
      },
      chronicle: prependChronicle(makeChronicle(
          working,
          'personal_arc_ch',
          isFinal ? 'milestone' : 'life',
          `${view.displayTitle} — ${view.chapterTitle}`,
          summary
        ), working.chronicle),
    },
    success: true,
    completed: isFinal,
    message: summary,
  };
}
