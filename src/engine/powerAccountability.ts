import {isScenarioCurrentJob} from './sovereignScenario/model';
import { noteAuthorityDismissal } from './reappointment';
/** Accountability belongs to actual offices, companies and commissions, not to
 * a title or a player's bank balance alone. All outcomes use existing systems. */
import type { CharacterState, GameCatalog } from './types';
import type { DramaticTurningPointKind, DramaticTurningPointRecord } from './dramaticPacing';
import { getJobById } from './catalogIndex';
import { getBusinessTierFromJobId, companyAuthorityKey } from './businessEmpire';
import { quoteBusinessExit, settleBusinessCareerExit } from './businessExit';
import { classifyMilitaryCareer } from './military/rules';
import { classifyCareerAuthorityTrack } from './governance/authority';
import { isJobAgeEligible } from './ageAndRoleGates';
import { clamp, closeCurrentCareerEntry } from './enginePrimitives';
import { makeChronicle, prependChronicle } from './chronicle/entries';
import { activeEmployer, syncCareerNetwork } from './careerNetwork';
import { credentialReadiness } from './professionMastery';
import { recordPersonInteraction } from './people/personality';
import { getConsortiumValuation } from './simulation/tycoon/valuation';
import { dischargeService } from './serviceObligations';

export type AuthorityReviewKind = 'board_confidence' | 'public_confidence' | 'command_confidence' | 'consortium_confidence';
export interface AuthorityReviewEntry { owner: string; key: string; pressure: number; updatedYear: number; nextReviewYear: number; reason: string }
export type AuthorityAccountability = Partial<Record<AuthorityReviewKind, AuthorityReviewEntry>>;
interface Responsibility {
  kind: AuthorityReviewKind;
  key: string;
  name: string;
  institution: string;
  pressureDelta: number;
  reason: string;
  performance: number;
  reformCost: number;
  factionId: string;
  exitText: string;
  contactId?: string;
  contactName?: string;
  qualification?: number;
  appointed?: boolean;
}

