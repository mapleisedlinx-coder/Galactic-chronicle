import { afterInteraction, isParent } from './sharedLife';
import { clampRange as clamp } from './limits';
import { makeUniqueChronicleId } from './chronicleIds';
import { canTakeFreeRoutine, hasActionPoints, markFreeRoutineUsed } from './actionPoints';
import { MEDBAY_PATCH_COST } from './simulation/medicalCare';
import {
  evaluateStatCheck,
  getFactionById,
} from './catalogIndex';
import { getVoyageMapSummary } from './simulation/voyageQuote';
import { checkGalacticExchangeAccess, checkTradeCargoAccess } from './ageAndRoleGates';
import { getCargoHoldCapacity, getGalacticMarketQuotes } from './galacticMarket';
import type {
  CharacterState,
  ChronicleEntry,
  GameCatalog,
  RelationshipRecord,
} from './types';

// ============================================================================
// 1. STRUCTURED JOB REQUIREMENT CHECKLIST
// ============================================================================

export { buildJobRequirementChecklist } from './simulation/employment';
export type { JobRequirementItem as RequirementCheckItem } from './simulation/employment';

// ============================================================================
// 2. COMBAT & FORCE READINESS SUMMARY
// ============================================================================

export interface CombatReadinessSummary {
  effectiveCombat: number;
  effectiveForce: number;
  health: number;
  weaponLabel: string;
  armorLabel: string;
  forceAlignmentLabel: string;
  injuryName: string | null;
  needsMedbay: boolean;
  medbayPatchCost: number;
  canAffordMedbay: boolean;
  readinessTier: 'ready' | 'caution' | 'critical';
  readinessLabel: string;
}

export function computeCombatReadinessSummary(
  state: CharacterState,
  catalog: GameCatalog
): CombatReadinessSummary {
  const effectiveCombat = evaluateStatCheck(
    state,
    { stat: 'combat', threshold: 50 },
    catalog
  ).current;
  const effectiveForce = state.forceSensitive
    ? evaluateStatCheck(state, { stat: 'forceLevel', threshold: 50 }, catalog).current
    : 0;

  const ownedAssets = (catalog.life?.assets ?? []).filter((a) =>
    state.ownedAssetIds.includes(a.id)
  );
  const bestWeaponAsset = ownedAssets
    .filter((a) => /saber|blaster|rifle|blade|spear|bowcaster|vibro|cannon|pistol|carbine/i.test(a.name) || (a.statBonus?.combat ?? 0) > 0)
    .sort((a, b) => (b.statBonus?.combat ?? 0) - (a.statBonus?.combat ?? 0))[0];
  const bestArmorAsset = ownedAssets
    .filter((a) => /armor|beskar|robe|cuirass|plate|cloak|helmet|vest|shield/i.test(a.name) || (a.statBonus?.health ?? 0) > 0)
    .sort(
      (a, b) =>
        (b.statBonus?.health ?? 0) +
        (b.statBonus?.combat ?? 0) -
        ((a.statBonus?.health ?? 0) + (a.statBonus?.combat ?? 0))
    )[0];

  const uniqueWeapon = state.ownedUniqueGear.find((g) =>
    /saber|blaster|rifle|blade|spear|bowcaster|vibro|cannon/i.test(g.itemName)
  );
  const uniqueArmor = state.ownedUniqueGear.find((g) =>
    /armor|beskar|robe|cuirass|plate|cloak|helmet/i.test(g.itemName)
  );

  const weaponLabel =
    uniqueWeapon?.itemName ?? bestWeaponAsset?.name ?? 'Standard Sidearm';
  const armorLabel =
    uniqueArmor?.itemName ?? bestArmorAsset?.name ?? 'Civilian Attire';

  let forceAlignmentLabel = 'Non-Force';
  if (state.forceSensitive) {
    if (state.forceAlignment >= 25) forceAlignmentLabel = `Light (+${state.forceAlignment})`;
    else if (state.forceAlignment <= -25) forceAlignmentLabel = `Dark (${state.forceAlignment})`;
    else forceAlignmentLabel = `Grey (${state.forceAlignment >= 0 ? '+' : ''}${state.forceAlignment})`;
  }

  const injuryName = state.activeInjury?.name ?? null;
  const health = Math.round(state.stats.health);
  const needsMedbay = Boolean(injuryName) || health < 75;
  const canAffordMedbay =
    state.alive &&
    !state.prison &&
    hasActionPoints(state) &&
    state.credits >= MEDBAY_PATCH_COST &&
    (Boolean(state.activeInjury) || health < 95);

  let readinessTier: CombatReadinessSummary['readinessTier'] = 'ready';
  let readinessLabel = 'Combat Ready';
  if (health < 45 || Boolean(injuryName)) {
    readinessTier = 'critical';
    readinessLabel = injuryName ? `Injured: ${injuryName}` : 'Critical Vitals';
  } else if (health < 75 || effectiveCombat < 35) {
    readinessTier = 'caution';
    readinessLabel = health < 75 ? 'Wounded — Medbay Advised' : 'Low Combat Readiness';
  }

  return {
    effectiveCombat,
    effectiveForce,
    health,
    weaponLabel,
    armorLabel,
    forceAlignmentLabel,
    injuryName,
    needsMedbay,
    medbayPatchCost: MEDBAY_PATCH_COST,
    canAffordMedbay,
    readinessTier,
    readinessLabel,
  };
}

