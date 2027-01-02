import {forkDiplomacy} from './governance/diplomaticScope';
import {forkSovereignCouncil} from './sovereignCouncilModel';
import {forkHistoricalCrossroads} from './historicalCrossroadsModel';
import {forkEraPrologueRecords} from './eraPrologues';
import {forkCareerDisruptions} from './careerDisruptionRecords';
import { forkPromotionGoal } from './promotionGoal';
import {forkCareerProjects} from './careerWork/projectModel';
import {forkCreditDebt} from './creditBook';
import {forkGuardianRescue} from './childMortality';
import {forkSovereignScenario} from './sovereignScenario/model';
import {forkSovereignTreasury,forkSovereignPublicMandates} from './sovereignScenario/treasury';
import {forkProfessionMastery} from './professionMastery';
import {forkCareerProof} from './governance/apexProof';
import {forkElectionJurisdiction} from './elections/jurisdiction';
import {forkAllegianceReview,forkLastAllegianceChange} from './allegianceReview';
import {forkDirector} from './storyDirector';
import {forkMobility} from './mobilityTickets';
import { forkRegionalLedger } from './regionalLedger';
import { forkFreightManifest } from './freightManifest';
import {replayRun} from './replay/model';
import { forkFormative } from './people/formativeModel';
import { forkInterwoven } from './people/interwovenModel';
import type { CharacterState as Life, SandboxRulesConfig } from './types';
import { SAVE_SLOT_IDS, type SaveSlotId } from './saves/slots';
import { enforceAttributeHardCaps } from './statGrowth';
import { activateWorld } from './livingWorld';

export const histories = {
  fixed: ['Historical', 'Keep established borders and era transitions. Personal choices still matter.'],
  adaptive: ['Dynamic', 'Let crises, factions and your decisions change the course of history.'],
  free: ['Sandbox', 'Allow unscripted power shifts. Tune the new life before you play.'],
} as const;
export type HistoryMode = keyof typeof histories;
export type Setup = {
  history: HistoryMode;
  difficulty?: SandboxRulesConfig['difficulty'];
  instability?: number;
  credits?: number;
  talent?: 'intellect' | 'charisma' | 'combat';
};
export type Decision = {
  kind: 'Story' | 'Event' | 'Career' | 'Era' | 'Present';
  key: string;
  title: string;
  choice: string;
};
export type Point = Decision & { year: number; age: number };
export type Timeline = {
  id: string;
  name: string;
  parent: string;
  source: SaveSlotId;
  point: Point;
  answer?: string;
};
export type Checkpoint = { point: Point; before: Life };
export const routeId = (s: Life) => s.timeline?.id ?? s.id;
export const historyMode = (s: Life): HistoryMode =>
  s.sandboxRules?.history === 'fixed' ? 'fixed' : s.sandboxRules?.history === 'free' ? 'free' : 'adaptive';
export const locked = (s: Life) => !!s.sandboxRules?.ironman || s.sandboxRules?.challenge != null;
const text = (s: unknown): s is string => typeof s === 'string' && s.length > 0 && s.length <= 512;

export function readTimeline(t?: Timeline): Timeline | undefined {
  const p = t?.point;
  if (!t || !p || !text(t.id) || !text(t.parent) || t.id === t.parent || !text(t.name) ||
      !SAVE_SLOT_IDS.includes(t.source) || !['Story','Event','Career','Era','Present'].includes(p.kind) ||
      !text(p.key) || !text(p.title) || !text(p.choice) || !Number.isInteger(p.age) ||
      !Number.isInteger(p.year) || (t.answer !== undefined && !text(t.answer))) return;
  return { id: t.id, parent: t.parent, name: t.name.slice(0, 36), source: t.source,
    point: { kind: p.kind, key: p.key, title: p.title, choice: p.choice, year: p.year, age: p.age },
    answer: t.answer };
}

export function present(s: Life): Checkpoint {
  return { before: s, point: { kind: 'Present', key: 'now', title: 'From this moment',
    choice: 'Continue from here', year: s.currentYear, age: s.age } };
}

export function storyDecision(before: Life, after: Life): Decision | undefined {
  const beat = before.livingGalaxy5?.activeBeat;
  const record = after.livingGalaxy5?.decisions[0];
  if (beat && record && !after.livingGalaxy5?.activeBeat && record.stage === beat.stage &&
      record.year === before.currentYear && !before.livingGalaxy5?.resolvedStages.includes(beat.stage)) {
    return { kind: 'Story', key: beat.id, title: beat.title, choice: record.choiceLabel };
  }
}

export function recordAnswer(next: Life, decision: Decision) {
  const t = next.timeline;
  if (!t || t.answer || t.point.kind !== decision.kind || t.point.key !== decision.key) return next;
  return { ...next, timeline: { ...t, answer: decision.choice } };
}

