import {lifeDecisionBusy,hasPendingMobility} from './lifeAvailability';
import {physicalMeetingLock} from './personal/relationships';
import {simulationIdentityKey} from './replay/model';
import { prependChronicle } from './chronicle/entries';
import type { CharacterState as Life, RelationshipRecord } from './types';
import { adjustContact, contacts, mailLocked, type Contact } from './letters';
import { hash, bound } from './livingWorld';
import { makeUniqueChronicleId } from './chronicleIds';
import { ladders, type Path } from './pulseModel';
import {
  ensureDeepLifeState,
  isLivingSpouseRelationship,
  syncDeepLifeMilestones,
} from './deepLifeEngine';

type Decision = 'first' | 'second';
type Skill = 'charisma' | 'intellect' | 'combat';
type Choice = {
  label: string;
  text: string;
  echo: string;
  bond: number;
  morale: number;
  standing: number;
  price?: number;
  votes?: number;
  calm?: number;
  free?: boolean;
  meetingLock?: string;
  remote?: true;
};
type Scene = { title: string; prompt: string; years: number; first: Choice; second: Choice };
const ambitions: Record<Path, [string, string, Skill]> = {
  Trade: ['Resourceful', 'run a freight guild', 'charisma'],
  Navy: ['Daring', 'command a rescue fleet', 'combat'],
  Science: ['Curious', 'map a route through the Unknown Regions', 'intellect'],
  Politics: ['Outspoken', 'represent the outer systems', 'charisma'],
  Underworld: ['Independent', 'fly cargo past the patrols', 'intellect'],
};

export function childDream(s: Life, r: RelationshipRecord) {
  const paths = Object.keys(ladders) as Path[];
  const career =
    s.world?.pulse?.profiles['rel:' + r.id]?.career ?? paths[hash(r.name + r.role) % paths.length];
  const [trait, ambition, skill] = ambitions[career];
  return {
    trait: s.deepLife?.childFocusById[r.id]?.personalityTrait || trait,
    ambition,
    skill,
    career,
  };
}

