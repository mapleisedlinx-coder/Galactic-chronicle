import type { CharacterState, GameCatalog } from './types';
import { applyAttributeModPatch } from './statGrowth';
import {
  careers,
  finishWorld,
  forkWorld,
  bound,
  changeControl,
  territorialGovernments,
  industries,
  stages,
  hash,
  type Desk,
} from './livingWorld';
import {
  ensureArchaeologyState,
  UNKNOWN_REGIONS_SECTORS_CATALOG,
  launchUnknownRegionsExpedition,
  enterCircuitRace,
  RACING_CIRCUITS_CATALOG,
  RACER_CHASSIS_CATALOG,
  purchaseRacerChassis,
} from './galacticSystems2To7';
import {
  clues,
  specialists,
  launch,
  move,
  reachable,
  dock,
  solve,
  puzzleOptions,
  fuelCost,
} from './survey';

export interface Charter {
  name: string;
  emblem: number;
  ideology: number;
  government: number;
}
export interface Option {
  id: string;
  group: string;
  label: string;
  hint: string;
  ap: number;
  cost: number;
  locked: string;
  run: () => string;
}
export const exampleCharter = { name: 'Free Worlds', emblem: 0, ideology: 0, government: 0 };
const mysteryAnswers = ['A customs strike', 'An automated evacuation signal', 'A counterfeit map'];

