import { lifePriorities } from './lifePriorities';
import { computeTabBadges } from './navigation';
import { buildTodayPriorityDeck, setPinnedTodayGoal } from './todayDeck';
import assert from 'node:assert/strict';
import { before, test } from 'node:test';
import { readFile } from 'node:fs/promises';
import { BASE_CATALOG } from './catalog';
import {
  ageUpYear,
  continueAsChild,
  createCharacter,
  hydrateCatalogForEra,
  migrateCharacterState,
} from './engine';
import {
  advanceBeacon,
  beaconBrief,
  commandRole,
  drill,
  memorialId,
  readBeacon,
  salute,
  takeExam,
  type Order,
} from './beacon';
import {
  applyMilitaryBattleOutcome,
  createMilitaryBattleSession,
  ensureMilitarySquadmates,
  pickSupport,
  recruitReplacementSquadmate,
} from './militaryCombat';
import { dutyRoster, serve } from './serviceRecord';
import { contacts } from './letters';
import { invitations, visitHome } from './homecoming';
import { resolveCourtMartialAppeal } from './recoveryArcs';
import type { CharacterState as Life, GameCatalog, MilitaryBattleSession } from './types';

let c: GameCatalog;
before(async () => {
  c = await hydrateCatalogForEra(BASE_CATALOG, 'clone_wars', {
    fetcher: async (u) =>
      JSON.parse(await readFile('public/' + u.replace(/^(.\/|\/)/, ''), 'utf8')),
  });
});
const reload = (s: Life) => migrateCharacterState(JSON.parse(JSON.stringify(s)))!;
function captain(): Life {
  return createCharacter(
    c,
    {
      name: 'Ari Venn',
      eraId: 'clone_wars',
      startingYear: -22,
      startingAge: 28,
      factionId: 'galactic_republic',
      speciesId: 'human',
      homeworld: 'Ryloth',
      beaconStart: true,
      livingGalaxy: true,
    },
    () => 0.42,
  );
}
function mission(
  s: Life,
  id: Order = 'guard',
  outcome: MilitaryBattleSession['outcome'] = 'victory',
) {
  const plan = beaconBrief(s, c)!.plans.find((p) => p.id === id)!;
  assert.equal(plan.blocked, '');
  const session = pickSupport(
    s,
    createMilitaryBattleSession(s, plan.deployment, c, () => 0.42),
    'sol',
  );
  return { ...session, outcome };
}
const resolve = (s: Life, m: MilitaryBattleSession, roll = 0.85) =>
  applyMilitaryBattleOutcome(s, m, c, () => roll).state;
