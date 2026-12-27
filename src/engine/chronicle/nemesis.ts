import { clampRange as clamp } from '../limits';
import { AGE_GATES } from '../ageAndRoleGates';
import type { CharacterScarRecord, CharacterState } from '../types';
import { DATA, makeChronicleEntry, ensureChronicleSystems } from './records';
import type { StarNpcProfile } from './records';

/**
 * Nemesis & Companion Memory Ledger (up to 6 prominent Star NPCs).
 */
export function recordNemesisEncounter(
  character: CharacterState,
  rivalName: string,
  factionId: string,
  tagId: string
): CharacterState {
  const sys = ensureChronicleSystems(character);
  const tagDef = DATA.nemesisTags.find((t) => t.id === tagId) ?? DATA.nemesisTags[0];
  const existingIdx = sys.nemesisLedger.findIndex(
    (n) => n.name.toLowerCase() === rivalName.toLowerCase()
  );

  const ledger = [...sys.nemesisLedger];
  if (existingIdx !== -1) {
    const prev = ledger[existingIdx];
    const tags = prev.tags.includes(tagDef.label) ? prev.tags : [...prev.tags, tagDef.label];
    ledger[existingIdx] = {
      ...prev,
      tags: tags.slice(-4),
      encounters: prev.encounters + 1,
      lastSeenYear: character.currentYear,
      adaptationNote: tagDef.adaptation,
    };
  } else {
    ledger.unshift({
      id: `nem_${rivalName.toLowerCase().replace(/[^a-z0-9]+/g, '_')}`,
      name: rivalName,
      factionId,
      tags: [tagDef.label],
      encounters: 1,
      lastSeenYear: character.currentYear,
      adaptationNote: tagDef.adaptation,
    });
  }

  return {
    ...character,
    chronicleSystems: {
      ...sys,
      nemesisLedger: ledger.slice(0, 6),
    },
  };
}

export function adoptTransformationArc(
  character: CharacterState,
  arcId: string
): { state: CharacterState; success: boolean; message: string } {
  if (!character.alive) {
    return { state: character, success: false, message: 'Character is deceased.' };
  }
  if (character.age < AGE_GATES.ADULT_ROUTINES) {
    return {
      state: character,
      success: false,
      message: `Transformation Arcs unlock at Age ${AGE_GATES.ADULT_ROUTINES}+ (currently Age ${character.age}).`,
    };
  }
  const sys = ensureChronicleSystems(character);
  const arc = DATA.transformationArcs.find((a) => a.id === arcId);
  if (!arc) {
    return { state: character, success: false, message: 'Unknown transformation arc.' };
  }
  if (arc.id === 'force_echo_mark' && !character.forceSensitive) {
    return {
      state: character,
      success: false,
      message: `${arc.title} requires Force sensitivity.`,
    };
  }
  if (sys.scarsAndTransformations.some((s) => s.arcId === arcId)) {
    return { state: character, success: false, message: `${arc.title} is already etched into your legend.` };
  }

  const nextStats = { ...character.stats };
  if (arc.id === 'cybernetic_optic') {
    nextStats.intellect = clamp(nextStats.intellect + 5, 0, 100);
    nextStats.combat = clamp(nextStats.combat + 4, 0, 100);
  } else if (arc.id === 'beskar_graft') {
    nextStats.combat = clamp(nextStats.combat + 6, 0, 100);
  } else if (arc.id === 'command_scar') {
    nextStats.charisma = clamp(nextStats.charisma + 5, 0, 100);
  }

  const record: CharacterScarRecord = {
    id: `scar_${arc.id}_${character.currentYear}`,
    arcId: arc.id,
    title: arc.title,
    acquiredYear: character.currentYear,
    origin: arc.scarOrigin,
    bonusSummary: arc.bonusSummary,
  };

  return {
    state: {
      ...character,
      stats: nextStats,
      forceLevel:
        arc.id === 'force_echo_mark' && character.forceSensitive
          ? clamp(character.forceLevel + 6, 0, 100)
          : character.forceLevel,
      chronicleSystems: {
        ...sys,
        scarsAndTransformations: [record, ...sys.scarsAndTransformations].slice(0, 6),
      },
      chronicle: [
        makeChronicleEntry(
          character,
          'scar',
          'milestone',
          `Transformation Arc — ${arc.title}`,
          arc.bonusSummary
        ),
        ...character.chronicle,
      ].slice(0, 220),
    },
    success: true,
    message: `Claimed ${arc.title}: ${arc.bonusSummary}.`,
  };
}

export function getTransformationArcTemplates() {
  return DATA.transformationArcs;
}

export function getStarNpcsSummary(character: CharacterState): StarNpcProfile[] {
  const sys = ensureChronicleSystems(character);
  const stars: StarNpcProfile[] = [];

  const living = character.livingCompanions?.roster ?? [];
  for (const c of living.slice(0, 3)) {
    const label = c.companionId
      .replace(/^comp_/, '')
      .replace(/_/g, ' ')
      .replace(/\b\w/g, (ch) => ch.toUpperCase());
    stars.push({
      id: c.companionId,
      name: label,
      role: c.bloodOathActive ? 'Blood-Oath Companion' : 'Crew Companion',
      kind: 'ally',
      bondOrThreat: clamp(c.loyalty, 0, 100),
      synergyLabel: 'Unlocks Star Ally Blue Options & Flanking',
      tags: [c.bloodOathActive ? 'Blood Oath' : 'Trusted Crew', `Loyalty ${c.loyalty}%`],
    });
  }

  if (stars.length < 3) {
    const closeRels = [...character.relationships]
      .filter((r) => r.alive !== false)
      .sort((a, b) => b.affinity - a.affinity)
      .slice(0, 3 - stars.length);
    for (const r of closeRels) {
      stars.push({
        id: r.id,
        name: r.name,
        role: r.role,
        kind: 'ally',
        bondOrThreat: r.affinity,
        synergyLabel: r.affinity >= 60 ? 'Unlocks Star Ally Blue Options' : 'Growing Bond',
        tags: [r.role, `Affinity ${r.affinity}%`],
      });
    }
  }

  for (const nem of sys.nemesisLedger.slice(0, 3)) {
    stars.push({
      id: nem.id,
      name: nem.name,
      role: 'Recurring Nemesis',
      kind: 'nemesis',
      bondOrThreat: clamp(45 + nem.encounters * 15, 45, 100),
      synergyLabel: nem.adaptationNote,
      tags: nem.tags,
    });
  }

  if (stars.filter((s) => s.kind === 'nemesis').length === 0) {
    const rivals = character.shadowRivals?.rivals ?? [];
    for (const rv of rivals.slice(0, 2)) {
      stars.push({
        id: rv.id,
        name: rv.name,
        role: rv.title ?? 'Galactic Rival',
        kind: 'nemesis',
        bondOrThreat: 65,
        synergyLabel: 'Tracks your sector influence & bids against your faction',
        tags: [rv.factionId.replace(/_/g, ' '), `Tier ${rv.rankTier ?? 5}`],
      });
    }
  }

  return stars.slice(0, 6);
}