// ============================================================================
// 3. GALACTIC EXCHANGE TOP ARBITRAGE ROUTES
// ============================================================================

export interface ArbitrageRouteOpportunity {
  commodityId: string;
  commodityName: string;
  illegal: boolean;
  buyPrice: number;
  sellPlanetId: string;
  sellPlanetName: string;
  sellPrice: number;
  profitPerUnit: number;
  fare: number;
  canAffordJump: boolean;
  ownedUnits: number;
  apCost: number;
  lockReason: string|null;
  projectedUnits:number;
  projectedNet:number;
  breakEvenUnits:number;
}

export function computeTopArbitrageRoutes(
  state: CharacterState,
  catalog: GameCatalog,
  limit = 3
): ArbitrageRouteOpportunity[] {
  if (!state.alive || state.prison || !checkGalacticExchangeAccess(state.age).allowed) return [];
  const localQuotes = getGalacticMarketQuotes(state, catalog).filter(q=>!q.def.illegal||checkTradeCargoAccess(state.age).allowed);
  const hold=getCargoHoldCapacity(state);
  if (localQuotes.length === 0) return [];

  const travelSummary = getVoyageMapSummary(state, catalog);
  const reachableDestinations = travelSummary.entries.filter(
    (e) => !e.isHomeBase && e.reachableByFleet
  );
  if (reachableDestinations.length === 0) return [];

  const candidates: ArbitrageRouteOpportunity[] = [];

  // Cache destination quotes per planet (usually 8-20 planets, very fast deterministic math)
  const destQuoteMap = new Map<
    string,
    {
      planetName: string;
      fare: number;
      canAffordJump: boolean;
      apCost:number;
      lockReason:string|null;
      priceByCommodity: Map<string, number>;
    }
  >();

  for (const dest of reachableDestinations) {
    const quotes = getGalacticMarketQuotes(
      { ...state, currentPlanetId: dest.planet.id },
      catalog
    );
    const priceByCommodity = new Map<string, number>();
    for (const q of quotes) {
      priceByCommodity.set(q.def.id, q.unitPrice);
    }
    destQuoteMap.set(dest.planet.id, {
      planetName: dest.planet.name,
      fare: dest.fare,
      canAffordJump: dest.canJumpNow,
      apCost:dest.actionCost??0,
      lockReason:dest.lockReason,
      priceByCommodity,
    });
  }

  for (const local of localQuotes) {
    let bestForCommodity: ArbitrageRouteOpportunity | null = null;
    for (const [planetId, destInfo] of destQuoteMap.entries()) {
      const sellPrice = destInfo.priceByCommodity.get(local.def.id);
      if (sellPrice === undefined) continue;
      const profitPerUnit = sellPrice - local.unitPrice;
      if (profitPerUnit < 200) continue;
      const free=Math.max(0,hold.capacity-hold.used);
      const affordable=Math.max(0,Math.floor((state.credits-destInfo.fare)/local.unitPrice));
      const projectedUnits=local.ownedUnits+Math.min(free,affordable);
      const projectedNet=projectedUnits*profitPerUnit-destInfo.fare;
      if (!bestForCommodity || projectedNet > bestForCommodity.projectedNet ||
        (projectedNet === bestForCommodity.projectedNet && profitPerUnit > bestForCommodity.profitPerUnit)) {
        bestForCommodity = {
          commodityId: local.def.id,
          commodityName: local.def.name,
          illegal: local.def.illegal,
          buyPrice: local.unitPrice,
          sellPlanetId: planetId,
          sellPlanetName: destInfo.planetName,
          sellPrice,
          profitPerUnit,
          fare: destInfo.fare,
          canAffordJump: destInfo.canAffordJump,
          ownedUnits: local.ownedUnits,
          apCost:destInfo.apCost,lockReason:destInfo.lockReason,projectedUnits,projectedNet,
          breakEvenUnits:Math.ceil(destInfo.fare/profitPerUnit),
        };
      }
    }
    if (bestForCommodity) {
      candidates.push(bestForCommodity);
    }
  }

  candidates.sort((a, b) => {
    // Rank real capacity- and budget-limited net opportunity, not an unfunded price spread.
    if(b.projectedNet!==a.projectedNet)return b.projectedNet-a.projectedNet;
    if (b.profitPerUnit !== a.profitPerUnit) return b.profitPerUnit - a.profitPerUnit;
    return a.fare - b.fare;
  });

  return candidates.slice(0, Math.max(1, limit));
}

