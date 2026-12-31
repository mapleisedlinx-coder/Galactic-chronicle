import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BASE_CATALOG } from './catalog';
import { buildCatalogForEra } from './testCatalog';
import { createCharacter, applyForJob, getJobsForEra, ageUpYear, getAnnualEconomyBreakdown } from './engine';
import { 
  getBusinessTierFromJobId, computeBusinessEmpireSnapshot, renameBusinessEmpire, setBusinessIndustry,
  setBusinessDividendPolicy, hireBusinessStaff, openBusinessBranch, launchBusinessIPO, buybackBusinessShares,
  acquireBusinessRival, hireBusinessExecutive, unlockBusinessPerk, runBusinessPrCampaign,
  runBusinessExpansionDrive, runBusinessGovernmentContract, getBusinessGovernmentContractPreview,
  getBusinessEmpireAnnualEffects, inheritBusinessEmpireForHeir, syncBusinessEmpireOnJobChange,transferBusinessCapital
} from './businessEmpire';
import { backSenateCandidate, designateAncestralSeat, upgradeAncestralSeat, hostDynasticGala,
  launchConsortiumIpo, launchSubsidiaryAcquisition, enactCommercialCharter, forgeNobleHouseAlliance } from './simulation/tycoonEmpire';
import { combinedCorporateTaxRelief } from './annualBudget';
import { opening } from './regions';
import { buildTodayPriorityDeck } from './todayDeck';
import type { CharacterState } from './types';

