import {isScenarioCurrentJob} from './sovereignScenario/model';
import {isGoverningRuler} from './governance/historicalAuthority';
import { AGE_GATES, isJobAgeEligible } from './ageAndRoleGates';
import { prependChronicle } from './chronicle/entries';
import type { RngFn } from './enginePrimitives';
import { formatGalacticYear as formatYear } from './enginePrimitives';
import { clampInteger as clamp } from './limits';
import { isOutOfActions, scaleRewardByMultiplier, spendActionPoint } from './actionPoints';
import { makeUniqueChronicleId } from './chronicleIds';
import { applyScaledStatMods } from './statGrowth';
import { classifyCareerAuthorityTrack,getTierAuthorityProfile } from './governance/authority';
import { ensureGalacticTimelineState, getEffectivePlanetController } from './governance/timeline';
import type {
  CareerAuthorityTrack,
  CharacterState,
  ChronicleEntry,
  CommandHierarchyState,
  CommandPolicyDef,
  CommandPolicyId,
  ConflictInstigationDef,
  ConflictInstigationVectorId,
  GameCatalog,
  JobData,
  SectorSiegeRecord,
  SubordinateDelegationTask,
  SubordinateDirectOrderId,
  SubordinateRecord,
} from './types';



export const MIN_SUBORDINATE_COMMAND_TIER = 3;
export const MIN_POLICY_AND_CONFLICT_TIER = 6;
export const MAX_ACTIVE_COMMAND_POLICIES = 6;

export function getMaxCommandPoliciesForTier(activeTier: number): number {
  if (activeTier >= 18) return 6;
  if (activeTier >= 16) return 5;
  if (activeTier >= 12) return 4;
  if (activeTier >= 8) return 3;
  if (activeTier >= MIN_POLICY_AND_CONFLICT_TIER) return 2;
  return 0;
}

export const SUBORDINATE_TASK_META: Record<
  SubordinateDelegationTask,
  {
    label: string;
    shortLabel: string;
    annualEffectLabel: string;
  }
> = {
  duty_merit: {
    label: 'Duty Operations & Merit Filing',
    shortLabel: 'Duty & Merit',
    annualEffectLabel: '+4 to +9 Promotion Merit/yr · +2 Faction Rep',
  },
  logistics_revenue: {
    label: 'Sector Logistics & Revenue Audit',
    shortLabel: 'Revenue & Supply',
    annualEffectLabel: '+900 to +3,200 cr/yr · +1 Intellect progress',
  },
  counter_intel: {
    label: 'Counter-Intel & Heat/Scandal Scrub',
    shortLabel: 'Counter-Intel Scrub',
    annualEffectLabel: '-6 Heat & -5 Corruption/yr · +1 Charisma progress',
  },
  security_patrol: {
    label: 'Garrison Security & Health Escort',
    shortLabel: 'Garrison Patrol',
    annualEffectLabel: '+3 Health & +4 Morale/yr · +1 Combat progress',
  },
  tactical_training: {
    label: 'Staff War-Gaming & Skill Drills',
    shortLabel: 'Tactical Drills',
    annualEffectLabel: '+3 Subordinate Skill/yr · +2 Primary Stat progress',
  },
};

export const COMMAND_POLICY_CATALOG: readonly CommandPolicyDef[] = [
  {
    id: 'martial_law_garrison',
    title: 'Sector Martial Law & Curfew Protocol',
    categoryLabel: 'Military & Security',
    minRankTier: 6,
    enactCostCredits: 2200,
    annualCreditsDelta: 1600,
    annualMeritDelta: 5,
    annualHegemonyDelta: 3,
    annualStabilityDelta: 4,
    annualHeatDelta: -5,
    annualRepDelta: 3,
    description:
      'Deploys orbital patrol garrisons and strict spaceport curfews across controlled sectors, boosting faction hegemony and suppressing underworld heat.',
  },
  {
    id: 'free_trade_tariffs',
    title: 'Hyperlane Free-Trade & Tariff Charter',
    categoryLabel: 'Economic & Corporate',
    minRankTier: 6,
    enactCostCredits: 2400,
    annualCreditsDelta: 3800,
    annualMeritDelta: 4,
    annualHegemonyDelta: 2,
    annualStabilityDelta: 3,
    annualHeatDelta: 0,
    annualRepDelta: 4,
    description:
      'Establishes preferential customs corridors for allied guild freighters, yielding substantial annual treasury dividends and diplomatic goodwill.',
  },
  {
    id: 'conscription_mobilization',
    title: 'Grand Fleet Conscription & Shipyard Quota',
    categoryLabel: 'War Mobilization',
    minRankTier: 6,
    enactCostCredits: 2800,
    annualCreditsDelta: -900,
    annualMeritDelta: 8,
    annualHegemonyDelta: 5,
    annualStabilityDelta: -2,
    annualHeatDelta: 2,
    annualRepDelta: 5,
    description:
      'Accelerates drydock warship production and planetary recruitment quotas, rapidly expanding military hegemony and high-command merit.',
  },
  {
    id: 'force_inquisition_edict',
    title: 'Kyber Relic & Force Sanctum Mandate',
    categoryLabel: 'Force & Doctrine',
    minRankTier: 6,
    enactCostCredits: 2600,
    annualCreditsDelta: 1400,
    annualMeritDelta: 6,
    annualHegemonyDelta: 3,
    annualStabilityDelta: 2,
    annualHeatDelta: -3,
    annualRepDelta: 4,
    description:
      'Codifies official authority over Force temples, holocron vaults, and kyber convoys across your faction’s star systems.',
  },
  {
    id: 'shadow_syndicate_compact',
    title: 'Shadow Kajidic & Black-Market Tolls',
    categoryLabel: 'Underworld & Covert',
    minRankTier: 6,
    enactCostCredits: 2000,
    annualCreditsDelta: 4600,
    annualMeritDelta: 4,
    annualHegemonyDelta: 2,
    annualStabilityDelta: -3,
    annualHeatDelta: 4,
    annualRepDelta: 2,
    description:
      'Extracts tribute from spice lanes and unlicensed shadowports in exchange for selective patrol blind spots.',
  },
  {
    id: 'research_fleet_subsidy',
    title: 'Deep-Core Research & Hyperdrive Initiative',
    categoryLabel: 'Science & Fleet Tech',
    minRankTier: 7,
    enactCostCredits: 3200,
    annualCreditsDelta: 2400,
    annualMeritDelta: 7,
    annualHegemonyDelta: 4,
    annualStabilityDelta: 4,
    annualHeatDelta: -4,
    annualRepDelta: 5,
    description:
      'Funds experimental deflector grids, astrogation beacons, and medical cruisers that elevate sector stability and command standing.',
  },
];

