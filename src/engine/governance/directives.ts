import {historicalAppointment,historicalApexGate,historicalThroneCost,governingAppointment,governingContestedSiteIds} from './historicalAuthority';
import {foundingSiteIds} from './divergenceImpact';
import { AGE_GATES, isAgeInRange } from '../ageAndRoleGates';
import { prependChronicle } from '../chronicle/entries';
import { clampInteger as clamp } from '../limits';
import {
  applyRepealShockAndCooldown,
  buildAvailableDecreeDoctrines,
  buildDoctrineCabinetSummary,
} from '../doctrineChamber';
import { spendActionPoint } from '../actionPoints';
import type {
  CareerAuthorityTrack,
  CharacterState,
  DecreeDoctrineOption,
  DoctrineCabinetSummary,
  GalacticDirectiveOption,GalacticDirectiveExecutionOptions,
  GameCatalog,
  ProceduralDivergenceScenario,
} from '../types';
import { getTierAuthorityProfile,classifyCareerAuthorityTrack } from './authority';
import { quoteSovereignPublicExpense } from '../sovereignScenario/treasury';
import { lifeDecisionBusy } from '../lifeAvailability';
import { findJobInStateOrCatalog } from './registry';
import { ensureGalacticTimelineState, getEffectivePlanetController } from './timeline';
import { CANON_LEGENDS_DIVERGENCE_MATRICES } from './scenarios';

interface TrackDirectiveTemplate {
  fieldTitle: string;
  fieldSub: string;
  fieldLore: string;
  specialTitle: string;
  specialSub: string;
  specialLore: string;
  planetTitle: string;
  planetSub: string;
  planetLore: string;
  academyTitle: string;
  academySub: string;
  academyLore: string;
  sectorTitle: string;
  sectorSub: string;
  sectorLore: string;
  annexTitle: string;
  annexSub: string;
  annexLore: string;
  sabotageTitle: string;
  sabotageSub: string;
  sabotageLore: string;
  decreeTitle: string;
  decreeSub: string;
  decreeLore: string;
  theaterTitle: string;
  theaterSub: string;
  theaterLore: string;
  purgeTitle: string;
  purgeSub: string;
  purgeLore: string;
  superprojectTitle: string;
  superprojectSub: string;
  superprojectLore: string;
  superprojectItemName: string;
  divergeTitle: string;
  divergeSub: string;
  divergeLore: string;
  primaryStat: 'intellect' | 'combat' | 'charisma' | 'forceLevel';
}

