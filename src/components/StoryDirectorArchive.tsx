import { directorBook,directorStoryId } from '../engine/storyDirector';
import { seedById } from '../engine/storyDirector/content';
import { formatGalacticYear } from '../engine/enginePrimitives';
import type { CharacterState } from '../engine/types';

export function StoryDirectorArchive({state,onOpen,available=[],historyOnly=false}:{state:CharacterState;onOpen?:(id:string)=>void;available?:string[];historyOnly?:boolean}){
 const book=directorBook(state);
 const arcs=book.arcs.filter(a=>!historyOnly||a.origin?.threadId);
 const pending=historyOnly&&book.offer&&!book.offer.origin?.threadId?undefined:book.offer;
 if(!arcs.length&&!pending&&!book.inheritance)return null;
 return <details className="year-log director-archive" data-testid={historyOnly?'div-personal-archive':'director-archive'}>
  <summary>{historyOnly?'History through your eyes':'A Galaxy of Stories · Your story archive'} <span>{arcs.length} stories</span></summary>
  <p>Returning chapters are optional. Earlier decisions, setbacks, declined invitations and expired chapters remain in your record; completion is not invented for missed choices.</p>
  {pending&&<div><strong>{seedById.get(pending.seedId)?.title}</strong><p>New encounter · {pending.planetName}</p>{onOpen&&available.includes(directorStoryId(pending))&&<button className="story-answer min-h-[44px]" onClick={()=>onOpen(directorStoryId(pending))}>Read in Your year</button>}</div>}
  {arcs.map(arc=>{
   const seed=seedById.get(arc.seedId);if(!seed)return null;
   const due=!arc.closed&&state.currentYear>=arc.dueYear;
   const status=arc.disposition?.reason==='expired'?'Missed · archived':arc.disposition?.reason==='declined'?'Declined · archived':arc.closed?'Complete':due?(onOpen&&available.includes(directorStoryId(arc))?'Returning chapter ready':'Return pending'):'Returns '+formatGalacticYear(arc.dueYear);
   return <div key={arc.id}>
    <strong>{seed.title} · {status}</strong>
    <p>{arc.planetName} · {formatGalacticYear(arc.startedYear)} · {arc.chapters.length}/3 chapters</p>
    {arc.disposition&&<p data-testid="director-archived-disposition">{formatGalacticYear(arc.disposition.year)} · {arc.disposition.reason==='expired'?'This opportunity passed without a new choice.':'You explicitly chose not to continue.'}</p>}
    {arc.origin&&<p>{arc.origin.label}: {arc.origin.text}</p>}
    {arc.chapters.map(ch=><p key={ch.year}>{formatGalacticYear(ch.year)} · {ch.text}</p>)}
    {onOpen&&due&&available.includes(directorStoryId(arc))&&<button className="story-answer min-h-[44px]" onClick={()=>onOpen(directorStoryId(arc))}>Read next chapter</button>}
   </div>;
  })}
  {book.inheritance&&(!historyOnly||book.inheritance.origin?.threadId)&&<div><strong>Inherited from {book.inheritance.parent}</strong><p>{book.inheritance.title} · {book.inheritance.resolved?'Recorded':'Family history'}</p></div>}
 </details>;
}
