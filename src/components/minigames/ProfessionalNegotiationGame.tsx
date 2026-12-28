import { useEffect, useRef, useState } from 'react';
import type { MinigameScenario } from '../../engine/minigameScenarios';
import { playDatapadTone } from '../../engine/sound';
import { RunMeter } from './RunMeter';

type Discussion = { concern: string; choices: readonly [string,string,string,string]; best: number; alternate: number; reason: string };
const meetings: Record<string, readonly [string,string,string]> = {
  infantry:['readiness & crew welfare','equipment inspections','service drill schedule'],
  recon:['source reliability','verified scout logs','reporting deadline'],
  racing:['fair sporting rules','recorded lap times','race calendar'],
  logistics:['delivery commitments','shipment manifests','carrier capacity'],
  engineering:['reliability & safety','bench test results','certification timetable'],
  droids:['droid reliability','diagnostic results','repair commitments'],
  forging:['finish quality','inspection measurements','guild delivery deadline'],
  medicine:['patient welfare and continuity of care','de-identified clinical outcomes','staff and appointment capacity'],
  research:['reproducibility & consent','replication results','research and ethics deadlines'],
  agriculture:['crop resilience','irrigation yield records','harvest commitments'],
  media:['fairness & verification','corroborated sources','publication deadline'],
  hospitality:['guest expectations','booking and inventory records','service capacity'],
  finance:['client interests and solvency','verified account records','contractual deadlines'],
  trade:['delivery quality and price','supplier quotations','inventory commitments'],
  intelligence:['accuracy and source protection','corroborated reports','briefing deadline'],
  justice:['fair hearing and impartiality','admissible records','procedural deadline'],
  force:['peace and mutual trust','consistent testimony','mediation commitments'],
  jedi:['peace and mutual trust','consistent testimony','mediation commitments'],
  sith:['order standing and obligations','demonstrated outcomes','council commitments'],
  relic:['provenance and preservation','documented archival evidence','preservation timetable'],
  bounty:['contract terms and verified completion','contract records','guild deadline'],
  smuggling:['a disputed fictional shipment agreement','consignment records','crew obligations'],
  syndicate:['a disputed crew agreement','documented obligations','crew commitments'],
  mandalorian:['clan obligations and trust','clan service records','clan commitments'],
  service:['client needs and dependable delivery','verified service records','staff capacity'],
};
export function makeProfessionalDiscussion(scenario: MinigameScenario): Discussion[] {
  const [issue,evidence,constraint] = meetings[scenario.specialty] ?? meetings.service;
  return [
    { concern:`Stakeholders disagree about ${issue}. One asks for an immediate decision before facts are checked.`, choices:[
      'Make the fastest promise regardless of evidence',
      'Ask each side to state their concern and the outcome they need',
      'Review the existing records before listening to anyone',
      'Dismiss the disagreement'], best:1,alternate:2,reason:'Listening identifies shared priorities before committing resources.' },
    { concern:`An influential participant disputes the ${evidence}. What do you bring to the table?`, choices:[
      'Show only evidence that supports your preferred side',
      'Agree with the most influential attendee',
      'Present verifiable evidence and explain its limits',
      'Ask a second qualified reviewer to examine the disputed record'], best:2,alternate:3,reason:'Transparent evidence helps a defensible agreement.' },
    { concern:`Your proposal faces limits imposed by ${constraint}. The group wants every commitment approved now.`, choices:[
      'Offer a phased plan with clear priorities and review dates',
      'Promise everything and hope capacity improves',
      'Decline any further discussion',
      'Agree only to urgent commitments for now'],best:0,alternate:3,reason:'A phased plan respects real capacity while protecting the most urgent priorities.'},
    { concern:`A participant proposes bypassing the agreed process for ${issue} to move faster.`, choices:[
      'Pressure the room to agree',
      'Allow an undocumented exception',
      'Pause and seek a second opinion if needed',
      'Explain the shared standards and invite a documented alternative'],best:3,alternate:2,reason:'Documented alternatives preserve fairness and trust.'},
    { concern:`The group is ready to decide. How will you make the outcome on ${issue} actionable?`, choices:[
      'Summarize the meeting without assigning follow-up',
      'Record clear commitments, responsible parties and a review date',
      'Celebrate without documenting the agreement',
      'Ask one participant to take responsibility for all work'],best:1,alternate:0,reason:'Explicit responsibilities and follow-up make an agreement durable.'},
  ];
}

