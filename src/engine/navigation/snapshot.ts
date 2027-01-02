import type {CharacterState,GameCatalog} from '../types';
import {readNavigationAttention} from './attention';
import {computeNextTurnDirective,computePrioritySuggestions,type TurnDirective} from './priorities';
import {computeTabBadges} from './badges';
import {lifePriorities} from '../lifePriorities';

/** Projections share exactly one current set of readiness facts. A directive's
 * navigation identity is stable; effectful shortcuts must match current state. */
export function computeNavigationSnapshot(s:CharacterState,c:GameCatalog,notice:'galactic'|'character'|null=null){
 const attention=readNavigationAttention(s,c);
 const attentionKey=JSON.stringify([attention.owner,attention.route,attention.year,attention.era]);
 const decorate=(d:TurnDirective):TurnDirective=>({...d,attentionKey});
 const directive=decorate(computeNextTurnDirective(s,c,attention));
 const suggestions=computePrioritySuggestions(s,c,directive.id,attention).map(item=>({...item,directive:decorate(item.directive)}));
 return {life:s,catalog:c,attention,directive,suggestions,badges:computeTabBadges(s,c,notice,attention),
   lifePriorities:(available:(key:string)=>boolean=()=>true)=>lifePriorities(s,c,available,attention)};
}
export type NavigationSnapshot=ReturnType<typeof computeNavigationSnapshot>;
export function currentNavigationDirective(snapshot:NavigationSnapshot,directive:TurnDirective):TurnDirective|undefined {
 return [snapshot.directive,...snapshot.suggestions.map(s=>s.directive)].find(current=>current.attentionKey===directive.attentionKey&&current.status===directive.status&&current.detail===directive.detail&&current.id===directive.id&&current.actionKind===directive.actionKind&&current.targetTab===directive.targetTab&&current.targetSubTab===directive.targetSubTab&&current.scrollTargetId===directive.scrollTargetId);
}

/** Undefined is an isolated consumer without a provider. Explicit null is a
 * deliberately unavailable live snapshot (catalog loading, save inventory
 * unverified, restart guard); do not compute from stale props in that case. */
export function navigationLifePriorities(snapshot:NavigationSnapshot|null|undefined,s:CharacterState,c:GameCatalog,available:(key:string)=>boolean=()=>true){
 if(snapshot===undefined)return lifePriorities(s,c,available);
 return snapshot?.life===s&&snapshot.catalog===c?snapshot.lifePriorities(available):[];
}
