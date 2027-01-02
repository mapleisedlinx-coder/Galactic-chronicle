import {careerAttendance} from '../careerNetwork';
import {careerPayrollSupported} from '../careerStationCore';
import {quoteOverdraftInterest} from '../creditBook';
import {isScenarioCurrentJob} from '../sovereignScenario/model';
import {quoteSovereignAnnual} from '../sovereignScenario/treasury';
import {siteExposure} from '../economicExposure';
import {activeFreightManifest} from '../freightManifest';
import {regionalBlockade} from '../regionalCauses';
import { workSchedulePayFactor } from '../careerWork';
import type {BusinessOperatingReceipt} from '../businessTreasury';
import { hardAnnualContributionBreakdown } from '../difficulty';
import { quoteDebtCollections } from '../creditSinks';
import { addAnnualLine, buildAnnualReceipt, receiptTotal } from '../annualReceipt';
import { computeBandCharterAnnualEffects } from '../bandThresholdDilemmas';
import { getSupremacyThronePerks } from '../governance/supremacy';
import { catalogForCharacter } from '../governance/registry';
import { employerWagePlanetId, localIndustryPremium } from '../planetIdentity';
import { careerCredentialMultiplier } from '../lifeSaga/career';
import { annualPropertyQuote } from '../realEstateHousehold';
import { familyBudgetQuote } from '../lifePath';
import { getLivingGalaxy5EconomyEffect } from '../livingGalaxy/legacy';
import { isJobAgeEligible } from '../ageAndRoleGates';
import { estatePay } from '../bloodlines';
import { getArcadeMasteryStipend } from '../arcadeMastery';
import { workshopPay } from '../homecoming';
import { settleYear, combinedCorporateTaxRelief } from '../annualBudget';
import { production } from '../farshore';
import { localEconomy,planetEconomy } from '../regions';
import { registeredResidenceId } from '../settlements/model';
import { livingCostFactor, worldIncome, worldIncomeExposures, worldPay } from '../livingWorld';
import { getAnnualOfficeStipend } from '../elections';
import { getAnnualYouthClubProgression } from '../youthEngine';
import { getAnnualInsurancePremiumTotal } from '../deepLifeEngine';
import { getEraAdjustedLivingCost } from '../livingHistory';
import type { AnnualEconomyBreakdown, AnnualReceiptLine, CharacterState, GameCatalog, EconomicExposure } from '../types';
import { getAnnualTreatyDividendTotal } from '../diplomaticSummit';
import { districtBill } from '../everydayExpanded';
import { getActiveTempSalaryMultiplier } from './eraCycle.js';
import { getDoctrineCabinetSummary } from '../governance/directives';
import { quoteSpouseIncome, getEligibleYouthTrack } from '../everydayLife';
import { getCrewPassiveBonuses } from '../expandedSystems';
import { getDailyRoutines, getEffectiveAnnualHousingCost } from '../dailyLife';
import { getEffectiveShipStats } from '../sandbox/starships';
import { getStrongholdAnnualEconomy } from '../sandbox/strongholds';
import { computeActiveSenateLawEffects } from '../institutions/senate';
import { getAnnualVenueAndDroidEconomy } from '../droidsVenuesHolocrons';
import { getAnnualSystems2To7Economy } from '../operations/annualOperations';
import { getDistrictLivingCostMultiplier, getOverhaulSalaryMultiplier } from '../livingGalaxyOverhaul';
import { ADULT_AGE } from '../enginePrimitives';
import {
  getAnnualPensionTotal,
  getCurrentPlanet,
  getEraById,
  getJobById,
  getMilestoneAnnualStipendTotal,
  getStarshipById,
} from '../catalogIndex';
import { getEducationSalaryMultiplier } from './education';
import { getTycoonAnnualEconomy } from './tycoonEmpire';
import { buildDefaultBusinessEmpireState,computeBusinessEmpireSnapshot, getBusinessEmpireAnnualEffects, getBusinessTierFromJobId } from '../businessEmpire';

// Underworld crime helpers, endgame projects/charity/ribbons, and lore queries live in ./prisonAndCrime, ./legacyAndCharity, and ./loreQueries.

