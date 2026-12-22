/**
 * Galactic Chronicle v7.0.0 · Living Drama, Proactive Yearly Dispatches & Living Testament Engine
 *
 * Gives rivals, allies, family members, and heirs proactive yearly presence:
 *  - Up to 3 curated yearly dispatches per character year (deterministic & save-safe)
 *  - Rival Vendetta / Confrontation dispatches can launch live Stance & Momentum showdowns
 *  - Heir Mentorship & Living Testament preparation for late-life continuity
 *  - Full backward compatibility with v6.7 saves via readSovereignHorizon()
 */

import type { CharacterState } from './types';
import { clamp, makeLogId } from './enginePrimitives';
import type { TacticalStance } from './tacticalStance';

export interface LivingTestament {
  designatedHeirId: string | null;
  designatedHeirName: string | null;
  trustReserveCredits: number;
  motto: string;
  updatedYear: number;
}

export interface SovereignHorizonState {
  resolvedDispatchKeys: string[]; // format: `${year}:${dispatchId}`
  preferredStance?: TacticalStance;
  showdownsWon: number;
  showdownsFought: number;
  testament?: LivingTestament;
  lastMentoredYear?: number;
  inheritedMotto?: string | null;
  inheritedTrustCredits?: number;
}

export type YearlyDispatchKind = 'rival' | 'family' | 'heir' | 'testament' | 'dynasty';

export interface YearlyDispatchOption {
  id: 'primary' | 'secondary' | 'showdown';
  label: string;
  detail: string;
  costCredits?: number;
  launchesShowdown?: boolean;
}

export interface YearlyDispatch {
  id: string;
  yearKey: string;
  kind: YearlyDispatchKind;
  senderName: string;
  senderRole: string;
  title: string;
  body: string;
  urgent: boolean;
  resolved: boolean;
  rivalId?: string;
  rivalThreat?: number;
  personId?: string;
  options: YearlyDispatchOption[];
}

export function readSovereignHorizon(raw: unknown): SovereignHorizonState {
  if (!raw || typeof raw !== 'object') {
    return {
      resolvedDispatchKeys: [],
      showdownsWon: 0,
      showdownsFought: 0,
    };
  }
  const obj = raw as Partial<SovereignHorizonState>;
  const resolvedDispatchKeys = Array.isArray(obj.resolvedDispatchKeys)
    ? obj.resolvedDispatchKeys.filter((k): k is string => typeof k === 'string').slice(-80)
    : [];
  const preferredStance =
    obj.preferredStance === 'press' ||
    obj.preferredStance === 'guard' ||
    obj.preferredStance === 'counter'
      ? obj.preferredStance
      : undefined;
  const testament =
    obj.testament && typeof obj.testament === 'object'
      ? {
          designatedHeirId:
            typeof obj.testament.designatedHeirId === 'string'
              ? obj.testament.designatedHeirId
              : null,
          designatedHeirName:
            typeof obj.testament.designatedHeirName === 'string'
              ? obj.testament.designatedHeirName
              : null,
          trustReserveCredits:
            typeof obj.testament.trustReserveCredits === 'number'
              ? Math.max(0, Math.round(obj.testament.trustReserveCredits))
              : 0,
          motto:
            typeof obj.testament.motto === 'string' && obj.testament.motto.trim()
              ? obj.testament.motto.trim().slice(0, 96)
              : 'Remember the name we carried across the stars.',
          updatedYear:
            typeof obj.testament.updatedYear === 'number' ? obj.testament.updatedYear : 0,
        }
      : undefined;

  return {
    resolvedDispatchKeys,
    preferredStance,
    showdownsWon: typeof obj.showdownsWon === 'number' ? Math.max(0, obj.showdownsWon) : 0,
    showdownsFought:
      typeof obj.showdownsFought === 'number' ? Math.max(0, obj.showdownsFought) : 0,
    testament,
    lastMentoredYear:
      typeof obj.lastMentoredYear === 'number' ? obj.lastMentoredYear : undefined,
    inheritedMotto:
      typeof obj.inheritedMotto === 'string' && obj.inheritedMotto.trim()
        ? obj.inheritedMotto.trim().slice(0, 96)
        : undefined,
    inheritedTrustCredits:
      typeof obj.inheritedTrustCredits === 'number'
        ? Math.max(0, Math.round(obj.inheritedTrustCredits))
        : undefined,
  };
}

