import { romanceReady } from './people/personality';
import { AGE_GATES } from './ageAndRoleGates';
import { prependChronicle } from './chronicle/entries';
import { remember, isPartner } from './sharedLife';
import { grantBonusActionPoints, spendActionPoint } from './actionPoints';
import { makeUniqueChronicleId } from './chronicleIds';
import { MIN_MARRIAGE_AGE } from './enginePrimitives';
import { clampInteger } from './limits';
import { applyScaledStatMods } from './statGrowth';
import {
  tieStories,
  wartimeCallbackStories,
  type CloseTie,
  type CloseTieArchiveEntry,
  type TieKind,
  type TiePath,
  type WartimeCallbackScript,
} from './tieStories';
import type { CharacterState as Life, RelationshipRecord as Person } from './types';

export type TieAction = TiePath | 'collect' | 'remember';
export type TieStage = 'new' | 'waiting' | 'choose' | 'return' | 'finished';

export interface ActiveWartimeCallback {
  contact: Person;
  tie: CloseTie & { path: TiePath; decided: number; finished: number };
  storyTitle: string;
  callbackKey: string;
  crisisTitle: string;
  script: WartimeCallbackScript;
}

export interface CloseTieBactaAssist {
  contactId: string;
  contactName: string;
  kind: TieKind;
  storyTitle: string;
  feeDiscount: number;
  heatDiscount: number;
  payoutBonus: number;
  summary: string;
}

export function tieKind(r: Person): TieKind {
  if (r.isChild || r.role === 'Child') return 'child';
  if (isPartner(r)) return 'home';
  if (r.isInLaw || ['Parent', 'Guardian', 'Sibling', 'Mother', 'Father'].includes(r.role)) return 'family';
  if (r.role === 'Classmate') return 'academy';
  if (r.role === 'Boss' || r.role === 'Coworker') return 'work';
  if (r.role === 'Rival') return 'rival';
  return 'friend';
}

export const canVisit = (r: Person) => r.alive !== false && !r.detained;

export function socialLock(s: Life): string | undefined {
  if (!s.alive || s.prison) return 'Unavailable right now.';
  if (s.pendingEventId || s.pendingTransitionId || s.pendingCareerMilestoneId || s.pendingTurningPoint || s.guardianRescue ||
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
    ['Admirer', 'Friend', 'Coworker'].includes(r.role) && r.affinity >= 62 && romanceReady(s,r) &&
    !s.relationships.some(isPartner);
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
  if (s.age < AGE_GATES.MEET_NEIGHBOR || memory(s, r) || s.sandboxRules?.challenge != null) return r;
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
  if (s.age < AGE_GATES.MEET_NEIGHBOR) return [];
  const priority = { return: 0, choose: 1, waiting: 2, new: 3, finished: 4 };
  return s.relationships.filter(canVisit).sort((a,b) =>
    priority[tieStage(s,a)] - priority[tieStage(s,b)] || b.affinity - a.affinity
  );
}

export function finishedCloseTies(s: Life): Array<{ contact: Person; tie: CloseTie & { path: TiePath; decided: number; finished: number } }> {
  const out: Array<{ contact: Person; tie: CloseTie & { path: TiePath; decided: number; finished: number } }> = [];
  for (const r of s.relationships ?? []) {
    const t = memory(s, r);
    if (t && t.path && t.finished != null) {
      out.push({ contact: r, tie: t as CloseTie & { path: TiePath; decided: number; finished: number } });
    }
  }
  return out;
}

export function sanitizeCloseTieArchive(raw: unknown): CloseTieArchiveEntry[] | undefined {
  if (!Array.isArray(raw)) return undefined;
  const clean: CloseTieArchiveEntry[] = [];
  const seen = new Set<string>();
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const e = item as Partial<CloseTieArchiveEntry>;
    if (
      typeof e.id !== 'string' || !e.id || seen.has(e.id) ||
      typeof e.author !== 'string' || !e.author ||
      typeof e.contactName !== 'string' || !e.contactName ||
      typeof e.kind !== 'string' || !Object.hasOwn(tieStories, e.kind) ||
      (e.path !== 'give' && e.path !== 'learn') ||
      typeof e.finishedYear !== 'number' || !Number.isInteger(e.finishedYear) ||
      typeof e.finishedAge !== 'number' || !Number.isInteger(e.finishedAge)
    ) continue;
    seen.add(e.id);
    clean.push({
      id: e.id,
      author: e.author,
      contactName: e.contactName,
      kind: e.kind as TieKind,
      title: typeof e.title === 'string' && e.title ? e.title : tieStories[e.kind as TieKind].title,
      path: e.path,
      finishedYear: e.finishedYear,
      finishedAge: e.finishedAge,
      ...(e.truceMade ? { truceMade: true } : {}),
      ...(typeof e.honoredByHeirId === 'string' && e.honoredByHeirId ? { honoredByHeirId: e.honoredByHeirId } : {}),
    });
  }
  return clean.length > 0 ? clean.slice(0, 24) : undefined;
}

