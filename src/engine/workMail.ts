import {actualCareerStation} from './careerNetwork';
import {workplaceSourceMatches,workplaceArcMatches} from './workplace/stories';
import {getLocalWorkplaceRoster} from './workplace/team';
import { actionCostLabel } from './actionCostLabel';
import { isJobAgeEligible } from './ageAndRoleGates';
import { ADULT_AGE } from './enginePrimitives';
import { prependChronicle } from './chronicle/entries';
import { remember } from './sharedLife';
import { hasActionPoints, spendActionPoint } from './actionPoints';
import { getJobById } from './catalogIndex';
import { makeUniqueChronicleId } from './chronicleIds';
import { memory, socialLock } from './closeTies';
import { sites } from './commonGround';
import { clampInteger } from './limits';
import { applyScaledStatMods } from './statGrowth';
import type { CharacterState as Life, GameCatalog } from './types';
import { workLetters } from './workLetters';
import {
  WORKPLACE_ARCS, claimWorkplaceConsequence, ensureWorkplaceState, getNextAvailableWorkplaceArcId, getWorkplaceRoster,
  isWorkplaceConsequenceReady, resolveWorkplaceArcChoice, startWorkplaceArc, workplaceContact,
  type WorkplaceMemory, type WorkReply, type WorkplaceArcId, type WorkplaceChoiceId,
} from './workplaceStories';

type Result = {state: Life; success: boolean; message: string};
type Answer = {
  id: WorkplaceChoiceId | WorkReply | 'collect';
  label: string; detail: string; reason?: string; lock?: string;
};
export type WorkItem = {
  key: string; kind: 'decision' | 'outcome' | 'letter';
  arc: WorkplaceArcId; title: string; source: string; text: string;
  history?: string; choices: Answer[];
};

const unavailable = (s: Life) => s.age < ADULT_AGE || !s.alive || !!s.prison || s.sandboxRules?.challenge != null;
const stale = (state: Life, message = 'This opportunity has passed.'): Result =>
  ({state,success:false,message});
const signed = (n:number) => (n > 0 ? '+' : '') + n;

function assistance(s: Life, m: WorkplaceMemory) {
  const r = workplaceContact(s.relationships,m);
  if (r && memory(s,r)?.finished != null) return 'Close Ties · ' + r.name;
  const p = s.lifeLine?.project;
  if (p && p.owner === s.id && p.kind === workLetters[m.id].site && p.opened !== undefined &&
      (p.route === 'mobile' || p.planet === s.currentPlanetId)) return sites[p.kind].name + ' · ' + p.place;
}

// The preview and receipt share cap-aware deltas. Only commit spends an action or writes a log.
function effects(s: Life,c:GameCatalog, m: WorkplaceMemory, reply: WorkReply) {
  const scene = workLetters[m.id];
  const person = workplaceContact(s.relationships,m);
  const style = m.reputationTag;
  const help = reply === 'crew' ? assistance(s,m) : undefined;
  const cost = reply === 'crew' && !help && !s.sandboxRules?.unlimitedActions ? 1 : 0;
  const atMax = (s.workplace?.salaryBonusPct ?? 0) >= 30;
  const reference = reply === 'crew' && !atMax;
  let cash=0, heat=0, bond=0, morale=0, merit=0;
  if (reply === 'crew') {
    bond=10; morale=5;
    if (atMax) cash=350;
  } else if (reply === 'deal') {
    cash=scene.fee; heat=4; bond=-6;
  } else if (style === 'Principled') {
    heat=-12; morale=7; merit=4;
  } else if (style === 'Team Player') {
    bond=14; morale=10; merit=5;
  } else if (style === 'High-Flyer') {
    merit=14; morale=-3; cash=180;
  } else {
    heat=8; cash=scene.fee+250; bond=-12;
  }
  const delta=(value:number,n:number) => clampInteger(value+n,0,100)-value;
  heat=delta(s.galactic_heat ?? 0,heat);
  merit=!m.sourceInvalid&&workplaceSourceMatches(s,c,m.appointment)?delta(s.promotionMerit ?? 0,merit):0;
  morale=delta(s.stats.morale,morale);
  bond=person ? delta(person.affinity,bond) : 0;
  const detail = [actionCostLabel(s,cost,0), reference && 'Raise reference',
    cash && '+' + cash + ' cr', merit && signed(merit)+' merit', heat && signed(heat)+' heat',
    morale && signed(morale)+' morale', bond && signed(bond)+' bond'].filter(Boolean).join(' · ');
  return {person,cost,help,cash,heat,bond,morale,merit,reference,detail};
}

function letterItem(s: Life,c:GameCatalog, m: WorkplaceMemory): WorkItem {
  const scene = workLetters[m.id];
  const contact = workplaceContact(s.relationships,m);
  const choices: Answer[] = [];
  for (const id of ['crew','deal','name'] as const) {
    const path = id === 'name' ? scene.byName[m.reputationTag] : scene[id];
    if (!path) continue;
    const {cost,help,detail} = effects(s,c,m,id);
    choices.push({
      id,label:path[0],detail,
      reason:id === 'name' ? 'Reputation · ' + m.reputationTag : help && 'Covered by ' + help,
      lock:cost && !hasActionPoints(s) ? 'Needs a spare action. This message can wait.' : undefined,
    });
  }
  const decision = Object.values(WORKPLACE_ARCS[m.id].choices).find(c=>c.reputationTag === m.reputationTag);
  return {
    key:'letter-'+m.id, kind:'letter', arc:m.id, title:scene.title,
    source:(contact?.name ?? 'Workplace archive') + ' · ' + m.jobTitle,
    history:'Age ' + m.age + ' · ' + m.title + (decision ? ' — ' + decision.label : '') +
      (m.counterpartName && !contact ? ' · File of ' + m.counterpartName : ''),
    text:scene.problem, choices,
  };
}

