import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BASE_CATALOG } from './catalog';
import { buildCatalogForEra } from './testCatalog';
import { createCharacter } from './engine';
import {
  announceTies,
  archiveCloseTiesForHeir,
  finishedCloseTies,
  getActiveWartimeCallback,
  getCloseTieBactaAssist,
  honorAncestralTie,
  resolveWartimeCallback,
} from './closeTies';
import { followUpBactaDossier, letter, openingConvoy, visitClinic } from './bacta';
import { advanceWinds, findBacta, sendBacta } from './freight';
import { deriveCrossSystemRipples, redeemCrossSystemFavor } from './crossSystemRipples';
import {
  advanceExpansionPackStep,
  evaluateLegacyScenarioStatuses,
  getAvailableExpansionPacks,
  syncLegacyScenarioBadges,
} from './expansionPacks';
import { continueAsChild } from './dynastySuccession';
import { migrateCharacterState } from './simulation/saveGame';
import type { CharacterState, RelationshipRecord } from './types';

const cloneWarsCatalog = buildCatalogForEra('clone_wars');
const defaultEra = BASE_CATALOG.eras[0];
const catalog = buildCatalogForEra(defaultEra.id);

function makeLife(overrides: Partial<CharacterState> = {}, cat = catalog, eraId = defaultEra.id): CharacterState {
  const era = BASE_CATALOG.eras.find((e) => e.id === eraId) ?? defaultEra;
  const base = createCharacter(
    cat,
    {
      name: 'Kaelen Voss',
      eraId: era.id,
      speciesId: era.speciesPool[0].id,
      factionId: era.defaultFactionId,
      startingAge: 18,
      sandboxRules: { difficulty: 'standard', startingAge: 18 },
    },
    () => 0.4
  );
  return {
    ...base,
    age: 28,
    credits: 4000,
    peakCredits: 4000,
    actionsRemaining: 6,
    maxActionsPerYear: 6,
    pendingEventId: null,
    pendingTransitionId: null,
    pendingCareerMilestoneId: null,
    stats: { ...base.stats, morale: 55, health: 94, combat: 45, intellect: 50, charisma: 50 },
    ...overrides,
  };
}

function finishedContact(
  ownerId: string,
  id: string,
  name: string,
  role: RelationshipRecord['role'],
  kind: 'academy' | 'work' | 'rival' | 'family' | 'child' | 'home' | 'friend',
  path: 'give' | 'learn' = 'give',
  affinity = 78
): RelationshipRecord {
  return {
    id,
    name,
    role,
    species: 'Human',
    speciesId: 'human',
    age: 28,
    affinity,
    alive: true,
    closeTie: { owner: ownerId, kind, started: 22, path, decided: 24, finished: 26 },
  };
}