// ============================================================================
// 4. RELATIONSHIP MILESTONE PROGRESS
// ============================================================================

export interface RelationshipMilestoneInfo {
  stageLabel: string;
  nextStageLabel: string | null;
  currentAffinity: number;
  nextTarget: number;
  progressPct: number;
  milestoneHint: string | null;
}

export function computeRelationshipMilestoneInfo(
  rel: RelationshipRecord
): RelationshipMilestoneInfo {
  const affinity = clamp(Math.round(rel.affinity), 0, 100);
  const stages = [
    { min: 0, label: 'Estranged', nextTarget: 25, nextLabel: 'Acquainted' },
    { min: 25, label: 'Distant', nextTarget: 50, nextLabel: 'Warm' },
    { min: 50, label: 'Warm', nextTarget: 75, nextLabel: 'Close' },
    { min: 75, label: 'Close', nextTarget: 90, nextLabel: 'Devoted' },
    { min: 90, label: 'Devoted', nextTarget: 100, nextLabel: 'Unbreakable' },
  ];

  let active = stages[0];
  for (const s of stages) {
    if (affinity >= s.min) active = s;
  }

  const isMaxed = affinity >= 100;
  const span = Math.max(1, active.nextTarget - active.min);
  const progressPct = isMaxed
    ? 100
    : clamp(Math.round(((affinity - active.min) / span) * 100), 0, 100);

  let milestoneHint: string | null = null;
  const isFamilyOrChild =
    rel.isChild || /parent|mother|father|guardian|sibling|child|foundling/i.test(rel.role);
  if (rel.married) {
    milestoneHint = affinity >= 80 ? 'Strong marriage (+Morale & legacy support)' : 'Bond to strengthen marriage';
  } else if (rel.isChild) {
    milestoneHint = affinity >= 75 ? 'High heir readiness & loyalty' : `Reach 75 affinity for peak mentorship (${75 - affinity} left)`;
  } else if (!isFamilyOrChild && affinity >= 70) {
    milestoneHint = 'High enough bond to court or deepen partnership';
  } else if (!isMaxed) {
    milestoneHint = `+${active.nextTarget - affinity} affinity to ${active.nextLabel}`;
  }

  return {
    stageLabel: isMaxed ? 'Unbreakable' : active.label,
    nextStageLabel: isMaxed ? null : active.nextLabel,
    currentAffinity: affinity,
    nextTarget: active.nextTarget,
    progressPct,
    milestoneHint,
  };
}

// ============================================================================
// 5. ACTION STATE DELTA SUMMARIZER (FEEDBACK CLARITY)
// ============================================================================

export interface StateDeltaChip {
  key: string;
  label: string;
  tone: 'positive' | 'negative' | 'neutral';
}

export function summarizeStateDelta(
  before: CharacterState,
  after: CharacterState,
  catalog?: GameCatalog | null
): StateDeltaChip[] {
  const chips: StateDeltaChip[] = [];

  const creditDelta = Math.round(after.credits - before.credits);
  if (creditDelta !== 0) {
    chips.push({
      key: 'credits',
      label: `${creditDelta > 0 ? '+' : ''}${creditDelta.toLocaleString()} cr`,
      tone: creditDelta > 0 ? 'positive' : 'negative',
    });
  }

  const statSpecs: Array<{ key: keyof CharacterState['stats']; label: string }> = [
    { key: 'health', label: 'Health' },
    { key: 'morale', label: 'Morale' },
    { key: 'intellect', label: 'Intellect' },
    { key: 'combat', label: 'Combat' },
    { key: 'charisma', label: 'Charisma' },
  ];
  for (const spec of statSpecs) {
    const diff = Math.round(after.stats[spec.key] - before.stats[spec.key]);
    if (diff !== 0) {
      chips.push({
        key: spec.key,
        label: `${diff > 0 ? '+' : ''}${diff} ${spec.label}`,
        tone: diff > 0 ? 'positive' : 'negative',
      });
    }
  }

  const forceDelta = Math.round(after.forceLevel - before.forceLevel);
  if (forceDelta !== 0) {
    chips.push({
      key: 'force',
      label: `${forceDelta > 0 ? '+' : ''}${forceDelta} Force`,
      tone: forceDelta > 0 ? 'positive' : 'negative',
    });
  }

  const factionId = after.factionId;
  const repDelta = Math.round((after.factionRep[factionId] ?? 0) - (before.factionRep[factionId] ?? 0));
  if (repDelta !== 0) {
    const fName = catalog ? getFactionById(catalog, factionId)?.shortName ?? 'Faction' : 'Faction';
    chips.push({
      key: 'rep',
      label: `${repDelta > 0 ? '+' : ''}${repDelta} ${fName} Rep`,
      tone: repDelta > 0 ? 'positive' : 'negative',
    });
  }

  const heatDelta = Math.round(after.galactic_heat - before.galactic_heat);
  if (heatDelta !== 0) {
    chips.push({
      key: 'heat',
      label: `${heatDelta > 0 ? '+' : ''}${heatDelta} Heat`,
      tone: heatDelta > 0 ? 'negative' : 'positive',
    });
  }

  return chips;
}

