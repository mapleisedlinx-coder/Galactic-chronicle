import { settleBusinessCareerExit } from './businessExit';
import {assetBuybackQuote,validBuyback} from './assetBuybackQuote';
export {activeAssetBuybacks,assetBuybackQuote} from './assetBuybackQuote';
import type { RngFn } from './enginePrimitives';
import { makeUniqueChronicleId } from './chronicleIds';
import { clamp } from './enginePrimitives';
import type {
  ActiveInjuryState,
  CharacterState,
  ChronicleEntry,
  GameCatalog,
  LastingScarRecord,
  OuterRimAliasRecord,
  PendingAssetBuyback,
  PendingCourtMartialNotice,
} from './types';

function addLog(
  state: CharacterState,
  prefix: string,
  type: ChronicleEntry['type'],
  title: string,
  body: string
): ChronicleEntry[] {
  const chronicle = Array.isArray(state.chronicle) ? state.chronicle : [];
  const entry: ChronicleEntry = {
    id: makeUniqueChronicleId(prefix, state.currentYear, chronicle, state.age),
    year: state.currentYear,
    age: state.age,
    type,
    title,
    body,
  };
  return [entry, ...chronicle].slice(0, 140);
}

// ============================================================================
// 1. LASTING SCARS VS UNTREATED INJURIES
// ============================================================================

const SCAR_LOCATIONS = [
  'Left Brow',
  'Right Shoulder',
  'Forearm Plating',
  'Collarbone',
  'Jawline',
];

/**
 * Records a permanent treated scar when an acute injury is cured via bacta/medbay,
 * clearing `activeInjury` so critical warnings disappear while honoring the character's grit.
 */
export function recordLastingScarFromHealedInjury(
  state: CharacterState,
  healedInjury: ActiveInjuryState | null | undefined
): CharacterState {
  if (!healedInjury) return state;
  const existing = state.lastingScars ?? [];
  const scarId = `scar_${healedInjury.id}_${state.currentYear}`;
  if (existing.some((s) => s.id === scarId)) {
    return { ...state, activeInjury: null };
  }
  const locationLabel = SCAR_LOCATIONS[existing.length % SCAR_LOCATIONS.length];
  const scar: LastingScarRecord = {
    id: scarId,
    sourceInjuryName: healedInjury.name,
    acquiredYear: healedInjury.sustainedYear ?? state.currentYear,
    healedYear: state.currentYear,
    locationLabel,
    gritBonus: 1,
  };
  return {
    ...state,
    activeInjury: null,
    lastingScars: [scar, ...existing].slice(0, 8),
  };
}

// ============================================================================
// 2. COURT-MARTIAL PREVIEW & FORMAL APPEAL
// ============================================================================

export function buildCourtMartialNotice(
  state: CharacterState,
  catalog: GameCatalog,
  charge = 'Tactical negligence & breach of sector orders'
): PendingCourtMartialNotice | null {
  if (!state.currentJobId) return null;
  const currentJob = catalog.jobs.find((j) => j.id === state.currentJobId);
  if (!currentJob) return null;

  const lowerTierJobs = catalog.jobs
    .filter(
      (j) =>
        j.faction === currentJob.faction &&
        j.era.includes(state.eraId) &&
        j.rankTier < currentJob.rankTier
    )
    .sort((a, b) => b.rankTier - a.rankTier);
  const demotionJob = lowerTierJobs[0] ?? null;

  return {
    id: `cm_${state.currentYear}_${currentJob.id}`,
    charge,
    issuedYear: state.currentYear,
    currentJobId: currentJob.id,
    currentJobTitle: currentJob.title,
    proposedDemotionJobId: demotionJob?.id ?? null,
    proposedDemotionTitle: demotionJob
      ? `${demotionJob.title} (Tier ${demotionJob.rankTier})`
      : 'Dishonorable Discharge from Service',
    penaltyCredits: Math.max(400, Math.round((currentJob.salary ?? 1200) * 0.35)),
    appealUsed: false,
  };
}

export function triggerCourtMartialNotice(
  state: CharacterState,
  catalog: GameCatalog,
  charge?: string
): CharacterState {
  if (state.pendingCourtMartial) return state;
  const notice = buildCourtMartialNotice(state, catalog, charge);
  if (!notice) return state;
  return {
    ...state,
    pendingCourtMartial: notice,
    chronicle: addLog(
      state,
      'cm_notice',
      'warning',
      'Court-Martial Summons Issued',
      `Tribunal convened regarding "${notice.charge}". Proposed penalty: ${notice.proposedDemotionTitle} and ${notice.penaltyCredits.toLocaleString()} cr fine. You may file an appeal before sentence executes.`
    ),
  };
}

