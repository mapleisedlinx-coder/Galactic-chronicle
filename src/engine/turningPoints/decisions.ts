import { makeChronicle, prependChronicle } from '../chronicle/entries';
import { socialLock } from '../closeTies';
import { getFactionById } from '../catalogIndex';
import type { Story } from '../lifeStories';
import { clampRange } from '../limits';
import { remember } from '../sharedLife';
import { applyScaledStatMods } from '../statGrowth';
import type { CharacterState as Life, GameCatalog } from '../types';
import { book, dueAt, paths, type Route, type Thread } from './record';
import { familyScene, sceneFor, witness, type Effect, type Scene } from './scenes';

type Moment = { id: string; title: string; cause: string; scene: Scene; thread?: Thread };
export const momentId = (t: Thread) => 'turn-' + t.source + (t.first ? '-return' : '-first');

function due(s: Life): Moment[] {
  if (socialLock(s) || s.sandboxRules?.challenge != null) return [];
  const b = book(s);
  const moments: Moment[] = b.stories.filter(t => (dueAt(t) ?? Infinity) <= s.age)
    .sort((a,b) => dueAt(a)! - dueAt(b)!)
    .map(t => ({
      id: momentId(t), title: paths[t.source].name, thread: t, scene: sceneFor(s,t),
      cause: 'Age ' + t.age + ' · ' + t.cause + (t.first ? ' At ' + t.first.age + ' you chose “' + t.first.label + '”.' : ''),
    }));
  const h = b.inherited;
  if (h && !h.answer && s.age >= 12) moments.unshift({
    id: 'turn-heir', title: paths[h.source].name + ' · Your inheritance',
    cause: h.parent + ' · ' + h.cause, scene: familyScene(h),
  });
  return moments;
}

// Preview and resolution use the same caps. Only resolution writes a memory.
function effects(s: Life, c: GameCatalog, t: Thread | undefined, fx: Effect) {
  const person = t && witness(s,t);
  const stats = applyScaledStatMods(s, { morale: fx.morale, intellect: fx.intellect });
  const faction = t?.source === 'dispatch' && t.ref && getFactionById(c,t.ref);
  const fid = faction ? faction.id : s.factionId;
  const oldRep = s.factionRep[fid] ?? 0;
  const rep = clampRange(oldRep + (fx.standing ?? 0),-100,100);
  const heat = clampRange((s.galactic_heat ?? 0) + (fx.heat ?? 0),0,100);
  const merit = clampRange((s.promotionMerit ?? 0) + (fx.merit ?? 0),0,100);
  const affinity = clampRange((person?.affinity ?? 0) + (fx.affinity ?? 0),0,100);
  const changes: string[] = [];
  function show(delta: number, unit: string) {
    if (delta) changes.push((delta > 0 ? '+' : '') + delta + ' ' + unit);
  }
  show(fx.credits ?? 0,'cr');
  if (person && fx.affinity) show(affinity-person.affinity,'affinity with ' + person.name);
  if (fx.merit) show(merit-(s.promotionMerit ?? 0),'promotion merit');
  if (fx.standing) show(rep-oldRep,(getFactionById(c,fid)?.shortName ?? 'Faction') + ' standing');
  if (fx.heat) show(heat-(s.galactic_heat ?? 0),'heat');
  show(stats.applied.morale,'morale');
  show(stats.applied.intellect,'intellect');
  if (fx.reference) changes.push('Club reference · Up to +12 merit on your next hire');
  return { person, affinity, stats, rep, fid, heat, merit, detail: changes.join(' · ') || 'Story only · At limit' };
}

export function answerTurningPoint(s: Life, c: GameCatalog, id: string, route: Route): Life {
  const m = due(s).find(v => v.id === id);
  if (!m || (route !== 'share' && route !== 'keep')) return s;
  const b = book(s);
  const t = m.thread;
  const { label, outcome, effect } = m.scene[route];
  const fx = effects(s,c,t,effect);
  const chapter = { age: s.age, route, label, outcome };
  const credits = s.credits + (effect.credits ?? 0);
  const entry = makeChronicle(s,'turningPoint','life',m.title,label + ' · ' + outcome + ' ' + fx.detail);
  const updated = t && (t.first ? { ...t, last: chapter } : { ...t, first: chapter });
  const turningPoints = updated ? { ...b, stories: [updated, ...b.stories.filter(v => v !== t)] } :
    { ...b, inherited: { ...b.inherited!, answer: chapter } };
  return { ...s, turningPoints, credits, peakCredits: Math.max(s.peakCredits ?? 0,credits),
    stats: fx.stats.stats, statProgress: fx.stats.statProgress, annualStatGains: fx.stats.annualStatGains,
    ...(effect.standing ? { factionRep: { ...s.factionRep, [fx.fid]: fx.rep } } : {}),
    ...(effect.heat ? { galactic_heat: fx.heat } : {}),
    ...(effect.merit ? { promotionMerit: fx.merit } : {}),
    relationships: fx.person ? s.relationships.map(r => r === fx.person ?
      remember(s,{ ...r, affinity: fx.affinity },entry.body) : r) : s.relationships,
    chronicle: prependChronicle(entry,s.chronicle) };
}

export function turningPointStories(s: Life,c: GameCatalog): Story[] {
  return due(s).map(m => ({
    id: m.id, title: m.title, priority: 1, text: m.scene.text, cause: m.cause,
    choices: (['share','keep'] as const).map(route => {
      const option = m.scene[route];
      return {
        id: route, label: option.label, detail: 'Free · ' + effects(s,c,m.thread,option.effect).detail,
        decision: { kind: 'Story' as const, key: m.id, title: m.title, choice: option.label },
        run: (latest=s) => {
          // Legacy historical memories are neutral and never restore a stale
          // life snapshot or grant an ancestor’s old reward in a new route.
          if(m.thread?.source==='era'||!m.thread&&book(s).inherited?.source==='era'){
            if(latest.id!==s.id||(latest.timeline?.id??latest.id)!==(s.timeline?.id??s.id)||latest.currentYear!==s.currentYear||!due(latest).some(v=>v.id===m.id&&v.cause===m.cause))return latest;
            return answerTurningPoint(latest,c,m.id,route);
          }
          return answerTurningPoint(s,c,m.id,route);
        },
      };
    }),
  }));
}
