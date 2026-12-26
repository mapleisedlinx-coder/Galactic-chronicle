import { makeUniqueChronicleId } from './chronicleIds';
import { finishedCloseTies } from './closeTies';
import { clamp } from './enginePrimitives';
import { resolveNpcMemoryById } from './npcMemory';
import type { CharacterState, ChronicleEntry } from './types';

export interface UnifiedHorizonState {
  redeemedFavorIds?: string[];
  lastWarBondYear?: number;
  lastFocusSurgeYear?: number;
}

export type CrossSystemRippleStatus = 'available' | 'redeemed' | 'active_echo';

export interface CrossSystemRipple {
  id: string;
  sourceSystem: string;
  targetSystem: string;
  title: string;
  originDetail: string;
  payoffSummary: string;
  status: CrossSystemRippleStatus;
  actionLabel?: string;
}

export interface CrossSystemSummary {
  ripples: CrossSystemRipple[];
  availableCount: number;
  redeemedCount: number;
  echoCount: number;
}

const VALID_FAVOR_IDS = new Set([
  'favor_boardroom_senate',
  'favor_lantern_testimony',
  'favor_quay_voucher',
  'favor_letters_vouch',
  'favor_service_commendation',
  'favor_horizons_corridor',
  'favor_ties_intellect',
  'favor_ties_charisma',
  'favor_ties_rival_truce',
  'favor_bacta_nera_vouch',
  'favor_expansion_network',
]);

export function readUnifiedHorizon(raw?: UnifiedHorizonState): UnifiedHorizonState | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const out: UnifiedHorizonState = {};
  if (Array.isArray(raw.redeemedFavorIds)) {
    const clean = Array.from(
      new Set(
        raw.redeemedFavorIds.filter(
          (id): id is string => typeof id === 'string' && VALID_FAVOR_IDS.has(id)
        )
      )
    );
    if (clean.length > 0) out.redeemedFavorIds = clean;
  }
  if (typeof raw.lastWarBondYear === 'number' && Number.isSafeInteger(raw.lastWarBondYear)) {
    out.lastWarBondYear = raw.lastWarBondYear;
  }
  if (typeof raw.lastFocusSurgeYear === 'number' && Number.isSafeInteger(raw.lastFocusSurgeYear)) {
    out.lastFocusSurgeYear = raw.lastFocusSurgeYear;
  }
  return Object.keys(out).length > 0 ? out : undefined;
}

function appendRippleChronicle(
  state: CharacterState,
  idPrefix: string,
  title: string,
  body: string
): ChronicleEntry[] {
  const chronicle = Array.isArray(state.chronicle) ? state.chronicle : [];
  const entry: ChronicleEntry = {
    id: makeUniqueChronicleId(idPrefix, state.currentYear, chronicle, state.age),
    year: state.currentYear,
    age: state.age,
    type: 'life',
    title,
    body,
  };
  return [entry, ...chronicle].slice(0, 140);
}

interface FavorCheck {
  id: string;
  sourceSystem: string;
  targetSystem: string;
  title: string;
  originDetail: string;
  payoffSummary: string;
  actionLabel: string;
  unlocked: boolean;
}

