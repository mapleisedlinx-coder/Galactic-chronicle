import { prependChronicle } from './chronicle/entries';
import type { RngFn } from './enginePrimitives';
import { clampRange as clamp } from './limits';
import diplomaticSummitsJson from '../data/diplomatic_summits.json';
import {lifeDecisionBusy} from './lifeAvailability';
import {governingAppointment} from './governance/historicalAuthority';
import {quoteSovereignPublicExpense,spendSovereignPublicExpense} from './sovereignScenario/treasury';
import {applyRegimeStabilityBoost} from './sovereign/agenda';
import {ensureGalacticTimelineState} from './governance/timeline';
import {activeCounterpart,localDiplomaticPacts,ratifiedPoliticalPosture} from './governance/diplomaticScope';
import { isOutOfActions, spendActionPoint } from './actionPoints';
import { checkDiplomaticSummitAccess } from './ageAndRoleGates';
import { makeMonotonicChronicleId } from './chronicleIds';
import { recordDivergenceInput } from './divergenceEngine';
import { getLoadoutCheckBonuses } from './sandbox/loadouts';
import { applyScaledStatMods } from './statGrowth';
import type {
  CharacterState,
  DiplomaticArchetypeDef,
  DiplomaticPosture,
  DiplomaticSummitSession,
  DiplomaticSummitState,
  DiplomaticTacticId,
  DiplomaticVenueDef,
  FactionData,
  GameCatalog,
  HoloNetNewsItem,
  RatifiedTreatyRecord,
  SummitCrisisDef,
  SummitOutcomeGrade,
  TreatyBlueprintDef,
  TreatyClauseDef,
} from './types';

interface DiplomaticSummitCatalogData {
  venues: DiplomaticVenueDef[];
  treaties: TreatyBlueprintDef[];
  clauses: TreatyClauseDef[];
  archetypes: DiplomaticArchetypeDef[];
  crises: SummitCrisisDef[];
}

const SUMMIT_DATA = diplomaticSummitsJson as unknown as DiplomaticSummitCatalogData;
// The existing summit is transient modal state. Public negotiations must be
// issued and progressed by the actual session engine, not supplied as a fake
// completed object or reused after an office, route, year or quote changed.
const publicSessions=new WeakMap<DiplomaticSummitSession,{signature:string;fingerprint:string}>();
const summitSource=(id:string,target:string)=>`summit:${id}:${target}`;
function verifyPublicSession(s:CharacterState,c:GameCatalog|undefined,session:DiplomaticSummitSession){
 const issued=publicSessions.get(session),source=session.publicOffice;
 if(!issued||!source||!c||issued.fingerprint!==JSON.stringify(session)||lifeDecisionBusy(s)||isOutOfActions(s)||source.owner!==s.id||source.route!==(s.timeline?.id??s.id)||source.year!==s.currentYear||source.eraId!==s.eraId)return;
 const a=governingAppointment(s,c);if(!a||a.tier<10||a.job.id!==source.jobId||a.polity!==source.polity||a.siteId!==source.siteId)return;
 const q=quoteSovereignPublicExpense(s,c,source.sourceId);
 if(!q?.eligible||q.signature!==issued.signature||q.cost!==session.hostCostCredits)return;
 return q;
}


export function summitOutcomeTerms(session:DiplomaticSummitSession){
 const historic=session.status==='historic_accord';
 const permanent=historic&&!session.publicOffice;
 const duration=SUMMIT_DATA.treaties.find(t=>t.id===session.treatyId)?.durationYears;
 const repGain=session.publicOffice||!(historic||session.status==='ratified')?0:Math.round(session.projectedRepBonus*(historic?1.25:1));
 return {permanent,years:permanent?null:duration,repGain};
}

export const MAX_SUMMITS_PER_YEAR = 2;
export const MAX_SELECTED_CLAUSES = 3;
export const SUMMIT_MAX_ROUNDS = 4;

export interface DiplomaticTacticMeta {
  id: DiplomaticTacticId;
  label: string;
  shortLabel: string;
  statHint: string;
  description: string;
  leverageCost: number;
  creditCost: number;
}

export const DIPLOMATIC_TACTICS: DiplomaticTacticMeta[] = [
  {
    id: 'principled_persuasion',
    label: 'Principled Persuasion',
    shortLabel: 'Persuade',
    statHint: 'Charisma',
    description: 'Rally undecided delegations with constitutional framing; steady Consensus and Goodwill.',
    leverageCost: 0,
    creditCost: 0,
  },
  {
    id: 'policy_counterdraft',
    label: 'Legal Counter-Draft',
    shortLabel: 'Counter-Draft',
    statHint: 'Intellect',
    description: 'Dissect treaty appendices and neutralize tariff traps or procedural filibusters.',
    leverageCost: 0,
    creditCost: 0,
  },
  {
    id: 'strategic_concession',
    label: 'Strategic Concession',
    shortLabel: 'Concede',
    statHint: 'Guaranteed Goodwill',
    description: 'Yield minor trade terms to restore +18–24 Goodwill and stop walkout threats.',
    leverageCost: 0,
    creditCost: 0,
  },
  {
    id: 'backchannel_leverage',
    label: 'Backchannel Leverage',
    shortLabel: 'Backchannel',
    statHint: '1 Leverage · Heavy Swing',
    description: 'Spend 1 Diplomatic Leverage for a decisive Consensus surge (+4 Corruption, +3 Heat).',
    leverageCost: 1,
    creditCost: 0,
  },
  {
    id: 'executive_force_command',
    label: 'Force Empathy / High Mandate',
    shortLabel: 'High Mandate',
    statHint: 'Force 45+ or Tier 10+',
    description: 'Project calm authority or Force empathy to steady the chamber and break crisis deadlocks.',
    leverageCost: 1,
    creditCost: 0,
  },
];

const ENVOY_FIRST_NAMES = [
  'Bail', 'Mon', 'Amedda', 'Riyo', 'Orn', 'Garm', 'Carlist', 'Tarkin',
  'Borsk', 'Viqi', 'Hallas', 'Kren', 'Sate', 'Mina', 'Sly', 'Vaneé',
  'Fey’lya', 'Zsinj', 'Lorth', 'Kallus', 'Thrawn-Attache', 'Ta’a',
];

const ENVOY_SURNAMES = [
  'Antilles', 'Chuchi', 'Bel Iblis', 'Organa-Vane', 'Pellaeon', 'Isard',
  'Bonteri', 'Pestage', 'Valkor', 'Sarr', 'Taanab', 'Hapes', 'Corel',
  'Voss', 'Drayson', 'Rieekan', 'Naberrie', 'Sovv', 'Kast', 'Tion',
];

export function getAllDiplomaticVenues(): DiplomaticVenueDef[] {
  return SUMMIT_DATA.venues;
}

