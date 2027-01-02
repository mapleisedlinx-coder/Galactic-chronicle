import assert from 'node:assert/strict';
import test from 'node:test';
import { createLocalFileFetcher } from '../testing/catalogFetcher';
import { BASE_CATALOG } from './catalog';
import { calculateYearlyApCapacity } from './actionPoints';
import {withFixtureCurrentAppointment} from '../testing/careerProofFixture';
import {governingAppointment} from './governance/historicalAuthority';
import {
  SUPREMACY_THRESHOLD_TIER,
  SUPREMACY_TIER,
  ageUpYear,
  applySupremacyAscensionAck,
  buildSupremacyRoleCard,
  continueAsChild,
  createCharacter,
  evaluateSupremacyGalaxyReaction,
  getPendingSupremacyAscensionTier,
  getSupremacyThronePerks,
  getTierAuthorityProfile,
  getTierImpactPercentage,
  hydrateCatalogForEra,
} from './engine';
import type { CharacterState, GameCatalog } from './types';

async function getHydratedCatalog(eraId = 'clone_wars'): Promise<GameCatalog> {
  return hydrateCatalogForEra(BASE_CATALOG, eraId, {
    fetcher: createLocalFileFetcher(),
  });
}

function makeStateAtTier(catalog:GameCatalog,tier:number,faction='galactic_republic',title='Test Office'):{state:CharacterState;catalog:GameCatalog}{
 const id=faction==='jedi_order'?'clone_wars_jedi_mythic_whills_grand_master':faction==='hutt_cartel'?'clone_wars_hutt_cartel_tier12_sovereign_t15':title==='Grand Marshal'?'clone_wars_rep_mythic_supreme_armada_marshal':`cw_rep_supreme_chancellor_t${tier}`;
 const job=catalog.jobs.find(j=>j.id===id);assert.ok(job&&job.rankTier===tier);
 const base=createCharacter(catalog,{name:'Aurelia Vance',eraId:'clone_wars',speciesId:'human',factionId:faction,startingAge:30,homeworld:faction==='jedi_order'?'Tython':faction==='hutt_cartel'?'Nar Shaddaa':'Coruscant',forceSensitive:faction==='jedi_order'},()=>.42);
 const state=withFixtureCurrentAppointment({...base,age:45,currentJobId:job.id,highestRankTier:tier,credits:20000,peakCredits:20000,forceLevel:faction==='jedi_order'?100:0,stats:{...base.stats,health:92,morale:85,intellect:95,combat:95,charisma:95}},catalog);
 assert.ok(governingAppointment(state,catalog),'actual local office '+id);return {state,catalog};
}

test('Tier 14 Threshold and Tier 15 True Supremacy impact curve & role stages', async () => {
  const baseCatalog = await getHydratedCatalog();
  assert.equal(SUPREMACY_THRESHOLD_TIER, 14);
  assert.equal(SUPREMACY_TIER, 15);

  assert.equal(getTierImpactPercentage(0), 0);
  assert.equal(getTierImpactPercentage(5), 0);
  assert.equal(getTierImpactPercentage(12), 0);
  assert.equal(getTierImpactPercentage(13), 0);
  assert.equal(getTierImpactPercentage(14), 25);
  assert.equal(getTierImpactPercentage(15), 45);
  assert.equal(getTierImpactPercentage(16), 60);
  assert.equal(getTierImpactPercentage(18), 84);
  assert.equal(getTierImpactPercentage(20), 100);

  const t13 = makeStateAtTier(baseCatalog, 13, 'galactic_republic', 'High Conclave Lead');
  assert.equal(getTierAuthorityProfile(t13.state, t13.catalog).isTrackApex, false);
  assert.equal(buildSupremacyRoleCard(t13.state, t13.catalog).stage, 'climbing');

  const t14 = makeStateAtTier(baseCatalog, 14, 'galactic_republic', 'Supreme Designate');
  const card14 = buildSupremacyRoleCard(t14.state, t14.catalog);
  assert.equal(card14.stage, 'threshold');
  assert.equal(card14.impactPct, 25);
  assert.equal(getSupremacyThronePerks(t14.state, t14.catalog).isThreshold, true);
  assert.equal(getSupremacyThronePerks(t14.state, t14.catalog).isActive, false);

  const t15 = makeStateAtTier(baseCatalog, 15, 'galactic_republic', 'Supreme Chancellor');
  const card15 = buildSupremacyRoleCard(t15.state, t15.catalog);
  assert.equal(card15.stage, 'supreme');
  assert.equal(card15.impactPct, 45);
  assert.equal(getTierAuthorityProfile(t15.state, t15.catalog).isTrackApex, true);
  assert.ok(card15.powers.length >= 2 && card15.perks.length >= 2 && card15.limits.length >= 2);

  const t20 = makeStateAtTier(baseCatalog, 20, 'galactic_republic', 'Eternal Sovereign');
  const card20 = buildSupremacyRoleCard(t20.state, t20.catalog);
  assert.equal(card20.stage, 'apex');
  assert.equal(card20.impactPct, 100);
});

