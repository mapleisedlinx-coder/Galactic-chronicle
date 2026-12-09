import { useCallback, useSyncExternalStore } from 'react';
import {
  getCollapsiblePref,
  setCollapsiblePref,
  subscribeCollapsiblePrefs,
  toggleCollapsiblePref,
} from '../engine/collapsiblePrefs';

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