export const CONFLICT_INSTIGATION_CATALOG: readonly ConflictInstigationDef[] = [
  {
    id: 'provoke_border_siege',
    title: 'Launch Sector Border Offensive',
    subtitle: 'Deploy vanguard task forces to ignite a full-scale planetary siege on a contested world',
    minRankTier: 6,
    costCredits: 3200,
    primaryStat: 'combat',
    hegemonyGain: 6,
    meritGain: 10,
    rewardCredits: 4800,
    heatDelta: 3,
  },
  {
    id: 'orbital_trade_blockade',
    title: 'Enforce Orbital Customs Blockade',
    subtitle: 'Interdict hyperspace approach vectors around a target system and seize contraband',
    minRankTier: 6,
    costCredits: 2600,
    primaryStat: 'intellect',
    hegemonyGain: 5,
    meritGain: 8,
    rewardCredits: 5400,
    heatDelta: 2,
  },
  {
    id: 'false_flag_incident',
    title: 'Stage False-Flag Border Incident',
    subtitle: 'Orchestrate covert transponder sabotage to justify emergency intervention',
    minRankTier: 6,
    costCredits: 2800,
    primaryStat: 'charisma',
    hegemonyGain: 7,
    meritGain: 9,
    rewardCredits: 4500,
    heatDelta: 5,
  },
  {
    id: 'syndicate_turf_war',
    title: 'Ignite Syndicate & Proxy Turf War',
    subtitle: 'Arm rival mercenaries and cartel proxies to destabilize enemy sector control',
    minRankTier: 6,
    costCredits: 2400,
    primaryStat: 'intellect',
    hegemonyGain: 5,
    meritGain: 8,
    rewardCredits: 5800,
    heatDelta: 6,
  },
];

const SUBORDINATE_FIRST_NAMES = [
  'Cassian',
  'Mara',
  'Thane',
  'Ciena',
  'Garrick',
  'Iden',
  'Del',
  'Hera',
  'Kanan',
  'Sabine',
  'Rae',
  'Wullf',
  'Lorth',
  'Firmus',
  'Maximilian',
  'Tala',
  'Dedra',
  'Syril',
  'Bix',
  'Luthen',
  'Vel',
  'Cinta',
  'Arvel',
  'carlist',
  'Jan',
  'Kyle',
  'Aayla',
  'Bly',
  'Rex',
  'Cody',
  'Wolffe',
  'Fives',
  'Echo',
  'Gregor',
  'Sev',
  'Fixer',
  'Scorch',
  'Boss',
  'Fennec',
  'Cad',
  'Embo',
  'Aurra',
  'Hondo',
  'Sana',
  'Doctor',
  'Kir',
  'Zayne',
  'Jarael',
  'Atton',
  'Mira',
  'Brianna',
  'Visas',
  'Bastila',
  'Carth',
  'Canderous',
  'Jolee',
  'Satele',
  'Theron',
  'Lana',
  'Koth',
] as const;

const SUBORDINATE_SURNAMES = [
  'Kyrell',
  'Ree',
  'Versio',
  'Meeko',
  'Sloane',
  'Yularen',
  'Needa',
  'Piett',
  'Veers',
  'Durith',
  'Meero',
  'Karn',
  'Andor',
  'Rael',
  'Sartha',
  'Kaz',
  'Crynyd',
  'Rieekan',
  'Dodonna',
  'Katarn',
  'Ors',
  'Secura',
  'Fett',
  'Wren',
  'Vizsla',
  'Kryze',
  'Ordo',
  'Shan',
  'Onasi',
  'Beniko',
  'Valkor',
  'Nuruodo',
  'Chaf',
  'Syndulla',
  'Tano',
  'Kestis',
  'Junda',
  'Merrin',
  'Starros',
  'Aphra',
  'Kanos',
  'Carrick',
] as const;

const SUBORDINATE_SPECIES = [
  'Human',
  'Twi’lek',
  'Zabrak',
  'Chiss',
  'Togruta',
  'Mirialan',
  'Pantoran',
  'Mon Calamari',
  'Rodian',
  'Bothan',
  'Kel Dor',
  'Nautolan',
] as const;

const TRACK_SUBORDINATE_TITLES: Record<CareerAuthorityTrack, readonly string[]> = {
  military: [
    'Tactical Executive Officer (XO)',
    'Flag Adjutant Lieutenant',
    'Deck Gunnery Captain',
    'Strike Wing Flight Leader',
    'Garrison Operations Major',
    'Vanguard Fleet Grand Admiral',
    'Sector Defense High Marshal',
  ],
  political: [
    'Chief Legislative Aide',
    'Chancellery Protocol Director',
    'Sector Intelligence Attaché',
    'Ministry Treasury Auditor',
    'Diplomatic Envoy Deputy',
    'Oversector Regional Governor',
    'Grand Moff & Council Plenipotentiary',
  ],
  force: [
    'Padawan / Acolyte Adjutant',
    'Temple Watch Sentinel',
    'Holocron Vault Keeper',
    'Strike Team Enforcer',
    'Inquisitorial / Shadow Disciple',
    'Sovereign Force Hand & Enforcer',
    'Conclave Watchmaster of the Sanctum',
  ],
  underworld: [
    'Kajidic Vigo Lieutenant',
    'Chief Slicer & Comms Broker',
    'Enforcer Squad Captain',
    'Smuggling Fleet Quartermaster',
    'Syndicate Accounts Fixer',
    'Shadow Vigo of the Inner Circle',
    'Grand Syndicate Underboss',
  ],
  corporate_science: [
    'Senior Operations Manager',
    'Chief Engineering Supervisor',
    'Drydock Logistics Coordinator',
    'Research & Med-Lab Director',
    'Trade Guild Tariff Inspector',
    'Sector Foundry & Drydock Governor',
    'Grand Treasury Exarch',
  ],
};