function evaluateCrossSystemFavors(state: CharacterState): FavorCheck[] {
  const hasCompany = Boolean(
    (state.world?.firms && state.world.firms.length > 0) ||
      (state.realEstate?.properties && state.realEstate.properties.length > 0)
  );
  const hasLanternOrBeacon = Boolean(
    state.dock?.rescue ||
      state.dock?.inquiry ||
      (state.beacon && state.beacon.stage >= 1)
  );
  const hasQuayOrStation = Boolean(
    state.dock?.port || state.dock?.workshop?.stage || state.station
  );
  const hasKeptPromiseOrHouse = Boolean(
    state.mail?.ties.some((t) => t.kept > 0) ||
      (state.bloodlines?.grants && state.bloodlines.grants.length > 0) ||
      (state.homecoming?.album && state.homecoming.album.length > 0)
  );
  const hasServiceRecord = Boolean(
    state.commission ||
      (state.frontlines && state.frontlines.stage > 0) ||
      (state.serviceRecord && state.serviceRecord.postings > 0)
  );
  const hasExploration = Boolean(
    (state.horizons && Object.keys(state.horizons.pages).length > 0) ||
      (state.odyssey && state.odyssey.length > 0) ||
      state.farshore?.sites.some(Boolean)
  );

  const doneTies = finishedCloseTies(state);
  const hasAcademicTie = doneTies.some(
    ({ tie }) => tie.kind === 'academy' || tie.kind === 'family' || tie.kind === 'child'
  );
  const hasCircleTie = doneTies.some(
    ({ tie }) => tie.kind === 'work' || tie.kind === 'home' || tie.kind === 'friend'
  );
  const hasRivalTruce = doneTies.some(({ tie }) => tie.kind === 'rival' && tie.path === 'give');
  const neraFavor = (state.npcMemoryLedger ?? []).find(
    (m) => !m.resolved && m.id.startsWith('nera/') && m.kind === 'favor'
  );
  const completedPacksTotal = Object.values(
    state.expansionPackState?.completedCounts ?? {}
  ).reduce((sum, n) => sum + (Number.isFinite(n) ? n : 0), 0);

  const hasFleet = Boolean(state.fleetCommand);

  return [
    {
      id: 'favor_boardroom_senate',
      sourceSystem: 'Tycoon & Property',
      targetSystem: 'Career & Senate',
      title: 'Corporate Audit Dossier',
      originDetail: 'Your commercial ventures opened books that sector officials quietly rely on.',
      payoffSummary: '+12 political leverage · +10 promotion merit · +5 faction standing',
      actionLabel: 'File dossier',
      unlocked: hasCompany,
    },
    {
      id: 'favor_lantern_testimony',
      sourceSystem: 'Lantern & Beacon',
      targetSystem: 'Standing & Heat',
      title: 'Survivor Testimony',
      originDetail: 'Witnesses from your rescue or inquiry operations stand ready to vouch publicly.',
      payoffSummary: '−15 galactic heat · +8 morale · +8 promotion merit',
      actionLabel: 'Call witness',
      unlocked: hasLanternOrBeacon,
    },
    {
      id: 'favor_quay_voucher',
      sourceSystem: 'Hearth Quay & Docks',
      targetSystem: 'Personal Budget',
      title: 'Port Master Rebate',
      originDetail: 'Docking guilds and workshop crews owe you priority clearance on personal fees.',
      payoffSummary: '+650 cr trade rebate · −10 stress',
      actionLabel: 'Claim rebate',
      unlocked: hasQuayOrStation,
    },
    {
      id: 'favor_letters_vouch',
      sourceSystem: 'Letters & Bloodlines',
      targetSystem: 'Relationships & Faction',
      title: 'Vouched Word',
      originDetail: 'Kept promises and family ties carry weight across local circles.',
      payoffSummary: '+10 affinity with closest contact · +6 faction standing',
      actionLabel: 'Invoke word',
      unlocked: hasKeptPromiseOrHouse,
    },
    {
      id: 'favor_service_commendation',
      sourceSystem: 'Service & Frontlines',
      targetSystem: hasFleet ? 'Fleet & Promotion' : 'Career & Stipend',
      title: 'Veteran Commendation',
      originDetail: 'Shared tours and command postings earned an endorsement from senior officers.',
      payoffSummary: hasFleet
        ? '+14 promotion merit · +15 fleet readiness'
        : '+14 promotion merit · +450 cr muster grant',
      actionLabel: 'Present commendation',
      unlocked: hasServiceRecord,
    },
    {
      id: 'favor_horizons_corridor',
      sourceSystem: 'Horizons & Odyssey',
      targetSystem: 'Charts & Credits',
      title: 'Charted Corridor Grant',
      originDetail: 'Your planetary surveys and travel logs qualify for an archival cartography payout.',
      payoffSummary: '+500 cr survey grant · +4 morale',
      actionLabel: 'Submit charts',
      unlocked: hasExploration,
    },
    {
      id: 'favor_ties_intellect',
      sourceSystem: 'Close Ties',
      targetSystem: 'Career & Stipend',
      title: 'Scholarly & Kin Endorsement',
      originDetail: 'A completed academy or household Close Tie vouched for your work to sector reviewers.',
      payoffSummary: '+10 promotion merit · +550 cr stipend',
      actionLabel: 'Present endorsement',
      unlocked: hasAcademicTie,
    },
    {
      id: 'favor_ties_charisma',
      sourceSystem: 'Close Ties',
      targetSystem: 'Senate & Standing',
      title: 'Trusted Circle Backing',
      originDetail: 'Friends and colleagues from a finished Close Tie opened quiet corridors on your behalf.',
      payoffSummary: '+8 faction standing · +8 political leverage · −10 heat',
      actionLabel: 'Call on circle',
      unlocked: hasCircleTie,
    },
    {
      id: 'favor_ties_rival_truce',
      sourceSystem: 'Close Ties',
      targetSystem: hasFleet ? 'Fleet & Grit' : 'Combat & Credits',
      title: 'Rival Truce Accord',
      originDetail: 'Settling a Close Tie rivalry by truce turned an old opponent into a reluctant ally.',
      payoffSummary: hasFleet
        ? '+14 fleet readiness · +4 combat · −12 stress'
        : '+650 cr war chest · +4 combat · −12 stress',
      actionLabel: 'Honor truce',
      unlocked: hasRivalTruce,
    },
    {
      id: 'favor_bacta_nera_vouch',
      sourceSystem: 'The Bacta Line',
      targetSystem: 'Standing & Heat',
      title: 'Nera Venn Clinic Vouch',
      originDetail: 'Nera Venn logged your medical relief convoy and will speak to sector magistrates on your behalf.',
      payoffSummary: '−14 galactic heat · +6 faction standing · +6 morale (resolves clinic favor)',
      actionLabel: 'Call Nera Venn',
      unlocked: Boolean(neraFavor),
    },
    {
      id: 'favor_expansion_network',
      sourceSystem: 'Expansion Packs',
      targetSystem: 'Career & Credits',
      title: 'Galactic Network Dividend',
      originDetail: 'Contacts across multiple completed expansion dispatches pooled a cross-sector referral.',
      payoffSummary: '+600 cr · +8 promotion merit · +6 faction standing',
      actionLabel: 'Collect dividend',
      unlocked: completedPacksTotal >= 2,
    },
  ];
}