export function getAllTreatyBlueprints(): TreatyBlueprintDef[] {
  return SUMMIT_DATA.treaties.map(t=>({...t,baseAnnualDividend:0}));
}

export function getAllTreatyClauses(): TreatyClauseDef[] {
  return SUMMIT_DATA.clauses.map(c=>({...c,annualDividendDelta:0,summary:c.summary.replace(' and lifting annual dividends','').replace('lucrative and decisive','strategically valuable')}));
}

export function getDiplomaticVenueForEra(eraId: string): DiplomaticVenueDef {
  const match = SUMMIT_DATA.venues.find((v) => v.eraIds.includes(eraId));
  return match ?? SUMMIT_DATA.venues[0];
}

export function getEnvoyArchetypeForFaction(factionId: string): DiplomaticArchetypeDef {
  const match = SUMMIT_DATA.archetypes.find((a) => a.factionHints.includes(factionId));
  return match ?? SUMMIT_DATA.archetypes[0];
}

export function getDiplomaticSummitRankTitle(summitState?: DiplomaticSummitState): string {
  const historic = summitState?.historicAccordsCount ?? 0;
  const ratified = summitState?.treatiesRatifiedCount ?? 0;
  if (historic >= 3 || ratified >= 7) return 'Grand Architect of Galactic Concord';
  if (historic >= 1 || ratified >= 4) return 'Senior Plenipotentiary Envoy';
  if (ratified >= 2) return 'High Ambassador Extraordinary';
  if (ratified >= 1) return 'Treaty Signatory Delegate';
  return 'Accredited Senatorial Envoy';
}

export function ensureDiplomaticSummitState(state: CharacterState): DiplomaticSummitState {
  const existing = state.diplomaticSummitState;
  if (existing) {
    const resetThisYear =
      existing.lastSummitYear !== null && existing.lastSummitYear !== state.currentYear;
    return {
      activeTreaties: existing.activeTreaties ?? [],
      history: existing.history ?? [],
      summitsHostedCount: existing.summitsHostedCount ?? 0,
      treatiesRatifiedCount: existing.treatiesRatifiedCount ?? 0,
      historicAccordsCount: existing.historicAccordsCount ?? 0,
      summitsHostedThisYear: resetThisYear ? 0 : (existing.summitsHostedThisYear ?? 0),
      lastSummitYear: existing.lastSummitYear ?? null,
    };
  }
  return {
    activeTreaties: [],
    history: [],
    summitsHostedCount: 0,
    treatiesRatifiedCount: 0,
    historicAccordsCount: 0,
    summitsHostedThisYear: 0,
    lastSummitYear: null,
  };
}

/** Legacy treaty amounts describe historical terms only, not supported recurring household income. */
export function getAnnualTreatyDividendTotal(_state:CharacterState):number {return 0;}

export interface SummitCounterpartSummary {
  faction: FactionData;
  reputation: number;
  posture: DiplomaticPosture;
  archetype: DiplomaticArchetypeDef;
  difficultyLabel: 'Receptive' | 'Guarded' | 'Hostile';
  targetModifier: number;
  startingGoodwill: number;
  activeTreatyCount: number;
}

export function getEligibleSummitCounterparts(
  state: CharacterState,
  catalog: GameCatalog
): SummitCounterpartSummary[] {
  const activeFactions = catalog.factions.filter(
    (f) => activeCounterpart(state,catalog,f.id)
  );
  const pacts=localDiplomaticPacts(state,state.currentPlanetId,catalog);
  const ds = ensureDiplomaticSummitState(state);

  return activeFactions
    .map((faction) => {
      const reputation = state.factionRep?.[faction.id] ?? 0;
      const posture: DiplomaticPosture = pacts[faction.id]??ratifiedPoliticalPosture(state,catalog,faction.id)??'neutral';
      const archetype = getEnvoyArchetypeForFaction(faction.id);

      let targetModifier = 0;
      let startingGoodwill = 58;
      if (posture === 'war') {
        targetModifier += 8;
        startingGoodwill -= 16;
      } else if (posture === 'allied') {
        targetModifier -= 6;
        startingGoodwill += 14;
      } else if (posture === 'trade_pact' || posture === 'ceasefire') {
        targetModifier -= 3;
        startingGoodwill += 8;
      }

      if (reputation >= 45) {
        targetModifier -= 5;
        startingGoodwill += 10;
      } else if (reputation <= -30) {
        targetModifier += 6;
        startingGoodwill -= 10;
      }

      const difficultyLabel: 'Receptive' | 'Guarded' | 'Hostile' =
        targetModifier <= -3 ? 'Receptive' : targetModifier >= 6 ? 'Hostile' : 'Guarded';

      const activeTreatyCount = ds.activeTreaties.filter(
        (t) => t.targetFactionId === faction.id
      ).length;

      return {
        faction,
        reputation,
        posture,
        archetype,
        difficultyLabel,
        targetModifier,
        startingGoodwill: clamp(startingGoodwill, 32, 85),
        activeTreatyCount,
      };
    })
    .sort((a, b) => b.reputation - a.reputation);
}

export function canUseHighMandateTactic(state: CharacterState, catalog?: GameCatalog): boolean {
  const activeJob = catalog?.jobs.find((j) => j.id === state.currentJobId);
  const rankTier = Math.max(state.highestRankTier ?? 1, activeJob?.rankTier ?? 0);
  return (state.forceSensitive && state.forceLevel >= 45) || rankTier >= 10;
}

function pickNextCrisis(
  usedIds: string[],
  rng: RngFn
): SummitCrisisDef {
  const remaining = SUMMIT_DATA.crises.filter((c) => !usedIds.includes(c.id));
  const pool = remaining.length > 0 ? remaining : SUMMIT_DATA.crises;
  return pool[Math.floor(rng() * pool.length)] ?? pool[0];
}

/** Read-only host terms; the exact create/settle paths revalidate the same
 * public or ordinary source before consuming AP or treasury cash. */
