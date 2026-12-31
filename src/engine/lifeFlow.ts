import {replayActionRng} from './replay/model';
import { prependChronicle } from './chronicle/entries';
import { projectShift, shiftTitle } from './commonGround';
import type { CharacterState as Life, GameCatalog } from './types';
import { workshopAction, workshopView } from './workshop';
import { worldMenu } from './worldActions';
import { makeUniqueChronicleId } from './chronicleIds';
import { canTakeFreeRoutine, hasActionPoints } from './actionPoints';
import { planTrainingSession, trainOnce } from './training';
import { acceptGrant, takeRest } from './infiniteLives';
import { answer, due, mailLocked } from './letters';
import { supportFrom, takeSupport } from './homecoming';
import { performFamilyCheckIn } from './tacticalFeedback';
import { conditions, keepCard, MAX_CARDS } from './immersion';
import { act, briefing, personnel } from './frontlines';
import { collectEvidence, investigation, proof } from './lanternInquiry';
import { explore, fieldGuide } from './horizons';
import { ensureYouthJourneyState, getYearlyYouthDrill, resolveYouthDrillOutcome } from './youthEngine';

export const inStory = (s: Life) => !s.lifeLine?.manual && s.sandboxRules?.challenge == null;
export { lifeDecisionBusy as busy } from './lifeAvailability';
import { lifeDecisionBusy as busy } from './lifeAvailability';

type Activity = { title:string; ap:0|1; run:()=>Life; detail?:string };