export function forkLife(current: Life, source: SaveSlotId, point: Checkpoint, name: string,
  setup: Setup, id: string): Life | undefined {
  const before = point.before;
  if (!before.alive || locked(current) || locked(before) || current.id !== before.id ||
      routeId(current) !== routeId(before) || before.currentYear !== point.point.year ||
      before.age !== point.point.age || !Object.hasOwn(histories, setup.history)) return;
  const timeline = readTimeline({ id, source, name: name.trim(), parent: routeId(current), point: point.point });
  if (!timeline) return;
  let life = structuredClone(before);
  life.timeline = timeline;
  life.historicalCrossroads=forkHistoricalCrossroads(before,life);
  life.eraPrologueDecisions=forkEraPrologueRecords(before,life);
  life.debtState=forkCreditDebt(before,life);
  if(before.guardianRescue){const rescued=forkGuardianRescue(before,life);life.guardianRescue=rescued.guardianRescue;life.pendingTurningPoint=rescued.pendingTurningPoint;}
  life = forkMobility(before,life);
  life.storyDirector=forkDirector(before,life);
  life.electionState=forkElectionJurisdiction(before,life);
  life.regionalCauses=forkRegionalLedger(before,life);
  life.careerNetwork=forkCareerDisruptions(before,life);
  life.winds=forkFreightManifest(before,life);
  life.allegianceReview=forkAllegianceReview(before,life);
  life.lastAllegianceChange=forkLastAllegianceChange(before,life);
  const replay=replayRun(before);
  if(replay)life.replay={...replay,route:timeline.id};
  life.sovereignScenario=forkSovereignScenario(before,life);
  life.sovereignCouncil=forkSovereignCouncil(before,life);
  life.sovereignTreasury=forkSovereignTreasury(before,life);
  life.galacticState=forkSovereignPublicMandates(before,life);
  forkDiplomacy(before,life);
  life.apexPromotionProof=forkCareerProof(before,life);
  life.professionMastery=forkProfessionMastery(before,life);
  life.careerProject=forkCareerProjects(before,life);
  life.promotionGoal = forkPromotionGoal(before,life);
  life.interwoven = forkInterwoven(before,life);
  life.formative = forkFormative(before,life);
  life.relationships=life.relationships.map(r=>{
    const a=r.autonomousLife,i=a?.invitation;
    if(!a||!i?.route||i.contactId!==r.id)return r;
    return {...r,autonomousLife:{...a,invitation:{...i,route:timeline.id,id:'contact-'+r.id+'-'+i.year+'-'+encodeURIComponent(timeline.id)}}};
  });
  if(life.socialGalaxy?.owner===life.id)life.socialGalaxy.notices=life.socialGalaxy.notices.map(n=>n.route===routeId(before)?{...n,route:timeline.id,id:'circle/'+JSON.stringify([timeline.id,n.edgeId,n.year,n.kind])}:n);
  life.npcMemoryLedger=life.npcMemoryLedger?.map(m=>m.owner===life.id&&m.route===routeId(before)?{...m,route:timeline.id}:m);
  const rules = life.sandboxRules = { ...life.sandboxRules, history: setup.history };
  if (setup.history !== 'free' || life.replay) return life;
  if (setup.difficulty&&!life.replay) rules.difficulty = setup.difficulty;
  if (setup.instability != null && [0,1,3].includes(setup.instability)) rules.instability = setup.instability;
  if (setup.credits != null && [10000,100000].includes(setup.credits)) {
    life.credits += setup.credits;
    life.peakCredits = Math.max(life.peakCredits, life.credits);
  }
  if (setup.talent && ['intellect','charisma','combat'].includes(setup.talent)) life.stats[setup.talent] += 20;
  // Enable the simulation without replaying one-time starting perks.
  return enforceAttributeHardCaps(life.world ? life : activateWorld(life, {}));
}

// Store at most four pre-choice snapshots per slot, outside CharacterState. A fork
// cannot recursively embed the archive or inflate normal autosaves and exports.
type Archive = { owner: string; points: Checkpoint[] };
export function remember(existing: Archive | undefined, item: Checkpoint): Archive {
  const owner = routeId(item.before);
  const old = existing?.owner === owner ? existing.points : [];
  const { kind, key, year } = item.point;
  return { owner, points: [item, ...old.filter(v => v.point.key !== key ||
    v.point.kind !== kind || v.point.year !== year)].slice(0, 4) };
}

function archive(slot: SaveSlotId, owner: string, add?: Checkpoint): Promise<Checkpoint[]> {
  return new Promise((resolve, reject) => {
    const open = indexedDB.open('gc_butterfly_v1', 1);
    open.onupgradeneeded = () => open.result.createObjectStore('choices');
    open.onblocked = open.onerror = () => reject(new Error('Checkpoint storage unavailable'));
    open.onsuccess = () => {
      const db = open.result;
      const tx = db.transaction('choices', add ? 'readwrite' : 'readonly');
      const store = tx.objectStore('choices');
      const get = store.get(slot);
      let points: Checkpoint[] = [];
      get.onsuccess = () => {
        const saved: Archive | undefined = get.result;
        if (add) store.put(remember(saved, add), slot);
        else if (saved?.owner === owner) points = saved.points.filter(v =>
          v.before && routeId(v.before) === owner && text(v.point?.title) && text(v.point?.choice));
      };
      tx.oncomplete = () => { db.close(); resolve(points); };
      tx.onabort = () => { db.close(); reject(new Error('Checkpoint storage full')); };
    };
  });
}
let writing = Promise.resolve();
export function capture(slot: SaveSlotId, before: Life, decision: Decision, failed: () => void) {
  if (locked(before) || !before.alive) return;
  const item = { point: { ...decision, year: before.currentYear, age: before.age },
    before: structuredClone(before) };
  writing = writing.then(async () => { await archive(slot, routeId(before), item); }).catch(failed);
}
export async function checkpoints(slot: SaveSlotId, current: Life) {
  if (locked(current)) return [];
  await writing;
  return archive(slot, routeId(current));
}
