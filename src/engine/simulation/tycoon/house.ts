import {usablePropertyRecords} from '../../propertyIntegrity';
import { checkCompanyManagementAccess } from '../../ageAndRoleGates';
import { clampInteger as clamp } from '../../limits';
import { makeLogId, isChildRelationship } from '../../enginePrimitives';
import type { CharacterState, TycoonEmpireState } from '../../types';
import { ANCESTRAL_SEAT_TIERS } from './catalog';
import { ensureTycoonEmpireState, getConsortiumValuation } from './valuation';

export function designateAncestralSeat(
  state: CharacterState,
  propertyId: string
): { state: CharacterState; success: boolean; message: string } {
  const gate = checkCompanyManagementAccess(state, true);
  if (!gate.allowed) return { state, success: false, message: gate.reason! };
  const prop = usablePropertyRecords(state).find((p) => p.id === propertyId);
  if (!prop) {
    return { state, success: false, message: 'Own or lease a property first to name your House Seat.' };
  }
  const emp = ensureTycoonEmpireState(state);
  const nextTier = (emp.ancestralSeatPropertyId === prop.id ? Math.max(1, emp.ancestralSeatTier) : 1) as 1 | 2 | 3 | 4;
  const nextEmp: TycoonEmpireState = {
    ...emp,
    ancestralSeatPropertyId: prop.id,
    ancestralSeatTier: nextTier,
    houseClout: emp.houseClout + (emp.ancestralSeatPropertyId ? 0 : 5),
  };

  const entry = {
    id: makeLogId('house_seat', state.currentYear, state.age, state.chronicle.length + 1),
    year: state.currentYear,
    age: state.age,
    type: 'milestone' as const,
    title: `Ancestral House Seat: ${prop.name}`,
    body: `${prop.name} on ${prop.planetName} now flies your dynasty banner, anchoring future heirs and generating House Clout.`,
  };

  return {
    state: {
      ...state,
      tycoonEmpire: nextEmp,
      chronicle: [entry, ...state.chronicle].slice(0, 140),
    },
    success: true,
    message: `${prop.name} crowned as your Ancestral House Seat.`,
  };
}

export function upgradeAncestralSeat(
  state: CharacterState
): { state: CharacterState; success: boolean; message: string } {
  const gate = checkCompanyManagementAccess(state, true);
  if (!gate.allowed) return { state, success: false, message: gate.reason! };
  const emp = ensureTycoonEmpireState(state);
  if (!emp.ancestralSeatPropertyId || !usablePropertyRecords(state).some(p => p.id === emp.ancestralSeatPropertyId)) {
    return { state, success: false, message: 'Designate an owned property as your House Seat first.' };
  }
  if (emp.ancestralSeatTier >= 4) {
    return { state, success: false, message: 'Your Ancestral House Seat has reached Sovereign Spire tier.' };
  }
  const nextTierNum = (emp.ancestralSeatTier + 1) as 1 | 2 | 3 | 4;
  const tierDef = ANCESTRAL_SEAT_TIERS.find((t) => t.tier === nextTierNum)!;
  if (state.credits < tierDef.upgradeCost) {
    return {
      state,
      success: false,
      message: `Need ${tierDef.upgradeCost.toLocaleString()} cr to upgrade to ${tierDef.name}.`,
    };
  }

  const nextEmp: TycoonEmpireState = {
    ...emp,
    ancestralSeatTier: nextTierNum,
    houseClout: emp.houseClout + tierDef.annualClout,
  };

  const entry = {
    id: makeLogId('seat_upgrade', state.currentYear, state.age, state.chronicle.length + 1),
    year: state.currentYear,
    age: state.age,
    type: 'milestone' as const,
    title: `Estate Elevated: ${tierDef.name}`,
    body: `Architects completed your ${tierDef.name} expansion (+${tierDef.annualClout} Clout/yr, -${Math.round(tierDef.taxReliefPct * 100)}% tax drag).`,
  };

  return {
    state: {
      ...state,
      credits: state.credits - tierDef.upgradeCost,
      stats: {
        ...state.stats,
        morale: clamp(state.stats.morale + 10, 0, 100),
      },
      tycoonEmpire: nextEmp,
      chronicle: [entry, ...state.chronicle].slice(0, 140),
    },
    success: true,
    message: `House Seat upgraded to ${tierDef.name}! (+${tierDef.annualClout} Clout/yr).`,
  };
}

