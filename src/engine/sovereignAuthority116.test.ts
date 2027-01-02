import test from 'node:test';
import assert from 'node:assert/strict';
import {buildCatalogForEra,makeSeededRng} from './testCatalog';
import {createCharacter,getAvailableJobOperations,migrateCharacterState} from './engine';
import {buildReplayLaunchOptions} from './replay/setup';
import {governingAppointment,governingSiteIds,governingContestedSiteIds,isGoverningRuler,historicalApexGate} from './governance/historicalAuthority';
import {getGalacticDirectivesForCharacter,getAvailableDecreeDoctrines} from './governance/directives';
import {executeGalacticDirective} from './governance/executeDirective';
import {getMythicSovereignActions,executeMythicSovereignAction} from './governance/sovereignActions';
import {getAlternateEraCrisisBlockReason} from './governance/crisis';
import {stepProceduralGalacticYear} from './governance/annualPolitics';
import {quoteSovereignPublicExpense} from './sovereignScenario/treasury';
import {applySupremacyAscensionAck,getSupremacyThronePerks} from './governance/supremacy';
import {withFixtureCurrentAppointment} from '../testing/careerProofFixture';
import type {CharacterState} from './types';
const cases=[['sovereign_emperor','reign_of_empire'],['sovereign_chancellor','new_republic']] as const;
const situations=['established','fragile','inherited-crisis'] as const;
const difficulty=['casual','standard','hard','survival'] as const;

test('24 real direct ruler starts govern their documented seat immediately without earned rank or private cash',()=>{
 for(const [which,era] of cases)for(const situation of situations)for(const mode of difficulty){
  const c=buildCatalogForEra(era),o=buildReplayLaunchOptions(which,11601,mode,'Ruler',{situation})!;
  const s=createCharacter(c,o,makeSeededRng(11601));const a=governingAppointment(s,c);assert.ok(a);assert.equal(a.source,'scenario');assert.ok(isGoverningRuler(s,c));assert.deepEqual(governingSiteIds(s,c),['coruscant']);assert.equal(a.station.startedYear,s.currentYear);
  assert.equal(s.highestRankTier,1);assert.ok(historicalApexGate(s,c).lock);assert.equal(getAvailableJobOperations(s,c).length,0);assert.equal(getSupremacyThronePerks(s,c).annualStipendCredits,0);assert.equal(getSupremacyThronePerks(s,c).heirStartingTier,1);
  const selected=getGalacticDirectivesForCharacter(s,c).find(d=>d.id==='planetary_charter')!;const q=quoteSovereignPublicExpense(s,c,'directive:planetary_charter');assert.equal(selected.unlocked,!!q?.eligible);assert.equal(selected.rewardCredits,0);
  let rolls=0;const enacted=executeGalacticDirective(s,'planetary_charter',c,()=>{rolls++;return 0});
  assert.equal(enacted.success,selected.unlocked,enacted.message);
  if(selected.unlocked){assert.ok(rolls>0);assert.equal(enacted.state.credits,s.credits);assert.equal(enacted.state.sovereignTreasury!.balance.cash,s.sovereignTreasury!.balance.cash-selected.costCredits);assert.equal(enacted.state.promotionMerit,s.promotionMerit);assert.equal(enacted.state.highestRankTier,1);assert.equal(enacted.state.apexPromotionProof,undefined);assert.deepEqual(enacted.state.galacticState?.planetControlOverrides,s.galacticState?.planetControlOverrides);assert.equal(executeGalacticDirective(enacted.state,'planetary_charter',c,()=>{throw Error('duplicate RNG')}).state,enacted.state);}
  else{assert.equal(rolls,0);assert.equal(enacted.state,s);}
  for(const id of ['annex_planet','diverge_timeline','field_operation'] as const)assert.strictEqual(executeGalacticDirective(s,id,c,()=>{throw Error('blocked RNG')}).state,s);
  assert.deepEqual(governingContestedSiteIds(s,c),[]);
  for(const invalid of [{...s,currentPlanetId:'naboo'},{...s,id:'other'},{...s,careerHistory:[]},{...s,careerNetwork:{...s.careerNetwork!,owner:'other'}},{...s,galacticState:{...s.galacticState!,planetControlOverrides:{coruscant:'independent_civilian'}}}]){assert.equal(governingAppointment(invalid,c),undefined);assert.equal(executeGalacticDirective(invalid,'planetary_charter',c).state,invalid);}
  const imported=migrateCharacterState(JSON.parse(JSON.stringify(s)));assert.ok(imported&&governingAppointment(imported,c));
 }
});