export function ensureCommandHierarchyState(state: CharacterState): CommandHierarchyState {
  const existing = state.commandState;
  if (existing && Array.isArray(existing.subordinates) && Array.isArray(existing.activePolicyIds)) {
    return existing;
  }
  return {
    subordinates: [],
    activePolicyIds: [],
    conflictsInstigated: 0,
    delegatedOpsCompleted: 0,
  };
}

export function getEffectiveCommandTier(
  state: CharacterState,
  catalog: GameCatalog
): {
  activeTier: number;
  currentJob: JobData | undefined;
  track: CareerAuthorityTrack;
  maxSubordinates: number;
  maxPolicies: number;
  canDelegate: boolean;
  canEnactPolicies: boolean;
} {
  const currentJob =
    (state.currentJobId && catalog.jobs.find((j) => j.id === state.currentJobId)) ||
    (state.currentJobId &&
      state.galacticState?.activeAlternateEra?.proceduralJobs.find(
        (j) => j.id === state.currentJobId
      )) ||
    undefined;

  const activeEntry = state.careerHistory.find((e) => e.endYear === null);
  const rawTier=currentJob?.rankTier??activeEntry?.rankTier??0;
  const activeTier = !state.alive||state.prison||state.retirement||!currentJob||!activeEntry||activeEntry.jobId!==currentJob.id||currentJob.faction!==state.factionId||isGoverningRuler(state,catalog)||isScenarioCurrentJob(state)||state.age < AGE_GATES.FRONT_LINE_OP || (currentJob && !isJobAgeEligible(state.age,currentJob)) ? 0 :
    rawTier>=14?getTierAuthorityProfile(state,catalog).effectiveAuthorityTier:rawTier;
  const track = classifyCareerAuthorityTrack(currentJob).trackCategory;

  const maxSubordinates =
    activeTier >= 18
      ? 6
      : activeTier >= 14
        ? 5
        : activeTier >= 10
          ? 4
          : activeTier >= 8
            ? 3
            : activeTier >= 5
              ? 2
              : activeTier >= MIN_SUBORDINATE_COMMAND_TIER
                ? 1
                : 0;

  const maxPolicies = state.age >= AGE_GATES.SENATE_FLOOR_POLITICS ? getMaxCommandPoliciesForTier(activeTier) : 0;

  return {
    activeTier,
    currentJob,
    track,
    maxSubordinates,
    maxPolicies,
    canDelegate: activeTier >= MIN_SUBORDINATE_COMMAND_TIER,
    canEnactPolicies: state.age >= AGE_GATES.SENATE_FLOOR_POLITICS && activeTier >= MIN_POLICY_AND_CONFLICT_TIER,
  };
}

/**
 * Recruits a named subordinate officer/adjutant into the player's command roster (Requires Rank Tier 3+).
 */
export function recruitSubordinate(
  state: CharacterState,
  catalog: GameCatalog,
  preferredTask: SubordinateDelegationTask = 'duty_merit',
  rng: RngFn = Math.random
): { state: CharacterState; success: boolean; message: string } {
  if (state.age < AGE_GATES.FRONT_LINE_OP) return {state,success:false,message:`Requires Age ${AGE_GATES.FRONT_LINE_OP}+ for this command action.`};
  if (!state.alive) {
    return { state, success: false, message: 'Character is deceased.' };
  }
  if (state.prison) {
    return { state, success: false, message: 'Cannot recruit subordinates while incarcerated.' };
  }
  const cmdInfo = getEffectiveCommandTier(state, catalog);
  if (!cmdInfo.canDelegate) {
    return {
      state,
      success: false,
      message: `Requires an active career at Rank Tier ${MIN_SUBORDINATE_COMMAND_TIER}+ (Manager / Officer / Knight) to command subordinates.`,
    };
  }

  const cmd = ensureCommandHierarchyState(state);
  if (cmd.subordinates.length >= cmdInfo.maxSubordinates) {
    return {
      state,
      success: false,
      message: `Subordinate roster full (${cmd.subordinates.length}/${cmdInfo.maxSubordinates} at Tier ${cmdInfo.activeTier}). Dismiss an existing subordinate or advance in rank.`,
    };
  }

  const recruitCost = 600 + cmdInfo.activeTier * 150;
  if (state.credits < recruitCost) {
    return {
      state,
      success: false,
      message: `Need ${recruitCost.toLocaleString()} cr to commission a subordinate specialist.`,
    };
  }

  const existingNames = new Set(cmd.subordinates.map((s) => s.name));
  let fullName = 'Lt. Cassian Kyrell';
  for (let attempt = 0; attempt < 15; attempt++) {
    const first =
      SUBORDINATE_FIRST_NAMES[Math.floor(rng() * SUBORDINATE_FIRST_NAMES.length) % SUBORDINATE_FIRST_NAMES.length];
    const last =
      SUBORDINATE_SURNAMES[Math.floor(rng() * SUBORDINATE_SURNAMES.length) % SUBORDINATE_SURNAMES.length];
    const candidate = `${first[0].toUpperCase()}${first.slice(1)} ${last}`;
    if (!existingNames.has(candidate)) {
      fullName = candidate;
      break;
    }
  }

  const species =
    SUBORDINATE_SPECIES[Math.floor(rng() * SUBORDINATE_SPECIES.length) % SUBORDINATE_SPECIES.length];
  const titles = TRACK_SUBORDINATE_TITLES[cmdInfo.track] ?? TRACK_SUBORDINATE_TITLES.military;
  const highTierOffset = cmdInfo.activeTier >= 14 && titles.length >= 7 ? 5 : 0;
  const titlePool = highTierOffset > 0 ? titles.slice(highTierOffset) : titles.slice(0, 5);
  const title = titlePool[(cmd.subordinates.length + Math.floor(rng() * titlePool.length)) % titlePool.length];

  const baseSkill = clamp(46 + cmdInfo.activeTier * 2 + Math.round(rng() * 14), 45, 98);
  const baseLoyalty = clamp(62 + Math.round((state.stats.charisma ?? 50) * 0.22) + Math.round(rng() * 12), 55, 98);

  const newSub: SubordinateRecord = {
    id: `sub_${state.currentYear}_${cmd.subordinates.length + 1}_${Math.floor(rng() * 1000)}`,
    name: fullName,
    species,
    title,
    track: cmdInfo.track,
    skill: baseSkill,
    loyalty: baseLoyalty,
    standingTask: preferredTask,
    recruitedYear: state.currentYear,
  };

  const nextCredits = state.credits - recruitCost;
  const entry: ChronicleEntry = {
    id: makeUniqueChronicleId('chron_sub_rec', state.currentYear, state.chronicle),
    year: state.currentYear,
    age: state.age,
    type: 'career',
    title: `Subordinate Commissioned: ${newSub.name}`,
    body: `Assigned ${newSub.name} (${newSub.species} ${newSub.title}, Skill ${newSub.skill}, Loyalty ${newSub.loyalty}%) to ${SUBORDINATE_TASK_META[preferredTask].label}.`,
  };

  return {
    success: true,
    message: `Commissioned ${newSub.name} (${newSub.title}) and delegated ${SUBORDINATE_TASK_META[preferredTask].shortLabel}!`,
    state: {
      ...state,
      credits: nextCredits,
      commandState: {
        ...cmd,
        subordinates: [...cmd.subordinates, newSub],
      },
      chronicle: prependChronicle(entry, state.chronicle),
    },
  };
}