// The first answer costs one action. The second leaves room for a busy year.
function scenes(name: string, dream: string, share: number) {
  return {
    cradle: {
      title: 'The nursery window',
      prompt:
        'Light from the shipyard sweeps across your cot. Your family has saved enough spare parts to build you a night-light. What should it play?',
      years: 6,
      first: {
        label: 'A map of home',
        text: 'Your family traces the local stars on a glass globe. The smallest light marks your street.',
        echo: 'On your first outing with a map you know every turn by heart. Your night-light has been teaching you the way home.',
        bond: 0,
        morale: 6,
        standing: 2,
      },
      second: {
        label: 'A family lullaby',
        text: 'Everyone records one line. The last singer gets the words wrong and starts laughing.',
        echo: 'You hear a familiar tune at the market. You sing the wrong words on purpose.',
        bond: 0,
        morale: 8,
        standing: 0,
        free: true,
      },
    },
    recording: {
      title: 'The missing minute',
      prompt:
        'A scratched flight recorder still plays the night your family left home. Someone erased sixty seconds just before takeoff. The repair droid can recover them.',
      years: 4,
      first: {
        label: 'Recover the voices',
        text: 'You hear the pilot reading out the names of stowaways. Your family gave up its cargo to get them out.',
        echo: 'A passenger recognizes the engine noise. They send back the only photograph of the cabin that night.',
        bond: 0,
        morale: 5,
        standing: 4,
      },
      second: {
        label: 'Seal it for an heir',
        text: 'You leave the damaged recording intact and etch a message on the case. “When you’re ready.”',
        echo: 'The seal has held through four years of travel. You tuck a set of decoding pins beneath it.',
        bond: 0,
        morale: 3,
        standing: 0,
        free: true,
      },
    },
    secret: {
      title: 'A name off the manifest',
      prompt:
        'The recorder your family sealed contains a confession. An ancestor smuggled an unlisted child aboard and raised them under another name. Their descendants are still looking for family.',
      years: 3,
      first: {
        label: 'Open the family records',
        text: 'You publish the missing minute. A cousin answers before the signal fades.',
        echo: 'Two branches of the family meet on the landing pad, carrying identical brass keys.',
        bond: 0,
        morale: 7,
        standing: 8,
      },
      second: {
        label: 'Return the tape privately',
        text: 'You send the original names to the other family and protect their privacy.',
        echo: 'A box of home recordings arrives. On the last one a stranger calls you kin.',
        bond: 0,
        morale: 12,
        standing: 1,
        free: true,
      },
    },
    contest: {
      title: 'A contested will',
      prompt:
        name +
        ' lays two receipts on the table. “I kept the estate running. Why did you get the larger share?”',
      years: 2,
      first: {
        label: 'Split the difference',
        text: 'You transfer the agreed share. The two of you sign a new settlement.',
        echo: 'The signed settlement comes back in a frame, with a place for your own children’s names.',
        price: share,
        bond: 24,
        morale: 8,
        standing: 7,
      },
      second: {
        label: 'Stand by the will',
        text: 'You keep the bequest. Your sibling leaves without finishing dinner.',
        echo: 'The unanswered chair at the reunion reminds you of the estate hearing.',
        bond: -22,
        morale: -4,
        standing: -5,
        free: true,
      },
    },
    child: {
      title: 'A map drawn by hand',
      prompt:
        name +
        ' unfolds a hand-drawn flight plan. “When I’m older I want to ' +
        dream +
        '. Can we start now?”',
      years: 3,
      first: {
        label: 'Follow their dream',
        text: 'You make a training rig from spare parts. They insist on doing the wiring.',
        echo: 'The rig still works. A younger student is at the controls this time, taking instructions from your child.',
        bond: 12,
        morale: 6,
        standing: 3,
      },
      second: {
        label: 'Teach them to negotiate',
        text: 'You hand over the household ledger instead. It is a useful lesson, even if it was not the one they wanted.',
        echo: 'Your child bargains down the price of a training rig and buys it with savings.',
        bond: -4,
        morale: 2,
        standing: 1,
        free: true,
      },
    },
    workshop: {
      title: 'The shuttered hangar',
      prompt:
        name +
        ' has a lease on a derelict repair bay. “We could put our name above the door. I’ll handle the engines.”',
      years: 5,
      first: {
        label: 'Open the family workshop',
        text: 'Your child hangs up the first tool. The cooperative will pay dividends to the family.',
        echo: 'The bay services its hundredth ship. The crew carves the date into the door.',
        price: 1200,
        bond: 14,
        morale: 5,
        standing: 5,
      },
      second: {
        label: 'Introduce another backer',
        text: 'Your child takes on a partner from the guild and keeps the shop independent.',
        echo: 'An apprentice sends you a badge from the independent repair bay.',
        bond: 5,
        morale: 3,
        standing: 2,
        free: true,
      },
    },
    parent: {
      title: 'One more orbit',
      prompt:
        name +
        ' calls from the old launch platform. “I recorded our first flight. Want to watch it together?”',
      years: 5,
      first: {
        label: 'Stay until the stars come out',
        text: 'You watch the same crooked landing six times. By the last replay neither of you can breathe for laughing.',
        echo: 'A station archivist finds the other camera angle. You finally see who was cheering behind the glass.',
        bond: 12,
        morale: 9,
        standing: 2,
        calm: 8,
      },
      second: {
        label: 'Ask for a copy',
        text: 'You save the clip for a quieter evening. The image freezes on a smile.',
        echo: 'A routine data transfer brings the old flight clip back to the top of your queue.',
        bond: 2,
        morale: 4,
        standing: 0,
        free: true,
      },
    },
    vows: {
      title: 'Two houses',
      prompt:
        name +
        ' brings a petition to join your families in a public alliance. “If we sign, the council will expect both of us to show up.”',
      years: 6,
      first: {
        label: 'Sign the alliance',
        text: 'Both families stand behind a joint seat on the district council. Your private evenings get shorter.',
        echo: 'A new generation of delegates gathers beneath your two family crests.',
        bond: 4,
        morale: -3,
        standing: 9,
        votes: 8,
      },
      second: {
        label: 'Keep your vows private',
        text: 'The council gets a polite refusal. The two of you get a night on the roof.',
        echo: 'You find the folded petition in a coat pocket, with a tiny star chart drawn on the back.',
        bond: 12,
        morale: 8,
        standing: 0,
        free: true,
      },
    },
    partner: {
      title: 'Two tickets home',
      prompt:
        name +
        ' holds up two standby passes. “My family wants to meet the person I keep talking about.”',
      years: 2,
      first: {
        label: 'Catch the last shuttle',
        text: 'You spend the night answering questions and learning a family card game.',
        echo: 'A deck arrives by courier. Your name is printed on the wild card.',
        bond: 14,
        morale: 8,
        standing: 3,
        price: 80,
      },
      second: {
        label: 'Meet over a holo call',
        text: 'The connection drops twice. You still learn everyone’s names.',
        echo: 'The old group call becomes an annual tradition.',
        bond: 4,
        morale: 3,
        standing: 1,
        free: true,
      },
    },
    rival: {
      title: 'An open channel',
      prompt: name + ' is stranded during a qualifying run. The finish beacon is already in sight.',
      years: 4,
      first: {
        label: 'Turn back and tow them',
        text: 'You both finish last. For once, your rival waits for you at the gate.',
        echo: 'An unfamiliar transponder clears a lane for you. You recognize the voice on the radio.',
        bond: 22,
        morale: 5,
        standing: 4,
      },
      second: {
        label: 'Call a tug and take first',
        text: 'You keep the medal. The rescue tug brings your rival home an hour later.',
        echo: 'Your old rival files a protest over the result. The footage has gone missing.',
        bond: -15,
        morale: 6,
        standing: -2,
        free: true,
      },
    },
    friends: {
      title: 'The first flight club',
      prompt:
        name +
        ' has built a tiny glider from a ration tin. There is space for two names on the hull.',
      years: 8,
      first: {
        label: 'Build a second glider together',
        text: 'You mark the hulls with matching stripes and swear to fly together one day.',
        echo: 'A parcel arrives with a battered glider inside. The matching stripes are still there.',
        bond: 16,
        morale: 8,
        standing: 3,
      },
      second: {
        label: 'Challenge them to a race',
        text: 'The first race ends in a tie. The argument lasts much longer.',
        echo: 'An old rival broadcasts a challenge on the same frequency you used as children.',
        bond: -9,
        morale: 5,
        standing: 0,
        free: true,
      },
    },
    reunion: {
      title: 'The empty place',
      prompt: name + ' sends a photo from a roadside canteen. Nobody sits in your old seat.',
      years: 3,
      first: {
        label: 'Make time for dinner',
        text: 'You order the usual. The cook remembers every detail, right down to the chipped bowl.',
        echo: 'The canteen closes. An old friend saves your place marker and sends it home.',
        bond: 10,
        morale: 8,
        standing: 2,
        calm: 6,
      },
      second: {
        label: 'Send the old playlist',
        text: 'By midnight the entire canteen is singing along.',
        echo: 'A scratchy recording of the last song reaches you across the sector.',
        bond: 3,
        morale: 3,
        standing: 0,
        free: true,
      },
    },
  } satisfies Record<string, Scene>;
}
type Kind = keyof ReturnType<typeof scenes>;
/** A lawful remote reply is not a shared physical visit. Preserve genuine
 * correspondence branches, but never award an event that happened elsewhere. */