export function quoteDiplomaticSummitHost(state:CharacterState,catalog:GameCatalog,targetFactionId:string,treatyId:string,_selectedClauseIds:string[]=[]){
 const d=SUMMIT_DATA.treaties.find(t=>t.id===treatyId),a=governingAppointment(state,catalog),publicOffice=!!a&&a.tier>=10,gate=checkDiplomaticSummitAccess(state,catalog),ds=ensureDiplomaticSummitState(state);
 const q=publicOffice?quoteSovereignPublicExpense(state,catalog,summitSource(treatyId,targetFactionId)):undefined;
 const tier=publicOffice?a!.tier:Math.max(state.highestRankTier??1,catalog.jobs.find(j=>j.id===state.currentJobId)?.rankTier??0);
 const counterpart=getEligibleSummitCounterparts(state,catalog).find(x=>x.faction.id===targetFactionId),cost=q?.cost??d?.costCredits??0;
 const reason=!gate.allowed?gate.reason??'Diplomacy unavailable.':lifeDecisionBusy(state)?'Resolve the current life decision.':isOutOfActions(state)?'No annual actions remaining.':ds.summitsHostedThisYear>=MAX_SUMMITS_PER_YEAR?'Diplomatic calendar is full this year.':!d?'Unknown treaty blueprint.':!counterpart?'That faction is not available for diplomacy.':tier<d.minRankTier?`Requires Tier ${d.minRankTier}+. `:publicOffice&&!q?.eligible?q?.reason??'No verified public reserve.':!publicOffice&&state.credits<cost?'Insufficient personal hosting funds.':'';
 return {eligible:!reason,reason,cost,siteId:publicOffice?a?.siteId:undefined,publicOffice,actionCost:state.sandboxRules?.unlimitedActions?0:1,projectedAnnualDividend:0};
}

export function createDiplomaticSummitSession(
  state: CharacterState,
  catalog: GameCatalog,
  targetFactionId: string,
  treatyId: string,
  selectedClauseIds: string[],
  rng: RngFn = Math.random
): { session: DiplomaticSummitSession | null; error: string | null } {
  const host=quoteDiplomaticSummitHost(state,catalog,targetFactionId,treatyId,selectedClauseIds);if(!host.eligible)return {session:null,error:host.reason};
  const gate = checkDiplomaticSummitAccess(state, catalog);
  if (!gate.allowed) {
    return { session: null, error: gate.reason ?? 'Not eligible to convene a diplomatic summit.' };
  }
  if (isOutOfActions(state)) {
    return { session: null, error: 'No annual actions remaining. Advance to the next year first.' };
  }

  const ds = ensureDiplomaticSummitState(state);
  if (ds.summitsHostedThisYear >= MAX_SUMMITS_PER_YEAR) {
    return {
      session: null,
      error: `Diplomatic calendar full: maximum ${MAX_SUMMITS_PER_YEAR} summits hosted per galactic year.`,
    };
  }

  const treaty = SUMMIT_DATA.treaties.find((t) => t.id === treatyId);
  if (!treaty) {
    return { session: null, error: `Unknown treaty blueprint: ${treatyId}` };
  }

  const activeJob = catalog.jobs.find((j) => j.id === state.currentJobId);
  const government=governingAppointment(state,catalog);
  const publicOffice=government&&government.tier>=10?government:undefined;
  const publicQuote=publicOffice?quoteSovereignPublicExpense(state,catalog,summitSource(treatyId,targetFactionId)):undefined;
  if(publicOffice&&(!publicQuote?.eligible||lifeDecisionBusy(state)))return {session:null,error:publicQuote?.reason??'No verified public account or current decision pending.'};
  const rankTier = publicOffice?.tier??Math.max(state.highestRankTier ?? 1, activeJob?.rankTier ?? 0);
  if (rankTier < treaty.minRankTier) {
    return {
      session: null,
      error: `"${treaty.shortLabel}" requires Rank Tier ${treaty.minRankTier}+ (Current: Tier ${rankTier}).`,
    };
  }

  if (!publicOffice&&state.credits < treaty.costCredits) {
    return {
      session: null,
      error: `Requires ${treaty.costCredits.toLocaleString()} cr to host this delegation summit.`,
    };
  }

  const counterparts = getEligibleSummitCounterparts(state, catalog);
  const counterpart = counterparts.find((c) => c.faction.id === targetFactionId);
  if (!counterpart) {
    return { session: null, error: 'Selected faction is not active for diplomacy in this era.' };
  }

  const uniqueClauses = Array.from(new Set(selectedClauseIds))
    .slice(0, MAX_SELECTED_CLAUSES)
    .map((cid) => SUMMIT_DATA.clauses.find((c) => c.id === cid))
    .filter((c): c is TreatyClauseDef => Boolean(c));

  const seat=publicOffice?catalog.planets.find(p=>p.id===publicOffice.siteId):undefined;
  const venue=seat?{id:`governing:${seat.id}`,name:`${seat.name} governing chamber`,planetName:seat.name,eraIds:[state.eraId],atmosphere:'Local verified governing seat'}:getDiplomaticVenueForEra(state.eraId);
  const seed = Math.abs(state.currentYear * 17 + targetFactionId.length * 31 + Math.floor(rng() * 100));
  const envoyName = `Envoy ${ENVOY_FIRST_NAMES[seed % ENVOY_FIRST_NAMES.length]} ${ENVOY_SURNAMES[(seed * 3) % ENVOY_SURNAMES.length]}`;

  const clauseTargetDelta = uniqueClauses.reduce((s, c) => s + c.targetDelta, 0);
  const clauseGoodwillDelta = uniqueClauses.reduce((s, c) => s + c.goodwillDelta, 0);
  const clauseRepDelta = uniqueClauses.reduce((s, c) => s + c.repBonusDelta, 0);
  const clauseCorruptionDelta = uniqueClauses.reduce((s, c) => s + c.corruptionDelta, 0);
  const clauseHeatDelta = uniqueClauses.reduce((s, c) => s + c.heatDelta, 0);
  const clauseDivBonus = uniqueClauses.reduce((s, c) => s + c.divergenceBonus, 0);

  const bonuses = getLoadoutCheckBonuses(state);
  const effCha = state.stats.charisma + bonuses.all;
  const effInt = state.stats.intellect + bonuses.all + bonuses.intellect;

  const startingConsensus = clamp(
    Math.round(24 + (effCha + effInt) * 0.1 + rankTier * 0.8 + (counterpart.reputation >= 20 ? 5 : 0)),
    18,
    52
  );
  const targetConsensus = clamp(
    treaty.baseTargetConsensus + counterpart.targetModifier + clauseTargetDelta,
    62,
    94
  );
  const startingGoodwill = clamp(counterpart.startingGoodwill + clauseGoodwillDelta, 28, 92);

  const startingLeverage = clamp(
    1 + (effCha >= 65 ? 1 : 0) + (rankTier >= 8 ? 1 : 0) + (state.forceSensitive && state.forceLevel >= 45 ? 1 : 0),
    1,
    5
  );

  const firstCrisis = pickNextCrisis([], rng);

  const session: DiplomaticSummitSession = {
    id: `summit_${Math.abs(state.currentYear)}_${treaty.id}_${Math.floor(rng() * 100000)}`,
    treatyId: treaty.id,
    treatyTitle: treaty.title,
    treatyShortLabel: treaty.shortLabel,
    pillar: treaty.pillar,
    targetFactionId: counterpart.faction.id,
    targetFactionName: counterpart.faction.shortName ?? counterpart.faction.name,
    venue,
    envoyName,
    envoyArchetype: counterpart.archetype,
    selectedClauseIds: uniqueClauses.map((c) => c.id),
    round: 1,
    maxRounds: SUMMIT_MAX_ROUNDS,
    consensus: startingConsensus,
    targetConsensus,
    goodwill: startingGoodwill,
    leverage: startingLeverage,
    maxLeverage: 5,
    projectedAnnualDividend: 0,
    projectedRepBonus: Math.max(8, treaty.ratificationRepBonus + clauseRepDelta),
    projectedCorruptionDelta: clauseCorruptionDelta,
    projectedHeatDelta: clauseHeatDelta,
    projectedDivergenceBonus: 6 + clauseDivBonus,
    concessionsMade: 0,
    hostCostCredits: publicQuote?.cost??treaty.costCredits,
    ...(publicOffice&&publicQuote?{publicOffice:{owner:state.id,route:state.timeline?.id??state.id,year:state.currentYear,eraId:state.eraId,siteId:publicOffice.siteId,jobId:publicOffice.job.id,polity:publicOffice.polity,sourceId:publicQuote.sourceId}}:{}),
    currentCrisis: firstCrisis,
    usedCrisisIds: [firstCrisis.id],
    roundLog: [],
    status: 'in_progress',
  };

  if(publicQuote&&session.publicOffice)publicSessions.set(session,{signature:publicQuote.signature,fingerprint:JSON.stringify(session)});
  return { session, error: null };
}

