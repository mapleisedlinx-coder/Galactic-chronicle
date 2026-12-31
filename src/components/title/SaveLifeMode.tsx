import type {SaveSlotSummary} from '../../engine/types';
import {difficultyLabel} from '../DifficultyControl';
export function SaveLifeMode({slot}:{slot:SaveSlotSummary}){
 if(slot.isEmpty||!slot.mode)return null;
 const label={ordinary:'Ordinary life',curated:'Curated scenario',replay:'Seeded replay',sovereign:'Ruler scenario',isolated:'Isolated replay record'}[slot.mode];
 return <div data-testid={'slot-mode-'+slot.slotId} data-life-mode={slot.mode} className="min-w-0 break-words text-[11px] leading-relaxed text-[#CBD5E1] space-y-0.5"><span className="inline-block rounded border border-[#41617A] bg-[#10202E] text-[#93D5FF] px-1.5 py-0.5 font-semibold">{label}</span>{slot.difficulty&&<span> · {difficultyLabel(slot.difficulty)}</span>}{slot.seed!==undefined&&<span> · Seed {slot.seed}</span>}{slot.modeTitle&&slot.modeTitle!==label&&<span className="block text-white">{slot.modeTitle}</span>}{slot.appointmentTitle&&<span className="block">Recorded appointment · {slot.appointmentTitle}</span>}</div>;
}