/**
 * Updates a subordinate's standing annual delegation order (free 0-action toggle).
 */
export function assignSubordinateTask(
  state: CharacterState,
  subordinateId: string,
  task: SubordinateDelegationTask
): { state: CharacterState; success: boolean; message: string } {
  if (state.age < AGE_GATES.FRONT_LINE_OP) return {state,success:false,message:`Requires Age ${AGE_GATES.FRONT_LINE_OP}+ for this command action.`};
  const cmd = ensureCommandHierarchyState(state);
  const target = cmd.subordinates.find((s) => s.id === subordinateId);
  if (!target) {
    return { state, success: false, message: 'Subordinate not found in command roster.' };
  }
  const updated = cmd.subordinates.map((s) =>
    s.id === subordinateId ? { ...s, standingTask: task } : s
  );
  return {
    success: true,
    message: `${target.name} assigned to ${SUBORDINATE_TASK_META[task].label}.`,
    state: {
      ...state,
      commandState: {
        ...cmd,
        subordinates: updated,
      },
    },
  };
}

/**
 * Issues a direct command order to a subordinate (Delegate Field Op, Inspect & Drill, Commend Bonus, or Dismiss).
 */
export function issueSubordinateOrder(
  state: CharacterState,
  subordinateId: string,
  orderId: SubordinateDirectOrderId,
  catalog: GameCatalog,
  rng: RngFn = Math.random
): { state: CharacterState; success: boolean; message: string } {
  if (state.age < AGE_GATES.FRONT_LINE_OP) return {state,success:false,message:`Requires Age ${AGE_GATES.FRONT_LINE_OP}+ for this command action.`};
  if (!state.alive) return { state, success: false, message: 'Character is deceased.' };
  if (state.prison) return { state, success: false, message: 'Unavailable while incarcerated.' };

  const cmd = ensureCommandHierarchyState(state);
  const sub = cmd.subordinates.find((s) => s.id === subordinateId);
  if (!sub) {
    return { state, success: false, message: 'Subordinate not found in command roster.' };
  }

  if (orderId === 'dismiss_subordinate') {
    const remaining = cmd.subordinates.filter((s) => s.id !== subordinateId);
    return {
      success: true,
      message: `Relieved ${sub.name} (${sub.title}) from your command staff.`,
      state: {
        ...state,
        commandState: {
          ...cmd,
          subordinates: remaining,
        },
      },
    };
  }

  const cmdInfo = getEffectiveCommandTier(state, catalog);
  if (!cmdInfo.canDelegate) {
    return {
      state,
      success: false,
      message: `Requires Rank Tier ${MIN_SUBORDINATE_COMMAND_TIER}+ to issue direct subordinate orders.`,
    };
  }

  if (orderId === 'commend_bonus') {
    const bonusCost = 500 + cmdInfo.activeTier * 100;
    if (state.credits < bonusCost) {
      return {
        state,
        success: false,
        message: `Need ${bonusCost.toLocaleString()} cr to award a commendation stipend.`,
      };
    }
    const nextSub: SubordinateRecord = {
      ...sub,
      loyalty: clamp(sub.loyalty + 14, 35, 100),
      skill: clamp(sub.skill + 4, 35, 100),
    };
    return {
      success: true,
      message: `Awarded commendation bonus to ${sub.name} (+14% Loyalty, +4 Skill, -${bonusCost.toLocaleString()} cr).`,
      state: {
        ...state,
        credits: state.credits - bonusCost,
        promotionMerit: clamp((state.promotionMerit ?? 0) + 3, 0, 100),
        commandState: {
          ...cmd,
          subordinates: cmd.subordinates.map((s) => (s.id === sub.id ? nextSub : s)),
        },
      },
    };
  }

  const apPrecheck = spendActionPoint(state, `command:order:${orderId}`);
  if (!apPrecheck.allowed) {
    return { state, success: false, message: apPrecheck.message };
  }
  if (sub.lastOrderYear === state.currentYear) {
    return {
      state,
      success: false,
      message: `${sub.name} has already executed a direct field command this year.`,
    };
  }

  if (orderId === 'inspect_and_drill') {
    const skillGain = 6 + Math.round((state.stats.intellect + state.stats.charisma) * 0.04);
    const loyaltyGain = 6;
    const meritGain = 6;
    const nextSub: SubordinateRecord = {
      ...sub,
      skill: clamp(sub.skill + skillGain, 35, 100),
      loyalty: clamp(sub.loyalty + loyaltyGain, 35, 100),
      lastOrderYear: state.currentYear,
    };
    const scaled = applyScaledStatMods(apPrecheck.state, { charisma: 2, intellect: 2, morale: 4 });
    const entry: ChronicleEntry = {
      id: makeUniqueChronicleId('chron_sub_drill', state.currentYear, state.chronicle),
      year: state.currentYear,
      age: state.age,
      type: 'career',
      title: `Command Inspection & Staff Drill: ${sub.name}`,
      body: `Put ${sub.name} (${sub.title}) through intensive command readiness exercises (+${skillGain} Subordinate Skill, +${loyaltyGain}% Loyalty, +${meritGain} Promotion Merit).`,
    };
    return {
      success: true,
      message: `Drilled ${sub.name}! Skill rose to ${nextSub.skill} (+${meritGain} Promotion Merit).`,
      state: {
        ...apPrecheck.state,
        promotionMerit: clamp((state.promotionMerit ?? 0) + scaleRewardByMultiplier(meritGain, apPrecheck.multiplier), 0, 100),
        stats: scaled.stats,
        statProgress: scaled.statProgress,
        commandState: {
          ...cmd,
          delegatedOpsCompleted: cmd.delegatedOpsCompleted + 1,
          subordinates: cmd.subordinates.map((s) => (s.id === sub.id ? nextSub : s)),
        },
        chronicle: prependChronicle(entry, state.chronicle),
      },
    };
  }

  // delegate_field_op: Subordinate executes an operation based on their standingTask, skill, and loyalty
  const successOdds = clamp(42 + sub.skill * 0.42 + sub.loyalty * 0.16, 48, 96);
  const passed = rng() * 100 <= successOdds;
  const tierScale = Math.max(1, cmdInfo.activeTier);

  let creditsDelta = 0;
  let meritDelta = 0;
  let repDelta = 0;
  let heatDelta = 0;
  let corruptionDelta = 0;
  let summaryNote = '';

  if (passed) {
    switch (sub.standingTask) {
      case 'duty_merit':
        meritDelta = 11 + Math.round(sub.skill * 0.08);
        repDelta = 5;
        creditsDelta = 450 * tierScale;
        summaryNote = `${sub.name} executed your delegated sector duty docket flawlessly (+${meritDelta} Merit, +${repDelta} Rep, +${creditsDelta.toLocaleString()} cr)!`;
        break;
      case 'logistics_revenue':
        creditsDelta = Math.round((850 + sub.skill * 14) * (1 + tierScale * 0.18));
        meritDelta = 6;
        repDelta = 3;
        summaryNote = `${sub.name} completed a delegated supply & tariff audit, recovering +${creditsDelta.toLocaleString()} cr and +${meritDelta} Merit!`;
        break;
      case 'counter_intel':
        heatDelta = -14;
        corruptionDelta = -12;
        meritDelta = 7;
        repDelta = 4;
        summaryNote = `${sub.name} scrubbed hostile dossiers and neutralized informants (${heatDelta} Heat, ${corruptionDelta} Corruption, +${meritDelta} Merit)!`;
        break;
      case 'security_patrol':
        meritDelta = 8;
        repDelta = 5;
        creditsDelta = 350 * tierScale;
        summaryNote = `${sub.name} led a perimeter security sweep, fortifying your command post (+${meritDelta} Merit, +${repDelta} Rep, +5 Health/Morale)!`;
        break;
      case 'tactical_training':
        meritDelta = 9;
        repDelta = 4;
        summaryNote = `${sub.name} coordinated live-fire squadron & staff maneuvers (+${meritDelta} Merit, +4 Subordinate Skill, +3 Combat/Intellect)!`;
        break;
    }
  } else {
    meritDelta = 3;
    creditsDelta = -Math.round(250 * tierScale);
    summaryNote = `${sub.name} encountered stiff resistance during a delegated operation (${creditsDelta.toLocaleString()} cr expenses, +3 Merit, +2 Experience).`;
  }

  const nextSub: SubordinateRecord = {
    ...sub,
    skill: clamp(sub.skill + (sub.standingTask === 'tactical_training' ? 4 : 2), 35, 100),
    loyalty: clamp(sub.loyalty + (passed ? 2 : -2), 35, 100),
    lastOrderYear: state.currentYear,
  };

  const nextCredits = state.credits + creditsDelta;
  const nextRep = {
    ...state.factionRep,
    [state.factionId]: clamp((state.factionRep[state.factionId] ?? 0) + repDelta, -100, 100),
  };

  const statMods =
    sub.standingTask === 'security_patrol' && passed
      ? { health: 5, morale: 5, combat: 2 }
      : sub.standingTask === 'tactical_training' && passed
        ? { combat: 3, intellect: 3, morale: 3 }
        : { charisma: 2, intellect: 2, morale: passed ? 3 : -1 };
  const scaled = applyScaledStatMods(state, statMods);

  const entry: ChronicleEntry = {
    id: makeUniqueChronicleId('chron_sub_op', state.currentYear, state.chronicle),
    year: state.currentYear,
    age: state.age,
    type: 'career',
    title: `Delegated Operation (${sub.name})`,
    body: summaryNote,
  };

  return {
    success: true,
    message: summaryNote,
    state: {
      ...apPrecheck.state,
      credits: nextCredits,
      peakCredits: Math.max(state.peakCredits, nextCredits),
      promotionMerit: clamp((state.promotionMerit ?? 0) + scaleRewardByMultiplier(meritDelta, apPrecheck.multiplier), 0, 100),
      factionRep: nextRep,
      galactic_heat: clamp((state.galactic_heat ?? 0) + heatDelta, 0, 100),
      politicalCorruption: clamp((state.politicalCorruption ?? 0) + corruptionDelta, 0, 100),
      stats: scaled.stats,
      statProgress: scaled.statProgress,
      commandState: {
        ...cmd,
        delegatedOpsCompleted: cmd.delegatedOpsCompleted + 1,
        subordinates: cmd.subordinates.map((s) => (s.id === sub.id ? nextSub : s)),
      },
      chronicle: prependChronicle(entry, state.chronicle),
    },
  };
}