export const TRACK_DIRECTIVE_TEMPLATES: Record<CareerAuthorityTrack, TrackDirectiveTemplate> = {
  political: {
    fieldTitle: 'Sub-Sector Constituent Dispatch',
    fieldSub: 'Draft routine committee briefs and local precinct petitions (Minimal Galactic Impact).',
    fieldLore: 'Canon/Legends: Coruscant Municipal & Sub-Sector Parliamentary Protocol',
    specialTitle: 'Dispatch Diplomatic Envoy & Backchannel Caucus',
    specialSub: 'Broker off-record committee accords to build Promotion Merit and regional goodwill.',
    specialLore: 'Canon/Legends: Chandrilan & Alderaanian Diplomatic Corps Protocol',
    planetTitle: 'Enact Planetary Trade & Tariff Charter',
    planetSub: 'Levy customs duties and fund orbital starport expansion on your current world.',
    planetLore: 'Canon/Legends: Galactic Senate Commerce & Free Trade Zone Acts',
    academyTitle: 'Charter Planetary Institute of Statecraft & Law',
    academySub: 'Endow a sovereign diplomatic academy granting permanent annual stipend & Charisma/Intellect growth.',
    academyLore: 'Legends: University of Coruscant & Judicial Academy Endowment',
    sectorTitle: 'Issue Sector Defense & Taxation Mandate',
    sectorSub: 'Mobilize sector judiciary task forces and realign regional senate delegations.',
    sectorLore: 'Legends: Sector Governance & Judicial Department Mobilization Edict',
    annexTitle: 'Diplomatic Plebiscite & System Annexation',
    annexSub: 'Flip planetary sovereignty to your faction via emergency senate charter and garrison backing.',
    annexLore: 'Canon/Legends: Ruusan Reformation Sector Realignment Clauses',
    sabotageTitle: 'Orchestrate Rival Coalition Whistleblower Scandal',
    sabotageSub: 'Leak classified financial ledgers to cripple rival faction hegemony and seize illicit campaign funds.',
    sabotageLore: 'Canon/Legends: Senate Bureau of Intelligence & Bothan Spynet Dossier Drop',
    decreeTitle: 'Proclaim Supreme Chancellery Galactic Decree',
    decreeSub: 'Enact galaxy-wide constitutional law reshaping faction hegemony, salaries, and military authority.',
    decreeLore: 'Canon/Legends: Reflex Amendment & Supreme Executive Emergency Powers',
    theaterTitle: 'Grand Coalition Hyperlane Accord',
    theaterSub: 'Bring up to 3 contested star systems along the Hydian Way & Perlemian Route under your banner.',
    theaterLore: 'Legends: Corellian Treaty & Perlemian Trade Route Concordat',
    purgeTitle: 'Convene Grand Tribunal & Cabinet Purge',
    purgeSub: 'Expel corrupt oligarchs, erase political scandal risk, and consolidate supreme chamber loyalty.',
    purgeLore: 'Canon/Legends: Senate Bureau of Intelligence Anti-Corruption Purge',
    superprojectTitle: 'Commission Sovereign Mega-Project: Starlight & Core Citadel',
    superprojectSub: 'Construct a galaxy-spanning orbital relay and senate bastion yielding massive hegemony and +12,000 cr/yr tribute.',
    superprojectLore: 'Canon/Legends: Starlight Beacon, 500 Republica & Centerpoint Station Engineering',
    superprojectItemName: 'Sovereign Charter of the Grand Galactic Relay Citadel',
    divergeTitle: 'Rewrite Galactic Constitution — Forge Alternate Era',
    divergeSub: 'Break from predetermined history and inaugurate a new Canon/Legends galactic order under your rule.',
    divergeLore: 'Canon/Legends Divergence: Ruusan Restoration / Galactic Federation Triumvirate',
    primaryStat: 'charisma',
  },
  military: {
    fieldTitle: 'Squad Perimeter Patrol & Recon',
    fieldSub: 'Lead a local garrison patrol sweep; sharpens combat readiness with minimal galactic ripple.',
    fieldLore: 'Canon/Legends: Standard Infantry & Starfighter Flight Manual',
    specialTitle: 'Lead Joint Taskforce Reconnaissance Strike',
    specialSub: 'Execute a high-value tactical raid to earn Promotion Merit and field commendations.',
    specialLore: 'Canon/Legends: Republic Commando & SpecForce Pathfinder Doctrine',
    planetTitle: 'Fortify Planetary Shield & Orbital Garrison',
    planetSub: 'Deploy orbital defense platforms and heavy walker battalions across the current world.',
    planetLore: 'Canon/Legends: Kuat Drive Yards Planetary Defense Grid Doctrine',
    academyTitle: 'Establish Planetary War College & Fleet Proving Ground',
    academySub: 'Found an officer academy granting permanent annual war-chest stipend and Combat/Intellect bonuses.',
    academyLore: 'Canon/Legends: Anaxes War College, Carida & Prefsbelt IV Fleet Academies',
    sectorTitle: 'Mobilize Sector Armada & Hyperlane Blockade',
    sectorSub: 'Lock down regional hyperspace beacons and interdict rival supply convoys.',
    sectorLore: 'Legends: Anaxes War College Sector Battle Group Doctrine',
    annexTitle: 'Spearhead Planetary Invasion & Liberation',
    annexSub: 'Launch a combined-arms orbital drop to seize control of a contested planet for your faction.',
    annexLore: 'Canon/Legends: Outer Rim Sieges & Orbital Drop Shock Doctrine',
    sabotageTitle: 'Authorize Deep-Core Shipyard Sabotage & SpecOps Raid',
    sabotageSub: 'Strike rival drydocks and command relays, slashing rival faction power by -15% and seizing war materiel.',
    sabotageLore: 'Canon/Legends: Operation Strike Fear & Katana Fleet Boarding Actions',
    decreeTitle: 'Enact Supreme High Command War Doctrine',
    decreeSub: 'Implement a galaxy-wide fleet & army reorganization under your supreme generalship.',
    decreeLore: 'Canon/Legends: Grand Admiral Thrawn & Tarkin Strategic Armada Directives',
    theaterTitle: 'Launch Grand Theater Hyperlane Offensive',
    theaterSub: 'Blitz up to 3 rival-held star systems in a coordinated dreadnought and ground campaign.',
    theaterLore: 'Legends: Operation Domino, Ciutric Offensive & Hydian Way Blitz',
    purgeTitle: 'Court-Martial Incompetent Brass & Reorganize Staff',
    purgeSub: 'Replace political appointees with battle-tested veterans, clearing heat and boosting command morale.',
    purgeLore: 'Canon/Legends: Anaxes High Command Staff Overhaul',
    superprojectTitle: 'Commission Sovereign Super-Dreadnought & Orbital Shipyard',
    superprojectSub: 'Construct an Executor/Eclipse-class flagship and automated fleet foundry (+22% Hegemony, +14,000 cr/yr).',
    superprojectLore: 'Canon/Legends: Executor Super Star Destroyer, Viscount Star Defender & Bilbringi Yards',
    superprojectItemName: 'Supreme Flagship Bridge Key of the Sovereign Dreadnought Armada',
    divergeTitle: 'Seize Galactic Destiny — Forge Alternate Military Era',
    divergeSub: 'Defy predetermined history via supreme military intervention and establish a new galactic regime.',
    divergeLore: 'Canon/Legends Divergence: Thrawn Ascendancy / Neo-Crusader Imperium / Sovereign Vanguard',
    primaryStat: 'combat',
  },
  force: {
    fieldTitle: 'Sanctum Meditation & Local Watch',
    fieldSub: 'Assist local seekers and calm minor disturbances in the Force (Minimal Galactic Impact).',
    fieldLore: 'Canon/Legends: Path of the Initiate & Tythonian Meditation',
    specialTitle: 'Undertake Vergence Seeker & Holocron Recovery Mission',
    specialSub: 'Retrieve ancient kyber relics from frontier ruins to earn Council Promotion Merit.',
    specialLore: 'Canon/Legends: Jedi Seeker & Sith Arcane Inquisitorius Expeditions',
    planetTitle: 'Consecrate Planetary Force Enclave & Praxeum',
    planetSub: 'Establish a training sanctum and kyber resonance ward on the current planet.',
    planetLore: 'Legends: Ossus, Dantooine & Dromund Kaas Enclave Charters',
    academyTitle: 'Found Great Force Praxeum & Holocron Vault',
    academySub: 'Build an enduring planetary temple granting permanent annual tribute and Force/Intellect mastery.',
    academyLore: 'Legends: Luke Skywalker’s Yavin 4 Praxeum, Tython Temple & Korriban Academy',
    sectorTitle: 'Dispatch Sector Watchmen & Holocron Crusade',
    sectorSub: 'Project Force authority across an entire sector to counter rival adepts and corruption.',
    sectorLore: 'Legends: Jedi Watchman System & Sith Sector Overseer Mandate',
    annexTitle: 'Claim Planetary Force Nexus & Flip Allegiance',
    annexSub: 'Channel the planet’s Force vergence to realign its ruling council with your Order.',
    annexLore: 'Canon/Legends: Vergence Consecration of Ilum, Korriban, Tython & Lothal',
    sabotageTitle: 'Shatter Rival Order Sanctum & Sever Battle Meditation',
    sabotageSub: 'Project a psychic shockwave into rival strongholds, crippling enemy faction power by -15%.',
    sabotageLore: 'Legends: Wall of Light & Sith Sorcery Mind-Siege of Ossus/Dromund Kaas',
    decreeTitle: 'Proclaim Grand Conclave Edict of the Force',
    decreeSub: 'Bind the galaxy’s Force traditions under a supreme doctrinal edict from the High Council.',
    decreeLore: 'Canon/Legends: Conclave of Katarr, Ruusan Concordat & Citadel of Dromund Kaas',
    theaterTitle: 'Ignite Great Galactic Crusade / Illumination Wave',
    theaterSub: 'Sweep up to 3 contested star systems into your Order’s sphere through battle meditation.',
    theaterLore: 'Legends: Bastila Shan & Nomi Sunrider Battle Meditation Campaigns',
    purgeTitle: 'Purify the High Council & Expel Heretics',
    purgeSub: 'Root out schismatics and shadow infiltrators, restoring absolute doctrinal unity.',
    purgeLore: 'Canon/Legends: First Schism, Covenant Audit & Dark Council Kaggath',
    superprojectTitle: 'Awaken Ancient Force Super-Nexus: Star Forge / Kyber Spire',
    superprojectSub: 'Harness a pre-Republic Rakatan/Celestial vergence engine (+22% Hegemony, +13,500 cr/yr tribute).',
    superprojectLore: 'Legends/Canon: Rakatan Star Forge of Lehon, Valley of the Jedi & Mortis Monolith',
    superprojectItemName: 'Celestial Holocron Crown of the Grand Force Vergence',
    divergeTitle: 'Reshape the Living Force — Forge Alternate Era',
    divergeSub: 'Shatter predetermined destiny at the galaxy’s nexus and birth an alternate Force-ruled timeline.',
    divergeLore: 'Canon/Legends Divergence: World Between Worlds / Je’daii Balance / Reborn Sith Imperium',
    primaryStat: 'forceLevel',
  },
  underworld: {
    fieldTitle: 'Street Corner Shakedown & Courier Drop',
    fieldSub: 'Run local protection rackets and dockside dead-drops (Minimal Galactic Impact).',
    fieldLore: 'Canon/Legends: Nar Shaddaa Promenade Street Code',
    specialTitle: 'Execute High-Stakes Smuggling Run & Syndicate Fix',
    specialSub: 'Move contraband past customs blockades to earn Kajidic Promotion Merit and credits.',
    specialLore: 'Canon/Legends: Kessel Run & Ord Mantell Bounty Contract Protocol',
    planetTitle: 'Establish Planetary Shadowport & Spice Monopoly',
    planetSub: 'Buy off planetary customs officials and corner the local black-market hyperlane.',
    planetLore: 'Legends: Booster Terrik’s Errant Venture & Smugglers’ Alliance',
    academyTitle: 'Open Orbital Casino-Fortress & Guild Training Ring',
    academySub: 'Establish a permanent syndicate shadowport generating annual skim tribute and combat/charisma edge.',
    academyLore: 'Canon/Legends: Canto Bight High-Table, Point Nadir & The Wheel',
    sectorTitle: 'Enforce Sector Syndicate Tariff & Bounty Lockdown',
    sectorSub: 'Levy protection tributes on every merchant convoy transiting the sector.',
    sectorLore: 'Canon/Legends: Hutt Kajidic & Black Sun Vigo Sector Partition',
    annexTitle: 'Hostile Syndicate Takeover of Planetary Government',
    annexSub: 'Install puppet magistrates and cartel enforcers to flip the planet to your syndicate.',
    annexLore: 'Canon/Legends: Shadow Collective Takeover of Mandalore & Tatooine',
    sabotageTitle: 'Raid Rival Treasury Vaults & Hijack Spice Convoys',
    sabotageSub: 'Plunder rival faction reserves, slashing enemy hegemony by -15% and seizing massive booty.',
    sabotageLore: 'Legends: Tyber Zann’s Eclipse Vault Heist & Black Sun Slicing Blitz',
    decreeTitle: 'Convene Grand Kajidic & Crimson Syndicate Pact',
    decreeSub: 'Unite the galaxy’s underworld cartels under your supreme criminal sovereignty.',
    decreeLore: 'Canon/Legends: Treaty of Vontor, Crimson Dawn Auction & Tyber Zann Consortium',
    theaterTitle: 'Kessel-to-Corellia Smuggling Corridor Blitz',
    theaterSub: 'Seize underworld and political control of up to 3 lucrative star systems along the Spice Triangle.',
    theaterLore: 'Legends: The Triellus Trade Route & Kessel Run Cartel Hegemony',
    purgeTitle: 'Eliminate Rival Vigos & Scrub Galactic Warrants',
    purgeSub: 'Purge turncoats, wipe sector bounty registries, and reset Galactic Heat & Scandal Risk.',
    purgeLore: 'Legends: Prince Xizor & Maul’s Shadow Collective Purge',
    superprojectTitle: 'Commission Sovereign Shadow-Dreadnought & Nar Shaddaa Citadel',
    superprojectSub: 'Acquire a capital-grade syndicate flagship and orbital pleasure-station (+22% Hegemony, +15,000 cr/yr).',
    superprojectLore: 'Legends: Prince Xizor’s Skyhook, Errant Venture & Zann’s Merciless Dreadnought',
    superprojectItemName: 'Sovereign Kajidic Signet of the Nar Shaddaa Orbital Skyhook',
    divergeTitle: 'Crown the Underworld Corporatocracy — Forge Alternate Era',
    divergeSub: 'Buy out galactic war debts and overthrow Core governments to inaugurate a Syndicate Era.',
    divergeLore: 'Canon/Legends Divergence: Nar Shaddaa Shadow Hegemony / Hutt-Crimson Imperium',
    primaryStat: 'charisma',
  },
  corporate_science: {
    fieldTitle: 'Local Workshop Calibration & Ledger Audit',
    fieldSub: 'Complete standard technical shifts and local guild contracts (Minimal Galactic Impact).',
    fieldLore: 'Canon/Legends: Corellian Engineering Guild Apprentice Standards',
    specialTitle: 'Lead Prototype Hyperdrive Trial & Patent Audit',
    specialSub: 'Deliver breakthrough telemetry for the directorate to earn fast-track Promotion Merit.',
    specialLore: 'Canon/Legends: San Tekka & Sienar Fleet Systems R&D Division',
    planetTitle: 'Charter Planetary Foundry & Bacta Research Hub',
    planetSub: 'Expand orbital drydocks and kolto/bacta refineries on your current world.',
    planetLore: 'Canon/Legends: Kuat Drive Yards, Czerka Corp & Thyferra Zaltin Cartel',
    academyTitle: 'Endow Planetary Technocratic Polytechnic & Shipyard Guild',
    academySub: 'Build an advanced research complex paying permanent annual patent royalties and Intellect growth.',
    academyLore: 'Legends: Lorrdian Polytechnic, Fondor Guild & Verpine Roche Hive Foundries',
    sectorTitle: 'Automate Sector Hyperlane Logistics & Patents',
    sectorSub: 'Deploy droid foundries and hyperspace relay arrays across the sector.',
    sectorLore: 'Canon/Legends: San Tekka Hyperspace Prospecting & Techno Union Charter',
    annexTitle: 'Corporate Buyout of Planetary Administration',
    annexSub: 'Acquire the planet’s sovereign debt and place its starports under your faction’s charter.',
    annexLore: 'Legends: Corporate Sector Authority (CSA) & InterGalactic Banking Clan Foreclosure',
    sabotageTitle: 'Execute Hostile Market Cornering & Cyber-Slicing Blackout',
    sabotageSub: 'Freeze rival faction banking reserves and sabotage supply chains (-15% Rival Hegemony).',
    sabotageLore: 'Legends: Muunilinst InterGalactic Banking Clan Sovereign Foreclosure',
    decreeTitle: 'Enact Galactic Technocratic & Commerce Concordat',
    decreeSub: 'Standardize hyperdrive beacons, banking reserves, and shipyard quotas across the galaxy.',
    decreeLore: 'Canon/Legends: Amaxine Station Relay Grid & Corellian Engineering Monopoly',
    theaterTitle: 'Acquire Multi-System Shipyard & Mining Belt',
    theaterSub: 'Bring up to 3 industrial star systems under your faction’s economic and political banner.',
    theaterLore: 'Legends: Fondor, Kuat & Mon Cala Industrial Triumvirate',
    purgeTitle: 'Restructure Board Directorate & Clear Audits',
    purgeSub: 'Dismiss corrupt auditors, scrub regulatory heat, and surge market dividends.',
    purgeLore: 'Legends: Muunilinst Banking Clan Sovereign Audit',
    superprojectTitle: 'Commission Automated Star-Foundry & Deep-Core Dyson Array',
    superprojectSub: 'Construct an orbital ring-shipyard and quantum banking vault (+22% Hegemony, +15,000 cr/yr).',
    superprojectLore: 'Canon/Legends: Kuat Orbital Ring, Centerpoint Station & Star Forge Automation',
    superprojectItemName: 'Grand Directorate Master Key of the Orbital Ring Foundry',
    divergeTitle: 'Inaugurate the Technocratic Golden Age — Forge Alternate Era',
    divergeSub: 'Supersede warring empires with a galaxy-spanning Corporate & Scientific Commonwealth.',
    divergeLore: 'Canon/Legends Divergence: StarForge Industrial Renaissance / Corporate Commonwealth',
    primaryStat: 'intellect',
  },
};