function makeYearKey(year: number, id: string): string {
  return `${year}:${id}`;
}

export function deriveYearlyDispatches(state: CharacterState): YearlyDispatch[] {
  if (!state.alive || state.prison) return [];
  const sh = readSovereignHorizon(state.sovereignHorizon);
  const resolvedSet = new Set(sh.resolvedDispatchKeys);
  const dispatches: YearlyDispatch[] = [];
  const year = state.currentYear;

  // 1. Proactive Rival Confrontation / Vendetta (Age 16+)
  if (state.age >= 16) {
    const activeRival = (state.rivals ?? []).find((r) => r.status === 'active');
    const nemesisName = activeRival?.name ?? (
      (state.galactic_heat ?? 0) >= 20
        ? 'Vex Ordo'
        : state.currentJobId
          ? 'Commander Korrigan'
          : 'Rael Duros'
    );
    const nemesisRole = activeRival?.title ?? (
      (state.galactic_heat ?? 0) >= 20
        ? 'Guild Tracker'
        : state.currentJobId
          ? 'Rival Officer'
          : 'Sector Broker'
    );
    const nemesisId = activeRival?.id ?? `sector_rival_${Math.abs(year % 7)}`;
    const threat = activeRival
      ? clamp(35 + (activeRival.threatLevel ?? 2) * 14, 30, 90)
      : clamp(32 + Math.round(state.stats.combat * 0.45), 28, 78);

    const id = `rival_confront_${nemesisId}`;
    const yearKey = makeYearKey(year, id);
    dispatches.push({
      id,
      yearKey,
      kind: 'rival',
      senderName: nemesisName,
      senderRole: nemesisRole,
      title: `${nemesisName} challenges your standing`,
      body: `${nemesisName} (${nemesisRole}) has moved on your contacts near ${state.homeworld}. Settle it face-to-face in a Stance Showdown, outmaneuver them politically, or buy breathing room.`,
      urgent: Boolean(activeRival) || (state.galactic_heat ?? 0) >= 30,
      resolved: resolvedSet.has(yearKey),
      rivalId: nemesisId,
      rivalThreat: threat,
      options: [
        {
          id: 'showdown',
          label: 'Confront in Showdown',
          detail: 'Interactive Stance & Momentum clash · High reward',
          launchesShowdown: true,
        },
        {
          id: 'primary',
          label: 'Outmaneuver Quietly',
          detail: '+3 intellect · +4 morale · Lowers heat',
        },
        {
          id: 'secondary',
          label: 'Pay Off Informants',
          detail: '−300 cr · Ends pressure cleanly · +2 charisma',
          costCredits: 300,
        },
      ],
    });
  }

  // 2. Proactive Family / Ally Dispatch
  const livingTies = state.relationships.filter((r) => r.alive);
  if (livingTies.length > 0) {
    const tieIdx = Math.abs(year + state.age) % livingTies.length;
    const person = livingTies[tieIdx];
    const id = `ally_dispatch_${person.id}`;
    const yearKey = makeYearKey(year, id);
    const highBond = person.affinity >= 65;
    dispatches.push({
      id,
      yearKey,
      kind: 'family',
      senderName: person.name,
      senderRole: person.role,
      title: highBond
        ? `${person.name} shares a private tip`
        : `${person.name} asks for an evening to talk`,
      body: highBond
        ? `${person.name} (${person.role}, ${person.affinity} bond) caught word of an off-ledger opportunity and offered to cut you in before the year closes.`
        : `${person.name} (${person.role}, ${person.affinity} bond) feels the distance growing and sent a direct holo-message asking where you stand.`,
      urgent: person.affinity < 40,
      resolved: resolvedSet.has(yearKey),
      personId: person.id,
      options: [
        {
          id: 'primary',
          label: highBond ? 'Back Their Plan' : 'Make Time Together',
          detail: highBond
            ? '+10 bond · +350 cr · +4 morale'
            : '+12 bond · +5 morale · −4 stress',
        },
        {
          id: 'secondary',
          label: 'Send a Brief Reply',
          detail: '+3 bond · Keep your schedule clear',
        },
      ],
    });
  }

  // 3. Heir Mentorship OR Age 50+ Living Testament Dispatch
  const livingChildren = state.relationships.filter(
    (r) => r.alive && r.role === 'Child' && (r.age ?? 0) >= 6,
  );
  if (livingChildren.length > 0) {
    const heir = livingChildren[0];
    const id = `heir_mentor_${heir.id}`;
    const yearKey = makeYearKey(year, id);
    dispatches.push({
      id,
      yearKey,
      kind: 'heir',
      senderName: heir.name,
      senderRole: `Heir · Age ${heir.age ?? 6}`,
      title: `Mentor ${heir.name} for the next generation`,
      body: `Spend focused time passing your craft, contacts, or discipline to ${heir.name}. Mentoring strengthens their readiness when your legacy passes on.`,
      urgent: state.age >= 50 && !sh.testament,
      resolved: resolvedSet.has(yearKey),
      personId: heir.id,
      options: [
        {
          id: 'primary',
          label: 'Teach Your Craft',
          detail: '+14 heir bond · +3 charisma · Logs heir legacy',
        },
        {
          id: 'secondary',
          label: 'Set Aside Trust (+500 cr)',
          detail: '−500 cr · Reserves heir trust & +8 bond',
          costCredits: 500,
        },
      ],
    });
  } else if (state.age >= 50) {
    const id = 'living_testament_review';
    const yearKey = makeYearKey(year, id);
    dispatches.push({
      id,
      yearKey,
      kind: 'testament',
      senderName: `House ${state.dynastyName ?? 'Legacy'}`,
      senderRole: 'Succession Desk',
      title: sh.testament ? 'Review your Living Testament' : 'Draft your Living Testament',
      body: sh.testament
        ? `Current motto: “${sh.testament.motto}” · Trust reserve ${sh.testament.trustReserveCredits.toLocaleString()} cr.`
        : 'Record your epitaph motto and reserve credits so retirement and succession carry your exact intent.',
      urgent: !sh.testament,
      resolved: resolvedSet.has(yearKey),
      options: [
        {
          id: 'primary',
          label: sh.testament ? 'Reaffirm Testament' : 'Seal Living Testament',
          detail: '+6 morale · Preserves dynasty motto & reserve',
        },
        {
          id: 'secondary',
          label: 'Endow Legacy Trust (600 cr)',
          detail: '−600 cr · Adds +600 cr to estate reserve · +8 morale',
          costCredits: 600,
        },
      ],
    });
  }

  // 5. Generation 2+ Dynasty Legacy Dispatch
  if ((state.generation ?? 1) >= 2 && state.parentSummary && state.age >= 18) {
    const dynastyName = state.dynastyName || state.name.split(' ').slice(-1)[0] || 'House';
    const mottoText = sh.inheritedMotto ? ` (“${sh.inheritedMotto}”)` : '';
    const id = `dynasty_legacy_${state.generation ?? 2}_${Math.floor(year / 2)}`;
    const yearKey = makeYearKey(year, id);
    dispatches.push({
      id,
      yearKey,
      kind: 'dynasty',
      senderName: `House ${dynastyName} Council`,
      senderRole: `Generation ${state.generation ?? 2} Mandate`,
      title: `Legacy of ${state.parentSummary.name}${mottoText}`,
      body: `Old allies of ${state.parentSummary.name} (${state.parentSummary.highestTitle}) expect you to declare how Generation ${state.generation ?? 2} will steer the ${dynastyName} name.`,
      urgent: false,
      resolved: resolvedSet.has(yearKey),
      options: [
        {
          id: 'primary',
          label: 'Honor House Covenant',
          detail: '+850 cr patronage · +3 charisma · +4 morale',
        },
        {
          id: 'secondary',
          label: 'Forge Independent Path',
          detail: '+3 intellect · +3 combat · +3 morale',
        },
      ],
    });
  }

  return dispatches.slice(0, 4);
}