export function deriveCrossSystemRipples(state: CharacterState): CrossSystemSummary {
  const redeemedSet = new Set(state.unifiedHorizon?.redeemedFavorIds ?? []);
  const ripples: CrossSystemRipple[] = [];

  for (const check of evaluateCrossSystemFavors(state)) {
    const alreadyRedeemed = redeemedSet.has(check.id);
    if (!check.unlocked && !alreadyRedeemed) continue;
    ripples.push({
      id: check.id,
      sourceSystem: check.sourceSystem,
      targetSystem: check.targetSystem,
      title: check.title,
      originDetail: check.originDetail,
      payoffSummary: check.payoffSummary,
      status: alreadyRedeemed ? 'redeemed' : 'available',
      actionLabel: alreadyRedeemed ? undefined : check.actionLabel,
    });
  }

  // Active cross-mode passive echoes so players always see what is currently linking systems
  if (state.commission) {
    const labelMap: Record<NonNullable<CharacterState['commission']>, string> = {
      field: 'Field command (+4 Frontlines attack)',
      logistics: 'Logistics (−10% fleet repairs)',
      intelligence: 'Naval Intelligence (+15 dispatch score · +4 favor standing)',
      engineering: 'Fleet Engineering (−12% fleet repairs · +2 Frontlines attack)',
    };
    ripples.push({
      id: 'echo_commission',
      sourceSystem: 'Service Record',
      targetSystem: 'Fleet, Dispatches & Frontlines',
      title: 'Active Commission Track',
      originDetail: labelMap[state.commission],
      payoffSummary: 'Applied automatically across Fleet Command, Dispatches, and Frontlines.',
      status: 'active_echo',
    });
  }

  if (state.familyTrait === 'navigator') {
    ripples.push({
      id: 'echo_navigator',
      sourceSystem: 'Dynasty Inheritance',
      targetSystem: 'Galaxy Travel',
      title: 'Family Charts Active',
      originDetail: 'Your heir kept the family navigation charts across generations.',
      payoffSummary: '10% lower base travel fares across all 178 planets.',
      status: 'active_echo',
    });
  }

  if (state.dock?.port && !state.dock.port.ending) {
    ripples.push({
      id: 'echo_hearth_quay',
      sourceSystem: 'Dockside',
      targetSystem: 'Pre-Year Forecast',
      title: `Hearth Quay Lease · Year ${state.dock.port.year} of 3`,
      originDetail: `${state.dock.port.traffic} arrivals · ${state.dock.port.jobs} jobs · ${state.dock.port.cash.toLocaleString()} cr treasury`,
      payoffSummary: state.dock.port.selected
        ? 'Orders booked for year-end settlement.'
        : 'Needs orders before +1 Yr to avoid losing 4 arrivals and 3 jobs.',
      status: 'active_echo',
    });
  }

  const doneTies = finishedCloseTies(state);
  if (doneTies.length > 0) {
    ripples.push({
      id: 'echo_close_ties',
      sourceSystem: 'Close Ties',
      targetSystem: 'Bacta Line & Wartime Crises',
      title: `${doneTies.length} Completed Close Tie${doneTies.length === 1 ? '' : 's'}`,
      originDetail: 'Trusted people from your finished Close Ties back relief convoys and check in during galactic crises.',
      payoffSummary: 'Automatic Bacta Line relief discounts/bonuses & non-blocking wartime callbacks.',
      status: 'active_echo',
    });
  }

  const neraFavor = (state.npcMemoryLedger ?? []).find(
    (m) => !m.resolved && m.id.startsWith('nera/') && m.kind === 'favor'
  );
  if (neraFavor) {
    ripples.push({
      id: 'echo_bacta_nera',
      sourceSystem: 'The Bacta Line',
      targetSystem: 'Standing & NPC Memory',
      title: 'Clinic Favor Held by Nera Venn',
      originDetail: neraFavor.summary,
      payoffSummary: 'Redeemable anytime for heat clearance, faction standing, and morale.',
      status: 'active_echo',
    });
  }

  const availableCount = ripples.filter((r) => r.status === 'available').length;
  const redeemedCount = ripples.filter((r) => r.status === 'redeemed').length;
  const echoCount = ripples.filter((r) => r.status === 'active_echo').length;

  return { ripples, availableCount, redeemedCount, echoCount };
}

