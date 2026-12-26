import { grantBonusActionPoints, spendActionPoint } from './actionPoints';
import { makeUniqueChronicleId } from './chronicleIds';
import { MIN_MARRIAGE_AGE } from './enginePrimitives';
import { clampInteger } from './limits';
import { applyScaledStatMods } from './statGrowth';
import { tieStories, type CloseTie, type TieKind, type TiePath } from './tieStories';
import type { CharacterState as Life, RelationshipRecord as Person } from './types';

export type TieAction = TiePath | 'collect' | 'remember';
export type TieStage = 'new' | 'waiting' | 'choose' | 'return' | 'finished';

export function tieKind(r: Person): TieKind {
  if (r.isChild || r.role === 'Child') return 'child';
  if (r.married || ['Spouse', 'Partner'].includes(r.role)) return 'home';
  if (r.isInLaw || ['Parent', 'Guardian', 'Sibling', 'Mother', 'Father'].includes(r.role)) return 'family';
  if (r.role === 'Classmate') return 'academy';
  if (r.role === 'Boss' || r.role === 'Coworker') return 'work';
  if (r.role === 'Rival') return 'rival';
  return 'friend';
}

export const canVisit = (r: Person) => r.alive !== false && !r.detained;

export function socialLock(s: Life): string | undefined {
  if (!s.alive || s.prison) return 'Unavailable right now.';
  if (s.pendingEventId || s.pendingTransitionId || s.pendingCareerMilestoneId ||
      s.electionState?.pendingResolution || s.worldStory?.pendingArrival || s.pendingPromotionOffer ||
      s.frontier?.pendingTransit || (s.fleetCommand?.activeBattle && s.fleetCommand.activeBattle.phase <= 3)) {
    return 'Finish the current decision first.';
  }
}

export function eligibleAdult(r: Person) {
  return canVisit(r) && !r.isChild && !r.isInLaw && (r.age ?? 0) >= MIN_MARRIAGE_AGE &&
    r.speciesId !== 'droid' && r.species?.toLowerCase() !== 'droid';
}

export function canInvite(s: Life, r: Person) {
  return s.alive && !s.prison && s.age >= MIN_MARRIAGE_AGE && eligibleAdult(r) &&
    ['Admirer', 'Friend', 'Coworker'].includes(r.role) && r.affinity >= 62 &&
    !s.relationships.some(p => p.alive !== false && (p.married || p.role === 'Spouse' || p.role === 'Partner'));
}

// Memories belong to the character who made them, even if a relation
// survives succession. Ignore incomplete data from older or imported saves.
export function memory(s: Life, r: Person): CloseTie | undefined {
  const t = r.closeTie;
  if (!t || t.owner !== s.id || !Object.hasOwn(tieStories, t.kind) ||
      !Number.isInteger(t.started) || t.started > s.age || t.started < 0) return;
  if (!t.path) return t.decided == null && t.finished == null ? t : undefined;
  if (!['give','learn'].includes(t.path) || !Number.isInteger(t.decided) ||
      t.decided <= t.started || t.decided > s.age) return;
  if (t.finished != null && (!Number.isInteger(t.finished) || t.finished <= t.decided || t.finished > s.age)) return;
  return t;
}

export function startTie(s: Life, r: Person): Person {
  if (memory(s, r) || s.sandboxRules?.challenge != null) return r;
  return { ...r, closeTie: { owner: s.id, started: s.age, kind: tieKind(r) } };
}

export function tieStage(s: Life, r: Person): TieStage {
  const t = memory(s, r);
  if (!t) return 'new';
  if (t.finished != null) return 'finished';
  if (s.age <= (t.decided ?? t.started)) return 'waiting';
  return t.path ? 'return' : 'choose';
}

export function tieContacts(s: Life) {
  const priority = { return: 0, choose: 1, waiting: 2, new: 3, finished: 4 };
  return s.relationships.filter(canVisit).sort((a,b) =>
    priority[tieStage(s,a)] - priority[tieStage(s,b)] || b.affinity - a.affinity
  );
}

