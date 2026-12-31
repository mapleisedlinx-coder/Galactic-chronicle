import type { CharacterState as Life,GameCatalog } from '../types';
import { isJobAgeEligible } from '../ageAndRoleGates';
import { getJobById } from '../catalogIndex';
import { careerNetwork } from '../careerNetwork';
import { getLifeDifficulty } from '../difficulty';
import type { InstitutionKind,LocalProject,ProjectBudget } from './model';

const serviceSpecialties:Record<InstitutionKind,readonly string[]>={clinic:['medicine'],school:['research'],market:['trade','agriculture','finance','logistics','forging'],housing:['engineering','service','hospitality']};
/** A public programme is not an employer's bank account. Local contracts are
 * simulated only for an actual appropriately appointed civilian at this station. */
export function localProjectAppointment(s:Life,c:GameCatalog,planet:string,kind:InstitutionKind){
 const job=getJobById(c,s.currentJobId),n=careerNetwork(s),employer=n.active;
 if(s.age<18||!job?.civilianInstitution||!job.era.includes(s.eraId)||!isJobAgeEligible(s.age,job)||!employer||employer.planetId!==planet||employer.factionId!==job.faction||employer.specialty!==job.civilianInstitution.specialty||employer.civilianLineId!==job.civilianInstitution.lineId||!serviceSpecialties[kind].includes(job.civilianInstitution.specialty)||n.assignedYear==null)return;
 const entry=s.careerHistory.find(x=>x.jobId===job.id&&x.endYear===null&&x.startYear<=s.currentYear);
 if(!entry)return;
 return {role:job.rankTier>=4?'manager' as const:'worker' as const,jobId:job.id,employerId:employer.id,assignedYear:n.assignedYear,entryYear:entry.startYear,historyLength:s.careerHistory.length};
}
/** Legacy projects get their first recorded public materials grant at the first
 * post-upgrade action or year, never a retroactive transaction. */
export function projectBudget(p:LocalProject,year:number):ProjectBudget {
 return p.budget??{initial:180,allocated:0,spent:0,balance:180,lastYear:year};
}
export function annualProjectBudget(b:ProjectBudget,s:Life,severity:number):ProjectBudget {
 if(b.lastYear>=s.currentYear)return b;
 const mode=getLifeDifficulty(s);
 const grant=Math.min(360-b.balance,Math.max(48,(mode==='casual'?216:mode==='hard'?144:mode==='survival'?108:180)-Math.min(60,Math.round(Math.max(0,severity)*2))));
 return {...b,allocated:b.allocated+grant,balance:b.balance+grant,lastYear:s.currentYear};
}
export const spendProjectMaterials=(b:ProjectBudget,progress:number):ProjectBudget=>({...b,balance:b.balance-progress*6,spent:b.spent+progress*6});
