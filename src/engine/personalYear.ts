import { prependChronicle } from './chronicle/entries';
import { isBirthdayMilestone } from './birthdayStories';
import { makeUniqueChronicleId } from './chronicleIds';
import { canVisit } from './closeTies';
import { enabled, historyFor, isFormer, isParent, isPartner, isPeer, queue, remember, temperament } from './sharedLife';
import type { CharacterState as Life, ChronicleEntry, RelationshipRecord as Person } from './types';

const welcome = (s: Life, r: Person) => canVisit(r) && !historyFor(s,r).estranged;
const threshold = { Outgoing: 45, Practical: 55, Reserved: 65 };

// No draws from the simulation RNG. Invitations should not move unrelated annual rolls.
export function personalYear(before: Life, s: Life): Life {
  if (!enabled(s) || s.prison || s.age <= before.age || s.id !== before.id) return s;
  const reachable = s.relationships.filter(r => welcome(s,r)).sort((a,b) => b.affinity - a.affinity);
  const peers = reachable.filter(isPeer);
  const confidant = peers.find(r => r.affinity >= 50);
  const parent = reachable.find(isParent);
  const birthday = reachable.find(r => (isParent(r) || isPeer(r) || isPartner(r) || r.isChild) &&
    (r.age ?? 20) >= 5 && !historyFor(s,r).mail.birthday);
  const job = before.careerHistory?.find(j => j.jobId === before.currentJobId &&
    j.startYear === before.currentYear && j.endYear == null);
  const home = before.realEstate?.properties?.find(p => p.acquiredYear === before.currentYear &&
    !p.id.startsWith('prop_migrated_') && p.mode === 'residence');
  const newFriends = peers.filter(r => !historyFor(s,r).friendId && r.affinity >= 45).slice(0,2);
  const entries: ChronicleEntry[] = [];
  function news(title: string, body: string) {
    entries.push({ id: makeUniqueChronicleId('people', s.currentYear, s.chronicle, s.age),
      age: s.age, year: s.currentYear, type: 'life', title, body });
  }
  const relationships = s.relationships.map(person => {
    if (!canVisit(person)) return person;
    let r = person;
    const old = historyFor(s,r);
    let h = old;
    if (isFormer(r)) {
      const since = h.separated ?? before.age;
      if (h.separated == null) h = { ...h, separated: since, partnerSince: undefined, mail: {} };
      const years = s.age - since;
      if (years === 1 || years === 4) {
        const career = {
          Outgoing: ['Community broadcaster', 'Station director'],
          Reserved: ['Chart restorer', 'Archive curator'],
          Practical: ['Dock technician', 'Repair shop owner'],
        }[temperament(r)][years === 1 ? 0 : 1];
        const text = r.name + ' started a new chapter as a ' + career.toLowerCase() + '.';
        news('News of ' + r.name, text);
        r = remember(s, { ...r, occupation: career, sharedLife: h }, text);
        h = historyFor(s,r);
        if (years === 4) h = queue(h, 'former', since, s.age, career);
      }
      return { ...r, sharedLife: h };
    }
    if (h.estranged) return r;
    if (isPartner(r)) {
      const since = h.partnerSince ?? before.age;
      if (h.partnerSince == null) h = { ...h, partnerSince: since, separated: undefined };
      if (s.age - since >= 1) h = queue(h, 'anniversary', since, s.age);
    }
    if (r === parent) {
      if (job) h = queue(h, 'job', before.age, s.age, job.title);
      if (home) h = queue(h, 'home', before.age, s.age, home.name);
    }
    if (r === birthday && isBirthdayMilestone(s.age)) {
      h = queue(h, 'birthday', s.age, s.age, h.moments[0]?.text);
    }
    if (r === confidant && s.age >= 16 && s.age <= 18 &&
        !s.relationships.some(p => historyFor(s,p).mail.confidence)) {
      h = queue(h, 'confidence', s.age, s.age);
    } else if (r === peers[0] && s.age >= 7 && r.affinity >= threshold[temperament(r)] &&
        !h.mail.gift && !h.mail.confidence && !h.mail.argue && s.age % 3 === 0) {
      h = queue(h, 'invitation', s.age, s.age);
    }
    if (newFriends.length === 2 && newFriends.includes(r) && s.age >= 8 && (newFriends[0].currentPlanetId??s.currentPlanetId)===(newFriends[1].currentPlanetId??s.currentPlanetId)) {
      const [a,b] = newFriends;
      const other = r === a ? b : a;
      const text = a.name + ' and ' + b.name + ' met fixing a broken holocam and started making short films together.';
      if (r === a) {
        news('Behind the camera', text);
        h = queue(h, 'circle', s.age, s.age + 1);
      }
      r = remember(s, { ...r, sharedLife: h }, text);
      h = { ...historyFor(s,r), friendId: other.id, friendship: 'close' };
    }
    return h === old ? r : { ...r, sharedLife: h };
  });
  return { ...s, relationships, chronicle: entries.length ? prependChronicle(entries, s.chronicle) : s.chronicle };
}
