import { canVisit } from '../closeTies';
import { historyFor } from '../sharedLife';
import type { CharacterState as Life } from '../types';
import { paths, type Inheritance, type Thread } from './record';

export type Effect = {
  credits?: number; affinity?: number; morale?: number; intellect?: number;
  merit?: number; standing?: number; heat?: number; reference?: boolean;
};
type Option = { label: string; outcome: string; effect: Effect };
export type Scene = { text: string; share: Option; keep: Option };
function option(label: string, outcome: string, effect: Effect): Option {
  return { label, outcome, effect };
}
function scene(text: string, share: Option, keep: Option): Scene {
  return { text, share, keep };
}

export function witness(s: Life, t: Thread) {
  if (!['club','gift','argument','trust','career'].includes(t.source)) return;
  return s.relationships.find(r => r.id === t.ref && canVisit(r) && !historyFor(s,r).estranged);
}

export function sceneFor(s: Life, t: Thread): Scene {
  const person = witness(s,t);
  const bond = (affinity: number): Effect => person ? { affinity } : { morale: 3 };
  const work = (merit: number): Effect => s.currentJobId ? { merit } : { intellect: 3 };
  const first = !t.first;
  const shared = t.first?.route === 'share';
  switch (t.source) {
    case 'club':
      if (first) return scene((person ? person.name + ' saved' : 'The school kept') +
        ' the position from your winning game. A teacher has turned it into a puzzle about getting six families off a sinking platform.',
        option('Teach the sacrifice', 'A quiet student spotted a seventh family you could save. The class signed the board.', { ...bond(6), intellect: 2 }),
        option('Enter the solo tournament', 'You took home a small purse. Nobody else ever saw the last move.', { credits: 180 }));
      return shared ? scene('The quiet student now runs evacuation drills. An interview panel wants to know who taught the class to count the missing family.',
        option('Run the drill together', 'You cleared the platform with a minute left. Your partner sent the recording to the hiring register.', { reference: true, ...bond(5) }),
        option('Release the drill to every port', 'The lesson went out without a byline. Port crews painted a seventh seat on the shuttles.', { standing: 9 }))
        : scene('The tournament has a sponsor now. Your old strategy appears in a betting terminal, complete with your initials.',
          option('Teach players how to beat it', 'The terminal went dark before midnight. The school posted your solution on its doors.', { standing: 5, intellect: 2 }),
          option('License the next puzzle', 'A payment arrived with a non-disclosure agreement.', { credits: 950, heat: 3 }));
    case 'gift':
      if (first) return scene((person ? person.name + ' found' : 'An old repair slip mentions') +
        ' a frequency etched inside the gift. At dusk it carries a roll call of ships that never came home.',
        option('Read the names on air', 'A dozen porch lights answered your first broadcast.', { ...bond(7), standing: 3 }),
        option('Record it privately', 'You caught a second voice between the names. It was reading coordinates.', { intellect: 3 }));
      return shared ? scene('The families want a permanent station. They kept the first recording, even the long pause when you lost your place.',
        option('Give the families the microphone', 'Each family now reads one name. Nobody has to get through the list alone.', { ...bond(8), standing: 7 }),
        option('Take the evening shift', 'You earned your first broadcast fee and learnt to leave space between the names.', { credits: 520, morale: 3 }))
        : scene('The coordinates lead to a courier cache. The last delivery is a stack of unopened birthday cards.',
          option('Deliver every card', 'One recipient had waited twenty birthdays for that handwriting.', { standing: 8, ...bond(4) }),
          option('Claim the salvage fee', 'The postal service bought your map and took over the search.', { credits: 700 }));
    case 'argument':
      if (first) return scene('An open recorder caught the silence after the argument with ' + t.subject + '. ' +
        (person ? 'You could ask what they heard.' : 'There is no open channel between you. The recording is yours to deal with.'),
        option(person ? 'Listen together' : 'Write an unsent apology', person ? 'You each remembered a different last word. Both of you stayed until the end.' :
          'You stopped trying to win the argument halfway down the page.', bond(9)),
        option('Erase the file', 'You deleted the only copy. The room sounded larger afterwards.', { morale: 5 }));
      if (shared && person && person.affinity >= 50) return scene(person.name + ' pulls up a chair. “You let me finish that day. Will you sit beside me at a mediation hearing?”',
        option('Speak together', 'Two households agreed to split the cost of repairs. Your names sit together on the agreement.', { affinity: 8, standing: 6 }),
        option('Stay in the gallery', 'They spoke alone and looked up to find you there.', { affinity: 5, morale: 4 }));
      return scene((shared ? 'You still remember both sides of the argument.' : 'There is no recording to check.') +
        ' A mediator asks how to keep a disagreement from splitting a family.',
        option('Share what you got wrong', 'Your account became the first page of a pocket guide for families.', { standing: 5, morale: 2 }),
        option('Keep the story at home', 'You wrote a rule for your own table. Everyone gets to finish.', { morale: 6 }));
    case 'trust':
      if (first) return scene(t.variant ? 'A flight instructor has a recording of the landing. You can still protect the pilot’s name.' :
        'The pilot’s name is still on the landing reel. A training school wants to sell copies of it.',
        option('Insist on an anonymous cut', 'The class studied the instruments instead of the face at the controls.', { ...bond(t.variant ? 6 : 10), standing: 3 }),
        option('Sell the uncut commentary', 'The school paid for your narration. The pilot’s name stayed in the credits.', { credits: 800, ...(person ? { affinity: -10 } : { heat: 3 }) }));
      return scene(shared ? 'The anonymous reel has trained a generation of pilots. A new safety board wants your help writing its privacy rules.' :
        'The uncut reel is evidence at a privacy hearing. The first question is who got paid.',
        option('Put the pilot’s rights first', shared ? 'Every trainee can now withdraw a recording.' : 'You gave evidence and accepted your part in the release.',
          shared ? { standing: 10, ...work(6) } : { heat: -4, ...bond(6) }),
        option('Leave the board to decide', 'The decision arrived by post. You put it away with the old flight notes.', shared ? { morale: 4 } : { heat: 4, standing: -3 }));
    case 'home': {
      const held = s.realEstate?.properties.some(p => p.id === t.ref);
      if (first) return scene((held ? 'The landing outside ' : 'The new occupants at ') + t.subject +
        (held ? ' is crowded with stranded travellers.' : ' found your number on the emergency list.') +
        ' A power cut has closed the port overnight.',
        option(held ? 'Open the spare room' : 'Coordinate nearby hosts', 'The last traveller left a brass key for the next person caught outside.', { standing: 5, morale: 2 }),
        option('Arrange paid transport', 'A shuttle operator paid a finder’s fee for the full cabin.', { credits: 300 }));
      return shared ? scene('The travellers formed a housing cooperative. ' + (held && t.variant ?
        'They want your place as their first permanent refuge.' : 'They need someone who knows the old building.'),
        option('Sign the housing petition', 'The council reserved beds for stranded passengers on every night shift.', { standing: 10, heat: 2 }),
        option(held && t.variant ? 'Lease meeting space' : 'Consult on the floor plan', 'The first meeting ended with a vote to pay you for the work.', { credits: held && t.variant ? 1200 : 450 }))
        : scene('The shuttle operator now has a monopoly. Neighbours have brought your old booking receipt to the fare hearing.',
          option('Disclose the commission', 'The fare cap passed by one vote. Your old commission went on the public record.', { standing: 6, heat: 2 }),
          option('Renew the arrangement', 'Your account received a second payment. The neighbours saw the invoice.', { credits: 850, standing: -6 }));
    }
    case 'career':
      if (first) return scene('A copy of your old work report turns up with ' + t.subject + ' in the margin. ' +
        (t.variant ? 'The review panel suspects you took someone else’s credit.' : 'A junior colleague wants to know who did the work.'),
        option('Name every contributor', 'The revised report ran to three pages of names.', { ...bond(8), standing: t.variant ? 2 : 5 }),
        option('Defend the original report', 'You kept the byline. A reviewer circled the empty space below it.', { ...work(7), heat: t.variant ? 6 : 2 }));
      return scene(shared ? 'The junior colleague built a hiring panel around your list. The first vacancy is for a mentor.' :
        'A former colleague has challenged your byline. A sealed payroll ledger could settle the dispute.',
        option(shared ? 'Mentor the new hires' : 'Release the ledger', shared ? 'The new recruits signed each other’s first reports.' : 'The corrected ledger cost you a little pride.', { ...work(shared ? 12 : 4), standing: 5 }),
        option(shared ? 'Take a consulting fee' : 'Settle in private', shared ? 'The panel paid for one afternoon of interviews.' : 'The complaint closed without a finding.',
          shared ? { credits: 900 } : { standing: -3, heat: -5 }));
    case 'command':
      if (first) return scene('A recovery team isolated ' + t.subject + ' on channel nine. ' +
        (t.variant ? 'Behind the victory call, a civilian voice is asking for directions.' : 'The squad’s last order is missing from the official account.'),
        option('Release the whole transmission', 'A room full of families heard the unedited minutes of the operation.', { standing: 6, heat: 3 }),
        option('File a sealed service report', 'The debrief stayed inside the service archive.', work(8)));
      return scene(shared ? 'A rescue academy uses the transmission to teach its recruits. One trainee recognises the voice behind the static.' :
        'The seal on the service report has expired. A family is waiting outside the records office.',
        option('Open a civilian inquiry', 'The report now lists the people on the ground alongside the unit.', { standing: shared ? 12 : 6, heat: 2 }),
        option('Record a private tribute', 'You read the names slowly, leaving a breath for the ones you never knew.', { morale: 6, ...work(5) }));
    case 'dispatch':
      if (first) return scene(t.variant ? 'The favour you did for ' + t.subject + ' left a trail of signatures. A port inspector wants the original.' :
        'The broken agreement with ' + t.subject + ' has surfaced at customs. Someone kept a second manifest.',
        option('Publish the shipping log', 'The signatures became public. Three dockers were cleared.', { standing: 7, heat: t.variant ? 1 : 5 }),
        option('Broker a quiet settlement', 'The original disappeared into a bonded vault.', { credits: 480, standing: -3 }));
      return scene(shared ? 'Dockers have won a seat at the negotiating table. They want you to introduce their first motion.' :
        'The bonded vault has opened. An auditor offers immunity in exchange for testimony.',
        option('Testify under your own name', 'Your name appears in the permanent record of the vote.', { standing: shared ? 10 : 4, heat: -4 }),
        option('Work through a proxy', 'A broker delivered the votes and split the fee.', { credits: 1000, heat: 5 }));
    case 'era':
      // Older saves may contain this pre-source historical story. Keep its
      // recorded personal memory, but never infer a changed border, displaced
      // family, residency permit, publisher payment or public authority.
      return scene(first?'Your journal recalls an earlier decision about '+(t.subject??'an era transition')+'. What actually changed in your own life?':'Your earlier note records a remembered historical choice. You can preserve it without claiming any public effect.',
        option('Keep a factual account','You kept the recorded personal choice separate from claims about the wider galaxy.',{}),
        option('Leave the note private','You chose not to add an account of anyone else’s experience.',{}));
    case 'event':
      if (first) return scene('A reporter opens a file marked “' + t.subject + '”. ' +
        (t.variant ? 'Someone else took the blame. A witness wants the record corrected.' : 'The witness who made it into the report was never named.'),
        option('Give a sworn account', 'You spent the afternoon reconstructing a minute of your life.', { standing: 6, heat: t.variant ? 4 : 1 }),
        option('Protect the source', 'The reporter left a blank line where a name should have been.', { morale: 4 }));
      return scene(shared ? 'Your sworn account has become a public exhibit. A visitor has pencilled a correction in the margin.' :
        'The reporter is retiring. The last sealed page of the interview is yours to keep.',
        option('Add the missing context', 'The archive now holds two accounts side by side.', { standing: shared ? 9 : 5, ...work(4) }),
        option('Keep a private copy', 'You wrote down the part you want your family to remember.', { morale: 5, heat: -3 }));
  }
}

export function familyScene(h: Inheritance): Scene {
  if(h.source==='era')return scene(h.parent+' left a recorded historical memory: “'+h.ending.outcome+'” It describes their personal life, not your own office or property.',
    option('Keep their account','You preserved your predecessor’s recorded experience without adopting their authority or claiming an asset.',{}),
    option('Continue your own life','You left the old memory unchanged.',{}));
  const open = h.ending.route === 'share';
  return scene(h.parent + ' left you ' + paths[h.source].heirloom + '. Inside the wrapping is a note. “' +
    h.ending.outcome + '” ' + (open ? 'The district archive wants to display it beside your family name.' :
      'A collector has tracked it down. This is the only copy outside the family.'),
    option(open ? 'Add my own account' : 'Give it to the public archive',
      'The curator put your words beside your parent’s. Visitors can read how the story changed.',
      { standing: open ? 10 : 6, intellect: 2 }),
    option(open ? 'Bring it home' : 'Accept the collector’s offer',
      open ? 'You cleared a shelf at home for the things that still belong to you.' : 'You kept the note. The object went to a distant collection.',
      open ? { morale: 7 } : { credits: 1200, standing: -3 }));
}