export function playDiplomaticSummitRound(
  session: DiplomaticSummitSession,
  tacticId: DiplomaticTacticId,
  state: CharacterState,
  catalog?: GameCatalog,
  rng: RngFn = Math.random
): { session: DiplomaticSummitSession; error: string | null } {
  if(session.publicOffice&&!verifyPublicSession(state,catalog,session))return {session,error:'Public summit terms changed; reopen the current negotiation.'};
  if (session.status !== 'in_progress') {
    return { session, error: 'This diplomatic summit has already concluded.' };
  }

  const tacticMeta = DIPLOMATIC_TACTICS.find((t) => t.id === tacticId);
  if (!tacticMeta) {
    return { session, error: `Unknown diplomatic tactic: ${tacticId}` };
  }
  if (session.leverage < tacticMeta.leverageCost) {
    return { session, error: `Requires ${tacticMeta.leverageCost} Diplomatic Leverage.` };
  }
  if (tacticId === 'executive_force_command' && !canUseHighMandateTactic(state, catalog)) {
    return {
      session,
      error: 'High Mandate requires Force Level 45+ or Senior Political Rank Tier 10+.',
    };
  }

  const bonuses = getLoadoutCheckBonuses(state);
  const effCha = state.stats.charisma + bonuses.all;
  const effInt = state.stats.intellect + bonuses.all + bonuses.intellect;
  const effForce = state.forceSensitive ? state.forceLevel + bonuses.forceLevel : 0;
  const activeJob = catalog?.jobs.find((j) => j.id === state.currentJobId);
  const rankTier = Math.max(state.highestRankTier ?? 1, activeJob?.rankTier ?? 0);

  const crisis = session.currentCrisis;
  const counteredCrisis =
    crisis.counterTactic === tacticId ||
    (tacticId === 'executive_force_command' &&
      (crisis.id === 'border_skirmish_flash' || crisis.id === 'walkout_ultimatum'));

  const likedByEnvoy = session.envoyArchetype.preferredTactic === tacticId;
  const dislikedByEnvoy = session.envoyArchetype.dislikedTactic === tacticId;

  let consensusDelta = 0;
  let goodwillDelta = 0;
  let leverageDelta = -tacticMeta.leverageCost;
  let corruptionAdd = 0;
  let heatAdd = 0;
  let concessionsAdd = 0;
  let narration = '';

  const roll = Math.round((rng() - 0.35) * 6); // slight favorable tilt for smart play

  switch (tacticId) {
    case 'principled_persuasion': {
      consensusDelta = Math.round(11 + effCha * 0.14 + roll);
      goodwillDelta = Math.round(5 + effCha * 0.06);
      narration = `You delivered a composed constitutional address to ${session.envoyName}, framing the treaty as mutual stability.`;
      break;
    }
    case 'policy_counterdraft': {
      consensusDelta = Math.round(12 + effInt * 0.15 + roll);
      goodwillDelta = Math.round(2 + effInt * 0.04);
      narration = `Your policy aides tabled a razor-sharp legal counter-draft, closing loopholes on the chamber holo-table.`;
      break;
    }
    case 'strategic_concession': {
      consensusDelta = Math.round(10 + effCha * 0.08);
      goodwillDelta = Math.round(20 + rng() * 4);
      leverageDelta += 1;
      concessionsAdd = 1;
      narration = `You offered targeted trade concessions to ${session.targetFactionName}, restoring goodwill and earning +1 Diplomatic Leverage.`;
      break;
    }
    case 'backchannel_leverage': {
      consensusDelta = Math.round(20 + (effCha + effInt) * 0.08 + roll);
      goodwillDelta = -6;
      corruptionAdd = 4;
      heatAdd = 3;
      narration = `Through encrypted backchannels, you applied decisive political pressure on undecided swing blocs.`;
      break;
    }
    case 'executive_force_command': {
      const authorityPower = Math.max(effForce, rankTier * 6);
      consensusDelta = Math.round(17 + authorityPower * 0.14 + roll);
      goodwillDelta = Math.round(10 + authorityPower * 0.06);
      narration =
        state.forceSensitive && state.forceLevel >= 45
          ? `Using subtle Force empathy, you quieted rising hostility across the pavilion and aligned the delegations.`
          : `Invoking your Tier ${rankTier} High Sovereign mandate, you commanded immediate order across the floor.`;
      break;
    }
  }

  // Crisis resolution modifier
  if (counteredCrisis) {
    consensusDelta += 8;
    goodwillDelta += 6;
    leverageDelta += 1;
    narration += ` Direct counter neutralized "${crisis.title}" (+8% Consensus, +1 Leverage)!`;
  } else {
    goodwillDelta -= crisis.goodwillPressure;
    consensusDelta -= Math.round(crisis.consensusPressure * 0.5);
    narration += ` "${crisis.title}" still strained the room (-${crisis.goodwillPressure} Goodwill).`;
  }

  // Envoy archetype preference modifier
  if (likedByEnvoy) {
    consensusDelta += 4;
    goodwillDelta += 5;
    narration += ` ${session.envoyName} (${session.envoyArchetype.title}) respected your approach.`;
  } else if (dislikedByEnvoy) {
    goodwillDelta -= 5;
    narration += ` ${session.envoyName} bristled at your tactic.`;
  }

  const nextConsensus = clamp(session.consensus + consensusDelta, 0, 100);
  const nextGoodwill = clamp(session.goodwill + goodwillDelta, 0, 100);
  const nextLeverage = clamp(session.leverage + leverageDelta, 0, session.maxLeverage);
  const nextDividend = 0;

  const logEntry = {
    round: session.round,
    crisisTitle: crisis.title,
    tacticId,
    tacticLabel: tacticMeta.label,
    counteredCrisis,
    consensusDelta,
    goodwillDelta,
    leverageDelta,
    narration,
  };

  let nextStatus: DiplomaticSummitSession['status'] = 'in_progress';
  let nextRound = session.round;
  let nextCrisis = session.currentCrisis;
  const nextUsedCrisisIds = [...session.usedCrisisIds];

  if (nextGoodwill <= 0) {
    nextStatus = 'walkout';
  } else if (nextConsensus >= session.targetConsensus + 12 && nextGoodwill >= 55) {
    nextStatus = 'historic_accord';
  } else if (session.round >= session.maxRounds) {
    if (nextConsensus >= session.targetConsensus) {
      nextStatus =
        nextConsensus >= session.targetConsensus + 10 && nextGoodwill >= 50
          ? 'historic_accord'
          : 'ratified';
    } else {
      nextStatus = 'deadlock';
    }
  } else if (nextConsensus >= session.targetConsensus && session.round >= session.maxRounds - 1 && nextGoodwill >= 65) {
    // Early ratification triumph when threshold is strongly cleared in Round 3+
    nextStatus = nextConsensus >= session.targetConsensus + 10 ? 'historic_accord' : 'ratified';
  } else {
    nextRound = session.round + 1;
    nextCrisis = pickNextCrisis(nextUsedCrisisIds, rng);
    nextUsedCrisisIds.push(nextCrisis.id);
  }

  const progressed:DiplomaticSummitSession={
      ...session,
      round: nextRound,
      consensus: nextConsensus,
      goodwill: nextGoodwill,
      leverage: nextLeverage,
      projectedAnnualDividend: nextDividend,
      projectedCorruptionDelta: session.projectedCorruptionDelta + corruptionAdd,
      projectedHeatDelta: session.projectedHeatDelta + heatAdd,
      concessionsMade: session.concessionsMade + concessionsAdd,
      currentCrisis: nextCrisis,
      usedCrisisIds: nextUsedCrisisIds,
      roundLog: [...session.roundLog, logEntry],
      status: nextStatus,
  };
  if(session.publicOffice){const issued=publicSessions.get(session)!;publicSessions.set(progressed,{signature:issued.signature,fingerprint:JSON.stringify(progressed)});publicSessions.delete(session);}
  return {session:progressed,error:null};
}