/** Only the exact active, faction-connected contested sites can be selected. */
export function selectTargetPlanetForAnnexation(state:CharacterState,catalog:GameCatalog,preferredPlanetId?:string):{planetId:string;planetName:string}|undefined{
 const ids=governingContestedSiteIds(state,catalog),id=preferredPlanetId??ids[0];
 const p=id&&ids.includes(id)&&catalog.planets.find(p=>p.id===id);
 return p?{planetId:p.id,planetName:p.name}:undefined;
}
export const publicDirective=(id:GalacticDirectiveOption['id'])=>!['field_operation','special_assignment','preserve_faction_regime','diverge_timeline'].includes(id);
export function getDirectivePublicExpenseSignature(s:CharacterState,c:GameCatalog,id:GalacticDirectiveOption['id'],options?:GalacticDirectiveExecutionOptions):string|undefined{
 if(!publicDirective(id))return;
 const doc=id==='supreme_decree'?options?.doctrineId??getAvailableDecreeDoctrines(s,c).find(x=>x.unlocked)?.id:undefined;
 if(id==='supreme_decree'&&!doc)return;
 const q=quoteSovereignPublicExpense(s,c,'directive:'+id+(doc?':'+doc:''));if(!q?.eligible)return;
 const targets=id==='annex_planet'?[selectTargetPlanetForAnnexation(s,c,options?.targetPlanetId)?.planetId]:id==='theater_offensive'?governingContestedSiteIds(s,c).slice(0,3):[];
 if(targets.some(x=>!x)||id==='theater_offensive'&&!targets.length)return;
 return JSON.stringify([q.owner,q.route,q.year,q.office,q.siteId,q.sourceId,q.signature,targets,options?.replaceDecreeId??null,s.actionsRemaining,s.annualApLedger?.actionUsage?.['directive:'+id]??0]);
}