const KINDS: AuthorityReviewKind[] = ['board_confidence','public_confidence','command_confidence','consortium_confidence'];
export function isAuthorityReview(kind: DramaticTurningPointKind): kind is AuthorityReviewKind {
  return KINDS.includes(kind as AuthorityReviewKind);
}
export function sanitizeAuthorityAccountability(raw: unknown, owner: string, year: number): AuthorityAccountability|undefined {
  if(!raw||typeof raw!=='object'||typeof owner!=='string'||!Number.isSafeInteger(year))return;
  const result:AuthorityAccountability={};
  for(const k of KINDS){
    const v=(raw as AuthorityAccountability)[k];
    if(!v||v.owner!==owner||typeof v.key!=='string'||v.key.length>300||!Number.isFinite(v.pressure)||!Number.isSafeInteger(v.updatedYear)||v.updatedYear>year||!Number.isSafeInteger(v.nextReviewYear)||v.nextReviewYear>year+4) continue;
    result[k]={owner,key:v.key,pressure:clamp(v.pressure,0,100),updatedYear:v.updatedYear,nextReviewYear:v.nextReviewYear,reason:typeof v.reason==='string'?v.reason.slice(0,300):''};
  }
  return result;
}
function authorityLedger(s:CharacterState):AuthorityAccountability {
  return sanitizeAuthorityAccountability(s.powerAccountability,s.id,s.currentYear)??{};
}
function responsibilities(s: CharacterState, c: GameCatalog): Responsibility[] {
  if (isScenarioCurrentJob(s)||!s.alive || s.prison || s.age < 18 || s.sandboxRules?.challenge!=null) return [];
  const result: Responsibility[] = [];
  const job = getJobById(c,s.currentJobId);
  const allegianceRep = clamp(s.factionRep[s.factionId] ?? 0,-100,100);
  const rep = clamp(s.factionRep[job?.faction??s.factionId] ?? 0,-100,100);
  const heat = clamp(s.galactic_heat ?? 0,0,100);
  const corruption = clamp(s.politicalCorruption ?? 0,0,100);
  const employed = job && isJobAgeEligible(s.age,job) && !s.retirement;
  const firm = s.businessEmpire;
  const employer=employed?activeEmployer(s,c):undefined;
  const qualification=employed&&job?credentialReadiness(s,job):0;
  const opposition=s.relationships.find(p=>p.alive!==false&&!p.detained&&p.workplaceEmployer===employer?.id&&!!employer&&p.affinity<40&&['Rival','Former workplace rival','Coworker','Boss'].includes(p.role));
  const sponsor=s.relationships.find(p=>p.alive!==false&&!p.detained&&p.workplaceEmployer===employer?.id&&!!employer&&p.affinity>=70&&['Boss','Coworker','Professional mentor'].includes(p.role));
  const contact=opposition??sponsor;
  const contactBonus=opposition?-8:sponsor?6:0;
  const institutionalName=employer?.name;
  if (firm && employed && job && getBusinessTierFromJobId(job.id) >= 4 && firm.staffCount >= 10) {
    const history = (firm.history ?? []).filter(x=>x.year<=s.currentYear).sort((a,b)=>b.year-a.year);
    const valuationDecline = history.length >= 2 && history[0].valuation < history[1].valuation * .85;
    const incomeLoss = history.length >= 2 && history[0].dividend < history[1].dividend * .65;
    const poorStanding = rep < -15;
    const reputationCrisis = heat >= 40;
    const problems = [valuationDecline && 'valuation fell by more than 15%',incomeLoss && 'dividends fell by more than 35%',poorStanding && 'poor sponsor standing',reputationCrisis && 'public scandal risk',opposition&&opposition.name+' publicly challenges leadership'].filter(Boolean);
    const performance = clamp(75 + rep * .25 - heat * .65 - (valuationDecline?25:0) - (incomeLoss?15:0)+qualification+contactBonus,0,100);
    const exit = quoteBusinessExit(s,c,'forced exit');
    const cost = Math.min(50_000,Math.max(1_000,Math.round((job.salary || 1000)*.4)));
    result.push({kind:'board_confidence',key:companyAuthorityKey(firm),name:firm.companyName,institution:'Shareholders and employees of '+firm.companyName,contactId:contact?.id,contactName:contact?.name,qualification,pressureDelta:problems.length ? Math.min(40,problems.length*12) : -12,reason:problems.join('; ')||'stable earnings and reputation',performance,reformCost:cost,factionId:job.faction,exitText:exit? 'Company and corporate venues transfer for '+exit.netProceeds.toLocaleString()+' cr net; personal assets and debts stay yours.':'Lose company control and your position.'});
  }
  const consortium=s.tycoonEmpire;
  // Wealth that controls firms has fiduciary responsibilities even for a passive heir.
  // Personal savings, homes, and unrelated investments are not corporate assets.
  if(consortium?.acquiredSubsidiaryIds.length) {
    const v=getConsortiumValuation(s,c);
    if(v.subsidiariesValue>0){
      const debts=(s.debtState?.activeLoans??[]).reduce((total,loan)=>total+Math.max(0,loan.principalRemaining),0);
      const lowSolvency=s.credits<0||debts>Math.max(0,s.credits)+v.annualDividend*2;
      const problems=[lowSolvency&&'liquid reserves cannot cover debt obligations',heat>=40&&'public scrutiny',allegianceRep<0&&'institutional standing below zero'].filter(Boolean);
      const value=Math.round(v.subsidiariesValue*(consortium.ipoPublic ? .15 : .25));
      result.push({kind:'consortium_confidence',key:consortium.consortiumName,name:consortium.consortiumName,institution:'Consortium trustees and creditor representatives',pressureDelta:problems.length?Math.min(40,problems.length*13):-12,
        reason:problems.join('; ')||'reserves and reputation remain sound',performance:clamp(75+allegianceRep*.25-heat*.55-(lowSolvency?35:0)+Math.min(10,consortium.houseClout/10),0,100),
        reformCost:Math.max(1000,Math.min(80000,Math.round(v.annualDividend*.35))),factionId:s.factionId,
        exitText:'Subsidiaries transfer at distressed value for '+value.toLocaleString()+' cr; consortium charters and allied-house benefits end. Personal home, independent employment and debts remain yours.'});
    }
  }
  const office=s.electionState?.heldOffice;
  if (office && office.termYearsLeft > 0 && office.factionId===s.factionId) {
    const problems=[office.approvalRating<45 && 'approval below 45%',corruption>=35 && 'corruption above 35',heat>=45 && 'public scandal risk'].filter(Boolean);
    result.push({kind:'public_confidence',key:office.factionId+':'+office.planetId+':'+office.tierId,name:office.officeTitle,institution:'Constituents and opposition',pressureDelta:problems.length?Math.min(40,problems.length*14):-12,reason:problems.join('; ')||'public confidence remains sound',performance:clamp(office.approvalRating-corruption*.45-heat*.25,0,100),reformCost:Math.min(25_000,Math.max(250,Math.round((office.annualStipend||job?.salary||1000)*.25))),factionId:office.factionId,exitText:office.inductedAsJob&&!!office.linkedJobId&&office.linkedJobId===s.currentJobId?'Lose office, salary and mandate; career history closes.':'Lose the mandate and annual stipend; independent employment stays intact.'});
  }
  if (!office && employed && job && ((classifyCareerAuthorityTrack(job).trackCategory==='political'&&job.rankTier>=6)||(classifyCareerAuthorityTrack(job).trackCategory==='force'&&job.rankTier>=9))) {
    // Appointed executives/council elders are accountable to their actual
    // institutions rather than pretending monarchies and Orders hold elections.
    const merit=clamp(s.promotionMerit??0,0,100);
    const problems=[rep<0&&'loss of institutional standing',corruption>=35&&'corruption above 35',heat>=45&&'public scandal risk',opposition&&opposition.name+' disputes your record'].filter(Boolean);
    result.push({kind:'public_confidence',key:'appointment:'+job.faction+':'+(employer?.id??job.id),name:job.title,institution:(institutionalName??'Institutional council')+' review panel',
      pressureDelta:problems.length?Math.min(40,problems.length*14):-12,reason:problems.join('; ')||'institutional confidence remains sound',
      performance:clamp(65+rep*.4+merit*.2-corruption*.5-heat*.35+qualification+contactBonus,0,100),reformCost:Math.min(25000,Math.max(250,Math.round(job.salary*.25))),factionId:job.faction,appointed:true,qualification,contactId:contact?.id,contactName:contact?.name,
      exitText:'Removed from the appointment; lose rank, salary and access to its privileges. Your earned credentials and career history remain; same-institution reappointment at this tier is locked for three years.'});
  }
  if (employed && job && job.rankTier >= 6 && classifyMilitaryCareer(job)) {
    const merit=clamp(s.promotionMerit??0,0,100);
    const problems=[rep<0 && 'loss of sponsor confidence',merit<20 && s.yearsInCurrentJob>=2 && 'two years with insufficient duty merit',heat>=45 && 'serious disciplinary pressure',opposition&&opposition.name+' disputes your service record'].filter(Boolean);
    result.push({kind:'command_confidence',key:job.faction+':'+(employer?.id??job.id),name:job.title,institution:institutionalName?institutionalName+' oversight board':'Service oversight board',contactId:contact?.id,contactName:contact?.name,qualification,pressureDelta:problems.length?Math.min(40,problems.length*13):-12,reason:problems.join('; ')||'service record and discipline remain sound',performance:clamp(55+rep*.35+merit*.35-heat*.5+qualification+contactBonus,0,100),reformCost:Math.min(25_000,Math.max(250,Math.round(job.salary*.20))),factionId:job.faction,exitText:'Discharge from the commission, loss of assigned rank and salary. No voluntary-service penalty; same-institution reappointment at this tier is locked for three years.'});
  }
  return result;
}