function remoteChoice(kind:Kind,scene:Scene):Choice {
 const second=scene.second;
 if(['parent','partner','reunion','workshop'].includes(kind))return {...second,remote:true};
 if(kind==='contest')return {...second,remote:true,text:'You send a written refusal of the proposed settlement. No meeting took place.',echo:'The correspondence remains filed with the family estate.'};
 if(kind==='vows')return {...second,remote:true,text:'You decline the public alliance over a call and keep your own vows private.',echo:'The archived call still records your shared choice.'};
 if(kind==='child')return {...second,remote:true,label:'Discuss their plans over a call',text:'You explain the household ledger over the call, without pretending to share a workshop.',echo:'Your child sends an update about the plans you discussed.'};
 return {label:'Keep in touch over the HoloNet',text:'You send a friendly message and stay in touch from different worlds.',echo:'A later message recalls your correspondence.',bond:2,morale:3,standing:0,free:true,remote:true};
}
function remoteContactLock(s:Life,id:string):string{
 const local=s.relationships.filter(r=>r.id===id);
 if(local.length===1){
  const contact=local[0];
  return contact.currentPlanetId?physicalMeetingLock(s,contact):'Their current location is not recorded. Arrange a real meeting before visiting.';
 }
 const known=s.world?.people.filter(p=>p.id===id&&p.alive)??[];
 if(!local.length&&known.length===1&&known[0].port===s.currentPlanetId)return '';
 return 'Their current location is not recorded or is elsewhere. Arrange a real meeting before visiting.';
}

