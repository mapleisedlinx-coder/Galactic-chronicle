import { horizonPriority } from './horizonAtlas';
import { frontPriority } from './frontlines';
import type { CharacterState, GameCatalog, HousingTierId, PlanetData } from './types';
import { housePriority } from './bloodlines';
import { getHousingTierById } from './everydayLife';
import { deckArt, eventStill, worldArt } from './starlight';
import type { Priority } from './lifePriorities';

// These images are bundled with the game. Keep the home view usable without a connection.
const landmarks: Record<string, string> = {
  coruscant: './art/coruscant.webp', naboo: './art/theed.webp', tatooine: './art/mos-eisley.webp',
  hoth: worldArt(5), ilum: worldArt(5), mustafar: worldArt(3), geonosis: worldArt(3),
  kashyyyk: worldArt(4), dagobah: worldArt(4), endor: worldArt(4), yavin_4: worldArt(4),
  nar_shaddaa: worldArt(0), taris: worldArt(0), corellia: './art/hangar.webp',
  kamino: './art/storm.webp', jakku: './art/mos-eisley.webp',
};
const dwellings: Record<HousingTierId, string> = {
  spacer_berth: deckArt('quarters'), sector_apartment: worldArt(0),
  core_spire: './art/coruscant.webp', planetary_estate: worldArt(1),
};

export function landscape(p?: PlanetData) {
  if (!p) return './art/sunrise.webp';
  const text = p.description ?? '';
  const art = landmarks[p.id] ?? eventStill(text);
  if (art) return art;
  if (/desert|sand|dune|arid/i.test(text)) return './art/mos-eisley.webp';
  if (/forest|jungle|ruin|swamp/i.test(text)) return worldArt(4);
  if (/snow|ice|frozen/i.test(text)) return worldArt(5);
  if (/trade|market|port/i.test(text)) return worldArt(2);
  if (/industry|forge|mining|volcan/i.test(text)) return worldArt(3);
  if (/city|capital|metropolis|urban/i.test(text)) return worldArt(0);
  if (/ocean|lake|river|garden/i.test(text)) return worldArt(1);
  return './art/sunrise.webp';
}

export function surroundings(s: CharacterState, c: GameCatalog) {
  const planet = c.planets.find(p => p.id === s.currentPlanetId);
  const local = s.livingGalaxy5?.worldConditions[s.currentPlanetId];
  const tier = getHousingTierById(s.housingTierId);
  const home = dwellings[tier.id];
  const surface = landscape(planet);
  const ship = c.starships?.find(x => s.ownedStarshipIds?.includes(x.id));
  const views = [
    { name: 'Surface', label: planet?.name ?? s.homeworld, art: surface, route: 'atlas' },
    { name: 'Home', label: tier.name, art: home, route: 'residence' },
    ...(ship ? [{ name: 'Ship', label: ship.name, art: deckArt('cockpit'), route: 'decks' }] : []),
  ];
  return { views, local, place: planet?.name ?? s.homeworld, region: planet?.region };
}

// Only offer a direct route on the title screen if another modal will not intercept it.
// Recheck availability against the live directory once the save and its era have loaded.
export function resumeFocus(s: CharacterState | null): Priority | undefined {
  if (!s?.alive || s.prison || s.pendingEventId || s.pendingTransitionId ||
      s.pendingCareerMilestoneId || s.pendingPromotionOffer || s.electionState?.pendingResolution ||
      s.worldStory?.pendingArrival || s.frontier?.pendingTransit) return;
  if (s.activeInjury || s.stats.health < 75)
    return { key: 'bacta', title: s.activeInjury?.name ?? 'Low health', detail: 'Open med-bay', urgent: true };
  if (s.deepLife?.activeIllnesses[0])
    return { key: 'health', title: s.deepLife.activeIllnesses[0].name, detail: 'Review treatment', urgent: true };
  if (s.pendingCourtMartial)
    return { key: 'tribunal', title: 'Court-martial summons', detail: 'Review appeal', urgent: true };
  const front = frontPriority(s);
  if (front?.urgent) return { key:'frontlines', ...front };
  const family = housePriority(s);
  if (family?.urgent) return { key: 'bloodlines', ...family };
  const beat = s.livingGalaxy5?.activeBeat;
  if (beat)
    return { key: 'living-galaxy', title: beat.title, detail: beat.planetName, urgent: true };
  if (s.signal?.flight && s.age >= 14)
    return { key: 'signal', title: 'Resume Ghost Signal', detail: s.signal.flight.pilot };
  const discovery = horizonPriority(s);
  if (discovery) return {key:'horizons', ...discovery};
}

export function orderPriorities(s: CharacterState, items: Priority[]) {
  const preferred = resumeFocus(s);
  const lead = items.find(x => x.key === preferred?.key) ?? items[0];
  return lead ? [lead, ...items.filter(x => x.key !== lead.key)] : [];
}
