import { recordPersonInteraction } from './people/personality';
import { applyCircleMailChoice } from './people/network';
import { beginThread } from './turningPoints/record';
import { prependChronicle } from './chronicle/entries';
import { birthdayStory } from './birthdayStories';
import { makeUniqueChronicleId } from './chronicleIds';
import { canVisit, socialLock } from './closeTies';
import { applyScaledStatMods } from './statGrowth';
import type { CharacterState, ChronicleEntry, RelationshipRecord, GameCatalog } from './types';

import { enabled, historyFor, isPartner, isFormer, queue, remember, temperament, topics, type Topic, type Message } from './sharedLife';
import { getJobById } from './catalogIndex';
import { classifyMilitaryCareer } from './military/rules';
type Option = {
  label: string;
  effect?: string;
  merit?: number;
  heat?: number;
  trust?: boolean;
  estranged?: boolean;
  tuition?: boolean;
  friendship?: 'close' | 'strained';
  outcome: string;
  affinity?: number;
  morale?: number;
  intellect?: number;
  charisma?: number;
};

type Story = { title: string; text: string; options: Option[]; context?: string };
const stories: Record<'compliment' | 'deep_talk' | 'argue' | 'gift', Story> = {
  compliment: {
    title: 'The voice on the radio',
    text: '“That kind thing you said about me? I wrote it down. I read it before my first shift on the neighbourhood radio. Want to come on the air with me?”',
    options: [
      { label: 'Co-host the midnight hour', charisma: 3, outcome: 'You froze until a caller asked for directions to the moon. The two of you laughed through the next three calls.' },
      { label: 'Listen from home', affinity: 5, outcome: 'You sent a little burst of applause after every segment. The last song was dedicated to you.' },
    ],
  },
  deep_talk: {
    title: 'Two cups of caf',
    text: '“After our long talk I found a recording I made at your age. I was so sure I’d be a pilot. Want to hear it?”',
    options: [
      { label: 'Play it together', affinity: 6, outcome: 'A young voice listed every ship in the port by engine sound. You recognised the laugh before you recognised the voice.' },
      { label: 'Record my own plans', intellect: 3, outcome: 'You recorded three futures you could imagine and one you barely dared to say aloud. The two recordings now share a case.' },
    ],
  },
  argue: {
    title: 'An unsent transmission',
    text: '“I’ve erased this message six times. I talked over you when we fought. I’m sorry. Can we try again?”',
    options: [
      { label: 'Apologise for my part', estranged: false, affinity: 10, outcome: 'You both made it through a sentence without interrupting. Then another. Dinner went cold.' },
      { label: 'Set a boundary', estranged: false, charisma: 3, outcome: 'You agreed either of you could end a call if voices rose. The next call began with a quiet knock on the receiver.' },
      { label: 'Cut contact', estranged: true, affinity: -10, effect: '−10 affinity · Pause mail until a deep talk', outcome: 'You asked for quiet. A single acknowledgement blinked back. A deep talk can reopen the channel.' },
    ],
  },
  gift: {
    title: 'A tiny hidden latch',
    text: '“That keepsake you gave me has a compartment inside! There’s room for one tiny holoframe. What should we put in it?”',
    options: [
      { label: 'Take a photo together', affinity: 7, outcome: 'The timer went off while you were both reaching for the camera. You kept the blurry one.' },
      { label: 'Draw a map of home', intellect: 3, outcome: 'You sketched the alleys the nav charts missed. Your friend marked the best place to watch freighters land.' },
    ],
  },
};