type Moment = { visit?: boolean; year: number; who: string; title: string; text: string };
type Thread = {
  kind: Kind;
  id: string;
  name: string;
  choice: Decision;
  due: number;
  settled: boolean;
  helped?: boolean;
  remote?: true;
};
export type Homecoming = {
  lastYear?: number;
  standing: number;
  workshop: boolean;
  flights: number;
  sealed?: string;
  dispute?: { sibling: string; share: number };
  threads: Thread[];
  album: Moment[];
};
export const home = (s: Life): Homecoming =>
  s.homecoming ?? { standing: 0, workshop: false, flights: 0, threads: [], album: [] };

export function readHome(h?: Homecoming): Homecoming | undefined {
  if (!h || !Array.isArray(h.threads) || !Array.isArray(h.album)) return;
  const int = Number.isSafeInteger,
    str = (x: unknown) => typeof x === 'string';
  if (!int(h.standing) || !int(h.flights) || (h.lastYear != null && !int(h.lastYear))) return;
  const valid = scenes('', '', 0);
  return {
    standing: bound(h.standing),
    flights: bound(h.flights),
    workshop: h.workshop === true,
    ...(str(h.sealed) && h.sealed ? { sealed: h.sealed } : {}),
    ...(h.lastYear != null ? { lastYear: h.lastYear } : {}),
    ...(h.dispute && str(h.dispute.sibling) && int(h.dispute.share) && h.dispute.share > 0
      ? { dispute: h.dispute }
      : {}),
    threads: h.threads
      .filter(
        (t) =>
          t &&
          Object.hasOwn(valid, t.kind) &&
          str(t.id) &&
          str(t.name) &&
          int(t.due) &&
          typeof t.settled === 'boolean' &&
          (t.choice === 'first' || t.choice === 'second'),
      )
      .slice(0, 120).map(t=>{const {remote,...rest}=t;return remote===true?{...rest,remote:true as const}:rest;}),
    album: h.album
      .filter((m) => m && int(m.year) && [m.who, m.title, m.text].every(str))
      .slice(0, 40),
  };
}
export function workshopPay(s: Life) {
  const h = s.homecoming;
  return h?.workshop ? 90 + Math.floor(h.standing / 10) * 10 : 0;
}