/**
 * Toggles (enacts or revokes) a High-Level Command Policy Charter (Requires Rank Tier 6+).
 */
export function toggleCommandPolicy(
  state: CharacterState,
  policyId: CommandPolicyId,
  catalog: GameCatalog
): { state: CharacterState; success: boolean; message: string } {
  if (state.age < AGE_GATES.SENATE_FLOOR_POLITICS) return {state,success:false,message:`Requires Age ${AGE_GATES.SENATE_FLOOR_POLITICS}+ for this command action.`};
  if (!state.alive) return { state, success: false, message: 'Character is deceased.' };
  if (state.prison) return { state, success: false, message: 'Unavailable while incarcerated.' };

  const policy = COMMAND_POLICY_CATALOG.find((p) => p.id === policyId);
  if (!policy) {
    return { state, success: false, message: 'Unknown command policy charter.' };
  }

  const cmdInfo = getEffectiveCommandTier(state, catalog);
  const cmd = ensureCommandHierarchyState(state);
  const isAlreadyActive = cmd.activePolicyIds.includes(policyId);

  if (isAlreadyActive) {
    const remaining = cmd.activePolicyIds.filter((id) => id !== policyId);
    const entry: ChronicleEntry = {
      id: makeUniqueChronicleId('chron_pol_rev', state.currentYear, state.chronicle),
      year: state.currentYear,
      age: state.age,
      type: 'faction',
      title: `Policy Repealed: ${policy.title}`,
      body: `Revoked the "${policy.title}" charter across your sector command.`,
    };
    return {
      success: true,
      message: `Repealed policy: ${policy.title}.`,
      state: {
        ...state,
        commandState: {
          ...cmd,
          activePolicyIds: remaining,
        },
        chronicle: prependChronicle(entry, state.chronicle),
      },
    };
  }

  if (cmdInfo.activeTier < policy.minRankTier) {
    return {
      state,
      success: false,
      message: `Requires Rank Tier ${policy.minRankTier}+ to enact "${policy.title}" (Current Tier: ${cmdInfo.activeTier}).`,
    };
  }

  if (cmd.activePolicyIds.length >= cmdInfo.maxPolicies) {
    return {
      state,
      success: false,
      message: `Tier ${cmdInfo.activeTier} Command allows up to ${cmdInfo.maxPolicies} simultaneous Policy Charters (${cmd.activePolicyIds.length}/${cmdInfo.maxPolicies}). Repeal an existing policy or advance in rank.`,
    };
  }

  if (state.credits < policy.enactCostCredits) {
    return {
      state,
      success: false,
      message: `Need ${policy.enactCostCredits.toLocaleString()} cr to ratify "${policy.title}".`,
    };
  }

  const gState = ensureGalacticTimelineState(state, catalog);
  const nextPower = {
    ...gState.factionPowerBalance,
    [state.factionId]: clamp(
      (gState.factionPowerBalance[state.factionId] ?? 50) + policy.annualHegemonyDelta,
      5,
      100
    ),
  };
  const nextRep = {
    ...state.factionRep,
    [state.factionId]: clamp(
      (state.factionRep[state.factionId] ?? 0) + policy.annualRepDelta,
      -100,
      100
    ),
  };

  const entry: ChronicleEntry = {
    id: makeUniqueChronicleId('chron_pol_en', state.currentYear, state.chronicle),
    year: state.currentYear,
    age: state.age,
    type: 'faction',
    title: `Policy Charter Enacted: ${policy.title}`,
    body: `[Tier ${cmdInfo.activeTier} Command Policy] Ratified "${policy.title}" (${policy.description}).`,
  };

  return {
    success: true,
    message: `Enacted Policy Charter: ${policy.title} (+${policy.annualHegemonyDelta}% Hegemony, +${policy.annualMeritDelta} Merit/yr)!`,
    state: {
      ...state,
      credits: state.credits - policy.enactCostCredits,
      promotionMerit: clamp((state.promotionMerit ?? 0) + policy.annualMeritDelta, 0, 100),
      factionRep: nextRep,
      galactic_heat: clamp((state.galactic_heat ?? 0) + policy.annualHeatDelta, 0, 100),
      galacticState: {
        ...gState,
        galacticStability: clamp(gState.galacticStability + policy.annualStabilityDelta, 0, 100),
        factionPowerBalance: nextPower,
      },
      commandState: {
        ...cmd,
        activePolicyIds: [...cmd.activePolicyIds, policyId],
      },
      chronicle: prependChronicle(entry, state.chronicle),
    },
  };
}

