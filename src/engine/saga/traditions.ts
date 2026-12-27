import type { RngFn } from '../enginePrimitives';
import sagaCatalog from '../../data/saga_expansion.json';
import { AGE_GATES } from '../ageAndRoleGates';
import { recordGameplayDivergenceSignal } from '../divergenceEngine';
import { applyAttributeModPatch } from '../statGrowth';
import type { CharacterState, GameCatalog, MandalorianSectId } from '../types';
import {
  ensureSagaExpansionState,
  pushSagaChronicle,
  syncDynastyFamilyTree,
  updateSagaState,
} from './state';
import type { SagaActionResult } from './state';
import { awardHeirloomRenown } from './heirlooms';

// ============================================================================
// PILLAR 3: JEDI/SITH SPECIALIZATIONS, GREY FORCE & MANDALORIAN CREED
// ============================================================================
export function selectForceSpecialization(
  state: CharacterState,
  specializationId: string
): SagaActionResult {
  if (!state.alive) return { state, success: false, message: 'Character is deceased.' };
  if (state.age < AGE_GATES.JEDI_PADAWAN) {
    return {
      state,
      success: false,
      message: `Force Specializations unlock at Age ${AGE_GATES.JEDI_PADAWAN}+ (Padawan initiation).`,
    };
  }
  if (!state.forceSensitive) {
    return { state, success: false, message: 'Requires Force sensitivity to claim a Force specialization.' };
  }
  const spec = sagaCatalog.forceSpecializations.find((s) => s.id === specializationId);
  if (!spec) return { state, success: false, message: 'Specialization not found.' };
  if (state.forceLevel < spec.minForceLevel) {
    return { state, success: false, message: `Requires Force Level ${spec.minForceLevel}+ (currently ${state.forceLevel}).` };
  }
  if (state.forceAlignment < spec.minAlignment || state.forceAlignment > spec.maxAlignment) {
    return {
      state,
      success: false,
      message: `${spec.name} requires alignment between ${spec.minAlignment} and ${spec.maxAlignment} (currently ${state.forceAlignment}).`,
    };
  }
  const saga = ensureSagaExpansionState(state);
  if (saga.forceSpecializationId === spec.id) {
    return { state, success: false, message: `Already walking the path of ${spec.name}.` };
  }

  const sb = spec.statBonus as Record<string, number | undefined>;
  let next: CharacterState = applyAttributeModPatch(
    {
      ...state,
      sagaExpansion: {
        ...saga,
        forceSpecializationId: spec.id,
        greyForcePath:
          spec.alignmentTrack === 'grey'
            ? { ...saga.greyForcePath, awakened: true }
            : saga.greyForcePath,
      },
    },
    {
      forceLevel: sb.forceLevel ?? 0,
      combat: sb.combat ?? 0,
      intellect: sb.intellect ?? 0,
      charisma: sb.charisma ?? 0,
      health: sb.health ?? 0,
    }
  );
  next = pushSagaChronicle(
    next,
    `Force Discipline Claimed: ${spec.name}`,
    `${spec.lore} ${spec.summary}`,
    'milestone'
  );
  return { state: next, success: true, message: `Claimed the mantle of ${spec.name}!` };
}

export function awakenGreyForcePath(state: CharacterState): SagaActionResult {
  if (!state.alive) return { state, success: false, message: 'Character is deceased.' };
  if (state.age < AGE_GATES.JEDI_PADAWAN) {
    return {
      state,
      success: false,
      message: `Grey Force Balance unlocks at Age ${AGE_GATES.JEDI_PADAWAN}+.`,
    };
  }
  if (!state.forceSensitive) {
    return { state, success: false, message: 'Only Force-sensitive beings can hear the Bendu balance.' };
  }
  if (Math.abs(state.forceAlignment) > 25) {
    return {
      state,
      success: false,
      message: `Grey Force requires alignment between -25 and +25 (currently ${state.forceAlignment}). Center your spirit first.`,
    };
  }
  const saga = ensureSagaExpansionState(state);
  if (saga.greyForcePath.awakened) {
    return { state, success: false, message: 'You already walk the Path of the Bendu / Je’daii Balance.' };
  }
  let next = updateSagaState(state, (s) => ({
    ...s,
    greyForcePath: {
      ...s.greyForcePath,
      awakened: true,
      sanctuaryPlanetId: state.currentPlanetId,
    },
  }));
  next = applyAttributeModPatch(next, { forceLevel: 6, morale: 10 });
  next = pushSagaChronicle(
    next,
    'Awakened: The Grey Force & Path of the Bendu',
    'Rejecting both Jedi rigidity and Sith tyranny, you embrace Ashla and Bogan in harmony (+6 Force Level).',
    'milestone'
  );
  return { state: next, success: true, message: 'Grey Force Balance awakened! Dual-aspect powers unlocked.' };
}

