import { horizonPriority } from './horizonAtlas';
import { frontPriority } from './frontlines';
import { housePriority } from './bloodlines';
import { nextJourney, cardsFor } from './odyssey';
import type { CharacterState as Life, GameCatalog } from './types';
import { checkPromotionEligibility } from './simulation/promotions';
import { ADULT_AGE, getPlayableChildren } from './enginePrimitives';
import { due } from './letters';
import { invitations, home, supportFrom } from './homecoming';
import { evaluatePinnedGoalProgress, getTodayGoalOption, goalDestination } from './todayDeck';
import { getLivingGalaxy5DashboardBrief } from './livingGalaxy/legacy';
import { localShift } from './pulseModel';

export type Priority = { key: string; title: string; detail: string; urgent?: boolean };

// Resolve actual directory IDs before taking the first five. This keeps age gates,
// unavailable contacts and pinned shortcuts consistent with the rest of the game.
export function lifePriorities(
  s: Life,
  c: GameCatalog,
  available: (key: string) => boolean = () => true,
): Priority[] {
  if (!s.alive) return [];
  if (s.prison)
    return [
      { key: 'cell', title: s.prison.facilityName, detail: 'Review your sentence', urgent: true },
    ];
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
  const h = home(s),
    visit = h.lastYear !== s.currentYear ? invitations(s)[0] : undefined;
  const illness = s.deepLife?.activeIllnesses[0];
  const promise = due(s);
  const support = supportFrom(s);
  const ship = s.winds?.manifest;
  const shift = localShift(s);
  const story = s.world?.pulse?.story;
  const children = getPlayableChildren(s);
  if (s.activeInjury || s.stats.health < 75)
    add(
      'bacta',
      s.activeInjury?.name || 'Low health',
      s.stats.health + '/100 health · Open the med-bay',
      true,
    );
  if (illness) add('health', illness.name, illness.severity + ' illness · Find treatment', true);
  if (s.pendingCourtMartial) add('tribunal','Court-martial summons',s.pendingCourtMartial.proposedDemotionTitle+' · Review your appeal',true);
  if (promise)
    add('letters', promise.name + ' is waiting', 'Keep or cancel your promise this year', true);
  if (visit && ['contest', 'secret'].includes(visit.kind))
    add('visits', visit.title, visit.person?.name || 'A recording from ' + h.sealed, true);
  const front = frontPriority(s);
  if (front) add('frontlines',front.title,front.detail,front.urgent);
  const estate = housePriority(s);
  if (estate) add('bloodlines', estate.title, estate.detail, estate.urgent);
  if (s.age >= 16 && s.livingGalaxy5) {
    const lg5 = getLivingGalaxy5DashboardBrief(s, c);
    if (lg5.activeBeat) {
      add('living-galaxy', lg5.activeBeat.title, lg5.activeBeat.planetName + ' · ' + lg5.roleLensLabel.replace(/ Lens$/, ''), true);
    } else if (lg5.currentCondition && lg5.currentCondition.severity === 'high') {
      add('living-galaxy', lg5.currentCondition.label + ' on ' + lg5.currentCondition.planetName, lg5.currentCondition.causedBy);
    }
  }
  if (s.signal?.flight) add('signal', 'Resume Ghost Signal', s.signal.flight.pilot + ' · Return to the wreck', true);
  else if (s.signal && s.signal.year !== s.currentYear && s.signal.reports.length < 3)
    add('signal', 'Next salvage flight', s.signal.reports.length + '/3 recordings recovered');
  if (s.station && s.station.turns.length < 6 && s.age >= 16 && s.station.turns.at(-1)?.year !== s.currentYear)
    add('starhaven', 'Starhaven · Incoming ship', 'Arrival ' + (s.station.turns.length + 1) + '/6 · Plan the dock');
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
  if (s.racingState?.liveCircuit && s.racingState.lastRaceYear === s.currentYear)
    add('redline', 'Return to the grid', 'Entry paid · Finish before aging up');
  const site = horizonPriority(s);
  if (site) add('horizons',site.title,site.detail);
  if (s.beacon && s.beacon.stage<3 && !s.pendingCourtMartial)
    add('beacon','The Ninth Beacon',s.beacon.place+' · '+s.beacon.rescued+' of 36 rescued');
  else if(s.militaryCombat?.kiaMemorials?.some(m=>!m.honored))
    add('beacon','Last watch','Hold a memorial for a fallen squadmate');
  if (ship)
    add(
      'winds',
      ship.bacta ? 'The Bacta Line' : 'Cargo in transit',
      ship.item + ' · Check your delivery',
      true,
    );
  if (s.currentJobId && checkPromotionEligibility(s, c).eligible)
    add('role', 'Promotion available', 'Review your next rank');
  if (s.credits < 0 && s.age >= 18)
    add(
      'debt',
      'Overdrawn by ' + (-s.credits).toLocaleString() + ' cr',
      'Review credit and repayments',
      true,
    );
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
  if (shift) add('last-seat', shift + ' at your port', 'See what changed in the local economy');
  if (s.age >= ADULT_AGE && s.activeSieges?.length)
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
