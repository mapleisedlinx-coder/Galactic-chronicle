import { getCurrentPlanet, getEraById, getFactionById, getJobById } from './catalogIndex';
import { clamp, makeLogId } from './enginePrimitives';
import { getTierAuthorityProfile } from './governance/authority';
import { ensureGalacticTimelineState } from './governance/timeline';
import type {
  CareerAuthorityTrack,
  CharacterState,
  ChronicleEntry,
  GameCatalog,
} from './types';

export type SovereignStabilityBandId = 'secure' | 'steady' | 'strained' | 'crisis';

export interface SovereignStabilityBand {
  id: SovereignStabilityBandId;
  label: string;
  tone: 'sage' | 'ice' | 'amber' | 'red';
  summary: string;
}

export interface SovereignAgendaHistoryEntry {
  year: number;
  age: number;
  agendaId: string;
  agendaTitle: string;
  choiceId: string;
  choiceLabel: string;
  stabilityDelta: number;
  outcomeSummary: string;
}

export interface SovereignAgendaState {
  stabilityScore: number;
  resolvedYear: number | null;
  resolvedAgendaId: string | null;
  resolvedChoiceId: string | null;
  resolvedOutcomeSummary: string | null;
  stableYearsStreak: number;
  history: SovereignAgendaHistoryEntry[];
}

export interface SovereignAgendaChoice {
  id: string;
  label: string;
  stance: string;
  detail: string;
  creditDelta: number;
  stabilityDelta: number;
  hegemonyDelta: number;
  repDelta: number;
  heatDelta: number;
  moraleDelta: number;
  affordable: boolean;
  previewParts: string[];
}

export interface YearlySovereignAgendaItem {
  id: string;
  title: string;
  kicker: string;
  briefing: string;
  isEmergency: boolean;
  track: CareerAuthorityTrack;
  choices: SovereignAgendaChoice[];
}

export interface YearlySovereignAgendaSnapshot {
  unlocked: boolean;
  unlockReason: string | null;
  effectiveTier: number;
  stabilityScore: number;
  stabilityBand: SovereignStabilityBand;
  stableYearsStreak: number;
  resolvedThisYear: boolean;
  resolvedChoiceId: string | null;
  resolvedOutcomeSummary: string | null;
  agenda: YearlySovereignAgendaItem | null;
  recentHistory: SovereignAgendaHistoryEntry[];
}

export const SOVEREIGN_AGENDA_MIN_TIER = 10;

export function getSovereignStabilityBand(score: number): SovereignStabilityBand {
  const s = clamp(Math.round(score), 0, 100);
  if (s >= 75) {
    return {
      id: 'secure',
      label: 'Secure',
      tone: 'sage',
      summary: 'Your institutions hold firm authority across loyal sectors.',
    };
  }
  if (s >= 55) {
    return {
      id: 'steady',
      label: 'Steady',
      tone: 'ice',
      summary: 'Governance is holding, though rival blocs watch for weakness.',
    };
  }
  if (s >= 35) {
    return {
      id: 'strained',
      label: 'Strained',
      tone: 'amber',
      summary: 'Sector unrest and cabinet friction demand decisive stewardship.',
    };
  }
  return {
    id: 'crisis',
    label: 'Crisis',
    tone: 'red',
    summary: 'Your rule is fracturing—emergency stabilization is critical.',
  };
}

export function computeBaselineStabilityScore(
  state: CharacterState,
  catalog: GameCatalog
): number {
  const gState = ensureGalacticTimelineState(state, catalog);
  const hegemony = gState.factionPowerBalance[state.factionId] ?? 50;
  const rep = state.factionRep[state.factionId] ?? 0;
  const heat = state.galactic_heat ?? 0;
  const policiesCount = state.commandState?.activePolicyIds?.length ?? 0;
  const raw =
    48 +
    Math.round((hegemony - 50) * 0.45) +
    Math.round(rep * 0.18) -
    Math.round(heat * 0.28) +
    Math.min(12, policiesCount * 3);
  return clamp(raw, 20, 92);
}

export function readSovereignAgendaState(
  raw: unknown
): SovereignAgendaState | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const obj = raw as Partial<SovereignAgendaState>;
  if (typeof obj.stabilityScore !== 'number' || !Number.isFinite(obj.stabilityScore)) {
    return undefined;
  }
  const history = Array.isArray(obj.history)
    ? obj.history
        .filter(
          (entry): entry is SovereignAgendaHistoryEntry =>
            Boolean(entry) &&
            typeof entry === 'object' &&
            typeof entry.year === 'number' &&
            typeof entry.agendaId === 'string' &&
            typeof entry.choiceId === 'string'
        )
        .slice(0, 12)
    : [];
  return {
    stabilityScore: clamp(Math.round(obj.stabilityScore), 0, 100),
    resolvedYear: typeof obj.resolvedYear === 'number' ? obj.resolvedYear : null,
    resolvedAgendaId: typeof obj.resolvedAgendaId === 'string' ? obj.resolvedAgendaId : null,
    resolvedChoiceId: typeof obj.resolvedChoiceId === 'string' ? obj.resolvedChoiceId : null,
    resolvedOutcomeSummary:
      typeof obj.resolvedOutcomeSummary === 'string' ? obj.resolvedOutcomeSummary : null,
    stableYearsStreak:
      typeof obj.stableYearsStreak === 'number' && obj.stableYearsStreak >= 0
        ? Math.floor(obj.stableYearsStreak)
        : 0,
    history,
  };
}

export function ensureSovereignAgendaState(
  state: CharacterState,
  catalog: GameCatalog
): SovereignAgendaState {
  const existing = readSovereignAgendaState(state.sovereignAgenda);
  if (existing) return existing;
  return {
    stabilityScore: computeBaselineStabilityScore(state, catalog),
    resolvedYear: null,
    resolvedAgendaId: null,
    resolvedChoiceId: null,
    resolvedOutcomeSummary: null,
    stableYearsStreak: 0,
    history: [],
  };
}

