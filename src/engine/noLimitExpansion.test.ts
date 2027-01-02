import {withFixtureCurrentAppointment,doCareerOperation,acknowledgeCareerCeremony} from '../testing/careerProofFixture';
import {ageUpYear} from './engine';
import {deferPromotionReminder} from './simulation/promotionOffer';
import {historicalApexGate} from './governance/historicalAuthority';
import assert from 'node:assert/strict';
import test from 'node:test';
import {buildCatalogForEra} from './testCatalog';
import { BASE_CATALOG } from './catalog';
import {
  bondWithLivingCompanion,
  buyGalacticCommodity,
  compileSagaHolocron,
  continueAsChild,
  createCharacter,
  createTacticalShowdownSession,
  forgeBeskarArmorSet,
  getAllGalacticCommodities,
  getAllLivingCompanions,
  getCargoHoldCapacity,
  getGalacticMarketQuotes,
  getLivingCompanionBonuses,
  installStarshipDeckModule,
  pickCompanionBanter,
  recruitLivingCompanion,
  resolveLivingCompanionQuest,
  sellGalacticCommodity,
  triggerCanonDivergence,
  tryConsumeBloodOathShield,
} from './engine';
import type { CharacterState } from './types';

const catalog = BASE_CATALOG;

function makeReadyCharacter(rng = Math.random): CharacterState {
  const base = createCharacter(catalog, {
    name: 'Orin Solari',
    gender: 'male',
    speciesId: 'human',
    eraId: 'clone_wars',
    factionId: 'galactic_republic',
    startingAge: 28,
    forceSensitive: true,
  }, rng);
  return {
    ...base,
    credits: 300_000,
    highestRankTier: 16,
    ownedStarshipIds: ['yt_1300_freighter'],
    stats: {
      ...base.stats,
      intellect: 88,
      combat: 86,
      charisma: 90,
      health: 92,
      morale: 85,
    },
  };
}

test('Living Companions: recruitment, loyalty quests, Blood-Oath death-save shield, showdown perks, and heirloom droid inheritance', () => {
  assert.ok(getAllLivingCompanions().length >= 6);

  let state = makeReadyCharacter();

  // Recruit astromech droid + veteran clone
  const r1 = recruitLivingCompanion(state, 'comp_r7_astromech');
  assert.equal(r1.success, true);
  state = r1.state;

  const r2 = recruitLivingCompanion(state, 'comp_clone_vet');
  assert.equal(r2.success, true);
  state = r2.state;

  // Banter & showdown support active
  const banter = pickCompanionBanter(state);
  assert.ok(banter && banter.line.length > 10);
  const showdown = createTacticalShowdownSession(state, 'duel');
  assert.ok(showdown.activeGearPerks.some((p) => p.includes('Crew Support')));

  // Bond to unlock Stage I quest (30 -> 44)
  const bond1 = bondWithLivingCompanion(state, 'comp_r7_astromech');
  assert.equal(bond1.success, true);
  state = bond1.state;

  // Duplicate briefing same year blocked
  const bondDup = bondWithLivingCompanion(state, 'comp_r7_astromech');
  assert.equal(bondDup.success, false);

  // Stage I quest -> pushes loyalty to 66; boost loyalty to 72 for Stage II Blood-Oath quest
  const q1 = resolveLivingCompanionQuest(state, 'comp_r7_astromech', 1, 'decrypt_together');
  assert.equal(q1.success, true);
  state = {
    ...q1.state,
    livingCompanions: {
      ...q1.state.livingCompanions!,
      roster: q1.state.livingCompanions!.roster.map((m) =>
        m.companionId === 'comp_r7_astromech' ? { ...m, loyalty: 72 } : m
      ),
    },
  };

  const q2 = resolveLivingCompanionQuest(state, 'comp_r7_astromech', 2, 'trust_spark');
  assert.equal(q2.success, true);
  state = q2.state;

  const bonuses = getLivingCompanionBonuses(state);
  assert.equal(bonuses.hasBloodOathShield, true);
  assert.equal(bonuses.bloodOathGuardianName, 'R7-K4 "Spark"');

  // Simulate fatal non-old-age blow -> Blood-Oath Shield intercepts & saves character
  const fatalState: CharacterState = {
    ...state,
    alive: false,
    causeOfDeath: 'Blaster ambush',
    stats: { ...state.stats, health: 0 },
  };
  const saved = tryConsumeBloodOathShield(fatalState);
  assert.equal(saved.alive, true);
  assert.ok(saved.stats.health >= 25);
  assert.equal(getLivingCompanionBonuses(saved).hasBloodOathShield, false);

  // Inherit across generations: Droid (R7-K4) persists as heirloom droid, mortal clone does not
  const withChild: CharacterState = {
    ...saved,
    relationships: [
      ...saved.relationships,
      {
        id: 'heir_comp_1',
        name: 'Kira Solari',
        role: 'Child',
        species: 'Human',
        age: 18,
        alive: true,
        affinity: 90,
      },
    ],
  };
  const heirRes = continueAsChild(withChild, 'heir_comp_1', catalog);
  assert.equal(heirRes.success, true);
  const heirRoster = heirRes.state.livingCompanions?.roster ?? [];
  assert.equal(heirRoster.length, 1);
  assert.equal(heirRoster[0].companionId, 'comp_r7_astromech');
  assert.equal(heirRoster[0].inheritedFromGeneration, 1);
  assert.equal(heirRoster[0].bloodOathUsed, false);
});

