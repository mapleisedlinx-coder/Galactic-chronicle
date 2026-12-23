import { clampInteger as clamp } from './limits';
import { getCrewPassiveBonuses } from './expandedSystems';
import { getLoadoutCheckBonuses } from './sandbox/loadouts';
import { getActiveModularShipBonuses } from './frontier/shipLoadout';
import { getActiveFleetFormationBonuses } from './frontier/state';
import { getMilitarySpecializationCombatBonus } from './livingGalaxyOverhaul';
import { getDestinyBonuses } from './destinies';
import { benefit as hasLastLightBenefit } from './lastLight';
import { getShipConquestReadinessBonuses } from './shipInteriorEngine';
import { computeMilitaryShipBayBuffs, supportOptions } from './military/squad';
import {
  OFFICER_RANK_LABELS,
  computeFleetAggregateModifiers,
  getFleetTacticalTheaters,
  normalizeFleetLoadouts,
} from './fleetExpansion';
import {
  resolveActiveNemesisForFleet,
  type ResolvedFleetNemesis,
} from './fleetNemesis';
import type {
  CharacterState,
  FleetBattleTheaterId,
  GameCatalog,
  MilitaryBattleSession,
} from './types';

export type TacticalModifierCategory =
  | 'stat'
  | 'officer'
  | 'loadout'
  | 'bay'
  | 'formation'
  | 'readiness'
  | 'squad'
  | 'command'
  | 'nemesis';

export interface TacticalModifierRow {
  id: string;
  category: TacticalModifierCategory;
  label: string;
  source: string;
  effectText: string;
  powerContribution: number;
  active: boolean;
  unlockHint?: string;
}

export interface FleetTacticalNumericModifiers {
  combatStatFirepowerPct: number;
  intellectCpBonus: number;
  shipDeckAttackPct: number;
  shipDeckDefensePct: number;
  shipDeckIonCooldownScale: number;
  readinessFactor: number;
  upgradeFactor: number;
  loadoutFirepowerPct: number;
  shieldBoostPct: number;
  wingReserves: number;
  startingCp: number;
  breachPct: number;
}

export interface FleetTacticalBreakdown {
  alliedEffectivePower: number;
  enemyEffectivePower: number;
  oddsPct: number;
  oddsLabel: string;
  modifiers: FleetTacticalNumericModifiers;
  nemesis: ResolvedFleetNemesis;
  rows: TacticalModifierRow[];
}

export interface MilitaryTacticalBreakdown {
  alliedEffectivePower: number;
  enemyEffectivePower: number;
  oddsPct: number;
  oddsLabel: string;
  rows: TacticalModifierRow[];
}

function classifyOddsLabel(oddsPct: number): string {
  if (oddsPct >= 72) return 'Decisive Advantage';
  if (oddsPct >= 58) return 'Tactical Advantage';
  if (oddsPct >= 44) return 'Contested Parity';
  if (oddsPct >= 30) return 'Uphill Engagement';
  return 'High-Risk Showdown';
}

export function computeFleetTacticalModifiers(
  state: CharacterState,
  catalog?: GameCatalog
): FleetTacticalNumericModifiers {
  const fc = state.fleetCommand;
  const mods = computeFleetAggregateModifiers(state);
  const formationBonuses = getActiveFleetFormationBonuses(state, catalog);
  const deckBonuses = getShipConquestReadinessBonuses(state);
  const loadouts = fc ? normalizeFleetLoadouts(fc) : { weapons: null, defenses: null, flightDeck: null, ownedIds: [] };
  const officers = fc?.officers ?? [];

  const hasChiefEngineer = officers.some((o) => o.role === 'chief_engineer');
  const hasTactician = officers.some((o) => o.role === 'tactician');
  const hasWingCommander = officers.some((o) => o.role === 'wing_commander');
  const hasBoardingCaptain = officers.some((o) => o.role === 'boarding_captain');

  const combatStat = clamp(state.stats?.combat ?? 50, 10, 130);
  const intellectStat = clamp(state.stats?.intellect ?? 50, 10, 130);
  const combatStatFirepowerPct = clamp(Math.round((combatStat - 50) * 0.35), -10, 22);
  const intellectCpBonus = Math.max(0, Math.floor((intellectStat - 45) / 5));

  const readinessFactor = fc ? 0.55 + (0.45 * clamp(fc.readiness, 20, 100)) / 100 : 1;
  const upgradeFactor = fc ? 1 + (fc.upgradeLevel - 1) * 0.16 : 1;
  const loadoutFirepowerPct = Math.round(mods.loadoutPowerTotal * 0.55);
  const shieldBoostPct =
    (hasChiefEngineer ? 15 : 0) +
    (loadouts.defenses ? 12 : 0) +
    deckBonuses.rtsFleetDefensePct;
  const wingReserves = Math.max(
    2,
    (fc?.wingmenCount ?? 2) + (hasWingCommander ? 2 : 0) + (loadouts.flightDeck ? 2 : 0)
  );
  const startingCp =
    45 +
    (hasTactician ? 20 : 0) +
    Math.round(mods.tacticalEdgeBonus * 0.4) +
    intellectCpBonus;

  return {
    combatStatFirepowerPct,
    intellectCpBonus,
    shipDeckAttackPct: deckBonuses.rtsFleetAttackPct,
    shipDeckDefensePct: deckBonuses.rtsFleetDefensePct,
    shipDeckIonCooldownScale: deckBonuses.rtsIonCooldownScale,
    readinessFactor: Number(readinessFactor.toFixed(2)),
    upgradeFactor: Number((upgradeFactor * (1 + Math.min(0.25, formationBonuses.fleetCombatPowerBonus * 0.008))).toFixed(2)),
    loadoutFirepowerPct,
    shieldBoostPct,
    wingReserves,
    startingCp,
    breachPct: hasBoardingCaptain ? 20 : 0,
  };
}