export function evaluateCourtMartialAppealChance(
  state: CharacterState,
  mode: 'personal_defense' | 'legal_counsel'
): { chancePct: number; legalFee: number } {
  const legalFee = mode === 'legal_counsel' ? 900 : 0;
  const rep = state.factionRep?.[state.factionId] ?? 0;
  const merit = state.promotionMerit ?? 0;
  const base =
    26 +
    Math.round((state.stats?.charisma ?? 50) * 0.25) +
    Math.round((state.stats?.intellect ?? 50) * 0.2) +
    Math.round(Math.max(0, rep) * 0.18) +
    Math.round(merit * 0.15) +
    (mode === 'legal_counsel' ? 18 : 0);
  return {
    chancePct: clamp(base, 15, 92),
    legalFee,
  };
}

export function resolveCourtMartialAppeal(
  state: CharacterState,
  mode: 'personal_defense' | 'legal_counsel' | 'accept_sentence',
  catalog: GameCatalog,
  rng: RngFn = Math.random
): { state: CharacterState; success: boolean; overturned: boolean; message: string } {
  const notice = state.pendingCourtMartial;
  if (!notice) {
    return { state, success: false, overturned: false, message: 'No active court-martial pending.' };
  }

  if (mode === 'accept_sentence') {
    const nextCredits = Math.max(0, state.credits - notice.penaltyCredits);
    const nextJobId = notice.proposedDemotionJobId;
    const msg = `Accepted tribunal verdict: reassigned to ${notice.proposedDemotionTitle} (-${notice.penaltyCredits.toLocaleString()} cr).`;
    return {
      success: true,
      overturned: false,
      message: msg,
      state: settleBusinessCareerExit(state,{
        ...state,
        currentJobId: nextJobId,
        credits: nextCredits,
        pendingCourtMartial: null,
        stats: { ...state.stats, morale: clamp(state.stats.morale - 6, 0, 100) },
        chronicle: addLog(state, 'cm_accept', 'career', 'Court-Martial Sentence Accepted', msg),
      },catalog,'forced exit'),
    };
  }

  const { chancePct, legalFee } = evaluateCourtMartialAppealChance(state, mode);
  if (legalFee > 0 && state.credits < legalFee) {
    return {
      state,
      success: false,
      overturned: false,
      message: `Retaining tribunal counsel requires ${legalFee.toLocaleString()} cr.`,
    };
  }

  const roll = rng() * 100;
  const overturned = roll < chancePct;

  if (overturned) {
    const msg = `Tribunal Appeal Succeeded (${chancePct}% odds): Your commission as ${notice.currentJobTitle} was preserved${legalFee > 0 ? ` (-${legalFee.toLocaleString()} cr legal fee)` : ''}.`;
    return {
      success: true,
      overturned: true,
      message: msg,
      state: {
        ...state,
        credits: Math.max(0, state.credits - legalFee),
        pendingCourtMartial: null,
        stats: {
          ...state.stats,
          morale: clamp(state.stats.morale + 6, 0, 100),
        },
        chronicle: addLog(state, 'cm_win', 'career', 'Court-Martial Appeal Overturned', msg),
      },
    };
  }

  const reducedFine = Math.round(notice.penaltyCredits * 0.75);
  const totalOut = legalFee + reducedFine;
  const demotionJob = notice.proposedDemotionJobId
    ? catalog.jobs.find((j) => j.id === notice.proposedDemotionJobId)
    : null;
  const msg = `Tribunal Appeal Denied (${chancePct}% odds): Reassigned to ${demotionJob ? demotionJob.title : 'Civilian Reserve'} (-${totalOut.toLocaleString()} cr total costs). You may rebuild your name under an Outer Rim alias.`;
  return {
    success: true,
    overturned: false,
    message: msg,
    state: settleBusinessCareerExit(state,{
      ...state,
      currentJobId: notice.proposedDemotionJobId,
      credits: Math.max(0, state.credits - totalOut),
      criminalRecord: (state.criminalRecord ?? 0) + 1,
      pendingCourtMartial: null,
      stats: { ...state.stats, morale: clamp(state.stats.morale - 10, 0, 100) },
      chronicle: addLog(state, 'cm_fail', 'warning', 'Court-Martial Appeal Denied', msg),
    },catalog,'forced exit'),
  };
}

// ============================================================================
// 3. DEBTOR PAYMENT DEADLINE & ASSET BUYBACK WINDOW
// ============================================================================

/**
 * Places a delinquent asset or starship into a 1-year redemption escrow instead of instant
 * permanent seizure, giving the debtor a transparent buyback price before foreclosure finalizes.
 */