export function resolveYearlyDispatch(
  state: CharacterState,
  dispatchId: string,
  optionId: 'primary' | 'secondary',
): { state: CharacterState; success: boolean; message: string } {
  const dispatches = deriveYearlyDispatches(state);
  const dispatch = dispatches.find((d) => d.id === dispatchId);
  if (!dispatch) {
    return { state, success: false, message: 'That dispatch is no longer active.' };
  }
  if (dispatch.resolved) {
    return { state, success: false, message: 'You have already answered this dispatch this year.' };
  }
  const option = dispatch.options.find((o) => o.id === optionId);
  if (!option) {
    return { state, success: false, message: 'Unknown dispatch response.' };
  }
  const cost = option.costCredits ?? 0;
  if (cost > 0 && state.credits < cost) {
    return {
      state,
      success: false,
      message: `Need ${cost.toLocaleString()} cr for ${option.label}.`,
    };
  }

  const sh = readSovereignHorizon(state.sovereignHorizon);
  const nextResolved = [...sh.resolvedDispatchKeys, dispatch.yearKey];
  let nextCredits = state.credits - cost;
  let nextStats = { ...state.stats };
  let nextHeat = state.galactic_heat ?? 0;
  let nextDeepLife = state.deepLife ? { ...state.deepLife } : undefined;
  let nextRelationships = state.relationships;
  let nextTestament = sh.testament;
  let nextLastMentoredYear = sh.lastMentoredYear;
  let title = dispatch.title;
  let body = '';

  if (dispatch.kind === 'rival') {
    if (optionId === 'primary') {
      nextStats.intellect = clamp(nextStats.intellect + 3, 0, 100);
      nextStats.morale = clamp(nextStats.morale + 4, 0, 100);
      nextHeat = clamp(nextHeat - 6, 0, 100);
      body = `You outmaneuvered ${dispatch.senderName} through quiet back-channels (+3 intellect, +4 morale, −6 heat).`;
    } else {
      nextStats.charisma = clamp(nextStats.charisma + 2, 0, 100);
      nextHeat = clamp(nextHeat - 10, 0, 100);
      body = `You paid 300 cr to clear ${dispatch.senderName}’s informants from your trail (+2 charisma, −10 heat).`;
    }
  } else if (dispatch.kind === 'family') {
    const person = state.relationships.find((r) => r.id === dispatch.personId);
    const highBond = (person?.affinity ?? 0) >= 65;
    const bondDelta = optionId === 'primary' ? (highBond ? 10 : 12) : 3;
    nextRelationships = state.relationships.map((r) =>
      r.id === dispatch.personId
        ? { ...r, affinity: clamp(r.affinity + bondDelta, 0, 100) }
        : r,
    );
    if (optionId === 'primary') {
      if (highBond) {
        nextCredits += 350;
        nextStats.morale = clamp(nextStats.morale + 4, 0, 100);
        body = `Backed ${dispatch.senderName}’s lead for +350 cr, +${bondDelta} bond, and +4 morale.`;
      } else {
        nextStats.morale = clamp(nextStats.morale + 5, 0, 100);
        if (nextDeepLife) nextDeepLife.stress = clamp((nextDeepLife.stress ?? 0) - 4, 0, 100);
        body = `Spent an unhurried evening with ${dispatch.senderName} (+${bondDelta} bond, +5 morale).`;
      }
    } else {
      body = `Sent a warm reply to ${dispatch.senderName} (+${bondDelta} bond).`;
    }
  } else if (dispatch.kind === 'heir') {
    const bondDelta = optionId === 'primary' ? 14 : 8;
    nextRelationships = state.relationships.map((r) =>
      r.id === dispatch.personId
        ? { ...r, affinity: clamp(r.affinity + bondDelta, 0, 100) }
        : r,
    );
    nextLastMentoredYear = state.currentYear;
    if (optionId === 'primary') {
      nextStats.charisma = clamp(nextStats.charisma + 3, 0, 100);
      nextStats.morale = clamp(nextStats.morale + 5, 0, 100);
      body = `Mentored ${dispatch.senderName} personally (+${bondDelta} heir bond, +3 charisma, +5 morale).`;
    } else {
      const prevReserve = nextTestament?.trustReserveCredits ?? 0;
      nextTestament = {
        designatedHeirId: dispatch.personId ?? nextTestament?.designatedHeirId ?? null,
        designatedHeirName: dispatch.senderName,
        trustReserveCredits: prevReserve + 500,
        motto:
          nextTestament?.motto ?? 'Stand firm when the hyperlanes turn dark.',
        updatedYear: state.currentYear,
      };
      body = `Reserved 500 cr in ${dispatch.senderName}’s succession trust (+${bondDelta} bond).`;
    }
  } else if (dispatch.kind === 'dynasty') {
    if (optionId === 'primary') {
      nextCredits += 850;
      nextStats.charisma = clamp(nextStats.charisma + 3, 0, 100);
      nextStats.morale = clamp(nextStats.morale + 4, 0, 100);
      body = `Upheld the ${state.dynastyName || 'House'} covenant from ${state.parentSummary?.name ?? 'your forebears'} (+850 cr, +3 charisma, +4 morale).`;
    } else {
      nextStats.intellect = clamp(nextStats.intellect + 3, 0, 100);
      nextStats.combat = clamp(nextStats.combat + 3, 0, 100);
      nextStats.morale = clamp(nextStats.morale + 3, 0, 100);
      body = `Set an independent course for Generation ${state.generation ?? 2} (+3 intellect, +3 combat, +3 morale).`;
    }
  } else {
    const reserveAdd = optionId === 'secondary' ? 600 : 0;
    const prevReserve = nextTestament?.trustReserveCredits ?? 0;
    nextTestament = {
      designatedHeirId: nextTestament?.designatedHeirId ?? null,
      designatedHeirName: nextTestament?.designatedHeirName ?? null,
      trustReserveCredits: prevReserve + reserveAdd,
      motto: nextTestament?.motto ?? 'Carry our house forward with clear eyes.',
      updatedYear: state.currentYear,
    };
    nextStats.morale = clamp(nextStats.morale + (optionId === 'secondary' ? 8 : 6), 0, 100);
    body =
      reserveAdd > 0
        ? `Endowed your Living Testament with +600 cr (total trust ${nextTestament.trustReserveCredits.toLocaleString()} cr).`
        : 'Sealed and affirmed your Living Testament for future generations (+6 morale).';
  }

  const nextState: CharacterState = {
    ...state,
    credits: nextCredits,
    peakCredits: Math.max(state.peakCredits, nextCredits),
    stats: nextStats,
    galactic_heat: nextHeat,
    deepLife: nextDeepLife,
    relationships: nextRelationships,
    sovereignHorizon: {
      ...sh,
      resolvedDispatchKeys: nextResolved,
      testament: nextTestament,
      lastMentoredYear: nextLastMentoredYear,
    },
    chronicle: [
      {
        id: makeLogId('event', state.currentYear, state.age, state.chronicle.length + 1),
        year: state.currentYear,
        age: state.age,
        type: 'event',
        title,
        body,
      },
      ...state.chronicle,
    ],
  };

  return { state: nextState, success: true, message: body };
}