/**
 * High-Level Conflict Instigation (Requires Rank Tier 6+):
 * Provokes a live playable Sector Siege, Trade Blockade, False-Flag Incident, or Syndicate Turf War on a target planet.
 */
export function instigateGalacticConflict(
  state: CharacterState,
  vectorId: ConflictInstigationVectorId,
  targetPlanetId: string,
  catalog: GameCatalog,
  rng: RngFn = Math.random
): { state: CharacterState; success: boolean; message: string } {
  if (state.age < AGE_GATES.SENATE_FLOOR_POLITICS) return {state,success:false,message:`Requires Age ${AGE_GATES.SENATE_FLOOR_POLITICS}+ for this command action.`};
  if (!state.alive) return { state, success: false, message: 'Character is deceased.' };
  if (state.prison) return { state, success: false, message: 'Unavailable while incarcerated.' };
  if (isOutOfActions(state)) {
    return { state, success: false, message: 'No annual actions remaining this turn.' };
  }

  const vector = CONFLICT_INSTIGATION_CATALOG.find((v) => v.id === vectorId);
  if (!vector) {
    return { state, success: false, message: 'Unknown conflict instigation vector.' };
  }

  const cmdInfo = getEffectiveCommandTier(state, catalog);
  if (cmdInfo.activeTier < vector.minRankTier) {
    return {
      state,
      success: false,
      message: `Requires Rank Tier ${vector.minRankTier}+ to instigate sector conflicts (Current Tier: ${cmdInfo.activeTier}).`,
    };
  }

  if (state.credits < vector.costCredits) {
    return {
      state,
      success: false,
      message: `Need ${vector.costCredits.toLocaleString()} cr to authorize "${vector.title}".`,
    };
  }

  const planet = catalog.planets.find((p) => p.id === targetPlanetId);

  if (!planet) {
    return { state, success: false, message: 'Target planetary system not found.' };
  }

  const gState = ensureGalacticTimelineState(state, catalog);
  const currentController = getEffectivePlanetController(state, planet.id, catalog);
  const eraFactions = catalog.eras.find((e) => e.id === state.eraId)?.activeFactions ?? [];
  const rivalFactionId =
    currentController && currentController !== state.factionId
      ? currentController
      : eraFactions.find((f) => f !== state.factionId && f !== 'independent_civilian') ??
        'independent_civilian';

  const existingSieges = [...(state.activeSieges ?? [])];
  const existingIdx = existingSieges.findIndex((s) => s.planetId === planet.id);

  let siegeNote = '';
  if (existingIdx >= 0) {
    const cur = existingSieges[existingIdx];
    const boosted: SectorSiegeRecord = {
      ...cur,
      intensity: Math.min(3, cur.intensity + 1) as 1 | 2 | 3,
      warfrontProgress: clamp(cur.warfrontProgress + 24, 10, 95),
    };
    existingSieges[existingIdx] = boosted;
    siegeNote = `Escalated the active siege over ${planet.name} to Intensity ${boosted.intensity} (${boosted.warfrontProgress}% warfront)!`;
  } else {
    const newSiege: SectorSiegeRecord = {
      id: `siege_cmd_${planet.id}_${state.currentYear}_${Math.floor(rng() * 1000)}`,
      eraId:state.eraId,
      planetId: planet.id,
      planetName: planet.name,
      attackerFactionId: state.factionId,
      defenderFactionId: rivalFactionId,
      startedYear: state.currentYear,
      warfrontProgress: 62,
      intensity: vectorId === 'provoke_border_siege' ? 3 : 2,
      blockadeActive: vectorId === 'orbital_trade_blockade',
      yearsActive: 1,
    };
    existingSieges.unshift(newSiege);
    siegeNote = `Ignited a live Sector Conflict over ${planet.name} (${state.factionId} vs ${rivalFactionId})!`;
  }

  const nextPower = {
    ...gState.factionPowerBalance,
    [state.factionId]: clamp(
      (gState.factionPowerBalance[state.factionId] ?? 50) + vector.hegemonyGain,
      5,
      100
    ),
    [rivalFactionId]: clamp(
      (gState.factionPowerBalance[rivalFactionId] ?? 50) - Math.ceil(vector.hegemonyGain * 0.7),
      5,
      100
    ),
  };

  const netCredits = state.credits - vector.costCredits + vector.rewardCredits;
  const nextRep = {
    ...state.factionRep,
    [state.factionId]: clamp((state.factionRep[state.factionId] ?? 0) + 8, -100, 100),
    [rivalFactionId]: clamp((state.factionRep[rivalFactionId] ?? 0) - 14, -100, 100),
  };

  const apConflict = spendActionPoint(state, `command:conflict:${vector.id}`);
  if (!apConflict.allowed) {
    return { state, success: false, message: apConflict.message };
  }
  const scaled = applyScaledStatMods(apConflict.state, {
    [vector.primaryStat]: 3,
    morale: 4,
  });

  const cmd = ensureCommandHierarchyState(state);
  const entry: ChronicleEntry = {
    id: makeUniqueChronicleId('chron_conf', state.currentYear, state.chronicle),
    year: state.currentYear,
    age: state.age,
    type: 'faction',
    title: `${vector.title}: ${planet.name}`,
    body: `[Tier ${cmdInfo.activeTier} Conflict Directive · ${formatYear(state.currentYear)}] Authorized "${vector.title}" at ${planet.name}. ${siegeNote} (+${(vector.rewardCredits - vector.costCredits).toLocaleString()} cr net war-chest spoils, +${vector.meritGain} Merit, +${vector.hegemonyGain}% Hegemony).`,
  };
  return {
    success: true,
    message: `${vector.title} on ${planet.name}! ${siegeNote}`,
    state: {
      ...apConflict.state,
      credits: netCredits,
      peakCredits: Math.max(state.peakCredits, netCredits),
      promotionMerit: clamp((state.promotionMerit ?? 0) + scaleRewardByMultiplier(vector.meritGain, apConflict.multiplier), 0, 100),
      factionRep: nextRep,
      galactic_heat: clamp((state.galactic_heat ?? 0) + vector.heatDelta, 0, 100),
      stats: scaled.stats,
      statProgress: scaled.statProgress,
      activeSieges: existingSieges.slice(0, 6),
      galacticState: {
        ...gState,
        galacticStability: clamp(gState.galacticStability - 5, 0, 100),
        factionPowerBalance: nextPower,
      },
      commandState: {
        ...cmd,
        conflictsInstigated: cmd.conflictsInstigated + 1,
        lastConflictYear: state.currentYear,
      },
      chronicle: prependChronicle(entry, state.chronicle),
    },
  };
}