export function worldMenu(
  state: CharacterState,
  c: GameCatalog,
  desk: Desk,
  charter: Charter = exampleCharter,
) {
  const s = { ...state };
  const w = forkWorld(s);
  const year = s.currentYear,
    planet = s.currentPlanetId;
  const name = c.planets.find((p) => p.id === planet)?.name ?? s.homeworld;
  const list: Option[] = [];
  let external: { state: CharacterState; message: string; success: boolean } | undefined;
  const blocked =
    !s.alive ||
    s.prison ||
    s.pendingPromotionOffer ||
    s.pendingEventId ||
    s.pendingCareerMilestoneId ||
    s.pendingTransitionId ||
    s.electionState?.pendingResolution ||
    s.worldStory?.pendingArrival;
  function add(
    group: string,
    id: string,
    label: string,
    hint: string,
    apply: () => string,
    opts: {
      cost?: number;
      ap?: number;
      once?: string;
      age?: number;
      reason?: string;
      trait?: number;
      native?: boolean;
    } = {},
  ) {
    const { cost = 0, ap = 1, age = 0, once, trait, reason, native } = opts;
    const locked = blocked
      ? 'Resolve your current situation first'
      : s.age < age
        ? `Age ${age}+`
        : reason ||
          (once && w.actions[once] === year
            ? 'Done this year'
            : ap > s.actionsRemaining
              ? 'Out of actions'
              : cost > 0 && cost > s.credits
                ? 'Need credits'
                : '');
    list.push({
      id,
      label,
      hint,
      ap,
      cost,
      locked,
      group,
      run() {
        if (!native) {
          s.credits -= cost;
          s.actionsRemaining -= ap;
        }
        if (once) w.actions[once] = year;
        if (trait != null) w.traits[trait] = Math.min(10, w.traits[trait] + 1);
        return apply();
      },
    });
  }
  function native(result: { state: CharacterState; message: string; success: boolean }) {
    external = result;
    return result.message;
  }
  if (desk === 'People') {
    const young = s.age < 17;
    if (young) {
      const stage = s.age < 4 ? 0 : s.age < 7 ? 1 : s.age < 13 ? 2 : 3;
      const tales = [
        ['Your first companion', 'Share your toy droid', 'Open its secret compartment'],
        ['The rooftop observatory', 'Invite the quiet kid', 'Name an undiscovered star'],
        ['The science fair', 'Split the prize with a rival', 'Present your own invention'],
        ['An academy scholarship', 'Recommend a friend', 'Compete for the stipend'],
      ];
      const [title, kind, bold] = tales[stage];
      add(
        title,
        'kind',
        kind,
        'Build trust and charisma',
        () => {
          w.people[0].bond = bound(w.people[0].bond + 10);
          w.people[0].grudge = bound(w.people[0].grudge - 10);
          s.relationships = s.relationships.map((r) =>
            r.id === w.people[0].id ? { ...r, affinity: w.people[0].bond } : r,
          );
          Object.assign(s, applyAttributeModPatch(s, { charisma: 5, morale: 6 }));
          return `${w.people[0].name} remembers that you chose to share.`;
        },
        { once: 'youth', trait: 0 },
      );
      add(
        title,
        'bold',
        bold,
        'Gain intellect and a personal keepsake',
        () => {
          const token = ['Copper key', 'Handwritten chart', 'Fair ribbon', 'Scholar badge'][stage];
          if (!w.finds.includes(token)) w.finds.push(token);
          Object.assign(s, applyAttributeModPatch(s, { intellect: 5 }));
          s.credits += stage * 100;
          w.people[0].grudge = bound(w.people[0].grudge + 8);
          return `${token} added to the family collection. Your classmate feels left out.`;
        },
        { once: 'youth', trait: 2 },
      );
    }
    w.people.forEach((p, i) => {
      if (!p.alive) return;
      const group = p.name;
      const update = (affinity: number, grudge: number) => {
        p.bond = bound(p.bond + affinity);
        p.grudge = bound(p.grudge + grudge);
        const old = s.relationships.find((r) => r.id === p.id);
        const friend = {
          id: p.id,
          name: p.name,
          species: 'Human',
          age: p.age,
          role: 'Friend',
          occupation: p.career,
          affinity: p.bond,
          alive: true,
        };
        s.relationships = old
          ? s.relationships.map((r) => (r.id === p.id ? { ...r, affinity: p.bond } : r))
          : [...s.relationships, friend];
        const rival = s.rivals?.find((r) => r.id === p.id);
        if (!rival && p.grudge >= 45 && !young)
          s.rivals = [
            ...(s.rivals ?? []),
            {
              id: p.id,
              name: p.name,
              title: p.career,
              species: 'Human',
              factionId: s.factionId,
              kind: 'career_rival',
              threatLevel: 2,
              bountyAmount: 1500,
              status: 'active',
              spawnYear: year,
              lastEncounterYear: year,
              reason: 'An old friend now contests your career.',
              grudgeScore: p.grudge,
            },
          ];
        if (rival)
          s.rivals = s.rivals!.map((r) =>
            r.id === p.id
              ? { ...r, grudgeScore: p.grudge, status: p.grudge === 0 ? 'allied' : r.status }
              : r,
          );
      };
      const once = 'visit' + i;
      add(
        group,
        'visit' + i,
        young ? 'Make a pact' : 'Back their ambition',
        '+16 bond · reduce resentment',
        () => {
          update(16, -14);
          p.rank = Math.min(5, p.rank + 1);
          w.people
            .filter((q) => q !== p && q.alive && q.bond > 65)
            .forEach((q) => (q.grudge = bound(q.grudge + 6)));
          return `${p.name} moves closer to a lifelong ambition. Other friends notice who you favor.`;
        },
        { once, trait: 0 },
      );
      add(
        group,
        'vie' + i,
        young ? 'Challenge them' : 'Compete for a promotion',
        'Gain merit · risk a feud',
        () => {
          update(-12, 24);
          s.promotionMerit = bound((s.promotionMerit ?? 0) + 12);
          return `${p.name} vows to catch up. +12 merit.`;
        },
        { once, trait: 1, age: 6 },
      );
      if (p.secret && p.bond >= 60)
        add(
          group,
          'secret' + i,
          'Hear a confession',
          'Unlock council evidence',
          () => {
            p.secret = false;
            w.scandal += 1;
            return `${p.name} reveals that a governor owns the rival port. You have proof.`;
          },
          { once, trait: 2, age: 13 },
        );
      if (p.grudge > 0 && w.traits[0] >= 2)
        add(
          group,
          'peace' + i,
          'Offer a public apology',
          'Compassion · end the feud',
          () => {
            update(30, -100);
            return `${p.name} accepts your apology.`;
          },
          { once },
        );
    });
    const children = s.relationships.filter((r) => r.isChild && r.alive !== false);
    for (const child of children)
      add(
        'Succession',
        'heir' + child.id,
        'Name ' + child.name,
        'The other children may contest your will',
        () => {
          w.succession = child.id;
          w.split = false;
          s.relationships = s.relationships.map((r) =>
            r.id === child.id ? { ...r, affinity: bound(r.affinity + 15) } : r,
          );
          return `${child.name} is first in line to inherit the estate.`;
        },
        { once: 'will', reason: w.succession === child.id ? 'Chosen heir' : '' },
      );
    if (w.split)
      add(
        'Succession',
        'mediate',
        'Hold a family council',
        'Restore the estate before succession',
        () => {
          w.split = false;
          w.succession = undefined;
          return 'The family agreed to share the estate.';
        },
        { cost: 1800 },
      );
  }
  if (desk === 'Work') {
    const role = careers[w.role];
    if (role) {
      const task = (risk: boolean) => {
        const win =
          !risk ||
          hash(w.seed + ':' + year) % 100 < Math.min(95, 30 + w.practice * 4 + s.stats.charisma / 2);
        const fee = win ? (risk ? 1600 : 420) * (w.rank + 1) : 0;
        s.credits += fee;
        w.practice += win ? (risk ? 2 : 1) : 0;
        w.rank = Math.min(2, Math.floor(w.practice / 3));
        Object.assign(s, applyAttributeModPatch(s, { charisma: win ? 3 : 1, morale: win ? 5 : -3 }));
        if (w.role === 3 && risk && win) w.scandal++;
        if (w.role === 4 && win) w.votes = bound(w.votes + 5);
        return win
          ? `${role[risk ? 2 : 1]} earned ${fee} cr. ${role[w.rank ? 2 + w.rank : 0]} · ${w.practice} experience.`
          : 'The project fell through. Your standing suffered.';
      };
      add(role[0], 'gig', role[1], 'Reliable work · +1 experience', () => task(false), {
        once: 'gig',
        age: 17,
        trait: 0,
      });
      add(role[0], 'premiere', role[2], 'Riskier · +2 experience on success', () => task(true), {
        once: 'gig',
        age: 17,
        trait: 1,
      });
    }
    careers.forEach(([title], i) => {
      if (i !== w.role)
        add(
          'Choose a vocation',
          'job' + i,
          title,
          role ? 'Change paths and restart at entry level' : 'Paid alongside your main career',
          () => {
            w.role = i;
            w.rank = 0;
            w.practice = 0;
            return `Signed your first ${title.toLowerCase()} contract.`;
          },
          { age: 17, once: 'job' },
        );
    });
    for (const f of w.firms) {
      const group = industries[f.kind];
      if (f.crisis) {
        add(
          group,
          'settle' + f.kind,
          'Settle the strike',
          'Restart production',
          () => {
            f.crisis = false;
            return 'Staff agreed to return.';
          },
          { cost: 600 * f.staff, trait: 0, age: 17 },
        );
        continue;
      }
      const act = { age: 17, once: 'firm' + f.kind };
      if (f.staff < 8)
        add(
          group,
          'hire' + f.kind,
          'Hire staff',
          'Higher output and payroll',
          () => {
            f.staff++;
            return `${group} now employs ${f.staff}.`;
          },
          { ...act, cost: 600 },
        );
      if (f.product < 4)
        add(
          group,
          'design' + f.kind,
          'Develop a product',
          'Improve revenue per site',
          () => {
            f.product++;
            return `Product series ${f.product} launches.`;
          },
          { ...act, cost: 2200, trait: 2 },
        );
      if (f.sites < 4)
        add(
          group,
          'merge' + f.kind,
          'Buy a competitor',
          'Add another site',
          () => {
            f.sites++;
            return `${group} now operates ${f.sites} sites.`;
          },
          { ...act, cost: 9000 * f.sites, trait: 1 },
        );
    }
    industries.forEach((title, i) => {
      if (!w.firms.some((f) => f.kind === i))
        add(
          'Start a business',
          'firm' + i,
          title,
          'One employee and one site',
          () => {
            w.firms.push({ kind: i, staff: 1, product: 0, sites: 1, crisis: false, lastProfit: 0 });
            return `${title} opens on ${name}.`;
          },
          { age: 18, cost: 2500 + i * 500, trait: 1 },
        );
    });
    const tier = w.land[planet] ?? 0;
    if (tier < 5)
      add(
        name,
        'land',
        tier ? 'Develop ' + stages[tier] : 'Purchase land',
        'Earn rent and local support',
        () => {
          w.land[planet] = tier + 1;
          w.votes = bound(w.votes + 6);
          return `${name} · ${stages[tier]} established.`;
        },
        { age: 18, cost: [1500, 3000, 7500, 15000, 24000][tier], once: 'land' + planet },
      );
  }
  if (desk === 'Council') {
    const group = 'Local assembly';
    const leader = w.people[0];
    const opposition = 40 + Math.min(30, Math.floor(leader.grudge / 3));
    add(
      group,
      'canvass',
      'Hold a listening tour',
      '+12 support',
      () => {
        w.votes = bound(w.votes + 12);
        return 'Residents endorse your platform.';
      },
      { trait: 0, age: 17, once: 'canvass' },
    );
    for (const p of w.people.filter((p) => p.alive && !w.coalition.includes(p.id)))
      add(
        group,
        'ally' + p.id,
        'Recruit ' + p.name,
        'Secret pact · +18 support',
        () => {
          w.coalition.push(p.id);
          w.votes = bound(w.votes + 18);
          return `${p.name} agrees to a private coalition.`;
        },
        { age: 17, reason: p.bond < 60 ? '60 bond required' : '' },
      );
    if (w.scandal)
      add(
        group,
        'expose',
        'Expose the port scandal',
        'Gain 25 support at the cost of trust',
        () => {
          w.votes = bound(w.votes + 25);
          w.scandal--;
          leader.grudge = bound(leader.grudge + 20);
          return 'The council chair resigns. Your rival suspects you.';
        },
        { age: 17, trait: 1 },
      );
    if (w.traits[1] >= 3)
      add(
        group,
        'whip',
        'Call in political favors',
        'Ambitious · +15 support, +5 corruption',
        () => {
          w.votes = bound(w.votes + 15);
          s.politicalCorruption = bound(s.politicalCorruption + 5);
          return 'Delegates back you behind closed doors.';
        },
        { once: 'whip', age: 17 },
      );
    if (!w.office)
      add(
        group,
        'vote',
        'Call a no-confidence vote',
        `Need ${opposition} support to take office`,
        () => {
          w.office = w.votes >= opposition;
          w.votes = bound(w.votes - 5);
          return w.office
            ? `${s.name} wins the local chair. +1,500 cr each year.`
            : 'You lost the vote and five supporters.';
        },
        { once: 'vote', age: 18 },
      );
    if (w.office && s.galacticState && s.sandboxRules?.history !== 'fixed') {
      for (const id of territorialGovernments(s, c, w)) {
        if (id === s.factionId) continue;
        const target = c.factions.find((f) => f.id === id)?.name ?? id;
        add(
          'Foreign policy',
          'sanction-' + id,
          'Sanction ' + target,
          'Spend 15 support to weaken their government before the next crisis',
          () => {
            const g = s.galacticState!;
            const power = g.factionPowerBalance;
            s.galacticState = { ...g, factionPowerBalance: { ...power, [id]: (power[id] ?? 0) - 15 } };
            w.votes -= 15;
            return `The council approved sanctions against ${target}.`;
          },
          { age: 18, once: 'sanction', reason: w.votes < 15 ? 'Need 15 support' : '' },
        );
      }
    }
    if (!w.faction) {
      add(
        'Charter',
        'found',
        'Found a faction',
        'Create a civic faction alongside your allegiance',
        () => {
          w.faction = {
            name: charter.name.trim().slice(0, 28),
            emblem: charter.emblem,
            ideology: charter.ideology,
            government: charter.government,
            leader: s.name,
            worlds: [],
          };
          return `${w.faction.name} ratified its charter.`;
        },
        {
          age: 18,
          cost: 5000,
          reason: !charter.name.trim()
            ? 'Enter a name'
            : !w.office
              ? 'Win the assembly vote first'
              : '',
        },
      );
    } else {
      const f = w.faction;
      if (f.leader !== s.name)
        add(
          'Charter',
          'lead',
          'Stand for leadership',
          'Regain your seat with 50 support',
          () => {
            f.leader = s.name;
            return 'Members returned you to leadership.';
          },
          { age: 18, reason: w.votes < 50 ? '50 support required' : '' },
        );
      if (!f.worlds.includes(planet))
        add(
          'Charter',
          'referendum',
          'Hold a referendum on ' + name,
          'Transfer local control · spend 25 support',
          () => {
            f.worlds.push(planet);
            changeControl(s, planet, 'player_union');
            w.votes -= 25;
            return `${name} joined ${f.name}. Its allegiance has changed on the map.`;
          },
          {
            age: 18,
            cost: 3000,
            reason:
              s.sandboxRules?.history === 'fixed'
                ? 'Historical borders locked'
                : !w.office || w.votes < 55 || f.leader !== s.name
                  ? 'Chair, leadership and 55 support required'
                  : '',
          },
        );
      if (f.ideology === 0)
        add(
          'Charter',
          'solidarity',
          'Fund public services',
          'Solidarity · +20 support, +8 morale',
          () => {
            w.votes = bound(w.votes + 20);
            Object.assign(s, applyAttributeModPatch(s, { morale: 8 }));
            return 'Residents celebrate the new clinics.';
          },
          { age: 18, cost: 500, once: 'aid' },
        );
    }
  }
  if (desk === 'Frontier') {
    const v = w.survey;
    if (!v) {
      const arch = ensureArchaeologyState(s);
      const sector = UNKNOWN_REGIONS_SECTORS_CATALOG[w.trips % UNKNOWN_REGIONS_SECTORS_CATALOG.length];
      const limit = {
        age: 16,
        cost: sector.cost,
        reason: arch.lastExpeditionYear === year ? 'Already explored this year' : '',
      };
      specialists.forEach((title, i) =>
        add(
          sector.name,
          'launch' + i,
          'Bring a ' + title,
          [
            'Two extra supplies',
            'Reinforced hull and safe salvage',
            'Recover supplies in alien groves',
          ][i],
          () => {
            w.survey = launch(s, w, sector.name, i);
            s.archaeology = { ...arch, lastExpeditionYear: year };
            return 'Survey underway. Choose an adjacent route.';
          },
          limit,
        ),
      );
      add(
        sector.name,
        'auto',
        'Auto-resolve survey',
        'Use your ship, crew and skills for a single roll',
        () => native(launchUnknownRegionsExpedition(s, sector.id)),
        { ...limit, native: true },
      );
    } else {
      if (v.puzzle != null)
        puzzleOptions(v).forEach((x) =>
          add(
            'Vault',
            'solve' + x,
            String(x),
            'Next pulse',
            () => {
              solve(v, x, w);
              return v.hull ? v.log : dock(s, w);
            },
            { ap: 0 },
          ),
        );
      else
        v.map[v.path.length]?.forEach((site, i) => {
          if (reachable(v, i))
            add(
              'Choose a route',
              'move' + i,
              ['Left', 'Center', 'Right'][i] + ' · ' + site,
              `${fuelCost(site)} supplies`,
              () => {
                move(v, i, w);
                return v.hull ? v.log : dock(s, w);
              },
              { ap: 0 },
            );
        });
      add(
        'Return',
        'dock',
        'Return to port',
        `Bank ${v.cargo.toLocaleString()} cr and discoveries`,
        () => dock(s, w),
        { ap: 0 },
      );
    }
    if (w.traits[2] >= 3 && w.clues.length < 3 && !v)
      add(
        'Investigation',
        'research',
        'Decode a lost record',
        'Curious · recover one missing clue',
        () => {
          const clue = clues.find((x) => !w.clues.includes(x))!;
          w.clues.push(clue);
          return clue;
        },
        { age: 13, once: 'decode', cost: 550 },
      );
    if (w.clues.length >= 3 && !w.solved)
      mysteryAnswers.forEach((answer, i) =>
        add(
          'What sent the signal?',
          'answer' + i,
          answer,
          'One theory per year',
          () => {
            if (i !== 1) return 'The timeline contradicts your theory. Try again next year.';
            w.solved = true;
            s.credits += 7500;
            w.finds.push('Beacon of the lost colony');
            return 'The missing crew escaped inside the moon. Their families award you 7,500 cr.';
          },
          { once: 'theory' },
        ),
      );
  }
  if (desk === 'League') {
    const l = w.league;
    if (!l.sponsor)
      for (const i of [1, 2])
        add(
          'Team contract',
          'sponsor' + i,
          i === 1 ? 'Portside Motors' : 'Helix Racing',
          i === 1 ? '500 cr per race' : '2,000 cr per win',
          () => {
            l.sponsor = i;
            return 'Contract signed through the end of the season.';
          },
          { age: 16, ap: 0 },
        );
    if (!s.racingState?.ownedRacer)
      for (const chassis of RACER_CHASSIS_CATALOG)
        add(
          'Purchase a racer',
          chassis.id,
          chassis.name,
          'Speed ' + chassis.baseSpeed,
          () => native(purchaseRacerChassis(s, chassis.id)),
          { age: 16, ap: 0, native: true, cost: chassis.cost },
        );
    else {
      const track = RACING_CIRCUITS_CATALOG[l.round];
      add(
        'Next round',
        'race',
        track.name,
        `Difficulty ${track.difficulty} · ${track.firstPrize.toLocaleString()} cr first prize`,
        () => native(enterCircuitRace(s, track.id)),
        {
          native: true,
          age: 16,
          cost: track.entryFee,
          reason: s.racingState.lastRaceYear === year ? 'Next race opens next year' : '',
        },
      );
    }
  }
  if (desk === 'Legacy') {
    add(
      'Family album',
      'photo',
      'Take a family portrait',
      'Keep a snapshot of your household',
      () => {
        const family = s.relationships
          .filter(
            (r) => (r.married || r.isChild || /parent|guardian/i.test(r.role)) && r.alive !== false,
          )
          .slice(0, 5);
        const photos = [
          { name: s.name, age: s.age, species: s.speciesId },
          ...family.map((r) => ({ name: r.name, age: r.age ?? 0, species: r.speciesId ?? 'human' })),
        ];
        w.photos = [
          ...w.photos,
          ...photos.map((p) => ({ ...p, label: `Household · age ${s.age}`, faction: s.factionId })),
        ].slice(-24);
        return 'Household portraits saved.';
      },
      { ap: 0, once: 'portrait' },
    );
    if (w.rare)
      add(
        'Rare encounter',
        'sun',
        'Record the violet sun',
        'Keep its spectrum in your museum',
        () => {
          w.rare = undefined;
          w.finds.push('Violet starlight');
          return 'Your prism captures the last violet ray.';
        },
        { ap: 0 },
      );
  }
  return {
    options: list.map(({ run, ...view }) => view),
    perform(id: string) {
      const action = list.find((a) => a.id === id);
      if (!action || action.locked)
        return { state, message: action?.locked || 'Choice no longer available.', success: false };
      const text = action.run();
      if (external) return external;
      return { state: finishWorld(s, w, text), message: text, success: true };
    },
  };
}
