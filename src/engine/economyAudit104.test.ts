import test from 'node:test';
import assert from 'node:assert/strict';
import { BASE_CATALOG, GAME_CATALOG } from './catalog';
import { createLocalFileFetcher } from '../testing/catalogFetcher';
import { hydrateCatalogForEra, createCharacter, ensureDailyLifeState } from './engine';
import { createEmptyAnnualApLedger } from './actionPoints';
import { getHobbyQuote, getHobbyTracks, practiceHobby } from './daily/hobbies';
import { buildCharacterDramaScene, getDramaBeat2, resolveCharacterDramaScene } from './characterDrama';
import { getBankruptcyQuote, fileGalacticBankruptcy } from './personal/finances';
import type { CharacterState, RelationshipRecord } from './types';

const start = () => createCharacter(GAME_CATALOG, {name:'Economy Audit',eraId:'reign_of_empire',
  speciesId:'human',factionId:'independent_civilian',startingAge:29},()=>0.4);

test('10.4 quick hobby quotes match net settlement, repeat/overtime, loss and caps', async()=>{
  const catalog=await hydrateCatalogForEra(BASE_CATALOG,'reign_of_empire',{fetcher:createLocalFileFetcher()});
  const track=getHobbyTracks(catalog).find(t=>t.id==='swoop_racing')!;
  assert.ok(track.winCredits>0);
  const base={...start(),credits:5000,actionsRemaining:5};
  for(const [uses,overtime] of [[0,false],[1,false],[2,true],[4,true]] as const){
    const s:CharacterState={...base,dailyLife:{...ensureDailyLifeState(base),hobbyMastery:{...ensureDailyLifeState(base).hobbyMastery,swoop_racing:99}},
      annualApLedger:{...createEmptyAnnualApLedger(),actionUsage:{'hobby:swoop_racing':uses},overtimeActiveAction:overtime}};
    const quote=getHobbyQuote(s,track);
    const before=JSON.stringify(s);
    const win=practiceHobby(s,track.id,catalog,()=>0);
    assert.equal(win.success,true);
    assert.equal(win.state.credits-s.credits,quote.winNet);
    assert.ok(win.message.includes(`${quote.winNet > 0 ? '+' : ''}${quote.winNet} net cr`),win.message);
    assert.equal(win.state.dailyLife!.hobbyMastery.swoop_racing,100);
    const loss=practiceHobby(s,track.id,catalog,()=>0.999);
    assert.equal(loss.state.credits-s.credits,quote.lossNet);
    assert.ok(loss.message.includes(`${quote.lossNet} net cr`));
    assert.equal(JSON.stringify(s),before);
  }
});

test('10.4 zero-cost drama preserves signed debt and never trusts forged, stale, invalid or repeated choices',()=>{
  const base=start();
  const rival:RelationshipRecord={id:'same-rival',name:'Vex',role:'Rival',species:'human',affinity:20,alive:true};
  const s:CharacterState={...base,credits:-741,relationships:[rival]};
  const scene=buildCharacterDramaScene(s,GAME_CATALOG,rival.id)!;
  const first='acknowledge';const second='seal_truce';
  assert.ok(getDramaBeat2(scene,first).choices.some(c=>c.id===second));
  const before=JSON.stringify(s);
  const valid=resolveCharacterDramaScene(s,scene,first,second)!;
  assert.equal(valid.creditsDelta,0);
  assert.equal(valid.nextState.credits,-741);
  assert.equal(JSON.stringify(s),before);
  assert.equal(resolveCharacterDramaScene(valid.nextState,scene,first,second),null);
  assert.equal(buildCharacterDramaScene(valid.nextState,GAME_CATALOG,rival.id),null);
  for(const stale of [{...s,currentYear:s.currentYear+1},{...s,id:'another-life'},
    {...s,relationships:[{...rival,alive:false}]},{...s,relationships:[{...rival,detained:true}]},
    {...s,relationships:[]},{...s,currentPlanetId:'different-world'},
    {...s,relationships:[{...rival,currentPlanetId:'different-world'}]}])
    assert.equal(resolveCharacterDramaScene(stale,scene,first,second),null);
  assert.equal(resolveCharacterDramaScene(s,scene,'missing',second),null);
  assert.equal(resolveCharacterDramaScene(s,scene,first,'missing'),null);
  const forged=structuredClone(scene);forged.beat1.choices[0].effect.creditsDelta=999999;
  assert.equal(resolveCharacterDramaScene(s,forged,first,second),null);
  // Any real positive reward applies only its actual value against an existing deficit.
  const paid=resolveCharacterDramaScene(s,scene,'bargain',scene.beat2ByFirstChoice.bargain.choices[0].id)!;
  assert.equal(paid.nextState.credits,s.credits+paid.creditsDelta);
});

test('10.4 bankruptcy cannot mint credits, erase an overdraft, or be repeated',()=>{
  const base={...start(),credits:-740};
  assert.equal(fileGalacticBankruptcy(base).ok,false);
  const s:CharacterState={...base,debtState:{activeLoans:[{loanId:'loan',offerId:'igbc_citizen_loan',
    lenderName:'Bank',title:'Recorded debt',principalRemaining:1000,annualInterestRate:0.12,takenYear:base.currentYear-1,
    yearsElapsed:1,isSyndicate:false,totalPaid:100}],totalSectorTaxPaid:0,totalDebtInterestPaid:0,totalCreditsLostToSinks:0}};
  const q=getBankruptcyQuote(s);
  assert.equal(q.allowed,true);assert.equal(q.cashContribution,0);assert.equal(q.closingCredits,-740);assert.equal(q.forgiven,1000);
  const r=fileGalacticBankruptcy(s);assert.equal(r.ok,true);assert.equal(r.state.credits,-740);
  assert.equal(r.state.debtState?.activeLoans.length,0);
  assert.equal(fileGalacticBankruptcy({...r.state,debtState:s.debtState}).ok,false);
  const positive={...s,credits:200};const p=getBankruptcyQuote(positive);
  assert.equal(p.cashContribution,120);assert.equal(p.forgiven,880);assert.equal(fileGalacticBankruptcy(positive).state.credits,80);
  assert.equal(fileGalacticBankruptcy({...s,alive:false}).ok,false);
});
