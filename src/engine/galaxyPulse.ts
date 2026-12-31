import { activeRegionalCause } from './regionalCauses';
import { prependChronicle } from './chronicle/entries';
import {
  hash,
  forkWorld,
  bound,
  addNews,
  territorialGovernments,
  type World,
  type Person,
} from './livingWorld';
import { MAX_HOLONET_ARCHIVE_ITEMS } from './holoNetNews';
import { makeUniqueChronicleId } from './chronicleIds';
import { ADULT_AGE } from './enginePrimitives';
import { resolvePlanetFactionController } from './galacticCrises';
import {
  shifts,
  localShift,
  ladders,
  position,
  type Path,
  type Pulse,
  type Passage,
  type Pact,
  type Port,
} from './pulseModel';
import type {
  CharacterState as Life,
  GameCatalog,
  HoloNetNewsItem,
  HoloNetNewsCategory,
  RelationshipRecord,
} from './types';

type Wire = (
  id: string,
  headline: string,
  summary: string,
  port: string,
  category: HoloNetNewsCategory,
) => void;
export const worldName = (c: GameCatalog, id: string) => c.planets.find((v) => v.id === id)?.name ?? id;
export const flagName = (c: GameCatalog, id: string) =>
  c.factions.find((v) => v.id === id)?.shortName ?? id.replaceAll('_', ' ');
export const pactName = (c: GameCatalog, v: Pact) => flagName(c, v.a) + ' & ' + flagName(c, v.b);
export const pairKey = (a: string, b: string) => [a, b].sort().join('/');
function pulse(w: World, s: Life): Pulse {
  return (w.pulse ??= {
    year: s.currentYear,
    era: s.eraId,
    pacts: [],
    ports: [],
    profiles: {},
    reports: [],
    outbox: [],
  });
}
function item(
  s: Life,
  c: GameCatalog,
  id: string,
  headline: string,
  summary: string,
  planetId: string,
  category: HoloNetNewsCategory,
): HoloNetNewsItem {
  return {
    id: 'pulse/' + s.currentYear + '/' + id,
    year: s.currentYear,
    eraId: s.eraId,
    category,
    bureau: 'HoloNet · Local wire',
    planetId,
    planetName: worldName(c, planetId),
    headline,
    summary,
  };
}
function note(s: Life, title: string, body: string) {
  s.chronicle = prependChronicle({
      id: makeUniqueChronicleId('pulse', s.currentYear, s.chronicle, s.age),
      title,
      body,
      age: s.age,
      year: s.currentYear,
      type: 'life' as const,
    }, s.chronicle);
}
export function openingPassage(s: Life, c: GameCatalog): Life {
  if (!s.world || !c.planets.some((v) => v.id === 'ryloth')) return s;
  const next = {
    ...s,
    world: { ...s.world, home: 'ryloth' },
    currentPlanetId: 'ryloth',
    credits: 4800,
    peakCredits: 4800,
  };
  note(
    next,
    'The Last Seat',
    'The port on Ryloth is closing. Someone is calling your ticket number. Open The Last Seat in Today to answer.',
  );
  return next;
}
export function chapterText(t: Passage) {
  const helped = t.choice !== 'sell';
  switch (t.chapter) {
    case 0:
      return t.choice === 'seat'
        ? 'Seli carries your ticket into the shuttle. At the hatch she tears it in two and gives you the stub.'
        : t.choice === 'forge'
          ? 'The reader flashes green twice. Seli and her mother are aboard. A customs droid is still scanning your face.'
          : 'A spice broker takes the seat. Seli and her mother walk back into the dust. A dock camera catches the exchange.';
    case 1:
      return helped
        ? 'A school exercise arrives, folded around half a ticket. “When I’m grown I’ll write the rules for who gets on.” Seli wants to study law.'
        : 'Seli writes from a resettlement camp. “We walked six days to the next port. I kept a list of everyone who made it.”';
    case 2:
      return t.grant
        ? 'Seli signs her first legal brief. Your scholarship paid for the paper. She is taking the port authority to court and needs a witness.'
        : 'Seli works nights in the port archives. She found the passenger list from the day you met. Will you put your name on the record?';
    default:
      return !helped && !t.testified
        ? 'Inspector Seli Varo plays the dock recording at a public inquiry. Your name appears in the final report. Galactic Heat +18.'
        : !helped
          ? 'Inspector Seli Varo publishes your testimony. The port pays damages to the families it stranded. Your cooperation removes up to 15 Heat.'
          : 'Senator Seli Varo holds up half a ticket. “I kept your place.” Her office will contest your next side-job arrest once. A failed job still fails.' +
            (t.choice === 'forge' ? ' Her mother sends the other half by courier.' : '');
  }
}
function advanceStory(s: Life, w: World, t: Passage, wire: Wire) {
  while (t.chapter < 3 && s.currentYear - t.start >= [3, 10, 25][t.chapter]) {
    t.chapter++;
    const headline = [
      '',
      'A letter from Seli',
      'The passenger list',
      t.choice === 'sell' ? 'The Ryloth inquiry' : 'A seat in the Senate',
    ][t.chapter];
    let text = chapterText(t);
    if (t.chapter === 3) {
      if (t.choice === 'sell')
        s.galactic_heat = bound((s.galactic_heat ?? 0) + (t.testified ? -15 : 18));
      else if (t.testified) {
        s.galactic_heat = bound((s.galactic_heat ?? 0) - 20);
        text += ' Your public testimony removes up to 20 Heat.';
      }
      if (t.grant) {
        w.votes = bound(w.votes + 15);
        text += ' Scholarship alumni lend your family 15 votes.';
      }
    }
    note(s, headline, text);
    wire(
      'seli/' + t.chapter,
      headline,
      t.author + ' · ' + text,
      'ryloth',
      t.chapter > 1 ? 'politics' : 'culture',
    );
  }
}
export function invokeSeal(s: Life, job: string) {
  const story = s.world?.pulse?.story;
  if (!story || story.chapter !== 3 || story.choice === 'sell' || story.used) return;
  const world = forkWorld(s);
  world.pulse!.story!.used = true;
  const next = { ...s, world };
  const body =
    'Senator Seli Varo challenges the warrant for ' +
    job +
    '. The charge is dropped. Her one intervention is spent.';
  note(next, 'The other half of the ticket', body);
  addNews(world, s.currentYear, body);
  return next;
}
function setPort(p: Pulse, port: Port) {
  const old=p.ports.find(v=>v.id===port.id&&v.kind===port.kind&&v.source===port.source&&v.until>p.year);
  p.ports = [{...port,startedYear:old?old.startedYear:port.startedYear??p.year}, ...p.ports.filter((v) => v.id !== port.id)].slice(0, 16);
}
const key = (v: Pact) => pairKey(v.a, v.b);

