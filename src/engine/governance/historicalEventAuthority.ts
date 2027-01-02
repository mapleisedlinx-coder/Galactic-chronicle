import type {CharacterState,GameCatalog} from '../types';
import {historicalAppointment,historicalApexGate} from './historicalAuthority';
import {historicalWorldIsInScope} from '../divergence/apex';

/** A generic authored event never confers political command by displaying a
 * job title. Existing sector effects require a documented institution and a
 * current site within that polity's actual controlled/contested jurisdiction.
 * Passive apex service may resolve sector events, not major canon/territory. */
export function historicalEventImpactTier(s:CharacterState,c?:GameCatalog|null):number{
 if(!c)return 0;
 const appointment=historicalAppointment(s,c);
 if(!appointment)return 0;
 if(appointment.tier<14)return appointment.tier;
 if(!historicalWorldIsInScope(s,c,s.currentPlanetId))return 0;
 if(appointment.tier>=15&&(s.sandboxRules?.history==='fixed'||historicalApexGate(s,c).lock))return 14;
 return appointment.tier;
}