/** One accumulation per settled year; independent institutions build their own
 * pressure even when the player ignores them. A real change of office resets
 * that institution, and minors, prisoners, and the deceased never accrue it. */
export function tickAuthorityAccountability(s: CharacterState,c: GameCatalog): CharacterState {
  const roles=responsibilities(s,c);
  const ledger: AuthorityAccountability={};
  let next=s;
  for (const r of roles) {
    const old=authorityLedger(s)[r.kind];
    const previous=old?.key===r.key && Number.isFinite(old.pressure) ? old : undefined;
    if(previous?.updatedYear===s.currentYear){ledger[r.kind]=previous;continue;}
    const pressure=clamp((previous?.pressure??0)+r.pressureDelta,0,100);
    ledger[r.kind]={owner:s.id,key:r.key,pressure,updatedYear:s.currentYear,nextReviewYear:previous?.nextReviewYear??s.currentYear,reason:r.reason};
    if (pressure>=40&&(previous?.pressure??0)<40) {
      next={...next,chronicle:prependChronicle(makeChronicle(next,'authority_warning','warning',r.institution+' raise concerns',r.name+': '+r.reason+'. Confidence pressure '+pressure+'/100; a formal review can follow at 65. Improving your actual record reduces pressure.'),next.chronicle)};
    }
  }
  if(!roles.length&&!s.powerAccountability) return s;
  return {...next,powerAccountability:ledger};
}