const fight = (s: Life, id: Order = 'guard') => resolve(s, mission(s, id));
function refresh(s: Life) {
  return advanceBeacon({
    ...s,
    currentYear: s.currentYear + 1,
    age: s.age + 1,
    actionsRemaining: 3,
    militaryCombat: { ...s.militaryCombat!, deploymentsUsedThisYear: 0 },
  });
}
test('beacon uses the serving rank and theater with eight distinct command orders', () => {
  const s = captain();
  assert.equal(s.currentJobId, 'cw_rep_naval_captain');
  assert.equal(s.beacon?.place, 'Ryloth');
  const roles = [
    'Recruit',
    'Trooper',
    'Sergeant',
    'Captain',
    'Commander',
    'General',
    'Admiral',
    'Grand Admiral',
  ];
  const orders = roles.map((title, i) =>
    commandRole({
      ...c.jobs[0],
      title,
      rankLabel: title,
      rankTier: [1, 2, 3, 6, 8, 11, 12, 14][i],
    }),
  );
  assert.deepEqual(
    orders.map((r) => r[0]),
    roles,
  );
  assert.equal(new Set(orders.map((r) => r[1])).size, 8);
  const cadet = {
    ...s,
    beacon: undefined,
    currentJobId: 'cw_rep_clone_trooper',
    highestRankTier: 15,
  };
  assert.equal(beaconBrief(cadet, c)?.theater, 'ground');
  assert.equal(beaconBrief(cadet, c)?.rank, 'Trooper');
  const transferred = { ...fight(cadet), currentJobId: 'cw_rep_fleet_admiral' };
  assert.equal(beaconBrief(transferred, c)?.theater, 'space');
  assert.equal(transferred.beacon?.rescued, 12);
  assert.equal(beaconBrief({ ...s, currentJobId: null }, c), undefined);
  assert.equal(beaconBrief({ ...s, currentJobId: 'cw_rep_senate_aide' }, c), undefined);
});
test('three real combat commits pay once, respect deployment limits and return home five years later', () => {
  const s = captain(),
    first = mission(s),
    a = reload(resolve(s, first));
  assert.equal(a.beacon?.rescued, 12);
  assert.equal(a.beacon?.fuel, 3);
  assert.equal(a.actionsRemaining, s.actionsRemaining - 1);
  assert.equal(resolve(a, first), a);
  assert.equal(resolve(a, { ...first, id: 'another-id' }), a);
  const b = fight(a);
  assert.ok(beaconBrief(b, c)?.plans.every((p) => p.blocked));
  const next = ageUpYear(b, c, () => 0.93);
  assert.equal(next.beacon?.fuel, 3);
  assert.equal(next.beacon?.ammo, 5);
  const r = refresh(b);
  const final = mission(r);
  const end = reload(resolve(r, final));
  assert.equal(end.beacon?.rescued, 36);
  assert.equal(end.homecoming?.standing, 6);
  assert.match(end.homecoming!.album[0].text, /spanner/);
  assert.equal(resolve(end, final), end);
  assert.deepEqual(
    end.galacticState!.planetControlOverrides ?? {},
    s.galacticState?.planetControlOverrides ?? {},
  );
  const letter = advanceBeacon({ ...end, currentYear: end.currentYear + 5 });
  assert.match(letter.homecoming!.album[0].text, /school radio/);
  assert.equal(advanceBeacon(letter), letter);
  const child = continueAsChild(
    {
      ...letter,
      alive: false,
      relationships: [
        {
          id: 'c',
          name: 'Sol',
          role: 'Child',
          isChild: true,
          species: 'Human',
          age: 16,
          affinity: 80,
        },
      ],
    },
    'c',
    c,
    () => 0.5,
  ).state;
  assert.equal(child.beacon, undefined);
  assert.match(child.homecoming!.album[0].text, /school radio/);
});
test('retreat spends stores without filling seats, replay and stale missions are inert', () => {
  const s = captain(),
    m = mission(s, 'break', 'retreat');
  const out = resolve(s, m);
  assert.equal(out.beacon?.stage, 0);
  assert.equal(out.beacon?.rescued, 0);
  assert.equal(out.beacon?.fuel, 4);
  assert.equal(out.beacon?.ammo, 3);
  assert.equal(resolve(out, m), out);
  const old = refresh(s);
  assert.equal(resolve(old, m), old);
  const invalid = { ...s, beacon: { ...s.beacon!, fuel: 0 } };
  assert.equal(resolve(invalid, m), invalid);
  assert.equal(resolve({ ...s, actionsRemaining: 0 }, m).credits, s.credits);
  assert.equal(readBeacon({ ...s.beacon!, stage: 88 }), undefined);
  assert.equal(readBeacon({ ...s.beacon!, rescued: 37 }), undefined);
  assert.equal(readBeacon({ ...s.beacon!, fuel: -2 }), undefined);
});
test('drill, exam, and a visit change the actual combat roster and mission bonuses', () => {
  const s = captain();
  const trained = reload(drill(s, c, 'sol'));
  assert.equal(trained.beacon?.fuel, 6);
  assert.equal(drill(trained, c, 'orin'), trained);
  assert.equal(drill(s, c, 'invalid'), s);
  assert.equal(ensureMilitarySquadmates(trained)[0].trust, 60);
  const guest = invitations(trained).find((v) => v.person?.name === 'Nia Sol')!;
  const visit = visitHome(trained, guest.key, 'first');
  assert.ok(ensureMilitarySquadmates(visit)[0].trust > 60);
  const failed = takeExam(s, c, 'burn');
  assert.equal(takeExam(failed, c, 'signal'), failed);
  const passing = reload(takeExam(trained, c, 'signal'));
  assert.equal(takeExam(passing, c, 'signal'), passing);
  assert.equal(passing.promotionMerit, (trained.promotionMerit ?? 0) + 5);
  assert.equal(
    mission(passing, 'command').playerAttackBonus,
    mission(trained, 'command').playerAttackBonus + 3,
  );
  const busy = { ...s, pendingTransitionId: 'busy' };
  assert.equal(drill(busy, c, 'sol'), busy);
  assert.equal(takeExam(busy, c, 'signal'), busy);
});
test('requisition creates an appealable charge and a crew refusal, including after reload', () => {
  const s = fight(captain());
  const seizure = mission(s, 'seize', 'retreat');
  const r = reload(resolve(s, seizure));
  assert.match(r.pendingCourtMartial!.charge, /Ryloth/);
  assert.equal(r.beacon?.rescued, 12);
  assert.ok(beaconBrief(r, c)!.plans.every((p) => p.blocked));
  const cleared = resolveCourtMartialAppeal(refresh(r), 'personal_defense', c, () => 0).state;
  assert.ok(!cleared.pendingCourtMartial);
  assert.match(beaconBrief(cleared, c)!.plans.find((p) => p.id === 'command')!.blocked, /refuses/);
  assert.equal(beaconBrief(cleared, c)!.plans[0].blocked, '');
});
test('protecting the squad prevents a death, a vigil follows the fallen even after a replacement', () => {
  const s = refresh(fight(fight(captain())));
  const battle = mission(s, 'command', 'defeat');
  const safe = resolve(s, { ...battle, objectiveId: 'protect_squad' }, 0);
  assert.equal(ensureMilitarySquadmates(safe)[0].status, 'wounded');
  assert.equal(ensureMilitarySquadmates(refresh(safe))[0].status, 'ready');
  const loss = resolve(s, battle, 0);
  const m = loss.militaryCombat!.kiaMemorials![0];
  assert.equal(m.name, 'Nia Sol');
  assert.ok(!contacts(loss).some((v) => v.name === m.name));
  assert.equal(dutyRoster(loss)[0], 'Relief officer');
  const recruit = recruitReplacementSquadmate(loss, 'sol', () => 0.36);
  const member = ensureMilitarySquadmates(recruit)[0];
  const assignment = serve(
    recruit,
    c.jobs.find((j) => j.id === s.currentJobId),
    0,
  );
  assert.ok(assignment.serviceRecord?.last.startsWith(member.name));
  assert.ok(!assignment.serviceRecord?.last.includes('Nia Sol'));
  assert.ok(contacts(assignment).some((v) => v.name === member.name && v.id === 'unit:0:r1'));
  assert.equal(recruitReplacementSquadmate(recruit, 'sol'), recruit);
  assert.ok(!contacts(recruit).some((v) => v.id === 'unit:0'));
  const vigil = reload(salute(recruit, memorialId(m)));
  assert.equal(salute(vigil, memorialId(m)), vigil);
  assert.match(vigil.homecoming!.album[0].title, /Nia Sol/);
  assert.equal(ensureMilitarySquadmates(vigil)[0].tours, 0);
});