function storyFor(s: CharacterState, person: RelationshipRecord, topic: Topic, m: Message,
                  other?: RelationshipRecord, catalog?: GameCatalog): Story | undefined {
  const h = historyFor(s, person);
  const trait = temperament(person);
  const name = person.name;
  switch (topic) {
    case 'argue':
    case 'gift':
    case 'compliment':
    case 'deep_talk': return stories[topic];
    case 'checkIn': return {
      title: 'Still on the line',
      text: '“You were the last one to hang up after the family call. Did you have something else to say?”',
      options: [
        { label: 'Tell them what I left out', affinity: 7, outcome: 'Without the others listening, you finally got past “fine”.' },
        { label: 'Ask how they’re doing', morale: 4, outcome: 'They turned the camera around. You spent an hour watching their seedlings unfold.' },
      ],
    };
    case 'invitation': return {
      title: 'Two seats on the roof',
      text: {
        Outgoing: '“We’re watching the meteor shower from the roof. I told everyone you know the constellations. Come prove me right?”',
        Practical: '“I fixed the old telescope. I need someone to hold it steady while I set the focus. Are you free?”',
        Reserved: '“I found a place above the port where the lights go out at midnight. Just the two of us and the sky?”',
      }[trait],
      options: [
        { label: 'Bring a blanket', affinity: 8, outcome: 'You stayed until the last streak of light faded. You named one of the stars after a terrible teacher.' },
        { label: 'Watch from home on a call', intellect: 3, outcome: 'You compared the sky from two windows and worked out how far apart you were.' },
      ],
    };
    case 'confidence': return {
      title: 'Keep this between us',
      text: '“That night flight everyone keeps talking about? I was the one who landed the trainer. My hands are still shaking. Please don’t tell the class.”',
      options: [
        { label: 'Keep the secret', trust: true, affinity: 8, effect: 'Keep their trust', outcome: 'You let the rumours die. Months later, they asked you to sit beside them in the simulator.' },
        { label: 'Tell the class who saved them', trust: false, affinity: -18, charisma: 3, effect: '−18 affinity · Gain charisma and break their trust', outcome: 'Everyone cheered. Across the room, your friend folded a paper glider into smaller and smaller squares.' },
      ],
    };
    case 'reference': return {
      title: 'The academy asks for a witness',
      context: 'Age ' + m.age + ' · You ' + (h.trusted ? 'kept the landing secret.' : 'told the class about the landing.'),
      text: h.trusted
        ? '“The bursary committee asked who they could trust with a flight recorder. I gave them your name.”'
        : '“I know you wanted them to cheer for me. But I asked you to keep one thing quiet. I can’t sign your reference.”',
      options: h.trusted ? [
        { label: 'File the recommendation', tuition: true, effect: 'Up to 500 cr off your next paid education program', outcome: 'The academy accepted the letter. Your next paid program costs up to 500 credits less.' },
        { label: 'Pass the bursary on', affinity: 9, outcome: 'A cadet who had already packed to leave got to stay.' },
      ] : [
        { label: 'Apologise without asking again', affinity: 8, outcome: 'They kept the application unsigned. They did keep your apology.' },
        { label: 'Write my own account', intellect: 4, outcome: 'You submitted the report under your own name and left theirs out this time.' },
      ],
    };
    case 'evacuation': {
      const military = catalog && classifyMilitaryCareer(getJobById(catalog, s.currentJobId));
      const risk = s.currentJobId ? Math.min(10, Math.max(0, s.promotionMerit ?? 0)) : 0;
      return {
        title: 'One name on the manifest',
        context: 'Age ' + h.mail.confidence?.answered + ' · ' + (h.trusted ? 'You kept a promise to ' : 'You broke a promise to ') + name + '.',
        text: (military ? 'Your orders are to seal the hangar.' : 'The last evacuation shuttle is sealing its doors.') +
          ' You spot ' + name + ' helping a family on the wrong side of the gate. ' +
          (h.trusted ? 'A familiar hand signal points to a service hatch.' : 'They see you, hesitate and turn back to the children.'),
        options: [
          ...(h.trusted ? [{ label: 'Follow the old flight signal', affinity: 12, effect: 'Open the service hatch without a penalty', outcome: 'Two taps and a pause. You still remember the signal. Everyone boards before the doors close.' }] : []),
          { label: military ? 'Countermand the launch' : 'Hold the shuttle', affinity: 15, merit: -risk, heat: 5,
            effect: (risk ? '−' + risk + ' promotion merit · ' : '') + '+5 heat',
            outcome: 'You put your name on the delay order. The family boards together. An investigator is waiting at arrivals.' },
          { label: 'Send the coordinates to relief crews', intellect: 3, affinity: -4, effect: '−4 affinity · Practise navigation', outcome: 'Their rescue beacon blinks through the night. By morning, a relief crew confirms pickup. You never get a personal reply.' },
        ],
      };
    }
    case 'job': return {
      title: 'Your first shift',
      text: '“' + m.detail + '! ' + (trait === 'Practical' ? 'Do you know how to negotiate your hours?' :
        trait === 'Reserved' ? 'I wasn’t sure when it was safe to call.' : 'I’ve told half the neighbourhood.') + ' What was it like?”',
      options: [
        { label: 'Share the hard part', affinity: 8, outcome: 'You admitted how often you felt lost. They told you about getting fired from their first job.' },
        { label: 'Practise asking for help', charisma: 4, outcome: 'By the fifth rehearsal you could ask a question without apologising first.' },
      ],
    };
    case 'home': return {
      title: 'A box from home',
      text: '“I saw the address for ' + m.detail + '. I found the little height marks from the kitchen door. Should I send the frame?”',
      options: [
        { label: 'Hang it by my door', affinity: 7, outcome: 'The old frame was too short. You set it beside the new one and added a line for today.' },
        { label: 'Ask for the family recipes instead', morale: 5, outcome: 'You made the first one together over a call. Neither of you measured anything.' },
      ],
    };
    case 'birthday': return birthdayStory(m.age, s.name, m.detail);
    case 'anniversary': return isPartner(person) ? {
      title: 'Our day',
      text: '“I kept a ticket from our first year together. Want to go back to the port or start a new tradition?”',
      options: [
        { label: 'Retrace our first year', affinity: 9, outcome: 'The café was gone. You found the same view one deck up and held hands until the lights came on.' },
        { label: 'Record a message for our future selves', morale: 6, outcome: 'You each recorded one hope for the next year. Both began with the same three words.' },
      ],
    } : undefined;
    case 'circle': return other && canVisit(other) && !historyFor(s,other).estranged ? {
      title: 'Two names, one credit',
      text: '“' + other.name + ' and I finished our film. The festival only lets us credit one director. I shot it, but they saved it in the edit. What do I put?”',
      options: [
        { label: 'Submit under a shared name', friendship: 'close', affinity: 5, effect: 'Both friends gain 5 affinity', outcome: name + ' and ' + other.name + ' split the prize and bought a second camera.' },
        { label: 'Back the camera operator', friendship: 'strained', affinity: 9, effect: name + ' +9 · ' + other.name + ' −6 affinity', outcome: other.name + ' walked out before the credits. ' + name + ' finished the next film alone.' },
      ],
    } : undefined;
    case 'former': return isFormer(person) ? {
      title: 'A familiar name in the news',
      text: name + ' is now a ' + m.detail?.toLowerCase() + '. An old photograph of you together turns up in a profile. The editor asks for your permission.',
      options: [
        { label: 'Allow the photo', affinity: 4, outcome: 'The caption gives you both your own names. It says nothing about why you parted.' },
        { label: 'Keep that memory private', morale: 4, outcome: 'The editor used a solo portrait. You put your copy back in the drawer.' },
      ],
    } : undefined;
  }
}