const era = BASE_CATALOG.eras[0];
const catalog = buildCatalogForEra(era.id);
function life(age = 35): CharacterState {
  return {...createCharacter(catalog,{name:'Nera Venn',eraId:era.id,speciesId:era.speciesPool[0].id,
    factionId:era.defaultFactionId,startingAge:age,sandboxRules:{difficulty:'standard',startingAge:age}},()=>0.42),
    credits:10_000_000, actionsRemaining:6};
}
const job = (tier:number) => getJobsForEra(catalog,era.id).find(j=>getBusinessTierFromJobId(j.id)===tier)!;
function company(tier=10) {
  const founder=applyForJob(life(),job(1).id,catalog);
  assert.ok(founder.success);
  const funded=transferBusinessCapital(founder.state,catalog,'contribute',1_000_000);assert.ok(funded.success,funded.message);
  return syncBusinessEmpireOnJobChange({...funded.state,currentJobId:job(tier).id},catalog);
}
const managementActions = [
  (s:CharacterState)=>renameBusinessEmpire(s,catalog,'New Charter'),
  (s:CharacterState)=>setBusinessIndustry(s,catalog,'shipyards'),
  (s:CharacterState)=>setBusinessDividendPolicy(s,catalog,'cashout'),
  (s:CharacterState)=>hireBusinessStaff(s,catalog),
  (s:CharacterState)=>openBusinessBranch(s,catalog),
  (s:CharacterState)=>launchBusinessIPO(s,catalog),
  (s:CharacterState)=>buybackBusinessShares(s,catalog),
  (s:CharacterState)=>acquireBusinessRival(s,catalog,'rival_rim_couriers'),
  (s:CharacterState)=>hireBusinessExecutive(s,catalog,'coo'),
  (s:CharacterState)=>unlockBusinessPerk(s,catalog,'perk_holonet_academy'),
  (s:CharacterState)=>runBusinessPrCampaign(s,catalog,'scholarship_endowment'),
  (s:CharacterState)=>runBusinessExpansionDrive(s,catalog),
  (s:CharacterState)=>runBusinessGovernmentContract(s,catalog),
];
test('no action can charter a phantom company or mutate an inherited advanced company before 18',()=>{
  for (const age of [0,10,15,16,17,35]) {
    const empty=life(age);
    for(const op of managementActions){const result=op(empty); assert.equal(result.success,false);assert.equal(result.state,empty);}
    if(age>=18) continue;
    const heir=inheritBusinessEmpireForHeir(company(),empty);
    for(const op of managementActions){const result=op(heir);assert.equal(result.success,false);assert.equal(result.state,heir);}
    assert.equal(getBusinessEmpireAnnualEffects(heir,catalog).annualDividend,0);
    for(const op of [
      (s:CharacterState)=>designateAncestralSeat(s,'missing'),upgradeAncestralSeat,
      (s:CharacterState)=>hostDynasticGala(s,'deals'),backSenateCandidate,launchConsortiumIpo,
      (s:CharacterState)=>launchSubsidiaryAcquisition(s,'missing','friendly'),
      (s:CharacterState)=>enactCommercialCharter(s,'missing'),
      (s:CharacterState)=>forgeNobleHouseAlliance(s,'missing')
    ]){const result=op(heir);assert.equal(result.success,false);assert.match(result.message,/Age 18/);assert.equal(result.state,heir);}
  }
});
test('sixteen-year-old can found a legitimate solo shop, but cannot use executive age-18 actions',()=>{
  const s=life(16); const found=applyForJob(s,job(1).id,catalog);
  assert.ok(found.success);
  assert.ok(renameBusinessEmpire(found.state,catalog,'First Shop').success);
  assert.ok(!launchBusinessIPO(found.state,catalog).success);
  assert.ok(!unlockBusinessPerk(found.state,catalog,'perk_holonet_academy').success);
  const invalid=syncBusinessEmpireOnJobChange({...s,currentJobId:job(10).id},catalog);
  assert.equal(invalid.businessEmpire,undefined);
});
test('tenders and expansion cost one annual action and cannot duplicate through a same-year handover',()=>{
  const s=company();
  const preview=getBusinessGovernmentContractPreview(s,catalog);
  assert.ok(preview.canFulfill);
  const noActions={...s,actionsRemaining:0};
  assert.equal(runBusinessGovernmentContract(noActions,catalog).state,noActions);
  assert.equal(runBusinessExpansionDrive(noActions,catalog).state,noActions);
  const tender=runBusinessGovernmentContract(s,catalog);
  assert.ok(tender.success);assert.equal(tender.state.actionsRemaining,s.actionsRemaining-1);
  assert.equal(tender.state.credits,s.credits);assert.equal(computeBusinessEmpireSnapshot(tender.state,catalog).treasury.cash,computeBusinessEmpireSnapshot(s,catalog).treasury.cash-preview.cost);
  assert.equal(runBusinessGovernmentContract(tender.state,catalog).state,tender.state);
  const drive=runBusinessExpansionDrive(tender.state,catalog);
  assert.ok(drive.success);assert.equal(drive.state.actionsRemaining,s.actionsRemaining-2);
  const heir=inheritBusinessEmpireForHeir(drive.state,{...life(),currentYear:s.currentYear});
  assert.equal(runBusinessGovernmentContract(heir,catalog).state,heir);
  assert.equal(runBusinessExpansionDrive(heir,catalog).state,heir);
  const otherCareer=inheritBusinessEmpireForHeir(s,life());
  assert.equal(getBusinessGovernmentContractPreview(otherCareer,catalog).meritReward,0);
});
test('company forecasts depend on branch markets, not the owner’s location; annual settlement agrees',()=>{
  const s=company(4); const hq=s.businessEmpire!.branches[0].planetId;
  const region=catalog.planets.find(p=>p.id===hq)!.region;
  const winds=opening(s,catalog);
  const market=(jobs:number)=>({...s,winds:{...winds,regions:winds.regions.map(r=>r.name===region?{...r,jobs}:r)}});
  const boom=market(90), slump=market(10);
  const b=computeBusinessEmpireSnapshot(boom,catalog), d=computeBusinessEmpireSnapshot(slump,catalog);
  assert.ok(b.annualRevenue>d.annualRevenue);assert.ok(b.annualDividend>d.annualDividend);
  const card=buildTodayPriorityDeck(slump,catalog).cards.find(c=>c.id==='today_company');
  assert.equal(card?.target.subTab,'company');
  const elsewhere=catalog.planets.find(p=>p.region!==region)!;
  const away=computeBusinessEmpireSnapshot({...slump,currentPlanetId:elsewhere.id},catalog);
  assert.equal(d.annualDividend,away.annualDividend);
  const expected=getAnnualEconomyBreakdown(slump,catalog,true);
  const next=ageUpYear(slump,catalog,()=>0.99);
  assert.equal(next.lastBudget?.expected,expected.net);
  assert.equal(next.lastBudget?.expected,next.lastBudget?.recurring);
  assert.equal(combinedCorporateTaxRelief(0.4,0.4),0.45);
});
