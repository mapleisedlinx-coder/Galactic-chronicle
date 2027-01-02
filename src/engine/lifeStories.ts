import {simulationIdentityKey} from './replay/model';
import { careerWorkStories } from './careerWork';
import { formativeStories } from './people/formative';
import { careerArcStories } from './careerArcs';
import { unwrittenStories } from './unwritten';
import { rentalCondition, rentalRepairQuote, restoreRentalProperty } from './realEstateHousehold';
import { localChapterStories } from './daily/localChapters';
import { settlementStories } from './settlements';
import { actionCostLabel } from './actionCostLabel';
import { peopleStories } from './people/stories';
import { directorStories } from './storyDirector';
import { sagaStories } from './lifeSaga';
import { lifePathStories } from './lifePath';
import { personalAmbitionStories } from './personalAmbition';
import { contactInvitations, contactReplyOffer, replyToContact } from './contactLives';
import {historicalCrossroadsStories} from './historicalCrossroads';
import { turningPointStories } from './turningPoints/decisions';
import { canPlan, planProject, siteKeys, sites } from './commonGround';
import { memory } from './closeTies';
import type { CharacterState as Life, GameCatalog } from './types';
import type { Decision } from './butterfly';
import { workshopAction, workshopView } from './workshop';
import { busy, inStory } from './lifeFlow';
import { hash } from './livingWorld';
import { ambitions, chooseGoal, ready, settle, type Ambition } from './infiniteLives';
import { candidates, evacuation, planPort, plans, portCost, portLock, replyLock, answerErrand,
  rescue, rescueOptions, responses, retireMate, startPort } from './dockside';
import { answerFile, collectEvidence, exhibits, fileInquiry, findings, investigation, proof } from './lanternInquiry';
import { answerDispatch, commissionLock, dispatchOffer, navigatorChoice, paths, signCommission } from './commandAndKin';
import { invitations, lockReason, visitHome } from './homecoming';
import { answer, contacts, due, letter, recommended, tie } from './letters';
import { stories } from './legendStories';
import { legendGuide, liveLegend, pitch } from './legends';
import { fieldGuide, explore } from './horizons';
import { hasActionPoints } from './actionPoints';
import { getLivingGalaxy5DashboardBrief, resolveLivingGalaxy5Decision } from './livingGalaxy5';
import { decideHouse, familyName, houseContacts, reviewHouse, wings, type HouseAction } from './bloodlines';
import { act, briefing, personnel } from './frontlines';
import { agents, desk } from './shadows';
import { worldMenu } from './worldActions';
import { urgent } from './companies';

export type Response = {
  id:string; label:string; detail:string; lock?:string; run:(latest?:Life)=>Life;
  decision?: Decision;
};
export type StoryCategory = 'relationships'|'career'|'home'|'galaxy'|'ambitions'|'education'|'adventure';
export type StoryPayoff = {sourceId:string;dueYear:number;expiresYear?:number};
export type Story = {
  id:string; title:string; text:string; choices: Response[]; priority:number; cause?:string; locationId?:string; category?:StoryCategory; payoff?:StoryPayoff; ticket?:string;
};
type Tell = (id:string,title:string,text:string,choices:Response[],priority?:number,locationId?:string)=>void;
const keys = <T extends object>(v:T)=>Object.keys(v) as (keyof T)[];
const signed = (n:number)=>n>0?'+'+n:String(n);
const price = actionCostLabel;