export function sanitizeCloseTieCallbacks(raw: unknown): Record<string, string> | undefined {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return undefined;
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
    if (typeof k === 'string' && k && typeof v === 'string' && v) {
      out[k] = v;
    }
  }
  return Object.keys(out).length > 0 ? out : undefined;
}

export function archiveCloseTiesForHeir(parent: Life): CloseTieArchiveEntry[] | undefined {
  const existing = sanitizeCloseTieArchive(parent.closeTieArchive) ?? [];
  const added: CloseTieArchiveEntry[] = [];
  for (const { contact, tie } of finishedCloseTies(parent)) {
    const finishedYear = parent.currentYear - Math.max(0, parent.age - tie.finished);
    const id = `${parent.id}/${contact.id}/${tie.kind}`;
    if (existing.some(e => e.id === id)) continue;
    added.push({
      id,
      author: parent.name,
      contactName: contact.name,
      kind: tie.kind,
      title: tieStories[tie.kind].title,
      path: tie.path,
      finishedYear,
      finishedAge: tie.finished,
      ...(tie.kind === 'rival' && tie.path === 'give' ? { truceMade: true } : {}),
    });
  }
  const merged = [...added, ...existing].slice(0, 24);
  return merged.length > 0 ? merged : undefined;
}

export function getActiveWartimeCallback(s: Life): ActiveWartimeCallback | undefined {
  if (!s.alive || s.prison || s.sandboxRules?.challenge != null) return undefined;
  const activeCrisis = s.galacticState?.activeCrises?.[0];
  const highHeat = (s.galactic_heat ?? 0) >= 45;
  if (!activeCrisis && !highHeat) return undefined;

  const callbackKey = activeCrisis ? activeCrisis.id : `heat_${Math.floor(s.currentYear / 5)}`;
  const crisisTitle = activeCrisis ? activeCrisis.title : 'Sector Crackdown';
  const resolvedMap = s.closeTieCallbacks ?? {};

  for (const { contact, tie } of finishedCloseTies(s)) {
    if (!canVisit(contact)) continue;
    if (resolvedMap[contact.id] === callbackKey) continue;
    return {
      contact,
      tie,
      storyTitle: tieStories[tie.kind].title,
      callbackKey,
      crisisTitle,
      script: wartimeCallbackStories[tie.kind],
    };
  }
  return undefined;
}

