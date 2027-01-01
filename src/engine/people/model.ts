export type PersonalityValue='family'|'freedom'|'duty'|'knowledge'|'security'|'community'|'recognition'|'fairness';
export type AffectionStyle='conversation'|'practical_help'|'appreciation'|'shared_experiences';
export type PersonalGoal='mastery'|'stability'|'belonging'|'service'|'discovery'|'independence'|'creativity'|'reconciliation';
export type PersonTrait='sociability'|'empathy'|'ambition'|'caution'|'principle'|'loyalty';
export interface PersonIdentity {
  key:string;
  traits:Record<PersonTrait,number>;
  values:[PersonalityValue,PersonalityValue];
  style:AffectionStyle;
  goal:PersonalGoal;
  confidenceId:number;
}
export interface PersonalBond {
  owner:string; contactId?:string; identityKey?:string; trust:number; grievance:number; lastMeaningfulYear:number;
  confidenceKnown:boolean; goalSupport:number;
  lastConversationYear?:number;
  personalBoundary?:{year:number;untilYear:number;source:'player'|'contact';contactId:string;identityKey:string};
  memory:{year:number;kind:string;text:string}[];
  anchors?: import("./decisionAnchors").DecisionAnchor[];
  callbackReceipts?: import("./decisionAnchors").RelationshipCallbackReceipt[];
  callbackClosures?: import("./decisionAnchors").RelationshipCallbackClosure[];
}
export type ConnectionKind='friendship'|'rivalry'|'mentorship'|'family'|'romance'|'former';
export type ConnectionMomentKind='met'|'support'|'conflict'|'repair'|'growth'|'romance'|'separation'|'family'|'loss'|'distance';
export interface ConnectionMoment {year:number;kind:ConnectionMomentKind;text:string}
export interface NpcConnection {
  id:string; a:string; b:string; kind:ConnectionKind; affinity:number; trust:number; tension:number;
  metYear:number; lastYear:number; lastMomentYear:number; closed?:boolean;
  commitment?:'dating'|'committed'; children?:number; mentor?:string;
  history:ConnectionMoment[];
}
export interface CircleNotice {
  id:string; edgeId:string; year:number; kind:ConnectionMomentKind; title:string; text:string;
  route?:string; actorA?:string; actorB?:string;
}
export interface SocialGalaxy {
  owner:string; lastYear:number; edges:NpcConnection[]; notices:CircleNotice[]; lastReplyYear?:number; lastFeaturedConversationYear?:number;
}
