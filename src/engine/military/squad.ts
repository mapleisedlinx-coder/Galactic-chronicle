import { preserveServicePerson } from '../lifeSaga/service';
import { prependChronicle } from '../chronicle/entries';
import { clampInteger as clamp } from '../limits';
import { makeUniqueChronicleId } from '../chronicleIds';
import { generateRandomCitizenName } from '../characterRandomizer';
import { getShipRoomTier } from '../shipInteriorEngine';
import type {
  CharacterState,
  ChronicleEntry,
  MilitaryBattleSession,
  MilitaryShipBayBuffs,
  MilitarySquadmateRecord,
} from '../types';
import { ensureMilitaryCombatState, formatYear, missing, partners } from './rules';
import type { RngFn } from './rules';

const PARTNER_TRAITS: Record<'sol' | 'orin' | 'renn', string> = {
  sol: 'Shield Wall · -6% incoming dmg',
  orin: 'Sensor Spoofer · +12% counter crit',
  renn: 'Breach Specialist · +5 opening volley',
};

const REPLACEMENT_SPECIES = ['Twi\'lek', 'Mirialan', 'Rodian', 'Chiss', 'Zabrak', 'Kel Dor'] as const;

export function computeMilitaryShipBayBuffs(state: CharacterState): MilitaryShipBayBuffs {
  const ownsShip = (state.ownedStarshipIds ?? []).length > 0;
  const medbayTier: 1 | 2 | 3 = ownsShip ? getShipRoomTier(state, 'medbay') : 1;
  const armoryTier: 1 | 2 | 3 = ownsShip ? getShipRoomTier(state, 'cargo_hold') : 1;
  const holoTableTier: 1 | 2 | 3 = ownsShip ? getShipRoomTier(state, 'holotable') : 1;

  const medbayHealBonus = medbayTier === 3 ? 22 : medbayTier === 2 ? 10 : 0;
  const armoryAttackBonus = armoryTier === 3 ? 6 : armoryTier === 2 ? 3 : 0;
  const holoDefenseBonus = holoTableTier === 3 ? 8 : holoTableTier === 2 ? 4 : 0;
  const holoStartingMomentum = holoTableTier === 3 ? 20 : holoTableTier === 2 ? 10 : 0;

  const summaryParts: string[] = [];
  if (medbayHealBonus > 0) summaryParts.push(`Med-Bay T${medbayTier} (+${medbayHealBonus} Hull)`);
  if (armoryAttackBonus > 0) summaryParts.push(`Armory T${armoryTier} (+${armoryAttackBonus} Atk)`);
  if (holoDefenseBonus > 0) {
    summaryParts.push(`Holo-Table T${holoTableTier} (+${holoDefenseBonus}% Mit, +${holoStartingMomentum} Mom)`);
  }

  return {
    medbayTier,
    armoryTier,
    holoTableTier,
    medbayHealBonus,
    armoryAttackBonus,
    holoDefenseBonus,
    holoStartingMomentum,
    summaryParts,
  };
}

export function ensureMilitarySquadmates(state: CharacterState): MilitarySquadmateRecord[] {
  const mc = ensureMilitaryCombatState(state.militaryCombat);
  const existingById = new Map((mc.squadmates ?? []).map((m) => [m.id, m]));

  return partners.map((member, i) => {
    const existing = existingById.get(member.id);
    const prevWing = mc.wingRecord?.[member.id];
    const trustSeed = clamp(45 + (sTrustValue(state, i) * 12), 20, 100);
    if (existing) {
      const readyYear = prevWing ? Math.max(existing.readyYear, prevWing.readyYear) : existing.readyYear;
      const status: MilitarySquadmateRecord['status'] =
        existing.status === 'kia' || missing(existing) ? existing.status : readyYear > state.currentYear ? 'wounded' : 'ready';
      return {
        ...existing,
        morale: Number.isFinite(existing.morale) ? clamp(existing.morale!,0,100) : 70,
        tours: prevWing ? Math.max(existing.tours, prevWing.tours) : existing.tours,
        readyYear,
        lastPost: prevWing?.lastPost ?? existing.lastPost,
        status,
      };
    }
    const readyYear = prevWing?.readyYear ?? state.currentYear;
    return {
      id: member.id,
      name: member.name,
      species: member.species,
      role: member.role,
      specialtyTrait: PARTNER_TRAITS[member.id],
      morale: 70,
      trust: clamp(trustSeed + (prevWing?.tours ?? 0) * 5, 25, 100),
      tours: prevWing?.tours ?? 0,
      readyYear,
      lastPost: prevWing?.lastPost ?? '',
      status: readyYear > state.currentYear ? 'wounded' : 'ready',
    };
  });
}

function sTrustValue(state: CharacterState, idx: number): number {
  return state.serviceRecord?.trust?.[idx] ?? 0;
}

export function recruitReplacementSquadmate(
  state: CharacterState,
  slotId: 'sol' | 'orin' | 'renn',
  rng: RngFn = Math.random
): CharacterState {
  const squad = ensureMilitarySquadmates(state);
  const targetIdx = squad.findIndex((m) => m.id === slotId);
  if (targetIdx < 0 || squad[targetIdx].status !== 'kia') return state;
  return fillBillet(state, squad, targetIdx, slotId, rng);
}