test('v7.9 Close Ties wartime callbacks fire on active crisis or high heat, resolve once, and stay non-blocking', () => {
  const base = makeLife({ galactic_heat: 52 });
  const coworker = finishedContact(base.id, 'rel_work_1', 'Taro Lin', 'Coworker', 'work', 'give');
  const withTie: CharacterState = { ...base, relationships: [coworker] };

  const active = getActiveWartimeCallback(withTie);
  assert.ok(active, 'expected wartime callback when heat >= 45');
  assert.equal(active.contact.id, 'rel_work_1');
  assert.equal(active.crisisTitle, 'Sector Crackdown');

  // Non-blocking chronicle announcement does not set pendingEventId
  const announced = announceTies(withTie);
  assert.equal(announced.pendingEventId, null);
  assert.ok(announced.chronicle[0]?.id.startsWith('ties_war_'));

  // Accept lowers heat, raises standing/morale, and prevents duplicate fire
  const accepted = resolveWartimeCallback(announced, coworker.id, 'accept');
  assert.equal(accepted.success, true);
  assert.equal(accepted.state.galactic_heat, 42);
  assert.equal(getActiveWartimeCallback(accepted.state), undefined);

  // Guard: challenge mode suppresses wartime callbacks
  const challengeLife: CharacterState = {
    ...withTie,
    sandboxRules: { ...withTie.sandboxRules, challenge: 0 },
  };
  assert.equal(getActiveWartimeCallback(challengeLife), undefined);

  // Send aid option spends 200 cr, increases bond & morale, and grants +1 bonus AP
  const withCrisis = makeLife({
    credits: 1000,
    galacticState: {
      ...base.galacticState!,
      activeCrises: [
        {
          id: 'crisis_test_79',
          templateId: 'hyperlane_blockade',
          category: 'blockade',
          title: 'Outer Rim Cordon',
          summary: 'A regional blockade.',
          eraId: base.eraId,
          startedYear: base.currentYear,
          yearsElapsed: 0,
          totalYears: 3,
          challengerFactionId: 'hutt_cartel',
          defenderFactionId: base.factionId,
          worldsAtStake: [{ planetId: 'ryloth', planetName: 'Ryloth' }],
          escalation: 60,
          playerInterventionCount: 0,
          playerStanceTakenThisYear: null,
        },
      ],
    },
  });
  const rivalFriend = finishedContact(withCrisis.id, 'rel_riv_1', 'Sera Vane', 'Friend', 'rival', 'give', 70);
  const crisisState: CharacterState = { ...withCrisis, relationships: [rivalFriend] };
  const aidRes = resolveWartimeCallback(crisisState, rivalFriend.id, 'send_aid');
  assert.equal(aidRes.success, true);
  assert.equal(aidRes.state.credits, 800);
  assert.equal(aidRes.state.actionsRemaining, crisisState.actionsRemaining + 1);
  assert.equal(aidRes.state.relationships[0].affinity, 80);
});

test('v7.9 House Ties Archive transfers completed Close Ties on continueAsChild and honors once per heir', () => {
  const parent = makeLife({ age: 52, currentYear: 10 });
  const friend = finishedContact(parent.id, 'rel_f1', 'Ina West', 'Friend', 'friend', 'give', 84);
  const rivalTruce = finishedContact(parent.id, 'rel_r1', 'Dax Ordo', 'Friend', 'rival', 'give', 68);
  const child: RelationshipRecord = {
    id: 'child_heir_1',
    name: 'Mira Voss',
    role: 'Child',
    species: 'Human',
    speciesId: 'human',
    age: 22,
    affinity: 85,
    alive: true,
    isChild: true,
  };
  const parentFull: CharacterState = { ...parent, relationships: [friend, rivalTruce, child] };

  const archived = archiveCloseTiesForHeir(parentFull);
  assert.equal(archived?.length, 2);
  assert.ok(archived?.some((e) => e.contactName === 'Dax Ordo' && e.truceMade === true));

  const succ = continueAsChild(parentFull, child.id, catalog);
  assert.ok(succ.success && succ.state, 'expected succession to succeed');
  const heir = succ.state!;
  assert.equal(heir.closeTieArchive?.length, 2);

  // Round-trip save migration preserves closeTieArchive & closeTieCallbacks
  const reloaded = migrateCharacterState(JSON.parse(JSON.stringify(heir)))!;
  assert.equal(reloaded.closeTieArchive?.length, 2);

  const firstEntryId = reloaded.closeTieArchive![0].id;
  const honored = honorAncestralTie(reloaded, firstEntryId);
  assert.equal(honored.success, true);
  assert.equal(honored.state.credits, reloaded.credits + 350);

  // Second honor attempt by the same heir is rejected
  const second = honorAncestralTie(honored.state, reloaded.closeTieArchive![1].id);
  assert.equal(second.success, false);
});