export function resolveWartimeCallback(
  s: Life,
  contactId: string,
  choice: 'accept' | 'send_aid'
): { success: boolean; state: Life; message: string } {
  const reject = (message: string) => ({ success: false, state: s, message });
  const blocked = s.age < AGE_GATES.MEET_NEIGHBOR ? `Close Ties opens at Age ${AGE_GATES.MEET_NEIGHBOR}+.` : socialLock(s);
  if (blocked || s.sandboxRules?.challenge != null) return reject(blocked ?? 'Unavailable in challenges.');
  const active = getActiveWartimeCallback(s);
  if (!active || active.contact.id !== contactId) {
    return reject('That wartime dispatch is no longer active.');
  }

  const nextCallbacks = { ...(s.closeTieCallbacks ?? {}), [contactId]: active.callbackKey };
  const factionKey = s.factionId || 'independent_civilian';
  const bumpRep = (cur: Life, delta: number) => ({
    ...cur.factionRep,
    [factionKey]: clampInteger((cur.factionRep?.[factionKey] ?? 0) + delta, -100, 100),
  });

  let next: Life = { ...s, closeTieCallbacks: nextCallbacks };
  let detail = '';

  if (choice === 'accept') {
    const k = active.tie.kind;
    if (k === 'rival') {
      const hasFleet = Boolean(next.fleetCommand);
      const credits = hasFleet ? next.credits : next.credits + 450;
      next = {
        ...next,
        credits,
        peakCredits: Math.max(next.peakCredits, credits),
        galactic_heat: clampInteger((next.galactic_heat ?? 0) - 8, 0, 100),
        stats: { ...next.stats, morale: clampInteger(next.stats.morale + 8, 0, 100) },
        ...(hasFleet
          ? {
              fleetCommand: {
                ...next.fleetCommand!,
                readiness: clampInteger((next.fleetCommand!.readiness ?? 0) + 10, 0, 100),
              },
            }
          : {}),
      };
      detail = hasFleet
        ? `${active.contact.name} shared patrol timings during ${active.crisisTitle}: −8 heat, +8 morale, +10 fleet readiness.`
        : `${active.contact.name} shared patrol timings during ${active.crisisTitle}: −8 heat, +8 morale, +450 cr.`;
    } else if (k === 'academy' || k === 'family' || k === 'child') {
      const credits = next.credits + 400;
      next = {
        ...next,
        credits,
        peakCredits: Math.max(next.peakCredits, credits),
        promotionMerit: clampInteger((next.promotionMerit ?? 0) + 8, 0, 100),
        stats: { ...next.stats, morale: clampInteger(next.stats.morale + 6, 0, 100) },
      };
      detail = `${active.contact.name} opened a safe corridor during ${active.crisisTitle}: +8 promotion merit, +400 cr, +6 morale.`;
    } else {
      next = {
        ...next,
        galactic_heat: clampInteger((next.galactic_heat ?? 0) - 10, 0, 100),
        factionRep: bumpRep(next, 6),
        stats: { ...next.stats, morale: clampInteger(next.stats.morale + 6, 0, 100) },
      };
      detail = `${active.contact.name} vouched for you during ${active.crisisTitle}: −10 galactic heat, +6 standing, +6 morale.`;
    }
  } else {
    const cost = next.credits >= 200 ? 200 : 0;
    const bonus = grantBonusActionPoints(next, 1, 'Close Ties Wartime Aid');
    const afterAp = bonus.granted ? bonus.state : next;
    const updatedRel = afterAp.relationships.map(p =>
      p.id === contactId ? { ...p, affinity: clampInteger(p.affinity + 10, 0, 100) } : p
    );
    next = {
      ...afterAp,
      credits: Math.max(0, afterAp.credits - cost),
      relationships: updatedRel,
      factionRep: bumpRep(afterAp, 6),
      promotionMerit: bonus.granted
        ? afterAp.promotionMerit
        : clampInteger((afterAp.promotionMerit ?? 0) + 6, 0, 100),
      stats: { ...afterAp.stats, morale: clampInteger(afterAp.stats.morale + 10, 0, 100) },
    };
    detail =
      `Sent wartime support to ${active.contact.name}` +
      (cost > 0 ? ` (−${cost} cr)` : ' (shared supplies)') +
      `: +10 bond, +10 morale, +6 standing` +
      (bonus.granted ? ', +1 bonus AP.' : ', +6 promotion merit.');
  }

  next = note(next, 'ties_wartime', `${active.script.headline} · ${active.contact.name}`, detail);
  return { success: true, state: next, message: detail };
}

export function honorAncestralTie(
  s: Life,
  archiveId: string
): { success: boolean; state: Life; message: string } {
  const reject = (message: string) => ({ success: false, state: s, message });
  const blocked = socialLock(s);
  if (blocked || s.sandboxRules?.challenge != null) return reject(blocked ?? 'Unavailable in challenges.');
  const archive = sanitizeCloseTieArchive(s.closeTieArchive) ?? [];
  if (archive.some(e => e.honoredByHeirId === s.id)) {
    return reject('You have already honored a family tie this generation.');
  }
  const target = archive.find(e => e.id === archiveId);
  if (!target) return reject('Archived family memory not found.');

  const nextArchive = archive.map(e => (e.id === archiveId ? { ...e, honoredByHeirId: s.id } : e));
  const credits = s.credits + 350;
  const closestIdx = s.relationships.reduce((best, r, idx) => {
    if (!canVisit(r)) return best;
    if (best === -1) return idx;
    return r.affinity > s.relationships[best].affinity ? idx : best;
  }, -1);
  const nextRelationships = s.relationships.map((r, idx) =>
    idx === closestIdx ? { ...r, affinity: clampInteger(r.affinity + 8, 0, 100) } : r
  );
  const bondNote = closestIdx >= 0 ? ` and +8 bond with ${nextRelationships[closestIdx].name}` : '';
  const body = `Honored ${target.author}’s bond with ${target.contactName} (“${target.title}”): +8 morale, +350 cr family keepsake${bondNote}.`;
  let next: Life = {
    ...s,
    credits,
    peakCredits: Math.max(s.peakCredits, credits),
    stats: { ...s.stats, morale: clampInteger(s.stats.morale + 8, 0, 100) },
    relationships: nextRelationships,
    closeTieArchive: nextArchive,
  };
  next = note(next, 'ties_ancestral', `Family Tie Honored · ${target.contactName}`, body);
  return { success: true, state: next, message: body };
}