export function autoResolveDiplomaticSummit(
  session: DiplomaticSummitSession,
  state: CharacterState,
  catalog?: GameCatalog,
  rng: RngFn = Math.random
): DiplomaticSummitSession {
  let current = session;
  let safety = 0;
  while (current.status === 'in_progress' && safety < 6) {
    safety += 1;
    const crisisCounter = current.currentCrisis.counterTactic;
    let chosen: DiplomaticTacticId = 'principled_persuasion';

    if (current.goodwill <= 28) {
      chosen = 'strategic_concession';
    } else if (
      crisisCounter === 'executive_force_command' &&
      current.leverage >= 1 &&
      canUseHighMandateTactic(state, catalog)
    ) {
      chosen = 'executive_force_command';
    } else if (crisisCounter === 'backchannel_leverage' && current.leverage >= 1) {
      chosen = 'backchannel_leverage';
    } else if (crisisCounter === 'policy_counterdraft' || crisisCounter === 'principled_persuasion' || crisisCounter === 'strategic_concession') {
      chosen = crisisCounter;
    } else {
      chosen = state.stats.intellect >= state.stats.charisma ? 'policy_counterdraft' : 'principled_persuasion';
    }

    const res = playDiplomaticSummitRound(current, chosen, state, catalog, rng);
    if (res.error) break;
    current = res.session;
  }
  return current;
}

export interface CommitSummitResult {
  state: CharacterState;
  success: boolean;
  grade: SummitOutcomeGrade;
  ratifiedTreaty?: RatifiedTreatyRecord;
  message: string;
}