export function updateLivingTestament(
  state: CharacterState,
  input: { designatedHeirId: string | null; motto: string; addReserveCredits?: number },
): { state: CharacterState; success: boolean; message: string } {
  const sh = readSovereignHorizon(state.sovereignHorizon);
  const addReserve = Math.max(0, Math.round(input.addReserveCredits ?? 0));
  if (addReserve > state.credits) {
    return {
      state,
      success: false,
      message: `Need ${addReserve.toLocaleString()} cr to endow the trust.`,
    };
  }
  const heir = input.designatedHeirId
    ? state.relationships.find((r) => r.id === input.designatedHeirId && r.alive)
    : null;
  const cleanMotto =
    input.motto.trim().slice(0, 96) || 'Remember the name we carried across the stars.';
  const prevReserve = sh.testament?.trustReserveCredits ?? 0;
  const nextTestament: LivingTestament = {
    designatedHeirId: heir?.id ?? null,
    designatedHeirName: heir?.name ?? null,
    trustReserveCredits: prevReserve + addReserve,
    motto: cleanMotto,
    updatedYear: state.currentYear,
  };

  const summary = `Living Testament updated${heir ? ` · Designated heir: ${heir.name}` : ''}${addReserve > 0 ? ` · +${addReserve.toLocaleString()} cr reserved` : ''}.`;
  return {
    success: true,
    message: summary,
    state: {
      ...state,
      credits: state.credits - addReserve,
      sovereignHorizon: {
        ...sh,
        testament: nextTestament,
      },
      chronicle: [
        {
          id: makeLogId('milestone', state.currentYear, state.age, state.chronicle.length + 1),
          year: state.currentYear,
          age: state.age,
          type: 'milestone',
          title: 'Living Testament Recorded',
          body: `${summary} Motto: “${cleanMotto}”`,
        },
        ...state.chronicle,
      ],
    },
  };
}

