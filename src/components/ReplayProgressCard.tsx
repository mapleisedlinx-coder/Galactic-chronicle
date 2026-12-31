import type { CharacterState } from '../engine/types';
import {replayView} from '../engine/replay';
import {difficultyLabel} from './DifficultyControl';
export function ReplayProgressCard({state}:{state:CharacterState}){
 const v=replayView(state);if(!v)return null;
 return <details data-testid="replay-progress-card" className="rounded-lg border border-[#41617A] bg-[#10202E] p-3 text-xs text-[#CBD5E1]">
  <summary className="min-h-[44px] cursor-pointer py-2 text-sm font-bold text-white">Optional replay · {v.title} · {v.goals.filter(g=>g.completed).length}/{v.goals.length} goals</summary>
  <p>Seed {v.seed} · {difficultyLabel(v.difficulty)}. Goals describe what actually happened, do not block ordinary years and award no global legacy rewards.</p>
  <ul className="space-y-1 pt-2">{v.goals.map(g=><li key={g.id} className={g.completed?'text-[#95E3CF]':'text-[#CBD5E1]'}>{g.completed?'✓':'○'} {g.label}</li>)}</ul>
 </details>;
}