/**
 * Processes annual passive delegation payouts from all assigned subordinates and active High-Level Policies
 * during `ageUpYear`.
 */
export function tickCommandHierarchyYear(
  state: CharacterState,
  catalog: GameCatalog
): CharacterState {
  if (!state.alive || state.prison) return state;
  const cmdInfo = getEffectiveCommandTier(state, catalog);
  if (!cmdInfo.canDelegate && !cmdInfo.canEnactPolicies) return state;
  const cmd = ensureCommandHierarchyState(state);
  if (cmd.subordinates.length === 0 && cmd.activePolicyIds.length === 0) {
    return state;
  }

  let creditsDelta = 0;
  let meritDelta = 0;
  let repDelta = 0;
  let heatDelta = 0;
  let corruptionDelta = 0;
  let hegemonyDelta = 0;
  let stabilityDelta = 0;
  const statMods: Record<string, number> = {};
  const summaryParts: string[] = [];

  const updatedSubs = cmdInfo.canDelegate ? cmd.subordinates.map((sub) => {
    const effFactor = (sub.skill * 0.7 + sub.loyalty * 0.3) / 100;
    let nextSkill = sub.skill;
    switch (sub.standingTask) {
      case 'duty_merit': {
        const m = Math.max(4, Math.round(8 * effFactor));
        meritDelta += m;
        repDelta += 2;
        break;
      }
      case 'logistics_revenue': {
        const c = Math.round((900 + Math.max(1, cmdInfo.activeTier) * 210) * effFactor);
        creditsDelta += c;
        statMods.intellect = (statMods.intellect ?? 0) + 1;
        break;
      }
      case 'counter_intel': {
        heatDelta -= 6;
        corruptionDelta -= 5;
        statMods.charisma = (statMods.charisma ?? 0) + 1;
        break;
      }
      case 'security_patrol': {
        statMods.health = (statMods.health ?? 0) + 3;
        statMods.morale = (statMods.morale ?? 0) + 4;
        statMods.combat = (statMods.combat ?? 0) + 1;
        break;
      }
      case 'tactical_training': {
        nextSkill = clamp(sub.skill + 3, 35, 100);
        statMods.combat = (statMods.combat ?? 0) + 1;
        statMods.intellect = (statMods.intellect ?? 0) + 1;
        meritDelta += 3;
        break;
      }
    }
    return {
      ...sub,
      skill: nextSkill,
    };
  }) : cmd.subordinates;

  if (updatedSubs.length > 0 && cmdInfo.canDelegate) {
    summaryParts.push(
      `${updatedSubs.length} subordinate${updatedSubs.length === 1 ? '' : 's'} executed standing orders`
    );
  }

  // Active High-Level Policies
  const activePolicies = COMMAND_POLICY_CATALOG.filter((p) =>
    cmd.activePolicyIds.includes(p.id)
  );
  if (activePolicies.length > 0 && cmdInfo.canEnactPolicies) {
    for (const pol of activePolicies) {
      creditsDelta += pol.annualCreditsDelta;
      meritDelta += pol.annualMeritDelta;
      hegemonyDelta += pol.annualHegemonyDelta;
      stabilityDelta += pol.annualStabilityDelta;
      heatDelta += pol.annualHeatDelta;
      repDelta += pol.annualRepDelta;
    }
    summaryParts.push(
      `${activePolicies.length} policy charter${activePolicies.length === 1 ? '' : 's'} enforced`
    );
  }

  if (summaryParts.length === 0) {
    return state;
  }

  const nextCredits = state.credits + creditsDelta;
  const scaled = applyScaledStatMods(state, statMods);
  const nextRep = {
    ...state.factionRep,
    [state.factionId]: clamp((state.factionRep[state.factionId] ?? 0) + repDelta, -100, 100),
  };

  const gState = ensureGalacticTimelineState(state, catalog);
  const nextPower = {
    ...gState.factionPowerBalance,
    [state.factionId]: clamp(
      (gState.factionPowerBalance[state.factionId] ?? 50) + hegemonyDelta,
      5,
      100
    ),
  };

  const detailBits: string[] = [];
  if (creditsDelta !== 0) {
    detailBits.push(`${creditsDelta > 0 ? '+' : ''}${creditsDelta.toLocaleString()} cr`);
  }
  if (meritDelta > 0) detailBits.push(`+${meritDelta} Merit`);
  if (hegemonyDelta > 0) detailBits.push(`+${hegemonyDelta}% Hegemony`);
  if (heatDelta < 0) detailBits.push(`${heatDelta} Heat`);

  const logEntry: ChronicleEntry = {
    id: makeUniqueChronicleId('chron_cmd_tick', state.currentYear, state.chronicle),
    year: state.currentYear,
    age: state.age,
    type: 'career',
    title: 'Annual Command Staff & Policy Report',
    body: `${summaryParts.join(' & ')}${detailBits.length > 0 ? ` (${detailBits.join(', ')})` : ''}.`,
  };

  return {
    ...state,
    credits: nextCredits,
    peakCredits: Math.max(state.peakCredits, nextCredits),
    promotionMerit: clamp((state.promotionMerit ?? 0) + meritDelta, 0, 100),
    factionRep: nextRep,
    galactic_heat: clamp((state.galactic_heat ?? 0) + heatDelta, 0, 100),
    politicalCorruption: clamp((state.politicalCorruption ?? 0) + corruptionDelta, 0, 100),
    stats: scaled.stats,
    statProgress: scaled.statProgress,
    galacticState: {
      ...gState,
      galacticStability: clamp(gState.galacticStability + stabilityDelta, 0, 100),
      factionPowerBalance: nextPower,
    },
    commandState: {
      ...cmd,
      subordinates: updatedSubs,
    },
    chronicle: prependChronicle(logEntry, state.chronicle),
  };
}