interface AgendaTemplateChoice {
  id: string;
  label: string;
  stance: string;
  detail: string;
  baseCredits: number; // negative = cost, positive = treasury gain
  stabilityDelta: number;
  hegemonyDelta: number;
  repDelta: number;
  heatDelta: number;
  moraleDelta: number;
}

interface AgendaTemplate {
  id: string;
  title: string;
  kicker: string;
  buildBriefing: (ctx: {
    faction: string;
    planet: string;
    era: string;
    office: string;
  }) => string;
  choices: [AgendaTemplateChoice, AgendaTemplateChoice, AgendaTemplateChoice];
}

const EMERGENCY_AGENDAS: AgendaTemplate[] = [
  {
    id: 'crisis_sector_mutiny',
    title: 'Outer Garrison Stand-Down',
    kicker: 'STABILITY CRISIS',
    buildBriefing: ({ faction, planet }) =>
      `Commanders stationed beyond ${planet} have halted patrol sweeps, warning that ${faction} supply lines and pay chests are stretched to the breaking point.`,
    choices: [
      {
        id: 'emergency_stipend',
        label: 'Release Emergency War Chest',
        stance: 'Treasury Stabilizer',
        detail: 'Wire immediate hazard pay and fuel reserves to restore command discipline.',
        baseCredits: -3000,
        stabilityDelta: 16,
        hegemonyDelta: 4,
        repDelta: 5,
        heatDelta: -4,
        moraleDelta: 4,
      },
      {
        id: 'parley_officers',
        label: 'Convene Officer Conclave',
        stance: 'Negotiated Reset',
        detail: 'Grant regional commanders rotation relief without draining the treasury.',
        baseCredits: 0,
        stabilityDelta: 9,
        hegemonyDelta: -2,
        repDelta: 3,
        heatDelta: -2,
        moraleDelta: 2,
      },
      {
        id: 'martial_crackdown',
        label: 'Order Loyalty Purge',
        stance: 'Iron Mandate',
        detail: 'Seize rogue depots and replace dissenters—seizing funds at the cost of fierce backlash.',
        baseCredits: 1800,
        stabilityDelta: 11,
        hegemonyDelta: 5,
        repDelta: -6,
        heatDelta: 10,
        moraleDelta: -4,
      },
    ],
  },
  {
    id: 'crisis_cabinet_schism',
    title: 'Inner Council Schism',
    kicker: 'STABILITY CRISIS',
    buildBriefing: ({ faction, office }) =>
      `Senior deputies within ${faction} are quietly circulating a rival charter challenging your mandate as ${office}. If left unchecked, regional governors will hedge their loyalty.`,
    choices: [
      {
        id: 'patronage_accord',
        label: 'Secure Loyalists with Grants',
        stance: 'Coalition Patronage',
        detail: 'Fund allied sector seats to isolate the dissenting bloc before a formal vote.',
        baseCredits: -2800,
        stabilityDelta: 15,
        hegemonyDelta: 3,
        repDelta: 6,
        heatDelta: -3,
        moraleDelta: 3,
      },
      {
        id: 'power_sharing',
        label: 'Sign Shared Charter',
        stance: 'Constitutional Compromise',
        detail: 'Cede ceremonial oversight to calm the council while preserving core executive authority.',
        baseCredits: 0,
        stabilityDelta: 10,
        hegemonyDelta: -3,
        repDelta: 4,
        heatDelta: -4,
        moraleDelta: 2,
      },
      {
        id: 'dissolve_bloc',
        label: 'Dissolve Rival Committees',
        stance: 'Executive Decree',
        detail: 'Strip plotters of assets and centralize command directly under your desk.',
        baseCredits: 1500,
        stabilityDelta: 8,
        hegemonyDelta: 6,
        repDelta: -7,
        heatDelta: 9,
        moraleDelta: -2,
      },
    ],
  },
  {
    id: 'crisis_supply_collapse',
    title: 'Hyperlane Supply Collapse',
    kicker: 'STABILITY CRISIS',
    buildBriefing: ({ planet, era }) =>
      `Pirate raids and tariff disputes across ${planet}’s trade lanes have choked food and tibanna deliveries during ${era}, sparking street protests across key worlds.`,
    choices: [
      {
        id: 'subsidize_convoys',
        label: 'Subsidize Escort Convoys',
        stance: 'Civic Relief',
        detail: 'Underwrite armed freighters and open emergency granaries across affected sectors.',
        baseCredits: -2600,
        stabilityDelta: 15,
        hegemonyDelta: 4,
        repDelta: 7,
        heatDelta: -4,
        moraleDelta: 5,
      },
      {
        id: 'open_free_ports',
        label: 'Suspend Sector Tariffs',
        stance: 'Market Relief',
        detail: 'Lift customs levies for a year so independent merchants flood markets with staples.',
        baseCredits: 0,
        stabilityDelta: 9,
        hegemonyDelta: -2,
        repDelta: 4,
        heatDelta: -2,
        moraleDelta: 3,
      },
      {
        id: 'requisition_cargo',
        label: 'Requisition Private Freight',
        stance: 'State Command',
        detail: 'Commandeer corporate haulers for state convoys and levy emergency port fees.',
        baseCredits: 2200,
        stabilityDelta: 6,
        hegemonyDelta: 5,
        repDelta: -5,
        heatDelta: 8,
        moraleDelta: -3,
      },
    ],
  },
];

