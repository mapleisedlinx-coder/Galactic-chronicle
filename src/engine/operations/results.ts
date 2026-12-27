import type { CharacterState } from '../types';

export interface SystemActionResult {
  state: CharacterState;
  success: boolean;
  message: string;
}

export { makeChronicle } from '../chronicle/entries';