/** Direct scenario office has a distinct lawful governance rank; do not grant
 * ordinary career privileges, historical progress or unlimited galaxy impact. */
export function getDirectiveAuthorityProfile(state:CharacterState,catalog:GameCatalog){
 const p=getTierAuthorityProfile(state,catalog),a=governingAppointment(state,catalog);
 return a?.source==='scenario'?{...p,...classifyCareerAuthorityTrack(a.job),rankTier:a.tier,effectiveAuthorityTier:a.tier,maxTrackTier:a.tier,isTrackApex:false,impactPct:0,scopeLabel:'Documented governing seat',tierDescription:'Actual constitutional appointment; no inherited earned rank.'}:p;
}

/**
 * Returns 4-6 selectable era- and faction-tailored Supreme Decree Doctrines
 * with strict eligibility gates, asymmetric trade-offs, and ratification odds.
 */
export function getAvailableDecreeDoctrines(
  state: CharacterState,
  catalog: GameCatalog
): DecreeDoctrineOption[] {
  const job = findJobInStateOrCatalog(state, catalog, state.currentJobId);
  const baseSal = job?.salary ?? 12000;
  const profile = getDirectiveAuthorityProfile(state, catalog);
  const gState = ensureGalacticTimelineState(state, catalog);
  const options = buildAvailableDecreeDoctrines(
    state,
    catalog,
    gState,
    profile.effectiveAuthorityTier,
    baseSal
  );
  return options.map(o=>{
  const a=governingAppointment(state,catalog),expense=quoteSovereignPublicExpense(state,catalog,'directive:supreme_decree:'+o.id),ap=spendActionPoint(state,'directive:supreme_decree');
  const reason=state.age<AGE_GATES.SENATE_FLOOR_POLITICS?`Requires Age ${AGE_GATES.SENATE_FLOOR_POLITICS}+`:!a?'Verified local governing appointment required.':lifeDecisionBusy(state)?'Resolve the pending decision first.':!ap.allowed?ap.message:!expense?.eligible?expense?.reason??'No verified public budget.':undefined;
  return {...o,unlocked:o.unlocked&&!reason,lockReasons:reason?[reason,...o.lockReasons]:o.lockReasons};
 });
}

/**
 * Computes the player's Sovereign Doctrine Cabinet summary:
 * active doctrine slots vs. cap, institutional charters, cooldown, Regime Scrutiny,
 * synergies/frictions, and signed annual fiscal & political impacts.
 */
export function getDoctrineCabinetSummary(
  state: CharacterState,
  catalog: GameCatalog
): DoctrineCabinetSummary {
  const profile = getDirectiveAuthorityProfile(state, catalog);
  const gState = ensureGalacticTimelineState(state, catalog);
  return buildDoctrineCabinetSummary(state, gState, profile.effectiveAuthorityTier);
}

/**
 * Voluntarily repeals an active Doctrine from the Sovereign Cabinet, freeing its slot
 * at the cost of Repeal Shock (-5 Stability, -5 Standing, -6 Morale) and a 2-year Constitutional Cooldown.
 */