export function computeFleetTacticalBreakdown(
  state: CharacterState,
  theaterId: FleetBattleTheaterId,
  catalog?: GameCatalog,
  preferredNemesis?: { commander: string; callsign: string }
): FleetTacticalBreakdown | null {
  const fc = state.fleetCommand;
  if (!fc) return null;

  const theaters = getFleetTacticalTheaters();
  const theater = theaters.find((t) => t.id === theaterId) ?? theaters[0];
  const mods = computeFleetAggregateModifiers(state);
  const formationBonuses = getActiveFleetFormationBonuses(state, catalog);
  const deckBonuses = getShipConquestReadinessBonuses(state);
  const numeric = computeFleetTacticalModifiers(state, catalog);
  const loadouts = normalizeFleetLoadouts(fc);
  const officers = fc.officers ?? [];

  const nemesis = resolveActiveNemesisForFleet(
    state,
    preferredNemesis?.commander ?? theater.enemyCommanders[0] ?? 'Enemy Commodore',
    preferredNemesis?.callsign ?? theater.enemyCallsigns[0] ?? 'Hostile Flagship',
    preferredNemesis?.commander
  );

  const combatStat = clamp(state.stats?.combat ?? 50, 10, 130);
  const intellectStat = clamp(state.stats?.intellect ?? 50, 10, 130);
  const statPower = Math.round(numeric.combatStatFirepowerPct * 1.4 + numeric.intellectCpBonus * 2);

  const escortAlivePower = (fc.escortShips ?? [])
    .slice(0, 6)
    .reduce((sum, e) => sum + Math.round(e.power * (0.45 + 0.55 * (clamp(e.integrity, 10, 100) / 100))), 0);

  const baseHullPower = 52 + (fc.upgradeLevel - 1) * 18 + (fc.wingmenCount ?? 0) * 3;
  const deckPower = deckBonuses.rtsFleetAttackPct * 2 + deckBonuses.rtsFleetDefensePct * 2;
  const officerPower = mods.officerPowerTotal + Math.round(mods.tacticalEdgeBonus * 0.6);
  const loadoutPower = mods.loadoutPowerTotal;
  const formationPower = formationBonuses.fleetCombatPowerBonus;

  const rawAllied =
    baseHullPower +
    escortAlivePower +
    officerPower +
    loadoutPower +
    formationPower +
    deckPower +
    statPower;
  const alliedEffectivePower = Math.max(25, Math.round(rawAllied * numeric.readinessFactor));

  const enemyBasePower = Math.round(theater.difficulty * 2.1);
  const enemyNemesisAdd = Math.round(enemyBasePower * nemesis.powerScaleAdd);
  const enemyEffectivePower = enemyBasePower + enemyNemesisAdd;

  const ratio = alliedEffectivePower / Math.max(1, alliedEffectivePower + enemyEffectivePower);
  const oddsPct = clamp(Math.round(ratio * 100), 15, 92);

  const rows: TacticalModifierRow[] = [
    {
      id: 'fleet_stats',
      category: 'stat',
      label: 'Commander Attributes',
      source: `Combat ${combatStat} · Intellect ${intellectStat}`,
      effectText: `${numeric.combatStatFirepowerPct >= 0 ? '+' : ''}${numeric.combatStatFirepowerPct}% Flagship Firepower · +${numeric.intellectCpBonus} Starting CP`,
      powerContribution: statPower,
      active: true,
    },
    {
      id: 'fleet_readiness',
      category: 'readiness',
      label: 'Flagship & Drydock Readiness',
      source: `${fc.callsign} (Refit Mk ${fc.upgradeLevel}) · ${fc.readiness}% Ready`,
      effectText: `${Math.round(numeric.readinessFactor * 100)}% hull combat efficiency · +${(fc.upgradeLevel - 1) * 16}% hull scale`,
      powerContribution: Math.round(baseHullPower * numeric.readinessFactor),
      active: fc.readiness >= 70,
      unlockHint: fc.readiness < 80 ? 'Overhaul at Drydock to restore 100% hull efficiency.' : undefined,
    },
    {
      id: 'fleet_escorts',
      category: 'formation',
      label: 'Task Force & Wing Doctrine',
      source: `${(fc.escortShips ?? []).length} Escort${(fc.escortShips ?? []).length === 1 ? '' : 's'} · ${formationBonuses.formation?.name ?? 'Standard Line'}`,
      effectText: `+${escortAlivePower} escort power · ${numeric.wingReserves} wing reserves · +${formationBonuses.fleetCombatPowerBonus} doctrine`,
      powerContribution: escortAlivePower + formationPower,
      active: (fc.escortShips ?? []).length > 0 || formationPower > 0,
      unlockHint:
        (fc.escortShips ?? []).length === 0
          ? 'Requisition or capture escorts to expand your battle line & unlock formations.'
          : undefined,
    },
    {
      id: 'fleet_officers',
      category: 'officer',
      label: 'Bridge Officer Staff',
      source:
        officers.length > 0
          ? officers.map((o) => `${OFFICER_RANK_LABELS[o.rank]} ${o.name} (${o.roleLabel})`).join(' · ')
          : 'No Bridge Officers Appointed',
      effectText:
        officers.length > 0
          ? `+${mods.officerPowerTotal} Staff Power · +${mods.tacticalEdgeBonus} Edge · ${numeric.breachPct > 0 ? `${numeric.breachPct}% Hardpoint Breach · ` : ''}+${mods.captureChanceBonus}% Capture`
          : 'Vacant bridge billets grant no starting CP, shield, wing, or breach bonuses.',
      powerContribution: officerPower,
      active: officers.length > 0,
      unlockHint:
        officers.length < 4
          ? 'Appoint Tactician (+20 CP), Wing Cmdr (+2 Wings), Engineer (+15% Shields), or Boarding Capt (+20% Breach).'
          : undefined,
    },
    {
      id: 'fleet_loadouts',
      category: 'loadout',
      label: 'Capital Subsystems',
      source: [loadouts.weapons, loadouts.defenses, loadouts.flightDeck].filter(Boolean).length > 0
        ? `${[loadouts.weapons, loadouts.defenses, loadouts.flightDeck].filter(Boolean).length}/3 Loadout Bays Equipped`
        : 'Stock Capital Loadout',
      effectText:
        loadoutPower > 0
          ? `+${numeric.loadoutFirepowerPct}% Weapons · +${loadouts.defenses ? 12 : 0}% Shields · +${loadouts.flightDeck ? 2 : 0} Hangar Wings`
          : 'Install Weapons, Defenses, and Flight Deck modules in Drydock.',
      powerContribution: loadoutPower,
      active: loadoutPower > 0,
      unlockHint: loadoutPower === 0 ? 'Install modular fleet loadouts in Shipyard Drydock.' : undefined,
    },
    {
      id: 'fleet_deck_bays',
      category: 'bay',
      label: 'Personal Ship Deck & Crew Stations',
      source: `${deckBonuses.upgradedRoomsCount} Refit Bays · ${deckBonuses.staffedStationsCount}/5 Stations`,
      effectText:
        deckPower > 0
          ? `+${deckBonuses.rtsFleetAttackPct}% Attack · +${deckBonuses.rtsFleetDefensePct}% Shield Cap · Ion CD x${deckBonuses.rtsIonCooldownScale.toFixed(2)}`
          : 'Upgrade Cockpit / Engineering & assign Gunner/Pilot on your personal ship.',
      powerContribution: deckPower,
      active: deckPower > 0,
      unlockHint:
        deckPower === 0
          ? 'Upgrade Ship Interior bays and staff Pilot/Gunner stations for fleet-wide buffs.'
          : undefined,
    },
  ];

  if (nemesis.isExistingNemesis || nemesis.refits.length > 0) {
    rows.push({
      id: 'fleet_nemesis',
      category: 'nemesis',
      label: `Nemesis Escalation · Tier ${nemesis.grudgeTier}`,
      source: `${nemesis.name} (${nemesis.tierTitle})`,
      effectText:
        nemesis.refitMetas.length > 0
          ? `${nemesis.refitMetas.map((r) => r.shortTag).join(' · ')} (+${nemesis.bountyCredits.toLocaleString()} cr Bounty)`
          : `Tracked Rival (+${nemesis.bountyCredits.toLocaleString()} cr Victory Bounty)`,
      powerContribution: -enemyNemesisAdd,
      active: true,
    });
  }

  return {
    alliedEffectivePower,
    enemyEffectivePower,
    oddsPct,
    oddsLabel: classifyOddsLabel(oddsPct),
    modifiers: numeric,
    nemesis,
    rows,
  };
}