export type Invitation = Scene & { key: string; kind: Kind; person?: Contact; skill?: Skill };
export function invitations(s: Life): Invitation[] {
  if (!s.alive || s.prison || hasPendingMobility(s)) return [];
  const h = home(s);
  const list: Invitation[] = [];
  function add(kind: Kind, person?: Contact, r?: RelationshipRecord) {
    if (h.threads.some((t) => t.kind === kind && t.id === (person?.id ?? ''))) return;
    const dream = r && childDream(s, r);
    const scene = scenes(person?.name ?? '', dream?.ambition ?? '', h.dispute?.share ?? 0)[kind];
    const remote=person?remoteContactLock(s,person.id):'';
    list.push({
      ...scene,
      ...(remote?{prompt:person!.name+' is not confirmed to be on your current world. You can arrange real travel or stay in touch remotely.',first:{...scene.first,meetingLock:remote},second:remoteChoice(kind,scene)}:{}),
      key: kind + '/' + (person?.id ?? ''),
      kind,
      person,
      skill: kind === 'child' ? dream?.skill : undefined,
    });
  }
  if (s.age < 6) {
    add('cradle');
    return list;
  }
  for (const p of contacts(s)) {
    if (p.associate||s.relationships.filter(r=>r.id===p.id).length>1) continue;
    if (p.officer != null) {
      const member = s.militaryCombat?.squadmates?.find(m=>m.id===['sol','orin','renn'][p.officer!]);
      if (member && member.status!=='kia' && member.readyYear<=s.currentYear) add('reunion',p);
      continue;
    }
    const r = s.relationships.find((v) => v.id === p.id);
    const age = r?.age ?? s.world?.people.find((v) => v.id === p.id)?.age ?? s.age;
    if (h.dispute?.sibling === p.id && s.age >= 18) add('contest', p);
    else if (r && (r.isChild || /^(adopted )?child$/i.test(r.role))) {
      if (age >= 18 && !h.workshop) add('workshop', p);
      else if (age >= 6 && age < 18) add('child', p, r);
    } else if (r && isLivingSpouseRelationship(r) && s.age >= 18 && age >= 18) add('vows', p);
    else if (r?.role === 'Partner' && s.age >= 18 && age >= 18) add('partner', p);
    else if (p.group === 0) add('parent', p);
    else if (p.group === 3 || p.bond < 30) add('rival', p);
    else if (s.age < 18 && age < 18) add('friends', p);
    else add('reunion', p);
  }
  const archive =
    h.sealed && !h.threads.some((t) => t.kind === 'recording') ? 'secret' : 'recording';
  if (!h.threads.some((t) => t.kind === 'secret')) add(archive);
  const priority = (v: Invitation) =>
    [
      'contest',
      'secret',
      'child',
      'friends',
      'vows',
      'workshop',
      'partner',
      'parent',
      'recording',
      'rival',
      'reunion',
    ].indexOf(v.kind);
  return list.sort((a, b) => priority(a) - priority(b));
}
export function lockReason(s: Life, c: Choice) {
  if(c.meetingLock)return c.meetingLock;
  if (lifeDecisionBusy(s)||mailLocked(s, 0)) return 'Resolve the current alert or voyage first';
  if (s.homecoming?.lastYear === s.currentYear) return 'One visit per year';
  if (c.price && s.credits < c.price) return 'Not enough credits';
  if (!c.free && !s.sandboxRules?.unlimitedActions && s.actionsRemaining < 1)
    return 'No actions left';
  return '';
}
export function remember(s: Life, title: string, text: string, visit = false): Life {
  const h = home(s);
  const moment = { visit, year: s.currentYear, who: s.name, title, text };
  const entry = {
    id: makeUniqueChronicleId('home', s.currentYear, s.chronicle, s.age),
    year: s.currentYear,
    age: s.age,
    title,
    body: text,
    type: 'life' as const,
  };
  return {
    ...s,
    homecoming: { ...h, album: [moment, ...h.album].slice(0, 40) },
    chronicle: prependChronicle(entry, s.chronicle),
  };
}