const TRACK_AGENDAS: Record<CareerAuthorityTrack, AgendaTemplate[]> = {
  political: [
    {
      id: 'senate_budget_accord',
      title: 'Galactic Treasury Appropriation',
      kicker: 'YEARLY SOVEREIGN AGENDA',
      buildBriefing: ({ faction, planet }) =>
        `Delegations from ${planet} and the Rim are deadlocked over ${faction}’s annual budget—pitting core infrastructure against frontier defense.`,
      choices: [
        {
          id: 'fund_infrastructure',
          label: 'Co-Fund Core & Rim Relief',
          stance: 'Consensus Accord',
          detail: 'Bridge the shortfall from executive reserves to cement cross-sector loyalty.',
          baseCredits: -2200,
          stabilityDelta: 11,
          hegemonyDelta: 4,
          repDelta: 6,
          heatDelta: -3,
          moraleDelta: 3,
        },
        {
          id: 'balanced_compromise',
          label: 'Broker Split Committee Bill',
          stance: 'Balanced Mandate',
          detail: 'Hold spending neutral and trade committee chairmanships to pass the bill cleanly.',
          baseCredits: 0,
          stabilityDelta: 6,
          hegemonyDelta: 2,
          repDelta: 3,
          heatDelta: -1,
          moraleDelta: 1,
        },
        {
          id: 'levy_sector_surtax',
          label: 'Enact Rim Trade Surtax',
          stance: 'Treasury Surplus',
          detail: 'Fill state coffers through mandatory transit tariffs despite sharp frontier resentment.',
          baseCredits: 3200,
          stabilityDelta: -6,
          hegemonyDelta: 3,
          repDelta: -4,
          heatDelta: 6,
          moraleDelta: -1,
        },
      ],
    },
    {
      id: 'senate_autonomy_petition',
      title: 'Mid-Rim Autonomy Charter',
      kicker: 'YEARLY SOVEREIGN AGENDA',
      buildBriefing: ({ faction, era }) =>
        `A coalition of twenty systems wants broader local taxation rights under ${faction} during ${era}, testing how tightly your administration holds the center.`,
      choices: [
        {
          id: 'charter_investment',
          label: 'Ratify Federated Charter',
          stance: 'Federal Compact',
          detail: 'Pair local governance with loyalist oversight grants to lock in long-term calm.',
          baseCredits: -1800,
          stabilityDelta: 10,
          hegemonyDelta: 2,
          repDelta: 7,
          heatDelta: -4,
          moraleDelta: 4,
        },
        {
          id: 'table_commission',
          label: 'Appoint Review Commission',
          stance: 'Measured Delay',
          detail: 'Keep the status quo intact while giving petitioners a formal voice in hearings.',
          baseCredits: 0,
          stabilityDelta: 4,
          hegemonyDelta: 1,
          repDelta: 2,
          heatDelta: 0,
          moraleDelta: 0,
        },
        {
          id: 'centralize_governors',
          label: 'Affirm Direct Governorships',
          stance: 'Central Hegemony',
          detail: 'Reject autonomy outright and tighten executive control over sector revenue.',
          baseCredits: 2400,
          stabilityDelta: -5,
          hegemonyDelta: 6,
          repDelta: -4,
          heatDelta: 6,
          moraleDelta: -1,
        },
      ],
    },
    {
      id: 'senate_audit_inquiry',
      title: 'Procurement Audit Tribunal',
      kicker: 'YEARLY SOVEREIGN AGENDA',
      buildBriefing: ({ faction, office }) =>
        `Whistleblowers have flagged inflated shipyard contracts tied to influential ${faction} donors, putting your credibility as ${office} under HoloNet scrutiny.`,
      choices: [
        {
          id: 'public_restitution',
          label: 'Enforce Full Restitution',
          stance: 'Clean Governance',
          detail: 'Claw back excess fees and reimburse affected worlds—earning wide public trust.',
          baseCredits: -1400,
          stabilityDelta: 9,
          hegemonyDelta: 2,
          repDelta: 7,
          heatDelta: -5,
          moraleDelta: 4,
        },
        {
          id: 'quiet_settlement',
          label: 'Negotiate Sealed Rebates',
          stance: 'Pragmatic Settlement',
          detail: 'Quietly recover contractor rebates without fracturing your governing coalition.',
          baseCredits: 1200,
          stabilityDelta: 4,
          hegemonyDelta: 2,
          repDelta: 1,
          heatDelta: 2,
          moraleDelta: 1,
        },
        {
          id: 'bury_tribunal',
          label: 'Classify Audit & Levy Fine',
          stance: 'Shadow Leverage',
          detail: 'Seal the inquiry in exchange for a hefty discretionary contribution to your office.',
          baseCredits: 3600,
          stabilityDelta: -7,
          hegemonyDelta: 4,
          repDelta: -5,
          heatDelta: 8,
          moraleDelta: -2,
        },
      ],
    },
  ],
  military: [
    {
      id: 'military_fleet_readiness',
      title: 'Sector Fleet Overhaul Directive',
      kicker: 'YEARLY SOVEREIGN AGENDA',
      buildBriefing: ({ faction, planet }) =>
        `Battle group commanders orbiting ${planet} report aging hyperdrives across ${faction}’s cruiser screen just as rival border probes intensify.`,
      choices: [
        {
          id: 'full_drydock_refit',
          label: 'Authorize Full Drydock Refit',
          stance: 'Force Superiority',
          detail: 'Commit heavy funds to modernize cruisers and fortify orbital command relays.',
          baseCredits: -2800,
          stabilityDelta: 11,
          hegemonyDelta: 7,
          repDelta: 5,
          heatDelta: -2,
          moraleDelta: 4,
        },
        {
          id: 'staggered_rotation',
          label: 'Run Staggered Patrol Refits',
          stance: 'Disciplined Readiness',
          detail: 'Cycle squadrons through maintenance gradually without straining reserves.',
          baseCredits: 0,
          stabilityDelta: 6,
          hegemonyDelta: 3,
          repDelta: 2,
          heatDelta: 0,
          moraleDelta: 2,
        },
        {
          id: 'requisition_shipyards',
          label: 'Levy Shipyard War Quota',
          stance: 'War Economy',
          detail: 'Compel private yards to deliver hulls at fixed state rates and surplus salvage fees.',
          baseCredits: 2600,
          stabilityDelta: -5,
          hegemonyDelta: 6,
          repDelta: -4,
          heatDelta: 7,
          moraleDelta: -2,
        },
      ],
    },
    {
      id: 'military_border_doctrine',
      title: 'Frontier Patrol Doctrine',
      kicker: 'YEARLY SOVEREIGN AGENDA',
      buildBriefing: ({ faction, era }) =>
        `Outer border sectors demand clearer rules of engagement during ${era}: aggressive interdiction could deter raiders or inflame neutral star systems against ${faction}.`,
      choices: [
        {
          id: 'escort_corridors',
          label: 'Guarantee Safe Trade Corridors',
          stance: 'Shield Doctrine',
          detail: 'Fund permanent convoy escorts to win civilian trust and calm frontier governors.',
          baseCredits: -2000,
          stabilityDelta: 10,
          hegemonyDelta: 4,
          repDelta: 6,
          heatDelta: -4,
          moraleDelta: 3,
        },
        {
          id: 'calibrated_deterrence',
          label: 'Hold Border Listening Posts',
          stance: 'Forward Intelligence',
          detail: 'Focus on sensor picket lines and surgical intercepts rather than occupation.',
          baseCredits: 0,
          stabilityDelta: 5,
          hegemonyDelta: 2,
          repDelta: 3,
          heatDelta: -1,
          moraleDelta: 1,
        },
        {
          id: 'preemptive_blockade',
          label: 'Enforce Preemptive Customs Sweep',
          stance: 'Iron Perimeter',
          detail: 'Seize contraband cargoes along disputed lanes to fund fleet operations.',
          baseCredits: 3000,
          stabilityDelta: -6,
          hegemonyDelta: 7,
          repDelta: -5,
          heatDelta: 8,
          moraleDelta: 0,
        },
      ],
    },
    {
      id: 'military_veteran_charter',
      title: 'Veteran Corps Demobilization',
      kicker: 'YEARLY SOVEREIGN AGENDA',
      buildBriefing: ({ faction, office }) =>
        `Thousands of battle-hardened ${faction} officers are reaching end-of-tour contracts and look directly to ${office} for land grants or command extensions.`,
      choices: [
        {
          id: 'veteran_settlements',
          label: 'Fund Frontier Land Grants',
          stance: 'Loyal Guard',
          detail: 'Settle veterans on strategic rim worlds as a permanent loyalist reserve.',
          baseCredits: -2400,
          stabilityDelta: 12,
          hegemonyDelta: 4,
          repDelta: 6,
          heatDelta: -3,
          moraleDelta: 5,
        },
        {
          id: 'academy_instructors',
          label: 'Absorb Into Training Academies',
          stance: 'Institutional Continuity',
          detail: 'Transition senior veterans into officer academies at budget-neutral cost.',
          baseCredits: 0,
          stabilityDelta: 6,
          hegemonyDelta: 2,
          repDelta: 3,
          heatDelta: -1,
          moraleDelta: 2,
        },
        {
          id: 'mercenary_charters',
          label: 'License Privateer Letters',
          stance: 'Off-Ledger Force',
          detail: 'Collect charter fees from veteran strike outfits operating in rival space.',
          baseCredits: 2800,
          stabilityDelta: -5,
          hegemonyDelta: 5,
          repDelta: -4,
          heatDelta: 7,
          moraleDelta: -1,
        },
      ],
    },
  ],
  force: [
    {
      id: 'force_sanctuary_mandate',
      title: 'Enclave & Reliquary Mandate',
      kicker: 'YEARLY SOVEREIGN AGENDA',
      buildBriefing: ({ faction, planet }) =>
        `An ancient Force vergence near ${planet} has drawn rival pilgrims and political envoys, forcing ${faction}’s high leadership to set its doctrinal stance.`,
      choices: [
        {
          id: 'establish_sanctuary',
          label: 'Consecrate Protected Sanctuary',
          stance: 'Living Harmony',
          detail: 'Endow keepers and defensive wards so the enclave steadies surrounding worlds.',
          baseCredits: -2000,
          stabilityDelta: 11,
          hegemonyDelta: 4,
          repDelta: 7,
          heatDelta: -4,
          moraleDelta: 6,
        },
        {
          id: 'open_council_study',
          label: 'Authorize Joint Archival Study',
          stance: 'Measured Stewardship',
          detail: 'Send senior loremasters to document the vergence without provoking local rulers.',
          baseCredits: 0,
          stabilityDelta: 6,
          hegemonyDelta: 2,
          repDelta: 4,
          heatDelta: -2,
          moraleDelta: 3,
        },
        {
          id: 'claim_exclusive_nexus',
          label: 'Seal Nexus for the Inner Order',
          stance: 'Sovereign Dominion',
          detail: 'Monopolize relics and levy tribute from local houses seeking protection.',
          baseCredits: 2800,
          stabilityDelta: -5,
          hegemonyDelta: 7,
          repDelta: -3,
          heatDelta: 7,
          moraleDelta: 1,
        },
      ],
    },
    {
      id: 'force_initiate_compact',
      title: 'Sector Initiate Compact',
      kicker: 'YEARLY SOVEREIGN AGENDA',
      buildBriefing: ({ faction, era }) =>
        `Planetary courts across ${era} are questioning how ${faction} recruits Force-sensitive youths—threatening either a diplomatic rift or a generational shortage of adepts.`,
      choices: [
        {
          id: 'family_endowment',
          label: 'Endow Voluntary Family Pacts',
          stance: 'Revered Calling',
          detail: 'Grant stipends and visitation charters to families whose children enter training.',
          baseCredits: -2200,
          stabilityDelta: 10,
          hegemonyDelta: 3,
          repDelta: 8,
          heatDelta: -4,
          moraleDelta: 5,
        },
        {
          id: 'regional_envoys',
          label: 'Dispatch Traveling Mentors',
          stance: 'Local Outreach',
          detail: 'Train promising youths at regional enclaves before inviting them to the capital.',
          baseCredits: 0,
          stabilityDelta: 6,
          hegemonyDelta: 2,
          repDelta: 4,
          heatDelta: -1,
          moraleDelta: 2,
        },
        {
          id: 'mandatory_tithe',
          label: 'Enforce Sovereign Adept Tithe',
          stance: 'Absolute Order',
          detail: 'Assert supreme jurisdiction over all sensitives and seize non-compliant estates.',
          baseCredits: 2600,
          stabilityDelta: -6,
          hegemonyDelta: 6,
          repDelta: -5,
          heatDelta: 8,
          moraleDelta: -2,
        },
      ],
    },
    {
      id: 'force_holocron_schism',
      title: 'Forbidden Holocron Debate',
      kicker: 'YEARLY SOVEREIGN AGENDA',
      buildBriefing: ({ faction, office }) =>
        `Senior masters have unearthed a pre-Republic holocron whose teachings divide ${faction}’s inner circle. All eyes turn to ${office} for the final ruling.`,
      choices: [
        {
          id: 'seal_vault_charter',
          label: 'Seal Vault Under Council Key',
          stance: 'Orthodox Unity',
          detail: 'Commission a guarded reliquary to reassure traditionalists and calm factions.',
          baseCredits: -1600,
          stabilityDelta: 10,
          hegemonyDelta: 3,
          repDelta: 5,
          heatDelta: -3,
          moraleDelta: 3,
        },
        {
          id: 'curated_discourse',
          label: 'Permit Supervised Study',
          stance: 'Guided Inquiry',
          detail: 'Allow senior masters to examine fragments under strict council review.',
          baseCredits: 0,
          stabilityDelta: 5,
          hegemonyDelta: 3,
          repDelta: 2,
          heatDelta: 0,
          moraleDelta: 2,
        },
        {
          id: 'weaponize_lore',
          label: 'Claim Holocron Exclusively',
          stance: 'Apex Mastery',
          detail: 'Reserve the holocron’s power and trade diplomatic favors for its insights.',
          baseCredits: 3000,
          stabilityDelta: -6,
          hegemonyDelta: 7,
          repDelta: -4,
          heatDelta: 7,
          moraleDelta: 2,
        },
      ],
    },
  ],
  underworld: [
    {
      id: 'syndicate_tribute_split',
      title: 'Underworld Tribute Settlement',
      kicker: 'YEARLY SOVEREIGN AGENDA',
      buildBriefing: ({ faction, planet }) =>
        `Sub-bosses controlling ${planet}’s spice and hyperlane smuggling rings are disputing ${faction}’s annual cut, threatening a bloody dockside war.`,
      choices: [
        {
          id: 'rebate_enforcers',
          label: 'Share Bonus Cut with Lieutenants',
          stance: 'Iron Loyalty',
          detail: 'Buy airtight crew unity and silence whispers of rival buyouts.',
          baseCredits: -2200,
          stabilityDelta: 12,
          hegemonyDelta: 5,
          repDelta: 6,
          heatDelta: -3,
          moraleDelta: 4,
        },
        {
          id: 'arbitrate_routes',
          label: 'Redraw Smuggling Corridors',
          stance: 'Clean Ledger',
          detail: 'Assign each boss exclusive lanes so everyone earns without spilling blood.',
          baseCredits: 0,
          stabilityDelta: 7,
          hegemonyDelta: 3,
          repDelta: 3,
          heatDelta: -2,
          moraleDelta: 2,
        },
        {
          id: 'squeeze_tribute',
          label: 'Double Annual Tribute',
          stance: 'Ruthless Boss',
          detail: 'Extract maximum credits immediately—daring rivals to test your enforcers.',
          baseCredits: 4200,
          stabilityDelta: -7,
          hegemonyDelta: 5,
          repDelta: -4,
          heatDelta: 8,
          moraleDelta: -1,
        },
      ],
    },
    {
      id: 'syndicate_customs_sweep',
      title: 'Sector Customs Crackdown',
      kicker: 'YEARLY SOVEREIGN AGENDA',
      buildBriefing: ({ faction, era }) =>
        `A newly appointed customs task force in ${era} is scanning freighters tied to ${faction} front companies across three core spaceports.`,
      choices: [
        {
          id: 'buy_inspectors',
          label: 'Put Port Officials on Retainer',
          stance: 'Quiet Shield',
          detail: 'Pay off key customs directors to clear your manifests and cool galactic heat.',
          baseCredits: -2600,
          stabilityDelta: 11,
          hegemonyDelta: 4,
          repDelta: 5,
          heatDelta: -9,
          moraleDelta: 3,
        },
        {
          id: 'reroute_ghost_lanes',
          label: 'Shift Cargo to Ghost Lanes',
          stance: 'Low Profile',
          detail: 'Pause high-risk runs for a season to protect long-term network stability.',
          baseCredits: 0,
          stabilityDelta: 6,
          hegemonyDelta: 1,
          repDelta: 2,
          heatDelta: -5,
          moraleDelta: 1,
        },
        {
          id: 'hijack_impound',
          label: 'Raid Impound Yard',
          stance: 'Bold Heist',
          detail: 'Lift seized luxury cargo straight out from under sector patrol noses.',
          baseCredits: 3800,
          stabilityDelta: -5,
          hegemonyDelta: 6,
          repDelta: 3,
          heatDelta: 11,
          moraleDelta: 3,
        },
      ],
    },
    {
      id: 'syndicate_turf_arbitration',
      title: 'Cantina & Docking Ring Treaty',
      kicker: 'YEARLY SOVEREIGN AGENDA',
      buildBriefing: ({ faction, office }) =>
        `Two allied crime families are on the brink of open blaster fire over starport gambling rights, demanding ${office} rule on behalf of ${faction}.`,
      choices: [
        {
          id: 'joint_clearinghouse',
          label: 'Back Neutral Clearinghouse',
          stance: 'Syndicate Peace',
          detail: 'Co-invest in a shared vault both houses trust, stabilizing the entire sector.',
          baseCredits: -1800,
          stabilityDelta: 10,
          hegemonyDelta: 4,
          repDelta: 6,
          heatDelta: -4,
          moraleDelta: 3,
        },
        {
          id: 'split_concessions',
          label: 'Split Docking & Gaming Rights',
          stance: 'Balanced Deal',
          detail: 'Give one house the cantinas and the other the docking bays at zero cost.',
          baseCredits: 0,
          stabilityDelta: 6,
          hegemonyDelta: 2,
          repDelta: 3,
          heatDelta: -1,
          moraleDelta: 1,
        },
        {
          id: 'seize_concessions',
          label: 'Nationalize Both Rings',
          stance: 'Total Monopoly',
          detail: 'Fold both profit streams straight into your personal syndicate ledger.',
          baseCredits: 3600,
          stabilityDelta: -6,
          hegemonyDelta: 6,
          repDelta: -4,
          heatDelta: 7,
          moraleDelta: -1,
        },
      ],
    },
  ],
  corporate_science: [
    {
      id: 'civilian_guild_charter',
      title: 'Sector Trade Guild Accord',
      kicker: 'YEARLY SOVEREIGN AGENDA',
      buildBriefing: ({ faction, planet }) =>
        `Major shipping syndicates based on ${planet} want binding tariff guarantees from ${faction} before expanding orbital manufacturing.`,
      choices: [
        {
          id: 'co_invest_orbital',
          label: 'Co-Invest in Orbital Yards',
          stance: 'Prosperity Pact',
          detail: 'Anchor long-term stability and civic goodwill with public-private infrastructure.',
          baseCredits: -2400,
          stabilityDelta: 11,
          hegemonyDelta: 5,
          repDelta: 7,
          heatDelta: -3,
          moraleDelta: 4,
        },
        {
          id: 'standard_charter',
          label: 'Ratify Standard Trade Charter',
          stance: 'Steady Commerce',
          detail: 'Keep tariffs predictable and give guilds representation on sector boards.',
          baseCredits: 0,
          stabilityDelta: 6,
          hegemonyDelta: 2,
          repDelta: 3,
          heatDelta: -1,
          moraleDelta: 2,
        },
        {
          id: 'monopoly_licensing',
          label: 'Auction Exclusive Route Licenses',
          stance: 'Treasury Windfall',
          detail: 'Sell single-consortium monopolies for a massive upfront credit surge.',
          baseCredits: 3600,
          stabilityDelta: -6,
          hegemonyDelta: 4,
          repDelta: -4,
          heatDelta: 6,
          moraleDelta: -2,
        },
      ],
    },
    {
      id: 'civilian_droid_labor',
      title: 'Droid Automation Mandate',
      kicker: 'YEARLY SOVEREIGN AGENDA',
      buildBriefing: ({ faction, era }) =>
        `Automated labor droids are displacing dockworkers across ${faction} worlds in ${era}, fueling labor strikes that could stall sector output.`,
      choices: [
        {
          id: 'retraining_fund',
          label: 'Fund Guild Retraining Charter',
          stance: 'Civic Harmony',
          detail: 'Transition workers into technical and fleet-support roles to cement stability.',
          baseCredits: -2000,
          stabilityDelta: 11,
          hegemonyDelta: 3,
          repDelta: 7,
          heatDelta: -4,
          moraleDelta: 5,
        },
        {
          id: 'mixed_quotas',
          label: 'Enact Crew-to-Droid Ratios',
          stance: 'Balanced Labor',
          detail: 'Require mixed organic and droid crews across major spaceports.',
          baseCredits: 0,
          stabilityDelta: 6,
          hegemonyDelta: 2,
          repDelta: 3,
          heatDelta: -1,
          moraleDelta: 2,
        },
        {
          id: 'full_automation',
          label: 'Approve Full Droid Output',
          stance: 'Maximum Dividend',
          detail: 'Collect booming corporate dividends while absorbing sharp worker unrest.',
          baseCredits: 3200,
          stabilityDelta: -6,
          hegemonyDelta: 5,
          repDelta: -5,
          heatDelta: 5,
          moraleDelta: -2,
        },
      ],
    },
    {
      id: 'civilian_rim_relief',
      title: 'Outer Rim Reconstruction Compact',
      kicker: 'YEARLY SOVEREIGN AGENDA',
      buildBriefing: ({ faction, office }) =>
        `Border colonies devastated by recent raids have petitioned ${office} to lead a ${faction}-backed rebuilding initiative.`,
      choices: [
        {
          id: 'marshall_reconstruction',
          label: 'Launch Full Rebuilding Charter',
          stance: 'Beacon of Order',
          detail: 'Fund med-bays, water vaporators, and starport beacons to win lasting loyalty.',
          baseCredits: -2200,
          stabilityDelta: 12,
          hegemonyDelta: 5,
          repDelta: 8,
          heatDelta: -4,
          moraleDelta: 5,
        },
        {
          id: 'credit_guarantees',
          label: 'Underwrite Merchant Loans',
          stance: 'Measured Relief',
          detail: 'Extend sovereign credit guarantees so local guilds rebuild at minimal cost.',
          baseCredits: 0,
          stabilityDelta: 6,
          hegemonyDelta: 3,
          repDelta: 4,
          heatDelta: -2,
          moraleDelta: 2,
        },
        {
          id: 'resource_concessions',
          label: 'Trade Aid for Mining Rights',
          stance: 'Extractive Compact',
          detail: 'Secure lucrative mineral royalties from desperate frontier worlds.',
          baseCredits: 3000,
          stabilityDelta: -5,
          hegemonyDelta: 4,
          repDelta: -4,
          heatDelta: 5,
          moraleDelta: -1,
        },
      ],
    },
  ],
};