// Keep the forecast and the actual turn on the same rates. Random dividends,
// incidents and changes of job or government can still change the final receipt.
export function annualHoldings(state:CharacterState, catalog:GameCatalog) {
  let assetIncome=workshopPay(state)+estatePay(state)+getArcadeMasteryStipend(state), assetUpkeep=0, assetMorale=0, bestShipCombat=0, starshipIncome=0, endgameIncome=0;
  for (const id of state.ownedAssetIds) {
    const a=catalog.life.assets.find(v=>v.id===id);
    if (!a) continue;
    assetUpkeep+=a.annualUpkeep;
    assetMorale+=a.annualMoraleBonus;
    assetIncome+=a.annualIncomeBonus??0;
  }
  for (const id of state.ownedStarshipIds??[]) {
    const ship=getStarshipById(catalog,id);
    if(!ship) continue;
    const stats=getEffectiveShipStats(state,ship);
    assetUpkeep+=ship.annual_upkeep;
    if(stats.cargoCapacity>=5) starshipIncome+=stats.cargoCapacity*32;
    bestShipCombat=Math.max(bestShipCombat,stats.combatRating);
  }
  for(const id of state.ownedEndgameProjectIds??[])
    endgameIncome+=catalog.life.endgameProjects?.find(v=>v.id===id)?.annualIncome??0;
  return {assetIncome,assetUpkeep,assetMorale,bestShipCombat,starshipIncome,endgameIncome};
}

