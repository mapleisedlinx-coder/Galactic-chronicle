import { useCallback, useSyncExternalStore } from 'react';
import {
  getFocusMode,
  setFocusMode,
  subscribeFocusMode,
  toggleFocusMode,
} from '../engine/focusModePrefs';

export function useFocusModePreference(): [boolean, () => void, (next: boolean) => void] {
  const enabled = useSyncExternalStore(subscribeFocusMode, getFocusMode, () => false);
  const toggle = useCallback(() => {
    toggleFocusMode();
  }, []);
  const set = useCallback((next: boolean) => {
    setFocusMode(next);
  }, []);
  return [enabled, toggle, set];
}