function deterministicHash(seed: string): number {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i += 1) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

function getTierScaleFactor(effectiveTier: number): number {
  if (effectiveTier >= 18) return 2.2;
  if (effectiveTier >= 15) return 1.65;
  if (effectiveTier >= 14) return 1.3;
  return 1;
}

function formatChoicePreviews(choice: {
  creditDelta: number;
  stabilityDelta: number;
  hegemonyDelta: number;
  repDelta: number;
  heatDelta: number;
  moraleDelta: number;
}): string[] {
  const parts: string[] = [];
  if (choice.stabilityDelta !== 0) {
    parts.push(`${choice.stabilityDelta > 0 ? '+' : ''}${choice.stabilityDelta} Stability`);
  }
  if (choice.creditDelta !== 0) {
    const abs = Math.abs(choice.creditDelta).toLocaleString();
    parts.push(choice.creditDelta > 0 ? `+${abs} cr` : `-${abs} cr`);
  }
  if (choice.hegemonyDelta !== 0) {
    parts.push(`${choice.hegemonyDelta > 0 ? '+' : ''}${choice.hegemonyDelta}% Hegemony`);
  }
  if (choice.repDelta !== 0) {
    parts.push(`${choice.repDelta > 0 ? '+' : ''}${choice.repDelta} Rep`);
  }
  if (choice.heatDelta !== 0) {
    parts.push(`${choice.heatDelta > 0 ? '+' : ''}${choice.heatDelta} Heat`);
  }
  if (choice.moraleDelta !== 0) {
    parts.push(`${choice.moraleDelta > 0 ? '+' : ''}${choice.moraleDelta} Morale`);
  }
  return parts;
}

