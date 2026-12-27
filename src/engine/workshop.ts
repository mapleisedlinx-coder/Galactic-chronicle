import { prependChronicle } from './chronicle/entries';
import { hasActionPoints, spendActionPoint } from './actionPoints';
import { makeUniqueChronicleId } from './chronicleIds';
import { decisionLock } from './commandAndKin';
import type { CharacterState as Life } from './types';

const outcomes = {
  clinic: {
    label: 'Give it to the night clinic', detail: 'Annual rest restores 6 more health. Injuries still need treatment.',
    story: 'The nurses plug in the ward lights. For the first time in a month, nobody brings a torch to the night shift.',
    follow: 'A nurse sends you a photograph of a child reading past lights-out. Your relay kept the ward lit through three blackouts.'
  },
  quay: {
    label: 'Fit it to the freight lifts', detail: '+700 cr now. Hearth Quay lift repairs cost 150 fewer port credits.',
    story: 'You bolt the relay above the lift cage. The first crate up is a piano. Someone plays it all the way to the roof.',
    follow: 'The dockers send a creased concert programme. The pianist gave the first row to the freight crew.'
  },
  sell: {
    label: 'Sell the design', detail: '+1,500 cr once. The buyer keeps the production rights.',
    story: 'A courier seals the prototype in a black case. Your name disappears under the shipping label.',
    follow: 'You see a row of identical relays in a supply window. They even copied the notch where your screwdriver slipped.'
  }
} as const;
export type Destination = keyof typeof outcomes;
type Source = 'family' | 'lantern' | 'guild';
type Action = 'join' | 'decline' | 'wind' | 'test' | Destination;
export type Workshop = {
  source: Source;
  stage: 'enrolled' | 'wound' | 'ready' | 'declined' | Destination;
  year: number;
  reported?: boolean;
};
type Choice = { id: Action; label: string; detail: string; lock?: string };
export const isDestination = (v:string): v is Destination => Object.hasOwn(outcomes,v);

export function readWorkshop(raw?:Workshop):Workshop | undefined {
  if (!raw || !Number.isSafeInteger(raw.year) || !['family','lantern','guild'].includes(raw.source) ||
      typeof raw.stage !== 'string' ||
      !(['enrolled','wound','ready','declined'].includes(raw.stage) || isDestination(raw.stage))) return;
  return {source:raw.source, stage:raw.stage, year:raw.year,
    ...(isDestination(raw.stage) && raw.reported===true ? {reported:true} : {})};
}

function sourceFor(s:Life):Source {
  if (s.dock?.letter) return 'family';
  return s.dock?.rescue?.letter ? 'lantern' : 'guild';
}

export function workshopLock(s:Life) {
  return decisionLock(s) || (s.sandboxRules?.challenge!=null ? 'Unavailable in scored challenges.' :
    s.age<16 ? 'Evening classes open at age 16.' :
    s.frontier?.pendingTransit || s.pendingPromotionOffer || s.electionState?.pendingResolution ||
    (s.fleetCommand?.activeBattle && s.fleetCommand.activeBattle.phase<=3) ? 'Finish the current decision first.' : '');
}