export function repealGalacticDecree(
  state: CharacterState,
  decreeId: string,
  catalog: GameCatalog
): { state: CharacterState; success: boolean; message: string } {
  if (state.age < AGE_GATES.SENATE_FLOOR_POLITICS) return {state, success:false, message:`Requires Age ${AGE_GATES.SENATE_FLOOR_POLITICS}+ to repeal decrees.`};
  if (!state.alive) {
    return { state, success: false, message: 'Deceased characters cannot repeal decrees.' };
  }
  if (state.prison) {
    return { state, success: false, message: 'Cannot convene the Doctrine Cabinet while incarcerated.' };
  }
  if (state.pendingTransitionId || state.pendingEventId || state.pendingCareerMilestoneId) {
    return { state, success: false, message: 'Resolve the active galactic event first.' };
  }
  const apRep = spendActionPoint(state, `doctrine:repeal:${decreeId}`);
  if (!apRep.allowed) {
    return { state, success: false, message: apRep.message };
  }

  const gState = ensureGalacticTimelineState(state, catalog);
  const appointment=governingAppointment(state,catalog),record=gState.activeGalacticDecrees.find(d=>d.id===decreeId);
  if(!appointment||appointment.tier<7||!record||record.factionId!==appointment.polity||record.publicMandate&&record.publicMandate.siteId!==appointment.siteId) return {state,success:false,message:'No current lawful cabinet jurisdiction for that doctrine.'};
  const currentFaction = catalog.factions.find((f) => f.id === state.factionId);
  const facShort = currentFaction?.shortName ?? state.factionId;
  const repealRes = applyRepealShockAndCooldown(state, gState, decreeId, facShort);
  if (!repealRes) {
    return {
      state,
      success: false,
      message: 'Only active Sovereign Doctrines can be repealed from Cabinet slots.',
    };
  }

  return {
    success: true,
    message: `Repealed "${repealRes.removed.title}". Slot freed (-5 Stability, -5 Standing, 2-yr cooldown).`,
    state: {
      ...apRep.state,
      factionRep: repealRes.nextRep,
      stats: {
        ...apRep.state.stats,
        morale: Math.min(apRep.state.stats.morale, repealRes.nextMorale),
      },
      galacticState: {
        ...gState,
        galacticStability: repealRes.nextStability,
        activeGalacticDecrees: repealRes.nextDecrees,
        decreeCooldownUntilYear: repealRes.cooldownUntilYear,
      },
      chronicle: prependChronicle(repealRes.logEntry, state.chronicle),
    },
  };
}

/**
 * Returns 4 selectable Canon & Legends Alternate Timeline Divergence Scenarios so players at Tier 7+
 * can actively choose WHAT kind of alternate galactic history to forge when breaking predetermined eras.
 */
export function getAvailableDivergenceScenarios(
  state: CharacterState,
  catalog: GameCatalog
): ProceduralDivergenceScenario[] {
  const profile = getTierAuthorityProfile(state, catalog);
  const currentFaction = catalog.factions.find((f) => f.id === state.factionId);
  const facShort = currentFaction?.shortName ?? state.factionId;

  // Curated matches for this faction/era plus universal Canon/Legends archetypes
  const matchedCurated = CANON_LEGENDS_DIVERGENCE_MATRICES.filter(
    (m) => m.factions.includes(state.factionId) || m.eraIds.includes(state.eraId)
  );

  const scenarios: ProceduralDivergenceScenario[] = [];
  for (const m of matchedCurated.slice(0, 3)) {
    scenarios.push({
      id: m.id,
      name: m.name,
      shortName: m.shortName,
      loreTradition: m.loreTradition,
      crisisVector: m.crisisVector,
      summary: m.summaryTemplate
        .replace('{name}', state.name)
        .replace('{title}', findJobInStateOrCatalog(state, catalog, state.currentJobId)?.title ?? 'Supreme Leader'),
      salaryMultiplier: m.salaryMultiplier,
      livingCostModifier: m.livingCostModifier,
      wartimeIntensity: m.wartimeIntensity,
      hegemonyBonus: 26,
    });
  }

  // Always offer bespoke procedural archetypes so the player has at least 4 distinct strategic futures
  const proceduralBlueprints: ProceduralDivergenceScenario[] = [
    {
      id: `proc_scen_golden_${state.factionId}`,
      name: `The Illuminated ${facShort} Golden Concordat`,
      shortName: `${facShort} Concordat`,
      loreTradition: `Canon & Legends Synthesis — Ruusan-Bastion Constitutional Golden Age (${profile.trackTitle})`,
      crisisVector: 'Grysk & Yuuzhan Vong Extragalactic Scout Vanguard',
      summary: `Under ${state.name}'s supreme charter, ${facShort} unites Core and Rim systems into a prosperous constitutional concordat, lowering living costs while fortifying the outer hyperlanes.`,
      salaryMultiplier: 1.42,
      livingCostModifier: 0.88,
      wartimeIntensity: 'peacetime_golden_age',
      hegemonyBonus: 25,
    },
    {
      id: `proc_scen_imperium_${state.factionId}`,
      name: `The Sovereign ${facShort} Strategic Imperium`,
      shortName: `${facShort} Imperium`,
      loreTradition: 'Canon & Legends Synthesis — Thrawn-Mandalorian Martial Armada Hegemony',
      crisisVector: 'Rakatan Star Forge & Deep Core Dreadnought Coalition',
      summary: `${state.name} reorganizes the galaxy into a fortified martial imperium led by ${facShort} dreadnought battle groups, crushing rival warlords and maximizing command salaries.`,
      salaryMultiplier: 1.52,
      livingCostModifier: 0.96,
      wartimeIntensity: 'total_galactic_war',
      hegemonyBonus: 30,
    },
    {
      id: `proc_scen_techno_${state.factionId}`,
      name: `The ${facShort} StarForge & Hyperlane Commonwealth`,
      shortName: `${facShort} Commonwealth`,
      loreTradition: 'Canon & Legends Synthesis — Corellian-Kuat-Muunilinst Technocratic Directorate',
      crisisVector: 'Centerpoint Station Singularity & Droid Gotra Uprising',
      summary: `${state.name} harnesses ancient hypergates and automated orbital ring-foundries to inaugurate a wealthy technocratic commonwealth across a thousand worlds.`,
      salaryMultiplier: 1.55,
      livingCostModifier: 0.92,
      wartimeIntensity: 'cold_war_standoff',
      hegemonyBonus: 28,
    },
  ];

  for (const pb of proceduralBlueprints) {
    if (scenarios.length >= 6) break;
    if (!scenarios.some((s) => s.id === pb.id)) {
      scenarios.push(pb);
    }
  }

  return scenarios;
}

/**
 * Generates the 12 tier-scaled Galactic Command & Sovereignty Directives for the character's
 * current role, demonstrating clearly how lower tiers have tiny local impact while higher tiers
 * unlock planetary academies, covert sabotage, planetary annexation, supreme decrees,
 * multi-system theater offensives, sovereign superprojects, and timeline divergence.
 */
