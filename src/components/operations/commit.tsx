import type { CharacterState } from '../../engine/types';
import type { DatapadToneKind } from '../../engine/sound';

export type Systems2To7CommitFn = (
  next: CharacterState,
  message: string,
  tone?: DatapadToneKind
) => void;

export function commitSystemAction(
  onCommitState: Systems2To7CommitFn | undefined,
  result: { state: CharacterState; success: boolean; message: string },
  successTone: DatapadToneKind = 'confirm',
  failTone: DatapadToneKind = 'alert'
) {
  if (!onCommitState) return;
  onCommitState(result.state, result.message, result.success ? successTone : failTone);
}