function dockStories(s:Life,tell:Tell) {
  const {familyFile:letter,errand,port,rescue:trip} = s.dock ?? {};
  if (letter && !letter.reply && s.age>=18) {
    tell('file','The envelope from '+letter.parent,'Inside are the names behind the Lantern report. A collector has offered to buy the only family copy.',[
      {id:'archive',label:'Give the archive an anonymous copy',detail:'+5 morale',run:()=>answerFile(s,'archive')},
      {id:'sell',label:'Sell the file',detail:'+500 cr · −3 morale',run:()=>answerFile(s,'sell')},
    ],2);
  }
  if (errand) tell('errand',errand.parent+' made a promise to '+errand.name,errand.text,
    keys(responses).map(id=>({id,label:responses[id].label,lock:replyLock(s,id),
      detail:price(s,id==='change'?1:0,responses[id].cost)+' · '+signed(responses[id].bond)+' bond',
      run:()=>answerErrand(s,id)})),2);
  if (!portLock(s)) {
    const p=port??startPort(s);
    tell('port',port?'Hearth Quay · Year '+p.year+' of 3':'The keys to Hearth Quay',
      (port ? (p.report??'')+' Without orders the port loses 3 jobs and 4 arrivals.' :
        'The dockers offer you a three-year lease. Your first order starts the clock.')+
        ' Port funds · '+p.cash+' cr. '+p.jobs+' jobs, '+p.traffic+' arrivals.',
      keys(plans).map(id=>{
        const plan=plans[id], cost=portCost(s,id);
        return {id,label:plan.title,detail:signed(-cost)+' port cr · '+signed(plan.jobs)+' jobs · +'+plan.traffic+' arrivals',
          lock:p.cash<cost?'Insufficient port funds':'',run:()=>planPort(s,id)};
      }),port?0:4);
  }
  const ship=evacuation(s);
  if (!ship.lock) tell('rescue','Twelve stranded. Six seats.',
    'The last shuttle at Lantern Station can reach the families or the engineers. Who boards?',keys(rescueOptions).map(id=>({
      id,label:rescueOptions[id].label,lock:id==='both'?ship.extra:'',
      detail:(id==='both'?'800 cr · −35 escort integrity · ':'')+rescueOptions[id].names+' · '+signed(rescueOptions[id].trust)+' trust',
      run:()=>rescue(s,id)})),s.age===18?1:3);
  if (s.age>=16 && s.militaryCombat?.squadmates?.length) {
    const veteran=candidates(s)[0];
    if (veteran) tell('veteran',veteran.name+' is considering retirement',
      'After '+veteran.tours+' tours, your officer has a chance to come home. You can leave the post unchanged.',[
        {id:'retire',label:'Sign the retirement papers',detail:'A new officer takes the post permanently.',run:()=>retireMate(s,veteran.id)},
      ]);
  }
  const {file,leads,lock}=investigation(s);
  if (lock) return;
  const last=exhibits(file).at(-1);
  if (file.exhibits.length===2) {
    tell('hearing','The board calls your name',last!.text+' You have '+proof(file)+' evidence points. What goes on the record?',
      keys(findings).map(id=>({id,label:findings[id].label,detail:'1 AP · '+findings[id].benefit+'. '+findings[id].detail,
        lock:id==='publish' && proof(file)<3?'Requires 3 evidence points':'',run:()=>fileInquiry(s,id)})),1);
  } else {
    tell('inquiry',last?'One more lead':'The silent alarm',
      last?last.text+' You need 3 points for public testimony. You have '+proof(file)+'.':
        'The log says Lantern Station passed its fire drill. Nobody on the night shift heard an alarm.',
      leads.map(row=>({id:row.id,label:row.label,lock:row.lock,detail:price(s,1,row.cost)+' · '+row.name+' · +'+row.weight+' evidence',
        run:()=>collectEvidence(s,row.id)})),last || trip?2:s.age===18?1:4);
  }
}

