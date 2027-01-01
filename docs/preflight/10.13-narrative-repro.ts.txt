import {buildCatalogForEra} from '../../src/engine/testCatalog.ts';
import {createCharacter,ageUpYear,getEventById,resolveEventChoice} from '../../src/engine/engine.ts';
import {buildReplayLaunchOptions} from '../../src/engine/replay/index.ts';
import {runSmartYears} from '../../src/engine/annualRoutine.ts';
import {directorBook,directorStories,resolveDirectorChoice} from '../../src/engine/storyDirector/index.ts';
import {forkLife,present} from '../../src/engine/butterfly.ts';
const c=buildCatalogForEra('reign_of_empire');
for(const seed of [987,1977,112000,112013]){
 const s=createCharacter(c,buildReplayLaunchOptions('survivor',seed,'standard')!);
 let n=runSmartYears(s,1,c).state;const before=directorBook(n);
 console.log('PENDING',JSON.stringify({seed,age:n.age,cash:n.credits,event:n.pendingEventId,turning:n.pendingTurningPoint?.kind,offer:before.offer?.seedId,offered:before.offered,visible:directorStories(n,c).length}));
 if(n.pendingEventId){const ev=getEventById(c,n.pendingEventId,n)??n.pendingProceduralEvent;for(const q of ev?.choices??[]){const r=resolveEventChoice(n,q.id,c);if(r.success||!r.state.pendingEventId){n=r.state;break;}}}
 const st=directorStories(n,c).find(x=>x.id.startsWith('director-')&&x.id!=='director-inherited'),a=directorBook(n).offer;
 if(st&&a){const declined=resolveDirectorChoice(n,c,a.id,n.currentYear,a.chapters.length,'decline');const fork=forkLife(n,'slot_1',present(n),'QA branch',{history:'adaptive'},'qa-director-fork')!;
 const old=resolveDirectorChoice(fork,c,a.id,n.currentYear,a.chapters.length,'decline');
 console.log('ACTUAL',JSON.stringify({seed,age:n.age,cash:n.credits,story:st.title,choices:st.choices.map(x=>[x.id,x.lock,x.detail]),declined:declined!==n,declineCost:n.credits-declined.credits,staleForkAccepted:old!==fork,sourceUnchanged:!!directorBook(n).offer}));
 if(n.credits<0&&declined!==n&&old!==fork)break;}
}