export function getGalacticDirectivesForCharacter(
  state: CharacterState,
  catalog: GameCatalog
): GalacticDirectiveOption[] {
  const profile = getDirectiveAuthorityProfile(state, catalog);
  const tpl = TRACK_DIRECTIVE_TEMPLATES[profile.trackCategory];
  const job = findJobInStateOrCatalog(state, catalog, state.currentJobId);
  const currentFaction = catalog.factions.find((f) => f.id === state.factionId);
  const facShort = currentFaction?.shortName ?? state.factionId;
  const salaryBase = job?.salary ?? 1500;
  const effTier = profile.effectiveAuthorityTier;
  const rawTier = profile.rankTier;
  const targetPlanet = selectTargetPlanetForAnnexation(state, catalog);
  const isPreservedPendingThrone = Boolean(
    state.galacticState?.timelineMode === 'divergent' &&
    state.galacticState?.activeAlternateEra &&
    state.galacticState.activeAlternateEra.sovereignClaimed === false
  );
  const isActiveSovereign = Boolean(
    state.galacticState?.timelineMode === 'divergent' &&
    state.galacticState?.activeAlternateEra &&
    !isPreservedPendingThrone
  );

  const statVal =
    tpl.primaryStat === 'forceLevel'
      ? state.forceLevel
      : state.stats[tpl.primaryStat] ?? 50;
  const facRep = state.factionRep[state.factionId] ?? 0;

  const computeOdds = (minTierReq: number, baseDifficulty: number): number => {
    const tierAdvantage = (effTier - minTierReq) * 7;
    const statAdvantage = Math.round((statVal - baseDifficulty) * 0.65);
    const repAdvantage = Math.round(Math.max(-20, facRep) * 0.2);
    return clamp(48 + tierAdvantage + statAdvantage + repAdvantage, 15, 96);
  };

  // Scale factionPowerShift across the full 20-tier Galactic Impact Curve (5%–100%)
  const fieldShift = rawTier <= 2 ? 1 : rawTier >= 12 ? 3 : 2;
  const specialShift = rawTier <= 2 ? 2 : rawTier >= 12 ? 4 : 3;
  const planetShift = clamp(Math.round(3 + profile.impactPct / 15), 3, 9);
  const academyShift = clamp(Math.round(4 + profile.impactPct / 16), 4, 10);
  const sectorShift = clamp(Math.round(5 + profile.impactPct / 12), 5, 13);
  const annexShift = clamp(Math.round(6 + profile.impactPct / 10), 7, 16);
  const sabotageShift = clamp(Math.round(7 + profile.impactPct / 9), 9, 18);
  const decreeShift = clamp(Math.round(10 + profile.impactPct / 8), 12, 22);
  const theaterShift = clamp(Math.round(13 + profile.impactPct / 7.5), 15, 26);
  const superShift = clamp(Math.round(15 + profile.impactPct / 7), 17, 29);
  const divergeShift = clamp(Math.round(18 + profile.impactPct / 7), 21, 32);

  const directives: GalacticDirectiveOption[] = [
    {
      id: 'field_operation',
      title: tpl.fieldTitle,
      subtitle: tpl.fieldSub,
      loreReference: tpl.fieldLore,
      minTier: 1,
      unlocked: rawTier >= 1,
      lockReason: rawTier >= 1 ? null : 'Requires an active career posting (Tier 1+)',
      costCredits: 0,
      rewardCredits: Math.max(250, Math.round(salaryBase * 0.14)),
      impactScaleLabel: `Local Scope · +${fieldShift}% Influence · +15 Merit`,
      factionPowerShift: fieldShift,
      successChance: computeOdds(1, 28),
      primaryStat: tpl.primaryStat,
    },
    {
      id: 'special_assignment',
      title: tpl.specialTitle,
      subtitle: tpl.specialSub,
      loreReference: tpl.specialLore,
      minTier: 2,
      unlocked: effTier >= 2,
      lockReason:
        effTier >= 2
          ? null
          : `Unlocks at Rank Tier 2+ (Current: Tier ${rawTier} — Entry recruits cannot lead special taskforces)`,
      costCredits: Math.max(200, Math.round((salaryBase * 0.08) / 25) * 25),
      rewardCredits: Math.max(550, Math.round(salaryBase * 0.25)),
      impactScaleLabel: `District Taskforce · +${specialShift}% Influence · +25 Merit`,
      factionPowerShift: specialShift,
      successChance: computeOdds(2, 36),
      primaryStat: tpl.primaryStat,
    },
    {
      id: 'planetary_charter',
      title: tpl.planetTitle,
      subtitle: tpl.planetSub,
      loreReference: tpl.planetLore,
      minTier: 3,
      unlocked: effTier >= 3,
      lockReason:
        effTier >= 3
          ? null
          : `Unlocks at Rank Tier 3+ (Current: Tier ${rawTier} — Local roles lack planetary jurisdiction)`,
      costCredits: Math.max(400, Math.round((salaryBase * 0.16) / 50) * 50),
      rewardCredits: Math.max(1000, Math.round(salaryBase * 0.38)),
      impactScaleLabel: `Planetary Scope · +${planetShift}% Faction Hegemony`,
      factionPowerShift: planetShift,
      successChance: computeOdds(3, 45),
      primaryStat: tpl.primaryStat,
    },
    {
      id: 'establish_academy',
      title: tpl.academyTitle,
      subtitle: tpl.academySub,
      loreReference: tpl.academyLore,
      minTier: 4,
      unlocked: effTier >= 4,
      lockReason:
        effTier >= 4
          ? null
          : `Unlocks at Rank Tier 4+ (Current: Tier ${rawTier} — Requires Directorate / Senior Officer Authority)`,
      costCredits: Math.max(850, Math.round((salaryBase * 0.22) / 50) * 50),
      rewardCredits: Math.max(1800, Math.round(salaryBase * 0.5)),
      impactScaleLabel: `Planetary Institution · Permanent Stipend +${academyShift}% Hegemony`,
      factionPowerShift: academyShift,
      successChance: computeOdds(4, 50),
      primaryStat: tpl.primaryStat,
    },
    {
      id: 'sector_mobilization',
      title: tpl.sectorTitle,
      subtitle: tpl.sectorSub,
      loreReference: tpl.sectorLore,
      minTier: 5,
      unlocked: effTier >= 5,
      lockReason:
        effTier >= 5
          ? null
          : `Unlocks at Rank Tier 5+ (Current: Tier ${rawTier} — Requires Senior / Sector Command)`,
      costCredits: Math.max(1200, Math.round((salaryBase * 0.25) / 50) * 50),
      rewardCredits: Math.max(2600, Math.round(salaryBase * 0.6)),
      impactScaleLabel: `Sector Scope · +${sectorShift}% Faction Hegemony`,
      factionPowerShift: sectorShift,
      successChance: computeOdds(5, 56),
      primaryStat: tpl.primaryStat,
    },
    {
      id: 'annex_planet',
      title: `${tpl.annexTitle}: ${targetPlanet?.planetName??"No verified contested site"}`,
      subtitle: tpl.annexSub,
      loreReference: tpl.annexLore,
      minTier: 5,
      unlocked: effTier >= 5,
      lockReason:
        effTier >= 5
          ? null
          : `Unlocks at Rank Tier 5+ (Current: Tier ${rawTier} — Lower tiers cannot flip planetary control)`,
      costCredits: Math.max(2000, Math.round((salaryBase * 0.35) / 100) * 100),
      rewardCredits: Math.max(4500, Math.round(salaryBase * 0.9)),
      impactScaleLabel: `System Conquest · Flips Target Planet +${annexShift}% Hegemony`,
      factionPowerShift: annexShift,
      successChance: computeOdds(5, 62),
      primaryStat: tpl.primaryStat,
      targetPlanetId: targetPlanet?.planetId??null,
      targetPlanetName: targetPlanet?.planetName??null,
    },
    {
      id: 'black_ops_sabotage',
      title: tpl.sabotageTitle,
      subtitle: tpl.sabotageSub,
      loreReference: tpl.sabotageLore,
      minTier: 6,
      unlocked: effTier >= 6,
      lockReason:
        effTier >= 6
          ? null
          : `Unlocks at Rank Tier 6+ (Current: Tier ${rawTier} — Requires Sector Council / Fleet Clearance)`,
      costCredits: Math.max(2400, Math.round((salaryBase * 0.38) / 100) * 100),
      rewardCredits: Math.max(6400, Math.round(salaryBase * 1.15)),
      impactScaleLabel: `Covert Warfare · Rival Hegemony -15% & +${sabotageShift}% Power`,
      factionPowerShift: sabotageShift,
      successChance: computeOdds(6, 64),
      primaryStat: tpl.primaryStat,
    },
    {
      id: 'supreme_decree',
      title: tpl.decreeTitle,
      subtitle: tpl.decreeSub,
      loreReference: tpl.decreeLore,
      minTier: 7,
      unlocked: effTier >= 7,
      lockReason:
        effTier >= 7
          ? null
          : `Unlocks at Rank Tier 7+ or Track Apex (Chancellor / General / Grand Master / Overlord)`,
      costCredits: (() => {
        const docs = getAvailableDecreeDoctrines(state, catalog);
        const preferred = docs.find((d) => d.unlocked) ?? docs[0];
        return preferred?.enactmentCostCredits ?? Math.max(15000, Math.round((salaryBase * 0.65) / 500) * 500);
      })(),
      rewardCredits: 0,
      impactScaleLabel: (() => {
        const cab = buildDoctrineCabinetSummary(
          state,
          ensureGalacticTimelineState(state, catalog),
          effTier
        );
        return cab.cooldownRemainingYears > 0
          ? `Cooldown ${cab.cooldownRemainingYears} yr · Cabinet ${cab.occupiedSlots}/${cab.maxSlots}`
          : `Cabinet ${cab.occupiedSlots}/${cab.maxSlots} · ${cab.scrutinyLabel} Scrutiny (${cab.scrutinyScore})`;
      })(),
      factionPowerShift: decreeShift,
      successChance: (() => {
        const docs = getAvailableDecreeDoctrines(state, catalog);
        const preferred = docs.find((d) => d.unlocked) ?? docs[0];
        return preferred?.ratificationOdds ?? computeOdds(7, 72);
      })(),
      primaryStat: tpl.primaryStat,
    },
    {
      id: 'theater_offensive',
      title: tpl.theaterTitle,
      subtitle: tpl.theaterSub,
      loreReference: tpl.theaterLore,
      minTier: 7,
      unlocked: effTier >= 7,
      lockReason:
        effTier >= 7
          ? null
          : `Unlocks at Rank Tier 7+ or Track Apex (Supreme General / Grand Admiral / Chancellor)`,
      costCredits: Math.max(4500, Math.round((salaryBase * 0.55) / 100) * 100),
      rewardCredits: Math.max(12000, Math.round(salaryBase * 1.7)),
      impactScaleLabel: `Multi-System Theater · Annexes Up to 3 Worlds +${theaterShift}% Hegemony`,
      factionPowerShift: theaterShift,
      successChance: computeOdds(7, 72),
      primaryStat: tpl.primaryStat,
    },
    {
      id: 'purge_high_command',
      title: tpl.purgeTitle,
      subtitle: tpl.purgeSub,
      loreReference: tpl.purgeLore,
      minTier: 7,
      unlocked: effTier >= 7,
      lockReason:
        effTier >= 7
          ? null
          : `Unlocks at Rank Tier 7+ or Track Apex (High Command / Supreme Executive Authority)`,
      costCredits: Math.max(2500, Math.round((salaryBase * 0.3) / 100) * 100),
      rewardCredits: Math.max(6500, Math.round(salaryBase * 1.0)),
      impactScaleLabel: `Supreme Overhaul · Purges Scandal/Heat & Consolidates Rule`,
      factionPowerShift: Math.max(9, Math.round(decreeShift * 0.75)),
      successChance: computeOdds(7, 64),
      primaryStat: tpl.primaryStat,
    },
    {
      id: 'commission_superproject',
      title: tpl.superprojectTitle,
      subtitle: tpl.superprojectSub,
      loreReference: tpl.superprojectLore,
      minTier: 8,
      unlocked: effTier >= 8,
      lockReason:
        effTier >= 8
          ? null
          : `Unlocks at Rank Tier 8+ or Track Apex — Only Grand Command can commission Sovereign Superprojects`,
      costCredits: Math.max(6000, Math.round((salaryBase * 0.65) / 100) * 100),
      rewardCredits: Math.max(16000, Math.round(salaryBase * 2.1)),
      impactScaleLabel: `Sovereign Mega-Project · +${superShift}% Hegemony & Permanent Asset`,
      factionPowerShift: superShift,
      successChance: computeOdds(8, 70),
      primaryStat: tpl.primaryStat,
    },
    {
      id: 'preserve_faction_regime',
      title: `Preserve ${facShort} Order & Defy Collapse`,
      subtitle: isPreservedPendingThrone || isActiveSovereign
        ? `Reinforce ${state.galacticState?.activeAlternateEra?.shortName ?? facShort} defenses and garrison supply lines while advancing your career toward Tier 15+ True Supremacy.`
        : `Mobilize loyal fleets and sector governors to prevent ${facShort} from dissolving on its canonical collapse date—preserving your current rank and tenure.`,
      loreReference: `Canon/Legends Contingency: ${facShort} Continuity & Emergency Holdout Protocol`,
      minTier: 6,
      unlocked: rawTier >= 6,
      lockReason:
        rawTier >= 6
          ? null
          : `Unlocks at Rank Tier 6+ (Current: Tier ${rawTier} — Requires Sector / Fleet Command to keep your faction intact)`,
      costCredits: Math.max(2200, Math.round((salaryBase * 0.32) / 100) * 100),
      rewardCredits: Math.max(5500, Math.round(salaryBase * 0.9)),
      impactScaleLabel: `FACTION SURVIVAL · Prevents Collapse (+12% Hegemony, Keeps Rank)`,
      factionPowerShift: Math.max(10, sabotageShift),
      successChance: computeOdds(6, 58),
      primaryStat: tpl.primaryStat,
    },
    {
      id: 'diverge_timeline',
      title: isActiveSovereign
        ? `Consolidate ${state.galacticState!.activeAlternateEra!.shortName}`
        : isPreservedPendingThrone
          ? `Claim True Supremacy — Ascend to the Sovereign Throne`
          : tpl.divergeTitle,
      subtitle: isActiveSovereign
        ? `Reinforce existing verified charter worlds of ${state.galacticState!.activeAlternateEra!.name}; a new blueprint must establish a separate lawful founding scope.`
        : isPreservedPendingThrone
          ? `Your faction survived collapse—now wield Tier 15+ True Supremacy to claim the Sovereign Throne!`
          : tpl.divergeSub,
      loreReference: tpl.divergeLore,
      minTier: 15,
      unlocked: rawTier >= 15,
      lockReason:
        rawTier >= 15
          ? null
          : rawTier >= 14
            ? `Threshold of Supremacy reached (Tier 14/15). One final promotion unlocks True Supremacy & the Sovereign Throne.`
            : `Unlocks at Rank Tier 15+ (Current: Tier ${rawTier} — Preserve your faction at Tier 6+ and climb past Tier 14 Threshold)`,
      costCredits: Math.max(5000, Math.round((salaryBase * 0.6) / 100) * 100),
      rewardCredits: Math.max(16500, Math.round(salaryBase * 2.2)),
      impactScaleLabel: isActiveSovereign
        ? `CONSOLIDATE ERA · Fortify Hegemony (+${divergeShift}% Hegemony)`
        : `TRUE SUPREMACY · Claim Sovereign Throne (+${divergeShift}% Hegemony)`,
      factionPowerShift: divergeShift,
      successChance: computeOdds(15, 68),
      primaryStat: tpl.primaryStat,
      isTimelineDivergence: true,
    },
  ];
  return directives.map(d => {
    if(d.id==='diverge_timeline'){
      const gate=historicalApexGate(state,catalog);
      const alt=state.galacticState?.activeAlternateEra;
      const priorScope=(alt as (typeof alt&{foundingScope?:{worldIds:string[]}})|null|undefined)?.foundingScope;
      const retained=priorScope?.worldIds.some(id=>getEffectivePlanetController(state,id,catalog)===state.factionId);
      const scope=isActiveSovereign?!!retained:foundingSiteIds(state,catalog,gate.tier).length>0;
      const used=(state.annualApLedger?.actionUsage?.['directive:diverge_timeline']??0)>0;
      const reason=!isAgeInRange(state.age,AGE_GATES.SOVEREIGN_DIVERGENCE)?'Requires Age '+AGE_GATES.SOVEREIGN_DIVERGENCE+'+':gate.lock??(used?'One sovereign settlement per year.':!scope?'No verified controlled or contested founding site.':undefined);
      return {...d,unlocked:!reason,lockReason:reason??null,costCredits:historicalThroneCost(job),rewardCredits:0,
        subtitle:d.subtitle+' Actual implementation cost; no private dividend or earned work in a new appointment.'};
    }
    const minAge = d.id === 'field_operation' || d.id === 'special_assignment' ? AGE_GATES.FRONT_LINE_OP : AGE_GATES.SENATE_FLOOR_POLITICS;
    if(!isAgeInRange(state.age,minAge))return {...d,unlocked:false,lockReason:`Requires Age ${minAge}+`,...(d.id==='preserve_faction_regime'?{rewardCredits:0}:{})};
    if(d.id==='preserve_faction_regime'){const used=(state.annualApLedger?.actionUsage?.['directive:preserve_faction_regime']??0)>0;const reason=!historicalAppointment(state,catalog)?'A verified current institutional appointment is required for faction preservation.':used?'One preservation action per year.':d.lockReason;return {...d,unlocked:d.unlocked&&!reason,lockReason:reason,rewardCredits:0};}
    const a=governingAppointment(state,catalog);
    if(publicDirective(d.id)){
      const doc=d.id==='supreme_decree'?getAvailableDecreeDoctrines(state,catalog).find(x=>x.unlocked):undefined;
      const expense=d.id==='supreme_decree'?(doc?quoteSovereignPublicExpense(state,catalog,'directive:supreme_decree:'+doc.id):undefined):quoteSovereignPublicExpense(state,catalog,'directive:'+d.id);
      const scope=d.id==='annex_planet'||d.id==='theater_offensive';
      const ap=spendActionPoint(state,'directive:'+d.id);
      const reason=!a?'Verified local governing appointment required.':lifeDecisionBusy(state)?'Resolve the pending decision first.':!ap.allowed?ap.message:scope&&!targetPlanet?'No verified current contested site and earned Apex authority.':!expense?.eligible?expense?.reason??'No eligible public mandate or verified budget.':d.lockReason;
      return {...d,unlocked:d.unlocked&&!reason,lockReason:reason??null,rewardCredits:0,costCredits:expense?.cost??d.costCredits,
        subtitle:scope?'Only documented current faction-connected contested sites; public expenditure, no private payout.':'Documented current jurisdiction. Public expenditure; no personal dividend, title or private asset.',
        impactScaleLabel:'Scoped public policy · No household payout'};
    }
    if(a?.source==='scenario')return {...d,unlocked:false,lockReason:'Use your lawful public governing decisions, not the ordinary career ladder.',rewardCredits:0};
    if(rawTier>=14&&!historicalAppointment(state,catalog))return {...d,unlocked:false,lockReason:'A verified current institutional appointment is required for galactic command.'};
    if(job?.civilianInstitution)return {...d,unlocked:false,lockReason:'Civilian employment does not grant galactic command. Use profession duties in your career station.'};
    return d;
  });
}
