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
  <p>Choices return after years. Earlier decisions and setbacks stay in your record.</p>
  {pending&&<div><strong>{seedById.get(pending.seedId)?.title}</strong><p>New encounter · {pending.planetName}</p>{onOpen&&available.includes(directorStoryId(pending))&&<button className="story-answer" onClick={()=>onOpen(directorStoryId(pending))}>Read in Your year</button>}</div>}
  {arcs.map(arc=>{
   const seed=seedById.get(arc.seedId);if(!seed)return null;
   const due=!arc.closed&&state.currentYear>=arc.dueYear;
   return <div key={arc.id}>
    <strong>{seed.title} · {arc.closed?'Complete':due?'New chapter ready':'Returns '+formatGalacticYear(arc.dueYear)}</strong>
    <p>{arc.planetName} · {formatGalacticYear(arc.startedYear)} · {arc.chapters.length}/3 chapters</p>
    {arc.origin&&<p>{arc.origin.label}: {arc.origin.text}</p>}
    {arc.chapters.map(ch=><p key={ch.year}>{formatGalacticYear(ch.year)} · {ch.text}</p>)}
    {onOpen&&due&&available.includes(directorStoryId(arc))&&<button className="story-answer" onClick={()=>onOpen(directorStoryId(arc))}>Read next chapter</button>}
   </div>;
  })}
  {book.inheritance&&(!historyOnly||book.inheritance.origin?.threadId)&&<div><strong>Inherited from {book.inheritance.parent}</strong><p>{book.inheritance.title} · {book.inheritance.resolved?'Recorded':'Family history'}</p></div>}
 </details>;
}
