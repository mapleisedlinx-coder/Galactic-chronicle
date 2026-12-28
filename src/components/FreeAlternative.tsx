import { smallOption, takeSmallAction, type SmallAction } from '../engine/yearChoices';
import type { CharacterState, RelationshipRecord } from '../engine/types';

// Use the same rules and annual allowance in the timeline and the detail screens.
export function FreeAlternative({ state, action, person, run }: {
  state: CharacterState;
  action: SmallAction;
  person?: RelationshipRecord;
  run: (result: ReturnType<typeof takeSmallAction>) => void;
}) {
  const offer = smallOption(state,action,person);
  if (offer.lock && offer.lock !== 'Done this year') return null;
  return <button type="button" disabled={!!offer.lock} data-testid={'alternative-' + action}
    className="min-h-[44px] rounded-xl border border-[#346B65] bg-[#102827] text-[#A7F3D0] text-left px-3 py-2 text-xs disabled:opacity-60"
    onClick={() => run(takeSmallAction(state,action,person?.id))}>
    <strong>{offer.label} · {offer.lock || 'Free · 0 cr · 0 AP'}</strong>
    {!offer.lock && <span className="block">{offer.detail}</span>}
  </button>;
}
