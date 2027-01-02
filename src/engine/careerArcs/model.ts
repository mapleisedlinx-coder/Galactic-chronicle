import type { Profession } from '../lifeSaga/catalog';
import type { MeritSpecialty } from '../simulation/jobMeritProfiles';

export type CareerArcMode = 'performance' | 'collaboration' | 'evidence';
export type CareerArcSkill = 'intellect' | 'charisma' | 'combat' | 'forceLevel';
export type CareerArcBand = 0 | 1 | 2 | 3 | 4;
export interface CareerArcApproach {
  id:string; mode:CareerArcMode; label:string; success:string; failure:string;
}
export interface CareerArcDef {
  id:string; profession:Profession; title:string; introduction:string;
  skill:CareerArcSkill; difficulty:number;
  approaches:readonly CareerArcApproach[];
  returnTitle:string; returnText:string; repairLabel:string; repairText:string;
  followupLabel:string; followupText:string; legacyTitle:string; legacyText:string;
}
export interface CareerArcOrigin {
  year:number; age:number; jobId:string; jobTitle:string; jobFaction:string;
  employerId:string; employerName:string; assignedYear:number;
  profession:Profession; specialty:MeritSpecialty; band:CareerArcBand;
  era:string; faction:string; planet:string; timeline:string; historyIndex:number;
  personId?:string; personName?:string; personRole?:string; personIdentityKey?:string;
}
export type CareerArcOutcome = 'success'|'failure'|'declined'|'recovered'|'recorded';
export interface CareerArcReceipt {
  year:number; age:number; choice:string; outcome:CareerArcOutcome;
  summary:string; ap:number; merit:number; affinity:number; morale:number; personId?:string;
}
export interface CareerArcRecord {
  id:string; defId:string; origin:CareerArcOrigin; dueYear:number;
  receipts:CareerArcReceipt[]; closedReason?:'declined'|'completed'|'archived';
}
export interface CareerArcInheritance {
  id:string; title:string; parent:string; summary:string; careerLabel:string; year:number; resolved?:boolean;
}
export interface CareerArcBook {
  owner:string; version:1; arcs:CareerArcRecord[];
  lastOfferYear?:number; lastDecisionYear?:number; offer?:CareerArcRecord;
  inherited?:CareerArcInheritance;
}
export interface CareerArcTicket {
  owner:string; arcId:string; beat:number; year:number; jobId:string|null;
  employerId?:string; assignedYear?:number; timeline:string;
  appointment:string;
}
export interface CareerArcChoiceView {
  id:string; label:string; detail:string; lock?:string;
}
export interface CareerArcView {
  id:string; title:string; text:string; stage:'decision'|'return'|'legacy'|'inherited';
  scope:string; careerLabel:string; personLabel?:string; dueYear:number;
  ticket:CareerArcTicket; choices:CareerArcChoiceView[];
}
export interface CareerArcHistoryItem {
  id:string; title:string; summary:string; year:number; careerLabel:string;
}
