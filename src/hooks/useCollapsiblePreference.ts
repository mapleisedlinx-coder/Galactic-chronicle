import { useCallback, useSyncExternalStore } from 'react';
import {
  getCollapsiblePref,
  loadCollapsiblePrefs,
  setCollapsiblePref,
  subscribeCollapsiblePrefs,
  toggleCollapsiblePref,
} from '../engine/collapsiblePrefs';

const EMPTY_PREFS: Record<string, boolean> = {};

/**
 * Subscribe to the entire collapsible preference map so multi-section panels
 * re-render immediately whenever any section or global "Collapse all / Expand all" changes.
 */
export function useCollapsiblePrefsSnapshot(): Record<string, boolean> {
  return useSyncExternalStore(
    subscribeCollapsiblePrefs,
    loadCollapsiblePrefs,
    () => EMPTY_PREFS
  );
}

export function useCollapsiblePreference(
  sectionKey: string | undefined,
  defaultOpen = true
): [boolean, () => void, (nextOpen: boolean) => void] {
  const isOpen = useSyncExternalStore(
    subscribeCollapsiblePrefs,
    () => (sectionKey ? getCollapsiblePref(sectionKey, defaultOpen) : defaultOpen),
    () => defaultOpen
  );

  const toggle = useCallback(() => {
    if (!sectionKey) return;
    toggleCollapsiblePref(sectionKey, defaultOpen);
  }, [sectionKey, defaultOpen]);

  const setOpen = useCallback(
    (nextOpen: boolean) => {
      if (!sectionKey) return;
      setCollapsiblePref(sectionKey, nextOpen);
    },
    [sectionKey]
  );

  return [isOpen, toggle, setOpen];
}