function pickAgendaTemplate(
  state: CharacterState,
  track: CareerAuthorityTrack,
  stabilityScore: number,
  lastAgendaId: string | null
): { template: AgendaTemplate; isEmergency: boolean } {
  const isEmergency = stabilityScore < 40;
  const pool = isEmergency
    ? EMERGENCY_AGENDAS
    : TRACK_AGENDAS[track] ?? TRACK_AGENDAS.corporate_science;
  const baseIdx = deterministicHash(`${state.id}:${state.currentYear}:${track}:${isEmergency ? 'e' : 'n'}`) % pool.length;
  let chosen = pool[baseIdx];
  if (pool.length > 1 && lastAgendaId && chosen.id === lastAgendaId) {
    chosen = pool[(baseIdx + 1) % pool.length];
  }
  return { template: chosen, isEmergency };
}

export function getYearlySovereignAgenda(
  state: CharacterState,
  catalog: GameCatalog
): YearlySovereignAgendaSnapshot {
  const profile = getTierAuthorityProfile(state, catalog);
  const gState = ensureGalacticTimelineState(state, catalog);
  const hasDivergentThrone = Boolean(
    gState.timelineMode === 'divergent' &&
      gState.activeAlternateEra &&
      gState.activeAlternateEra.sovereignClaimed !== false
  );
  const effectiveTier = Math.max(
    profile.rankTier,
    profile.effectiveAuthorityTier,
    hasDivergentThrone ? 15 : 0
  );
  const agendaState = ensureSovereignAgendaState(state, catalog);
  const stabilityBand = getSovereignStabilityBand(agendaState.stabilityScore);

  const unlocked =
    state.alive &&
    !state.prison &&
    (effectiveTier >= SOVEREIGN_AGENDA_MIN_TIER || profile.isTrackApex || hasDivergentThrone);

  if (!unlocked) {
    const unlockReason = !state.alive
      ? 'Chronicle concluded.'
      : state.prison
        ? 'Unavailable while incarcerated.'
        : `Reach Rank Tier X (High Command) to convene the Yearly Sovereign Agenda (currently Tier ${effectiveTier}).`;
    return {
      unlocked: false,
      unlockReason,
      effectiveTier,
      stabilityScore: agendaState.stabilityScore,
      stabilityBand,
      stableYearsStreak: agendaState.stableYearsStreak,
      resolvedThisYear: false,
      resolvedChoiceId: null,
      resolvedOutcomeSummary: null,
      agenda: null,
      recentHistory: agendaState.history,
    };
  }

  const resolvedThisYear = agendaState.resolvedYear === state.currentYear;
  const lastDifferentYearAgendaId =
    agendaState.history.find((h) => h.year !== state.currentYear)?.agendaId ?? null;

  const { template, isEmergency } = pickAgendaTemplate(
    state,
    profile.trackCategory,
    agendaState.stabilityScore,
    lastDifferentYearAgendaId
  );

  const factionName = getFactionById(catalog, state.factionId)?.name ?? state.factionId;
  const planetName = getCurrentPlanet(state, catalog)?.name ?? 'the capital sector';
  const eraName = getEraById(catalog, state.eraId)?.name ?? 'this era';
  const office = getJobById(catalog, state.currentJobId)?.title ?? profile.trackTitle;
  const scale = getTierScaleFactor(effectiveTier);

  const choices: SovereignAgendaChoice[] = template.choices.map((c) => {
    const scaledCredits =
      c.baseCredits === 0 ? 0 : Math.round((c.baseCredits * scale) / 100) * 100;
    const affordable = scaledCredits >= 0 || state.credits >= Math.abs(scaledCredits);
    const previewParts = formatChoicePreviews({
      creditDelta: scaledCredits,
      stabilityDelta: c.stabilityDelta,
      hegemonyDelta: c.hegemonyDelta,
      repDelta: c.repDelta,
      heatDelta: c.heatDelta,
      moraleDelta: c.moraleDelta,
    });
    return {
      id: c.id,
      label: c.label,
      stance: c.stance,
      detail: c.detail,
      creditDelta: scaledCredits,
      stabilityDelta: c.stabilityDelta,
      hegemonyDelta: c.hegemonyDelta,
      repDelta: c.repDelta,
      heatDelta: c.heatDelta,
      moraleDelta: c.moraleDelta,
      affordable,
      previewParts,
    };
  });

  return {
    unlocked: true,
    unlockReason: null,
    effectiveTier,
    stabilityScore: agendaState.stabilityScore,
    stabilityBand,
    stableYearsStreak: agendaState.stableYearsStreak,
    resolvedThisYear,
    resolvedChoiceId: resolvedThisYear ? agendaState.resolvedChoiceId : null,
    resolvedOutcomeSummary: resolvedThisYear ? agendaState.resolvedOutcomeSummary : null,
    agenda: {
      id: template.id,
      title: template.title,
      kicker: template.kicker,
      briefing: template.buildBriefing({
        faction: factionName,
        planet: planetName,
        era: eraName,
        office,
      }),
      isEmergency,
      track: profile.trackCategory,
      choices,
    },
    recentHistory: agendaState.history,
  };
}

