import type { PlayingSaveStatus } from '../context/GameStateContext';

/** Reports only the current playing snapshot's exact acknowledged slot write.
 * Not a cloud sync claim or an assurance against an abrupt process kill. */
export function PlayingSaveBadge({status,ownerId,testId='play-save-status'}:{status:PlayingSaveStatus|null;ownerId:string;testId?:string}){
  if(!status||status.ownerId!==ownerId)return null;
  const slot='Slot '+status.slotId.replace('slot_','');
  const text=status.phase==='pending'?'Saving…':status.phase==='error'?'Unsaved':'Saved';
  const detail=status.phase==='pending'?'Saving '+slot+'. Keep the game open until Saved.':
    status.phase==='error'?slot+' has unsaved changes. Export your current life before leaving.':
      'Latest playing progress saved to '+slot+' on this device.';
  return <span role="status" aria-label={detail} title={detail} data-testid={testId}
    data-state={status.phase} data-slot={status.slotId}
    className={'shrink-0 font-mono-tabular text-[11px] leading-tight whitespace-nowrap '+(status.phase==='committed'?'text-[#91D0A0]':status.phase==='error'?'font-semibold text-amber-300':'text-[#D9C19A]')}>
    {text} <span className="opacity-80">· {slot.replace('Slot ','S')}</span>
  </span>;
}