// Keep invitations compatible with old letters, including those without a living contact.
// Lessons use the written plans and never require the sender to be alive or present.
export function workshopView(s:Life) {
  const w=s.dock?.workshop;
  const source=w?.source ?? sourceFor(s);
  const stage=w?.stage;
  const invitation=source==='family' ? s.dock?.letter : source==='lantern' ? s.dock?.rescue?.letter : undefined;
  const choices:Choice[]=[];
  const lock=workshopLock(s);
  let title='A spare bench on the night shift';
  let text='The repair guild has a place for you. Build a portable power relay in two evening classes, one per year. You keep your current job.';
  if (!stage) {
    if (invitation) {
      title=source==='family' ? 'Bring your own gloves' : 'A parcel from Lantern';
      text=invitation+' Inside is a plan for a portable power relay. Two shifts in different years will bring it to life.';
    }
    choices.push({id:'join',label:'Take the bench',detail:'Free to join. Each shift uses 1 AP. Auto can use spare time once you join.',lock},
      {id:'decline',label:'Pass the place on',detail:'Free. Close this invitation for this life.',lock});
  } else if (stage==='declined') {
    title='The next apprentice';
    text='A fresh pair of gloves hangs on the hook where yours would have been.';
  } else if (isDestination(stage)) {
    const ending=outcomes[stage];
    title=stage==='clinic'?'Light for the night ward':stage==='quay'?'The first lift':'Production rights';
    text=(w?.reported ? ending.follow : ending.story)+' '+ending.detail;
  } else if (stage==='ready') {
    title='One relay, three offers';
    text='The test lamp burns all night. The clinic, the dockers and a manufacturer each want your only prototype. Who gets it?';
    for (const id of Object.keys(outcomes) as Destination[]) {
      const {label,detail}=outcomes[id];
      choices.push({id,label,detail,lock});
    }
  } else {
    const first=stage==='enrolled';
    title=first?'First shift · The coil':'Second shift · Under load';
    text=first?'The relay casing is empty. A pencilled note on the plan reads “Count the turns twice.”':
      'The coil has to cure overnight. At the next annual class you can connect it to a lift motor and check the cutout.';
    const wait=!first && w!.year>=s.currentYear;
    choices.push({id:first?'wind':'test',label:first?'Wind the copper coil':'Test the relay',
      detail:'1 AP · '+(first?'Second shift opens next year':'Choose where it goes'),
      lock:lock || (wait?'Come back next year.':!hasActionPoints(s)?'Needs 1 available action.':'')});
  }
  const shifts=stage==='wound'?1:stage && (stage==='ready'||isDestination(stage))?2:0;
  const featured=!!w || !!invitation || (s.age>=16 && (s.age-16)%5===0);
  return {title,text,choices,shifts,featured,source};
}

function write(s:Life,w:Workshop,title:string,body:string):Life {
  const {age, currentYear:year, chronicle}=s;
  const id=makeUniqueChronicleId('workshop',year,chronicle,age);
  return {...s,dock:{...s.dock,workshop:w},chronicle:prependChronicle({id,age,year,title,body,type:'life' as const}, chronicle)};
}

export function workshopAction(s:Life,action:Action):Life {
  const view=workshopView(s);
  const choice=view.choices.find(c=>c.id===action);
  if (!choice || choice.lock) return s;
  const base={year:s.currentYear,source:view.source};
  if (action==='decline') return write(s,{...base,stage:'declined'},'A place passed on','You give the next apprentice your place.');
  if (action==='join') return write(s,{...base,stage:'enrolled'},'Second Shift',
    'You claim the bench and unroll '+(base.source==='family'?'the plans from the family letter.':base.source==='lantern'?'the drawings from Lantern.':'the guild drawings.'));
  if (action==='wind' || action==='test') {
    const payment=spendActionPoint(s,'workshop:'+action);
    if (!payment.allowed) return s;
    const first=action==='wind';
    return write(payment.state,{...base,stage:first?'wound':'ready'},choice.label,
      first?'Forty turns of copper. You seal the coil in varnish and leave it to cure until next year.':
        'The lift motor stalls. Your relay trips before the wire gets hot. Three offers are waiting for you.');
  }
  const credits=s.credits+(action==='sell'?1500:action==='quay'?700:0);
  const ending=outcomes[action];
  return write({...s,credits,peakCredits:Math.max(s.peakCredits??0,credits)},{...base,stage:action},
    choice.label,ending.story+' '+ending.detail);
}

export function workshopYear(s:Life):Life {
  const w=s.dock?.workshop;
  if (!s.alive || !w || w.reported || w.year>=s.currentYear || !isDestination(w.stage)) return s;
  return write(s,{...w,reported:true},'A year in service',outcomes[w.stage].follow);
}

export function relayCaption(s:Life) {
  const w=s.dock?.workshop;
  if (!w || !isDestination(w.stage)) return;
  const origin=w.source==='family'?'From a veteran’s workshop':w.source==='lantern'?'From Lantern Station':'From the repair guild';
  return origin+' · '+outcomes[w.stage].story;
}
