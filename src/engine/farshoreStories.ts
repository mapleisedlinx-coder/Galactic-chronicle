import modulesLore from '../data/galactic_modules_lore.json';

// The three recovered logs lead to different uses of the same discovery.
export interface CaseFile {
  ship: string;
  question: string;
  tracks: [string, string, string][];
}

export interface SpecialistTeam {
  name: string;
  role: string;
  perk: string;
  story: string[];
}

export const cases: CaseFile[] = modulesLore.farshore.cases as unknown as CaseFile[];
export const teams: SpecialistTeam[] = modulesLore.farshore.teams as unknown as SpecialistTeam[];
export const incidents: [string, string, string, string][] =
  modulesLore.farshore.incidents as unknown as [string, string, string, string][];
export const farshoreResourceLabel: string = modulesLore.farshore.resourceLabel || 'Durasteel';