export function annualRates(state:CharacterState,catalog:GameCatalog,basePay:number|undefined,
  detained:boolean,eraId:string,baseCost:number, age = state.age+1, payJobId=state.currentJobId,companyReceipt?:BusinessOperatingReceipt) {
  const regional=localEconomy(state,catalog);
  const challenge=state.sandboxRules?.challenge!=null;
  const challengeAt=(site:string)=>challenge?getLivingGalaxy5EconomyEffect(state,site):undefined;
  const senateLawFx=computeActiveSenateLawEffects(state,catalog);
  const payJob=getJobById(catalog,payJobId);
  const wagePlanet=employerWagePlanetId(state,catalog,payJob);
  const wageRegion=wagePlanet===state.currentPlanetId?regional:planetEconomy(state,catalog,wagePlanet);
  const challengeWage=challengeAt(wagePlanet);
  const siteWageFactor=(1+wageRegion.pay/100)*(challengeWage?.salaryMultiplier??1);
  const wagePct=(siteWageFactor-1)*100;
  const wageCause=challengeWage?.activeCondition;
  const wageSites=siteExposure(state,catalog,wagePlanet,'wage',wagePct,1,wageCause?{id:'condition/'+state.eraId+'/'+wagePlanet+'/'+wageCause.kind+'/'+wageCause.startedYear,label:wageCause.label}:undefined);
  const alt=state.galacticState?.timelineMode==='divergent'?state.galacticState.activeAlternateEra:null;
  const salaryMultiplier=alt && Number.isFinite(alt.salaryMultiplier)?Math.max(.5,Math.min(2,alt.salaryMultiplier)):1;
  const costMultiplier=alt && Number.isFinite(alt.livingCostModifier)?Math.max(.5,Math.min(2,alt.livingCostModifier)):1;
  const factor=salaryMultiplier*getOverhaulSalaryMultiplier(state)*worldPay(state)*siteWageFactor;
  const supported=careerPayrollSupported(state,catalog,payJob);
  const companyPay=payJob&&supported&&isJobAgeEligible(state.age,payJob)&&getBusinessTierFromJobId(payJob.id)>0;
  const ownerReceipt=companyPay?(companyReceipt??computeBusinessEmpireSnapshot({...state,currentJobId:payJobId},catalog,state.currentYear+1,detained).operatingReceipt):undefined;
  const scenarioPay=isScenarioCurrentJob(state);
  // Attendance and reduced-hours terms are independent: a remote retained
  // appointment is unpaid leave, not an active reduced-hours contract.
  const away=payJobId===state.currentJobId&&careerAttendance(state,catalog).unpaidAway;
  const salary=scenarioPay?(quoteSovereignAnnual(state,catalog,state.currentYear+1,detained)?.salaryPaid??0):detained || !basePay || away || !supported ? 0 : companyPay?ownerReceipt!.ownerCompensation : Math.max(0,Math.round(basePay *
    getEducationSalaryMultiplier(state,catalog) * careerCredentialMultiplier(state,catalog) * getActiveTempSalaryMultiplier(state) *
    factor * (1+senateLawFx.salaryPct) * (1+localIndustryPremium(state,catalog,payJob)/100) * workSchedulePayFactor(state,payJobId,catalog)));
  // Use unmodified catalog base before the explicit alternate-era factor, even when the caller passed an already effective-era fallback.
  const cost=getCurrentPlanet(state,catalog)?.cost_of_living ?? catalog.eras.find(e=>e.id===eraId)?.costOfLivingBase ?? baseCost;
  const residence=registeredResidenceId(state);
  const home=residence&&residence!==state.currentPlanetId?catalog.planets.find(p=>p.id===residence):undefined;
  // A retained address still incurs household groceries/utilities while away.
  // Household and travel expenses are separate from the employer's wage station; do not charge two full annual budgets.
  const siteCost=(id:string,base:number,weight:number)=>{
    const q=id===state.currentPlanetId?regional:planetEconomy(state,catalog,id);
    const legacy=challengeAt(id), condition=legacy?.activeCondition;
    const multiplier=(1+q.cost/100)*(legacy?.livingCostMultiplier??1),pct=(multiplier-1)*100;
    return {expenses:getEraAdjustedLivingCost(base,eraId)*multiplier,sites:siteExposure(state,catalog,id,'cost',pct,weight,condition?{id:'condition/'+state.eraId+'/'+id+'/'+condition.kind+'/'+condition.startedYear,label:condition.label}:undefined)};
  };
  const station=siteCost(state.currentPlanetId,cost,home ? .3 : 1);
  const household=home?siteCost(home.id,home.cost_of_living,.7):station;
  const stationExpenses=station.expenses,householdExpenses=household.expenses;
  const costSites=home?[...household.sites,...station.sites]:station.sites;
  const basicExpenses=home?householdExpenses*.7+stationExpenses*.3:stationExpenses;
  const assignedJob = getJobById(catalog,state.currentJobId);
  const activeJob=detained || (assignedJob && (!isJobAgeEligible(state.age, assignedJob)||!careerPayrollSupported(state,catalog,assignedJob))) ? undefined : assignedJob;
  const rankTier=scenarioPay?0:activeJob?.rankTier ?? 0;
  const rankLifestyle=age<ADULT_AGE || detained ? 0 :
    rankTier>=12
      ? Math.round((rankTier-10)*(rankTier-10)*1800)
      : Math.max(0,rankTier-3)*650;
  const wealthLifestyle=age<ADULT_AGE || detained ? 0 :
    Math.round(Math.max(0,state.credits-250000)*0.03);
  const raw=age<ADULT_AGE || detained ? 0 : costMultiplier*basicExpenses *
    livingCostFactor(state)*getDistrictLivingCostMultiplier(state) +
    rankLifestyle + wealthLifestyle;
  const livingCost=Math.max(0,Math.round(raw*(1+senateLawFx.taxCostPct)));
  return {salary,senateLawFx,regional,livingCost,baseLiving:Math.round(raw),wageSites:scenarioPay?[]:companyPay?ownerReceipt?.marketSites??[]:wageSites,costSites};
}

/** Canonical recurring household settlement used by both preview and actual age-up.
 * Values reflect opening ownership/agreements; actual detention and market prices are explicit overrides. */
