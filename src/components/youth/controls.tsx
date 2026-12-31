import type React from 'react';

export const TAP_BOUNCE_GUARD_MS = 120;

/**
 * Fires timing-critical drill actions immediately on primary pointerdown
 * (eliminating 80–130ms pointerup release lag) while suppressing the
 * trailing synthetic click so keyboard Enter/Space activation still works once.
 */
export function createInstantTapHandlers(
  onActivate: () => void,
  lastPointerTsRef: React.MutableRefObject<number>
): {
  onPointerDown: (e: React.PointerEvent<HTMLButtonElement>) => void;
  onClick: (e: React.MouseEvent<HTMLButtonElement>) => void;
} {
  return {
    onPointerDown: (e) => {
      if (e.button !== 0 && e.pointerType === 'mouse') return;
      lastPointerTsRef.current = performance.now();
      onActivate();
    },
    onClick: () => {
      if (performance.now() - lastPointerTsRef.current < 350) {
        return;
      }
      onActivate();
    },
  };
}