// This is an inbox, not a blocking event. Never consume the year's normal
// event or overwrite a pending decision. Only announce a new stage once.
export function announceTies(s: Life): Life {
  if (!s.alive || s.prison || s.sandboxRules?.challenge != null) return s;
  const due = s.relationships.filter(r => {
    const t = memory(s, r);
    return canVisit(r) && t && t.finished == null && (t.decided ?? t.started) + 1 === s.age;
  });
  if (!due.length || s.chronicle.some(e => e.id.startsWith('ties_due_') && e.age === s.age)) return s;
  return note(s, 'ties_due', due[0].name + ' sent a message',
    due.map(r => r.name + ' · ' + tieStories[memory(s,r)!.kind].title).join(' / ') +
    '. Open Close Ties on My Life when you’re ready.');
}

function note(s: Life, key: string, title: string, body: string): Life {
  const entry = {
    id: makeUniqueChronicleId(key, s.currentYear, s.chronicle, s.age), year: s.currentYear,
    age: s.age, type: 'life' as const, title, body,
  };
  return { ...s, chronicle: [entry, ...s.chronicle].slice(0,120) };
}

export function answerTie(s: Life, id: string, action: TieAction) {
  const reject = (message: string) => ({ success: false, state: s, message });
  const blocked = socialLock(s);
  if (blocked || s.sandboxRules?.challenge != null) return reject(blocked ?? 'Unavailable in challenges.');
  const r = s.relationships.find(p => p.id === id);
  if (!r || !canVisit(r)) return reject('This person is unavailable.');
  const t = memory(s, r);
  if (!t) return reject('Spend time together first.');
  const stage = tieStage(s,r);
  const story = tieStories[t.kind];
  let changed: CloseTie;
  let next = s;
  let body: string;
  let role = r.role;
  let bond = 0;

  if (stage === 'choose' && (action === 'give' || action === 'learn')) {
    if (action === 'give') {
      const spend = spendActionPoint(s, 'ties:help');
      if (!spend.allowed) return reject(spend.message);
      next = spend.state;
      bond = 12;
    } else {
      bond = 4;
    }
    changed = { ...t, path: action, decided: s.age };
    body = story[action] + ' · ' + r.name + ' will get back to you next year.';
  } else if (stage === 'return' && t.path && (action === 'collect' || action === 'remember')) {
    const give = t.path === 'give';
    if (action === 'remember' && !give) return reject('There is no favor to exchange.');
    changed = { ...t, finished: s.age };
    body = give ? story.favor : story.lesson;
    if (give && action === 'collect') {
      const bonus = grantBonusActionPoints(s, 1, 'Close Ties');
      if (!bonus.granted) return reject(bonus.message + ' Save the favor or take the morale boost.');
      next = bonus.state;
      body += ' +1 action this year.';
    } else {
      const gains = applyScaledStatMods(s, give ? { morale: 12 } : { [story.skill]: 5, morale: 4 });
      next = { ...s, stats: gains.stats, statProgress: gains.statProgress, annualStatGains: gains.annualStatGains };
      body += give ? ' +' + gains.applied.morale + ' morale.' :
        ' Training in ' + story.skill + ' · +' + gains.applied.morale + ' morale.';
    }
    if (give && t.kind === 'rival' && r.role === 'Rival') {
      role = 'Friend';
      bond = Math.max(0, 60 - r.affinity);
      body += ' You call a truce and become friends.';
    }
    if (t.kind === 'academy' && r.role === 'Classmate') {
      role = 'Friend';
      body += ' You become friends.';
    }
  } else return reject('That choice is no longer available.');

  const affinity = clampInteger(r.affinity + bond, 0, 100);
  if (affinity > r.affinity) body += ' +' + (affinity - r.affinity) + ' bond.';
  const updated: Person = { ...r, role, affinity, closeTie: changed };
  const state = note({ ...next, relationships: next.relationships.map(p => p === r ? updated : p) },
    'ties_answer', story.title + ' · ' + r.name, body);
  return { success: true, state, message: r.name + ' · ' + body };
}