test('mythic public authority has finite expense once, no automatic territory, arbitrary sieges, cash, regalia or inherited office',()=>{
 const c=buildCatalogForEra('reign_of_empire'),o=buildReplayLaunchOptions('sovereign_emperor',11602,'standard','Emperor',{situation:'established'})!;
 const s=createCharacter(c,o,makeSeededRng(11602));const option=getMythicSovereignActions(s,c).find(x=>x.id==='multi_system_concord')!;assert.ok(option.unlocked,option.lockReason??'');
 const r=executeMythicSovereignAction(s,option.id,c);assert.ok(r.success,r.message);assert.equal(r.state.credits,s.credits);assert.equal(r.state.sovereignTreasury!.balance.cash,s.sovereignTreasury!.balance.cash-option.costCredits);assert.deepEqual(r.state.galacticState?.planetControlOverrides,s.galacticState?.planetControlOverrides);assert.deepEqual(r.state.ownedUniqueGear,s.ownedUniqueGear);assert.equal(r.state.heirAppointedTier,s.heirAppointedTier);assert.strictEqual(executeMythicSovereignAction(r.state,option.id,c).state,r.state);
 const other={id:'other-siege',eraId:s.eraId,planetId:'naboo',planetName:'Naboo',attackerFactionId:'rebel_alliance',defenderFactionId:s.factionId,warfrontProgress:60,intensity:50,blockadeActive:true,startedYear:s.currentYear,yearsActive:0};
 const outside={...s,activeSieges:[other]};assert.equal(executeMythicSovereignAction(outside,'galactic_armada_mobilization',c).state,outside);
 const local={...other,id:'local-siege',planetId:'coruscant',planetName:'Coruscant'};const duplicate={...s,activeSieges:[local,{...other,id:local.id}]};assert.strictEqual(executeMythicSovereignAction(duplicate,'galactic_armada_mobilization',c).state,duplicate);const held={...s,activeSieges:[other,local]};const relief=executeMythicSovereignAction(held,'galactic_armada_mobilization',c);assert.ok(relief.success,relief.message);assert.deepEqual(relief.state.activeSieges,[other]);assert.equal(relief.state.credits,s.credits);assert.strictEqual(executeMythicSovereignAction(s,'dynastic_heir_investiture',c).state,s);
 assert.ok(getAlternateEraCrisisBlockReason(s,c));
});