export function commitDiplomaticSummitOutcome(
  state: CharacterState,
  catalog: GameCatalog,
  session: DiplomaticSummitSession,
  rng: RngFn = Math.random
): CommitSummitResult {
  if (session.status === 'in_progress') {
    return {
      state,
      success: false,
      grade: 'deadlock',
      message: 'Finish negotiating all summit rounds before signing or closing the chamber.',
    };
  }

  if(session.publicOffice||((governingAppointment(state,catalog)?.tier??0)>=10))return commitPublicSummit(state,catalog,session);
  const ds = ensureDiplomaticSummitState(state);
  const treatyDef = SUMMIT_DATA.treaties.find((t) => t.id === session.treatyId);
  if (!treatyDef) {
    return { state, success: false, grade: session.status, message: 'Treaty definition not found.' };
  }

  const grade = session.status;
  const succeeded = grade === 'ratified' || grade === 'historic_accord';
  const isHistoric = grade === 'historic_accord';

  if(!activeCounterpart(state,catalog,session.targetFactionId)||!checkDiplomaticSummitAccess(state,catalog).allowed||lifeDecisionBusy(state)||state.credits<session.hostCostCredits||ds.history.some(h=>h.id===session.id))return {state,success:false,grade:session.status,message:'Diplomatic hosting terms no longer permit signing.'};
  const nextCredits = state.credits - session.hostCostCredits;
  const apSpend = spendActionPoint(state, `summit:${session.treatyId}`);
  if(!apSpend.allowed)return {state,success:false,grade:session.status,message:apSpend.message};
  const spentState = apSpend.state;
  const nextActions = spentState.actionsRemaining;

  const clauseLabels = session.selectedClauseIds
    .map((id) => SUMMIT_DATA.clauses.find((c) => c.id === id)?.label)
    .filter((l): l is string => Boolean(l));

  const historyEntry = {
    id: session.id,
    treatyTitle: session.treatyTitle,
    targetFactionId: session.targetFactionId,
    targetFactionName: session.targetFactionName,
    year: state.currentYear,
    grade,
    finalConsensus: session.consensus,
    targetConsensus: session.targetConsensus,
    annualDividend: 0,
  };

  if (!succeeded) {
    const repPenalty = grade === 'walkout' ? -10 : -4;
    const scaled = applyScaledStatMods(spentState, {
      charisma: 1,
      morale: grade === 'walkout' ? -6 : -3,
    });
    const nextRep = {
      ...state.factionRep,
      [session.targetFactionId]: clamp((state.factionRep?.[session.targetFactionId] ?? 0) + repPenalty, -100, 100),
    };
    const nextDs: DiplomaticSummitState = {
      ...ds,
      history: [historyEntry, ...ds.history].slice(0, 24),
      summitsHostedCount: ds.summitsHostedCount + 1,
      summitsHostedThisYear: ds.summitsHostedThisYear + 1,
      lastSummitYear: state.currentYear,
    };

    const headline =
      grade === 'walkout'
        ? `SUMMIT COLLAPSE: ${session.targetFactionName} Delegation Walks Out of ${session.venue.planetName} Talks`
        : `DIPLOMATIC DEADLOCK: ${session.treatyShortLabel} Negotiations Stall Without Ratification`;
    const msg =
      grade === 'walkout'
        ? `${session.envoyName} walked out of ${session.venue.name} after goodwill collapsed (${session.consensus}%/${session.targetConsensus}% Consensus, ${repPenalty} Rep).`
        : `Talks adjourned in deadlock at ${session.consensus}% Consensus (needed ${session.targetConsensus}%). You gained +1 Charisma from floor debate.`;

    const newsItem: HoloNetNewsItem = {
      id: `hn_summit_fail_${session.id}_${Math.floor(rng() * 1000)}`,
      year: state.currentYear,
      eraId: state.eraId,
      category: 'politics',
      headline,
      summary: msg,
      bureau: `${session.venue.planetName} Diplomatic Press Corps`,
      planetId: state.currentPlanetId,
      planetName: session.venue.planetName,
    };

    return {
      state: {
        ...spentState,
        credits: nextCredits,
        actionsRemaining: nextActions,
        factionRep: nextRep,
        stats: scaled.stats,
        statProgress: scaled.statProgress,
        politicalCorruption: clamp((state.politicalCorruption ?? 0) + Math.max(0, session.projectedCorruptionDelta), 0, 100),
        galactic_heat: clamp((state.galactic_heat ?? 0) + Math.max(0, session.projectedHeatDelta), 0, 100),
        diplomaticSummitState: nextDs,
        holoNetNews: [newsItem, ...(state.holoNetNews ?? [])].slice(0, 28),
        chronicle: prependChronicle({
            id: makeMonotonicChronicleId('summit_fail', state.currentYear, state.age, state.chronicle.length + 1),
            year: state.currentYear,
            age: state.age,
            type: 'faction' as const,
            title: grade === 'walkout' ? `Summit Walkout: ${session.treatyShortLabel}` : `Summit Deadlock: ${session.treatyShortLabel}`,
            body: msg,
          }, state.chronicle),
      },
      success: false,
      grade,
      message: msg,
    };
  }

  // RATIFIED OR HISTORIC ACCORD!
  const finalAnnualDividend = 0;
  const finalRepGain = summitOutcomeTerms(session).repGain;
  const ownFactionRepGain = isHistoric ? 14 : 9;
  const meritGain = isHistoric ? 20 : 13;

  const ratifiedRecord: RatifiedTreatyRecord = {
    id: `treaty_${session.id}`,
    treatyId: treatyDef.id,
    title: treatyDef.title,
    shortLabel: treatyDef.shortLabel,
    pillar: treatyDef.pillar,
    targetFactionId: session.targetFactionId,
    targetFactionName: session.targetFactionName,
    venueName: session.venue.name,
    signedYear: state.currentYear,
    expiresYear: isHistoric ? null : state.currentYear + treatyDef.durationYears,
    remainingYears: isHistoric ? null : treatyDef.durationYears,
    annualDividend: finalAnnualDividend,
    clauseLabels,
    postureGranted: treatyDef.postureUpgrade,
    grade,
    linkedDivergenceThreadId: treatyDef.linkedDivergenceThreadId,
  };

  // Replace an older identical treaty with the same target faction if renewed/upgraded
  const filteredActive = ds.activeTreaties.filter(
    (t) => !(t.treatyId === treatyDef.id && t.targetFactionId === session.targetFactionId)
  );

  const nextDs: DiplomaticSummitState = {
    activeTreaties: [ratifiedRecord, ...filteredActive],
    history: [historyEntry, ...ds.history].slice(0, 24),
    summitsHostedCount: ds.summitsHostedCount + 1,
    treatiesRatifiedCount: ds.treatiesRatifiedCount + 1,
    historicAccordsCount: ds.historicAccordsCount + (isHistoric ? 1 : 0),
    summitsHostedThisYear: ds.summitsHostedThisYear + 1,
    lastSummitYear: state.currentYear,
  };

  const scaled = applyScaledStatMods(spentState, {
    charisma: isHistoric ? 5 : 3,
    intellect: isHistoric ? 4 : 2,
    morale: isHistoric ? 10 : 6,
  });

  const nextRep = {
    ...state.factionRep,
    [session.targetFactionId]: clamp((state.factionRep?.[session.targetFactionId] ?? 0) + finalRepGain, -100, 100),
    [state.factionId]: clamp((state.factionRep?.[state.factionId] ?? 0) + ownFactionRepGain, -100, 100),
  };

  // Upgrade galactic diplomatic posture & lift active sieges between the two factions on ceasefire/allied treaties
  const currentPacts = { ...(state.galacticState?.diplomaticPacts ?? {}) };
  const posturePriority: Record<DiplomaticPosture, number> = {
    war: 0,
    neutral: 1,
    ceasefire: 2,
    trade_pact: 3,
    allied: 4,
  };
  const existingPosture: DiplomaticPosture = currentPacts[session.targetFactionId] ?? 'neutral';
  if (posturePriority[treatyDef.postureUpgrade] >= posturePriority[existingPosture] || existingPosture === 'war') {
    currentPacts[session.targetFactionId] = treatyDef.postureUpgrade;
  }

  let nextActiveSieges = state.activeSieges ?? [];
  let siegesLifted = 0;
  if (
    treatyDef.postureUpgrade === 'ceasefire' ||
    treatyDef.postureUpgrade === 'allied'
  ) {
    const before = nextActiveSieges.length;
    nextActiveSieges = nextActiveSieges.filter(
      (s) =>
        !(
          (s.attackerFactionId === state.factionId && s.defenderFactionId === session.targetFactionId) ||
          (s.attackerFactionId === session.targetFactionId && s.defenderFactionId === state.factionId)
        )
    );
    siegesLifted = before - nextActiveSieges.length;
  }

  const headline = isHistoric
    ? `HISTORIC ACCORD: ${state.name} Seals Permanent ${treatyDef.shortLabel} With ${session.targetFactionName}!`
    : `TREATY RATIFIED: ${treatyDef.shortLabel} Signed With ${session.targetFactionName} at ${session.venue.planetName}`;
  const siegeNote = siegesLifted > 0 ? ` ${siegesLifted} active sector siege(s) immediately lifted!` : '';
  const durationNote = isHistoric ? 'Permanent Historic Accord' : `${treatyDef.durationYears}-year pact`;
  const msg = `${isHistoric ? 'Historic Accord' : 'Treaty Ratified'}! "${treatyDef.title}" signed with ${session.targetFactionName} (${durationNote}, no household dividend, +${finalRepGain} Rep, +${meritGain} Merit).${siegeNote}`;

  const newsItem: HoloNetNewsItem = {
    id: `hn_summit_win_${session.id}_${Math.floor(rng() * 1000)}`,
    year: state.currentYear,
    eraId: state.eraId,
    category: 'politics',
    headline,
    summary: msg,
    bureau: `${session.venue.planetName} Diplomatic Press Corps`,
    planetId: state.currentPlanetId,
    planetName: session.venue.planetName,
  };

  let nextState: CharacterState = {
    ...spentState,
    credits: nextCredits,
    actionsRemaining: nextActions,
    promotionMerit: clamp((state.promotionMerit ?? 0) + meritGain, 0, 100),
    politicalCorruption: clamp((state.politicalCorruption ?? 0) + session.projectedCorruptionDelta, 0, 100),
    galactic_heat: clamp((state.galactic_heat ?? 0) + session.projectedHeatDelta, 0, 100),
    factionRep: nextRep,
    stats: scaled.stats,
    statProgress: scaled.statProgress,
    activeSieges: nextActiveSieges,
    galacticState: state.galacticState
      ? {
          ...state.galacticState,
          diplomaticPacts: currentPacts,
        }
      : state.galacticState,
    diplomaticSummitState: nextDs,
    holoNetNews: [newsItem, ...(state.holoNetNews ?? [])].slice(0, 28),
    chronicle: prependChronicle({
        id: makeMonotonicChronicleId('summit_ratify', state.currentYear, state.age, state.chronicle.length + 1),
        year: state.currentYear,
        age: state.age,
        type: 'milestone' as const,
        title: isHistoric ? `Historic Accord: ${treatyDef.shortLabel}` : `Treaty Ratified: ${treatyDef.shortLabel}`,
        body: msg,
      }, state.chronicle),
  };

  // Feed the linked Canon Divergence historical thread!
  nextState = recordDivergenceInput(
    nextState,
    {
      source: 'diplomatic_summit',
      threadId: treatyDef.linkedDivergenceThreadId,
      pressureDelta: isHistoric
        ? session.projectedDivergenceBonus + 6
        : session.projectedDivergenceBonus,
      divergenceDelta: isHistoric ? 7 : 4,
      summary: headline,
    },
    catalog
  );

  return {
    state: nextState,
    success: true,
    grade,
    ratifiedTreaty: ratifiedRecord,
    message: msg,
  };
}

