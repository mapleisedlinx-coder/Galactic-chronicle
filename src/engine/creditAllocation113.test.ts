import test from 'node:test';
import assert from 'node:assert/strict';
import {buildCatalogForEra,makeSeededRng} from './testCatalog';
import {createCharacter,applyForJob,ageUpYear,getAvailableJobOperations,executeJobOperation} from './engine';
import {takeLoan,quoteDebtCollections} from './creditSinks';
import {getBankruptcyQuote,fileGalacticBankruptcy} from './creditRestructure';
import {buyOrLeaseProperty,togglePropertyRentalMode,sellOrTerminateProperty} from './realEstateHousehold';
import {deferPromotionReminder} from './simulation/promotionOffer';
import {getAnnualEconomyBreakdown} from './simulation/annualEconomy';
import type {CharacterState} from './types';
const c=buildCatalogForEra('old_republic');
function deterministic(run:()=>void){const random=Math.random,now=Date.now;let logical=1700113001000;Math.random=makeSeededRng(197113001);Date.now=()=>logical++;try{run();}finally{Math.random=random;Date.now=now;}}
function hired(name:string){const s=createCharacter(c,{name,eraId:'old_republic',startingYear:-3675,speciesId:'human',factionId:'independent_civilian',homeworld:'Coruscant',startingAge:28,sandboxRules:{difficulty:'standard'}},makeSeededRng(113001));assert.equal(s.credits,2367);const h=applyForJob(s,'or_ind_med_orderly',c);assert.ok(h.success,h.message);return h.state;}
function borrow(s:CharacterState,id:'igbc_citizen_loan'|'hutt_syndicate_tab'){const r=takeLoan(s,id);assert.ok(r.success,r.message);return r.state;}
function duty(s:CharacterState){for(const op of getAvailableJobOperations(s,c)){const r=executeJobOperation(s,op.id,c,()=>.01);if(r.success)s=r.state;}return s;}
function advance(s:CharacterState){const n=ageUpYear(s,c,()=>.97);assert.equal(n.currentYear,s.currentYear+1);return n;}
test('mixed actual note collection reserves compulsory cartel claims, no extra regulated principal',()=>deterministic(()=>{
 let s=borrow(borrow(hired('Mixed lawful note audit'),'igbc_citizen_loan'),'hutt_syndicate_tab');assert.equal(s.credits,57367);
 for(let i=0;i<3;i++){s=duty(s);s=advance(s);}
 const notes=s.debtState!.activeLoans;assert.equal(notes.find(l=>!l.isSyndicate)!.principalRemaining,3750);assert.equal(notes.find(l=>l.isSyndicate)!.principalRemaining,50000);
 const q=quoteDebtCollections(s,s.currentYear+1,s.age+1,false,2034);assert.equal(q.certainCartel,11000);assert.equal(q.principal,0);
 const forecast=getAnnualEconomyBreakdown(s,c,true).receipt;assert.equal(forecast.lines.find(l=>l.sourceId==='debt-principal')?.amount??0,0);assert.equal(forecast.lines.find(l=>l.sourceId==='debt-collections')?.amount,-11000);
 const n=advance(s),r=n.debtState!.creditBook!.lastAnnual!;assert.equal(r.cashOut,11000);assert.equal(r.paid,0);assert.equal(r.closingCredits,r.openingCredits-11000);assert.equal(n.debtState!.activeLoans.find(l=>!l.isSyndicate)!.principalRemaining,3750);assert.equal(n.debtState!.activeLoans.find(l=>l.isSyndicate)!.principalRemaining,50000);
 assert.equal(r.openingCredits,2034);assert.equal(n.credits,-8216);
}));
test('actual spare dwelling remains saleable means after changing rental to private',()=>deterministic(()=>{
 let s=duty(borrow(hired('Spare deed audit'),'igbc_citizen_loan'));assert.equal(s.credits,9401);
 for(let i=0;i<2;i++){const p=buyOrLeaseProperty(s,'outer_rim_hab_unit','owned');assert.ok(p.success,p.message);s=p.state;}
 assert.equal(s.credits,1001);for(let i=0;i<3;i++)s=advance(s);s=deferPromotionReminder(s);
 assert.equal(s.credits,1433);const primary=s.realEstate!.primaryPropertyId;const spare=s.realEstate!.properties.find(p=>p.id!==primary)!;assert.equal(spare.mode,'rental');
 const q=getBankruptcyQuote(s,c);assert.equal(q.liquidAssets,4024);assert.equal(q.allowed,false);
 const switched=togglePropertyRentalMode(s,spare.id);assert.ok(switched.success,switched.message);assert.equal(switched.state.realEstate!.primaryPropertyId,primary);assert.equal(switched.state.credits,s.credits);
 const next=getBankruptcyQuote(switched.state,c);assert.equal(next.liquidAssets,q.liquidAssets);assert.equal(next.allowed,false);assert.notEqual(next.signature,q.signature);
 assert.equal(fileGalacticBankruptcy(switched.state,q,c).state,switched.state);assert.equal(fileGalacticBankruptcy(switched.state,next,c).state,switched.state);
 const sale=sellOrTerminateProperty(switched.state,spare.id);assert.ok(sale.success,sale.message);assert.equal(sale.state.credits-switched.state.credits,next.liquidAssets);assert.equal(sale.state.realEstate!.primaryPropertyId,primary);
}));
