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
import { livingCostFactor, worldIncome, worldPay } from '../livingWorld';
import { getAnnualOfficeStipend } from '../elections';
import { getAnnualYouthClubProgression } from '../youthEngine';
import { getAnnualInsurancePremiumTotal } from '../deepLifeEngine';
import { getEraAdjustedLivingCost } from '../livingHistory';
import type { AnnualEconomyBreakdown, CharacterState, GameCatalog } from '../types';
import { getAnnualTreatyDividendTotal } from '../diplomaticSummit';
import { districtBill } from '../everydayExpanded';
import { getActiveTempSalaryMultiplier } from './eraCycle.js';
import { getDoctrineCabinetSummary } from '../governance/directives';
import { getSpouseHouseholdIncome, getEligibleYouthTrack } from '../everydayLife';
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
import { computeBusinessEmpireSnapshot, getBusinessEmpireAnnualEffects, getBusinessTierFromJobId } from '../businessEmpire';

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
  detained:boolean,eraId:string,baseCost:number, age = state.age+1, payJobId=state.currentJobId) {
  const regional=localEconomy(state,catalog);
  const challengeEco=state.sandboxRules?.challenge!=null?getLivingGalaxy5EconomyEffect(state):undefined;
  const senateLawFx=computeActiveSenateLawEffects(state,catalog);
  const payJob=getJobById(catalog,payJobId);
  const wagePlanet=employerWagePlanetId(state,catalog,payJob);
  const wageRegion=wagePlanet===state.currentPlanetId?regional:planetEconomy(state,catalog,wagePlanet);
  const alt=state.galacticState?.timelineMode==='divergent'?state.galacticState.activeAlternateEra:null;
  const salaryMultiplier=alt && Number.isFinite(alt.salaryMultiplier)?Math.max(.5,Math.min(2,alt.salaryMultiplier)):1;
  const costMultiplier=alt && Number.isFinite(alt.livingCostModifier)?Math.max(.5,Math.min(2,alt.livingCostModifier)):1;
  const factor=salaryMultiplier*getOverhaulSalaryMultiplier(state)*worldPay(state)*(1+wageRegion.pay/100)*(challengeEco?.salaryMultiplier??1);
  const companyPay=payJob&&isJobAgeEligible(state.age,payJob)&&getBusinessTierFromJobId(payJob.id)>0;
  const salary=detained || !basePay ? 0 : companyPay?computeBusinessEmpireSnapshot({...state,currentJobId:payJobId},catalog).annualOwnerCompensation : Math.max(0,Math.round(basePay *
    getEducationSalaryMultiplier(state,catalog) * careerCredentialMultiplier(state,catalog) * getActiveTempSalaryMultiplier(state) *
    factor * (1+senateLawFx.salaryPct) * (1+localIndustryPremium(state,catalog,payJob)/100)));
  // Use unmodified catalog base before the explicit alternate-era factor, even when the caller passed an already effective-era fallback.
  const cost=getCurrentPlanet(state,catalog)?.cost_of_living ?? catalog.eras.find(e=>e.id===eraId)?.costOfLivingBase ?? baseCost;
  const residence=registeredResidenceId(state);
  const home=residence&&residence!==state.currentPlanetId?catalog.planets.find(p=>p.id===residence):undefined;
  // A retained address still incurs household groceries/utilities while away.
  // Household and travel expenses are separate from the employer's wage station; do not charge two full annual budgets.
  const stationExpenses=getEraAdjustedLivingCost(cost,eraId)*(1+regional.cost/100);
  const householdExpenses=home?getEraAdjustedLivingCost(home.cost_of_living,eraId)*(1+planetEconomy(state,catalog,home.id).cost/100):stationExpenses;
  const basicExpenses=home?householdExpenses*.7+stationExpenses*.3:stationExpenses;
  const assignedJob = getJobById(catalog,state.currentJobId);
  const activeJob=detained || (assignedJob && !isJobAgeEligible(state.age, assignedJob)) ? undefined : assignedJob;
  const rankTier=activeJob?.rankTier ?? 0;
  const rankLifestyle=age<ADULT_AGE || detained ? 0 :
    rankTier>=12
      ? Math.round((rankTier-10)*(rankTier-10)*1800)
      : Math.max(0,rankTier-3)*650;
  const wealthLifestyle=age<ADULT_AGE || detained ? 0 :
    Math.round(Math.max(0,state.credits-250000)*0.03);
  const raw=age<ADULT_AGE || detained ? 0 : costMultiplier*basicExpenses *
    livingCostFactor(state)*getDistrictLivingCostMultiplier(state)*(challengeEco?.livingCostMultiplier??1) +
    rankLifestyle + wealthLifestyle;
  const livingCost=Math.max(0,Math.round(raw*(1+senateLawFx.taxCostPct)));
  return {salary,senateLawFx,regional,livingCost,baseLiving:Math.round(raw)};
}

/**
 * Computes a complete itemized breakdown of annual credits income & upkeep matching ageUpYear().
 */