export function authorityAccountabilityStatus(s:CharacterState,c:GameCatalog){
  return responsibilities(s,c).map(r=>({kind:r.kind,name:r.name,institution:r.institution,reason:r.reason,pressure:authorityLedger(s)[r.kind]?.key===r.key?authorityLedger(s)[r.kind]!.pressure:0,performance:Math.round(r.performance),qualification:r.qualification??0,contactName:r.contactName,recovery:r.kind==='board_confidence'?'Stabilize company earnings and sponsor standing; reduce public scandal risk.':r.kind==='consortium_confidence'?'Keep reserves ahead of loan obligations and protect institutional standing.':r.kind==='command_confidence'?'Earn duty merit, rebuild service standing and resolve workplace disputes.':r.appointed?'Restore merit and institutional standing; address corruption.':'Restore approval and reduce corruption with real civic actions.'}));
}
export function pendingAuthorityReview(s: CharacterState,c: GameCatalog): AuthorityReviewKind | undefined {
  return responsibilities(s,c).filter(r=>{const v=authorityLedger(s)[r.kind];return !!v&&v.key===r.key&&v.pressure>=65&&v.nextReviewYear<=s.currentYear;}).sort((a,b)=>(authorityLedger(s)[b.kind]?.pressure??0)-(authorityLedger(s)[a.kind]?.pressure??0))[0]?.kind;
}
export function buildAuthorityReview(kind: AuthorityReviewKind,s: CharacterState,c: GameCatalog): DramaticTurningPointRecord | undefined {
  const r=responsibilities(s,c).find(x=>x.kind===kind);if(!r)return;
  const pressure=authorityLedger(s)[kind]?.pressure??0;
  const passes=r.performance>=55&&pressure<90;
  const reform=kind==='public_confidence'?'Publish accounts and fund a public review':(kind==='board_confidence'||kind==='consortium_confidence')?'Fund independent restructuring': 'Commission an independent service review';
  const choices: DramaticTurningPointRecord['choices']=[];
  const canReform=s.credits>=r.reformCost&&pressure<90&&r.performance>=30;
  const reformExtra=r.kind==='public_confidence'?(s.electionState?.heldOffice?'; −10 corruption, +8 approval':'; −10 corruption'):r.kind==='command_confidence'?'; +12 merit':r.kind==='consortium_confidence'?'; +5 house clout':'';
  if(canReform)choices.push({id:'authority_reform',label:reform,stance:'Accept accountability',description:'Commit personal resources to corrective work and accept an independent follow-up.',consequenceHint:'−'+r.reformCost.toLocaleString()+' cr; pressure −45; +8 standing'+reformExtra+'.',tone:'measured'});
  choices.push({id:'authority_hearing',label:'Defend my record',stance:'Face the hearing',description:'The institution judges your actual performance, standing and accumulated opposition.',consequenceHint:passes?'Your current record meets the confidence threshold. Pressure −25; +3 standing; no charge.':'Your current record does not meet the threshold. '+r.exitText+' −18 standing.',tone:'bold'});
  choices.push({id:'authority_step_down',label:'Accept removal from authority',stance:'Step aside',description:'Leave the institution before the prolonged dispute harms others.',consequenceHint:r.exitText+' +4 standing for cooperation.',tone:'light'});
  return {id:'authority_'+kind+'_'+s.currentYear,kind,sceneKey:kind,triggeredYear:s.currentYear,triggeredAge:s.age,eyebrow:'TURNING POINT · WEIGHT OF POWER',title:'Confidence review: '+r.name,stakesLine:r.institution+' · Opposition '+pressure+'/100',narrative:r.institution+' called a formal review of your leadership: '+r.reason+'. Your record scores '+Math.round(r.performance)+'/100.'+(r.qualification?' Your specialist credential contributes '+r.qualification+' points.':'')+(r.contactName?' '+r.contactName+' has submitted a statement based on your shared work history.':'')+' A favorable hearing requires 55 and opposition below 90. Reform is available only with at least 30 record points, opposition below 90, and '+r.reformCost.toLocaleString()+' cr in cash. Authority is a responsibility, not an entitlement.',accentColor:'#D9A858',subjectName:r.name,subjectId:r.key,choices};
}

