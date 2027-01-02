import assert from 'node:assert/strict';
import {test} from 'node:test';
import {createCharacter, ageUpYear, migrateCharacterState} from './engine';
import {buildCatalogForEra, makeSeededRng} from './testCatalog';
import {buildReplayLaunchOptions} from './replay/setup';
import {executeSovereigntyStatecraftAction, getSovereigntyStatecraftOptions} from './sovereigntyActions';
import {getSovereignTreasuryView, readSovereignTreasury} from './sovereignScenario/treasury';
import {ensureGalacticTimelineState} from './governance/timeline';
import {getEffectiveCommandTier, recruitSubordinate, toggleCommandPolicy, instigateGalacticConflict, tickCommandHierarchyYear, COMMAND_POLICY_CATALOG, CONFLICT_INSTIGATION_CATALOG} from './commandHierarchy';
import type {CharacterState, SectorSiegeRecord, SovereigntyStatecraftActionId} from './types';

const launch=(id:'sovereign_emperor'|'sovereign_chancellor'='sovereign_emperor', situation:'established'|'inherited-crisis'='established',difficulty:'standard'|'survival'='standard')=>{
  const opts=buildReplayLaunchOptions(id,481210,difficulty,'Statecraft QA',{situation})!;
  const c=buildCatalogForEra(opts.eraId!);
  return {s:createCharacter(c,opts,makeSeededRng(481210)),c};
};
const assembly='convene_sector_assembly';
test('ten exact offers, direct actual Imperial and Chancellor offices, never a raw historical tier',()=>{
  for(const office of ['sovereign_emperor','sovereign_chancellor'] as const){
    const {s,c}=launch(office);
    const opts=getSovereigntyStatecraftOptions(s,c);
    assert.equal(opts.length,10);assert.equal(new Set(opts.map(x=>x.id)).size,10);
    assert.ok(opts.every(x=>x.projectedPayoutCredits===0&&x.costCredits===x.publicCostCredits&&x.successChance>=20&&x.successChance<=96));
    assert.ok(opts.find(x=>x.id===assembly)?.unlocked);
    assert.ok(opts.every(x=>x.affectedSiteIds.join()==='coruscant'));
    const apex=opts.find(x=>x.id==='proclaim_eternal_hegemony')!;
    assert.equal(apex.unlocked,office==='sovereign_emperor');
    for(const no of [{...s,currentJobId:null,highestRankTier:20},{...s,currentPlanetId:'tatooine'}, {...s,alive:false}, {...s,retirement:true} as unknown as CharacterState, {...s,pendingEventId:'controlled-required'}]){
      assert.ok(getSovereigntyStatecraftOptions(no,c).every(x=>!x.unlocked));
      assert.equal(executeSovereigntyStatecraftAction(no,assembly,c,()=>0).state,no);
    }
  }
});
test('public appropriation settles exact cost, even with negative household cash, and stale/repeated offers never spend AP or draw RNG',()=>{
  const {s:base,c}=launch();const s={...base,credits:-12345};
  const q=getSovereigntyStatecraftOptions(s,c).find(x=>x.id===assembly)!;
  assert.ok(q.unlocked,q.lockReason??'');assert.ok(q.publicCostCredits>0);
  const start=getSovereignTreasuryView(s,c)!;
  const result=executeSovereigntyStatecraftAction(s,assembly,c,()=>0,q.signature);
  assert.ok(result.success,result.message);assert.equal(result.outcome,'success');
  const end=getSovereignTreasuryView(result.state,c)!;
  assert.equal(end.cash,start.cash-q.publicCostCredits);
  assert.equal(result.state.credits,s.credits);assert.equal(result.state.peakCredits,s.peakCredits);
  assert.equal(result.state.actionsRemaining,s.actionsRemaining-1);
  assert.equal(end.lastExpense?.sourceId,'sovereignty:'+assembly);
  assert.ok(readSovereignTreasury(result.state.sovereignTreasury,result.state));
  const noDraw=()=>{throw Error('blocked quote advanced RNG')};
  const blocked=executeSovereigntyStatecraftAction(result.state,assembly,c,noDraw,q.signature);
  assert.equal(blocked.state,result.state);
  const changed={...s,actionsRemaining:s.actionsRemaining-1};
  assert.equal(executeSovereigntyStatecraftAction(changed,assembly,c,noDraw,q.signature).state,changed);
  const depleted={...s,actionsRemaining:0};
  assert.equal(executeSovereigntyStatecraftAction(depleted,assembly,c,noDraw).state,depleted);
});
test('failed paid policy still records actual public outlay with unchanged personal cash; inadequate public funds never tap household',()=>{
  const {s,c}=launch();const id:SovereigntyStatecraftActionId='charter_hyperlane_compact';
  const q=getSovereigntyStatecraftOptions(s,c).find(x=>x.id===id)!;
  const failed=executeSovereigntyStatecraftAction(s,id,c,()=>.999,q.signature);
  assert.equal(failed.outcome,'fail');assert.equal(failed.state.credits,s.credits);
  assert.equal(getSovereignTreasuryView(failed.state,c)!.cash,getSovereignTreasuryView(s,c)!.cash-q.publicCostCredits);
  assert.equal(failed.state.chronicle[0].type,'warning');
  const crisis=launch('sovereign_chancellor','inherited-crisis','survival');
  const rich={...crisis.s,credits:100000000};
  const expensive=getSovereigntyStatecraftOptions(rich,crisis.c).find(x=>x.id==='proclaim_constitutional_amnesty')!;
  assert.equal(expensive.unlocked,false);
  assert.equal(executeSovereigntyStatecraftAction(rich,expensive.id,crisis.c,()=>{throw Error('RNG')}).state,rich);
});
test('actual local siege only, no automatic rival loss, territory transfer or private reward',()=>{
  const {s:base,c}=launch();
  const timeline=ensureGalacticTimelineState(base,c);
  const siege:SectorSiegeRecord={id:'test_local',eraId:base.eraId,planetId:'coruscant',planetName:'Coruscant',attackerFactionId:'rebel_alliance',defenderFactionId:base.factionId,startedYear:base.currentYear,warfrontProgress:68,intensity:3,blockadeActive:true,yearsActive:1};
  const remote={...siege,id:'test_remote',planetId:'tatooine',planetName:'Tatooine'};
  const future={...siege,id:'test_future',startedYear:base.currentYear+1};
  const s={...base,galacticState:timeline,activeSieges:[siege,remote,future]};
  const q=getSovereigntyStatecraftOptions(s,c).find(o=>o.id==='commission_orbital_defense')!;
  const changed={...s,activeSieges:[{...siege,warfrontProgress:69},remote,future]};
  assert.equal(executeSovereigntyStatecraftAction(changed,q.id,c,()=>{throw Error('stale local siege drew RNG')},q.signature).state,changed);
  const a=executeSovereigntyStatecraftAction(s,'commission_orbital_defense',c,()=>0,q.signature);
  assert.ok(a.success,a.message);assert.equal(a.state.activeSieges?.[0]?.warfrontProgress,50);
  assert.deepEqual(a.state.activeSieges?.slice(1),[remote,future]);
  const duplicated={...s,activeSieges:[siege,{...remote,id:siege.id},future]};
  const d=executeSovereigntyStatecraftAction(duplicated,q.id,c,()=>0);
  assert.ok(d.success);assert.deepEqual(d.state.activeSieges,duplicated.activeSieges);
  assert.deepEqual(a.state.galacticState?.planetControlOverrides,timeline.planetControlOverrides);
  assert.equal(a.state.credits,s.credits);
  const b=executeSovereigntyStatecraftAction(s,'dispatch_sovereign_envoy',c,()=>0);
  assert.ok(b.success,b.message);
  for(const [id,power] of Object.entries(timeline.factionPowerBalance))if(id!==s.factionId)assert.equal(b.state.galacticState?.factionPowerBalance[id],power);
});
test('public funding resolution cannot mint personal credits; yearly/cooldown records persist across annual settlement and migration',()=>{
  const {s,c}=launch();
  const q=getSovereigntyStatecraftOptions(s,c).find(x=>x.id==='sovereign_war_bond_levy')!;
  const a=executeSovereigntyStatecraftAction(s,q.id,c,()=>0,q.signature);
  assert.ok(a.success,a.message);assert.equal(a.state.credits,s.credits);
  assert.equal(getSovereignTreasuryView(a.state,c)?.cash,getSovereignTreasuryView(s,c)?.cash);
  const year=ageUpYear(a.state,c,makeSeededRng(481211));
  assert.equal(year.currentYear,s.currentYear+1);
  const next=getSovereigntyStatecraftOptions(year,c).find(x=>x.id===q.id)!;
  assert.equal(next.usedThisYear,false);assert.equal(next.cooldownRemainingYears,1);assert.equal(next.unlocked,false);
  const legacy={...s} as Partial<CharacterState>;delete legacy.sovereigntyActionsUsedThisYear;delete legacy.sovereigntyActionCooldowns;
  const migrated=migrateCharacterState(legacy);assert.ok(migrated);assert.deepEqual(migrated.sovereigntyActionsUsedThisYear,[]);assert.deepEqual(migrated.sovereigntyActionCooldowns,{});
});

test('actual rulers cannot use the old private command hierarchy as a parallel government',()=>{
 const {s,c}=launch();
 const root={...s,credits:10000000};
 assert.equal(getEffectiveCommandTier(root,c).activeTier,0);
 assert.equal(recruitSubordinate(root,c).state,root);
 assert.equal(toggleCommandPolicy(root,COMMAND_POLICY_CATALOG[0].id,c).state,root);
 assert.equal(instigateGalacticConflict(root,CONFLICT_INSTIGATION_CATALOG[0].id,'coruscant',c).state,root);
 const stored={...root,commandState:{subordinates:[],activePolicyIds:[COMMAND_POLICY_CATALOG[0].id],conflictsInstigated:0,delegatedOpsCompleted:0}};
 assert.equal(tickCommandHierarchyYear(stored,c),stored);
});