export function issueAssetBuybackNotice(
  state: CharacterState,
  catalog: GameCatalog,
  lenderName = 'InterGalactic Banking Clan'
): { state: CharacterState; created: PendingAssetBuyback | null } {
  if(!state.alive||state.age<18)return {state,created:null};
  const existing = (state.pendingAssetBuybacks??[]).filter(l=>validBuyback(state,l));
  const alreadyEscrowed = new Set(existing.map((b) => `${b.assetType}:${b.assetId}`));

  // Prefer seizing non-starter property first, then a non-flagship starship
  const seizableAssetId = (state.ownedAssetIds ?? []).find((id) => {
    if (alreadyEscrowed.has(`asset:${id}`)) return false;
    const def = catalog.life.assets.find((a) => a.id === id);
    return def && def.price > 0;
  });

  if (seizableAssetId) {
    const def = catalog.life.assets.find((a) => a.id === seizableAssetId)!;
    const buybackPrice = Math.max(400, Math.round(def.price * 0.65));
    const notice: PendingAssetBuyback = {
      id: `buyback_asset_${seizableAssetId}_${state.currentYear}`,
      owner:state.id,
      assetType: 'asset',
      assetId: seizableAssetId,
      assetName: def.name,
      lenderName,
      buybackPrice,
      seizedYear: state.currentYear,
      deadlineYear: state.currentYear + 1,
    };
    return {
      created: notice,
      state: {
        ...state,
        pendingAssetBuybacks: [notice, ...existing],
        chronicle: addLog(
          state,
          'buyback_notice',
          'warning',
          `Seizure Notice & Buyback Window: ${def.name}`,
          `${lenderName} placed a foreclosure lien on ${def.name}. You have until next year to pay the ${buybackPrice.toLocaleString()} cr buyback price before permanent seizure.`
        ),
      },
    };
  }

  const seizableShipId = (state.ownedStarshipIds ?? []).find(
    (id) => catalog.starships.some(s=>s.id===id)&&!alreadyEscrowed.has(`starship:${id}`)
  );
  if (seizableShipId) {
    const def = catalog.starships.find((s) => s.id === seizableShipId);
    const buybackPrice = Math.max(800, Math.round((def?.price ?? 4000) * 0.55));
    const notice: PendingAssetBuyback = {
      id: `buyback_ship_${seizableShipId}_${state.currentYear}`,
      owner:state.id,
      assetType: 'starship',
      assetId: seizableShipId,
      assetName: def?.name ?? seizableShipId,
      lenderName,
      buybackPrice,
      seizedYear: state.currentYear,
      deadlineYear: state.currentYear + 1,
    };
    return {
      created: notice,
      state: {
        ...state,
        pendingAssetBuybacks: [notice, ...existing],
        chronicle: addLog(
          state,
          'buyback_notice',
          'warning',
          `Impound Lien & Buyback Window: ${notice.assetName}`,
          `${lenderName} impounded ${notice.assetName}. Pay the ${buybackPrice.toLocaleString()} cr redemption price before next year to recover full title.`
        ),
      },
    };
  }

  return { state, created: null };
}

export function redeemAssetBuyback(state:CharacterState,buybackId:string,expectedSignature?:string):{state:CharacterState;success:boolean;message:string}{
 const q=assetBuybackQuote(state,buybackId);
 if(q.lock||!q.lien||expectedSignature!==undefined&&expectedSignature!==q.signature)return {state,success:false,message:q.lock??'This lien quote changed.'};
 const target=q.lien;
 const msg=`Redeemed ${target.assetName} from ${target.lenderName} for ${target.buybackPrice.toLocaleString()} cr before foreclosure deadline.`;
 return {success:true,message:msg,state:{...state,credits:state.credits-q.cost,pendingAssetBuybacks:(state.pendingAssetBuybacks??[]).filter(b=>b.id!==buybackId),stats:{...state.stats,morale:clamp(state.stats.morale+5,0,100)},chronicle:addLog(state,'buyback_redeem','life',`Asset Redeemed: ${target.assetName}`,msg)}};
}