// Avalanche the seeded hash before drawing a probability. The low bit of FNV's
// recurrence is correlated with the letters of the IDs, so using hash % 2 can
// give entire groups of worlds the same harvest outcome.
function economicRoll(seed: number, year: number, id: string, purpose: string) {
  let n = hash(seed + '/economy/' + year + '/' + id + '/' + purpose);
  n = Math.imul(n ^ (n >>> 16), 0x85ebca6b);
  n = Math.imul(n ^ (n >>> 13), 0xc2b2ae35);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}

function ambientEconomy(s: Life, c: GameCatalog, w: World, p: Pulse, expired: Port[], wire: Wire) {
  const year = s.currentYear;
  const volatile = (s.sandboxRules?.instability ?? 1) >= 3;
  const fixed = s.sandboxRules?.history === 'fixed';
  const combatWorlds = new Set((s.activeSieges ?? []).map(v => v.planetId));
  for (const crisis of s.galacticState?.activeCrises ?? [])
    if (crisis.eraId === s.eraId)
      for (const world of crisis.worldsAtStake) combatWorlds.add(world.planetId);
  const conditions = s.livingGalaxy5?.worldConditions ?? {};
  for (const [id, v] of Object.entries(conditions))
    if (v.expiresYear > year && ['blockade', 'famine', 'rebellion'].includes(v.kind)) combatWorlds.add(id);

  // Famine is followed by relief/reconstruction, not a fresh coin-flip crisis.
  // An ongoing conflict is still authoritative and may interrupt recovery.
  for (const v of expired)
    if (v.kind === 'Famine' && !combatWorlds.has(v.id)) {
      setPort(p, { id: v.id, kind: 'Recovery', until: year + 2, source: 'natural-recovery' });
      if (v.id !== s.currentPlanetId) wire('recovery/' + v.id, worldName(c, v.id) + ' begins to recover', shifts.Recovery.text, v.id, 'economy');
    }

  const occupied = new Set(p.ports.map(v => v.id));
  const ended = new Map(expired.map(v => [v.id, v.kind]));
  const regions = new Map((s.winds?.regions ?? []).map(v => [v.name, v]));
  const candidates: { port: Port; priority: number }[] = [];
  for (const planet of c.planets) {
    const id = planet.id;
    // Independent per-world draws; moving or changing the player's home does
    // not move the economy. Reserve at least one quiet year after any episode.
    if (occupied.has(id) || combatWorlds.has(id)) continue;
    const past = ended.get(id);
    const blockadeAftermath = !fixed && past === 'Blockade';
    if (past && !blockadeAftermath) continue;
    const region = regions.get(planet.region);
    const scarce = !!region && region.supply <= 27 && (region.history.at(-2) ?? 50) <= 34;
    const abundant = !!region && region.supply >= 62 && region.jobs >= 55;
    // A famine can only come out of real, sustained shortages or a recently
    // ended blockade. A healthy market is never randomly declared starving.
    const famineChance = blockadeAftermath ? (volatile ? 0.40 : 0.2)
      : scarce ? (volatile ? 0.13 : 0.055) : 0;
    const draw = economicRoll(w.seed, year, id, 'kind');
    let port: Port | undefined;
    if (draw < famineChance) {
      port = { id, kind: 'Famine', until: year + 2, source: blockadeAftermath ? 'blockade-aftermath' : 'regional-scarcity' };
    } else if (!scarce && !blockadeAftermath && draw < famineChance + (abundant ? (volatile ? 0.05 : 0.032) : 0.009)) {
      port = { id, kind: 'Boom', until: year + 2 + Number(economicRoll(w.seed, year, id, 'duration') < 0.35), source: 'expanding-trade' };
    }
    if (port) candidates.push({ port, priority: economicRoll(w.seed, year, id, 'priority') });
  }
  // A large sector can contain several independent stories without overflowing
  // the port archive or evicting active wars, player relief and treaties.
  const capacity = Math.max(0, Math.min(4, 10 - p.ports.length));
  candidates.sort((a, b) => a.priority - b.priority || a.port.id.localeCompare(b.port.id));
  for (const { port } of candidates.slice(0, capacity)) setPort(p, port);
}
function frontiers(s: Life, c: GameCatalog, w: World, p: Pulse, wire: Wire) {
  const year = s.currentYear;
  const roll = (salt: string) => hash(w.seed + '/front/' + year + '/' + salt);
  if (s.sandboxRules?.instability === 0) {
    p.ports = [];
    p.pacts = [];
    return;
  }
  const fixed = s.sandboxRules?.history === 'fixed';
  const expiring = p.ports.filter((v) => v.until <= year);
  p.ports = p.ports.filter(
    (v) => v.until > year && (!fixed || ['Boom', 'Famine', 'Recovery'].includes(v.kind)),
  );
  // A change of flags leaves a two-year occupation. Its aftermath can outlast the military campaign.
  if (!fixed)
    for (const v of expiring) {
      if (v.kind === 'Occupation' && roll(v.id) % 3 !== 0) {
        setPort(p, { id: v.id, kind: 'Revolution', until: year + 2 });
        wire(
          'uprising/' + v.id,
          worldName(c, v.id) + ' port crews revolt',
          shifts.Revolution.text,
          v.id,
          'politics',
        );
      }
    }
  ambientEconomy(s, c, w, p, expiring, wire);
  const g = s.galacticState;
  if (fixed || !g) {
    p.pacts = [];
    return;
  }
  const flags = territorialGovernments(s, c, w).filter((id) => c.factions.some((f) => f.id === id));
  const worlds = (id: string) =>
    c.planets.filter((v) => resolvePlanetFactionController(v, s.eraId, g.planetControlOverrides) === id);
  const crises = (g.activeCrises ?? []).filter((v) => v.eraId === s.eraId);
  const current = p.pacts.filter((v) => flags.includes(v.a) && flags.includes(v.b));
  const rivals = new Map(crises.map((v) => [pairKey(v.challengerFactionId, v.defenderFactionId), v]));
  const pacts: Pact[] = [];
  // Track each actual war once. Both diplomatic betrayal and spontaneous crises use the Wars screen.
  for (const [pair, crisis] of rivals) {
    const a = crisis.challengerFactionId,
      b = crisis.defenderFactionId;
    const old = current.find((v) => key(v) === pair);
    if (!flags.includes(a) || !flags.includes(b) || !crisis.worldsAtStake.length) continue;
    const war: Pact = {
      a,
      b,
      port: crisis.worldsAtStake[0].planetId,
      stance: 'War',
      since: crisis.startedYear,
      until: year + Math.max(1, crisis.totalYears - crisis.yearsElapsed),
      broken: old?.stance === 'Alliance' || old?.broken,
    };
    if (old?.stance !== 'War')
      wire(
        'war/' + pair,
        flagName(c, a) + (war.broken ? ' betrays ' : ' declares war on ') + flagName(c, b),
        crisis.summary,
        war.port,
        'conflict',
      );
    pacts.push(war);
  }
  for (const old of current) {
    if (rivals.has(key(old))) continue;
    const v = { ...old };
    if (v.stance === 'War') {
      v.stance = 'Truce';
      v.since = year;
      v.until = year + 2;
      v.broken = false;
      wire(
        'truce/' + key(v),
        pactName(c, v) + ' agree to a truce',
        'Diplomats return to the port for two years of talks.',
        v.port,
        'politics',
      );
    } else if (v.until <= year) {
      const target = worlds(v.b).find(
        (b) => !crises.some((x) => x.worldsAtStake.some((t) => t.planetId === b.id)),
      );
      if (!target) continue;
      v.port = target.id;
      v.since = year;
      if (
        v.stance === 'Alliance' &&
        roll(key(v)) % 3 === 0 &&
        crises.length < 2 &&
        (s.galacticState?.activeCrises?.length ?? 0) < 2
      ) {
        v.stance = 'War';
        v.broken = true;
        v.until = year + 3;
        const summary =
          flagName(c, v.a) +
          ' seized a customs relay at ' +
          target.name +
          ' during treaty renewal.' +
          (s.age >= ADULT_AGE ? ' Intervene in Galaxy → Wars.' : '');
        const crisis = {
          id: 'pulse/' + year + '/' + key(v),
          templateId: 'hyperlane_blockade',
          title: target.name + ' treaty war',
          summary,
          category: 'blockade' as const,
          eraId: s.eraId,
          startedYear: year,
          yearsElapsed: 0,
          totalYears: 3,
          challengerFactionId: v.a,
          defenderFactionId: v.b,
          worldsAtStake: [{ planetId: v.port, planetName: target.name }],
          escalation: 52,
          playerStanceTakenThisYear: null,
          playerInterventionCount: 0,
        };
        crises.push(crisis);
        s.galacticState = {
          ...g,
          activeCrises: [...(s.galacticState?.activeCrises ?? []), crisis],
          lastCrisisYear: year,
        };
        wire(
          'betray/' + key(v),
          flagName(c, v.a) + ' betrays ' + flagName(c, v.b),
          summary,
          v.port,
          'conflict',
        );
      } else {
        v.stance = v.stance === 'Alliance' ? 'Talks' : 'Alliance';
        v.until = year + (v.stance === 'Alliance' ? 4 : 2);
        if (v.stance === 'Alliance')
          wire(
            'treaty/' + key(v),
            pactName(c, v) + ' sign a trade alliance',
            worldName(c, v.port) + ' gains tariff exemptions for four years.',
            v.port,
            'politics',
          );
      }
    }
    pacts.push(v);
  }
  const pairs = flags
    .flatMap((a, i) => flags.slice(i + 1).map((b) => ({ a, b })))
    .sort((a, b) => roll(pairKey(a.a, a.b)) - roll(pairKey(b.a, b.b)));
  for (const { a, b } of pairs) {
    if (pacts.length >= 3) break;
    if (pacts.some((v) => key(v) === pairKey(a, b))) continue;
    const port = worlds(b).find(
      (t) =>
        !pacts.some((v) => v.port === t.id) &&
        !crises.some((v) => v.worldsAtStake.some((a) => a.planetId === t.id)),
    )?.id;
    if (port)
      pacts.push({ a, b, port, stance: 'Talks', since: year, until: year + 1 + (roll(a + b) % 2) });
  }
  p.pacts = pacts.slice(0, 6);
  p.ports = p.ports.filter((v) => v.kind !== 'Treaty' && v.kind !== 'Blockade');
  for (const v of pacts)
    if (
      v.stance === 'Alliance' &&
      !p.ports.some((t) => t.id === v.port && ['Occupation', 'Revolution', 'Recovery'].includes(t.kind))
    )
      setPort(p, { id: v.port, kind: 'Treaty', until: v.until, source: key(v) });
  for (const v of crises)
    for (const a of v.worldsAtStake) {
      // Player-funded relief remains effective in war. Ordinary automatic
      // recovery is not a shield against a newly authoritative blockade.
      if (!p.ports.some((t) => t.id === a.planetId && t.kind === 'Recovery' && t.source !== 'natural-recovery'))
        setPort(p, {
          id: a.planetId,
          kind: 'Blockade',
          until: year + Math.max(1, v.totalYears - v.yearsElapsed),
          source: v.id,
        });
    }
  for (const result of g.crisisHistory ?? [])
    if (result.resolvedYear === year && result.eraId === s.eraId) {
      for (const v of result.flippedWorlds) {
        setPort(p, { id: v.planetId, kind: 'Occupation', until: year + 2 });
        wire(
          'occupied/' + v.planetId,
          flagName(c, v.toFactionId) + ' occupies ' + v.planetName,
          shifts.Occupation.text,
          v.planetId,
          'conflict',
        );
      }
    }
}