function personalStories(s:Life,tell:Tell) {
  const ap=hasActionPoints(s);
  if (s.familyTrait==='offered') tell('charts','The family route book','Someone has pencilled a shorter route between the stars.',[
    {id:'accept',label:'Learn the shortcuts',detail:'10% cheaper travel, fewer introductions at new ports.',run:()=>navigatorChoice(s,true)},
    {id:'return',label:'Make my own way',detail:'Keep standard fares and introductions.',run:()=>navigatorChoice(s,false)},
  ],2);
  const invites=invitations(s);
  const visit=invites[0];
  if (visit && s.homecoming?.lastYear!==s.currentYear) {
    tell('visit',visit.title,visit.prompt,(['first','second'] as const).map(id=>{
      const o=visit[id];
      return {id,label:o.label,lock:lockReason(s,o),detail:price(s,o.free?0:1,o.price??0)+
        ' · '+signed(o.morale)+' morale'+(o.bond?' · '+signed(o.bond)+' bond':''),
        run:()=>visitHome(s,visit.key,id)};
    }));
  }
  if (s.age<6) return;
  const people=contacts(s);
  const p=recommended(s,people);
  if (p && (s.mail?.lastAge??-1)<s.age) {
    const l=letter(s,p);
    if (due(s)) tell('promise',p.name+' is waiting',l.action,[
      {id:'keep',label:'Keep the appointment',detail:'1 AP · +12 bond',lock:ap?'':'No actions left',run:()=>answer(s,p.id,'kept')},
      {id:'cancel',label:'Send regrets',detail:'Free · −3 bond',run:()=>answer(s,p.id,'cancel')},
    ],0);
    else if (!s.mail?.promise) tell('letter',p.name+' · '+l.title,l.opening+' '+l.request,tie(s,p.id).hurt?
      [{id:'repair',label:'Make amends',detail:'1 AP · +5 bond',lock:ap?'':'No actions left',run:()=>answer(s,p.id,'repair')}]:[
        {id:'pledge',label:'Promise to meet next year',detail:actionCostLabel(s,0,0)+' now · '+(s.sandboxRules?.unlimitedActions?'0 AP':'1 AP')+' next year',run:()=>answer(s,p.id,'pledge')},
        {id:'note',label:'Write back today',detail:'Free · +2 bond',run:()=>answer(s,p.id,'note')},
      ]);
  }
  const a=s.legends?.active;
  const partner=people.find(v=>v.id===a?.id);
  if (a && partner && a.started<s.age) {
    const guide=legendGuide(s,a,partner);
    const story=stories[a.dream];
    const choices:Response[]=[
      {id:'protect',label:story.stand,detail:price(s,guide.ap,guide.cost),lock:guide.cost>s.credits || guide.ap&&!ap?'Needs resources':'',
        run:()=>liveLegend(s,{kind:'resolve',decision:'protect'})},
      {id:'delegate',label:'Let '+a.name+' decide',detail:guide.reason,run:()=>liveLegend(s,{kind:'resolve',decision:'delegate'})},
    ];
    if (a.goalAge!=null && a.goalAge<=s.age) choices.unshift({id:'community',label:'Give it to the community',detail:'Goal completed',run:()=>liveLegend(s,{kind:'resolve',decision:'community'})});
    if (s.age>=16) choices.push({id:'sell',label:'Accept the offer',detail:'Sell the project',run:()=>liveLegend(s,{kind:'resolve',decision:'sell'})});
    tell('project',a.name+' · '+story.title,story.setback,choices,0);
  } else if (!a && p && (s.legends?.history[0]?.ended??-1)<s.age) {
    const dream=pitch(s,p);
    if (dream) tell('idea',p.name+' · '+stories[dream].title,stories[dream].pitch,[
      {id:'work',label:stories[dream].start,detail:'1 AP · +4 bond',lock:ap?'':'No actions left',run:()=>liveLegend(s,{kind:'start',id:p.id,dream,opening:'work'})},
      {id:'listen',label:'Hear the plan next year',detail:'Free',run:()=>liveLegend(s,{kind:'start',id:p.id,dream,opening:'listen'})},
    ]);
  }
  if (s.age<18 || !ap) return;
  const h=s.bloodlines;
  const relative=houseContacts(s)[0];
  const wing=h?.secret??h?.grants.find(g=>g.phase==='promised')?.wing??wings.findIndex((_,i)=>!h?.grants.some(g=>g.wing===i));
  if (wing<0) return;
  const options:HouseAction[]=[{kind:'keep',wing},{kind:'sell',wing},{kind:'reveal',wing},{kind:'seal',wing}];
  if (relative) options.push({kind:'promise',wing,contact:relative.id,crest:h?.crest??'Sun',name:familyName(s)});
  const replies:Response[]=[];
  for (const action of options) {
    const v=reviewHouse(s,action);
    if (!v) continue;
    replies.push({id:action.kind,label:v.title,lock:v.lock,
      detail:'1 AP · '+signed(v.credits)+' cr · '+signed(v.bond)+' bond · '+signed(v.standing)+' standing',
      run:()=>decideHouse(s,action)});
  }
  tell('estate',wings[wing].name,h?.secret===wing?wings[wing].secret:
    (h?.grants.find(g=>g.wing===wing)?.patron??relative?.name??familyName(s))+' · '+wings[wing].wish,replies,
    h?.secret!=null || h?.grants.some(g=>g.phase==='promised')?2:4);
}
function workStories(s:Life,c:GameCatalog,tell:Tell) {
  // The same contracts and expenses used at the boardroom desk.
  if (s.world && s.age<17 && s.world.people[0]) {
    const kids=worldMenu(s,c,'People');
    const options=kids.options.filter(o=>['kind','bold'].includes(o.id));
    if (options.length) tell('youth',options[0].group,s.world.people[0].name+' is watching to see what you do.',
      options.map(o=>({id:o.id,label:o.label,detail:o.hint+' · 1 AP',lock:o.locked,run:()=>kids.perform(o.id).state})));
  }
  if (s.age<16) return;
  const job=c.jobs.find(j=>j.id===s.currentJobId);
  if (!commissionLock(s,job)) tell('commission','Your first officer posting','The academy wants to know which specialty belongs on your permanent record.',
    keys(paths).map(id=>({id,label:paths[id].name,detail:paths[id].reward,run:()=>signCommission(s,id,job)})),2);
  if (job || s.frontlines) {
    const team=briefing(s,c);
    if (team.active || s.frontlines) {
      for (const m of team.roster) {
        const options=personnel(s,c,m.id).filter(o=>o.kind==='recover' || m.status==='ready' && o.kind==='supply' && (team.f.kits<3 || team.f.fuel<3));
        if (!options.length) continue;
        tell('squad',m.name+' · '+team.f.place,options[0].kind==='recover'?'A weak signal reaches your squad.':'The next sortie needs supplies.',
          options.map(o=>({id:o.kind,label:o.title,detail:'1 AP · '+o.detail,lock:o.lock,run:()=>act(s,c,m.id,o.kind)})),2);
        break;
      }
    }
  }
  const era=c.eras.find(e=>e.id===s.eraId);
  const factions=c.factions.filter(f=>era?.activeFactions.includes(f.id) && f.eras.includes(s.eraId));
  const faction=factions[s.age%factions.length];
  if (faction && s.age>=18) {
    const offer=dispatchOffer(s,faction);
    tell('dispatch',faction.shortName+' · '+offer.title,offer.body,offer.choices.map(o=>({
      id:o.id,label:o.label,detail:'1 AP · '+signed(o.credits)+' cr · '+signed(o.change)+' standing',lock:o.lock,
      run:()=>answerDispatch(s,c,faction.id,o.id)})));
  }
  if (s.age<18) return;
  const firms=s.world?.firms??[];
  const f=firms.find(urgent)??firms[s.age%firms.length];
  const menu=worldMenu(s,c,'Work',undefined,f?{kind:f.kind,name:'',port:'',term:1,price:1500}:undefined);
  const options=(select:(id:string)=>boolean)=>menu.options.filter(o=>select(o.id)).map(o=>({
    id:o.id,label:o.label,lock:o.locked,detail:price(s,o.ap,o.cost)+' · '+o.hint,run:()=>menu.perform(o.id).state}));
  if (!s.world || s.world.role<0) tell('vocation','A second line of work','A local cooperative has openings. A contract leaves your main career intact.',
    options(id=>/^job\d+$/.test(id)).slice(0,3));
  else tell('shift','A call from work','A regular shift is open. A bigger assignment could fall through.',options(id=>['gig','premiere'].includes(id)));
  if (f) {
    const crisis=urgent(f);
    tell('firm',f.board?.name??'The company',crisis || 'Your managers brought the accounts. Last year’s profit was '+f.lastProfit+' cr.',
      options(id=>crisis?['rescue','rebuild','liquidate','settle'+f.kind,'partners','defend','share','sell'].includes(id):
        ['hire'+f.kind,'source','unload','merge'+f.kind].includes(id)),crisis?0:4);
  } else tell('business','An empty storefront','A broker hands you the keys to a small unit. Starting a company brings payroll and business risk.',
    options(id=>/^firm\d+$/.test(id)).filter(x=>!x.lock).slice(0,3));
}

