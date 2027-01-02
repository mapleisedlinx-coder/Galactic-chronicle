import {forkLife,present} from './butterfly';
import test from 'node:test';
import assert from 'node:assert/strict';
import {buildCatalogForEra,makeSeededRng} from './testCatalog';
import {buildReplayLaunchOptions} from './replay/setup';
import {createCharacter,ageUpYear,migrateCharacterState,getSovereignStabilityBand,getYearlySovereignAgenda,readSovereignAgendaState,resolveYearlySovereignAgenda,executeRegimeStabilityAction,getRegimeStabilitySummary} from './engine';
import {computeTabBadges} from './navigation';
import {governingAppointment} from './governance/historicalAuthority';
import {readSovereignTreasury} from './sovereignScenario/treasury';
import {getFactionDiplomacyOptions,executeFactionDiplomacy} from './governance/diplomacy';
import {localDiplomaticPacts,ratifiedPoliticalPosture} from './governance/diplomaticScope';
import {getWarAndDiplomacyEconomyModifiers} from './economyModifiers';
import {summitOutcomeTerms,quoteDiplomaticSummitHost,createDiplomaticSummitSession,autoResolveDiplomaticSummit,commitDiplomaticSummitOutcome,getAnnualTreatyDividendTotal} from './diplomaticSummit';
import type {CharacterState} from './types';
const c=buildCatalogForEra('reign_of_empire'),nr=buildCatalogForEra('new_republic');
function launch(id:'sovereign_emperor'|'sovereign_chancellor'='sovereign_emperor',situation:'established'|'fragile'|'inherited-crisis'='fragile',mode:'standard'|'survival'='standard'){
 const cat=id==='sovereign_emperor'?c:nr,opts=buildReplayLaunchOptions(id,481213,mode,'Docket witness',{situation});assert.ok(opts);
 const s=createCharacter(cat,opts,makeSeededRng(481213));assert.ok(governingAppointment(s,cat));return s;
}
function choose(s:CharacterState,id:string,cat=c){const q=getYearlySovereignAgenda(s,cat).agenda?.choices.find(o=>o.id===id);assert.ok(q);return resolveYearlySovereignAgenda(s,cat,id,q.signature);}
test('sovereign docket requires a real current local appointment; raw rank, heir, remote and pending do not create a government',()=>{
 const s=launch(),view=getYearlySovereignAgenda(s,c);assert.ok(view.unlocked);assert.equal(view.siteId,'coruscant');assert.equal(view.agenda!.choices.length,4);assert.ok(view.agenda!.choices.some(q=>q.creditDelta===0&&q.affordable));
 for(const denied of [{...s,currentPlanetId:'naboo'},{...s,careerHistory:[]},{...s,pendingEventId:'pending'},{...s,retirement:true},{...s,age:16},{...s,currentJobId:null,sovereignScenario:undefined,sovereignTreasury:undefined,highestRankTier:20}]){
  const n=denied as CharacterState;assert.equal(getYearlySovereignAgenda(n,c).unlocked,false);assert.strictEqual(resolveYearlySovereignAgenda(n,c,view.agenda!.choices[0].id,view.agenda!.choices[0].signature).state,n);
 }
 const chancellor=launch('sovereign_chancellor');assert.ok(getYearlySovereignAgenda(chancellor,nr).unlocked);
});
test('same real seed funded/compromise/defer are distinct, public debit reconciles, stale and repeated enactment fail closed',()=>{
 const s=launch(),v=getYearlySovereignAgenda(s,c),choices=v.agenda!.choices;
 const paid=choices.find(q=>q.creditDelta<0&&q.affordable)!,free=choices.find(q=>q.creditDelta===0&&q.id!=='defer'&&q.affordable)!,defer=choices.find(q=>q.id==='defer')!;assert.ok(paid&&free&&defer);
 const p=choose(s,paid.id),f=choose(s,free.id),d=choose(s,'defer');assert.ok(p.success,p.message);assert.ok(f.success,f.message);assert.ok(d.success,d.message);
 for(const [q,r] of [[paid,p],[free,f],[defer,d]] as const){assert.equal(r.state.credits,s.credits);assert.equal(r.state.sovereignTreasury!.balance.cash,s.sovereignTreasury!.balance.cash+q.creditDelta);assert.equal(r.state.actionsRemaining,s.actionsRemaining-q.actionCost);assert.equal(r.state.sovereignAgenda!.stabilityScore,v.stabilityScore+q.stabilityDelta);assert.deepEqual(r.state.galacticState?.factionPowerBalance,s.galacticState?.factionPowerBalance);assert.equal(r.state.sovereignAgenda!.history[0].publicDebit,-q.creditDelta);assert.ok(readSovereignTreasury(r.state.sovereignTreasury,r.state));assert.strictEqual(resolveYearlySovereignAgenda(r.state,c,q.id,q.signature).state,r.state);}
 assert.ok(p.state.sovereignAgenda!.stabilityScore>d.state.sovereignAgenda!.stabilityScore);assert.ok(f.state.sovereignAgenda!.stabilityScore>d.state.sovereignAgenda!.stabilityScore);assert.equal(defer.actionCost,0);
 assert.strictEqual(resolveYearlySovereignAgenda(s,c,paid.id,'stale').state,s);
 const restored=migrateCharacterState(JSON.parse(JSON.stringify(p.state)));assert.ok(restored);assert.equal(getYearlySovereignAgenda(restored,c).resolvedThisYear,true);assert.strictEqual(resolveYearlySovereignAgenda(restored,c,paid.id,paid.signature).state,restored);
 const next=ageUpYear(p.state,c,()=>.99);assert.equal(next.currentYear,s.currentYear+1);assert.equal(next.sovereignAgenda?.fiscalPressure?.year===next.currentYear,false);assert.ok(next.sovereignAgenda?.history.some(h=>h.year===s.currentYear&&h.choiceId===paid.id));assert.ok(!next.sovereignAgenda?.history.some(h=>h.year===s.currentYear&&h.choiceId==='neglected'));
 const neglected=ageUpYear(s,c,()=>.99);assert.equal(neglected.currentYear,s.currentYear+1);assert.equal(neglected.sovereignAgenda?.history[0].choiceId,'neglected');assert.equal(neglected.sovereignAgenda?.history[0].publicDebit,0);
});
test('crisis docket and public fortification use actual reserve, preserve territory, and allow no repeat',()=>{
 const s=launch('sovereign_emperor','inherited-crisis'),n={...s,sovereignAgenda:{...s.sovereignAgenda!,stabilityScore:28}};
 assert.equal(getYearlySovereignAgenda(n,c).stabilityBand.id,'crisis');assert.equal(getYearlySovereignAgenda(n,c).agenda?.isEmergency,true);
 const q=getRegimeStabilitySummary(n,c);assert.ok(q.canFortifySector,q.fortifyLockReason);assert.equal(q.fortifyCost,2500);
 const r=executeRegimeStabilityAction(n,c,undefined,q.fortifySignature);assert.ok(r.success,r.message);assert.equal(r.state.sovereignAgenda?.stabilityScore,36);assert.equal(getSovereignStabilityBand(36).id,'strained');assert.equal(r.state.credits,n.credits);assert.equal(r.state.sovereignTreasury!.balance.cash,n.sovereignTreasury!.balance.cash-2500);assert.deepEqual(r.state.galacticState?.planetControlOverrides,n.galacticState?.planetControlOverrides);assert.deepEqual(r.state.galacticState?.factionPowerBalance,n.galacticState?.factionPowerBalance);assert.strictEqual(executeRegimeStabilityAction(r.state,c,undefined,q.fortifySignature).state,r.state);
 const severe=launch('sovereign_chancellor','inherited-crisis','survival'),following=ageUpYear(severe,nr,()=>.99);assert.equal(following.currentYear,severe.currentYear+1);assert.equal(following.sovereignTreasury!.balance.cash,0);assert.equal(following.currentJobId,severe.currentJobId);const annual=following.sovereignTreasury!.history.find(r=>r.kind==='annual'&&r.year===following.currentYear);assert.ok(annual&&annual.kind==='annual');const pressure=following.sovereignAgenda?.fiscalPressure;assert.ok(pressure);assert.equal(pressure.year,following.currentYear);assert.equal(pressure.serviceArrears,annual.closing.serviceArrears);assert.equal(pressure.salaryArrears,annual.closing.salaryArrears);assert.ok(pressure.delta<=-2&&pressure.delta>=-12);assert.ok(following.chronicle.some(h=>h.title==='Unpaid public obligations strain the mandate'));
 const view=getYearlySovereignAgenda(following,nr);assert.ok(view.unlocked,view.unlockReason??'');assert.ok(view.agenda!.choices.filter(o=>o.creditDelta<0).every(o=>!o.affordable));assert.ok(view.agenda!.choices.find(o=>o.id==='defer')?.affordable);
});
test('valid legacy agenda data remains history, malformed never invents score',()=>{
 assert.equal(readSovereignAgendaState(null),undefined);assert.equal(readSovereignAgendaState({stabilityScore:'bad'}),undefined);
 const restored=readSovereignAgendaState({stabilityScore:142,resolvedYear:-19,resolvedAgendaId:'senate_budget_accord',resolvedChoiceId:'balanced_compromise',resolvedOutcomeSummary:'Brokered compromise',stableYearsStreak:4,history:[{year:-19,age:46,agendaId:'senate_budget_accord',agendaTitle:'Galactic Treasury Appropriation',choiceId:'balanced_compromise',choiceLabel:'Broker Split Committee Bill',stabilityDelta:6,outcomeSummary:'Brokered compromise'}]});assert.equal(restored?.stabilityScore,100);assert.equal(restored.stableYearsStreak,4);assert.equal(restored.history.length,1);
});
test('actionable sovereign agenda badge clears after actual choice; pending and raw title never surface false readiness',()=>{
 const s=launch(),v=getYearlySovereignAgenda(s,c);const before=computeTabBadges(s,c,null);assert.ok(before.path.reasons.some(r=>r.includes('Sovereign Agenda')));assert.ok(before.path.alert);const res=choose(s,'defer');assert.ok(res.success);assert.ok(!computeTabBadges(res.state,c,null).path.reasons.some(r=>r.includes('Sovereign Agenda')));assert.ok(!computeTabBadges({...s,pendingEventId:'pending'},c,null).path.reasons.some(r=>r.includes('Sovereign Agenda')));const invalid={...s,sovereignTreasury:{...s.sovereignTreasury!,owner:'foreign'}};assert.equal(getYearlySovereignAgenda(invalid,c).unlocked,true);assert.equal(getYearlySovereignAgenda(invalid,c).actionable,false);assert.ok(!computeTabBadges(invalid,c,null).path.reasons.some(r=>r.includes('Sovereign Agenda')));assert.ok(v.agenda);
});
test('actual public summit earns consent, quotes finite local implementation, and never mints cash or transfers worlds',()=>{
 const s=launch('sovereign_emperor','established'),target=c.eras.find(e=>e.id===s.eraId)!.activeFactions.find(id=>id!==s.factionId&&id!=='independent_civilian'&&c.factions.some(f=>f.id===id))!;assert.ok(target);
 const trade=(x:CharacterState)=>getFactionDiplomacyOptions(x,target,c).find(o=>o.id==='trade_pact')!;
 assert.equal(trade(s).unlocked,false);assert.match(trade(s).lockReason!,/ratified/i);
 const host=quoteDiplomaticSummitHost(s,c,target,'hyperlane_free_trade_accord',[]);assert.ok(host.eligible,host.reason);assert.equal(host.publicOffice,true);assert.equal(host.projectedAnnualDividend,0);
 const started=createDiplomaticSummitSession(s,c,target,'hyperlane_free_trade_accord',[],()=>.75);assert.ok(started.session,started.error??'');assert.equal(started.session.publicOffice?.siteId,'coruscant');
 const forged={...started.session,status:'ratified' as const,consensus:100};assert.strictEqual(commitDiplomaticSummitOutcome(s,c,forged).state,s);
 const finished=autoResolveDiplomaticSummit(started.session,s,c,()=>.99);assert.ok(['historic_accord','ratified'].includes(finished.status),finished.status);assert.equal(finished.projectedAnnualDividend,0);
 const remote={...s,currentPlanetId:'naboo'};assert.strictEqual(commitDiplomaticSummitOutcome(remote,c,finished).state,remote);
 const collapsed=(x:CharacterState)=>({...x,world:{...x.world!,collapsed:[target]}});
 const gone=collapsed(s);
 assert.equal(quoteDiplomaticSummitHost(gone,c,target,finished.treatyId,[]).eligible,false);
 assert.equal(commitDiplomaticSummitOutcome(gone,c,finished).state,gone);
 assert.equal(finished.status,'historic_accord');
 assert.deepEqual(summitOutcomeTerms(finished),{permanent:false,years:8,repGain:0});
 const hosted=commitDiplomaticSummitOutcome(s,c,finished,()=>.99);assert.ok(hosted.success,hosted.message);assert.equal(hosted.state.credits,s.credits);assert.equal(hosted.state.sovereignTreasury!.balance.cash,s.sovereignTreasury!.balance.cash-host.cost);assert.equal(hosted.ratifiedTreaty?.annualDividend,0);assert.equal(getAnnualTreatyDividendTotal(hosted.state),0);assert.equal(ratifiedPoliticalPosture(hosted.state,c,target),'trade_pact');assert.equal(ratifiedPoliticalPosture(hosted.state,c,target,hosted.ratifiedTreaty!.expiresYear!),undefined);assert.equal(hosted.state.promotionMerit,s.promotionMerit);assert.deepEqual(hosted.state.galacticState?.planetControlOverrides,s.galacticState?.planetControlOverrides);assert.strictEqual(commitDiplomaticSummitOutcome(hosted.state,c,finished).state,hosted.state);
 assert.equal(hosted.ratifiedTreaty?.remainingYears,summitOutcomeTerms(finished).years);
 assert.equal(hosted.state.factionRep[target],s.factionRep[target]);
 const q=trade(hosted.state);assert.ok(q.unlocked,q.lockReason??'');assert.equal(q.siteId,'coruscant');assert.equal(q.annualTradeIncomeDelta,0);
 const implemented=executeFactionDiplomacy(hosted.state,target,'trade_pact',c,undefined,q.signature);assert.ok(implemented.success,implemented.message);const after=implemented.state;
 assert.equal(after.credits,s.credits);assert.equal(after.sovereignTreasury!.balance.cash,hosted.state.sovereignTreasury!.balance.cash-q.costCredits);assert.equal(localDiplomaticPacts(after,'coruscant',c)[target],'trade_pact');assert.equal(localDiplomaticPacts(after,'naboo',c)[target],undefined);assert.equal(getWarAndDiplomacyEconomyModifiers(after,'coruscant',c).activeTradePacts,1);assert.equal(getWarAndDiplomacyEconomyModifiers(after,'naboo',c).activeTradePacts,0);assert.equal(getWarAndDiplomacyEconomyModifiers(after).activeTradePacts,0);assert.deepEqual(after.galacticState?.planetControlOverrides,s.galacticState?.planetControlOverrides);assert.strictEqual(executeFactionDiplomacy(after,target,'trade_pact',c,undefined,q.signature).state,after);
 const imported=migrateCharacterState(JSON.parse(JSON.stringify(after)));assert.ok(imported);assert.equal(localDiplomaticPacts(imported,'coruscant',c)[target],'trade_pact');
 assert.equal(ratifiedPoliticalPosture(collapsed(after),c,target),undefined);
 assert.equal(getWarAndDiplomacyEconomyModifiers(collapsed(after),'coruscant',c).activeTradePacts,0);
 const branch=(x:CharacterState)=>forkLife(x,'slot_1',present(x),'Signed agreement',{history:'adaptive'},'diplomatic-fork')!;
 const fork=branch(after);
 for(const x of [fork,migrateCharacterState(JSON.parse(JSON.stringify(fork)))!,after]){
  assert.equal(ratifiedPoliticalPosture(x,c,target),'trade_pact');
  assert.equal(getWarAndDiplomacyEconomyModifiers(x,'coruscant',c).activeTradePacts,1);
  assert.equal(x.sovereignTreasury!.balance.cash,after.sovereignTreasury!.balance.cash);
  assert.equal(trade(x).unlocked,false);
 }
 const foreign={...after,galacticState:{...after.galacticState!,localDiplomaticReceipts:after.galacticState!.localDiplomaticReceipts!.map(r=>({...r,owner:'foreign'}))}};assert.equal(localDiplomaticPacts(foreign,'coruscant',c)[target],undefined);
 assert.equal(localDiplomaticPacts(branch(foreign),'coruscant',c)[target],undefined);
});
