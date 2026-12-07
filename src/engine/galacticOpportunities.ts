import { makeUniqueChronicleId } from './chronicleIds';
import type {
  CharacterState,
  ChronicleEntry,
  GalacticOpportunity,
  GalacticOpportunityChoice,
  GameCatalog,
} from './types';

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, Math.round(val)));
}

function hashSeed(input: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < input.length; i += 1) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h;
}

interface OpportunityTemplate {
  id: string;
  title: string;
  category: GalacticOpportunity['category'];
  minAge?: number;
  maxAge?: number;
  requiresForce?: boolean;
  regions?: string[];
  prompt: (planetName: string, eraName: string, factionName: string) => string;
  choices: (planetName: string) => [GalacticOpportunityChoice, GalacticOpportunityChoice];
}

const OPPORTUNITY_TEMPLATES: readonly OpportunityTemplate[] = [
  {
    id: 'opp_youth_speeder_scrap',
    title: 'Docking Bay Speeder Salvage',
    category: 'youth',
    minAge: 6,
    maxAge: 17,
    prompt: (planet) =>
      `A freighter mechanic at ${planet}'s main landing bay needs nimble hands to strip a damaged repulsor-sled before customs sweeps the hangar.`,
    choices: (planet) => [
      {
        id: 'repair_cleanly',
        label: 'Study & Tune the Repulsor Coil',
        tag: 'Intellect +3 · +450 cr',
        successText: `You carefully calibrate the repulsor housing on ${planet}, earning praise from the chief mechanic and a crisp 450-credit stipend.`,
        successEffects: { credits: 450, intellect: 3, morale: 4 },
      },
      {
        id: 'haggle_parts',
        label: 'Broker Spare Converters at the Market',
        tag: 'Charisma +3 · +850 cr',
        successText: `You talk a Corellian parts trader on ${planet} into paying top credit for the salvaged converters (+850 cr).`,
        successEffects: { credits: 850, charisma: 3, morale: 3 },
      },
    ],
  },
  {
    id: 'opp_youth_holo_sim',
    title: 'Junior Starfighter Sim Tournament',
    category: 'youth',
    minAge: 8,
    maxAge: 17,
    prompt: (planet) =>
      `Local cadets on ${planet} are running an open-bracket trench-run simulator tournament in the civic recreation dome.`,
    choices: (planet) => [
      {
        id: 'fly_aggressive',
        label: 'Fly Full-Throttle Interceptor Line',
        tag: 'Combat +4 · +400 cr',
        successText: `Your razor-tight barrel rolls clinch first place in the ${planet} bracket, sharpening your combat reflexes.`,
        successEffects: { credits: 400, combat: 4, morale: 5 },
      },
      {
        id: 'lead_wingmates',
        label: 'Coordinate Wingman Comms & Tactics',
        tag: 'Intellect +2 · Charisma +2 · Rep +4',
        successText: `Instructors on ${planet} commend your tactical callouts and mark your dossier for future officer consideration.`,
        successEffects: { intellect: 2, charisma: 2, factionRep: 4, morale: 4 },
      },
    ],
  },
  {
    id: 'opp_force_kyber_whisper',
    title: 'Resonant Kyber Shard Echo',
    category: 'force',
    minAge: 8,
    requiresForce: true,
    prompt: (planet) =>
      `While crossing an old temple district on ${planet}, a subtle hum in the Force draws your awareness toward an unmarked antiquities stall.`,
    choices: (planet) => [
      {
        id: 'meditate_harmony',
        label: 'Attune in Quiet Meditation (Light)',
        tag: 'Force +4 · Light +6 · Morale +5',
        successText: `You center your breath amidst the noise of ${planet}; the crystal resonance clarifies your connection to the Living Force.`,
        successEffects: { forceLevel: 4, forceAlignment: 6, morale: 5, intellect: 1 },
      },
      {
        id: 'channel_passion',
        label: 'Dominate the Shard’s Resonance (Dark)',
        tag: 'Force +5 · Combat +2 · Dark -8',
        successText: `You bend the shard's fierce energy to your will on ${planet}, surging with raw combative focus.`,
        successEffects: { forceLevel: 5, combat: 2, forceAlignment: -8, morale: 2 },
      },
    ],
  },
  {
    id: 'opp_cantina_sabacc_tip',
    title: 'High-Roller Cantina Sabacc Tip',
    category: 'commerce',
    minAge: 18,
    prompt: (planet) =>
      `A nervous freighter captain in a ${planet} cantina offers an unindexed hyperlane route in exchange for covering his 600-credit bar tab.`,
    choices: (planet) => [
      {
        id: 'buy_route',
        label: 'Stake 600 cr for the Hyperlane Charts',
        tag: '600 cr · Check INT 45+ · Up to +3,400 cr',
        costCredits: 600,
        statCheck: { stat: 'intellect', threshold: 45 },
        successText: `The shortcut around ${planet}'s customs buoys is genuine—shipping brokers pay 3,400 cr for the clean astrogation data!`,
        failText: `Half the coordinates are outdated drift vectors. You salvage a modest local map fee (+200 cr) and learn to verify your sources.`,
        successEffects: { credits: 3400, intellect: 2, morale: 5 },
        failEffects: { credits: 200, morale: -2 },
      },
      {
        id: 'turn_in_tip',
        label: 'Report Smuggling Vector to Sector Authorities',
        tag: 'Safe · +1,100 cr · Faction Rep +6',
        successText: `Port officials on ${planet} log the illicit route and wire a clean civic reward (+1,100 cr, +6 Standing).`,
        successEffects: { credits: 1100, factionRep: 6, charisma: 1, morale: 3 },
      },
    ],
  },
  {
    id: 'opp_senate_dossier_leak',
    title: 'Encrypted Subspace Dossier',
    category: 'intrigue',
    minAge: 18,
    prompt: (planet, _era, _faction) =>
      `An anonymous courier slips a ciphered datachip into your sleeve on ${planet} detailing kickbacks inside rival procurement committees.`,
    choices: () => [
      {
        id: 'leverage_quietly',
        label: 'Leverage Quietly for Diplomatic Clout',
        tag: 'Check CHA 50+ · +2,800 cr · Rep +10',
        statCheck: { stat: 'charisma', threshold: 50 },
        successText: `Your calculated backchannel maneuver wins quiet allies across the sector, netting +2,800 cr and +10 Faction Standing.`,
        failText: `A rival aide anticipates the leak; you smooth over the fallout with minimal damage.`,
        successEffects: { credits: 2800, charisma: 3, factionRep: 10, morale: 4 },
        failEffects: { morale: -3, factionRep: -2 },
      },
      {
        id: 'publish_holonet',
        label: 'Broadcast Openly on the Holo-Net',
        tag: 'Safe · Intellect +2 · Light +4 · +950 cr',
        successText: `Public transparency rallies civic reformers across the sector (+950 cr civic honorarium, +4 Light).`,
        successEffects: { credits: 950, intellect: 2, charisma: 2, forceAlignment: 4, morale: 5 },
      },
    ],
  },
  {
    id: 'opp_bounty_puck_intercept',
    title: 'Live Guild Bounty Puck on Local Comms',
    category: 'combat',
    minAge: 18,
    prompt: (planet) =>
      `A fresh 3,200-credit fugitive puck flashes on the ${planet} spaceport bounty terminal—target was spotted two sectors away.`,
    choices: (planet) => [
      {
        id: 'pursue_fugitive',
        label: 'Track & Subdue the Fugitive',
        tag: 'Check CMB 50+ · +3,200 cr · Combat +3',
        statCheck: { stat: 'combat', threshold: 50 },
        successText: `You corner the fugitive in ${planet}'s cargo alleys and collect the full 3,200-credit guild payout cleanly!`,
        failText: `The target slips away after a brief blaster exchange—you take a grazing burn (-6 HP) but learn their tactics.`,
        successEffects: { credits: 3200, combat: 3, morale: 5, factionRep: 4 },
        failEffects: { health: -6, morale: -2 },
      },
      {
        id: 'sell_telemetry',
        label: 'Sell Sensor Sighting to Licensed Hunters',
        tag: 'Safe · +1,050 cr · Intellect +2',
        successText: `A Mandalorian tracker pays 1,050 credits on the spot for your crisp dockside sighting logs.`,
        successEffects: { credits: 1050, intellect: 2, morale: 2 },
      },
    ],
  },
  {
    id: 'opp_medical_convoy_escort',
    title: 'Urgent Bacta Convoy Escort Call',
    category: 'civic',
    minAge: 18,
    prompt: (planet) =>
      `Refugee clinics outside ${planet} urgently need volunteers to guide an unarmed bacta shuttle past pirate listening buoys.`,
    choices: (planet) => [
      {
        id: 'escort_convoy',
        label: 'Guide the Convoy Personally',
        tag: 'Safe · Light +6 · Rep +7 · +1,300 cr',
        successText: `The medical shuttle touches down safely on ${planet}. grateful relief coordinators honor your service (+1,300 cr, +7 Rep).`,
        successEffects: { credits: 1300, factionRep: 7, forceAlignment: 6, morale: 7, health: 2 },
      },
      {
        id: 'optimize_routing',
        label: 'Plot Decoy Transponder Routes',
        tag: 'Intellect +3 · +1,700 cr · Rep +4',
        successText: `Your ghost-beacon array lures raiders light-years off course while the bacta arrives ahead of schedule.`,
        successEffects: { credits: 1700, intellect: 3, factionRep: 4, morale: 4 },
      },
    ],
  },
  {
    id: 'opp_shipyard_prototype_trial',
    title: 'Orbital Drydock Prototype Trial',
    category: 'commerce',
    minAge: 18,
    prompt: (planet) =>
      `Chief engineers above ${planet} are paying hazard bonuses for a live-fire stress test of an experimental ion-drive thruster.`,
    choices: (planet) => [
      {
        id: 'pilot_stress_test',
        label: 'Run the High-G Burn Personally',
        tag: 'Check CMB 45+ · +2,900 cr · Combat +2',
        statCheck: { stat: 'combat', threshold: 45 },
        successText: `You hold the prototype rock-steady through orbital shear above ${planet}, earning a 2,900-credit test-pilot bonus!`,
        failText: `A thruster baffle vents early—you bring the hull back intact, bruised (-5 HP), with a 700-credit safety stipend.`,
        successEffects: { credits: 2900, combat: 2, intellect: 2, morale: 5 },
        failEffects: { credits: 700, health: -5, morale: -2 },
      },
      {
        id: 'audit_telemetry',
        label: 'Analyze Diagnostics From Control Deck',
        tag: 'Safe · Intellect +3 · +1,200 cr',
        successText: `Your telemetry audit catches a hairline plasma leak before ignition, earning a consulting fee (+1,200 cr).`,
        successEffects: { credits: 1200, intellect: 3, morale: 3 },
      },
    ],
  },
  {
    id: 'opp_corporate_trade_arbitrage',
    title: 'Hyperlane Tariff Window Opening',
    category: 'commerce',
    minAge: 18,
    prompt: (planet) =>
      `A brief customs recalibration on ${planet} has created a 12-hour arbitrage spread on refined hypermatter cells.`,
    choices: (planet) => [
      {
        id: 'back_syndicate_lot',
        label: 'Invest 1,200 cr in Bulk Cargo Lot',
        tag: '1,200 cr · Check CHA 45+ · +4,200 cr',
        costCredits: 1200,
        statCheck: { stat: 'charisma', threshold: 45 },
        successText: `Your timing on ${planet}'s exchange is immaculate—the lot clears for 4,200 credits (+3,000 net profit)!`,
        failText: `Tariffs snap back early, returning 800 cr of your stake on liquidation.`,
        successEffects: { credits: 4200, charisma: 2, intellect: 1, morale: 5 },
        failEffects: { credits: 800, morale: -3 },
      },
      {
        id: 'advise_merchants',
        label: 'Broker Fee-Free Introductions for Local Guilds',
        tag: 'Safe · Charisma +3 · +1,100 cr · Rep +5',
        successText: `Merchant guilds on ${planet} reward your reliable counsel with a 1,100-credit retainer and lasting goodwill.`,
        successEffects: { credits: 1100, charisma: 3, factionRep: 5, morale: 4 },
      },
    ],
  },
  {
    id: 'opp_youth_holocard_swap',
    title: 'Back-Alley Foil Holocard Swap',
    category: 'youth',
    minAge: 7,
    maxAge: 17,
    prompt: (planet) =>
      `A slick older kid behind ${planet}'s transit concourse offers to trade a "mint-grade Jedi Master holocard" for 150 cr from your pocket savings.`,
    choices: (planet) => [
      {
        id: 'buy_rare_card',
        label: 'Pay 150 cr for the Rare Foil Card',
        tag: '150 cr · Check INT 40+ · Profit or Lose Extra 120 cr',
        costCredits: 150,
        statCheck: { stat: 'intellect', threshold: 40 },
        successText: `Genuine collector stock! A ${planet} hobbyist buys the card off you by evening for 420 cr (+270 net).`,
        failText: `It's a printed counterfeit—and the hustle cost you another 120 cr in missing belt chips when they bumped you.`,
        successEffects: { credits: 420, intellect: 2, morale: 5 },
        failEffects: { credits: -120, morale: -6 },
      },
      {
        id: 'keep_chips_safe',
        label: 'Pass on the Swap & Walk Home',
        tag: 'Safe · +2 Intellect',
        successText: `You keep your pocket money zipped tight and skip the sketchy alley deal on ${planet}.`,
        successEffects: { intellect: 2, morale: 2 },
      },
    ],
  },
  {
    id: 'opp_youth_pitdroid_parts',
    title: 'Scrapyard Pit-Droid Kit Gamble',
    category: 'youth',
    minAge: 10,
    maxAge: 17,
    prompt: (planet) =>
      `A Jawa trader outside ${planet}'s scrap yard holds up a sealed crate marked "Working Pit-Droid Core" for 200 cr—no peeks inside.`,
    choices: (planet) => [
      {
        id: 'buy_mystery_crate',
        label: 'Pay 200 cr for the Sealed Crate',
        tag: '200 cr · Check INT 42+ · Up to +620 cr or Junk',
        costCredits: 200,
        statCheck: { stat: 'intellect', threshold: 42 },
        successText: `Inside sits an intact DUM-series servo! A ${planet} pit crew buys it for 620 cr.`,
        failText: `Nothing inside except rusted hydro-bolts and a cracked casing. Your 200 cr is gone plus 80 cr disposal fee.`,
        successEffects: { credits: 620, intellect: 2, morale: 5 },
        failEffects: { credits: -80, morale: -5 },
      },
      {
        id: 'sweep_hangar_instead',
        label: 'Help the Mechanic Sweep Instead',
        tag: 'Safe · +180 cr · +1 Combat',
        successText: `You earn an honest 180-credit day wage sweeping ${planet}'s bay deck without risking your stash.`,
        successEffects: { credits: 180, combat: 1, morale: 3 },
      },
    ],
  },
  {
    id: 'opp_adult_hyperlane_margin',
    title: 'Leveraged Tibanna Futures Margin Call',
    category: 'commerce',
    minAge: 18,
    prompt: (planet) =>
      `An offworld commodities desk on ${planet} pitches a high-leverage Bespin tibanna futures tranche requiring 1,800 cr up front.`,
    choices: (planet) => [
      {
        id: 'short_squeeze_bet',
        label: 'Leverage 1,800 cr on Refinery Output',
        tag: '1,800 cr · Check INT 54+ · +5,400 cr or -1,600 cr Margin Hit',
        costCredits: 1800,
        statCheck: { stat: 'intellect', threshold: 54 },
        successText: `Spot prices spike above Cloud City—your contract clears 5,400 cr (+3,600 cr net profit) on ${planet}'s exchange!`,
        failText: `A surprise tariff dump tanks the index! Liquidators seize your stake and bill an extra 1,600 cr margin call.`,
        successEffects: { credits: 5400, intellect: 2, morale: 5 },
        failEffects: { credits: -1600, morale: -9 },
      },
      {
        id: 'decline_leverage',
        label: 'Stick to Conservative Cargo Bills',
        tag: 'Safe · +650 cr Consulting Fee',
        successText: `You pass on the risky margin pitch and write a modest transit forecast for a ${planet} guild (+650 cr).`,
        successEffects: { credits: 650, intellect: 1, morale: 2 },
      },
    ],
  },
  {
    id: 'opp_adult_impound_auction',
    title: 'Port Authority Blind Freighter Locker Auction',
    category: 'commerce',
    minAge: 18,
    prompt: (planet) =>
      `Customs marshals on ${planet} are auctioning a seized Corellian cargo locker sight-unseen with a 1,400 cr reserve bid.`,
    choices: (planet) => [
      {
        id: 'bid_blind_locker',
        label: 'Drop 1,400 cr on the Sealed Locker',
        tag: '1,400 cr · Check CHA 50+ · +4,600 cr or Fines -1,100 cr',
        costCredits: 1400,
        statCheck: { stat: 'charisma', threshold: 50 },
        successText: `Jackpot—crates of pristine tibanna valves inside sell cleanly on ${planet} for 4,600 credits!`,
        failText: `The locker holds leaking coolant drums—port hazmat hits you with a 1,100 cr cleanup surcharge on top of your lost bid!`,
        successEffects: { credits: 4600, charisma: 2, morale: 5 },
        failEffects: { credits: -1100, morale: -7 },
      },
      {
        id: 'pass_on_locker',
        label: 'Verify Port Registry Instead',
        tag: 'Safe · +550 cr Clerk Bounty',
        successText: `You flag a duplicated manifest number for ${planet} customs and pocket a clean 550 cr audit fee.`,
        successEffects: { credits: 550, intellect: 2, morale: 2 },
      },
    ],
  },
];