// People use their existing relationship IDs. The family engine remains authoritative for births,
// deaths, partners and sponsored occupations. Only unassigned contacts receive a new job title.
export const profilesFor = (s: Life) =>
  s.relationships.filter((r) => r.alive !== false && !r.id.startsWith('circle_')).slice(0, 80);
function profession(r: RelationshipRecord): Path {
  const desc = r.occupation ?? '';
  if (/navy|admiral|soldier|pilot|officer|captain|troop/i.test(desc)) return 'Navy';
  if (/crime|smuggl|pirate|thief|bounty/i.test(desc)) return 'Underworld';
  if (/scient|medic|research|tech|engineer/i.test(desc)) return 'Science';
  if (/senat|council|politic|delegate/i.test(desc)) return 'Politics';
  if (/trader|merchant|broker|dealer/i.test(desc)) return 'Trade';
  return (Object.keys(ladders) as Path[])[hash(r.name + r.role) % 5];
}
function people(s: Life, c: GameCatalog, prev: World, w: World, p: Pulse, wire: Wire) {
  const roll = (id: string) => hash(w.seed + '/career/' + id + '/' + s.currentYear);
  const deposit = (age: number, rank: number, port: string, married: boolean) => {
    const market = p.ports.find((v) => v.id === port);
    const delta = market ? shifts[market.kind] : undefined;
    return age < 18
      ? 15
      : 80 + rank * 105 + Number(married) * 40 + ((delta?.pay ?? 0) - (delta?.cost ?? 0)) * 19;
  };
  for (const [i, v] of w.people.entries()) {
    if (!v.alive) continue;
    const old = prev.people.find((a) => a.id === v.id);
    v.port ??= w.home;
    v.savings = Math.max(0, (v.savings ?? 0) + deposit(v.age, v.rank, v.port, !!v.partner));
    const hardship = p.ports.some(
      (r) => r.id === v.port && ['Famine', 'Blockade', 'Occupation'].includes(r.kind),
    );
    if (
      v.age >= 18 &&
      v.rank < 5 &&
      hash(v.id + '/ambition') % 4 !== 0 &&
      (v.career === 'Trade' || v.career === 'Science') &&
      (v.age === 18 || hardship || roll(v.id) % 7 === 0)
    ) {
      v.career = i === 1 ? 'Navy' : 'Underworld';
      v.ambition = i === 1 ? 'Command a fleet' : 'Run the syndicate';
    }
    if (old && old.career !== v.career) {
      const to = c.planets.filter((a) => a.id !== v.port);
      v.port = to[roll(v.id + 'move') % to.length]?.id ?? v.port;
      wire(
        'move/' + v.id,
        v.name + ' moves to ' + worldName(c, v.port),
        v.name +
          ' joined the ' +
          v.career.toLowerCase() +
          ' as a ' +
          position(v) +
          '. Their goal is to ' +
          v.ambition.toLowerCase() +
          '.',
        v.port,
        'culture',
      );
    } else if (v.age >= 18 && old && old.rank !== v.rank)
      wire(
        'rank/' + v.id,
        v.name + ' promoted to ' + position(v),
        v.grudge >= 40
          ? 'An old rival of ' + s.name + ' gains influence.'
          : 'A friend of ' + s.name + ' rises through the ranks.',
        v.port,
        'culture',
      );
    if (
      v.age >= 18 &&
      v.rank >= 3 &&
      v.bond >= 75 &&
      v.grudge < 30 &&
      v.savings >= 500 &&
      roll('gift/' + v.id) % 5 === 0
    ) {
      v.savings -= 350;
      s.credits += 350;
      const title = v.name + ' shares a bonus';
      note(s, title, 'Your old friend wired you 350 credits from ' + worldName(c, v.port) + '.');
      addNews(w, s.currentYear, title + ' · +350 cr');
    }
  }
  const oldProfiles = p.profiles;
  p.profiles = {};
  const contacts = new Set(profilesFor(s).map((r) => r.id));
  s.relationships = s.relationships.map((r) => {
    const v = w.people.find((t) => t.id === r.id);
    if (v) return { ...r, occupation: position(v), currentPlanetId: v.port };
    if (!contacts.has(r.id)) return r;
    const id = 'rel:' + r.id,
      age = r.age ?? s.age;
    const before = oldProfiles[id];
    const career = before?.career ?? profession(r);
    const rank = before?.rank ?? (r.careerTier === 'elite' ? 4 : r.careerTier === 'established' ? 2 : 0);
    const next =
      age >= 18 && rank < 5 && !r.detained && roll(id) % 100 < 18 + Math.floor(r.affinity / 10)
        ? rank + 1
        : rank;
    const savings = Math.max(
      0,
      (before?.savings ?? 0) + deposit(age, next, r.currentPlanetId ?? w.home, !!r.married),
    );
    p.profiles[id] = { career, rank: next, savings };
    const ownsTitle = !r.occupation || r.occupation === ladders[career][rank];
    if (age < 18 || !ownsTitle || r.detained) return r;
    if (next !== rank && next >= 3)
      wire(
        'kin/' + r.id,
        r.name + ' becomes ' + ladders[career][next],
        s.name + ' knows the new appointee through ' + r.role.toLowerCase() + ' ties.',
        r.currentPlanetId ?? w.home,
        'culture',
      );
    return { ...r, occupation: ladders[career][next] };
  });
}
export function advanceGalaxy(prev: Life, end: Life, c: GameCatalog): Life {
  if (
    !prev.world ||
    !end.world ||
    !end.alive ||
    prev.currentYear >= end.currentYear ||
    (end.world.pulse?.year ?? -Infinity) >= end.currentYear
  )
    return end;
  const w = forkWorld(end);
  const s = { ...end, world: w };
  const p = pulse(w, s);
  if (p.era !== s.eraId) {
    p.pacts = [];
    p.ports = [];
    p.era = s.eraId;
  }
  p.year = s.currentYear;
  const issued: HoloNetNewsItem[] = [];
  const wire: Wire = (...args) => issued.push(item({ ...prev, eraId: s.eraId }, c, ...args));
  if (p.story) advanceStory(s, w, p.story, wire);
  frontiers(s, c, w, p, wire);
  const local = p.ports.find((v) => v.id === s.currentPlanetId);
  if (local && !prev.world.pulse?.ports.some((v) => v.id === local.id && v.kind === local.kind))
    wire(
      'port/' + local.id,
      local.kind + ' on ' + worldName(c, local.id),
      local.source === 'regional-scarcity'
        ? 'Regional food stores have remained critically low. ' + shifts.Famine.text
        : local.source === 'blockade-aftermath'
          ? 'The blockade has ended, but supply chains are still broken. ' + shifts.Famine.text
          : shifts[local.kind].text,
      local.id,
      'economy',
    );
  people(s, c, prev.world, w, p, wire);
  const wireItems = [...p.outbox, ...issued].filter((v) => v.year < s.currentYear);
  p.outbox = [];
  p.reports = [...issued, ...p.reports].slice(0, 24);
  for (const n of issued.slice(0, 3)) addNews(w, s.currentYear, n.headline);
  s.holoNetNews = [...wireItems.slice(0, 6), ...(s.holoNetNews ?? [])].slice(
    0,
    MAX_HOLONET_ARCHIVE_ITEMS,
  );
  s.peakCredits = Math.max(s.peakCredits, s.credits);
  return s;
}