function civicStories(s:Life,c:GameCatalog,tell:Tell) {
  if (s.age<18) return;
  const {a,moves,act,here,poll}=desk(s,c);
  // Keep the original Butterfly Effect checkpoint keys for council and source decisions.
  const scene=(id:string,title:string,text:string,match:RegExp,priority=4)=>{
    const options:Response[]=moves.filter(m=>match.test(m.id)).map(m=>{
      const response:Response={id:m.id,label:m.title,detail:price(s,m.ap,m.cost)+' · '+m.hint,lock:m.lock,
        run:()=>{
          const result=act(m.id);
          response.decision=result?.choice;
          return result?.state??s;
        }};
      return response;
    });
    tell(id,title,text,options,priority);
  };
  if (a.witness!==undefined) scene('warrant','A warrant names '+agents[a.witness].name,'Your source has one night to leave.',/^(rescue|testify|betray)$/,0);
  else if (a.crew.length) scene('intel','Two copies of a manifest','Your contacts are waiting. You have '+a.intel+' leads and '+a.exposure+' exposure.',/^(hunt|fence|trace|watch|quiet)$/);
  else scene('sources','Someone left a frequency','A contact at the freight exchange could help build an intelligence network.',/^hire/);
  const seat=a.seat;
  if (!seat) scene('council','A seat on the council','Run for office on '+(here?.name??s.homeworld)+'. Choose a pledge and count the votes this year.',/^promise-/);
  else if (!seat.remaining) scene('vote',seat.name+' goes to the polls','You have '+poll+'% support. Voting closes this year.',/^(files|debate|buy|vote)$/,0);
  else {
    scene('orders','The council at '+seat.name,'The treasury has '+seat.budget+' budget left. You have '+seat.remaining+' years in office.',/^order-/,0);
    scene('treaty','Delegates from '+seat.partner.name,'The other side wants a commitment before the next session.',/^(talk-|match|counter|walk)/,seat.offer?1:4);
  }
}