export function personalMail(s: CharacterState, catalog?: GameCatalog) {
  if (!enabled(s) || s.prison) return [];
  return s.relationships.filter(canVisit).flatMap(person => {
    const h = historyFor(s,person);
    if (h.estranged) return [];
    return topics.flatMap(topic => {
      const m = h.mail[topic];
      if (!m || m.answered != null || m.due > s.age) return [];
      const other = topic === 'circle' ? s.relationships.find(r => r.id === h.friendId && r !== person) : undefined;
      const story = storyFor(s,person,topic,m,other,catalog);
      if (!story) return [];
      return [{ person, other, age: m.age, due: m.due, topic,
        key: JSON.stringify([s.id,person.id,topic,m.age]), ...story }];
    });
  }).sort((a,b) => a.due - b.due);
}

export function answerPersonalMail(s: CharacterState, key: string, index: number, catalog?: GameCatalog) {
  const letter = personalMail(s,catalog).find(item => item.key === key);
  const choice = Number.isInteger(index) && letter?.options[index];
  if (!letter || !choice || socialLock(s)) return;
  const { person, topic, title, other } = letter;
  const { stats, statProgress, annualStatGains } = applyScaledStatMods(s, {
    morale: choice.morale, intellect: choice.intellect, charisma: choice.charisma,
  });
  const entry: ChronicleEntry = {
    id: makeUniqueChronicleId('personalMail', s.currentYear, s.chronicle, s.age),
    age: s.age, year: s.currentYear, type: 'life', title: person.name + ' · ' + title,
    body: choice.label + ' — ' + choice.outcome,
  };
  const old = historyFor(s,person);
  let h = { ...old, mail: { ...old.mail, [topic]: { ...old.mail[topic], answered: s.age, ...(topic==='argue'&&(index===0||index===1||index===2)?{argumentChoice:index as 0|1|2}:{}) } } };
  if (topic === 'confidence') h = queue({ ...h, trusted: choice.trust }, 'reference', s.age, s.age + 3);
  if (topic === 'reference') h = queue({ ...h, tuition: choice.tuition }, 'evacuation', s.age, s.age + 8);
  if (topic === 'argue') h.estranged = choice.estranged;
  if (choice.friendship) h.friendship = choice.friendship;
  const bond = (r: RelationshipRecord, delta: number) => Math.min(100, Math.max(0, r.affinity + delta));
  const state: CharacterState = {
    ...s, stats, statProgress, annualStatGains, chronicle: prependChronicle(entry, s.chronicle),
    ...(choice.merit ? { promotionMerit: Math.max(0, (s.promotionMerit ?? 0) + choice.merit) } : {}),
    ...(choice.heat ? { galactic_heat: Math.min(100, (s.galactic_heat ?? 0) + choice.heat) } : {}),
    relationships: s.relationships.map(r => {
      if (r === person) return remember(s, recordPersonInteraction(s,{ ...r, affinity: bond(r,choice.affinity ?? 0), sharedLife: h },topic==='confidence'?(choice.trust?'confidence':'breach'):topic==='argue'?(choice.estranged?'boundary':'repair'):'listen',entry.body),entry.body);
      if (r === other && choice.friendship) return remember(s, { ...r,
        affinity: bond(r,choice.friendship === 'close' ? 5 : -6),
        sharedLife: { ...historyFor(s,r), friendship: choice.friendship },
      }, entry.body);
      return r;
    }),
  };
  const linked=choice.friendship&&other?applyCircleMailChoice(state,person,other,choice.friendship):state;
  return { state: topic === 'confidence' ? beginThread(linked, 'trust',
    person.name + ' asked you to keep a secret. You chose “' + choice.label + '”.',
    { subject: person.name, ref: person.id, variant: choice.trust }) : linked, message: choice.outcome };
}