export function quoteRecurringHousehold(state:CharacterState,catalog:GameCatalog,params:{
  age:number; year:number; detained:boolean; payJobId:CharacterState['currentJobId'];
  eraId:string; baseCost:number; openingForTax:number; marketDividends?:number; latePrivateNet?:number; decreeRevenue?:number; decreeUpkeep?:number;
}) {
  const {age,year,detained,payJobId,eraId,baseCost,openingForTax}=params;
  const lines: AnnualReceiptLine[]=[];
  const add=(id:string,reason:string,amount:number,causes?:EconomicExposure[])=>addAnnualLine(lines,year,id,reason,amount,causes);
  const job=getJobById(catalog,payJobId);
  const activeJob=job&&isJobAgeEligible(state.age,job)&&careerPayrollSupported(state,catalog,job)?job:undefined;
  const companyOpening=state.businessEmpire??(activeJob&&getBusinessTierFromJobId(activeJob.id)>0?buildDefaultBusinessEmpireState({...state,currentJobId:payJobId},catalog):undefined);
  const companyReceipt=companyOpening?computeBusinessEmpireSnapshot({...state,currentJobId:payJobId,businessEmpire:companyOpening},catalog,year,detained).operatingReceipt:undefined;
  const rates=annualRates(state,catalog,activeJob?.salary,detained,eraId,baseCost,age,payJobId,companyReceipt);
  const scenario=isScenarioCurrentJob(state);
  const publicReceipt=scenario?quoteSovereignAnnual(state,catalog,Math.max(year,state.currentYear+1),detained):undefined;
  const {senateLawFx,regional,livingCost,baseLiving,wageSites,costSites}=rates;
  const salary=scenario?publicReceipt?.salaryPaid??0:rates.salary;
  const pension=detained||scenario?0:getAnnualPensionTotal(state);
  const cabinet=getDoctrineCabinetSummary(state,catalog);
  const decreeRevenue=detained||scenario?0:params.decreeRevenue??cabinet.netAnnualRevenue;
  const decreeUpkeep=detained||scenario?0:params.decreeUpkeep??cabinet.netAnnualUpkeep;
  let milestoneStipend=0, assetIncome=0, assetUpkeep=0;
  const stipend=(id:string,label:string,amount:number)=>{if(!detained&&!scenario){milestoneStipend+=amount;add(id,label,amount);}};
  const asset=(id:string,label:string,amount:number,causes?:EconomicExposure[])=>{if(!detained){if(amount>=0)assetIncome+=amount;else assetUpkeep-=amount;add(id,label,amount,causes);}};
  add('salary','Employment wages or lawful owner compensation',salary,wageSites);
  add('pension','Retirement pension',pension);
  stipend('milestone-stipends','Career and milestone stipends',getMilestoneAnnualStipendTotal(state,catalog));
  stipend('decree-revenue','Authorized personal decree receipts',decreeRevenue);
  stipend('senate-stipend','Senate and active law stipends',(state.senateChamberState?.annualSenateStipendBonus??0)+senateLawFx.annualStipendDelta);
  stipend('treaty-dividend','Diplomatic treaty dividend',getAnnualTreatyDividendTotal(state));
  stipend('office-stipend','Elected office stipend',getAnnualOfficeStipend(state,catalog));
  const supremacy=getSupremacyThronePerks(state,catalog);
  stipend('supremacy-stipend','Sovereign appointment stipend',supremacy?.isActive?supremacy.annualStipendCredits:0);
  const charter=computeBandCharterAnnualEffects(state);
  stipend('charter-stipend','Sworn charter salary bonus',Math.round(salary*charter.annualStipendBonusPct/100));
  const holdings=annualHoldings(state,catalog),crew=getCrewPassiveBonuses(state),stronghold=getStrongholdAnnualEconomy(state);
  const venue=getAnnualVenueAndDroidEconomy(state,catalog),operations=getAnnualSystems2To7Economy(state);
  const tycoon=getTycoonAnnualEconomy(state),business=getBusinessEmpireAnnualEffects(state,catalog);
  asset('asset-income','Owned assets, estate and workshop income',holdings.assetIncome);
  asset('asset-upkeep','Owned asset and ship upkeep',-holdings.assetUpkeep);
  asset('decree-upkeep','Personal decree obligations',-decreeUpkeep);
  asset('venue-income','Venue income',venue.venueIncome);
  asset('droid-income','Droid income',venue.droidIncome);
  asset('creature-upkeep','Owned creature upkeep',-venue.creatureUpkeep);
  asset('sponsorship','Sponsorship income',operations.sponsorshipIncome);
  asset('hyperlane-royalties','Hyperlane royalties',operations.hyperlaneRoyalties);
  asset('fleet-patrol','Fleet patrol income',operations.fleetPatrolIncome);
  asset('fleet-upkeep','Fleet upkeep',-operations.fleetUpkeep);
  asset('stronghold-upkeep','Stronghold upkeep',-stronghold.upkeep);
  asset('business-dividend','Business distribution to household',companyReceipt?.ownerDividend??0,companyReceipt?.marketSites);
  asset('dynasty-dividend','Dynasty enterprise distribution',tycoon.annualDividend);
  asset('pet-care','Pet care',-(state.ownedPets??[]).filter(p=>p.age+1<=p.maxLifespan).reduce((total,p)=>total+p.annualUpkeep,0));
  asset('crew-upkeep','Crew upkeep',-crew.annualUpkeep);
  const spousePayment=age>=ADULT_AGE&&!detained?quoteSpouseIncome(state,catalog,year):undefined;
  if(age>=ADULT_AGE&&!detained){
    const property=annualPropertyQuote(state),family=familyBudgetQuote(state,age);
    asset('housing-rent','Housing rent after roommate split',property?.localHome?0:-getEffectiveAnnualHousingCost(state,catalog).effectiveCost);
    asset('family-care','Household child-care allocation',-family.amount);
    asset('custody-support','Agreed custody and child support',-family.support);
    asset('property-net','Real estate rental yield less costs',property?.net??0);
    const routine=getDailyRoutines(catalog).find(r=>r.id===state.dailyLife?.routineId);
    asset('daily-routine','Selected daily routine',routine?.annualDeltas.credits??0);
    asset('spouse-income','Spouse household income',spousePayment?.transferred??0);
    asset('diplomatic-trade','Personal diplomatic trade receipts',scenario?0:Math.max(0,state.galacticState?.diplomaticTradeIncome??0));
  }
  const marketDividends=params.marketDividends??(catalog.life.galacticMarket??[]).reduce((sum,security)=>{
    const holding=state.portfolio?.[security.id];
    return sum+(holding&&holding.shares>0?Math.round(holding.shares*(state.marketPrices?.[security.id]??security.basePrice)*security.dividendYield):0);
  },0);
  asset('market-dividends','Investment dividends',marketDividends);
  const starshipIncome=detained?0:holdings.starshipIncome,endgameIncome=detained?0:holdings.endgameIncome,
    crewIncome=detained?0:crew.annualCargoIncome,strongholdIncome=detained?0:stronghold.income;
  add('starship-hauling','Personal starship freight earnings',starshipIncome);
  add('endgame-projects','Owned project income',endgameIncome);
  add('crew-cargo','Crew cargo income',crewIncome);
  add('stronghold-income','Stronghold income',strongholdIncome);
  add('living-cost','Annual groceries, utilities and living costs',-livingCost,costSites);
  const {taxAndInterest,adjustedSectorTax}=settleYear(state,openingForTax,detained,salary,
    senateLawFx.taxCostPct-combinedCorporateTaxRelief(business.taxReliefPct,tycoon.taxReliefPct),pension+milestoneStipend,
    assetIncome+starshipIncome+endgameIncome+crewIncome+strongholdIncome,livingCost,assetUpkeep,age);
  // Only actual recurring personal cash receipts, net of existing operating costs.
  // Pension and documented family support remain exempt; treasury assets are never counted.
  const privateNet=assetIncome-assetUpkeep+milestoneStipend+starshipIncome+endgameIncome+crewIncome+strongholdIncome
    -(lines.find(l=>l.sourceId==='spouse-income')?.amount??0);
  const extra=hardAnnualContributionBreakdown(state,salary,openingForTax,privateNet+(params.latePrivateNet??0),age,detained);
  const totalTax=adjustedSectorTax+extra.total;
  add('sector-tax','Adjusted sector tax',-adjustedSectorTax);
  add('difficulty-income-contribution','Harder difficulty contribution · Wages above 16,000 cr',-extra.wages);
  add('difficulty-passive-contribution','Harder difficulty contribution · Net passive surplus above 8,000 cr',-extra.passive);
  add('difficulty-wealth-contribution','Harder difficulty contribution · Liquid savings above 75,000 cr',-extra.wealth);
  // The prior annual household line totals are the actual recurring means test,
  // before interest and without speculative events or public/company funds.
  const protectedFee=quoteOverdraftInterest(state,openingForTax,year,receiptTotal(lines)-taxAndInterest.loanInterest,taxAndInterest.overdraftFee);
  taxAndInterest.overdraftFee=protectedFee;
  taxAndInterest.debtInterest=protectedFee+taxAndInterest.loanInterest;
  add('debt-interest','Loan and overdraft interest',-taxAndInterest.debtInterest);
  return {lines, publicReceipt, spousePayment, companyReceipt, companyOpening, privateNet, openingForTax, salary,pension,milestoneStipend,decreeRevenue,decreeUpkeep,assetIncome,assetUpkeep,starshipIncome,endgameIncome,crewIncome,
    strongholdIncome,livingCost,sectorTax:totalTax,debtInterest:taxAndInterest.debtInterest,net:receiptTotal(lines),taxAndInterest:{...taxAndInterest,sectorTax:totalTax},
    fleetCost:detained?0:operations.fleetUpkeep,policyAdjustment:livingCost-baseLiving+totalTax-taxAndInterest.sectorTax,regional};
}
export function quoteYouthIncome(state:CharacterState,age:number,detained:boolean,year:number) {
  const lines: AnnualReceiptLine[]=[];
  if(age<ADULT_AGE){
    if(age>=4)addAnnualLine(lines,year,'child-allowance','Childhood annual allowance',120);
    addAnnualLine(lines,year,'youth-club','Youth club annual earnings',getAnnualYouthClubProgression(state,age).creditsDelta);
  }
  if(!detained)addAnnualLine(lines,year,'youth-track','Youth education or work track',getEligibleYouthTrack(state)?.annualCreditsDelta??0);
  return lines;
}

