import type { CharacterState } from '../types';
import { getYouthCaregiver, getYouthStageForAge, getYearlyYouthDrill, youthActivityReadiness } from '../youthEngine';

// Priority order is shared by the next step and the Path notifications.
// Crew membership is an optional fallback, not another annual task.
const activities = [
  { key: 'keepsake', text: 'Choose first keepsake', scrollTargetId: 'youth-first-keepsake' },
  { key: 'rite', text: 'Rite of passage ready', scrollTargetId: 'youth-rite-section' },
  { key: 'drill', text: 'Yearly youth drill', scrollTargetId: 'youth-reflex-drill' },
  { key: 'caper', text: 'Yearly youth caper', scrollTargetId: 'youth-capers-section' },
] as const;

export function youthNavigation(state: CharacterState) {
  const ready = youthActivityReadiness(state);
  const items = activities.filter(item => ready[item.key]);
  const first = items.at(0);
  const target = { targetTab: 'path', targetSubTab: 'planet' } as const;
  const next = first ?? (ready.club ? { key: 'club', scrollTargetId: 'youth-crew-section' } as const : undefined);
  return {
    badges: items.map(({text, scrollTargetId}) => ({ ...target, text, scrollTargetId })),
    next: next && { ...target, key: next.key, scrollTargetId: next.scrollTargetId },
  };
}

export function youthActivityLabel(state: CharacterState, key: typeof activities[number]['key']) {
  switch (key) {
    case 'keepsake': return 'Choose your first childhood keepsake';
    case 'rite': return 'Complete your Coming-of-Age Rite of Passage';
    case 'drill': {
      const drill = getYearlyYouthDrill(state.age);
      return 'Run the ' + (drill.id === 'reflex_pulse' ? getYouthStageForAge(state.age).drillTitle : drill.name) + ' drill';
    }
    case 'caper': return state.age <= 5 && !getYouthCaregiver(state)
      ? 'Choose quiet play' : `Play an Age ${state.age} childhood adventure`;
  }
}