/** Real stakeholder-choice variant: no Senate sprites, fictional chamber votes or Dejarik creatures. */
export function ProfessionalNegotiationGame({scenario,onFinish}:{scenario?:MinigameScenario;onFinish:(won:boolean,score:number)=>void}) {
  const rounds=makeProfessionalDiscussion(scenario ?? {kind:'professional_negotiation',label:'Professional discussion',subject:'service',specialty:'service'});
  const [index,setIndex]=useState(0);
  const [agreement,setAgreement]=useState(45);
  const [composure,setComposure]=useState(75);
  const [sound,setSound]=useState(0);
  const [note,setNote]=useState('Listen carefully to the participants and resolve the practical constraints.');
  const done=useRef(false);
  const choose=(choice:number)=>{
    if(done.current)return;
    const round=rounds[index];
    const best=choice===round.best, alternate=choice===round.alternate;
    const nextAgreement=Math.max(0,Math.min(100,agreement+(best?15:alternate?5:-14)));
    const nextComposure=Math.max(0,Math.min(100,composure+(best?4:alternate?-2:-18)));
    const nextSound=sound+Number(best||alternate);
    setAgreement(nextAgreement);setComposure(nextComposure);setSound(nextSound);
    setNote((best?'Sound response. ':alternate?'Reasonable compromise. ':'The group lost confidence. ')+round.reason);
    playDatapadTone(best?'promote':alternate?'confirm':'alert');
    if(index===rounds.length-1||nextComposure<=0){
      done.current=true;
      const won=nextComposure>0&&(nextAgreement>=55||nextSound>=3);
      const score=Math.min(100,Math.max(0,Math.round(nextAgreement*.65+nextComposure*.25+nextSound*5)));
      window.setTimeout(()=>onFinish(won,score),450);
    } else setIndex(index+1);
  };
  useEffect(()=>{
    const handler=(event:KeyboardEvent)=>{if(!event.repeat&&/^[1-4]$/.test(event.key))choose(Number(event.key)-1);};
    window.addEventListener('keydown',handler);return()=>window.removeEventListener('keydown',handler);
  });
  return <section className="space-y-3" data-testid="professional-negotiation-game">
    <RunMeter label="Discussion" value={index+1} max={rounds.length} cue={sound+' sound responses'} />
    <div className="grid grid-cols-2 gap-2 text-sm font-mono-tabular">
      <div className="rounded-xl border border-[#245D50] bg-[#0D221F] p-3 text-emerald-200">AGREEMENT<br/><strong>{agreement}%</strong></div>
      <div className="rounded-xl border border-[#25465F] bg-[#112432] p-3 text-sky-200">COMPOSURE<br/><strong>{composure}%</strong></div>
    </div>
    <div className="rounded-xl border border-[#34445A] bg-[#121D2B] p-4 space-y-2">
      <div className="text-[10px] uppercase tracking-wider text-[#E0A43E]">{scenario?.label ?? 'Professional discussion'} · Round {index+1}/{rounds.length}</div>
      <div className="font-semibold text-white leading-relaxed">{rounds[index].concern}</div>
      <p className="text-xs text-[#9FB0C3]">{note}</p>
    </div>
    <div className="grid gap-2">
      {rounds[index].choices.map((choice,i)=><button type="button" key={i} disabled={done.current} data-testid="professional-negotiation-choice" className="rounded-xl min-h-[54px] border border-[#30465A] bg-[#14212D] px-3 py-2 text-left text-sm text-white hover:border-[#4EBA87] disabled:opacity-50" onClick={()=>choose(i)}><span className="text-[#7DD3FC] font-mono mr-2">[{i+1}]</span>{choice}</button>)}
    </div>
  </section>;
}