export function visitHome(s: Life, key: string, decision: Decision): Life {
  const invite = invitations(s).find((v) => v.key === key);
  if (!invite || (decision !== 'first' && decision !== 'second')) return s;
  const c = invite[decision];
  if (lockReason(s, c)) return s;
  const { person, kind, years, title, skill } = invite;
  const old = home(s);
  const h: Homecoming = {
    ...old,
    lastYear: s.currentYear,
    standing: bound(old.standing + c.standing),
    threads: [
      {
        kind,
        id: person?.id ?? '',
        name: person?.name ?? '',
        choice: decision,
        due: s.currentYear + years,
        settled: false,
        ...(c.remote?{remote:true as const}:{}),
      },
      ...old.threads,
    ].slice(0, 120),
  };
  let next: Life = person
    ? adjustContact(s, person, c.bond, c.morale)
    : { ...s, stats: { ...s.stats, morale: bound(s.stats.morale + c.morale) } };
  next = {
    ...next,
    homecoming: h,
    credits: s.credits - (c.price ?? 0),
    actionsRemaining: s.actionsRemaining - Number(!c.free && !s.sandboxRules?.unlimitedActions),
  };
  if (next.deepLife && c.calm)
    next.deepLife = { ...next.deepLife, stress: bound(next.deepLife.stress - c.calm) };
  if (next.world && c.votes)
    next.world = { ...next.world, votes: bound(next.world.votes + c.votes) };
  if (kind === 'contest') {
    delete h.dispute;
    const world = next.world;
    const pulse = world?.pulse;
    const sibling = next.relationships.find((r) => r.id === person?.id);
    if (world && pulse && sibling && c.price) {
      const id = 'rel:' + sibling.id;
      const profile = pulse.profiles[id] ?? {
        career: childDream(s, sibling).career,
        rank: 0,
        savings: 0,
      };
      next.world = {
        ...world,
        pulse: {
          ...pulse,
          profiles: { ...pulse.profiles, [id]: { ...profile, savings: profile.savings + c.price } },
        },
      };
    }
  }
  if (kind === 'secret' && decision === 'first') {
    const surname = s.dynastyName || s.name.split(' ').at(-1);
    const cousin = {
      id: 'cousin_' + s.id,
      name: ['Iri', 'Tem', 'Roe', 'Naia'][hash(simulationIdentityKey(s)) % 4] + ' ' + surname,
      species: s.speciesName,
      speciesId: s.speciesId,
      age: s.age + 4,
      role: 'Cousin',
      affinity: 62,
      alive: true,
      loreBio: 'You found each other through a missing minute in the family flight recorder.',
    };
    next.relationships = [...next.relationships, cousin];
  }
  if (kind === 'workshop' && decision === 'first') h.workshop = true;
  if (kind === 'recording' || kind === 'secret') {
    h.flights = bound(h.flights + 1);
    if (kind === 'recording' && decision === 'second') h.sealed = s.name;
    else delete h.sealed;
  }
  if (kind === 'child' && skill) {
    const stat = decision === 'first' ? skill : 'charisma';
    next.relationships = next.relationships.map((r) =>
      r.id !== person?.id
        ? r
        : {
            ...r,
            mentorStatBonuses: {
              ...r.mentorStatBonuses,
              [stat]: (r.mentorStatBonuses?.[stat] ?? 0) + (decision === 'first' ? 5 : 2),
            },
          },
    );
  }
  return remember(next, person ? title + ' · ' + person.name : title, c.text, !c.remote);
}