test('v7.9 Bacta Line Close Ties assist reduces fee/heat, boosts payout, and Relief Dossier invites Nera Venn or endows clinic', () => {
  const cwBase = openingConvoy(
    makeLife({ eraId: 'clone_wars', factionId: 'galactic_republic' }, cloneWarsCatalog, 'clone_wars'),
    cloneWarsCatalog
  );

  // Baseline without Close Tie assist
  const baselineOffer = findBacta(cwBase, cloneWarsCatalog);
  assert.ok(baselineOffer, 'expected opening Bacta Line offer');
  assert.equal(baselineOffer.fee, 100);
  assert.equal(baselineOffer.heatCost, 8);
  assert.equal(baselineOffer.tieAssist, undefined);

  // With completed work Close Tie assist
  const coworker = finishedContact(cwBase.id, 'rel_cw_work', 'Benn Tark', 'Coworker', 'work', 'give');
  const assistedLife: CharacterState = { ...cwBase, relationships: [coworker] };
  const assist = getCloseTieBactaAssist(assistedLife);
  assert.ok(assist);
  assert.equal(assist.feeDiscount, 50);
  assert.equal(assist.heatDiscount, 2);
  assert.equal(assist.payoutBonus, 40);

  const assistedOffer = findBacta(assistedLife, cloneWarsCatalog);
  assert.ok(assistedOffer);
  assert.equal(assistedOffer.fee, 50);
  assert.equal(assistedOffer.heatCost, 6);
  assert.equal(assistedOffer.reliefPayout, baselineOffer.reliefPayout + 40);

  // Dispatch scrub run, advance year to settle, visit clinic, then invite Nera Venn
  const shipped = sendBacta(assistedLife, cloneWarsCatalog, assistedOffer, 'scrub');
  assert.equal(shipped.credits, assistedLife.credits - 50);
  assert.equal(shipped.winds?.manifest?.bacta?.tieAssistName, 'Benn Tark');

  const settled = advanceWinds(
    shipped,
    { ...shipped, age: shipped.age + 1, currentYear: shipped.currentYear + 1 },
    cloneWarsCatalog
  );
  const mem = settled.winds?.archive?.[0];
  assert.ok(mem);
  assert.equal(mem.tieAssistName, 'Benn Tark');
  assert.ok(letter(mem).includes('Benn Tark'));

  const atClinic = visitClinic({ ...settled, currentPlanetId: mem.clinic });
  assert.equal(atClinic.winds?.archive?.[0].visited, true);

  const invited = followUpBactaDossier(atClinic, cloneWarsCatalog, mem.id, 'invite_nera');
  assert.equal(invited.success, true);
  assert.ok(invited.state.relationships.some((r) => r.id === 'rel_nera_venn' && r.affinity === 74));
  assert.equal(invited.state.winds?.archive?.[0].followUp, 'invited_nera');

  // Cannot follow up twice on the same convoy
  const dup = followUpBactaDossier(invited.state, cloneWarsCatalog, mem.id, 'endow_clinic');
  assert.equal(dup.success, false);

  // Separate endowment check on un-followed-up record
  const endowed = followUpBactaDossier(atClinic, cloneWarsCatalog, mem.id, 'endow_clinic');
  assert.equal(endowed.success, true);
  assert.equal(endowed.state.credits, atClinic.credits - 350);
  assert.equal(endowed.state.winds?.archive?.[0].followUp, 'endowed_clinic');
});

test('v7.9 Cross-System Ripples unlock and redeem Close Ties, Nera Venn Vouch, and Expansion Network favors', () => {
  const base = makeLife({ galactic_heat: 30, credits: 1000 });
  const r1 = finishedContact(base.id, 'c1', 'Aria Sol', 'Classmate', 'academy', 'give');
  const r2 = finishedContact(base.id, 'c2', 'Jor Dan', 'Friend', 'friend', 'give');
  const r3 = finishedContact(base.id, 'c3', 'Korr Vex', 'Friend', 'rival', 'give');

  const ready: CharacterState = {
    ...base,
    relationships: [r1, r2, r3],
    npcMemoryLedger: [
      {
        id: 'nera/crisis_ryloth/ryloth',
        npcName: 'Nera Venn',
        role: 'Port medic',
        factionId: base.factionId,
        planetId: 'ryloth',
        kind: 'favor',
        intensity: 72,
        originAge: 26,
        originYear: base.currentYear - 2,
        summary: 'No names left the dock.',
        resolved: false,
      },
    ],
    expansionPackState: {
      completedCounts: { museum_curator_provenance: 1, podracing_team_chief: 1 },
      activeChains: {},
      contestedRouteTags: [],
      unlockedLegacyBadges: [],
    },
  };

  const summary = deriveCrossSystemRipples(ready);
  const availIds = new Set(summary.ripples.filter((r) => r.status === 'available').map((r) => r.id));
  for (const id of [
    'favor_ties_intellect',
    'favor_ties_charisma',
    'favor_ties_rival_truce',
    'favor_bacta_nera_vouch',
    'favor_expansion_network',
  ]) {
    assert.ok(availIds.has(id), `expected ${id} to be available`);
  }

  // Redeem Nera Vouch and verify NPC memory is resolved and heat drops
  const neraRes = redeemCrossSystemFavor(ready, 'favor_bacta_nera_vouch');
  assert.equal(neraRes.success, true);
  assert.equal(neraRes.state.galactic_heat, 16);
  assert.equal(neraRes.state.npcMemoryLedger?.[0].resolved, true);

  // Redeem Rival Truce & Expansion Network
  const truceRes = redeemCrossSystemFavor(neraRes.state, 'favor_ties_rival_truce');
  assert.equal(truceRes.success, true);
  assert.equal(truceRes.state.stats.combat, ready.stats.combat + 4);

  const expRes = redeemCrossSystemFavor(truceRes.state, 'favor_expansion_network');
  assert.equal(expRes.success, true);
  assert.equal(expRes.state.credits, truceRes.state.credits + 600);
});