export function learnGreyForcePower(state: CharacterState, powerId: string): SagaActionResult {
  if (!state.alive) return { state, success: false, message: 'Character is deceased.' };
  if (state.age < AGE_GATES.JEDI_PADAWAN) {
    return { state, success: false, message: `Requires Age ${AGE_GATES.JEDI_PADAWAN}+ to master Grey Force powers.` };
  }
  const saga = ensureSagaExpansionState(state);
  if (!saga.greyForcePath.awakened) {
    return { state, success: false, message: 'Awaken the Grey Force Balance path first.' };
  }
  const power = sagaCatalog.greyForcePowers.find((p) => p.id === powerId);
  if (!power) return { state, success: false, message: 'Grey Force power not found.' };
  if (saga.greyForcePath.unlockedPowerIds.includes(powerId)) {
    return { state, success: false, message: `Already mastered ${power.name}.` };
  }
  if (state.forceLevel < power.minForceLevel) {
    return { state, success: false, message: `Requires Force Level ${power.minForceLevel}+.` };
  }
  if (state.credits < power.costCredits) {
    return { state, success: false, message: `Need ${power.costCredits.toLocaleString()} cr for ancient texts & focus meditation.` };
  }
  const sb = power.statBonus as Record<string, number | undefined>;
  let next: CharacterState = applyAttributeModPatch(
    {
      ...state,
      credits: state.credits - power.costCredits,
      forceAlignment:
        power.id === 'grey_balance_meditation'
          ? Math.round(state.forceAlignment * 0.35)
          : state.forceAlignment,
      sagaExpansion: {
        ...saga,
        greyForcePath: {
          ...saga.greyForcePath,
          unlockedPowerIds: [...saga.greyForcePath.unlockedPowerIds, power.id],
        },
      },
    },
    {
      forceLevel: sb.forceLevel ?? 0,
      combat: sb.combat ?? 0,
      intellect: sb.intellect ?? 0,
      charisma: sb.charisma ?? 0,
      health: sb.health ?? 0,
      morale: sb.morale ?? 0,
    }
  );
  next = pushSagaChronicle(next, `Grey Force Mastered: ${power.name}`, `${power.lore} ${power.summary}`, 'life');
  return { state: next, success: true, message: `Mastered ${power.name}!` };
}

export function swearMandalorianCreed(
  state: CharacterState,
  sect: MandalorianSectId
): SagaActionResult {
  if (!state.alive) return { state, success: false, message: 'Character is deceased.' };
  if (state.prison) return { state, success: false, message: 'Unavailable while imprisoned.' };
  if (state.age < 12) {
    return { state, success: false, message: 'Swearing the Mandalorian Creed unlocks at Age 12+ (Foundling rite).' };
  }
  const saga = ensureSagaExpansionState(state);
  if (saga.mandalorianCreed.sworn) {
    return { state, success: false, message: 'You have already sworn the Mandalorian Creed. This is the Way.' };
  }
  const sectLabel =
    sect === 'children_of_watch'
      ? 'Children of the Watch'
      : sect === 'nite_owls'
        ? 'Nite Owls'
        : 'Traditionalist Clans';
  let next = updateSagaState(state, (s) => ({
    ...s,
    mandalorianCreed: {
      ...s.mandalorianCreed,
      sworn: true,
      sect,
      beskarIngots: s.mandalorianCreed.beskarIngots + 2,
    },
  }));
  next = applyAttributeModPatch(next, { combat: 4, morale: 8 });
  next = pushSagaChronicle(
    next,
    `Swore the Creed (${sectLabel})`,
    'You spoke the Resol’nare vows and received 2 pure Beskar ingots from the Armorer. This is the Way.',
    'milestone'
  );
  return { state: next, success: true, message: `Swore the Creed with ${sectLabel}! +2 Beskar Ingots.` };
}

export function acquireBeskarIngot(state: CharacterState): SagaActionResult {
  if (!state.alive) return { state, success: false, message: 'Character is deceased.' };
  if (state.prison) return { state, success: false, message: 'Unavailable while imprisoned.' };
  if (state.age < AGE_GATES.GEAR_FORGE) {
    return { state, success: false, message: `Salvaging pure Beskar ingots requires Age ${AGE_GATES.GEAR_FORGE}+.` };
  }
  const saga = ensureSagaExpansionState(state);
  if (!saga.mandalorianCreed.sworn) {
    return { state, success: false, message: 'Swear the Mandalorian Creed first.' };
  }
  const cost = 1400;
  if (state.credits < cost) {
    return { state, success: false, message: `Need ${cost.toLocaleString()} cr to recover pure Beskar salvage.` };
  }
  const next = updateSagaState(
    { ...state, credits: state.credits - cost },
    (s) => ({
      ...s,
      mandalorianCreed: {
        ...s.mandalorianCreed,
        beskarIngots: s.mandalorianCreed.beskarIngots + 1,
      },
    })
  );
  return { state: next, success: true, message: 'Acquired +1 Pure Beskar Ingot for the Forge.' };
}

