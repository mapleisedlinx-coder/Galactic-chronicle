import type { ShipRoomId, CharacterState as Life, JobData } from './types';

// Shared by the portrait trim, tactical silhouettes, and navigation instruments.
type EraDesign = { light: string; metal: string; shape: 'wing' | 'keel' | 'fork'; weave: number };
export const designs: Record<string, EraDesign> = {
  dawn_of_jedi: { light: '#99e9ca', metal: '#d3aa70', shape: 'wing', weave: 1 },
  great_hyperspace_war: { light: '#fc9776', metal: '#ddbe72', shape: 'keel', weave: 2 },
  mandalorian_wars: { light: '#a4d6eb', metal: '#d47159', shape: 'fork', weave: 3 },
  jedi_civil_war: { light: '#ffbf77', metal: '#bc98ee', shape: 'wing', weave: 2 },
  old_republic: { light: '#8ce0fc', metal: '#f2b852', shape: 'keel', weave: 1 },
  new_sith_wars: { light: '#ff8989', metal: '#bc86b9', shape: 'fork', weave: 1 },
  high_republic: { light: '#ffe2a0', metal: '#eef5ff', shape: 'wing', weave: 3 },
  late_republic: { light: '#d4beff', metal: '#f2cb73', shape: 'keel', weave: 3 },
  clone_wars: { light: '#80d2ff', metal: '#cc6549', shape: 'fork', weave: 2 },
  reign_of_empire: { light: '#a3d0e8', metal: '#d6e0e6', shape: 'keel', weave: 2 },
  age_of_rebellion: { light: '#ffac74', metal: '#c6d2d3', shape: 'fork', weave: 3 },
  new_republic: { light: '#82edeb', metal: '#d7bc86', shape: 'wing', weave: 2 },
  rise_of_first_order: { light: '#ff8b7a', metal: '#e2e4ed', shape: 'keel', weave: 1 },
  new_jedi_order: { light: '#b6ee81', metal: '#c2e6e9', shape: 'wing', weave: 1 },
  legacy_era: { light: '#dab0ff', metal: '#79d2ee', shape: 'fork', weave: 1 },
};
export function designFor(id: string) {
  return designs[id] ?? designs.old_republic;
}
export const deckIndex: Record<ShipRoomId, number> = {
  cockpit: 0,
  holotable: 1,
  engineering: 2,
  medbay: 3,
  quarters: 4,
  cargo_hold: 5,
};
export const deckArt = (id: ShipRoomId) => './art/starlight/deck-' + deckIndex[id] + '.webp';
export const worldArt = (i: number) => './art/starlight/world-' + i + '.webp';

export function eventStill(text: string) {
  const matches: [RegExp, string][] = [
    [/\b(bacta tank|med.bay|medbay|triage|operating room|field hospital)\b/i, deckArt('medbay')],
    [/\b(cockpit|navicomputer|flight deck|pilot.s seat)\b/i, deckArt('cockpit')],
    [/\b(reactor|engineering bay|hyperdrive|engine room)\b/i, deckArt('engineering')],
    [/\b(cargo hold|smuggling compartment|armory|freight bay)\b/i, deckArt('cargo_hold')],
    [/\b(crew lounge|dejarik|holotable|holo.table)\b/i, deckArt('holotable')],
    [/\b(cabin|captain.s quarters|bunk)\b/i, deckArt('quarters')],
    [/\b(foundry|refinery|smelter|lava|forge)\b/i, worldArt(3)],
    [/\b(glacier|frozen outpost|ice shelf|tundra|blizzard)\b/i, worldArt(5)],
    [/\b(overgrown|ancient ruins|jungle temple|jungle shrine)\b/i, worldArt(4)],
    [/\b(bazaar|street market|market stalls?|marketplace)\b/i, worldArt(2)],
    [/\b(waterfall|lake country|palace gardens?|lake retreat)\b/i, worldArt(1)],
    [/\b(skyline|skyscrapers?|city towers?|upper city)\b/i, worldArt(0)],
  ];
  return matches.find(([pattern]) => pattern.test(text))?.[1];
}

// Published charts have no altitude. Give stars reproducible relief without altering route costs.
export function relief(id: string) {
  let h = 2166136261;
  for (const c of id) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return ((h >>> 0) % 73) - 36;
}
export type Camera = { yaw: number; pitch: number; zoom: number };
export const initialCamera: Camera = { yaw: -0.18, pitch: 0.72, zoom: 1 };
export function projection(camera: Camera, width: number, height: number) {
  const a = Math.cos(camera.yaw),
    b = Math.sin(camera.yaw),
    c = Math.cos(camera.pitch),
    d = Math.sin(camera.pitch);
  const scale = Math.min(width / 1000, height / 780) * camera.zoom;
  return (x: number, y: number, z: number) => {
    const across = x * a - y * b,
      away = x * b + y * a;
    const depth = away * d + z * c;
    const k = (scale * 1400) / Math.max(500, 1400 - depth);
    return { x: width * 0.5 + across * k, y: height * 0.48 + (away * c - z * d) * k, k, depth };
  };
}

export function visibleScars(s: Life, age = s.age) {
  return (
    (s.storyEngine?.scars ?? []).filter((x) => x.kind === 'physical_scar' && x.acquiredAge <= age)
      .length +
    (s.lastingScars ?? []).filter((x) => x.healedYear <= s.currentYear - (s.age - age)).length
  );
}
export function playerPortrait(s: Life, age = s.age, job?: JobData) {
  const adult = age >= 18;
  return {
    id: s.id,
    name: s.name,
    gender: s.gender,
    speciesId: s.speciesId,
    droidChassis: s.speciesId==='droid'&&s.serviceObligation?.group==='battle_droid'?'battle' as const:undefined,
    factionId: s.factionId,
    age,
    eraId: s.eraId,
    forceSensitive: s.forceSensitive,
    forceAlignment: s.forceAlignment,
    forceLevel: s.forceLevel,
    currentJobId: adult || age===s.age ? s.currentJobId : null,
    job: adult || age===s.age ? job : undefined,
    jobTitle: adult || age===s.age ? job?.title : undefined,
    currentYear:s.currentYear-(s.age-age),
    incarcerated: Boolean(s.prison),
    rankTier: adult || age===s.age ? job?.rankTier : undefined,
    highestRankTier: adult ? s.highestRankTier : undefined,
    alive: s.alive,
    hasActiveInjury: age === s.age && !!s.activeInjury,
    battleScarsCount: visibleScars(s, age),
    cyberneticCount: adult && s.loadout?.equippedBySlot?.cyber_implant ? 1 : 0,
    wardrobeStyleId: adult ? s.deepLife?.equippedWardrobeId : undefined,
    showScarsOnPortrait: s.deepLife?.showScarsOnPortrait,
    beskarPlateHex: s.beskarArmorForge?.plateHex,
    beskarAccentHex: s.beskarArmorForge?.accentHex,
  };
}
export function districtArt(name: string) {
  if (/ruins/i.test(name)) return worldArt(4);
  if (/bazaar/i.test(name)) return worldArt(2);
  if (/shipyard/i.test(name)) return './art/hangar.webp';
  if (/smuggler/i.test(name)) return deckArt('cargo_hold');
  if (/med-lab/i.test(name)) return deckArt('medbay');
  if (/observatory/i.test(name)) return worldArt(5);
  if (/citadel/i.test(name)) return worldArt(1);
  if (/garrison/i.test(name)) return './art/storm.webp';
  return worldArt(0);
}