export function getCloseTieBactaAssist(s: Life): CloseTieBactaAssist | undefined {
  if (!s.alive || s.prison || s.sandboxRules?.challenge != null) return undefined;
  const priority: TieKind[] = ['work', 'friend', 'rival', 'academy'];
  const finished = finishedCloseTies(s).filter(({ contact }) => canVisit(contact));
  for (const kind of priority) {
    const hit = finished.find(f => f.tie.kind === kind);
    if (!hit) continue;
    const title = tieStories[kind].title;
    if (kind === 'work') {
      return {
        contactId: hit.contact.id,
        contactName: hit.contact.name,
        kind,
        storyTitle: title,
        feeDiscount: 50,
        heatDiscount: 2,
        payoutBonus: 40,
        summary: `${hit.contact.name} (${title}) routes the paperwork through night shift: −50 cr slicer fee, −2 broadcast heat, +40 cr relief payout.`,
      };
    }
    if (kind === 'friend') {
      return {
        contactId: hit.contact.id,
        contactName: hit.contact.name,
        kind,
        storyTitle: title,
        feeDiscount: 50,
        heatDiscount: 0,
        payoutBonus: 60,
        summary: `${hit.contact.name} (${title}) lends the night-ferry crew: −50 cr slicer fee and +60 cr relief payout.`,
      };
    }
    if (kind === 'rival') {
      return {
        contactId: hit.contact.id,
        contactName: hit.contact.name,
        kind,
        storyTitle: title,
        feeDiscount: 0,
        heatDiscount: 3,
        payoutBonus: 60,
        summary: `${hit.contact.name} (${title}) jams orbital scanners: −3 broadcast heat and +60 cr relief payout.`,
      };
    }
    return {
      contactId: hit.contact.id,
      contactName: hit.contact.name,
      kind,
      storyTitle: title,
      feeDiscount: 40,
      heatDiscount: 2,
      payoutBonus: 40,
      summary: `${hit.contact.name} (${title}) shares quiet dome charts: −40 cr slicer fee, −2 broadcast heat, +40 cr relief payout.`,
    };
  }
  return undefined;
}

// This is an inbox, not a blocking event. Never consume the year's normal
// event or overwrite a pending decision. Only announce a new stage once.
export function announceTies(s: Life): Life {
  if (!s.alive || s.prison || s.sandboxRules?.challenge != null) return s;
  const due = s.relationships.filter(r => {
    const t = memory(s, r);
    return canVisit(r) && t && t.finished == null && (t.decided ?? t.started) + 1 === s.age;
  });
  if (due.length && !s.chronicle.some(e => e.id.startsWith('ties_due_') && e.age === s.age)) {
    return note(s, 'ties_due', due[0].name + ' sent a message',
      due.map(r => r.name + ' · ' + tieStories[memory(s,r)!.kind].title).join(' / ') +
      '. Open Close Ties on My Life when you’re ready.');
  }
  const war = getActiveWartimeCallback(s);
  if (war && !s.chronicle.some(e => e.id.startsWith('ties_war_') && e.body.includes(war.contact.name) && e.body.includes(war.crisisTitle))) {
    return note(
      s,
      'ties_war',
      `${war.contact.name} reached out (${war.crisisTitle})`,
      `${war.script.headline} — ${war.contact.name} sent a wartime dispatch regarding ${war.crisisTitle}. Open Close Ties on My Life to respond.`
    );
  }
  return s;
}

function note(s: Life, key: string, title: string, body: string): Life {
  const entry = {
    id: makeUniqueChronicleId(key, s.currentYear, s.chronicle, s.age), year: s.currentYear,
    age: s.age, type: 'life' as const, title, body,
  };
  return { ...s, chronicle: prependChronicle(entry, s.chronicle) };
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
  const state = note({ ...next, relationships: next.relationships.map(p => p === r ? remember(s, updated, body) : p) },
    'ties_answer', story.title + ' · ' + r.name, body);
  return { success: true, state, message: r.name + ' · ' + body };
}