/** Forecast is immutable. Actual market, detention, incidents and earned payouts may differ. */
export function getAnnualEconomyBreakdown(state:CharacterState,catalog:GameCatalog,nextYear=false):AnnualEconomyBreakdown {
  catalog=catalogForCharacter(catalog,state);
  const age=state.age+Number(nextYear),year=state.currentYear+Number(nextYear),era=getEraById(catalog,state.eraId)??catalog.eras[0];
  const youth=quoteYouthIncome(state,age,!!state.prison,year);
  const world=state.world?worldIncome(state,state.world,localEconomy(state,catalog).business,catalog):0;
  const farshore=state.farshore&&!state.prison?production(state.farshore).credits:0;
  const recurring=quoteRecurringHousehold(state,catalog,{age,year,detained:!!state.prison,payJobId:state.currentJobId,eraId:state.eraId,
    baseCost:era?.costOfLivingBase??1200,openingForTax:state.credits+receiptTotal(youth),latePrivateNet:world+farshore});
  const lines=[...youth,...recurring.lines];
  const add=(source:string,reason:string,amount:number,causes?:EconomicExposure[])=>addAnnualLine(lines,year,source,reason,amount,causes);
  if(nextYear&&age>=ADULT_AGE&&!state.prison){
    const collection=quoteDebtCollections(state,year,age,!!state.prison,state.credits+receiptTotal(lines));
    add('debt-principal','Delinquent loan principal garnishment',-collection.principal);
    add('debt-collections','Debt collection penalties',-collection.certainCartel);
  }
  const available=state.credits+receiptTotal(lines);
  const district=nextYear?districtBill({...state,age,credits:available}):0;
  const premium=nextYear?getAnnualInsurancePremiumTotal(state):0;
  const insurance=available-district>=premium?premium:0;
  add('district','Neighborhood rent',-district);
  add('insurance','Annual insurance premiums',-insurance);
  // A booked freight quote is not income until the actual delivery, and
  // a current closure or malformed/foreign/future manifest cannot be counted.
  const manifest=nextYear&&state.alive?activeFreightManifest(state,catalog):undefined;
  const held=!!manifest&&(regionalBlockade(state,manifest.from)||regionalBlockade(state,manifest.to));
  const freight=manifest&&!held?manifest.quote:0;
  const freightStatus:AnnualEconomyBreakdown['freightStatus']=nextYear&&state.winds?.manifest?{
    state:!manifest?'unavailable':held?'held':'expected',
    message:!manifest?'No valid owned freight shipment is due.':held?'Route currently blockaded; no delivery proceeds forecast. If reopened before settlement, actual receipts may change.':'Booked gross delivery estimate, subject to actual passage and market settlement.',
  }:undefined;
  add('world-income','World businesses, land and public work',world,worldIncomeExposures(state,catalog));
  add('farshore','Farshore production',farshore);
  add('freight','Expected freight delivery proceeds · subject to passage and market',freight);
  const receipt=buildAnnualReceipt(state,year,lines);
  return {...recurring,assetIncome:recurring.assetIncome+receiptTotal(youth)+world+farshore,freight,...(freightStatus?{freightStatus}:{}),district,insurance,net:receiptTotal(lines),receipt};
}
