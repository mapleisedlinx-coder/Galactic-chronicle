import type {CharacterState} from '../types';

/** Coverage capabilities, not display labels or legacy policy IDs. Only the
 * current medical policy has a real treatment cost consumer. */
export const insuranceImplemented=(id:unknown):id is 'medbay_life'=>id==='medbay_life';
export function hasActiveMedicalInsurance(state:CharacterState):boolean{
 return state.alive&&state.age>=18&&Array.isArray(state.deepLife?.activeInsuranceIds)&&state.deepLife.activeInsuranceIds.some(insuranceImplemented);
}