test('track-specific actual appointments keep duty AP but no private stipend or hereditary office', async () => {
  const baseCatalog = await getHydratedCatalog();
  const senate = makeStateAtTier(baseCatalog, 15, 'galactic_republic', 'Supreme Chancellor');
  const military = makeStateAtTier(baseCatalog, 15, 'galactic_republic', 'Grand Marshal');
  const jedi = makeStateAtTier(baseCatalog, 15, 'jedi_order', 'Grand Master');
  const syndicate = makeStateAtTier(baseCatalog, 15, 'hutt_cartel', 'Grand Underlord');

  const pSenate = getSupremacyThronePerks(senate.state, senate.catalog);
  const pMil = getSupremacyThronePerks(military.state, military.catalog);
  const pJedi = getSupremacyThronePerks(jedi.state, jedi.catalog);
  const pSyn = getSupremacyThronePerks(syndicate.state, syndicate.catalog);

  for(const p of [pSenate,pMil,pJedi,pSyn]){assert.equal(p.annualStipendCredits,0);assert.equal(p.heirStartingTier,1);assert.equal(p.heirTitle,null);assert.equal(p.bonusAp,1);assert.ok(p.isActive);}
  assert.notEqual(buildSupremacyRoleCard(senate.state,baseCatalog).trackLabel,buildSupremacyRoleCard(military.state,baseCatalog).trackLabel);
  const raw={...senate.state,careerHistory:[],careerNetwork:undefined};assert.equal(getSupremacyThronePerks(raw,baseCatalog).isActive,false);assert.equal(getSupremacyThronePerks(raw,baseCatalog).bonusAp,0);
  assert.equal(calculateYearlyApCapacity(makeStateAtTier(baseCatalog,14).state,baseCatalog),7);
  assert.equal(calculateYearlyApCapacity(senate.state,baseCatalog),8);
  assert.equal(calculateYearlyApCapacity(makeStateAtTier(baseCatalog,18).state,baseCatalog),9);
});

test('Ascension records a genuine current career milestone once without private tribute or heir rank', async () => {
  const baseCatalog = await getHydratedCatalog();
  const t15 = makeStateAtTier(baseCatalog, 15, 'galactic_republic', 'Supreme Chancellor');
  const stateWithChild: CharacterState = {
    ...t15.state,
    relationships: [
      { id: 'child_1', name: 'Kael Vance', role: 'Child', species: 'Human', affinity: 85, age: 18, isChild: true },
    ],
  };

  assert.equal(getPendingSupremacyAscensionTier(stateWithChild, t15.catalog), 15);
  const ack15 = applySupremacyAscensionAck(stateWithChild, t15.catalog, () => 0.8);
  assert.equal(ack15.milestoneTier, 15);
  assert.equal(ack15.state.acknowledgedSupremacyTier, 15);
  assert.ok(ack15.reaction && ack15.reaction.rivalFactionId.length > 0);
  assert.ok(ack15.state.lastGalaxyReaction);
  assert.equal(getPendingSupremacyAscensionTier(ack15.state, t15.catalog), null);
  assert.deepEqual(ack15.state.relationships,stateWithChild.relationships);
  assert.equal(ack15.state.credits,stateWithChild.credits);assert.equal(ack15.state.heirAppointedTier,stateWithChild.heirAppointedTier);assert.equal(ack15.reaction?.tributeDelta,0);assert.deepEqual(ack15.state.galacticState,stateWithChild.galacticState);
  assert.strictEqual(applySupremacyAscensionAck(ack15.state,t15.catalog,()=>{throw Error('duplicate ascension')}).state,ack15.state);
  for(const tier of [16,18,20]){const later=makeStateAtTier(baseCatalog,tier);assert.equal(getPendingSupremacyAscensionTier(later.state,later.catalog),tier);const ack=applySupremacyAscensionAck(later.state,later.catalog,()=>.8);assert.equal(ack.state.acknowledgedSupremacyTier,tier);assert.equal(ack.state.credits,later.state.credits);assert.strictEqual(applySupremacyAscensionAck(ack.state,later.catalog).state,ack.state);}
  const reactionCheck=evaluateSupremacyGalaxyReaction(ack15.state,t15.catalog,'annual',ack15.state.currentYear+1,()=>.8);assert.ok(reactionCheck&&reactionCheck.year===ack15.state.currentYear+1);assert.equal(reactionCheck.tributeDelta,0);
  const aged=ageUpYear(ack15.state,t15.catalog,()=>.85);assert.equal(aged.currentYear,ack15.state.currentYear+1);assert.ok(!aged.lastBudget?.receipt?.lines.some(l=>l.sourceId==='supremacy-stipend'));assert.equal(aged.lastGalaxyReaction?.tributeDelta??0,0);
  const heir=continueAsChild({...ack15.state,alive:false},'child_1',t15.catalog,()=>.5);assert.ok(heir.success);assert.equal(heir.state.highestRankTier,1);assert.equal(heir.state.currentJobId,null);assert.equal(heir.state.inheritedSupremacyTitle,'Heir to the Chancellery','historical title only');
});