export function resolveAuthorityReview(s: CharacterState,choiceId: string,c: GameCatalog): {state:CharacterState;summary:string;resolved?:true} {
  const tp=s.pendingTurningPoint;
  if(!tp||!isAuthorityReview(tp.kind))return {state:s,summary:'No confidence review.'};
  if(!s.alive||s.prison||s.age<18)return {state:{...s,pendingTurningPoint:null},summary:'The review no longer applies.'};
  const r=responsibilities(s,c).find(x=>x.kind===tp.kind&&x.key===tp.subjectId);
  if(!r)return {state:{...s,pendingTurningPoint:null},summary:'The previous office or company is no longer yours.'};
  const current=buildAuthorityReview(r.kind,s,c)!;
  if(!tp.choices.some(x=>x.id===choiceId)||!current.choices.some(x=>x.id===choiceId))return {state:s,summary:'That choice is not available.'};
  const ledger=authorityLedger(s)[r.kind];
  if(tp.triggeredYear!==s.currentYear||tp.triggeredAge!==s.age||ledger?.key!==r.key||ledger.pressure<65||ledger.nextReviewYear>s.currentYear)return {state:{...s,pendingTurningPoint:null},summary:'The confidence review is no longer current.'};
  const pressure=ledger?.pressure??0;
  let next=s,summary='';
  let delta=choiceId==='authority_reform'?45:25;
  const reform=choiceId==='authority_reform';
  const passes=choiceId==='authority_hearing'&&r.performance>=55&&pressure<90;
  const lost=!reform&&!passes;
  const changeStanding=reform?8:passes?3:choiceId==='authority_step_down'?4:-18;
  if(reform) {
    next={...s,credits:s.credits-r.reformCost};
    if(r.kind==='public_confidence')next={...next,politicalCorruption:Math.max(0,(s.politicalCorruption??0)-10)};
    if(r.kind==='public_confidence'&&s.electionState?.heldOffice)next={...next,politicalCorruption:Math.max(0,(s.politicalCorruption??0)-10),electionState:{...s.electionState,heldOffice:{...s.electionState.heldOffice,approvalRating:clamp(s.electionState.heldOffice.approvalRating+8,0,100)}}};
    if(r.kind==='consortium_confidence'&&next.tycoonEmpire)next={...next,tycoonEmpire:{...next.tycoonEmpire,houseClout:next.tycoonEmpire.houseClout+5}};
    if(r.kind==='command_confidence')next={...next,promotionMerit:clamp((s.promotionMerit??0)+12,0,100)};
    summary='Funded corrective work for '+r.name+' (−'+r.reformCost.toLocaleString()+' cr); opposition fell by 45.';
  } else if(passes) {
    summary='The documented record retained confidence in '+r.name+'; opposition fell by 25.';
  } else {
    const loseJob=r.kind==='board_confidence'||r.kind==='command_confidence'||(r.kind==='public_confidence'&&(r.appointed||!!s.currentJobId&&s.electionState?.heldOffice?.inductedAsJob===true&&s.electionState.heldOffice.linkedJobId===s.currentJobId));
    if(loseJob)next={...next,currentJobId:null,yearsInCurrentJob:0,promotionMerit:0,politicalPromotionBoost:0,pendingPromotionOffer:null,commandState:undefined,workplace:s.workplace&&{...s.workplace,salaryBonusPct:0},careerHistory:closeCurrentCareerEntry(s.careerHistory,s.currentYear)};
    if(r.kind==='board_confidence')next=settleBusinessCareerExit(s,next,c,'forced exit');
    if(r.kind==='consortium_confidence'&&next.tycoonEmpire){
      const value=Math.round(getConsortiumValuation(next,c).subsidiariesValue*(next.tycoonEmpire.ipoPublic ? .15 : .25));
      const credits=next.credits+value;
      next={...next,credits,peakCredits:Math.max(next.peakCredits,credits),tycoonEmpire:{...next.tycoonEmpire,acquiredSubsidiaryIds:[],enactedCharterIds:[],alliedHouseIds:[],houseClout:Math.floor(next.tycoonEmpire.houseClout/2)}};
    }
    if(r.kind==='public_confidence'&&next.electionState)next={...next,electionState:{...next.electionState,heldOffice:null}};
    if(loseJob&&next.serviceObligation?.status==='active')next=dischargeService(next);
    if(loseJob && (r.kind==='command_confidence'||r.appointed)) {
      const job=getJobById(c,s.currentJobId); if(job)next=noteAuthorityDismissal(s,next,c,job);
    }
    if(loseJob) next=syncCareerNetwork(next,c);
    summary=(choiceId==='authority_step_down'?'Stepped aside from ':'Lost the confidence hearing for ')+r.name+'. '+r.exitText;
    delta=pressure;
  }
  if(r.contactId&&(reform||choiceId==='authority_step_down')) {
    // An actual workplace contact remembers cooperation, even after a career
    // ends; the long-term echo system may return to this choice later in life.
    next={...next,relationships:next.relationships.map(person=>person.id===r.contactId
      ?recordPersonInteraction(next,{...person,affinity:clamp(person.affinity+4,0,100)},'repair','I cooperated with '+r.institution+' during the confidence review.'):person)};
  }
  next={...next,factionRep:{...next.factionRep,[r.factionId]:clamp((next.factionRep[r.factionId]??0)+changeStanding,-100,100)},pendingTurningPoint:null,powerAccountability:{...authorityLedger(next),[r.kind]:{owner:s.id,key:r.key,updatedYear:s.currentYear,pressure:Math.max(0,pressure-delta),nextReviewYear:s.currentYear+4,reason:lost?'Authority ended.':r.reason}},chronicle:prependChronicle(makeChronicle(next,'authority_review','milestone','Confidence review: '+r.name,summary),next.chronicle)};
  return {state:next,summary,resolved:true};
}