/**
 * Deterministically selects one tailored Galactic Opportunity for the character's current year.
 * Returns null if the character is deceased, incarcerated, or already resolved this year's opportunity.
 */
export function getYearlyGalacticOpportunity(
  state: CharacterState,
  catalog: GameCatalog
): GalacticOpportunity | null {
  if (!state.alive || state.prison) return null;
  if (state.lastOpportunityYear === state.currentYear) return null;

  const planet = catalog.planets.find((p) => p.id === state.currentPlanetId);
  const era = catalog.eras.find((e) => e.id === state.eraId);
  const faction = catalog.factions.find((f) => f.id === state.factionId);
  const planetName = planet?.name ?? state.homeworld;
  const eraName = state.galacticState?.activeAlternateEra?.name ?? era?.name ?? state.eraId;
  const factionName = faction?.name ?? state.factionId;

  const eligible = OPPORTUNITY_TEMPLATES.filter((tpl) => {
    if (tpl.minAge !== undefined && state.age < tpl.minAge) return false;
    if (tpl.maxAge !== undefined && state.age > tpl.maxAge) return false;
    if (tpl.requiresForce && !state.forceSensitive) return false;
    return true;
  });
  if (eligible.length === 0) return null;

  const seed = hashSeed(`${state.id}:${state.currentYear}:${state.currentPlanetId}:${state.eraId}`);
  const picked = eligible[seed % eligible.length];

  return {
    id: `${picked.id}_${state.currentYear}`,
    title: picked.title,
    category: picked.category,
    locationLabel: `${planetName} · ${eraName}`,
    prompt: picked.prompt(planetName, eraName, factionName),
    choices: picked.choices(planetName),
  };
}

