import type {CharacterState} from '../types';
import {readApexProof} from '../governance/apexProof';
import {registeredResidenceId} from '../settlements/model';
import {replayRun,replayTemplate} from './model';
function met(s:CharacterState,id:string):boolean{
 const r=replayRun(s);if(!r)return false;
 const years=s.currentYear-r.startedYear;
 switch(r.templateId){
  case 'worker':return id==='serve'?s.careerHistory.some(h=>h.yearsServed>=2):id==='duty'&&(readApexProof(s)?.outcomes.length??0)>0;
  case 'caregiver':{const child=s.relationships.find(p=>p.id===r.setupChildId&&p.isChild&&p.alive!==false);
   return years>=3&&!!child&&(child.age??0)>=(r.setupChildAge??0)+3&&(id==='reserve'?s.alive&&s.credits>=500:id==='care'&&child.affinity>=70);}
  case 'scholar':return id==='diploma'?(s.completedEducationIds??[]).includes('edu_sector_diploma'):id==='first_work'&&s.careerHistory.some(h=>h.yearsServed>=1);
  case 'exile':return id==='survive'?s.alive&&years>=3:id==='settle'&&registeredResidenceId(s)===s.currentPlanetId&&s.currentPlanetId!==s.birthPlanetId;
  case 'survivor':return id==='survive'?s.alive&&years>=5:id==='recover'&&s.alive&&!s.prison&&s.credits>=750;
  case 'explorer':return id==='worlds'?Object.keys(s.worldStory?.worldRecords??{}).length>=3:id==='story'&&Object.values(s.worldStory?.worldRecords??{}).some(w=>w.storyCompleted);
 }
}
export function tickReplayProgress(s:CharacterState):CharacterState{
 const r=replayRun(s);if(!r)return s;
 const t=replayTemplate(r.templateId)!;
 const ids=t.goals.filter(g=>r.completedGoalIds.includes(g.id)||met(s,g.id)).map(g=>g.id);
 if(ids.length===r.completedGoalIds.length)return s;
 return {...s,replay:{...r,completedGoalIds:ids,...(ids.length===t.goals.length?{completedYear:s.currentYear}:{})}};
}
export function replayView(s:CharacterState){
 const r=replayRun(tickReplayProgress(s));if(!r)return;
 const t=replayTemplate(r.templateId)!;
 return {templateId:t.id,title:t.title,description:t.description,seed:r.seed,difficulty:r.difficulty,startedAge:r.startedAge,startedYear:r.startedYear,
  goals:t.goals.map(g=>({...g,completed:r.completedGoalIds.includes(g.id)})),completed:r.completedGoalIds.length===t.goals.length,completedYear:r.completedYear};
}