test('rescue progress, appeals and pinned ship goals use the same destinations after a reload', () => {
  const start = captain();
  const s = reload(setPinnedTodayGoal(fight(start), 'own_starship'));
  const deck = buildTodayPriorityDeck(s, c).cards;
  const life = lifePriorities(s, c);
  const rescue = deck.find(card => card.id === 'today_beacon')!;
  assert.equal(rescue.target.routeKey, 'beacon');
  assert.equal(rescue.target.scrollToId, 'beacon-command');
  assert.match(rescue.meta, /12\/36/);
  assert.match(life.find(item => item.key === 'beacon')!.detail, /12 of 36/);
  const goal = deck.find(card => card.tier === 'goal')!;
  assert.equal(goal.target.tab, 'assets');
  assert.equal(goal.target.scrollToId, 'starships-panel');
  assert.equal(life.find(item => item.key === goal.target.routeKey)?.title, goal.title);
  const charged = reload(resolve(s, mission(s, 'seize', 'retreat')));
  const pending = buildTodayPriorityDeck(charged, c).cards;
  assert.ok(!pending.some(card => card.id === 'today_beacon'));
  const court = pending.find(card => card.id === 'today_court_martial')!;
  assert.equal(court.target.routeKey, 'tribunal');
  assert.equal(court.target.tab, 'assets');
  assert.equal(court.target.scrollToId, 'recovery-and-alias-panel');
  assert.ok(lifePriorities(charged, c).some(item => item.key === 'tribunal' && item.urgent));
  assert.equal(computeTabBadges(charged, c).assets.alert, true);
  assert.equal(computeTabBadges(start, c).assets.count, 0);
});