test('v7.9 ships 5 new 2-beat expansion packs and 2 new Legacy Challenge Scenarios', () => {
  let st = makeLife({
    speciesId: 'twilek',
    factionId: 'independent_civilian',
    actionsRemaining: 12,
    maxActionsPerYear: 12,
    credits: 5000,
  });

  const avail = getAvailableExpansionPacks(st, catalog);
  const newPackIds = [
    'museum_curator_provenance',
    'xenobiology_terraforming_survey',
    'podracing_team_chief',
    'rim_smuggler_shadow_trace',
    'twilek_ryloth_clan_charter',
  ];
  for (const pid of newPackIds) {
    const card = avail.find((c) => c.pack.id === pid);
    assert.ok(card, `expected new pack ${pid} to be available`);
    assert.equal(card.totalSteps, 2);
  }

  // Play Shadow Relief Corridor through both beats
  const b1 = advanceExpansionPackStep(st, 'rim_smuggler_shadow_trace', 'verify_beacon_drift', catalog);
  assert.equal(b1.success, true);
  assert.equal(b1.completed, false);
  const b2 = advanceExpansionPackStep(b1.state, 'rim_smuggler_shadow_trace', 'escort_generators', catalog);
  assert.equal(b2.success, true);
  assert.equal(b2.completed, true);
  st = b2.state;
  assert.ok(st.expansionPackState?.contestedRouteTags.includes('shadow_relief_corridor'));
  assert.ok(st.npcMemoryLedger?.some((m) => m.id === 'pack_shadow_fixer'));

  // Unlock both new legacy challenge scenarios (Bacta Lifeline + Circle of Trust)
  const r1 = finishedContact(st.id, 'lt1', 'A', 'Classmate', 'academy', 'give');
  const r2 = finishedContact(st.id, 'lt2', 'B', 'Friend', 'friend', 'give');
  const r3 = finishedContact(st.id, 'lt3', 'C', 'Coworker', 'work', 'learn');
  const withMilestones: CharacterState = {
    ...st,
    relationships: [r1, r2, r3],
    winds: {
      year: st.currentYear,
      net: 220,
      completed: 1,
      lane: '',
      regions: [],
      reports: [],
      archive: [
        {
          id: 'c1/ryloth',
          crisis: 'c1',
          clinic: 'ryloth',
          issuer: 'galactic_republic',
          era: st.eraId,
          choice: 'scrub',
          port: 'tatooine',
          payout: 220,
          year: st.currentYear - 1,
          author: st.name,
          visited: true,
        },
      ],
    },
  };

  assert.equal(finishedCloseTies(withMilestones).length, 3);
  const synced = syncLegacyScenarioBadges(withMilestones, catalog);
  const statuses = evaluateLegacyScenarioStatuses(synced, catalog);
  const bactaBadge = statuses.find((s) => s.id === 'legacy_bacta_lifeline');
  const tiesBadge = statuses.find((s) => s.id === 'legacy_circle_of_trust');
  assert.equal(bactaBadge?.unlocked, true);
  assert.equal(tiesBadge?.unlocked, true);
});