/** Settle real public negotiation outcomes separately from the historical
 * personal diplomatic career minigame. Never award office, merit or dividends. */
function commitPublicSummit(state:CharacterState,catalog:GameCatalog,session:DiplomaticSummitSession):CommitSummitResult{
 const q=verifyPublicSession(state,catalog,session),source=session.publicOffice,def=SUMMIT_DATA.treaties.find(t=>t.id===session.treatyId),ds=ensureDiplomaticSummitState(state);
 const reject=(message:string):CommitSummitResult=>({state,success:false,grade:'deadlock',message});
 if(!q||!source||!def||session.status==='in_progress'||ds.history.some(h=>h.id===session.id)||ds.summitsHostedThisYear>=MAX_SUMMITS_PER_YEAR)return reject('No current genuine completed public summit; review the current terms.');
 const paid=spendSovereignPublicExpense(state,catalog,q);if(!paid.success)return reject(paid.message);
 const ap=spendActionPoint(paid.state,`public-summit:${def.id}`);if(!ap.allowed)return reject(ap.message);
 publicSessions.delete(session);
 const grade=session.status,ok=grade==='ratified'||grade==='historic_accord';
 const history={id:session.id,treatyTitle:def.title,targetFactionId:session.targetFactionId,targetFactionName:session.targetFactionName,year:state.currentYear,grade,finalConsensus:session.consensus,targetConsensus:session.targetConsensus,annualDividend:0};
 const years=summitOutcomeTerms(session).years??def.durationYears;
 const record:RatifiedTreatyRecord|undefined=ok?{id:`treaty_${session.id}`,treatyId:def.id,title:def.title,shortLabel:def.shortLabel,pillar:def.pillar,targetFactionId:session.targetFactionId,targetFactionName:session.targetFactionName,venueName:session.venue.name,signedYear:state.currentYear,expiresYear:state.currentYear+years,remainingYears:years,annualDividend:0,clauseLabels:session.selectedClauseIds.map(id=>SUMMIT_DATA.clauses.find(c=>c.id===id)?.label).filter((s):s is string=>!!s),postureGranted:def.postureUpgrade,grade:grade as RatifiedTreatyRecord['grade'],linkedDivergenceThreadId:def.linkedDivergenceThreadId,publicSource:source}:undefined;
 const g=ensureGalacticTimelineState(state,catalog),nextPacts=record?{...g.diplomaticPacts,[record.targetFactionId]:record.postureGranted}:g.diplomaticPacts;
 const msg=ok?`Ratified ${def.title} at ${session.venue.planetName} for ${years} years. ${q.cost.toLocaleString()} public credits paid; no household dividend or territory transfer. Local implementation is a separate quoted decision.`:`Negotiation ${grade} at ${session.venue.planetName}. ${q.cost.toLocaleString()} public hosting credits spent; no treaty established.`;
 const next={...ap.state,sovereignAgenda:applyRegimeStabilityBoost(ap.state,catalog,ok?2:-2),galacticState:{...g,diplomaticPacts:nextPacts},diplomaticSummitState:{...ds,activeTreaties:record?[record,...ds.activeTreaties.filter(t=>t.targetFactionId!==record.targetFactionId||t.treatyId!==record.treatyId)].slice(0,48):ds.activeTreaties,history:[history,...ds.history].slice(0,24),summitsHostedCount:ds.summitsHostedCount+1,summitsHostedThisYear:ds.summitsHostedThisYear+1,lastSummitYear:state.currentYear,treatiesRatifiedCount:ds.treatiesRatifiedCount+Number(ok),historicAccordsCount:ds.historicAccordsCount+Number(grade==='historic_accord')},chronicle:prependChronicle({id:makeMonotonicChronicleId('public_summit',state.currentYear,state.age,ap.state.chronicle.length+1),year:state.currentYear,age:state.age,type:'faction' as const,title:ok?'Public agreement ratified':'Public negotiation concluded',body:msg},ap.state.chronicle)};
 return {state:next,success:ok,grade,ratifiedTreaty:record,message:msg};
}

