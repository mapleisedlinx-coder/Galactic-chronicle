import { lifeStories, type Story } from './lifeStories';
import { personalMail } from './personalMail';
import { workMail } from './workMail';
import type { CharacterState, GameCatalog } from './types';

export type YearMoment = {
  id: string;
  title: string;
  label: string;
  story?: Story;
};

export const yearSessionKey=(s:Pick<CharacterState,'id'|'currentYear'|'age'>)=>[s.id,s.currentYear,s.age].join('/');
export const stepKey = (story: Story) => [story.id, ...story.choices.map(o => o.id)].join(':');

// Only present choices. Auto still exclusively owns the spare-time preview and execution.
export function yearAgenda(s: CharacterState, c: GameCatalog, answered: readonly string[] = []): YearMoment[] {
  if (!s.alive || s.prison || s.sandboxRules?.challenge != null) return [];
  const stories = lifeStories(s,c,true).filter(story => !answered.includes(stepKey(story)));
  const personal = personalMail(s,c);
  const work = workMail(s,c);
  const moments: YearMoment[] = [];
  function add(story: Story) {
    moments.push({ id: 'story/' + story.id, title: story.title, story,
      label: story.id.startsWith('unwritten-') ? 'Living consequences' : story.id.startsWith('settlement-') ? 'Your local world' : story.id.startsWith('people-') ? 'People of the Galaxy' : story.id.startsWith('director-') ? (story.cause?'Living history':'Galaxy of Stories') : story.id.startsWith('saga-') ? 'Your story' : story.id.startsWith('school-') ? 'School & education' : story.id.startsWith('profession-') ? 'Your profession' : story.id.startsWith('household-') ? 'Family & home' : story.id.startsWith('contact-') ? 'Your circle' : story.cause ? 'The Butterfly Effect' : story.priority === 0 ? 'Before the year ends' : 'Your choice' });
  }
  const deadline = (v: Story) => v.priority === 0;
  const addWork = () => moments.push({ id: 'work', title: work[0].title, label: 'Work mail · ' + work.length });
  stories.filter(deadline).forEach(add);
  if (personal.length) moments.push({ id: 'personal', title: personal[0].person.name + ' · ' + personal[0].title,
    label: 'Personal mail · ' + personal.length });
  const returning = work.length && (work[0].kind !== 'decision' || s.workplace?.activeArc);
  if (returning) addWork();
  stories.filter(story => !deadline(story)).forEach(add);
  if (work.length && !returning) addWork();
  return moments;
}

/** Display-only statistics, without running choices, deducting AP, or touching saves. */
export function summarizeYearAgenda(moments: readonly YearMoment[]) {
  return {total:moments.length,due:moments.filter(m=>m.story?.priority===0).length,
    available:moments.filter(m=>!m.story||m.story.choices.some(c=>!c.lock)).length,
    mail:moments.filter(m=>m.id==='personal'||m.id==='work').length};
}