export function hostDynasticGala(
  state: CharacterState,
  focus: 'deals' | 'senate' | 'family'
): { state: CharacterState; success: boolean; message: string } {
  const gate = checkCompanyManagementAccess(state, true);
  if (!gate.allowed) return { state, success: false, message: gate.reason! };
  const emp = ensureTycoonEmpireState(state);
  if (!emp.ancestralSeatPropertyId || emp.ancestralSeatTier < 1 || !usablePropertyRecords(state).some(p => p.id === emp.ancestralSeatPropertyId)) {
    return { state, success: false, message: 'Designate an Ancestral House Seat before hosting a Gala.' };
  }
  if (emp.lastGalaYear === state.currentYear) {
    return { state, success: false, message: 'You already hosted your House Gala this galactic year.' };
  }
  const cost = 2500 + emp.ancestralSeatTier * 1500;
  if (state.credits < cost) {
    return { state, success: false, message: `Need ${cost.toLocaleString()} cr to host the gala.` };
  }

  const cloutGain = 5 + emp.ancestralSeatTier * 3;
  let bonusCredits = 0;
  let repDelta = 4;
  let familyBoost = 0;
  let headline = '';

  if (focus === 'deals') {
    const val = getConsortiumValuation(state);
    bonusCredits = Math.round(cost * 1.45 + emp.acquiredSubsidiaryIds.length * 1600 + val.annualDividend * 0.15);
    headline = `Trade Gala netted +${(bonusCredits - cost).toLocaleString()} cr in deals & +${cloutGain} Clout.`;
  } else if (focus === 'senate') {
    repDelta = 10 + emp.ancestralSeatTier * 2;
    headline = `Senate Gala earned +${repDelta} faction standing & +${cloutGain + 4} House Clout.`;
  } else {
    familyBoost = 12;
    headline = `Dynasty Gala strengthened every living family bond by +${familyBoost} & +${cloutGain} Clout.`;
  }

  const nextClout = emp.houseClout + cloutGain + (focus === 'senate' ? 4 : 0);
  const nextCredits = state.credits - cost + bonusCredits;
  const nextRelationships =
    familyBoost > 0
      ? state.relationships.map((r) =>
          r.alive !== false && (r.married || isChildRelationship(r) || /^(mother|father|parent|sibling|brother|sister|spouse|grandparent|grandmother|grandfather)$/i.test(r.role)) ? { ...r, affinity: clamp(r.affinity + familyBoost, 0, 100) } : r
        )
      : state.relationships;

  const entry = {
    id: makeLogId('house_gala', state.currentYear, state.age, state.chronicle.length + 1),
    year: state.currentYear,
    age: state.age,
    type: 'life' as const,
    title: `Annual Dynastic Gala`,
    body: headline,
  };

  return {
    state: {
      ...state,
      credits: nextCredits,
      peakCredits: Math.max(state.peakCredits, nextCredits),
      factionRep: {
        ...state.factionRep,
        [state.factionId]: clamp((state.factionRep[state.factionId] ?? 0) + repDelta, -100, 100),
      },
      stats: {
        ...state.stats,
        charisma: clamp(state.stats.charisma + 2, 0, 100),
        morale: clamp(state.stats.morale + 8, 0, 100),
      },
      relationships: nextRelationships,
      tycoonEmpire: {
        ...emp,
        lastGalaYear: state.currentYear,
        houseClout: nextClout,
      },
      chronicle: [entry, ...state.chronicle].slice(0, 140),
    },
    success: true,
    message: headline,
  };
}
