import type { CharacterState, SandboxRulesConfig } from './types';
import { lifeDecisionBusy } from './lifeAvailability';

export type LifeDifficulty = NonNullable<SandboxRulesConfig['difficulty']>;
export const DIFFICULTY_OPTIONS: readonly {id:LifeDifficulty;label:string;description:string}[] = [
  {id:'casual',label:'Casual',description:'Lower living costs, stronger wages and gentler hazards.'},
  {id:'standard',label:'Standard',description:'The original balanced economy, career requirements and hazards.'},
  {id:'hard',label:'Hard',description:'Higher household costs, lower wages, progressive taxes on wages above 16k, net passive surplus above 8k and liquid savings above 75k, non-waivable career service/merit floors and stronger campaign requirements, paid adult deep talks, tougher risks and repeated actions.'},
  {id:'survival',label:'Survival',description:'Highest financial pressure (stronger progressive contributions above protected reserves) and hazards, longer non-waivable earned career service and campaigns, costly adult deep talks, and fewer emergency rescues.'},
];
type Rules = Pick<CharacterState,'sandboxRules'>;
export function getLifeDifficulty(s:Rules):LifeDifficulty {
  const value=s.sandboxRules?.difficulty;
  return DIFFICULTY_OPTIONS.some(o=>o.id===value)? value! : 'standard';
}
export function difficultyChangeBlock(s:CharacterState):string|null {
  if(!s.alive)return 'This life has ended.';
  if(s.sandboxRules?.challenge!=null || s.sandboxRules?.ironman || s.activeScenario || s.replay)return 'Challenge, scenario and ironman rules cannot be changed.';
  if(lifeDecisionBusy(s) || s.electionState?.activeCampaign)return 'Resolve the current decision, detention, or campaign before changing difficulty.';
  return null;
}
export function setLifeDifficulty(s:CharacterState,difficulty:unknown):{state:CharacterState;success:boolean;message:string} {
  const choice=DIFFICULTY_OPTIONS.find(o=>o.id===difficulty);
  const reason=difficultyChangeBlock(s);
  if(reason||!choice)return {state:s,success:false,message:reason??'Choose a valid difficulty.'};
  if(getLifeDifficulty(s)===choice.id)return {state:s,success:true,message:choice.label+' difficulty already selected.'};
  return {state:{...s,sandboxRules:{...s.sandboxRules,difficulty:choice.id}},success:true,message:choice.label+' difficulty selected. New actions and annual settlements use these rules; past receipts and achievements are unchanged.'};
}
export const isDemandingDifficulty=(s:Rules)=>['hard','survival'].includes(getLifeDifficulty(s));
export function difficultyPolicy(s:Rules) {
  const mode=getLifeDifficulty(s);
  return {
    mode,
    livingCost:mode==='casual'?.6:mode==='hard'?1.28:mode==='survival'?1.55:1,
    wage:mode==='casual'?1.25:mode==='hard'?.94:mode==='survival'?.85:1,
    occupationalRisk:mode==='casual'?.55:mode==='hard'?1.55:mode==='survival'?2.2:1,
    eraPressure:mode==='hard'?1.5:mode==='survival'?2:1,
    demanding:mode==='hard'||mode==='survival',
    severe:mode==='survival',
  };
}
/** The same curve is used by action previews and actual spending. First attempts
 * remain at full value; only repetition carries the harder tradeoff. */
export function difficultyRepeatFactor(s:Rules,priorUses:number):number {
  const mode=getLifeDifficulty(s);
  const curve=mode==='survival'?[1,.4,.18,.07]:mode==='hard'?[1,.5,.25,.10]:null;
  return curve?.[Math.min(3,Math.max(0,Math.floor(priorUses)))]??1;
}
/** A progressive contribution only on higher incomes and realized household
 * recurring cash surplus, separate from private/public institutional budgets.
 * Pensions, household support and wages below 16k are exempt from this add-on. */
export function hardAnnualContributionBreakdown(s:Rules,salary:number,liquidCash:number,otherNet:number,age:number,detained:boolean) {
  const p=difficultyPolicy(s);
  if(!p.demanding||age<18||detained)return {wages:0,passive:0,wealth:0,total:0};
  const band=(amount:number,lower:number,upper=Infinity)=>Number.isFinite(amount)?Math.max(0,Math.min(amount,upper)-lower):0;
  const level=p.severe?1.5:1;
  // The first 16k wages, 8k realized passive surplus, and 75k of liquid cash
  // remain exempt from the difficulty contribution. Pensions and family
  // support are excluded in the caller. The tax applies only to the excess.
  const wages=Math.round(level*(band(salary,16000,35000)*.12+band(salary,35000,100000)*.17+band(salary,100000)*.22));
  const passive=Math.round(level*(band(otherNet,8000,60000)*.18+band(otherNet,60000)*.30));
  const wealth=Math.round(level*(band(liquidCash,75000,250000)*.06+band(liquidCash,250000,1000000)*.10+band(liquidCash,1000000)*.14));
  return {wages,passive,wealth,total:wages+passive+wealth};
}
export function hardAnnualContribution(s:Rules,salary:number,liquidCash:number,otherNet:number,age:number,detained:boolean) {
  return hardAnnualContributionBreakdown(s,salary,liquidCash,otherNet,age,detained).total;
}