test('Galactic Commodities Exchange: dynamic biome quotes, cargo hold expansion, buy/sell profit, and heir inheritance', () => {
  assert.ok(getAllGalacticCommodities().length >= 8);

  let state = makeReadyCharacter();
  const baseCap = getCargoHoldCapacity(state);
  assert.equal(baseCap.capacity, 12);

  // Installing Hidden Smuggling Hold expands cargo capacity by +10 crates
  const modRes = installStarshipDeckModule(state, 'hidden_smuggling_hold');
  assert.equal(modRes.success, true);
  state = modRes.state;
  assert.equal(getCargoHoldCapacity(state).capacity, 22);

  // Buy Coaxium on Mustafar (volcanic surplus) and sell on Coruscant (core demand)
  const onVolcanic: CharacterState = { ...state, currentPlanetId: 'mustafar' };
  const volcanicQuotes = getGalacticMarketQuotes(onVolcanic, catalog);
  const coaxBuyQuote = volcanicQuotes.find((q) => q.def.id === 'coaxium_hyperfuel')!;

  const buyRes = buyGalacticCommodity(onVolcanic, catalog, 'coaxium_hyperfuel', 4);
  assert.equal(buyRes.success, true);
  assert.equal(getCargoHoldCapacity(buyRes.state).used, 4);

  const onCore: CharacterState = { ...buyRes.state, currentPlanetId: 'coruscant' };
  const coreQuotes = getGalacticMarketQuotes(onCore, catalog);
  const coaxSellQuote = coreQuotes.find((q) => q.def.id === 'coaxium_hyperfuel')!;
  assert.ok(
    coaxSellQuote.unitPrice > coaxBuyQuote.unitPrice,
    `Expected Coaxium to sell higher on Coruscant (${coaxSellQuote.unitPrice}) than Mustafar (${coaxBuyQuote.unitPrice})`
  );

  const sellRes = sellGalacticCommodity(onCore, catalog, 'coaxium_hyperfuel', 2);
  assert.equal(sellRes.success, true);
  assert.ok(sellRes.profit > 0);
  assert.equal(getCargoHoldCapacity(sellRes.state).used, 2);
  assert.ok((sellRes.state.galacticMarket?.totalProfitEarned ?? 0) > 0);

  // Remaining cargo crates inherit to heir
  const withChild: CharacterState = {
    ...sellRes.state,
    relationships: [
      ...sellRes.state.relationships,
      {
        id: 'heir_mkt_1',
        name: 'Dax Solari',
        role: 'Child',
        species: 'Human',
        age: 18,
        alive: true,
        affinity: 88,
      },
    ],
  };
  const heirRes = continueAsChild(withChild, 'heir_mkt_1', catalog);
  assert.equal(heirRes.success, true);
  assert.equal(heirRes.state.galacticMarket?.cargo.coaxium_hyperfuel?.units, 2);
});

test('Saga Holocron & Opening Crawl: compiles numbered episodes, dynamic crawl prose, and ordered timeline nodes', () => {
  // A random aptitude cap can drop intellect below 68 when the armor is forged.
  // Use a qualified character so this test always exercises the timeline.
  const apexCatalog=buildCatalogForEra('clone_wars');
  const appointment=apexCatalog.jobs.find(j=>j.id==='v314_clone_wars_rep_arm_t8_army_t16')!;
  const created=createCharacter(apexCatalog,{name:'Orin Solari',eraId:'clone_wars',factionId:'galactic_republic',speciesId:'human',startingAge:30,startingYear:-22,homeworld:'Coruscant',forceSensitive:true,sandboxRules:{difficulty:'standard',instability:0}},()=>.5);
  let state:CharacterState=withFixtureCurrentAppointment({...created,currentJobId:appointment.id,highestRankTier:16,yearsInCurrentJob:0,credits:300000,ownedStarshipIds:['yt_1300_freighter'],stats:{health:100,morale:95,intellect:100,combat:100,charisma:100}},apexCatalog);
  // Exercise the actual command at its documented station and in two distinct
  // years. This is a saga presentation test, not an exemption from earned history.
  state=doCareerOperation(doCareerOperation(state,apexCatalog,'routine'),apexCatalog,'tactical');
  state=deferPromotionReminder(acknowledgeCareerCeremony(ageUpYear(state,apexCatalog,()=>.97),apexCatalog));
  state=doCareerOperation(state,apexCatalog,'routine');
  assert.equal(historicalApexGate(state,apexCatalog).lock,undefined);
  const recruited=recruitLivingCompanion(state,'comp_r7_astromech');assert.ok(recruited.success,recruited.message);state=recruited.state;
  const forged=forgeBeskarArmorSet(state, {
    alloyId: 'pure_beskar',
    signetId: 'mythosaur_signet',
    moduleId: 'whistling_birds',
    customName: 'Solari Beskar Cuirass',
  });assert.ok(forged.success,forged.message);state=forged.state;
  const divergence = triggerCanonDivergence(state, apexCatalog, 'stop_order_66');
  assert.ok(divergence.success, divergence.message);
  state = divergence.state;

  const holocron = compileSagaHolocron(state, apexCatalog);
  assert.equal(holocron.chapters.length, 3);
  assert.equal(holocron.openingCrawlTitle, 'EPISODE III');
  assert.equal(holocron.openingCrawlParagraphs.length, 3);
  assert.ok(holocron.openingCrawlParagraphs.join(' ').includes('Solari Beskar Cuirass'));
  assert.ok(holocron.timelineNodes.some((n) => n.category === 'divergence'));
  assert.ok(holocron.timelineNodes.some((n) => n.category === 'forge'));
  assert.ok(holocron.timelineNodes.some((n) => n.category === 'companion'));
  assert.ok(holocron.timelineNodes.every((n,i)=>i===0||n.year>=holocron.timelineNodes[i-1].year));
  assert.ok(holocron.shareableMarkdown.includes('GALACTIC HOLOCRON SAGA'));
});