export function getAnnualEconomyBreakdown(
  state: CharacterState,
  catalog: GameCatalog,
  nextYear = false
): AnnualEconomyBreakdown {
  catalog = catalogForCharacter(catalog,state);
  const age=state.age+Number(nextYear);
  const era = getEraById(catalog, state.eraId) ?? catalog.eras[0];
  const assignedJob = getJobById(catalog, state.currentJobId);
  const activeJob = state.prison || (assignedJob && !isJobAgeEligible(state.age, assignedJob)) ? undefined : assignedJob;
  const {salary,senateLawFx,regional,livingCost,baseLiving} =
    annualRates(state,catalog,activeJob?.salary,!!state.prison,state.eraId,era?.costOfLivingBase??1200,age);
  const pension = state.prison ? 0 : getAnnualPensionTotal(state);
  const cabinet = getDoctrineCabinetSummary(state, catalog);
  const decreeRevenue = state.prison ? 0 : cabinet.netAnnualRevenue;
  const decreeUpkeep = state.prison ? 0 : cabinet.netAnnualUpkeep;
  const senateAndSithStipends = state.prison
    ? 0
    : (state.senateChamberState?.annualSenateStipendBonus ?? 0) +
      senateLawFx.annualStipendDelta +
      getAnnualTreatyDividendTotal(state) +
      getAnnualOfficeStipend(state);
  const milestoneStipend = state.prison
    ? 0
    : getMilestoneAnnualStipendTotal(state) + decreeRevenue + senateAndSithStipends;

  const holdings=annualHoldings(state,catalog);
  const {starshipIncome,endgameIncome}=holdings;
  let {assetUpkeep,assetIncome}=holdings;
  assetUpkeep+=decreeUpkeep;
  const strongholdEco = getStrongholdAnnualEconomy(state);
  const venueDroidEco = getAnnualVenueAndDroidEconomy(state, catalog);
  const systems27Eco = getAnnualSystems2To7Economy(state);
  const tycoonEco = getTycoonAnnualEconomy(state);
  const businessEco = getBusinessEmpireAnnualEffects(state, catalog);
  assetUpkeep += strongholdEco.upkeep + venueDroidEco.creatureUpkeep + systems27Eco.fleetUpkeep;
  assetIncome +=
    venueDroidEco.venueIncome +
    venueDroidEco.droidIncome +
    systems27Eco.sponsorshipIncome +
    systems27Eco.hyperlaneRoyalties +
    systems27Eco.fleetPatrolIncome +
    tycoonEco.annualDividend +
    businessEco.annualDividend;

  for (const pet of state.ownedPets ?? []) {
    if(pet.age+1<=pet.maxLifespan) assetUpkeep += pet.annualUpkeep;
  }

  const crewBonus = getCrewPassiveBonuses(state);
  assetUpkeep += crewBonus.annualUpkeep;
  const crewIncome = crewBonus.annualCargoIncome;

  const housingRent = getEffectiveAnnualHousingCost(state);
  if (age >= ADULT_AGE && !state.prison) {
    const property = annualPropertyQuote(state);
    assetUpkeep += (property?.localHome ? 0 : housingRent.effectiveCost) + familyBudgetQuote(state).amount + familyBudgetQuote(state).support;
    if (property) {
      if (property.net>0) assetIncome+=property.net;
      else assetUpkeep-=property.net;
    }
    if (state.dailyLife) {
      const activeRoutine = getDailyRoutines(catalog).find(
        (r) => r.id === state.dailyLife?.routineId
      );
      if (activeRoutine?.annualDeltas.credits) {
        if (activeRoutine.annualDeltas.credits > 0) {
          assetIncome += activeRoutine.annualDeltas.credits;
        } else {
          assetUpkeep += Math.abs(activeRoutine.annualDeltas.credits);
        }
      }
    }
    assetIncome += getSpouseHouseholdIncome(state,catalog);
    assetIncome += state.galacticState?.diplomaticTradeIncome ?? 0;
  } else if (age < ADULT_AGE && !state.prison) {
    assetIncome += getAnnualYouthClubProgression(state,age).creditsDelta;
  }
  if (!state.prison) assetIncome += getEligibleYouthTrack(state)?.annualCreditsDelta ?? 0;
  if (state.world) assetIncome += worldIncome(state, state.world, regional.business);
  if (state.farshore && !state.prison) assetIncome += production(state.farshore).credits;
  const effectiveUpkeep = state.prison ? 0 : assetUpkeep;
  const strongholdIncome = state.prison ? 0 : strongholdEco.income;
  const freight=nextYear ? state.winds?.manifest?.quote??0 : 0;
  const {taxAndInterest, adjustedSectorTax, net:recurring}=settleYear(state,state.credits,!!state.prison,
    salary,senateLawFx.taxCostPct - combinedCorporateTaxRelief(businessEco.taxReliefPct, tycoonEco.taxReliefPct),pension+milestoneStipend,
    assetIncome+starshipIncome+endgameIncome+crewIncome+strongholdIncome,livingCost,effectiveUpkeep,age);
  // Rent and premiums settle before freight arrives and only if affordable.
  const available=state.credits+recurring;
  const district=nextYear?districtBill({...state,age,credits:available}):0;
  const premium=nextYear?getAnnualInsurancePremiumTotal(state):0;
  const insurance=available-district>=premium?premium:0;
  const net=recurring+freight-district-insurance;
  return {
    district,insurance,freight,
    fleetCost:state.prison?0:systems27Eco.fleetUpkeep,
    policyAdjustment:livingCost-baseLiving+adjustedSectorTax-taxAndInterest.sectorTax,
    salary,
    pension,
    milestoneStipend,
    decreeRevenue,
    decreeUpkeep,
    assetIncome:state.prison?0:assetIncome,
    starshipIncome:state.prison?0:starshipIncome,
    endgameIncome:state.prison?0:endgameIncome,
    crewIncome: state.prison ? 0 : crewIncome,
    strongholdIncome,
    livingCost,
    assetUpkeep: effectiveUpkeep,
    sectorTax: adjustedSectorTax,
    debtInterest: taxAndInterest.debtInterest,
    net,
  };
}
