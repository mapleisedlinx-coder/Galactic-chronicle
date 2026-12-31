import type { Profession, Source } from './catalog';
export type Approach='bold'|'careful'|'shared';
export type ThreadChoice='reach'|'stand'|'leave';
export type Stage='training'|'review'|'recovery'|'senior'|'retirement';
export type CareerChapter={stage:Stage;year:number;age:number;choice:Approach|'repair'|'accept'|'archive';text:string;outcome:'success'|'failure'|'recorded'};
export interface CareerJourney {
  profession:Profession; jobId:string; jobTitle:string; firstYear:number; mentorId:string;
  chapters:CareerChapter[];
  reviewDue:number; recoveryDue?:number; credential?:boolean; scar?:string;
  retiredYear?:number;
}
export interface ContactSnapshot {
  id:string; name:string; species:string; age?:number; affinity:number; alive:boolean; detained?:boolean; planet?:string; occupation?:string;
}
export interface ThreadChapter {year:number;age:number;choice:ThreadChoice;text:string}
export interface SagaThread{
  id:string; source:Source; title:string; fact:string; contact?:ContactSnapshot; link?:string; originYear:number; originAge:number;
  chapters:ThreadChapter[]; dueYear:number; minAge:number; closed?:boolean;
}
export interface InheritedStory {
  id:string; parent:string; generation:number; source:Source|'career'|'memory'; profession?:Profession;
  title:string; fact:string; outcome:string; contact?:ContactSnapshot;
  inheritedYear:number; originYear?:number; originAge?:number; resolved?:ThreadChoice|'seek'; resolvedYear?:number;
}
export interface StorySaga {
  owner:string;
  careers:Partial<Record<Profession,CareerJourney>>;
  threads:SagaThread[];
  inheritance:InheritedStory[];
  /** Explicitly selected stories receive priority when handing the family archive on. */
  bequests?:string[];
  aspiration?:Profession; aspirationYear?:number;
  legacyReference?:Profession; legacyReferenceUsed?:boolean;
}