export function completeLivingWatersTrial(state: CharacterState): SagaActionResult {
  if (!state.alive) return { state, success: false, message: 'Character is deceased.' };
  if (state.prison) return { state, success: false, message: 'Unavailable while imprisoned.' };
  if (state.age < 16) {
    return { state, success: false, message: 'The Living Waters pilgrimage to Mandalore requires Age 16+.' };
  }
  const saga = ensureSagaExpansionState(state);
  if (!saga.mandalorianCreed.sworn) {
    return { state, success: false, message: 'Swear the Mandalorian Creed first.' };
  }
  if (saga.mandalorianCreed.livingWatersRedeemed) {
    return { state, success: false, message: 'You have already bathed in the Living Waters beneath Mandalore.' };
  }
  const cost = 1800;
  if (state.credits < cost) return { state, success: false, message: `Need ${cost.toLocaleString()} cr for the Mandalore expedition.` };

  let next = updateSagaState(
    applyAttributeModPatch(
      { ...state, credits: state.credits - cost },
      { combat: 4, charisma: 5, morale: 14 }
    ),
    (s) => ({
      ...s,
      mandalorianCreed: {
        ...s.mandalorianCreed,
        livingWatersRedeemed: true,
        beskarIngots: s.mandalorianCreed.beskarIngots + 2,
      },
    })
  );
  next = pushSagaChronicle(
    next,
    'Redeemed in the Living Waters of Mandalore',
    'Descending into the sunken Civic Center mines beneath Sundari, you surfaced beneath the mythosaur’s shadow (+2 Beskar Ingots, +5 Charisma).',
    'milestone'
  );
  return { state: next, success: true, message: 'Living Waters Trial completed! +2 Beskar Ingots & Clan respect.' };
}

export function forgeBeskarPiece(state: CharacterState, pieceId: string): SagaActionResult {
  if (!state.alive) return { state, success: false, message: 'Character is deceased.' };
  if (state.prison) return { state, success: false, message: 'Unavailable while imprisoned.' };
  if (state.age < AGE_GATES.GEAR_FORGE) {
    return { state, success: false, message: `Forging Beskar armor pieces requires Age ${AGE_GATES.GEAR_FORGE}+.` };
  }
  const saga = ensureSagaExpansionState(state);
  if (!saga.mandalorianCreed.sworn) {
    return { state, success: false, message: 'Swear the Mandalorian Creed to use the Covert Beskar Forge.' };
  }
  const piece = sagaCatalog.mandalorianForgePieces.find((p) => p.id === pieceId);
  if (!piece) return { state, success: false, message: 'Forge blueprint not found.' };
  if (saga.mandalorianCreed.forgedPieceIds.includes(pieceId)) {
    return { state, success: false, message: `${piece.name} is already forged.` };
  }
  if (saga.mandalorianCreed.beskarIngots < piece.ingotCost) {
    return { state, success: false, message: `Need ${piece.ingotCost} Beskar Ingots (have ${saga.mandalorianCreed.beskarIngots}).` };
  }
  if (state.credits < piece.creditCost) {
    return { state, success: false, message: `Need ${piece.creditCost.toLocaleString()} cr forge fee.` };
  }

  let next = updateSagaState(
    applyAttributeModPatch(
      { ...state, credits: state.credits - piece.creditCost },
      { combat: piece.combatBonus }
    ),
    (s) => ({
      ...s,
      mandalorianCreed: {
        ...s.mandalorianCreed,
        beskarIngots: s.mandalorianCreed.beskarIngots - piece.ingotCost,
        forgedPieceIds: [...s.mandalorianCreed.forgedPieceIds, piece.id],
      },
    })
  );
  next = pushSagaChronicle(next, `Beskar Forged: ${piece.name}`, piece.summary, 'life');
  return { state: next, success: true, message: `Forged ${piece.name}! Active in XCOM 2 battles.` };
}