test('organic current office requires a verified local appointment, not lifetime rank or idle annual drift',()=>{
 const c=buildCatalogForEra('clone_wars'),job=c.jobs.find(j=>j.id==='cw_rep_supreme_chancellor_t15')!;
 const base=createCharacter(c,{name:'Officeholder',speciesId:'human',eraId:'clone_wars',startingAge:30,homeworld:'Coruscant',factionId:job.faction},()=>.45);
 const raw={...base,age:45,currentJobId:job.id,highestRankTier:15,credits:2e6};assert.equal(governingAppointment(raw,c),undefined);
 const s:CharacterState=withFixtureCurrentAppointment(raw,c);assert.equal(governingAppointment(s,c)?.source,'earned');assert.ok(isGoverningRuler(s,c));assert.ok(historicalApexGate(s,c).lock);
 const annual=stepProceduralGalacticYear(s,c,s.currentYear+1,s.age+1,()=>0);assert.deepEqual(annual.galacticState.planetControlOverrides,s.galacticState?.planetControlOverrides);assert.deepEqual(annual.galacticState.factionPowerBalance,s.galacticState?.factionPowerBalance);
 const ack=applySupremacyAscensionAck(s,c,()=>0);assert.equal(ack.state.credits,s.credits);assert.equal(ack.state.heirAppointedTier,s.heirAppointedTier);assert.deepEqual(ack.state.galacticState,s.galacticState);assert.equal(ack.reaction?.tributeDelta??0,0);
 const away={...s,currentPlanetId:'naboo'};assert.equal(governingAppointment(away,c),undefined);assert.strictEqual(executeMythicSovereignAction(away,'multi_system_concord',c).state,away);
});


test('annual political cabinet effects require a successful funded current mandate, not a failed receipt, raw decree or lost office',()=>{
 const c=buildCatalogForEra('new_republic'),options=buildReplayLaunchOptions('sovereign_chancellor',11604,'casual','Public cabinet',{situation:'established'})!;
 const base=createCharacter(c,options,makeSeededRng(11604));
 const s={...base,stats:{...base.stats,intellect:95,charisma:95,combat:95},factionRep:{...base.factionRep,[base.factionId]:90}};
 const d=getAvailableDecreeDoctrines(s,c).find(x=>x.id==='doc_nr_galactic_concordance');assert.ok(d?.unlocked,d?.lockReasons.join(';'));
 const paid=executeGalacticDirective(s,'supreme_decree',c,()=>0,{doctrineId:d.id});assert.ok(paid.success&&paid.outcome==='success',paid.message);
 const record=paid.state.galacticState!.activeGalacticDecrees[0];assert.ok(record.publicMandate);assert.equal(paid.state.credits,s.credits);
 const project=(n:CharacterState)=>stepProceduralGalacticYear(n,c,n.currentYear+1,n.age+1,()=>.99);
 const valid=project(paid.state);assert.equal(valid.annualHeatDelta,d.annualHeatDelta);assert.equal(valid.annualCorruptionDelta,d.annualCorruptionDelta);assert.equal(valid.annualStabilityDelta,d.annualStabilityDelta);
 assert.deepEqual(valid.galacticState.factionPowerBalance,paid.state.galacticState!.factionPowerBalance);
 const altered={...paid.state,galacticState:{...paid.state.galacticState!,activeGalacticDecrees:[{...record,annualHeatDelta:99,annualCorruptionDelta:99,annualStabilityDelta:99}]}};
 const canonical=project(altered);assert.equal(canonical.annualHeatDelta,d.annualHeatDelta);assert.equal(canonical.annualCorruptionDelta,d.annualCorruptionDelta);assert.equal(canonical.annualStabilityDelta,d.annualStabilityDelta);
 const failed=executeGalacticDirective(s,'supreme_decree',c,()=>.99,{doctrineId:d.id});assert.equal(failed.outcome,'fail');assert.ok(failed.state.sovereignTreasury!.history.some(r=>r.kind==='expense'));
 const fabricated={...failed.state,galacticState:{...failed.state.galacticState!,activeGalacticDecrees:[record]}};
 for(const invalid of [{...s,galacticState:{...s.galacticState!,activeGalacticDecrees:[record]}},fabricated,{...paid.state,currentJobId:null},{...paid.state,currentPlanetId:'naboo'}]){
  const projected=project(invalid);assert.equal(projected.annualHeatDelta,0);assert.equal(projected.annualCorruptionDelta,0);assert.equal(projected.annualStabilityDelta,0);assert.deepEqual(projected.galacticState.factionPowerBalance,invalid.galacticState!.factionPowerBalance);assert.equal(projected.triggeredAnnualCrisisEvent,undefined);
 }
});
