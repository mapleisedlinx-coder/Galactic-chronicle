import type { CharacterState, GameCatalog, HousingTierId } from '../types';
import { selectHousingTier, getHousingTierById } from '../everydayLife';
import { getEffectiveAnnualHousingCost } from '../dailyLife';
import { propertyResidencePlanet } from '../propertyIntegrity';
import { annualPropertyQuote } from '../realEstateHousehold';

export function quoteHousingTierChange(state:CharacterState,tierId:HousingTierId,catalog?:GameCatalog) {
  const result=selectHousingTier(state,tierId,catalog);
  const currentProperty=annualPropertyQuote(state);
  const before=currentProperty?.localHome?0:getEffectiveAnnualHousingCost(state,catalog).effectiveCost;
  const afterState=result.success?result.state:state,afterProperty=annualPropertyQuote(afterState);
  const after=afterProperty?.localHome?0:getEffectiveAnnualHousingCost(afterState,catalog).effectiveCost;
  return {
    owner:state.id,route:state.timeline?.id??state.id,year:state.currentYear,tierId,planetId:state.currentPlanetId,home:propertyResidencePlanet(state),
    signature:JSON.stringify([state.age,state.credits,state.actionsRemaining,state.housingTierId,state.realEstate?.primaryPropertyId,state.realEstate?.accommodationTier,state.realEstate?.properties,state.relationships.map(r=>[r.id,r.age,r.role,r.alive,r.detained,r.currentPlanetId,r.custody,r.coParentId])]),
    eligible:result.success,reason:result.message,
    deposit:Math.round(getHousingTierById(tierId).annualCost*.25),
    currentAnnualHousing:before,projectedAnnualHousing:after,
    separatePropertyNet:currentProperty?.net??0,
    retainsProperty:!!state.realEstate?.properties.length,
  };
}

/** The UI settles the same fresh terms it disclosed; a stale price, household,
 * route or deed can never be repaid or implicitly relocated. */
export function executeHousingTierChange(state:CharacterState,ticket:ReturnType<typeof quoteHousingTierChange>,catalog?:GameCatalog){
 const current=quoteHousingTierChange(state,ticket.tierId,catalog);
 if(!current.eligible||!ticket.eligible||JSON.stringify(current)!==JSON.stringify(ticket))return {state,success:false,message:current.eligible?'Housing terms changed. Review the fresh quote.':current.reason};
 return selectHousingTier(state,ticket.tierId,catalog);
}