export function rallyMandalorianClan(state: CharacterState, clanId: string): SagaActionResult {
  if (!state.alive) return { state, success: false, message: 'Character is deceased.' };
  if (state.prison) return { state, success: false, message: 'Unavailable while imprisoned.' };
  if (state.age < 16) {
    return { state, success: false, message: 'Rallying Mandalorian clans under your banner requires Age 16+.' };
  }
  const saga = ensureSagaExpansionState(state);
  if (!saga.mandalorianCreed.sworn) {
    return { state, success: false, message: 'Swear the Mandalorian Creed before rallying clans.' };
  }
  const clan = sagaCatalog.mandalorianClans.find((c) => c.id === clanId);
  if (!clan) return { state, success: false, message: 'Clan not found.' };
  if (saga.mandalorianCreed.ralliedClanIds.includes(clanId)) {
    return { state, success: false, message: `${clan.name} already marches beneath your signet.` };
  }
  if (state.stats.combat < clan.minCombat || state.stats.charisma < clan.minCharisma) {
    return {
      state,
      success: false,
      message: `${clan.name} demands Combat ${clan.minCombat}+ and Charisma ${clan.minCharisma}+.`,
    };
  }
  let next = updateSagaState(state, (s) => ({
    ...s,
    mandalorianCreed: {
      ...s.mandalorianCreed,
      ralliedClanIds: [...s.mandalorianCreed.ralliedClanIds, clanId],
    },
  }));
  next = pushSagaChronicle(
    next,
    `Mandalorian Clan Rallied: ${clan.name}`,
    `${clan.summary} Their ships reinforce your Space RTS fleet defense (+3%).`,
    'faction'
  );
  next = recordGameplayDivergenceSignal(next, {
    kind: 'mandalorian_clan_rallied',
    clanName: clan.name,
  });
  return { state: next, success: true, message: `${clan.name} swore fealty to your banner!` };
}

export function challengeForDarksaber(
  state: CharacterState,
  catalog?: GameCatalog,
  rng: RngFn = Math.random
): SagaActionResult {
  if (!state.alive) return { state, success: false, message: 'Character is deceased.' };
  if (state.prison) return { state, success: false, message: 'Unavailable while imprisoned.' };
  if (state.age < 16) {
    return { state, success: false, message: 'Trial by Combat for the Darksaber requires Age 16+.' };
  }
  const saga = ensureSagaExpansionState(state, catalog);
  if (!saga.mandalorianCreed.sworn) {
    return { state, success: false, message: 'Only sworn Mandalorians may issue the Darksaber challenge.' };
  }
  if (saga.mandalorianCreed.holdsDarksaber) {
    return { state, success: false, message: "You already wield the Darksaber as Mand'alor!" };
  }
  if (saga.mandalorianCreed.ralliedClanIds.length < 3) {
    return {
      state,
      success: false,
      message: `Rally at least 3 Mandalorian Clans first (${saga.mandalorianCreed.ralliedClanIds.length}/3).`,
    };
  }

  const powerScore =
    state.stats.combat +
    saga.mandalorianCreed.forgedPieceIds.length * 6 +
    (saga.mandalorianCreed.livingWatersRedeemed ? 8 : 0) +
    (state.forceSensitive ? Math.round(state.forceLevel * 0.2) : 0);
  const roll = powerScore + Math.round((rng() - 0.35) * 28);
  const won = roll >= 78;

  if (!won) {
    let next: CharacterState = applyAttributeModPatch(
      state,
      { health: -18, combat: 2 },
      0,
      { minHealth: 5 }
    );
    next = pushSagaChronicle(
      next,
      'Darksaber Trial by Combat — Defeated',
      'The reigning champion forced you to yield in the beskar circle. Forge more armor and challenge again!',
      'warning'
    );
    return { state: next, success: false, message: 'Defeated in Trial by Combat (-18 Health). Forge more Beskar and try again!' };
  }

  let next = updateSagaState(
    applyAttributeModPatch(state, { combat: 8, charisma: 10, morale: 40 }),
    (s) => ({
      ...s,
      mandalorianCreed: {
        ...s.mandalorianCreed,
        holdsDarksaber: true,
        isMandalore: true,
      },
    }),
    catalog
  );
  next = awardHeirloomRenown(next, 75, "Won the Darksaber in Trial by Combat to become Mand'alor");
  next = syncDynastyFamilyTree(next, catalog);
  next = pushSagaChronicle(
    next,
    "Mand'alor — Wielder of the Darksaber!",
    'You disarmed the reigning holder in honorable Trial by Combat! The black-bladed Darksaber hums in your fist as the clans kneel.',
    'milestone'
  );
  next = recordGameplayDivergenceSignal(next, { kind: 'darksaber_claimed' }, catalog);
  return {
    state: next,
    success: true,
    message: "Victory! You claimed the Darksaber and became Mand'alor (+8 Combat, +10 Charisma, permanent combat aura)!",
  };
}