export function renewActiveTreaty(
  state: CharacterState,
  catalog: GameCatalog,
  treatyRecordId: string
): { state: CharacterState; success: boolean; message: string } {
  const gate = checkDiplomaticSummitAccess(state, catalog);
  if (!gate.allowed) {
    return { state, success: false, message: gate.reason ?? 'Not eligible to renew treaties.' };
  }
  const ds = ensureDiplomaticSummitState(state);
  const existing = ds.activeTreaties.find((t) => t.id === treatyRecordId);
  if (!existing) {
    return { state, success: false, message: 'Active treaty not found.' };
  }
  if(!activeCounterpart(state,catalog,existing.targetFactionId))return {state,success:false,message:"Counterpart no longer active."};
  if(existing.publicSource)return {state,success:false,message:'Public treaty terms must be renegotiated through the actual governing summit; no private renewal or abrogation.'};
  if (existing.remainingYears === null) {
    return { state, success: false, message: `"${existing.shortLabel}" is already a permanent Historic Accord.` };
  }
  const renewCost = 3500;
  if (state.credits < renewCost) {
    return { state, success: false, message: `Requires ${renewCost.toLocaleString()} cr in diplomatic registry fees.` };
  }

  const nextRemaining = existing.remainingYears + 6;
  const nextTreaties = ds.activeTreaties.map((t) =>
    t.id === treatyRecordId
      ? {
          ...t,
          remainingYears: nextRemaining,
          expiresYear: state.currentYear + nextRemaining,
        }
      : t
  );
  const msg = `Renewed "${existing.title}" with ${existing.targetFactionName} for +6 galactic years (${nextRemaining} yr remaining, +5 Rep).`;
  return {
    state: {
      ...state,
      credits: state.credits - renewCost,
      factionRep: {
        ...state.factionRep,
        [existing.targetFactionId]: clamp((state.factionRep?.[existing.targetFactionId] ?? 0) + 5, -100, 100),
      },
      diplomaticSummitState: {
        ...ds,
        activeTreaties: nextTreaties,
      },
      chronicle: prependChronicle({
          id: makeMonotonicChronicleId('treaty_renew', state.currentYear, state.age, state.chronicle.length + 1),
          year: state.currentYear,
          age: state.age,
          type: 'faction' as const,
          title: `Treaty Renewed: ${existing.shortLabel}`,
          body: msg,
        }, state.chronicle),
    },
    success: true,
    message: msg,
  };
}

export function abrogateActiveTreaty(
  state: CharacterState,
  treatyRecordId: string
): { state: CharacterState; success: boolean; message: string } {
  const ds = ensureDiplomaticSummitState(state);
  const existing = ds.activeTreaties.find((t) => t.id === treatyRecordId);
  if (!existing) {
    return { state, success: false, message: 'Active treaty not found.' };
  }
  if(existing.publicSource)return {state,success:false,message:'Public treaty terms must be renegotiated through the actual governing summit; no private renewal or abrogation.'};

  const nextTreaties = ds.activeTreaties.filter((t) => t.id !== treatyRecordId);
  const nextPacts = { ...(state.galacticState?.diplomaticPacts ?? {}) };
  const stillHasOtherTreaty = nextTreaties.some((t) => t.targetFactionId === existing.targetFactionId);
  if (!stillHasOtherTreaty && nextPacts[existing.targetFactionId]) {
    nextPacts[existing.targetFactionId] = 'neutral';
  }

  const msg = `Formally abrogated "${existing.title}" with ${existing.targetFactionName} (-14 Rep, +5 Galactic Heat).`;
  return {
    state: {
      ...state,
      galactic_heat: clamp((state.galactic_heat ?? 0) + 5, 0, 100),
      factionRep: {
        ...state.factionRep,
        [existing.targetFactionId]: clamp((state.factionRep?.[existing.targetFactionId] ?? 0) - 14, -100, 100),
      },
      galacticState: state.galacticState
        ? {
            ...state.galacticState,
            diplomaticPacts: nextPacts,
          }
        : state.galacticState,
      diplomaticSummitState: {
        ...ds,
        activeTreaties: nextTreaties,
      },
      chronicle: prependChronicle({
          id: makeMonotonicChronicleId('treaty_abrogate', state.currentYear, state.age, state.chronicle.length + 1),
          year: state.currentYear,
          age: state.age,
          type: 'warning' as const,
          title: `Treaty Abrogated: ${existing.shortLabel}`,
          body: msg,
        }, state.chronicle),
    },
    success: true,
    message: msg,
  };
}

export function tickDiplomaticSummitsOnAgeUp(
  state: CharacterState,
  nextYear: number,
  nextAge: number
): {
  diplomaticSummitState: DiplomaticSummitState | undefined;
  expiredChronicleEntries: CharacterState['chronicle'];
} {
  const existing = state.diplomaticSummitState;
  if (!existing) {
    return { diplomaticSummitState: undefined, expiredChronicleEntries: [] };
  }

  const expiredChronicleEntries: CharacterState['chronicle'] = [];
  const remainingTreaties: RatifiedTreatyRecord[] = [];

  for (const treaty of existing.activeTreaties) {
    if (treaty.remainingYears === null) {
      remainingTreaties.push(treaty);
      continue;
    }
    const nextRem = treaty.remainingYears - 1;
    if (nextRem <= 0) {
      expiredChronicleEntries.push({
        id: makeMonotonicChronicleId('treaty_expire', nextYear, nextAge, expiredChronicleEntries.length + 1),
        year: nextYear,
        age: nextAge,
        type: 'faction',
        title: `Treaty Expired: ${treaty.shortLabel}`,
        body: `Your ${treaty.title} with ${treaty.targetFactionName} reached the end of its statutory term. Convene a new diplomatic summit to negotiate a successor accord.`,
      });
    } else {
      remainingTreaties.push({
        ...treaty,
        remainingYears: nextRem,
      });
    }
  }

  return {
    diplomaticSummitState: {
      ...existing,
      activeTreaties: remainingTreaties,
      summitsHostedThisYear: 0,
    },
    expiredChronicleEntries,
  };
}

export function inheritDiplomaticSummitsForHeir(
  parentState: CharacterState
): DiplomaticSummitState | undefined {
  const existing = parentState.diplomaticSummitState;
  if (!existing) return undefined;

  const inheritedTreaties = existing.activeTreaties
    .filter((t) => !t.publicSource&&(t.grade === 'historic_accord' || (t.remainingYears ?? 0) >= 3))
    .map((t) => ({
      ...t,
      annualDividend: 0,
      inherited: true,
    }));

  return {
    activeTreaties: inheritedTreaties,
    history: existing.history.slice(0, 12),
    summitsHostedCount: 0,
    treatiesRatifiedCount: inheritedTreaties.length,
    historicAccordsCount: inheritedTreaties.filter((t) => t.grade === 'historic_accord').length,
    summitsHostedThisYear: 0,
    lastSummitYear: null,
  };
}