export function advanceHome(s: Life): Life {
  const h = s.homecoming;
  if (!h || !s.alive || hasPendingMobility(s)) return s;
  const ready = h.threads.filter((t) => !t.settled && t.due <= s.currentYear);
  if (!ready.length) return s;
  let next: Life = {
    ...s,
    homecoming: {
      ...h,
      threads: h.threads.map((t) => (ready.includes(t) ? { ...t, settled: true } : t)),
    },
  };
  for (const t of ready) {
    const scene = scenes(t.name, '', 0)[t.kind],
      c = t.remote||t.id&&remoteContactLock(next,t.id)?remoteChoice(t.kind,scene):scene[t.choice];
    const person = t.id ? contacts(next).find((p) => p.id === t.id) : undefined;
    const apart =
      (t.id && !person) ||
      (t.kind === 'vows' &&
        !next.relationships.some((r) => r.id === t.id && isLivingSpouseRelationship(r)));
    const delta = c.bond < 0 ? -3 : 4;
    if (!apart) {
      next = person
        ? adjustContact(next, person, delta, delta)
        : { ...next, stats: { ...next.stats, morale: bound(next.stats.morale + 4) } };
    }
    const text = apart
      ? 'You replay the last recording of that day. Only your part of the story is left to tell.'
      : c.echo + (delta < 0 ? ' −3 morale.' : ' +4 morale.');
    next = remember(
      next,
      scene.title + ' · ' + (t.name ? t.name + ' · ' : '') + scene.years + ' years later',
      text,
    );
  }
  return next;
}

// A good visit can unlock one shared day of care after its follow-up.
export function supportFrom(s: Life) {
  if (lifeDecisionBusy(s)||mailLocked(s) || s.deepLife?.lastWellnessYear === s.currentYear) return;
  if (
    s.stats.morale >= 95 &&
    (s.deepLife?.stress ?? 0) < 10 &&
    (s.stats.health >= 95 || s.activeInjury)
  )
    return;
  const people = contacts(s);
  for (const t of home(s).threads) {
    if (!t.id || t.helped || !t.settled || t.choice !== 'first' || t.remote || remoteContactLock(s,t.id)) continue;
    const p = people.find((v) => v.id === t.id && v.bond >= 70);
    if (
      p &&
      (t.kind !== 'vows' ||
        s.relationships.some((r) => r.id === t.id && isLivingSpouseRelationship(r)))
    )
      return { p, t };
  }
}
export function takeSupport(s: Life, id: string): Life {
  const offer = supportFrom(s);
  if (!offer || offer.p.id !== id) return s;
  const h = home(s),
    dl = ensureDeepLifeState(s);
  const next = adjustContact(s, offer.p, 3, 8);
  const stress = bound(dl.stress - 15);
  const extra = s.activeInjury ? 0 : 6;
  const restored = syncDeepLifeMilestones({
    ...next,
    stats: { ...next.stats, health: bound(s.stats.health + extra) },
    homecoming: {
      ...h,
      threads: h.threads.map((t) => (t === offer.t ? { ...t, helped: true } : t)),
    },
    deepLife: {
      ...dl,
      stress,
      traumaNote: stress <= 25 ? null : dl.traumaNote,
      lastWellnessYear: s.currentYear,
    },
  });
  return remember(
    restored,
    'A day off with ' + offer.p.name,
    'You put the comlink away and let someone else take care of you. Stress −15 · morale +8.' +
      (extra ? ' Health +6.' : ' Your injury still needs med-bay treatment.'),
  );
}

export function inheritHome(parent: Life, heir: Life, dispute?: Homecoming['dispute']): Life {
  if (!parent.homecoming && !dispute) return heir;
  const { standing, workshop, flights, sealed, album } = home(parent);
  const h: Homecoming = {
    standing,
    workshop,
    flights,
    album,
    threads: [],
    ...(sealed ? { sealed } : {}),
    ...(dispute ? { dispute } : {}),
  };
  const out = { ...heir, homecoming: h };
  const message = [
    sealed && 'A sealed flight recorder from ' + sealed + ' is waiting.',
    dispute && 'A sibling has challenged the bequest. Hear their claim at age 18.',
    workshop && 'The family workshop pays ' + workshopPay(out) + ' cr a year.',
  ]
    .filter(Boolean)
    .join(' ');
  return message ? remember(out, 'A family inheritance', message) : out;
}
