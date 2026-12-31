import type { CharacterState, GameCatalog, HousingTierId } from '../types';
import { selectHousingTier, getHousingTierById } from '../everydayLife';
import { getEffectiveAnnualHousingCost } from '../dailyLife';
import { annualPropertyQuote } from '../realEstateHousehold';

export function quoteHousingTierChange(state:CharacterState,tierId:HousingTierId,catalog?:GameCatalog) {
  const result=selectHousingTier(state,tierId,catalog);
  const currentProperty=annualPropertyQuote(state);
  const before=currentProperty?.localHome?0:getEffectiveAnnualHousingCost(state,catalog).effectiveCost;
  const after=currentProperty?.localHome?0:getEffectiveAnnualHousingCost({...state,housingTierId:tierId,...(state.realEstate?{realEstate:{...state.realEstate,accommodationTier:tierId}}:{})},catalog).effectiveCost;
  return {
    eligible:result.success,reason:result.message,
    deposit:Math.round(getHousingTierById(tierId).annualCost*.25),
    currentAnnualHousing:before,projectedAnnualHousing:after,
    separatePropertyNet:currentProperty?.net??0,
    retainsProperty:!!state.realEstate?.properties.length,
  };
}