export function redeemCrossSystemFavor(
  state: CharacterState,
  favorId: string
): { state: CharacterState; success: boolean; message: string } {
  if (!state.alive) {
    return { state, success: false, message: 'Character is deceased.' };
  }
  if (state.prison) {
    return { state, success: false, message: 'Favors cannot be redeemed while detained.' };
  }
  const redeemed = state.unifiedHorizon?.redeemedFavorIds ?? [];
  if (redeemed.includes(favorId)) {
    return { state, success: false, message: 'This favor has already been redeemed.' };
  }
  const match = evaluateCrossSystemFavors(state).find((f) => f.id === favorId && f.unlocked);
  if (!match) {
    return { state, success: false, message: 'Favor requirements have not been met yet.' };
  }

  const nextUnified: UnifiedHorizonState = {
    ...state.unifiedHorizon,
    redeemedFavorIds: [...redeemed, favorId],
  };

  let next: CharacterState = {
    ...state,
    unifiedHorizon: nextUnified,
  };
  const factionKey = state.factionId || 'independent_civilian';
  const bumpRep = (s: CharacterState, delta: number): Record<string, number> => ({
    ...s.factionRep,
    [factionKey]: clamp((s.factionRep?.[factionKey] ?? 0) + delta, -100, 100),
  });

  let detail = '';

  if (favorId === 'favor_boardroom_senate') {
    next = {
      ...next,
      politicalPromotionBoost: clamp((next.politicalPromotionBoost ?? 0) + 12, 0, 60),
      promotionMerit: clamp((next.promotionMerit ?? 0) + 10, 0, 100),
      factionRep: bumpRep(next, 5),
    };
    detail = 'Filed your Corporate Audit Dossier: +12 political leverage, +10 promotion merit, and +5 faction standing.';
  } else if (favorId === 'favor_lantern_testimony') {
    next = {
      ...next,
      galactic_heat: clamp((next.galactic_heat ?? 0) - 15, 0, 100),
      promotionMerit: clamp((next.promotionMerit ?? 0) + 8, 0, 100),
      stats: { ...next.stats, morale: clamp(next.stats.morale + 8, 0, 100) },
    };
    detail = 'Survivors testified on your behalf: −15 galactic heat, +8 morale, and +8 promotion merit.';
  } else if (favorId === 'favor_quay_voucher') {
    const credits = next.credits + 650;
    next = {
      ...next,
      credits,
      peakCredits: Math.max(next.peakCredits, credits),
      deepLife: next.deepLife
        ? { ...next.deepLife, stress: clamp((next.deepLife.stress ?? 0) - 10, 0, 100) }
        : next.deepLife,
    };
    detail = 'Redeemed your Port Master Rebate: +650 cr and −10 stress.';
  } else if (favorId === 'favor_letters_vouch') {
    const livingIdx = next.relationships.reduce((best, r, i) => {
      if (r.alive === false) return best;
      if (best === -1) return i;
      return r.affinity > next.relationships[best].affinity ? i : best;
    }, -1);
    const relationships = next.relationships.map((r, i) =>
      i === livingIdx ? { ...r, affinity: clamp(r.affinity + 10, 0, 100) } : r
    );
    next = {
      ...next,
      relationships,
      factionRep: bumpRep(next, 6),
    };
    const contactName = livingIdx >= 0 ? relationships[livingIdx].name : 'your circle';
    detail = `Invoked your Vouched Word: +10 affinity with ${contactName} and +6 faction standing.`;
  } else if (favorId === 'favor_service_commendation') {
    if (next.fleetCommand) {
      next = {
        ...next,
        promotionMerit: clamp((next.promotionMerit ?? 0) + 14, 0, 100),
        fleetCommand: {
          ...next.fleetCommand,
          readiness: clamp((next.fleetCommand.readiness ?? 0) + 15, 0, 100),
        },
      };
      detail = 'Presented Veteran Commendation: +14 promotion merit and +15 fleet readiness.';
    } else {
      const credits = next.credits + 450;
      next = {
        ...next,
        credits,
        peakCredits: Math.max(next.peakCredits, credits),
        promotionMerit: clamp((next.promotionMerit ?? 0) + 14, 0, 100),
      };
      detail = 'Presented Veteran Commendation: +14 promotion merit and +450 cr muster grant.';
    }
  } else if (favorId === 'favor_horizons_corridor') {
    const credits = next.credits + 500;
    next = {
      ...next,
      credits,
      peakCredits: Math.max(next.peakCredits, credits),
      stats: { ...next.stats, morale: clamp(next.stats.morale + 4, 0, 100) },
    };
    detail = 'Submitted Charted Corridor logs: +500 cr survey grant and +4 morale.';
  } else if (favorId === 'favor_ties_intellect') {
    const credits = next.credits + 550;
    next = {
      ...next,
      credits,
      peakCredits: Math.max(next.peakCredits, credits),
      promotionMerit: clamp((next.promotionMerit ?? 0) + 10, 0, 100),
    };
    detail = 'Presented Scholarly & Kin Endorsement: +10 promotion merit and +550 cr stipend.';
  } else if (favorId === 'favor_ties_charisma') {
    next = {
      ...next,
      factionRep: bumpRep(next, 8),
      politicalPromotionBoost: clamp((next.politicalPromotionBoost ?? 0) + 8, 0, 60),
      galactic_heat: clamp((next.galactic_heat ?? 0) - 10, 0, 100),
    };
    detail = 'Called on your Trusted Circle: +8 faction standing, +8 political leverage, and −10 galactic heat.';
  } else if (favorId === 'favor_ties_rival_truce') {
    if (next.fleetCommand) {
      next = {
        ...next,
        fleetCommand: {
          ...next.fleetCommand,
          readiness: clamp((next.fleetCommand.readiness ?? 0) + 14, 0, 100),
        },
        stats: { ...next.stats, combat: clamp(next.stats.combat + 4, 0, 100) },
        deepLife: next.deepLife
          ? { ...next.deepLife, stress: clamp((next.deepLife.stress ?? 0) - 12, 0, 100) }
          : next.deepLife,
      };
      detail = 'Honored your Rival Truce Accord: +14 fleet readiness, +4 combat, and −12 stress.';
    } else {
      const credits = next.credits + 650;
      next = {
        ...next,
        credits,
        peakCredits: Math.max(next.peakCredits, credits),
        stats: { ...next.stats, combat: clamp(next.stats.combat + 4, 0, 100) },
        deepLife: next.deepLife
          ? { ...next.deepLife, stress: clamp((next.deepLife.stress ?? 0) - 12, 0, 100) }
          : next.deepLife,
      };
      detail = 'Honored your Rival Truce Accord: +650 cr war chest, +4 combat, and −12 stress.';
    }
  } else if (favorId === 'favor_bacta_nera_vouch') {
    const neraMem = (next.npcMemoryLedger ?? []).find(
      (m) => !m.resolved && m.id.startsWith('nera/') && m.kind === 'favor'
    );
    if (neraMem) {
      next = resolveNpcMemoryById(next, neraMem.id, next.age);
    }
    next = {
      ...next,
      galactic_heat: clamp((next.galactic_heat ?? 0) - 14, 0, 100),
      factionRep: bumpRep(next, 6),
      stats: { ...next.stats, morale: clamp(next.stats.morale + 6, 0, 100) },
    };
    detail = 'Nera Venn vouched for your relief runs: −14 galactic heat, +6 faction standing, and +6 morale.';
  } else if (favorId === 'favor_expansion_network') {
    const credits = next.credits + 600;
    next = {
      ...next,
      credits,
      peakCredits: Math.max(next.peakCredits, credits),
      promotionMerit: clamp((next.promotionMerit ?? 0) + 8, 0, 100),
      factionRep: bumpRep(next, 6),
    };
    detail = 'Collected your Galactic Network Dividend: +600 cr, +8 promotion merit, and +6 faction standing.';
  }

  next = {
    ...next,
    chronicle: appendRippleChronicle(
      next,
      'ripple_favor',
      `${match.title} Redeemed`,
      `${match.sourceSystem} → ${match.targetSystem}: ${detail}`
    ),
  };

  return { state: next, success: true, message: detail };
}
