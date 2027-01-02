import type {CharacterState,ReactiveDivergenceRipple} from '../types';
import {namedWorldIdentity} from '../planetIdentityLore';
import {rippleMandate} from './apex';
/** A plural recorded scope is authoritative even when empty. Old display
 * location cannot enlarge it. Legacy explicit single-world records still work. */
export function rippleScopeWorldIds(r:ReactiveDivergenceRipple):string[]{
 const worlds=r.affectedPlanetIds!==undefined?r.affectedPlanetIds:r.planetId?[r.planetId]:[];
 const limit=rippleMandate(r)?.worlds??32;
 return Array.isArray(worlds)&&worlds.length<=limit&&new Set(worlds).size===worlds.length&&worlds.every(id=>typeof id==='string'&&Object.hasOwn(namedWorldIdentity,id))?[...worlds]:[];
}
export function currentRippleScope(s:CharacterState,r:ReactiveDivergenceRipple){
 if(s.sandboxRules?.history==='fixed'||s.sandboxRules?.challenge!=null||!r.active||r.eraId!==s.eraId||!Number.isSafeInteger(r.enactedYear)||r.enactedYear>s.currentYear||s.currentYear-r.enactedYear>=(rippleMandate(r)?.years??12))return [];
 return rippleScopeWorldIds(r);
}