// Planning must not roll dice, debit resources or write to the save. The same preview
// is rebuilt from the latest state at the end of the year, after the player's actions.
export function freeTime(s: Life, c: GameCatalog): Activity | undefined {
  if (!inStory(s) || busy(s) || s.lifeLine?.lastActivity?.year === s.currentYear) return;
  const ap = hasActionPoints(s);
  if (s.lifeLine?.grant && s.lifeLine.history?.[0]?.reward === 'heir') {
    return { title:'Receive the family grant', ap:0, run:()=>acceptGrant(s) };
  }
  const friend = supportFrom(s);
  if (friend && (s.stats.health < 55 || (s.deepLife?.stress ?? 0) > 65)) {
    return { title:'Rest with '+friend.p.name, ap:0, run:()=>takeSupport(s,friend.p.id) };
  }
  if (ap && s.stats.health < 30 && s.lifeLine?.restYear !== s.currentYear) {
    return { title:'Take time to recover', ap:1, run:()=>takeRest(s) };
  }
  const promise = due(s);
  if (promise && ap && !mailLocked(s) && (s.mail?.lastAge ?? -1) < s.age) {
    return { title:'Keep your promise to '+promise.name, ap:1, run:()=>answer(s,promise.id,'kept') };
  }
  // The player chooses whether to enrol and where the relay goes. Only lessons can run on Auto.
  if (ap && s.dock?.workshop) {
    const lesson=workshopView(s).choices.find(o=>!o.lock && (o.id==='wind' || o.id==='test'));
    if (lesson) return {title:lesson.label,ap:1,run:()=>workshopAction(s,lesson.id)};
  }
  // Construction may use spare time. Design choices and visits always belong to the player.
  const shift = shiftTitle(s);
  if (shift) return {title:shift,ap:1,run:()=>projectShift(s)};
  const place = c.planets.find(p=>p.id===s.currentPlanetId);
  if (place && s.lifeLine?.goal === 'skies' && !s.lifeLine.reward &&
      (s.postcards?.length ?? 0)<MAX_CARDS && !s.postcards?.some(p=>p.planet===place.id)) {
    const weather = conditions(place.id,s.currentYear);
    return { title:'Save a postcard from '+place.name, ap:0,
      detail:'You slipped a view of '+place.name+' into your travel album.',
      run:()=>keepCard(s,c,{...weather,year:s.currentYear,planet:place.id,room:'Surface',label:place.name}) };
  }
  if (ap && s.age>=16 && (s.currentJobId || s.frontlines)) {
    const team = briefing(s,c);
    const mate = team.roster.filter(v=>v.status==='ready').sort((a,b)=>(a.morale??70)-(b.morale??70))[0];
    if (mate && (team.active || s.frontlines)) {
      const prep = personnel(s,c,mate.id).find(v=>!v.lock && ['rest','qualify','reunion','ceremony'].includes(v.kind));
      if (prep) return {title:prep.title,ap:1,run:()=>act(s,c,mate.id,prep.kind)};
    }
  }
  if (ap && s.age>=18 && !s.dock?.inquiry?.filing) {
    const {file,leads,lock} = investigation(s);
    // Never pay for evidence or automatically close off a public hearing.
    const lead = leads.find(l=>!l.lock && !l.cost && (!file.exhibits.length || proof(file)+l.weight>=3));
    if (!lock && lead && file.exhibits.length<2 &&
        (file.exhibits.length || s.dock?.rescue || s.age===18 || s.age%5===0)) {
      return {title:lead.label+' · '+lead.name,ap:1,run:()=>collectEvidence(s,lead.id)};
    }
  }
  if (ap && s.age>=16) {
    const site = fieldGuide(s,c);
    const action = site?.options.find(o=>!o.lock && (
      (o.ticket.action==='meet' && o.credits===0 && site.page.guide==null) ||
      (o.ticket.action==='survey' && site.chance===100)));
    if (action) return {title:action.title,ap:1,run:()=>explore(s,c,action.ticket)};
  }
  const routine:Activity[] = [];
  if (s.age>=4 && s.age<=16 && ensureYouthJourneyState(s).drillPlayedAge!==s.age) {
    const drill = getYearlyYouthDrill(s.age);
    routine.push({title:drill.name,ap:0,run:()=>resolveYouthDrillOutcome(s,drill.id,'standard','After-school practice').state});
  }
  if (ap && s.world && s.world.role>=0 && s.age>=18) {
    const work = worldMenu(s,c,'Work');
    const shift = work.options.find(o=>o.id==='gig' && !o.locked && !o.cost);
    if (shift) routine.push({title:shift.label,ap:1,run:()=>work.perform(shift.id).state});
  }
  const people = s.relationships.filter(r=>r.alive!==false);
  if (people.length && canTakeFreeRoutine(s,'check_in').allowed) {
    const who = people[s.age%people.length].name;
    routine.push({title:(s.age < 3 ? 'Family time with ' : 'Catch up with ')+who,ap:0,
      detail:s.age < 3 ? 'Your caregivers arranged gentle family time. Living contacts gain up to 4 affinity each.' : who+' stayed on the line until the signal faded. Your living contacts gained up to 4 affinity each.',
      run:()=>performFamilyCheckIn(s).state});
  }
  if (ap && s.age>=6) {
    const plan = planTrainingSession(s,c,'weakest',0);
    if (plan && !plan.risky && !plan.cost) {
      routine.push({title:plan.name,ap:1,run:()=>trainOnce(s,c,'weakest',replayActionRng(s,'manual-free-time:'+plan.id),0).state});
    }
  }
  return routine.length ? routine[s.age % routine.length] : undefined;
}

export function spendFreeTime(s:Life,c:GameCatalog):Life {
  const day = freeTime(s,c);
  if (!day) return s;
  const next = day.run();
  if (next===s || next.credits < s.credits || next.actionsRemaining < s.actionsRemaining-1) return s;
  const old = new Set(s.chronicle.map(e=>e.id));
  const entry = next.chronicle.find(e=>!old.has(e.id));
  const text = day.detail || entry?.body || day.title;
  const year = s.currentYear;
  const activity = {year,title:day.title,text:text.slice(0,360)};
  // Some older actions append entries and others prepend them. Keep one copy.
  const log = entry ?? {id:makeUniqueChronicleId('day',year,next.chronicle,s.age),
    title:day.title,body:text,type:'life' as const,year,age:s.age};
  return {...next,lifeLine:{...next.lifeLine,lastActivity:activity},
    chronicle:prependChronicle(log, next.chronicle.filter(e=>e.id!==log.id))};
}