export function resolveYearlySovereignAgenda(
  state: CharacterState,
  catalog: GameCatalog,
  choiceId: string
): {
  success: boolean;
  state: CharacterState;
  message: string;
  stabilityDelta: number;
} {
  const snapshot = getYearlySovereignAgenda(state, catalog);
  if (!snapshot.unlocked || !snapshot.agenda) {
    return {
      success: false,
      state,
      message: snapshot.unlockReason ?? 'Yearly Sovereign Agenda is not unlocked yet.',
      stabilityDelta: 0,
    };
  }
  if (snapshot.resolvedThisYear) {
    return {
      success: false,
      state,
      message: 'This year’s Sovereign Agenda has already been enacted. Advance to next year for the next docket.',
      stabilityDelta: 0,
    };
  }
  const choice = snapshot.agenda.choices.find((c) => c.id === choiceId);
  if (!choice) {
    return {
      success: false,
      state,
      message: 'Selected agenda decree not found.',
      stabilityDelta: 0,
    };
  }
  if (!choice.affordable) {
    return {
      success: false,
      state,
      message: `Requires ${Math.abs(choice.creditDelta).toLocaleString()} credits in treasury.`,
      stabilityDelta: 0,
    };
  }

  const prevAgenda = ensureSovereignAgendaState(state, catalog);
  const gState = ensureGalacticTimelineState(state, catalog);
  const nextStability = clamp(prevAgenda.stabilityScore + choice.stabilityDelta, 0, 100);
  const nextStreak = nextStability >= 55 ? prevAgenda.stableYearsStreak + 1 : 0;
  const nextCredits = Math.max(0, state.credits + choice.creditDelta);
  const nextHegemony = clamp(
    (gState.factionPowerBalance[state.factionId] ?? 50) + choice.hegemonyDelta,
    5,
    100
  );
  const nextFactionRep = {
    ...state.factionRep,
    [state.factionId]: clamp((state.factionRep[state.factionId] ?? 0) + choice.repDelta, -100, 100),
  };
  const nextHeat = clamp((state.galactic_heat ?? 0) + choice.heatDelta, 0, 100);
  const nextMorale = clamp(state.stats.morale + choice.moraleDelta, 0, 100);

  const nextBand = getSovereignStabilityBand(nextStability);
  const summary = `${choice.label} (${choice.previewParts.join(' · ')}) — Stability ${nextStability}% (${nextBand.label})`;

  const historyEntry: SovereignAgendaHistoryEntry = {
    year: state.currentYear,
    age: state.age,
    agendaId: snapshot.agenda.id,
    agendaTitle: snapshot.agenda.title,
    choiceId: choice.id,
    choiceLabel: choice.label,
    stabilityDelta: choice.stabilityDelta,
    outcomeSummary: summary,
  };

  const nextAgendaState: SovereignAgendaState = {
    stabilityScore: nextStability,
    resolvedYear: state.currentYear,
    resolvedAgendaId: snapshot.agenda.id,
    resolvedChoiceId: choice.id,
    resolvedOutcomeSummary: summary,
    stableYearsStreak: nextStreak,
    history: [historyEntry, ...prevAgenda.history].slice(0, 12),
  };

  const entry: ChronicleEntry = {
    id: makeLogId('sovereign_agenda', state.currentYear, state.age, state.chronicle.length + 1),
    year: state.currentYear,
    age: state.age,
    type: 'faction',
    title: `Sovereign Agenda: ${snapshot.agenda.title}`,
    body: `Enacted "${choice.label}" (${choice.stance}). ${choice.previewParts.join(', ')}. Regime stability is now ${nextStability}% (${nextBand.label}).`,
  };

  return {
    success: true,
    stabilityDelta: choice.stabilityDelta,
    message: `Agenda enacted: ${summary}.`,
    state: {
      ...state,
      credits: nextCredits,
      peakCredits: Math.max(state.peakCredits, nextCredits),
      factionRep: nextFactionRep,
      galactic_heat: nextHeat,
      stats: {
        ...state.stats,
        morale: nextMorale,
      },
      galacticState: {
        ...gState,
        factionPowerBalance: {
          ...gState.factionPowerBalance,
          [state.factionId]: nextHegemony,
        },
      },
      sovereignAgenda: nextAgendaState,
      chronicle: [entry, ...state.chronicle].slice(0, 120),
    },
  };
}

/**
 * Helper used when Fortify Sector runs so both War Room fortification and
 * Yearly Sovereign Agenda decisions feed the same unified stability meter.
 */
export function applyRegimeStabilityBoost(
  state: CharacterState,
  catalog: GameCatalog,
  delta: number
): SovereignAgendaState {
  const prev = ensureSovereignAgendaState(state, catalog);
  return {
    ...prev,
    stabilityScore: clamp(prev.stabilityScore + delta, 0, 100),
  };
}
