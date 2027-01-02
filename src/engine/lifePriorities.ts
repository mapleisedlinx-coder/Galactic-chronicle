import {getCreditRecovery} from './creditSinks';
import {housingPressureQuote} from './realEstateHousehold';
import { horizonPriority } from './horizonAtlas';
import { housePriority } from './bloodlines';
import { nextJourney, cardsFor } from './odyssey';
import type { CharacterState as Life, GameCatalog } from './types';
import { getPlayableChildren } from './enginePrimitives';
import { due } from './letters';
import { invitations, home, supportFrom } from './homecoming';
import { evaluatePinnedGoalProgress, getTodayGoalOption, goalDestination } from './todayDeck';
import { getLivingGalaxy5DashboardBrief } from './livingGalaxy/legacy';
import { localShift } from './pulseModel';
import { getEducationStatus } from './simulation/education';
import { actionCostLabel } from './actionCostLabel';
import { careerWorkView } from './careerWork';
import { settlementView } from './settlements';
import { regionalCausesAt, regionalEmergency } from './regionalCauses';
import { planetEconomy } from './regions';
import { actualCareerStation, careerNetwork } from './careerNetwork';
import { worldIncomeSites } from './livingWorld';
import { registeredResidenceId } from './settlements/model';
import { AGE_GATES } from './ageAndRoleGates';
import {readNavigationAttention,type NavigationAttention} from './navigation/attention';

export type Priority = { key: string; title: string; detail: string; urgent?: boolean };