export function blocked(s: Life) {
  if (!s.alive || !s.world) return 'Living Galaxy required';
  if (s.prison) return 'Available after release';
  if (
    s.pendingEventId ||
    s.pendingTransitionId ||
    s.pendingPromotionOffer ||
    s.pendingCareerMilestoneId ||
    s.worldStory?.pendingArrival ||
    s.electionState?.pendingResolution
  )
    return 'Resolve the current alert first';
  if (!s.sandboxRules?.unlimitedActions && s.actionsRemaining < 1) return 'No actions left this year';
  return '';
}
export type Move = {
  id: string;
  group: string;
  label: string;
  detail: string;
  cost: number;
  lock: string;
};
export function careerFavor(s: Life, v: Person) {
  if (v.age < 18 || !v.alive || v.favorYear != null) return;
  const kind = localShift(s);
  const needs =
    v.rank < 3 || v.bond < 75 || v.grudge >= 30 ? 'Needs rank 3, 75 bond and under 30 grudge' : '';
  const closed = s.sandboxRules?.instability === 0;
  switch (v.career) {
    case 'Politics':
      return {
        label: 'Secure an endorsement',
        effect: 'Gain up to 20 votes',
        lock: needs || (s.world?.votes === 100 ? 'Already at full support' : ''),
      };
    case 'Underworld':
      return {
        label: 'Call in a fixer',
        effect: 'Lose up to 20 Heat',
        lock: needs || (!s.galactic_heat ? 'No Heat to remove' : ''),
      };
    case 'Navy':
      return {
        label: 'Request a naval escort',
        effect: 'Two years of recovery at your port',
        lock: needs || (kind !== 'Blockade' ? 'Requires a local blockade' : ''),
      };
    case 'Science':
      return {
        label: 'Release seed reserves',
        effect: 'Two years of recovery at your port',
        lock: needs || (kind !== 'Famine' ? 'Requires a local famine' : ''),
      };
    case 'Trade':
      return {
        label: 'Bring the guild to town',
        effect: 'Start a two-year boom at your port',
        lock: needs || (closed || kind ? 'Requires an open, stable port' : ''),
      };
  }
}
export function options(s: Life, c: GameCatalog) {
  const w = s.world,
    p = w?.pulse,
    t = p?.story;
  const list: Move[] = [];
  const add = (group: string, id: string, label: string, detail: string, cost = 0, min = 18) => {
    const lock =
      blocked(s) ||
      (s.age < min ? 'Available at ' + min : s.credits < cost && cost > 0 ? 'Need ' + cost + ' cr' : '');
    list.push({ group, id, label, detail, cost, lock });
  };
  if (!w) return list;
  if (!t && c.planets.some((v) => v.id === 'ryloth')) {
    add('story', 'seat', 'Give Seli your ticket', 'Pay 240 cr to rebook. Seli flies ahead.', 240);
    add('story', 'forge', 'Forge a second pass', 'Both board together. +12 Heat.');
    add('story', 'sell', 'Sell to the spice broker', 'Take 650 cr. Leave them at the gate.');
  }
  if (t?.chapter === 1 && !t.grant)
    add(
      'story',
      'grant',
      'Pay the school fees',
      '400 cr now. Alumni pledge 15 votes at the inquiry.',
      400,
    );
  if (t?.chapter === 2 && !t.testified)
    add(
      'story',
      'testify',
      'Testify under your own name',
      '+6 Heat now. The public record can protect you later.',
    );
  if (p?.helped !== s.currentYear)
    for (const v of w.people) {
      if (!v.alive || s.relationships.find((r) => r.id === v.id)?.alive === false) continue;
      add(
        v.id,
        'back/' + v.id,
        'Back ' + v.name.split(' ')[0],
        '150 cr · +15 bond, −10 grudge. Fund their next step.',
        150,
        13,
      );
      const favor = careerFavor(s, v);
      if (favor && !favor.lock)
        add(v.id, 'favor/' + v.id, favor.label, favor.effect + '. One use per friend.');
      if (v.age >= 18 && v.bond >= 65 && v.grudge < 40 && (v.savings ?? 0) >= 300)
        add(v.id, 'ask/' + v.id, 'Ask for help', 'Receive 300 cr from savings. −12 bond, +6 grudge.');
    }
  if (p && p.era === s.eraId && s.sandboxRules?.instability !== 0) {
    for (const v of p.ports) {
      if (
        v.until <= s.currentYear ||
        !['Famine', 'Revolution', 'Blockade', 'Occupation'].includes(v.kind) ||
        p.relief === s.currentYear ||
        (s.sandboxRules?.history === 'fixed' && v.kind !== 'Famine')
      )
        continue;
      add(
        'port/' + v.id,
        'aid/' + v.id,
        'Fund a relief convoy',
        '320 cr · Two years of recovery, +5 votes. Military control stays unchanged.',
        320,
      );
    }
    if (p.mediation !== s.currentYear && s.sandboxRules?.history !== 'fixed')
      for (const v of p.pacts) {
        if (
          v.stance === 'Talks' &&
          !p.ports.some(
            (port) =>
              port.id === v.port &&
              ['Blockade', 'Occupation', 'Revolution', 'Recovery', 'Treaty'].includes(port.kind),
          )
        )
          add(
            key(v),
            'broker/' + key(v),
            'Sponsor the talks',
            '200 cr · Open a four-year trade route immediately.',
            200,
          );
      }
  }
  return list;
}
export function act(s: Life, c: GameCatalog, id: string): Life {
  const move = options(s, c).find((v) => v.id === id);
  if (!move || move.lock) return s;
  const w = forkWorld(s),
    p = pulse(w, s);
  const next = {
    ...s,
    world: w,
    actionsRemaining: s.actionsRemaining - Number(!s.sandboxRules?.unlimitedActions),
    credits: s.credits - move.cost,
  };
  let headline = '',
    body = '',
    port = 'ryloth',
    category: HoloNetNewsCategory = 'culture';
  if (move.group === 'story') {
    if (id === 'grant') {
      p.story!.grant = true;
      body = 'Seli sends you the receipt. In the margin she has sketched the two of you in a courtroom.';
    } else if (id === 'testify') {
      p.story!.testified = true;
      next.galactic_heat = bound((s.galactic_heat ?? 0) + 6);
      body = 'Your name is on the public record. Customs officers reopen the case. Heat +6.';
    } else {
      p.story = { author: s.name, start: s.currentYear, chapter: 0, choice: id as Passage['choice'] };
      if (id === 'forge') next.galactic_heat = bound((s.galactic_heat ?? 0) + 12);
      if (id === 'sell') next.credits += 650;
      body = chapterText(p.story);
    }
    headline =
      s.name +
      ' ' +
      {
        seat: 'gives up a place on the last shuttle',
        forge: 'linked to a duplicate boarding pass',
        sell: 'sells a seat at the Ryloth gate',
        grant: 'funds a law student on Ryloth',
        testify: 'testifies at the port inquiry',
      }[id];
  } else if (id.startsWith('aid/')) {
    port = id.slice(4);
    setPort(p, { id: port, kind: 'Recovery', until: s.currentYear + 2, source:'player-relief' });
    w.votes = bound(w.votes + 5);
    p.relief = s.currentYear;
    category = 'economy';
    headline = s.name + ' brings relief to ' + worldName(c, port);
    body = shifts.Recovery.text + ' Two years of recovery. +5 votes.';
  } else if (id.startsWith('broker/')) {
    const v = p.pacts.find((a) => key(a) === move.group)!;
    v.stance = 'Alliance';
    v.until = s.currentYear + 4;
    v.since = s.currentYear;
    port = v.port;
    setPort(p, { id: port, kind: 'Treaty', until: v.until, source: key(v) });
    p.mediation = s.currentYear;
    category = 'politics';
    headline = s.name + ' brokers a treaty for ' + pactName(c, v);
    body = worldName(c, port) + ' opens its docks to both sides. The agreement lasts four years.';
  } else if (id.startsWith('favor/')) {
    const v = w.people.find((a) => a.id === move.group)!;
    v.favorYear = s.currentYear;
    p.helped = s.currentYear;
    port = s.currentPlanetId;
    if (v.career === 'Politics') {
      w.votes = bound(w.votes + 20);
      headline = v.name + ' endorses ' + s.name + ' at the council';
      body = 'A speech from a childhood friend brings your campaign to ' + w.votes + ' votes.';
      category = 'politics';
    } else if (v.career === 'Underworld') {
      next.galactic_heat = bound((s.galactic_heat ?? 0) - 20);
      headline = 'A syndicate fixer buries a lead on ' + s.name;
      body = v.name + ' called in an old debt. Galactic Heat is now ' + next.galactic_heat + '.';
      category = 'underworld';
    } else {
      const kind = v.career === 'Trade' ? 'Boom' : 'Recovery';
      setPort(p, { id: port, kind, until: s.currentYear + 2 });
      headline = v.name + ' answers ' + s.name + '’s call on ' + worldName(c, port);
      body = move.label + ' · ' + shifts[kind].text;
      category = 'economy';
    }
  } else {
    const v = w.people.find((a) => a.id === move.group)!;
    const backing = id.startsWith('back/');
    p.helped = s.currentYear;
    port = v.port ?? w.home;
    v.bond = bound(v.bond + (backing ? 15 : -12));
    v.grudge = bound(v.grudge + (backing ? -10 : 6));
    v.savings = (v.savings ?? 0) + (backing ? 150 : -300);
    if (backing && v.age >= 18 && v.rank < 5 && v.bond >= 65) v.rank++;
    if (!backing) next.credits += 300;
    const rel = s.relationships.find((r) => r.id === v.id);
    const friend = {
      ...(rel ?? { id: v.id, name: v.name, age: v.age, species: 'Human', role: 'Friend' }),
      affinity: v.bond,
      occupation: position(v),
      currentPlanetId: port,
    };
    next.relationships = rel
      ? s.relationships.map((r) => (r === rel ? friend : r))
      : [...s.relationships, friend];
    headline = backing
      ? s.name + ' backs ' + v.name
      : v.name + ' helps ' + s.name + ' through a tight spot';
    body = v.name + ' · ' + position(v) + ' · Bond ' + v.bond + ' · ' + v.savings + ' cr saved.';
  }
  if(id.startsWith('aid/')||id.startsWith('broker/')){
    const cause=activeRegionalCause(next,port);
    if(cause?.kind==='recovery')p.interventionReceipts=[{owner:s.id,route:s.timeline?.id??s.id,year:s.currentYear,planet:port,causeId:cause.id,action:id.startsWith('aid/')?('relief' as const):('treaty' as const),amount:next.credits-s.credits,ap:s.actionsRemaining-next.actionsRemaining},...(p.interventionReceipts??[])].slice(0,24);
  }
  const report = item(s, c, id, headline, body, port, category);
  p.outbox = [report, ...p.outbox].slice(0, 6);
  p.reports = [report, ...p.reports].slice(0, 24);
  note(next, headline, body);
  addNews(w, s.currentYear, headline);
  next.peakCredits = Math.max(next.peakCredits, next.credits);
  return next;
}