// Only surface playable scenes. Time-sensitive events take precedence. The rest
// rotate with age, independent of render count, random event rolls and menu order.
export function lifeStories(s:Life,c:GameCatalog,includeManual = false):Story[] {
  if (busy(s) || s.sandboxRules?.challenge != null || (!includeManual && !inStory(s))) return [];
  const list:Story[]=[];
  const tell:Tell=(id,title,text,choices,priority=4,locationId)=>{
    const visible = s.age < 18 ? choices.filter(o=>!/^Age \d+\+|^Requires age \d+/i.test(o.lock??'')) : choices;
    if (visible.some(o=>!o.lock)) list.push({id,title,text,choices:visible,priority,...(locationId?{locationId}:{})});
  };
  if (s.livingGalaxy5?.activeBeat) {
    const beat=getLivingGalaxy5DashboardBrief(s,c).activeBeat;
    if (beat) tell('world',beat.title,beat.briefing,beat.choices.map(o=>({
      id:o.id,label:o.label,detail:o.summary,lock:o.disabled?o.disabledReason||'Unavailable':'',
      run:()=>resolveLivingGalaxy5Decision(s,o.id,c).state})),1,beat.planetId);
  }
  if (s.age>=16) {
    const bench=workshopView(s);
    if (bench.featured) tell('workshop',bench.title,bench.text,bench.choices.map(o=>({
      ...o,run:()=>workshopAction(s,o.id)
    })),1);
  }
  // A single invitation on the year a shared story ends. Other contacts can
  // always be selected directly in Close Ties, even in manual mode.
  const founder = !s.lifeLine?.project && s.relationships.find(r =>
    memory(s,r)?.finished === s.age && canPlan(s,r));
  if (founder && c.planets.some(p => p.id === s.currentPlanetId)) {
    tell('ground',founder.name + ' has a set of keys',
      'An empty hangar is yours to share. Pick one project for this life. You can change plans until the first shift.',
      siteKeys.map(kind => ({
        id:kind,label:sites[kind].name,detail:sites[kind].pitch + ' Free plan · Two shifts of 1 AP',
        run:()=>planProject(s,c,founder.id,kind),
      })),1);
  }
  if (s.age >= 18) {
    const p = s.realEstate?.properties.find(p => rentalCondition(p) === 'vacant') ??
      s.realEstate?.properties.find(p => rentalCondition(p) === 'at-risk');
    const quote = p && rentalRepairQuote(s,p.id);
    if (p && quote) tell('rental:'+p.id,'A message from '+p.name,
      rentalCondition(p)==='vacant' ? 'The tenants have left. Rent has stopped, but upkeep continues.' :
        'The tenants are asking for repairs before leaving. Your property income is at risk.',
      [{id:'restore',label:'Fund repairs and tenant relief',detail:price(s,1,quote.cost)+' · Restore the rental for next year',
        lock:quote.reason,run:()=>restoreRentalProperty(s,quote).state}],1,p.planetId);
  }
  personalStories(s,tell);
  dockStories(s,tell);
  workStories(s,c,tell);
  civicStories(s,c,tell);
  const field=s.age>=16 && fieldGuide(s,c);
  if (field) {
    const found=field.page.found!=null && !field.page.choice && field.page.found<s.currentYear;
    tell('field',found?'Who keeps the '+field.site.find+'?':field.site.place,
      found?field.site.clue:field.town.streetSight,field.options.filter(o=>!found || ['public','sold'].includes(o.ticket.action)).map(o=>({
        id:o.ticket.action,label:o.title,detail:'1 AP · '+signed(o.credits)+' cr · '+signed(o.morale)+' morale · '+o.story,
        lock:o.lock,run:()=>explore(s,c,o.ticket)})),found?2:4);
  }
  const goal=s.lifeLine?.goal;
  if (goal && !s.lifeLine?.reward && ready(s,goal)) {
    tell('award',ambitions[goal].name,ambitions[goal].ending,[
      {id:'now',label:'Accept the award',detail:'+1,500 cr',run:()=>settle(s,'now')},
      {id:'heir',label:'Leave a grant',detail:'3,000 cr for your next heir',run:()=>settle(s,'heir')},
    ],2);
  } else if (!goal && s.age>=6) {
    const goals=(keys(ambitions) as Ambition[]).filter(k=>s.age>=16 || ['ties','skies'].includes(k));
    tell('ambition','What will you be remembered for?','Choose a goal. You can change your mind until you accept the award.',
      goals.map(id=>({id,label:ambitions[id].name,detail:ambitions[id].task,run:()=>chooseGoal(s,id)})));
  }
  const offset=hash(simulationIdentityKey(s))+s.age;
  function rank(v: Story) {
    if (v.priority === 0) return 0;
    if (v.payoff) return 0.85; // an optional recorded payoff, never a mandatory deadline
    // A contextual source is not a deadline: preserve established commitments
    // (workshop, ongoing projects, and existing Butterfly callbacks) before the
    // director's optional new or returning chapters. All remain in the year list.
    if (v.id.startsWith('unwritten-')) return 1.7;
    if (v.id.startsWith('settlement-')) return 3.7;
    if (v.id.startsWith('people-')) return v.priority===1?1.35:3.5;
    if (v.id.startsWith('career-arc-')) return v.priority===1?1.6:2.2;
    if (v.id.startsWith('director-')) return v.priority === 1 ? 1.25 : v.cause ? 1.5 : 3;
    if (v.cause) return 0.25;
    if (v.id === 'workshop') return 0.5;
    if (v.id === 'ground') return 0.75;
    if (v.priority === 1 && s.age % 3 !== 2) return 1;
    if ((v.priority === 2 && s.age % 2 === 0) || (v.priority === 3 && s.age % 3 === 0)) return 2;
    return 4;
  }
  const split=offset%Math.max(1,list.length);
  // Append after rotation to preserve the order of ordinary stories and overdue replies.
  const contacts: Story[] = contactInvitations(s).map(({invitation})=>({
    id:invitation.id,title:invitation.title,text:invitation.text,priority:4,
    choices:[
      {id:'listen',label:'Listen and stay in touch',detail:'Free · +4 bond',run:(latest=s)=>replyToContact(latest,invitation.id,'listen')},
      ...(invitation.kind==='crisis'&&s.age>=18?[{id:'support',label:'Send help for essentials',detail:'150 cr · +8 bond',lock:contactReplyOffer(s,invitation.id,'support')?.lock,run:(latest=s)=>replyToContact(latest,invitation.id,'support')}]:[]),
      {id:'pass',label:'Acknowledge their news',detail:'Free · No commitment',run:(latest=s)=>replyToContact(latest,invitation.id,'pass')},
    ],
  }));
  return [...list.slice(split),...list.slice(0,split),...turningPointStories(s,c),...historicalCrossroadsStories(s,c),...contacts,...formativeStories(s,c),...lifePathStories(s,c),...sagaStories(s,c),...careerArcStories(s,c),...careerWorkStories(s,c),...personalAmbitionStories(s,c),...directorStories(s,c),...unwrittenStories(s,c),...peopleStories(s,c),...settlementStories(s,c),...localChapterStories(s,c)].sort((a,b)=>rank(a)-rank(b));
}