// Resolve actual directory IDs before taking the first five. This keeps age gates,
// unavailable contacts and pinned shortcuts consistent with the rest of the game.
export function lifePriorities(
  s: Life,
  c: GameCatalog,
  available: (key: string) => boolean = () => true,
  attention:NavigationAttention=readNavigationAttention(s,c),
): Priority[] {
  if (!s.alive) return [];
  if (s.prison)
    return [
      { key: 'cell', title: s.prison.facilityName, detail: 'Review your sentence', urgent: true },
    ];
  if(attention.decision)return available('year')?[{key:'year',title:attention.decision.title,detail:attention.decision.detail,urgent:true}]:[];
  if(attention.promotionReminder)return available('role')?[{key:'role',title:attention.validOffer?'Promotion offer waiting':'Review promotion reminder',detail:'Review or dismiss the offer; annual progression remains available.'}]:[];
  if(!attention.optional)return [];
  const items: Priority[] = [];
  function add(key: string, title: string, detail: string, urgent = false) {
    if (!available(key)) return;
    const previous = items.findIndex(v => v.key === key);
    if (previous >= 0) {
      if (!urgent || items[previous].urgent) return;
      items.splice(previous, 1);
    }
    items.push({ key, title, detail, urgent });
  }
  if(attention.agenda?.actionable&&attention.agenda.agenda)add('command',attention.agenda.agenda.title,'Review the available public governing choice',attention.agenda.agenda.isEmergency||attention.agenda.stabilityScore<55);
  const h = home(s),
    visit = h.lastYear !== s.currentYear ? invitations(s)[0] : undefined;
  const illness = s.deepLife?.activeIllnesses[0];
  const promise = due(s);
  const support = supportFrom(s);
  const ship = attention.freight;
  const shift = localShift(s);
  const story = s.world?.pulse?.story;
  const children = getPlayableChildren(s);
  if (s.activeInjury || s.stats.health < 75)
    add(
      'bacta',
      s.activeInjury?.name || 'Low health',
      s.stats.health + '/100 health · '+(attention.medbay.lock??'Review available med-bay treatment'),
      true,
    );
  if (illness) add('health', illness.name, illness.severity + ' illness · Find treatment', true);
  if (s.pendingCourtMartial) add('tribunal','Court-martial summons',s.pendingCourtMartial.proposedDemotionTitle+' · Review your appeal',true);
  if (promise)
    add('letters', promise.name + ' is waiting', 'Keep or cancel your promise this year', true);
  if (visit && ['contest', 'secret'].includes(visit.kind))
    add('visits', visit.title, visit.person?.name || 'A recording from ' + h.sealed, true);
  if(s.age>=18&&s.sandboxRules?.challenge==null){
    const debt=getCreditRecovery(s);
    if(debt.quarantined)add('debt','Review disputed credit records',debt.quarantined+' records preserved · Exact balances unavailable until recovery',true);
    else if(debt.delinquent||debt.overdraft>0)add('debt','Review household credit recovery',
      (debt.overdraft>0?debt.overdraft.toLocaleString()+' cr overdrawn · ':'')+
      (debt.delinquent?debt.delinquent+' note(s) due for collection · ':'')+
      (debt.overdraftCoveredRemaining>0?debt.overdraftCoveredRemaining.toLocaleString()+' cr covered by actual recovery plan · ':debt.overdraft>0?debt.overdraftSeasonedYears+'/3 documented consecutive deficit years · ':'')+
      'Actual note principal '+debt.principal.toLocaleString()+' cr · Review repayment and lawful recovery',true);
  }
  // One canonical source, different real exposures: a station is not an
  // employer or household residence simply because the player is visiting it.
  // Reuse one quote per world within this immutable dashboard snapshot.
  const quotes = new Map<string, ReturnType<typeof planetEconomy>>();
  function causeAt(id: string) {
    if (!quotes.has(id)) quotes.set(id, planetEconomy(s, c, id));
    return quotes.get(id)?.cause;
  }
  const currentCause = causeAt(s.currentPlanetId);
  // Children can learn what is happening in the read-only World lens;
  // actionable regional employment, market and passage priorities belong to
  // the same age gate as ordinary independent travel and Living Galaxy beats.
  // Do not let an adult economic prompt displace nursery or school choices.
  if(s.age>=AGE_GATES.SOLO_TRAVEL&&s.sandboxRules?.challenge==null){
    const station=actualCareerStation(s,c),notice=careerNetwork(s).notice;
    const workCause=station&&causeAt(station.employer.planetId);
    const homeId=registeredResidenceId(s)??s.currentPlanetId,homeCause=causeAt(homeId);
    const world=(id:string)=>c.planets.find(p=>p.id===id)?.name??id;
    const pressure=s.age>=18?housingPressureQuote(s):null;
    if(pressure)add('residence','Review housing recovery',pressure.closingDebt.toLocaleString()+' cr last settled deficit · Actual housing obligations and lawful recovery',true);
    if(ship?.heldCauseId)
      add('winds','Freight held by a regional restriction',world(ship.from)+' → '+world(ship.to)+' · Review the actual shipment',true);
    if(station&&notice?.causeId&&notice.owner===s.id&&notice.route===(s.timeline?.id??s.id)&&notice.jobId===station.job.id&&notice.employerId===station.employer.id&&notice.planetId===station.employer.planetId&&notice.historyIndex===station.historyIndex&&notice.startedYear===station.startedYear)
      add('role','Documented posting at risk',station.job.title+' · '+world(station.employer.planetId)+' · Review lawful alternatives',true);
    else if(station&&workCause&&workCause.severity>0&&workCause.pay<0)
      add('role',workCause.label+' affects your posting',world(station.employer.planetId)+' · Review actual wages and role',regionalEmergency(s,station.employer.planetId));
    if(station&&station.employer.planetId!==s.currentPlanetId)add('role','Your posting is on another world',station.job.title+' · '+world(station.employer.planetId)+' · Review return or actual local alternatives');
    // A paid intervention can improve prices while the physical route stays closed.
    const restriction = currentCause && !currentCause.blockade &&
      regionalCausesAt(s, s.currentPlanetId).find(cause => cause.blockade);
    if (restriction)
      add('local-world', restriction.label + ' limits travel', world(s.currentPlanetId) + ' · Review route restrictions', true);
    if(homeId!==s.currentPlanetId&&s.age>=18)add('local-world','Your registered household is on '+world(homeId),'Review return passage and eligible household relocation',regionalEmergency(s,homeId));
    if(homeCause&&homeCause.severity>0&&homeCause.cost>0&&s.age>=18)
      add('residence',homeCause.label+' affects household costs',world(homeId)+' · Review the actual household forecast',regionalEmergency(s,homeId));
    if(s.age>=AGE_GATES.COMPANY_MANAGEMENT&&s.businessEmpire){
      const exposed=s.businessEmpire.branches.flatMap(b=>{const cause=causeAt(b.planetId);return cause&&cause.severity>0&&cause.business<0?[{b,cause}]:[];}).sort((a,b)=>b.cause.severity-a.cause.severity)[0];
      if(exposed)add('board',exposed.cause.label+' affects your company',world(exposed.b.planetId)+' · Review company reserve and operations',regionalEmergency(s,exposed.b.planetId));
    }
    // Legacy Life/World firms use a separate real income line and route.
    const remoteFirms=[...new Set(worldIncomeSites(s).map(site=>site.id))].flatMap(id=>{
      if(!c.planets.some(p=>p.id===id))return [];
      const cause=causeAt(id);
      return cause&&cause.severity>0&&cause.business<0?[{id,cause}]:[];
    }).sort((a,b)=>b.cause.severity-a.cause.severity);
    if(remoteFirms[0]){
      const affected=remoteFirms[0];
      add('world',affected.cause.label+' affects your World company',world(affected.id)+' · Review your actual company activity and household World Income',regionalEmergency(s,affected.id));
    }
    if(currentCause&&currentCause.severity>0)
      add('local-world',currentCause.label+' in your local world',world(s.currentPlanetId)+' · Review the source and legal options',regionalEmergency(s));
  }
  // Demanding study has a real yearly action cost. Remind the player while
  // the action is available, but never elevate it above urgent crises or
  // require studying before ordinary year advancement.
  if (s.activeEducation && s.sandboxRules?.challenge == null) {
    const education = getEducationStatus(s, c);
    if (education?.program && education.studyRequired && !education.studiedThisYear && !education.studyBlock) {
      add('school', 'Study this year', `${education.program.name} · ${actionCostLabel(s, 1, 0)} · Keep progressing`);
    }
  }
  const work=careerWorkView(s,c);
  // Re-entry belongs beside actual vacancies; warnings remain optional avenues
  // for improvement, not forced modals or fake automatic promotion.
  if(work?.schedule==='paused'&&work.choices.some(v=>v.id==='reenter'&&!v.lock))
    add('jobs','Return to work or find another role','Your recorded appointment ended. Review ordinary reapplication.');
  else if(work&&(work.status==='warning'||work.status==='probation')&&work.choices.some(v=>!v.lock))
    add('role','Review your work record',work.status==='warning'?'Performance warning · Complete actual assigned work':'Probation · Review actual work and schedule options');
  const local=s.settlements?.worlds[s.currentPlanetId]?.project ? settlementView(s,c) : undefined;
  if(local&&local.choices.some(v=>['staff','coordinate','volunteer'].includes(v.ticket.action)&&!v.lock))
    add('local-world','Help your local community',local.planet.name+' · An optional local service contribution');
  const front = attention.front;
  if (front) add('frontlines',front.title,front.detail,front.urgent);
  const estate = housePriority(s);
  if (estate) add('bloodlines', estate.title, estate.detail, estate.urgent);
  if (s.age >= 16 && s.livingGalaxy5) {
    const lg5 = getLivingGalaxy5DashboardBrief(s, c);
    if (lg5.activeBeat) {
      add('living-galaxy', lg5.activeBeat.title, lg5.activeBeat.planetName + ' · ' + lg5.roleLensLabel.replace(/ Lens$/, ''), true);
    } else if (!currentCause && lg5.currentCondition && lg5.currentCondition.severity === 'high') {
      add('living-galaxy', lg5.currentCondition.label + ' on ' + lg5.currentCondition.planetName, lg5.currentCondition.causedBy);
    }
  }
  const journey = s.odyssey?.length && s.age >= 16 && !s.prison && nextJourney(s);
  if (journey) {
    const stop = journey.stops[cardsFor(s.odyssey, journey).length];
    const world = c.planets.find(p => p.id === stop.id);
    if (world) add('odyssey', 'Odyssey · ' + journey.title, world.name + ' · ' + stop.title);
  }
  const goal = getTodayGoalOption(s.pinnedTodayGoalId);
  if (goal) {
    const key = goalDestination(s, goal).routeKey;
    if (key) {
      const progress = evaluatePinnedGoalProgress(s, goal.id, c);
      add(key, goal.label, (progress.completed ? 'Goal complete' : 'Pinned goal') + ' · ' + progress.progressText);
    }
  }
  const site = horizonPriority(s);
  if (site) add('horizons',site.title,site.detail);
  if (ship)
    add(
      'winds',
      'Cargo in transit',
      ship.item + ' · Check your delivery',
      true,
    );
  if (attention.promotionReady)
    add('role', 'Promotion available', 'Review your next rank');
  if (support)
    add('support', 'A day off with ' + support.p.name, 'Accept help from someone you trust');
  if (s.stats.morale < 40 || (s.deepLife?.stress ?? 0) >= 65)
    add(
      'health',
      'Time to recover',
      s.stats.morale + '% morale · ' + (s.deepLife?.stress ?? 0) + ' stress',
      true,
    );
  if (h.album[0]?.year === s.currentYear)
    add('recorder', h.album[0].title, 'New in the family archive');
  if (visit)
    add(
      'visits',
      visit.title,
      visit.person
        ? visit.person.name + ' · ' + visit.person.role
        : visit.kind === 'cradle'
          ? 'Choose your first memory'
          : 'Your family flight recorder',
    );
  if (story && [3, 10, 25].includes(s.currentYear - story.start))
    add('last-seat', 'A message from Ryloth', 'Read the latest chapter of The Last Seat');
  if (shift&&(!currentCause||s.sandboxRules?.challenge!=null)) add('last-seat', shift + ' at your port', 'See what changed in the local economy');
  if (attention.sieges.length)
    add('wars', 'Siege in progress', 'See the front lines');
  if (s.age >= 50 && children.length && !children.some((r) => r.id === s.designatedHeirId))
    add('people', 'Choose an heir', children.length + ' eligible · Preview the estate');
  if (s.age >= 6 && s.age < 18) add('youth', 'School & allowance', 'Set your study focus');
  else if (s.age >= 18 && !s.currentJobId && !s.retirement)
    add('jobs', 'Find a position', 'Compare jobs and service openings');
  if (s.age >= 6 && s.mail?.lastAge !== s.age)
    add('letters', 'Letters from home', 'Write to someone or make a promise');
  if (s.actionsRemaining > 0 || s.sandboxRules?.unlimitedActions)
    add(
      'daily',
      'Spend time on yourself',
      s.sandboxRules?.unlimitedActions
        ? 'Unlimited actions'
        : s.actionsRemaining + ' actions left this year',
    );
  if (s.currentJobId) add('role', 'Your assignment', 'Work, pay and promotion requirements');
  add(
    'people',
    'Family & friends',
    s.relationships.filter((r) => r.alive !== false).length +
      ' relationships · Manage your household',
  );
  add('pulse', 'Character profile', 'Skills, progress and finances');
  add('log', 'Life history', 'Read your most recent decisions');
  add('identity', 'Your heritage', 'Languages, appearance and style');
  add('dispatch', 'HoloNet', 'Read the latest dispatches');
  return items.sort((a, b) => Number(b.urgent) - Number(a.urgent)).slice(0, 5);
}