export function commitRivalShowdownResult(
  state: CharacterState,
  params: {
    dispatchId: string;
    rivalId: string;
    rivalName: string;
    outcome: 'victory' | 'defeat' | 'truce';
    countersLanded: number;
    overdriveUsed: boolean;
  },
): { state: CharacterState; message: string } {
  const sh = readSovereignHorizon(state.sovereignHorizon);
  const yearKey = makeYearKey(state.currentYear, params.dispatchId);
  const resolvedDispatchKeys = sh.resolvedDispatchKeys.includes(yearKey)
    ? sh.resolvedDispatchKeys
    : [...sh.resolvedDispatchKeys, yearKey];

  let nextCredits = state.credits;
  const nextStats = { ...state.stats };
  let nextHeat = state.galactic_heat ?? 0;
  let nextMerit = state.promotionMerit ?? 0;
  let nextRivals = state.rivals;
  let message = '';

  if (params.outcome === 'victory') {
    const bounty = 650 + params.countersLanded * 120 + (params.overdriveUsed ? 200 : 0);
    nextCredits += bounty;
    nextStats.combat = clamp(nextStats.combat + 4, 0, 100);
    nextStats.morale = clamp(nextStats.morale + 8, 0, 100);
    nextMerit = clamp(nextMerit + 8, 0, 100);
    nextHeat = clamp(nextHeat - 8, 0, 100);
    if (Array.isArray(state.rivals)) {
      nextRivals = state.rivals.map((r) =>
        r.id === params.rivalId
          ? {
              ...r,
              status: 'defeated' as const,
              resolvedOutcome: 'defeated' as const,
              lastEncounterYear: state.currentYear,
            }
          : r,
      );
    }
    message = `Besting ${params.rivalName} in a Stance Showdown earned +${bounty.toLocaleString()} cr, +4 combat, +8 morale, and +8 merit.`;
  } else if (params.outcome === 'truce') {
    nextStats.charisma = clamp(nextStats.charisma + 3, 0, 100);
    nextStats.morale = clamp(nextStats.morale + 3, 0, 100);
    message = `Brokered a tense stand-down with ${params.rivalName} (+3 charisma, +3 morale).`;
  } else {
    nextStats.health = clamp(nextStats.health - 10, 10, 100);
    nextStats.morale = clamp(nextStats.morale - 6, 0, 100);
    nextStats.combat = clamp(nextStats.combat + 2, 0, 100);
    message = `${params.rivalName} forced you back (−10 health, −6 morale), though you learned their rhythm (+2 combat).`;
  }

  return {
    message,
    state: {
      ...state,
      credits: nextCredits,
      peakCredits: Math.max(state.peakCredits, nextCredits),
      stats: nextStats,
      galactic_heat: nextHeat,
      promotionMerit: nextMerit,
      rivals: nextRivals,
      sovereignHorizon: {
        ...sh,
        resolvedDispatchKeys,
        showdownsFought: sh.showdownsFought + 1,
        showdownsWon: sh.showdownsWon + (params.outcome === 'victory' ? 1 : 0),
      },
      chronicle: [
        {
          id: makeLogId('milestone', state.currentYear, state.age, state.chronicle.length + 1),
          year: state.currentYear,
          age: state.age,
          type: params.outcome === 'defeat' ? 'warning' : 'milestone',
          title: `Rival Showdown · ${params.rivalName}`,
          body: message,
        },
        ...state.chronicle,
      ],
    },
  };
}