export function expireOverdueBuybacksOnAgeUp(
  state: CharacterState,
  nextYear: number
): CharacterState {
  const list = state.pendingAssetBuybacks ?? [];
  if (list.length === 0) return state;

  const remaining: PendingAssetBuyback[] = [];
  let nextAssets = [...(state.ownedAssetIds ?? [])];
  let nextShips = [...(state.ownedStarshipIds ?? [])];
  let nextChronicle = state.chronicle;

  for (const lien of list) {
    if(!validBuyback(state,lien))continue;
    if (nextYear > lien.deadlineYear) {
      if (lien.assetType === 'asset') {
        nextAssets = nextAssets.filter((id) => id !== lien.assetId);
      } else {
        nextShips = nextShips.filter((id) => id !== lien.assetId);
      }
      nextChronicle = [
        {
          id: makeUniqueChronicleId('buyback_forfeit', nextYear, nextChronicle, state.age + 1),
          year: nextYear,
          age: state.age + 1,
          type: 'warning' as const,
          title: `Foreclosure Finalized: ${lien.assetName}`,
          body: `The redemption deadline passed. ${lien.lenderName} permanently foreclosed on ${lien.assetName}.`,
        },
        ...nextChronicle,
      ].slice(0, 140);
    } else {
      remaining.push(lien);
    }
  }

  return {
    ...state,
    ownedAssetIds: nextAssets,
    ownedStarshipIds: nextShips,
    pendingAssetBuybacks: remaining,
    chronicle: nextChronicle,
  };
}

// ============================================================================
// 4. OUTER RIM ALIAS REBUILD
// ============================================================================

export const OUTER_RIM_ALIAS_COST = 750;

export function canAdoptOuterRimAlias(state: CharacterState): {
  eligible: boolean;
  reason?: string;
  cost: number;
} {
  if (!state.alive || state.prison) {
    return { eligible: false, reason: 'Unavailable while deceased or incarcerated.', cost: OUTER_RIM_ALIAS_COST };
  }
  if (state.age < 18) {
    return { eligible: false, reason: 'Available from Age 18+.', cost: OUTER_RIM_ALIAS_COST };
  }
  if (state.outerRimAlias?.active) {
    return { eligible: false, reason: `Already operating under alias "${state.outerRimAlias.aliasName}".`, cost: OUTER_RIM_ALIAS_COST };
  }
  const disgraced =
    (state.criminalRecord ?? 0) >= 1 ||
    (state.galactic_heat ?? 0) >= 40 ||
    (state.factionRep?.[state.factionId] ?? 0) <= -20;
  if (!disgraced) {
    return {
      eligible: false,
      reason: 'Only needed when carrying a criminal record, High Heat (40+), or faction disgrace.',
      cost: OUTER_RIM_ALIAS_COST,
    };
  }
  if (state.credits < OUTER_RIM_ALIAS_COST) {
    return {
      eligible: false,
      reason: `Forged Outer Rim transit identichip costs ${OUTER_RIM_ALIAS_COST.toLocaleString()} cr.`,
      cost: OUTER_RIM_ALIAS_COST,
    };
  }
  return { eligible: true, cost: OUTER_RIM_ALIAS_COST };
}

export function adoptOuterRimAlias(
  state: CharacterState,
  rawAliasName: string,
  catalog: GameCatalog
): { state: CharacterState; success: boolean; message: string } {
  const gate = canAdoptOuterRimAlias(state);
  if (!gate.eligible) {
    return { state, success: false, message: gate.reason ?? 'Cannot adopt an Outer Rim alias right now.' };
  }

  const trimmed = rawAliasName.trim();
  const aliasName = trimmed.length >= 2 ? trimmed.slice(0, 36) : `Cade ${(state.name || 'Citizen').split(' ')[0]}'s Shadow`;
  const rimPlanet =
    catalog.planets.find((p) => p.id === 'tatooine') ??
    catalog.planets.find((p) => /outer rim/i.test(p.region)) ??
    catalog.planets[0];

  const prevHeat = state.galactic_heat ?? 0;
  const heatCleared = Math.min(prevHeat, 45);
  const nextHeat = Math.max(0, prevHeat - heatCleared);

  const aliasRecord: OuterRimAliasRecord = {
    aliasName,
    adoptedYear: state.currentYear,
    planetId: rimPlanet?.id ?? state.currentPlanetId,
    planetName: rimPlanet?.name ?? 'Outer Rim',
    active: true,
    heatCleared,
  };

  const msg = `Adopted Outer Rim alias "${aliasName}" on ${aliasRecord.planetName}. Cleared ${heatCleared} Heat, expunged local Rim warrants, and restored entry-tier civilian standing.`;

  return {
    success: true,
    message: msg,
    state: {
      ...state,
      credits: state.credits - OUTER_RIM_ALIAS_COST,
      galactic_heat: nextHeat,
      criminalRecord: Math.max(0, (state.criminalRecord ?? 0) - 1),
      currentPlanetId: aliasRecord.planetId,
      outerRimAlias: aliasRecord,
      factionRep: {
        ...(state.factionRep ?? {}),
        independent_civilian: Math.max(10, state.factionRep?.independent_civilian ?? 0),
      },
      stats: { ...state.stats, morale: clamp(state.stats.morale + 8, 0, 100) },
      chronicle: addLog(state, 'rim_alias', 'milestone', `Outer Rim Alias Adopted: ${aliasName}`, msg),
    },
  };
}
