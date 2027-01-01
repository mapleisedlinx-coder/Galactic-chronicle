import { lifeStories, type Story, type StoryCategory } from './lifeStories';
import { personalMail } from './personalMail';
import { workMail } from './workMail';
import { socialLock } from './closeTies';
import { lifeDecisionBusy } from './lifeAvailability';
import { classifyYearCadence } from './dramaticPacing';
import type { CharacterState, GameCatalog } from './types';

export type YearMoment = {
  id: string;
  title: string;
  label: string;
  story?: Story;
  /** Mail can remain readable while every response is locked. */
  mailReady?: boolean;
};

export type YearMomentCategory = StoryCategory;

export const yearMomentCategories: Record<YearMomentCategory, string> = {
  relationships: 'Relationships', career: 'Career', home: 'Family & home',
  galaxy: 'Galaxy & community', ambitions: 'Personal ambitions',
  education: 'Education', adventure: 'Personal stories',
};

/** Categories are for presentation only, not rewards or eligibility. */
export function yearMomentCategory(moment: YearMoment): YearMomentCategory {
  if(moment.story?.category)return moment.story.category;
  if (moment.id === 'personal') return 'relationships';
  if (moment.id === 'work') return 'career';
  const id = moment.story?.id ?? moment.id.replace(/^story\//, '');
  if (/^(personal-ambition|ambition|award|saga-aspiration)$/.test(id)) return 'ambitions';
  // Existing source-typed turning points and saga IDs are factual contexts,
  // not generic personal adventures. Inherited records stay family history.
  if (/^(turn-club-(first|return)|saga-thread-school(?:-|$))/.test(id)) return 'education';
  if (/^(turn-(career|command)-(first|return)|saga-thread-(service|business)(?:-|$))/.test(id)) return 'career';
  if (/^(turn-(home-(first|return)|heir)|saga-thread-family(?:-|$)|director-inherited-)/.test(id)) return 'home';
  if (/^(turn-(dispatch|era)-(first|return)|saga-thread-politics(?:-|$))/.test(id)) return 'galaxy';
  if (/^turn-event-(first|return)$/.test(id))return 'adventure';
  if (/^(people-|contact-|unwritten-|turn-|letter$|promise$|idea$|project$|saga-thread-)/.test(id)) return 'relationships';
  if (/^(saga-career-|profession-|career-|service-reunion-|commission$|squad$|vocation$|shift$|firm$|business$|workshop$|port$)/.test(id)) return 'career';
  if (/^(household-|saga-heir-|visit$|charts$|estate$|file$|errand$|rental:)/.test(id)) return 'home';
  if (/^(school-|youth$)/.test(id)) return 'education';
  if (/^(settlement-|local-chapter\/|world$|ground$|dispatch$|council$|vote$|orders$|treaty$|warrant$|intel$|sources$)/.test(id)) return 'galaxy';
  return 'adventure';
}

export function yearMomentReady(moment: YearMoment): boolean {
  return moment.story ? moment.story.choices.some(choice => !choice.lock) : moment.mailReady !== false;
}

export const yearMomentPayoff = (moment:YearMoment) => moment.story?.payoff;

export function yearMomentDue(moment: YearMoment): boolean {
  return moment.story?.priority === 0;
}

/**
 * Offer a short, diverse reading list. Time-sensitive decisions take precedence
 * over variety; then use the existing ranked agenda to choose at most one
 * optional moment per category. Every omitted moment remains in the full agenda.
 * This must never run choices or change the underlying agenda.
 */
export function featuredYearMoments(moments: readonly YearMoment[]): YearMoment[] {
  const featured = moments.filter(m => yearMomentReady(m) && yearMomentDue(m)).slice(0,3);
  const seen = new Set(featured.map(yearMomentCategory));
  const selected = new Set(featured.map(m => m.id));
  const payoffs=moments.filter(m=>!!yearMomentPayoff(m)).sort((a,b)=>(yearMomentPayoff(a)?.expiresYear??Infinity)-(yearMomentPayoff(b)?.expiresYear??Infinity)||(yearMomentPayoff(a)!.dueYear-yearMomentPayoff(b)!.dueYear)||a.id.localeCompare(b.id));
  for (const moment of [...payoffs,...moments]) {
    if (featured.length === 3) break;
    if (!yearMomentReady(moment) || selected.has(moment.id)) continue;
    const category = yearMomentCategory(moment);
    if (seen.has(category)) continue;
    seen.add(category);
    selected.add(moment.id);
    featured.push(moment);
  }
  return featured;
}

/** Never make a short-cut past a real pending decision or a due story. */
export function canAdvanceQuietYear(s: CharacterState, c: GameCatalog, moments: readonly YearMoment[]): boolean {
  return s.sandboxRules?.challenge == null &&
    !lifeDecisionBusy(s) &&
    classifyYearCadence(s,c) === 'quiet' &&
    !moments.some(yearMomentDue);
}

export const yearSessionKey=(s:Pick<CharacterState,'id'|'currentYear'|'age'|'timeline'>)=>JSON.stringify([s.id,s.timeline?.id??s.id,s.currentYear,s.age]);
export const stepKey = (story: Story) => JSON.stringify([story.id,story.payoff?.sourceId??null,story.ticket??null,...story.choices.map(o => o.id)]);

// Only present choices. Auto still exclusively owns the spare-time preview and execution.
export function yearAgenda(s: CharacterState, c: GameCatalog, answered: readonly string[] = []): YearMoment[] {
  if (!s.alive || s.prison || s.sandboxRules?.challenge != null) return [];
  const stories = lifeStories(s,c,true).filter(story => !answered.includes(stepKey(story)));
  const personal = personalMail(s,c);
  const work = workMail(s,c);
  const moments: YearMoment[] = [];
  function add(story: Story) {
    moments.push({ id: 'story/' + story.id, title: story.title, story,
      label: story.payoff ? 'A remembered decision · optional' : story.id.startsWith('career-work/') ? 'Work & career balance' : story.id.startsWith('career-arc-') ? 'Career journey' : story.id.startsWith('unwritten-') ? 'Living consequences' : story.id.startsWith('local-chapter/') ? 'Living Places' : story.id.startsWith('settlement-') ? 'Your local world' : story.id.startsWith('people-') ? 'People of the Galaxy' : story.id.startsWith('director-') ? (story.cause?'Living history':'Galaxy of Stories') : story.id.startsWith('saga-') ? 'Your story' : story.id.startsWith('school-formative') ? 'Growing Up Galactic' : story.id.startsWith('school-') ? 'School & education' : story.id.startsWith('profession-') ? 'Your profession' : story.id.startsWith('household-') ? 'Family & home' : story.id.startsWith('contact-') ? 'Your circle' : story.cause ? 'The Butterfly Effect' : story.priority === 0 ? 'Before the year ends' : 'Your choice' });
  }
  const deadline = (v: Story) => v.priority === 0;
  const mailUnlocked = !socialLock(s);
  const addWork = () => moments.push({ id: 'work', title: work[0].title, label: 'Work mail · ' + work.length,
    mailReady: mailUnlocked && work.some(item => item.choices.some(choice => !choice.lock)) });
  stories.filter(deadline).forEach(add);
  stories.filter(v=>!deadline(v)&&v.payoff).sort((a,b)=>(a.payoff!.expiresYear??Infinity)-(b.payoff!.expiresYear??Infinity)||a.payoff!.dueYear-b.payoff!.dueYear||a.id.localeCompare(b.id)).forEach(add);
  if (personal.length) moments.push({ id: 'personal', title: personal[0].person.name + ' · ' + personal[0].title,
    label: 'Personal mail · ' + personal.length, mailReady: mailUnlocked && personal.some(item => item.options.length > 0) });
  const returning = work.length && (work[0].kind !== 'decision' || s.workplace?.activeArc);
  if (returning) addWork();
  stories.filter(story => !deadline(story)&&!story.payoff).forEach(add);
  if (work.length && !returning) addWork();
  return moments;
}

/** Display-only statistics, without running choices, deducting AP, or touching saves. */
export function summarizeYearAgenda(moments: readonly YearMoment[]) {
  return {total:moments.length,due:moments.filter(yearMomentDue).length,
    available:moments.filter(yearMomentReady).length,
    mail:moments.filter(m=>m.id==='personal'||m.id==='work').length};
}
