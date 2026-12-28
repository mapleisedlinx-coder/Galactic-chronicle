import { prependChronicle } from '../chronicle/entries';
import { tuitionQuote, remember } from '../sharedLife';
import type { CharacterState, ChronicleEntry, GameCatalog } from '../types';
import { makeLogId } from '../enginePrimitives';

export function getEducationSalaryMultiplier(state: CharacterState, catalog: GameCatalog): number {
  const done = state.completedEducationIds ?? [];
  if (done.length === 0) return 1;
  let pct = 0;
  for (const id of done) {
    const prog = (catalog.life.educationPrograms ?? []).find((p) => p.id === id);
    if (prog) pct += prog.salaryBonusPct;
  }
  return 1 + Math.min(1.2, pct / 100);
}

export function enrollEducation(
  state: CharacterState,
  programId: string,
  catalog: GameCatalog
): { state: CharacterState; success: boolean; message: string } {
  if (!state.alive || state.prison) {
    return { state, success: false, message: 'Cannot enroll while incarcerated.' };
  }
  if (state.activeEducation) {
    return {
      state,
      success: false,
      message: `Already enrolled in ${state.activeEducation.programName} (${state.activeEducation.yearsRemaining} yr left).`,
    };
  }
  const prog = (catalog.life.educationPrograms ?? []).find((p) => p.id === programId);
  if (!prog) {
    return { state, success: false, message: 'Education program not found.' };
  }
  if ((state.completedEducationIds ?? []).includes(prog.id)) {
    return { state, success: false, message: 'Degree already earned.' };
  }
  if (state.age < prog.minAge) {
    return { state, success: false, message: `Requires age ${prog.minAge}+.` };
  }
  if (prog.requiresForceSensitive && !state.forceSensitive) {
    return { state, success: false, message: 'Requires Force sensitivity.' };
  }
  const { sponsor, cost, scholarship } = tuitionQuote(state, prog.cost);
  if (state.credits < cost) {
    return { state, success: false, message: `Tuition requires ${cost.toLocaleString()} cr.` };
  }
  const entry: ChronicleEntry = {
    id: makeLogId('edu_enroll', state.currentYear, state.age, state.chronicle.length + 1),
    year: state.currentYear,
    age: state.age,
    type: 'career',
    title: `Enrolled: ${prog.name}`,
    body: `Paid ${cost.toLocaleString()} credits tuition to begin ${prog.name} (${prog.years}-year program).` +
      (sponsor ? ' ' + sponsor.name + ' secured a ' + (prog.cost - cost - scholarship) + ' cr bursary.' : '') + (scholarship ? ' School scholarship: '+scholarship+' cr.' : ''),
  };
  return {
    success: true,
    message: `Enrolled in ${prog.name} (${prog.years} years).`,
    state: {
      ...state,
      credits: state.credits - cost,
      lifePath: scholarship ? {...state.lifePath,benefitUsed:true} : state.lifePath,
      relationships: sponsor ? state.relationships.map(r => r !== sponsor ? r :
        remember(state, { ...r, sharedLife: { ...sponsor.sharedLife!, tuition: false } },
          'Their recommendation helped you enter ' + prog.name + '.')) : state.relationships,
      activeEducation: {
        programId: prog.id,
        programName: prog.name,
        yearsRemaining: prog.years,
        totalYears: prog.years,
      },
      chronicle: prependChronicle(entry, state.chronicle),
    },
  };
}