export function relieveVeteran(state:CharacterState,id:string):CharacterState {
  const squad=ensureMilitarySquadmates(state);
  const index=squad.findIndex(m=>m.id===id && m.status==='ready' && m.tours>0);
  if(index<0 || (id!=='sol' && id!=='orin' && id!=='renn')) return state;
  return fillBillet(state,squad,index,id,Math.random);
}

function fillBillet(state:CharacterState,squad:MilitarySquadmateRecord[],targetIdx:number,
  slotId:'sol'|'orin'|'renn',rng:RngFn):CharacterState {
  state=preserveServicePerson(state,squad[targetIdx]);
  const mc=ensureMilitaryCombatState(state.militaryCombat);
  const template = partners[targetIdx];
  const recruitName = generateRandomCitizenName(undefined, rng, {
    factionId: state.factionId,
    eraId: state.eraId,
    style: 'species_era',
  });
  const species = REPLACEMENT_SPECIES[Math.floor(rng() * REPLACEMENT_SPECIES.length)] ?? 'Human';
  const updatedMember: MilitarySquadmateRecord = {
    id: template.id,
    name: recruitName,
    replacementNumber: (squad[targetIdx].replacementNumber ?? 0) + 1,
    species,
    role: template.role,
    specialtyTrait: PARTNER_TRAITS[template.id],
    morale: 70,
    trust: 35,
    tours: 0,
    readyYear: state.currentYear,
    lastPost: 'Fresh Replacement',
    status: 'ready',
  };
  const nextSquad = squad.map((m, idx) => (idx === targetIdx ? updatedMember : m));
  const nextWingRecord = { ...(mc.wingRecord ?? {}) };
  delete nextWingRecord[slotId];

  const entry: ChronicleEntry = {
    id: makeUniqueChronicleId('chron_mil_recruit', state.currentYear, state.chronicle),
    year: state.currentYear,
    age: state.age,
    type: 'career',
    title: `New ${template.role} Officer Assigned — ${recruitName}`,
    body: `[${formatYear(state.currentYear)}] ${recruitName} (${species} · ${PARTNER_TRAITS[template.id]}) reported for duty to fill the vacant ${template.role} billet.`,
  };

  return {
    ...state,
    serviceRecord: state.serviceRecord ? {
      ...state.serviceRecord,
      trust: state.serviceRecord.trust.map((n,i) => i===targetIdx ? 0 : n) as [number,number,number],
    } : undefined,
    militaryCombat: {
      ...mc,
      wingRecord: nextWingRecord,
      squadmates: nextSquad,
    },
    chronicle: prependChronicle(entry, state.chronicle),
  };
}

export function supportOptions(s: CharacterState) {
  const mc = ensureMilitaryCombatState(s.militaryCombat);
  const roster = mc.wingRecord;
  const squad = ensureMilitarySquadmates(s);
  return partners.map((member, i) => {
    const prev = roster?.[member.id];
    const sq = squad[i];
    const isKia = sq?.status === 'kia';
    const tours = prev?.tours ?? sq?.tours ?? 0;
    const trustBonus = Math.floor(Math.max(0, (sq?.trust ?? 45) - 45) / 20);
    const skill = Math.min(4, Math.floor(tours / 2) + (s.serviceRecord?.trust[i] ?? 0) + trustBonus);
    const readyYear = prev?.readyYear ?? sq?.readyYear ?? s.currentYear;
    const rest = isKia || missing(sq) ? 99 : Math.max(0, readyYear - s.currentYear);
    return {
      ...member,
      name: sq?.name ?? member.name,
      species: sq?.species ?? member.species,
      specialtyTrait: sq?.specialtyTrait ?? PARTNER_TRAITS[member.id],
      morale: sq?.morale ?? 70,
      trust: sq?.trust ?? 45,
      status: sq?.status ?? (rest > 0 ? 'wounded' : 'ready'),
      tours,
      post: prev?.lastPost ?? (sq?.lastPost || undefined),
      rest,
      attack: member.attack + (member.attack ? skill : 0),
      defense: member.defense + (member.defense ? skill : 0),
    };
  });
}

export function pickSupport(
  s: CharacterState,
  base: MilitaryBattleSession,
  wing: MilitaryBattleSession['wing']
) {
  const officer = supportOptions(s).find((v) => v.id === wing);
  if (
    !officer ||
    officer.rest > 0 ||
    officer.status === 'kia' ||
    base.wing ||
    base.round !== 1 ||
    base.outcome !== 'ongoing'
  ) {
    return base;
  }
  return {
    ...base,
    wing,
    playerAttackBonus: base.playerAttackBonus + officer.attack,
    playerDefenseBonus: base.playerDefenseBonus + officer.defense,
    statBonusesSummary:
      base.statBonusesSummary +
      ' · ' +
      officer.name +
      ' (+' +
      officer.attack +
      ' attack, +' +
      officer.defense +
      ' defense)',
  };
}