export function computeMilitaryTacticalBreakdown(
  state: CharacterState | undefined,
  session: MilitaryBattleSession,
  catalog?: GameCatalog
): MilitaryTacticalBreakdown {
  if (!state) {
    const enemyEffectivePower = Math.max(20, Math.round(session.deployment.enemyPower * 1.4));
    const alliedEffectivePower = 60 + session.playerAttackBonus * 2 + session.playerDefenseBonus;
    const oddsPct = clamp(
      Math.round((alliedEffectivePower / Math.max(1, alliedEffectivePower + enemyEffectivePower)) * 100),
      15,
      92
    );
    return {
      alliedEffectivePower,
      enemyEffectivePower,
      oddsPct,
      oddsLabel: classifyOddsLabel(oddsPct),
      rows: [],
    };
  }

  const isSpace = session.theater === 'space';
  const crewBonus = getCrewPassiveBonuses(state);
  const loadoutBonus = getLoadoutCheckBonuses(state);
  const injuryPenalty = state.activeInjury ? Math.round(state.activeInjury.combatPenalty * 0.5) : 0;
  const combatVal = clamp(
    (state.stats.combat ?? 50) + crewBonus.combatChecks + loadoutBonus.combat + loadoutBonus.all - injuryPenalty,
    10,
    130
  );
  const intellectVal = clamp(
    (state.stats.intellect ?? 50) + crewBonus.intellectChecks + loadoutBonus.intellect + loadoutBonus.all,
    10,
    130
  );
  const charismaVal = clamp(
    (state.stats.charisma ?? 50) + crewBonus.charismaChecks + loadoutBonus.charisma + loadoutBonus.all,
    10,
    130
  );

  const statAtk = Math.round((combatVal - 50) * 0.22 + (intellectVal - 50) * 0.1);
  const statDef = Math.round((intellectVal - 50) * 0.14 + (charismaVal - 50) * 0.1);

  const ownedShipIds = state.ownedStarshipIds ?? [];
  const refitCount = ownedShipIds.reduce(
    (sum, shipId) => sum + (state.shipUpgradesByShipId?.[shipId]?.length ?? 0),
    0
  );
  const shipBonus = isSpace ? Math.min(12, ownedShipIds.length * 2 + refitCount * 2) : 0;
  const shipBayBuffs = session.shipBayBuffs ?? computeMilitaryShipBayBuffs(state);
  const modularBonuses = isSpace && catalog ? getActiveModularShipBonuses(state, catalog) : null;
  const specBonus = getMilitarySpecializationCombatBonus(state);
  const specAtk = isSpace ? specBonus.spaceAttackBonus : specBonus.groundAttackBonus;
  const specDef = isSpace ? specBonus.spaceDefenseBonus : specBonus.groundDefenseBonus;
  const destiny = getDestinyBonuses(state);
  const destinyAtk = isSpace ? destiny.spaceCombatPower : destiny.groundCombatPower;
  const lastLightBonus = hasLastLightBenefit(state, 2) ? 2 : 0;
  const rankTier = Math.max(1, session.rankTier ?? state.highestRankTier ?? 1);
  const rankBonus = Math.min(14, Math.floor(rankTier * 0.7));

  const activePartner = session.wing
    ? supportOptions(state).find((s) => s.id === session.wing)
    : undefined;

  const bayPower =
    shipBayBuffs.armoryAttackBonus +
    shipBayBuffs.holoDefenseBonus +
    Math.round(shipBayBuffs.medbayHealBonus * 0.5) +
    (modularBonuses ? modularBonuses.spaceCombatBonus + Math.round(modularBonuses.mitigationPct * 0.5) : 0);

  const rows: TacticalModifierRow[] = [
    {
      id: 'mil_stats',
      category: 'stat',
      label: 'Personal Combat & Intellect',
      source: `Cbt ${combatVal} · Int ${intellectVal} · Cha ${charismaVal}${injuryPenalty > 0 ? ` (Injury -${injuryPenalty})` : ''}`,
      effectText: `${statAtk >= 0 ? '+' : ''}${statAtk} Attack · ${statDef >= 0 ? '+' : ''}${statDef}% Mitigation`,
      powerContribution: statAtk + statDef,
      active: true,
    },
    {
      id: 'mil_command',
      category: 'command',
      label: 'Command Rank & Branch Track',
      source: `${session.unitDesignation} (Tier ${rankTier})${specBonus.specName ? ` · ${specBonus.specName}` : ''}`,
      effectText: `+${Math.round(rankBonus * 0.5) + specAtk} Attack · +${specDef}% Mitigation`,
      powerContribution: Math.round(rankBonus * 0.5) + specAtk + specDef,
      active: true,
    },
    {
      id: 'mil_bays',
      category: 'bay',
      label: 'Flagship Bays & Ship Refits',
      source: `Armory T${shipBayBuffs.armoryTier} · Holo-Table T${shipBayBuffs.holoTableTier} · Med-Bay T${shipBayBuffs.medbayTier}`,
      effectText:
        bayPower + shipBonus > 0
          ? `+${shipBayBuffs.armoryAttackBonus + (modularBonuses?.spaceCombatBonus ?? 0) + Math.round(shipBonus * 0.6)} Atk · +${shipBayBuffs.holoDefenseBonus + Math.round(shipBonus * 0.5)}% Def · +${shipBayBuffs.medbayHealBonus} Hull`
          : 'No upgraded ship bays installed yet.',
      powerContribution: bayPower + shipBonus,
      active: bayPower + shipBonus > 0,
      unlockHint:
        bayPower === 0 ? 'Upgrade Ship Interior bays to gain Attack, Mitigation, and Opening Momentum.' : undefined,
    },
    {
      id: 'mil_squad',
      category: 'squad',
      label: isSpace ? 'Assigned Wingmate' : 'Assigned Fireteam Lead',
      source: activePartner ? `${activePartner.name} (${activePartner.role} · Trust ${activePartner.trust}%)` : 'Unassigned',
      effectText: activePartner
        ? `+${activePartner.attack} Atk · +${activePartner.defense}% Def (${activePartner.specialtyTrait})`
        : 'Assign Nia Sol, Tev Orin, or Ivo Renn below for squad combat perks.',
      powerContribution: activePartner ? activePartner.attack + activePartner.defense : 0,
      active: Boolean(activePartner),
      unlockHint: !activePartner ? 'Select a squadmate below before beginning engagement.' : undefined,
    },
  ];

  if (destinyAtk > 0 || lastLightBonus > 0 || (state.forceSensitive && state.forceLevel >= 25)) {
    const forceAtk = state.forceSensitive && state.forceLevel >= 25 ? Math.min(8, Math.floor(state.forceLevel / 15)) : 0;
    rows.push({
      id: 'mil_edge',
      category: 'readiness',
      label: 'Force, Destiny & Escort Perks',
      source: [
        forceAtk > 0 ? `Force ${state.forceLevel}` : null,
        destinyAtk > 0 ? 'Destiny Titles' : null,
        lastLightBonus > 0 ? 'Last Light Fleet' : null,
      ]
        .filter(Boolean)
        .join(' · '),
      effectText: `+${forceAtk + destinyAtk + lastLightBonus} Attack · +${Math.round(forceAtk * 0.5) + Math.floor(destinyAtk * 0.5) + lastLightBonus}% Def`,
      powerContribution: forceAtk + destinyAtk + lastLightBonus * 2,
      active: true,
    });
  }

  const alliedEffectivePower = Math.max(
    25,
    Math.round(
      54 +
        session.playerAttackBonus * 1.9 +
        session.playerDefenseBonus * 1.6 +
        (session.playerMaxIntegrity - 100) * 0.45 +
        (activePartner ? activePartner.attack + activePartner.defense : 0)
    )
  );
  const enemyEffectivePower = Math.max(
    20,
    Math.round(session.deployment.enemyPower * 1.15 + session.deployment.enemyIntegrity * 0.25)
  );
  const oddsPct = clamp(
    Math.round((alliedEffectivePower / Math.max(1, alliedEffectivePower + enemyEffectivePower)) * 100),
    15,
    92
  );

  return {
    alliedEffectivePower,
    enemyEffectivePower,
    oddsPct,
    oddsLabel: classifyOddsLabel(oddsPct),
    rows,
  };
}
