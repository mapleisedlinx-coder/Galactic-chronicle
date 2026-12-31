import type { LegacyFollowup } from './legacyFollowups';
import type { DivergenceThreadId } from '../types';

export type DirectorChoice='support'|'independent'|'decline'|'relief';
export interface DirectorOrigin {
  sourceId:string; label:string; text:string; threadId?:DivergenceThreadId;
  /** True only for a place that really appears in the simulated record. */
  affectedPlanet?:string; actor?:string; actorId?:string; actorFactionId?:string;
}
export interface DirectorChapter {
  year:number; age:number; choice:DirectorChoice; label:string;
  outcome:'supported'|'strained'|'independent'|'declined'|'recovered';
  text:string;
}
export interface DirectorArc {
  id:string; seedId:string; startedYear:number; originAge:number;
  eraId:string; planetId:string; planetName:string; factionId:string;
  jobId?:string; jobTitle?:string; personId?:string; personName?:string;
  origin?:DirectorOrigin; dueYear:number; chapters:DirectorChapter[];
  closed?:boolean;
}
export interface DirectorInheritance {
  id:string; parent:string; generation:number; title:string; text:string;
  origin?:DirectorOrigin; year:number; resolved?:boolean;
}
export interface DirectorBook {
  owner:string; arcs:DirectorArc[]; offered:Record<string,number>;
  seen:string[]; offer?:DirectorArc; offerYear?:number; lastDecisionYear?:number;
  inheritance?:DirectorInheritance;
  legacyFollowups?:LegacyFollowup[];
}