export function workMail(s: Life, c: GameCatalog): WorkItem[] {
  if (unavailable(s)) return [];
  const wp=ensureWorkplaceState(s);
  const arc=wp.activeArc;
  const items: WorkItem[]=[];
  if (arc?.stage === 'consequence' && isWorkplaceConsequenceReady(s)) {
    const def=WORKPLACE_ARCS[arc.id];
    items.push({
      key:'outcome-'+arc.id, kind:'outcome', arc:arc.id, title:def.title,
      source:arc.counterpartName+' · '+arc.jobTitle, text:def.followUpLead,
      choices:[{id:'collect',label:'Read the decision',detail:'0 AP · '+(arc.choice && def.choices[arc.choice].creditsFollowUp < 0 ? 'Ledger loss '+Math.abs(def.choices[arc.choice].creditsFollowUp).toLocaleString()+' cr' : arc.choice && def.choices[arc.choice].creditsFollowUp > 0 ? '+'+def.choices[arc.choice].creditsFollowUp.toLocaleString()+' cr outcome' : '0 cr change')+' · Add to your Workplace Record'}],
    });
  }
  // No new event queue, forced dialog, or expiry. Unread old letters survive a job change.
  for (const m of [...wp.memories].reverse()) {
    if (!m.reply && wp.completedArcIds.includes(m.id) && m.age < s.age) items.push(letterItem(s,c,m));
  }
  const job = getJobById(c,s.currentJobId);
  const station=actualCareerStation(s,c),local=!!station&&station.employer.planetId===s.currentPlanetId;
  const id = arc?.id ?? (local&&job&&isJobAgeEligible(s.age,job)&&getNextAvailableWorkplaceArcId(s));
  if (id && (!arc || arc.stage === 'decide')) {
    const current=arc?workplaceArcMatches(s,c,arc):local;
    if(arc&&current&&!local)return items;
    const def=WORKPLACE_ARCS[id];
    const team=getLocalWorkplaceRoster(s,c);
    const person=def.preferredRole==='Rival'?team.rival:def.preferredRole==='Boss'?team.boss:team.coworker;
    items.push({
      key:'decision-'+id, kind:'decision', arc:id, title:def.title,
      source:arc ? arc.counterpartName+' · '+arc.jobTitle : (person?.name ?? def.preferredRole)+' · '+job!.title,
      text:def.setup, choices:Object.values(def.choices).map(o=>({
        id:o.id,label:o.label,detail:'Free · '+(current?signed(Math.min(o.meritImmediate,100-(s.promotionMerit ?? 0)))+' merit':'Historical record · no current-grade merit')+' · '+o.reputationTag,
      })),
    });
  }
  return items;
}

export function answerWorkMail(s: Life,c: GameCatalog,key: string,choice: string): Result {
  const lock=socialLock(s);
  if (lock || unavailable(s)) return stale(s,lock);
  const item=workMail(s,c).find(v=>v.key===key);
  const option=item?.choices.find(v=>v.id===choice);
  if (!item || !option || option.lock) return stale(s,option?.lock);
  if (item.kind === 'outcome') return claimWorkplaceConsequence(s,c);
  if (item.kind === 'decision') {
    // Start only on an explicit choice. Merely showing a preview cannot add team members.
    const start=s.workplace?.activeArc ? s : startWorkplaceArc(s,c).state;
    if (start.workplace?.activeArc?.id !== item.arc) return stale(s);
    const result=resolveWorkplaceArcChoice(start,c,option.id as WorkplaceChoiceId);
    return result.success ? result : stale(s,result.message);
  }

  const wp=ensureWorkplaceState(s);
  const m=wp.memories.find(v=>v.id===item.arc);
  if (!m || m.reply) return stale(s);
  const action=option.id as WorkReply;
  const scene=workLetters[m.id];
  const path=action === 'name' ? scene.byName[m.reputationTag] : scene[action];
  if (!path) return stale(s);
  const fx=effects(s,c,m,action);
  const spend=fx.cost ? spendActionPoint(s,'workplace:letter') : undefined;
  if (spend && !spend.allowed) return stale(s,spend.message);
  const next=spend?.state ?? s;
  const stats=applyScaledStatMods(next,{morale:fx.morale});
  const credits=next.credits+fx.cash;
  const ending=path[1] + ' ' + fx.detail + (fx.help ? ' · Covered by ' + fx.help : '');
  const entry={
    id:makeUniqueChronicleId('work_letter',s.currentYear,s.chronicle,s.age),
    year:s.currentYear,age:s.age,type:'career' as const,title:scene.title+' · '+m.reputationTag,
    body:m.title+' · '+option.label+'. '+ending,
  };
  const state: Life={
    ...next,credits,peakCredits:Math.max(next.peakCredits ?? 0,credits),
    stats:stats.stats,statProgress:stats.statProgress,annualStatGains:stats.annualStatGains,
    galactic_heat:(next.galactic_heat ?? 0)+fx.heat,
    promotionMerit:(next.promotionMerit ?? 0)+fx.merit,
    relationships:next.relationships.map(r=>r.id===fx.person?.id ? remember(s, {...r,affinity:r.affinity+fx.bond}, entry.body) : r),
    workplace:{...wp,memories:wp.memories.map(v=>v.id===m.id ?
      {...v,reply:{action,age:s.age,year:s.currentYear,ending,used:!fx.reference}} : v)},
    chronicle:prependChronicle(entry, next.chronicle),
  };
  return {state,success:true,message:ending};
}
