import type {
  CampaignHonorTheater,
  CampaignVictoryRibbonRecord,
  CharacterState,
} from './types';

function slugifySector(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 36);
}

export function normalizeSectorName(rawSectorName: string): string {
  const cleaned = rawSectorName
    .replace(/^orbit of\s+/i, '')
    .replace(/\s+(high\s+orbit|orbit|surface)$/i, '')
    .trim();
  return cleaned || 'Contested Sector';
}

export function formatCampaignHonorTheaterLabel(theater: CampaignHonorTheater): string {
  if (theater === 'fleet') return 'Armada Tactical';
  if (theater === 'space') return 'Naval Space';
  return 'Ground Assault';
}

export function buildCampaignRibbonId(sectorName: string, theater: CampaignHonorTheater): string {
  return `ribbon_${theater}_${slugifySector(normalizeSectorName(sectorName)) || 'sector'}`;
}

export interface AwardCampaignRibbonInput {
  sectorName: string;
  planetId?: string | null;
  theater: CampaignHonorTheater;
  battleTitle: string;
  enemyCommander?: string;
  yearEarned: number;
  ageEarned: number;
  nemesisDefeated?: boolean;
  decisive: boolean;
}

export function awardCampaignVictoryRibbon(
  existingRibbons: CampaignVictoryRibbonRecord[] | undefined,
  input: AwardCampaignRibbonInput
): {
  ribbons: CampaignVictoryRibbonRecord[];
  awarded: CampaignVictoryRibbonRecord;
  isNew: boolean;
} {
  const list = Array.isArray(existingRibbons) ? [...existingRibbons] : [];
  const sectorName = normalizeSectorName(input.sectorName);
  const id = buildCampaignRibbonId(sectorName, input.theater);
  const theaterLabel =
    input.theater === 'fleet'
      ? 'Armada'
      : input.theater === 'space'
        ? 'Naval'
        : 'Ground';
  const title = `${sectorName} ${theaterLabel} Victory Ribbon`;

  const existingIdx = list.findIndex((r) => r.id === id);
  if (existingIdx !== -1) {
    const prev = list[existingIdx];
    const upgraded: CampaignVictoryRibbonRecord = {
      ...prev,
      title,
      sectorName,
      planetId: input.planetId ?? prev.planetId,
      battleTitle: input.decisive || input.nemesisDefeated ? input.battleTitle : prev.battleTitle,
      enemyCommander: input.enemyCommander ?? prev.enemyCommander,
      yearEarned: input.yearEarned,
      ageEarned: input.ageEarned,
      nemesisDefeated: Boolean(prev.nemesisDefeated || input.nemesisDefeated),
      decisive: Boolean(prev.decisive || input.decisive),
    };
    list.splice(existingIdx, 1);
    return {
      ribbons: [upgraded, ...list].slice(0, 24),
      awarded: upgraded,
      isNew: false,
    };
  }

  const created: CampaignVictoryRibbonRecord = {
    id,
    title,
    sectorName,
    planetId: input.planetId ?? null,
    theater: input.theater,
    battleTitle: input.battleTitle,
    enemyCommander: input.enemyCommander,
    yearEarned: input.yearEarned,
    ageEarned: input.ageEarned,
    nemesisDefeated: Boolean(input.nemesisDefeated),
    decisive: input.decisive,
  };

  return {
    ribbons: [created, ...list].slice(0, 24),
    awarded: created,
    isNew: true,
  };
}

export function getAllCampaignVictoryRibbons(
  state: Pick<CharacterState, 'fleetCommand' | 'militaryCombat'>
): CampaignVictoryRibbonRecord[] {
  const combined = [
    ...(state.fleetCommand?.campaignRibbons ?? []),
    ...(state.militaryCombat?.campaignRibbons ?? []),
  ];
  const byId = new Map<string, CampaignVictoryRibbonRecord>();
  for (const r of combined) {
    if (!r || !r.id) continue;
    const prev = byId.get(r.id);
    if (!prev || r.yearEarned > prev.yearEarned) {
      byId.set(r.id, r);
    }
  }
  return Array.from(byId.values()).sort((a, b) => {
    if (b.yearEarned !== a.yearEarned) return b.yearEarned - a.yearEarned;
    const aScore = (a.nemesisDefeated ? 2 : 0) + (a.decisive ? 1 : 0);
    const bScore = (b.nemesisDefeated ? 2 : 0) + (b.decisive ? 1 : 0);
    return bScore - aScore;
  });
}
