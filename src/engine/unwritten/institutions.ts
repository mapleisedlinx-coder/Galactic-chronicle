import type { CharacterState as Life, GameCatalog, RelationshipRecord as Person } from '../types';
import { institutionKinds, type InstitutionKind, type Settlement } from '../settlements/model';
import { identityFor } from '../people/personality';
import { canOpenCivicProject, planetIdentity } from '../planetIdentity';
import { unwrittenBook, type InstitutionRecord, type Steward, type UnwrittenBook } from './model';

const tracks:Record<InstitutionKind,string[]>={clinic:['care'],school:['technical','creative'],market:['trade','technical','creative'],housing:['civic','trade']};
const label:Record<InstitutionKind,string>={clinic:'clinic',school:'learning cooperative',market:'market association',housing:'housing cooperative'};
const qualified=(p:Person,planet:string,kind:InstitutionKind)=>p.alive!==false&&!p.detained&&(p.age??0)>=18&&p.currentPlanetId===planet&&
  p.autonomousLife?.contactId===p.id&&p.autonomousLife.careerStep>=2&&tracks[kind].includes(p.autonomousLife.track);
const ambition=(p:Person,kind:InstitutionKind)=>{
  const i=identityFor(p);
  return i.traits.ambition*.4+i.traits.principle*.2+i.traits.empathy*.15+
    (i.values.includes('community')?14:0)+(i.goal==='service'||i.goal==='mastery'?9:0)+(p.autonomousLife?.careerStep??0)*6+
    (tracks[kind][0]===p.autonomousLife?.track?5:0);
};
export function activeSteward(s:Life,planet:string,kind:InstitutionKind){
  const post=unwrittenBook(s).stewards.find(x=>x.planet===planet&&x.kind===kind&&x.until>=s.currentYear);
  const person=post&&s.relationships.find(r=>r.id===post.personId&&qualified(r,planet,kind));
  return post&&person?{post,person}:undefined;
}
export function stewardProjectBonus(s:Life,planet:string,kind:InstitutionKind):number{
  if(s.sandboxRules?.challenge!=null)return 0;
  const lead=activeSteward(s,planet,kind);
  return lead?Math.min(6,2+Math.max(0,lead.person.autonomousLife!.careerStep)):0;
}
export function institutionPosts(s:Life,planet?:string){
  return unwrittenBook(s).stewards.flatMap(st=>{
    if(planet&&st.planet!==planet)return [];
    const active=activeSteward(s,st.planet,st.kind);return active?[active]:[];
  });
}
/** Independent community work: known contacts with established careers and
 * values can seek leadership. One person cannot occupy multiple institutions.
 * The actual project and its durable improvements use existing settlement
 * progression and common market quotes. No personal income is awarded. */
export function tickInstitutionStewards(s:Life,c:GameCatalog,b:UnwrittenBook):{state:Life;book:UnwrittenBook}{
  const worlds=s.settlements?.worlds;if(!worlds)return {state:s,book:b};
  const year=s.currentYear,used=new Set<string>(),posts:Steward[]=[],reports:InstitutionRecord[]=[];
  const updated:Record<string,Settlement>={...worlds};
  const valid=Object.values(worlds).sort((a,d)=>a.planet.localeCompare(d.planet));
  const people=new Map(s.relationships.map(x=>[x.id,x]));
  for(const r of valid){
    const world=c.planets.find(p=>p.id===r.planet);if(!world||planetIdentity(world).isolated)continue;
    let record=updated[r.planet];
    for(const kind of institutionKinds){
      const prior=b.stewards.find(x=>x.planet===r.planet&&x.kind===kind);
      const incumbent=prior&&people.get(prior.personId);
      let next:Steward|undefined;
      if(prior&&incumbent&&qualified(incumbent,r.planet,kind)&&prior.until>year&&!used.has(incumbent.id)){
        next={...prior};
      }else{
        const candidate=s.relationships.filter(p=>!used.has(p.id)&&qualified(p,r.planet,kind))
          .sort((a,d)=>ambition(d,kind)-ambition(a,kind)||a.id.localeCompare(d.id))[0];
        if(candidate&&posts.length<32){
          next={planet:r.planet,kind,personId:candidate.id,name:candidate.name,since:year,until:year+4,lastProjectYear:prior?.lastProjectYear};
          if(prior?.personId!==candidate.id)reports.push({year,planet:r.planet,kind,text:candidate.name+' was chosen by residents to coordinate the '+world.name+' '+label[kind]+'. They pursue their own public-service goals.'});
        }else if(prior)reports.push({year,planet:r.planet,kind,text:prior.name+' left the '+world.name+' '+label[kind]+'. The institution continues independently.'});
      }
      if(!next)continue;
      used.add(next.personId);posts.push(next);
      // A steward initiates a real community project if services need support.
      // Start at zero with no fabricated donation or player labor.
      if(canOpenCivicProject(s,world)&&!record.project&&record.metrics[kind]<54&&record.improvements[kind]<3&&(next.lastProjectYear==null||year-next.lastProjectYear>=5)){
        next.lastProjectYear=year;
        record={...record,project:{kind,started:year,progress:0,labor:0,funds:0}};
        updated[r.planet]=record;
        reports.push({year,planet:r.planet,kind,text:next.name+' organized a '+label[kind]+' improvement on '+world.name+'. Local residents will advance it even if you do nothing.'});
      }
    }
  }
  return {state:{...s,settlements:{...s.settlements!,worlds:updated}},book:{...b,stewards:posts,reports:[...reports,...b.reports].slice(0,24)}};
}
