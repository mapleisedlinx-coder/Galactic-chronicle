// 9.6 live UI regression through existing My Life → Story & Path → Life journey.
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createRequire} from 'node:module';
import {preview} from 'vite';
const {chromium}=createRequire(process.env.BROWSER_DEPS||import.meta.url)('playwright-core');
const server=await preview({preview:{host:'127.0.0.1',port:4298,strictPort:true}});
let browser;
try {
  browser=await chromium.launch({...(process.env.CHROME_BIN?{executablePath:process.env.CHROME_BIN,args:['--no-sandbox','--disable-dev-shm-usage']}:{channel:'chrome'}),headless:true});
  const errors=[];
  const seed=JSON.parse(await readFile('scripts/fixtures/fleet.json','utf8'));
  const spouse={id:'parent-qa',name:'Co Parent',role:'Spouse',married:true,alive:true,age:30,species:'Human',affinity:90,currentPlanetId:'naboo',currentHomeworld:'Naboo'};
  const kid={id:'kid-qa',name:'Dependent Child',role:'Child',isChild:true,alive:true,age:9,species:'Human',affinity:75,coParentId:spouse.id};
  async function boot(age, divorced=false){
    const page=await browser.newPage({viewport:{width:360,height:800},hasTouch:true,reducedMotion:'reduce'});
    page.on('pageerror',e=>errors.push(e.message));
    page.setDefaultTimeout(15000);
    const state={...seed,age,credits:80000,actionsRemaining:3,activeInjury:null,pendingEventId:null,pendingTransitionId:null,pendingPromotionOffer:null,pendingCareerMilestoneId:null,pendingProceduralEvent:null,pendingTurningPoint:null,familyFinance:undefined,relationships:[divorced?{...spouse,married:false,role:'Former Spouse'}:spouse,divorced?{...kid,currentPlanetId:seed.currentPlanetId,currentHomeworld:seed.homeworld,custody:{coParentId:spouse.id,plan:'shared',agreedYear:seed.currentYear,reviewed:false}}:kid]};
    await page.addInitScript(state=>{if(!localStorage.getItem('sw_life_sim_save_slots_v2'))localStorage.setItem('sw_life_sim_save_slots_v2',JSON.stringify({slot_1:{slotId:'slot_1',updatedAt:new Date().toISOString(),state}}));},state);
    await page.goto('http://127.0.0.1:4298/');
    await page.getByTestId('title-continue-btn').tap();
    await page.getByTestId('overview-lens-story').tap();
    return page;
  }
  const stored=page=>page.evaluate(()=>JSON.parse(localStorage.getItem('sw_life_sim_save_slots_v2')).slot_1.state);
  const married=await boot(35);
  await married.getByTestId('journey-household-finance-separate').tap();
  await married.waitForFunction(()=>JSON.parse(localStorage.getItem('sw_life_sim_save_slots_v2')).slot_1.state.familyFinance?.plan==='separate');
  assert.equal((await stored(married)).familyFinance.plan,'separate');
  await married.reload();await married.getByTestId('title-continue-btn').tap();
  assert.equal((await stored(married)).familyFinance.plan,'separate');
  await married.close();
  // The selected child physically starts on the seed's known world; the
  // actual co-parent is on Naboo. An old unknown-location child cannot be
  // teleported by selecting a custody plan.
  const divorced=await boot(35,true);
  const custodyButton=divorced.getByTestId('journey-household-custody-kid-qa-other');
  await custodyButton.waitFor({state:'visible'});
  assert.ok(await custodyButton.isEnabled());
  const beforeCustody=await stored(divorced);
  assert.equal(beforeCustody.relationships.find(r=>r.id==='kid-qa').currentPlanetId,seed.currentPlanetId);
  assert.equal(beforeCustody.relationships.find(r=>r.id===spouse.id).currentPlanetId,'naboo');
  const fareMatch=(await custodyButton.innerText()).match(/([\d,]+) cr escorted passage/);
  assert.ok(fareMatch,'The actual custody passage must disclose its price.');
  const fare=Number(fareMatch[1].replaceAll(',',''));assert.ok(fare>0);
  for(const [width,height] of [[320,650],[720,960],[960,720]]) {
    await divorced.setViewportSize({width,height});
    const button=divorced.getByTestId('journey-household-custody-kid-qa-other');
    assert.ok(await button.isVisible());
    assert.ok(await button.evaluate(el=>el.getBoundingClientRect().height>=44));
    assert.ok(await divorced.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
  }
  await divorced.getByTestId('journey-household-custody-kid-qa-other').tap();
  await divorced.waitForFunction(()=>JSON.parse(localStorage.getItem('sw_life_sim_save_slots_v2')).slot_1.state.relationships.find(r=>r.id==='kid-qa')?.custody?.plan==='other');
  const state=await stored(divorced);assert.equal(state.relationships.find(r=>r.id==='kid-qa').custody.plan,'other');
  assert.equal(state.relationships.find(r=>r.id==='kid-qa').currentPlanetId,'naboo');
  assert.equal(state.relationships.find(r=>r.id===spouse.id).currentPlanetId,'naboo');
  assert.equal(state.currentPlanetId,beforeCustody.currentPlanetId);
  assert.equal(state.credits,beforeCustody.credits-fare,'Actual escorted passage charges the quoted fare.');
  assert.equal(state.actionsRemaining,beforeCustody.actionsRemaining);
  assert.match(await divorced.getByTestId('journey-receipt').innerText(),new RegExp('Escorted commercial passage paid '+fare+' cr'));
  await divorced.reload();await divorced.getByTestId('title-continue-btn').tap();
  const reloadedCustody=await stored(divorced);
  assert.equal(reloadedCustody.relationships.find(r=>r.id==='kid-qa').custody.plan,'other');
  assert.equal(reloadedCustody.relationships.find(r=>r.id==='kid-qa').currentPlanetId,'naboo');
  assert.equal(reloadedCustody.credits,state.credits);assert.equal(reloadedCustody.actionsRemaining,state.actionsRemaining);
  await divorced.close();
  // 10.3: use the actual succession entry point, not an engine-only fixture.
  // Reject the heir on both durable backends first; then allow the actual IDB
  // transaction while the local mirror still fails quota. Neither path may
  // confuse the mirror with the authoritative dynasty.
  const legacy=await browser.newPage({viewport:{width:390,height:844},hasTouch:true,reducedMotion:'reduce'});
  legacy.on('pageerror',e=>errors.push(e.message));
  legacy.setDefaultTimeout(15000);
  const parent={...seed,id:'qa-legacy-parent',age:53,credits:100000,actionsRemaining:3,
    activeInjury:null,pendingEventId:null,pendingTransitionId:null,pendingPromotionOffer:null,pendingCareerMilestoneId:null,pendingProceduralEvent:null,pendingTurningPoint:null,
    relationships:[{...kid,id:'legacy-adult',age:26},{...kid,id:'legacy-younger',age:19}],designatedHeirId:undefined,
    businessEmpire:{charterId:'qa-legacy-company',companyName:'Legacy Freight',ticker:'LFT',industryId:'logistics',foundedYear:seed.currentYear-3,peakTier:1,staffCount:1,branches:[{planetId:'naboo',planetName:'Naboo',openedYear:seed.currentYear-3,isHeadquarters:true}],isPublic:false,founderEquityPct:100,valuationMultiplier:1,sharePrice:0,peakValuation:100000,lifetimeDividends:500,history:[{year:seed.currentYear-1,age:52,tier:1,revenue:10000,dividend:500,branches:1,staff:1,valuation:100000,sharePrice:0}]}};

  await legacy.addInitScript(state=>{
    const key='sw_life_sim_save_slots_v2';
    if(!localStorage.getItem(key))localStorage.setItem(key,JSON.stringify({slot_1:{slotId:'slot_1',updatedAt:new Date().toISOString(),state}}));
    const set=Storage.prototype.setItem;
    Storage.prototype.setItem=function(key,value){
      if(window.__rejectLocalLegacyHandoff && key==='sw_life_sim_save_slots_v2'){
        const next=JSON.parse(value).slot_1?.state;
        if(next?.id!==state.id)throw new DOMException('QA injected quota failure','QuotaExceededError');
      }
      return set.call(this,key,value);
    };
    const put=IDBObjectStore.prototype.put;
    IDBObjectStore.prototype.put=function(record,...args){
      if(window.__rejectIdbLegacyHandoff && this.name==='save_slots' && record?.slotId==='slot_1' && record?.state?.id!==state.id){
        // Abort the actual readwrite transaction without an uncaught exception.
        // A local-only failure is NOT a failed handoff in 10.9.
        this.transaction.abort();
        return undefined;
      }
      return put.call(this,record,...args);
    };
  },parent);
  await legacy.goto('http://127.0.0.1:4298/');
  await legacy.getByTestId('title-continue-btn').tap();
  async function showEstate(page=legacy){
    await page.getByTestId('mobile-tab-self').tap();
    await page.getByTestId('life-subtab-family').tap();
    const drawer=page.getByTestId('life-more-family-drawer');
    await drawer.waitFor();
    if(await drawer.getAttribute('data-collapsed')==='true')await drawer.locator('button').first().tap();
    await page.getByTestId('life-open-succession-preview-btn').tap();
    await page.getByTestId('age50-succession-preview-modal').waitFor();
  }
  const confirm=async()=>{
    await legacy.getByTestId('continue-as-heir-btn-legacy-adult').tap();
    await legacy.getByTestId('confirm-continue-heir-legacy-adult').tap();
  };
  const hall=()=>legacy.evaluate(()=>JSON.parse(localStorage.getItem('galactic_chronicle_hall_of_legends_v1')??'[]'));
  const baselineHall=await hall();
  await showEstate();
  assert.equal(await legacy.getByTestId('succession-signed-parent-credits').innerText(),(100000).toLocaleString('en-US')+' cr');
  assert.equal(await legacy.getByTestId('succession-parent-overdraft').innerText(),'0 cr');
  assert.match(await legacy.getByTestId('legacy-estate-early-company-legacy-adult').innerText(),/No transfer/);
  assert.match(await legacy.getByTestId('legacy-estate-posthumous-company-legacy-adult').innerText(),/Receives Legacy Freight/);
  const idbSlot=()=>legacy.evaluate(()=>new Promise((resolve,reject)=>{
    const open=indexedDB.open('sw_life_sim_idb_v1',1);
    open.onerror=()=>reject(open.error);
    open.onsuccess=()=>{
      const db=open.result,tx=db.transaction('save_slots','readonly'),read=tx.objectStore('save_slots').get('slot_1');
      read.onsuccess=()=>resolve(read.result??null);
      read.onerror=()=>reject(read.error);
      tx.oncomplete=()=>db.close();
    };
  }));
  const baselineLocal=await stored(legacy),baselineIdb=await idbSlot();
  await legacy.evaluate(()=>{window.__rejectLocalLegacyHandoff=true;window.__rejectIdbLegacyHandoff=true;});
  await confirm();
  await legacy.getByText('Succession could not be saved safely.',{exact:false}).first().waitFor({state:'attached'});
  assert.deepEqual(await stored(legacy),baselineLocal,'Failed handoff must not change the local parent record');
  assert.deepEqual(await idbSlot(),baselineIdb,'Failed handoff must not change the authoritative IndexedDB slot');
  assert.deepEqual(await hall(),baselineHall,'A failed handoff must not archive a still-playable parent');
  await legacy.reload();
  await legacy.getByTestId('title-continue-btn').tap();
  assert.equal((await stored(legacy)).id,parent.id,'Both-backend failure preserves parent after reload');
  await showEstate();
  await legacy.evaluate(()=>{window.__rejectLocalLegacyHandoff=true;window.__rejectIdbLegacyHandoff=false;});
  await confirm();
  await legacy.waitForFunction(async id=>{
    const db=await new Promise((resolve,reject)=>{const req=indexedDB.open('sw_life_sim_idb_v1',1);req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);});
    try{return await new Promise((resolve,reject)=>{const tx=db.transaction('save_slots','readonly'),read=tx.objectStore('save_slots').get('slot_1');read.onsuccess=()=>resolve(Boolean(read.result?.state?.id&&read.result.state.id!==id));read.onerror=()=>reject(read.error);});}finally{db.close();}
  },parent.id);
  const committed=await idbSlot(),successor=committed.state;
  assert.equal((await stored(legacy)).id,parent.id,'Quota-protected local mirror remains unchanged until hydration');
  assert.equal(committed.pendingHall?.id,'legend_'+parent.id,'Authoritative IDB-only handoff includes durable outbox');
  assert.equal(successor.generation,parent.generation+1);
  assert.equal(successor.currentYear,parent.currentYear);
  assert.equal(successor.businessEmpire,undefined);
  assert.equal(successor.handoffReceipt?.company.receives,false);
  assert.equal(successor.handoffReceipt?.mode,'early');
  await legacy.waitForFunction(id=>JSON.parse(localStorage.getItem('galactic_chronicle_hall_of_legends_v1')??'[]').filter(entry=>entry.id==='legend_'+id).length===1,parent.id);
  assert.equal((await hall()).filter(entry=>entry.id==='legend_'+parent.id).length,1,'Committed succession archives the original life exactly once');
  await legacy.reload();
  await legacy.waitForFunction(id=>JSON.parse(localStorage.getItem('sw_life_sim_save_slots_v2')??'{}').slot_1?.state?.id===id,successor.id);
  assert.equal((await stored(legacy)).id,successor.id,'Committed IDB-only successor must survive reload and restore local mirror');
  assert.equal((await hall()).filter(entry=>entry.id==='legend_'+parent.id).length,1,'Outbox recovery cannot archive the same parent twice');
  await legacy.close();
  // Actual signed negative estate in an independent slot, through the same
  // public handoff route. The historical parent liability never becomes the heir's debt.
  const overdrawn=await browser.newPage({viewport:{width:390,height:844},hasTouch:true,reducedMotion:'reduce'});
  overdrawn.on('pageerror',e=>errors.push(e.message));overdrawn.setDefaultTimeout(15000);
  const stressed={...parent,id:'qa-overdrawn-parent',credits:-15209.25,businessEmpire:undefined,debtState:undefined};
  await overdrawn.addInitScript(state=>{if(!localStorage.getItem('sw_life_sim_save_slots_v2'))localStorage.setItem('sw_life_sim_save_slots_v2',JSON.stringify({slot_1:{slotId:'slot_1',updatedAt:new Date().toISOString(),state}}));},stressed);
  await overdrawn.goto('http://127.0.0.1:4298/');await overdrawn.getByTestId('title-continue-btn').tap();await showEstate(overdrawn);
  assert.equal(await overdrawn.getByTestId('succession-signed-parent-credits').innerText(),(-15209.25).toLocaleString('en-US')+' cr');
  assert.equal(await overdrawn.getByTestId('succession-parent-overdraft').innerText(),(15209.25).toLocaleString('en-US')+' cr');
  assert.match(await overdrawn.getByTestId('succession-parent-balance').innerText(),/not deducted twice or transferred as a debt/);
  assert.equal(await overdrawn.getByTestId('succession-net-estate').innerText(),'0 cr');
  await overdrawn.getByTestId('continue-as-heir-btn-legacy-adult').tap();await overdrawn.getByTestId('confirm-continue-heir-legacy-adult').tap();
  await overdrawn.waitForFunction(id=>{const current=JSON.parse(localStorage.getItem('sw_life_sim_save_slots_v2')??'{}').slot_1?.state?.id;return !!current&&current!==id;},stressed.id);
  const signedHeir=await stored(overdrawn);assert.equal(signedHeir.credits,0);assert.equal(signedHeir.debtState?.activeLoans?.length??0,0);assert.ok(!signedHeir.debtState?.overdraft);
  assert.deepEqual(signedHeir.handoffReceipt.parentBalance,{signedCredits:-15209.25,overdraftLiability:15209.25});
  await overdrawn.reload();await overdrawn.getByTestId('title-continue-btn').tap();
  await overdrawn.getByTestId('mobile-tab-self').tap();await overdrawn.getByTestId('life-subtab-family').tap();
  const familyDrawer=overdrawn.getByTestId('life-more-family-drawer');await familyDrawer.waitFor();if(await familyDrawer.getAttribute('data-collapsed')==='true')await familyDrawer.locator('button').first().tap();
  const albumTab=overdrawn.getByTestId('life-family-consoles-tab-family_album');await albumTab.waitFor({state:'visible'});await albumTab.tap();
  const historic=overdrawn.getByTestId('legacy-handoff-receipt');await historic.waitFor();await historic.locator('summary').tap();
  assert.equal(await overdrawn.getByTestId('legacy-handoff-signed-credits').innerText(),(-15209.25).toLocaleString('en-US')+' cr');
  assert.equal(await overdrawn.getByTestId('legacy-handoff-overdraft').innerText(),(15209.25).toLocaleString('en-US')+' cr');
  assert.match(await overdrawn.getByTestId('legacy-handoff-parent-balance').innerText(),/no debt was inherited/);
  await overdrawn.close();
  console.log('Signed estate: actual negative predecessor balance is disclosed separately, heir carries no liability, historical receipt survives reload.');
  console.log('Legacy handoff: both-backend rejection preserves parent and Hall; IDB-only retry commits heir and outbox, restores mirror on reload, archives once.');
  assert.deepEqual(errors,[]);
  console.log('Family realism: adult finance agreement stored, co-parent custody moved named child, three Fold viewports readable.');
}finally{await browser?.close();await new Promise(r=>server.httpServer.close(r));}