export function resolveGalacticOpportunity(
  state: CharacterState,
  opportunityId: string,
  choiceId: string,
  catalog: GameCatalog,
  rng: () => number = Math.random
): { state: CharacterState; success: boolean; outcome: 'success' | 'fail' | 'blocked'; message: string } {
  if (!state.alive) {
    return { state, success: false, outcome: 'blocked', message: 'Deceased characters cannot take opportunities.' };
  }
  if (state.prison) {
    return { state, success: false, outcome: 'blocked', message: 'Unavailable while incarcerated.' };
  }
  if (state.actionsRemaining <= 0) {
    return { state, success: false, outcome: 'blocked', message: 'No annual actions remaining this year.' };
  }
  const opp = getYearlyGalacticOpportunity(state, catalog);
  if (!opp || opp.id !== opportunityId) {
    return { state, success: false, outcome: 'blocked', message: 'This opportunity is no longer available.' };
  }
  const choice = opp.choices.find((c) => c.id === choiceId);
  if (!choice) {
    return { state, success: false, outcome: 'blocked', message: 'Unknown opportunity choice.' };
  }
  const cost = choice.costCredits ?? 0;
  if (state.credits < cost) {
    return { state, success: false, outcome: 'blocked', message: `Requires ${cost.toLocaleString()} cr.` };
  }

  let passed = true;
  if (choice.statCheck) {
    const rawStat =
      choice.statCheck.stat === 'forceLevel'
        ? state.forceLevel
        : choice.statCheck.stat === 'combat' && state.activeInjury
          ? Math.max(0, state.stats.combat - state.activeInjury.combatPenalty)
          : state.stats[choice.statCheck.stat];
    const chance = clamp(55 + (rawStat - choice.statCheck.threshold) * 1.4, 25, 95);
    passed = rng() * 100 <= chance;
  }

  const fx: Partial<GalacticOpportunityChoice['successEffects']> = passed
    ? choice.successEffects
    : (choice.failEffects ?? {});
  const nextCredits = state.credits - cost + (fx.credits ?? 0);
  const nextHealth = clamp(state.stats.health + (fx.health ?? 0), 1, 100);
  const nextMorale = clamp(state.stats.morale + (fx.morale ?? 0), 0, 100);
  const nextIntellect = clamp(state.stats.intellect + (fx.intellect ?? 0), 0, 100);
  const nextCombat = clamp(state.stats.combat + (fx.combat ?? 0), 0, 100);
  const nextCharisma = clamp(state.stats.charisma + (fx.charisma ?? 0), 0, 100);
  const nextForceLevel = state.forceSensitive
    ? clamp(state.forceLevel + (fx.forceLevel ?? 0), 0, 100)
    : state.forceLevel;
  const nextForceAlignment = clamp(
    state.forceAlignment + (fx.forceAlignment ?? 0),
    -100,
    100
  );
  const nextRep = { ...state.factionRep };
  if (fx.factionRep) {
    nextRep[state.factionId] = clamp((nextRep[state.factionId] ?? 0) + fx.factionRep, -100, 100);
  }

  const narrative = passed ? choice.successText : (choice.failText ?? choice.successText);
  const entry: ChronicleEntry = {
    id: makeUniqueChronicleId('chron_opp', state.currentYear, state.chronicle),
    year: state.currentYear,
    age: state.age,
    type: passed ? 'event' : 'warning',
    title: `${opp.title}: ${choice.label}`,
    body: narrative,
  };

  return {
    success: true,
    outcome: passed ? 'success' : 'fail',
    message: narrative,
    state: {
      ...state,
      credits: nextCredits,
      peakCredits: Math.max(state.peakCredits, nextCredits),
      actionsRemaining: state.actionsRemaining - 1,
      lastOpportunityYear: state.currentYear,
      forceLevel: nextForceLevel,
      forceAlignment: nextForceAlignment,
      factionRep: nextRep,
      stats: {
        ...state.stats,
        health: nextHealth,
        morale: nextMorale,
        intellect: nextIntellect,
        combat: nextCombat,
        charisma: nextCharisma,
      },
      chronicle: [entry, ...state.chronicle].slice(0, 120),
    },
  };
}