export function formatFeedbackWithDeltas(
  message: string,
  before: CharacterState,
  after: CharacterState,
  catalog?: GameCatalog | null
): string {
  const chips = summarizeStateDelta(before, after, catalog);
  if (chips.length === 0) return message;
  const lower = message.toLowerCase();
  const nonRedundant = chips.filter((chip) => {
    if (chip.key === 'credits' && /\bcr\b|credit/i.test(lower)) return false;
    if (chip.key === 'health' && /\bhealth\b/i.test(lower)) return false;
    if (chip.key === 'morale' && /\bmorale\b/i.test(lower)) return false;
    if (chip.key === 'intellect' && /\bintellect\b/i.test(lower)) return false;
    if (chip.key === 'combat' && /\bcombat\b/i.test(lower)) return false;
    if (chip.key === 'charisma' && /\bcharisma\b/i.test(lower)) return false;
    if (chip.key === 'force' && /\bforce\b/i.test(lower)) return false;
    if (chip.key === 'heat' && /\bheat\b/i.test(lower)) return false;
    if (chip.key === 'rep' && /\brep\b|standing/i.test(lower)) return false;
    return true;
  });
  if (nonRedundant.length === 0) return message;
  const summary = nonRedundant
    .slice(0, 3)
    .map((c) => c.label)
    .join(' · ');
  return `${message} (${summary})`;
}

// ============================================================================
// 6. ONE-TAP FAMILY CHECK-IN ACTION
// ============================================================================

export function performFamilyCheckIn(
  state: CharacterState
): { state: CharacterState; success: boolean; message: string } {
  if (!state.alive) {
    return { state, success: false, message: 'Character is no longer living.' };
  }
  if (state.prison) {
    return { state, success: false, message: 'Family holo-gatherings are unavailable while incarcerated.' };
  }
  const freeCheck = canTakeFreeRoutine(state, 'check_in');
  if (!freeCheck.allowed) {
    return {
      state,
      success: false,
      message: freeCheck.message ?? 'Quick check-in already used this year.',
    };
  }

  const livingIndices: number[] = [];
  state.relationships.forEach((rel, idx) => {
    if (rel.alive !== false) livingIndices.push(idx);
  });

  if (livingIndices.length === 0) {
    return { state, success: false, message: 'No living family or close contacts to check in with.' };
  }

  const sender = state.relationships.find(r => r.alive !== false && !r.detained && isParent(r))
    ?? state.relationships.find(r => r.alive !== false && !r.detained);
  const updatedRelationships = state.relationships.map((rel) =>
    rel.alive === false
      ? rel
      : afterInteraction(state, { ...rel, affinity: clamp(rel.affinity + 4, 0, 100) },
          rel === sender ? 'checkIn' : 'gather', state.age < 3 ? 'Your caregivers arranged family time.' : 'You caught up on a family call.')
  );

  const nextMorale = clamp(state.stats.morale + 3, 0, 100);
  const count = livingIndices.length;
  const entry: ChronicleEntry = {
    id: makeUniqueChronicleId('chron_family_checkin', state.currentYear, state.chronicle),
    year: state.currentYear,
    age: state.age,
    type: 'life',
    title: state.age < 3 ? 'Caregiver & Family Time' : 'Family Holo-Check-In',
    body: `${state.age < 3 ? "Your caregivers arranged family time with" : "Spent quality time checking in across the HoloNet and local quarters with"} ${count} loved ${
      count === 1 ? 'one' : 'ones'
    }, raising all living bonds by +4 affinity and lifting Morale (Free Annual Routine · 0 AP).`,
  };

  const nextState = markFreeRoutineUsed(
    {
      ...state,
      relationships: updatedRelationships,
      stats: {
        ...state.stats,
        morale: nextMorale,
      },
      chronicle: [...state.chronicle, entry],
    },
    'check_in'
  );

  return {
    state: nextState,
    success: true,
    message: `Free check-in with ${count} ${count === 1 ? 'contact' : 'contacts'} · 0 AP · +4 Affinity each · +3 Morale.`,
  };
}
