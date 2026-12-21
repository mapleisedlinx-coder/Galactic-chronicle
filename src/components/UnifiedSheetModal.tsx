import React, { useEffect, useRef } from 'react';
import { triggerDatapadHaptic } from '../engine/haptics';

interface UseSheetSwipeDismissOptions {
  cardRef: React.RefObject<HTMLElement | null>;
  scrollRef?: React.RefObject<HTMLElement | null>;
  enabled: boolean;
  onDismiss?: () => void;
}

function findScrollableAncestor(target: EventTarget | null, boundary: HTMLElement | null): HTMLElement | null {
  let node = target instanceof HTMLElement ? target : null;
  while (node && node !== boundary) {
    const style = window.getComputedStyle(node);
    const overflowY = style.overflowY;
    if ((overflowY === 'auto' || overflowY === 'scroll') && node.scrollHeight > node.clientHeight + 2) {
      return node;
    }
    node = node.parentElement;
  }
  return null;
}

/**
 * Attaches GPU-composited vertical drag-to-dismiss (`translate3d`) to a bottom sheet
 * while cleanly coexisting with internal vertical scrolling (`scrollTop <= 0` guard).
 */
export function useSheetSwipeDismiss({
  cardRef,
  scrollRef,
  enabled,
  onDismiss,
}: UseSheetSwipeDismissOptions) {
  const dragRef = useRef<{
    startX: number;
    startY: number;
    startTime: number;
    dragging: boolean;
    lockedAxis: 'none' | 'vertical' | 'horizontal';
    currentDy: number;
  } | null>(null);

  useEffect(() => {
    const card = cardRef.current;
    if (!card || !enabled || !onDismiss) return;

    const resetTransform = (animate: boolean) => {
      card.style.transition = animate ? 'transform 220ms cubic-bezier(0.22, 1, 0.36, 1)' : 'none';
      card.style.transform = 'translate3d(0, 0, 0)';
      if (animate) {
        window.setTimeout(() => {
          if (card.isConnected) {
            card.style.transition = '';
            card.style.transform = '';
            card.style.willChange = '';
          }
        }, 230);
      } else {
        card.style.willChange = '';
      }
    };

    const onTouchStart = (e: TouchEvent) => {
      if (e.touches.length !== 1 || window.innerWidth >= 640) {
        dragRef.current = null;
        return;
      }
      // A drifting tap on Done is still a tap. The grab handle tracks its own pointer.
      if (e.target instanceof Element && e.target.closest('button, input, select, textarea, a, [role="button"], [data-sheet-handle]')) {
        dragRef.current = null;
        return;
      }
      const scroller = scrollRef?.current ?? findScrollableAncestor(e.target, card);
      if (scroller && scroller.scrollTop > 2) {
        dragRef.current = null;
        return;
      }
      const t = e.touches[0];
      dragRef.current = {
        startX: t.clientX,
        startY: t.clientY,
        startTime: performance.now(),
        dragging: false,
        lockedAxis: 'none',
        currentDy: 0,
      };
    };

    const onTouchMove = (e: TouchEvent) => {
      const drag = dragRef.current;
      if (!drag || e.touches.length !== 1) return;
      const t = e.touches[0];
      const dx = t.clientX - drag.startX;
      const dy = t.clientY - drag.startY;

      if (drag.lockedAxis === 'none') {
        if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return;
        if (Math.abs(dx) > Math.abs(dy) * 1.15 || dy < 0) {
          drag.lockedAxis = 'horizontal';
          dragRef.current = null;
          return;
        }
        drag.lockedAxis = 'vertical';
        drag.dragging = true;
        card.style.willChange = 'transform';
        card.style.transition = 'none';
      }

      if (drag.dragging && dy > 0) {
        const damped = dy > 160 ? 160 + (dy - 160) * 0.45 : dy;
        drag.currentDy = damped;
        card.style.transform = `translate3d(0, ${Math.round(damped)}px, 0)`;
      } else if (drag.dragging && dy <= 0) {
        drag.currentDy = 0;
        card.style.transform = 'translate3d(0, 0, 0)';
      }
    };

    const onTouchEnd = () => {
      const drag = dragRef.current;
      dragRef.current = null;
      if (!drag || !drag.dragging) return;
      const elapsed = Math.max(1, performance.now() - drag.startTime);
      const velocity = drag.currentDy / elapsed;
      if (drag.currentDy >= 88 || (drag.currentDy >= 44 && velocity >= 0.32)) {
        triggerDatapadHaptic('nav');
        card.style.transition = 'transform 160ms cubic-bezier(0.32, 0.72, 0, 1)';
        card.style.transform = 'translate3d(0, 100%, 0)';
        window.setTimeout(() => {
          card.style.transition = '';
          card.style.transform = '';
          card.style.willChange = '';
          if (card.isConnected) onDismiss();
        }, 150);
      } else {
        resetTransform(true);
      }
    };

    const onTouchCancel = () => {
      if (dragRef.current?.dragging) {
        resetTransform(true);
      }
      dragRef.current = null;
    };

    card.addEventListener('touchstart', onTouchStart, { passive: true });
    card.addEventListener('touchmove', onTouchMove, { passive: true });
    card.addEventListener('touchend', onTouchEnd, { passive: true });
    card.addEventListener('touchcancel', onTouchCancel, { passive: true });
    return () => {
      card.removeEventListener('touchstart', onTouchStart);
      card.removeEventListener('touchmove', onTouchMove);
      card.removeEventListener('touchend', onTouchEnd);
      card.removeEventListener('touchcancel', onTouchCancel);
      card.style.transition = '';
      card.style.transform = '';
      card.style.willChange = '';
    };
  }, [cardRef, scrollRef, enabled, onDismiss]);
}

interface SheetGrabHandleProps {
  className?: string;
  onDismiss?: () => void;
}

/**
 * Mobile bottom-sheet grab pill strip with live GPU translate3d swipe-to-dismiss.
 * Hidden on sm+ where dialogs present as centered cards.
 */
export const SheetGrabHandle: React.FC<SheetGrabHandleProps> = ({
  className = 'bg-[#0F1622]',
  onDismiss,
}) => {
  const handleRef = useRef<HTMLDivElement>(null);
  const start = useRef<{ x: number; y: number; t: number; card: HTMLElement | null; dy: number } | null>(
    null
  );

  return (
    <div
      ref={handleRef}
      data-sheet-handle=""
      style={{ touchAction: onDismiss ? 'none' : 'auto', minHeight: 28 }}
      onPointerDown={(e) => {
        if (!onDismiss || !e.isPrimary || e.pointerType === 'mouse') return;
        e.currentTarget.setPointerCapture(e.pointerId);
        const card = e.currentTarget.closest('.datapad-sheet-card, .wf-window') as HTMLElement | null;
        if (card) {
          card.style.willChange = 'transform';
          card.style.transition = 'none';
        }
        start.current = { x: e.clientX, y: e.clientY, t: e.timeStamp, card, dy: 0 };
      }}
      onPointerMove={(e) => {
        const s = start.current;
        if (!s || !s.card) return;
        const dy = Math.max(0, e.clientY - s.y);
        s.dy = dy;
        s.card.style.transform = `translate3d(0, ${Math.round(dy)}px, 0)`;
      }}
      onPointerCancel={() => {
        const s = start.current;
        start.current = null;
        if (s?.card) {
          s.card.style.transition = 'transform 200ms cubic-bezier(0.22, 1, 0.36, 1)';
          s.card.style.transform = 'translate3d(0, 0, 0)';
          window.setTimeout(() => {
            if (s.card) {
              s.card.style.transition = '';
              s.card.style.transform = '';
              s.card.style.willChange = '';
            }
          }, 210);
        }
      }}
      onPointerUp={(e) => {
        const from = start.current;
        start.current = null;
        if (!from) return;
        const dy = e.clientY - from.y;
        const dt = Math.max(1, e.timeStamp - from.t);
        const shouldDismiss =
          dy > 48 && dy > Math.abs(e.clientX - from.x) * 1.4 && (dy > 96 || dt < 420);
        if (shouldDismiss) {
          triggerDatapadHaptic('nav');
          if (from.card) {
            from.card.style.transition = 'transform 150ms cubic-bezier(0.32, 0.72, 0, 1)';
            from.card.style.transform = 'translate3d(0, 100%, 0)';
            window.setTimeout(() => {
              if (from.card) {
                from.card.style.transition = '';
                from.card.style.transform = '';
                from.card.style.willChange = '';
              }
              if (from.card?.isConnected) onDismiss?.();
            }, 145);
          } else {
            onDismiss?.();
          }
        } else if (from.card) {
          from.card.style.transition = 'transform 200ms cubic-bezier(0.22, 1, 0.36, 1)';
          from.card.style.transform = 'translate3d(0, 0, 0)';
          window.setTimeout(() => {
            if (from.card) {
              from.card.style.transition = '';
              from.card.style.transform = '';
              from.card.style.willChange = '';
            }
          }, 210);
        }
      }}
      className={`sm:hidden pt-2.5 pb-1.5 flex justify-center shrink-0 ${className}`}
    >
      <div className="datapad-sheet-handle" aria-hidden="true" />
    </div>
  );
};

interface UnifiedSheetModalProps {
  open: boolean;
  onClose: () => void;
  ariaLabel: string;
  testId?: string;
  maxWidthClass?: string;
  disableBackdropClose?: boolean;
  zIndexClass?: string;
  handleBgClass?: string;
  cardClassName?: string;
  breadcrumbBar?: React.ReactNode;
  children: React.ReactNode;
}

/**
 * Shared mobile-first bottom slide-up sheet (and centered desktop modal) for Datapad consoles.
 */
export const UnifiedSheetModal: React.FC<UnifiedSheetModalProps> = ({
  open,
  onClose,
  ariaLabel,
  testId,
  maxWidthClass = 'max-w-3xl',
  disableBackdropClose = false,
  zIndexClass = 'z-50',
  handleBgClass = 'bg-[#0F1622]',
  cardClassName = 'border border-[#243449] bg-[#0B111A] text-white',
  breadcrumbBar,
  children,
}) => {
  const cardRef = useRef<HTMLDivElement>(null);

  useSheetSwipeDismiss({
    cardRef,
    enabled: open && !disableBackdropClose,
    onDismiss: onClose,
  });

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !disableBackdropClose) {
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, disableBackdropClose, onClose]);

  useEffect(() => {
    if (!open) return;
    const trigger = document.activeElement;
    return () => {
      if (trigger instanceof HTMLElement && trigger.isConnected) {
        trigger.focus({ preventScroll: true });
      }
    };
  }, [open]);

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={ariaLabel}
      data-testid={testId}
      data-sheet-open=""
      className={`fixed inset-0 ${zIndexClass} flex items-end sm:items-center justify-center bg-[#04070C]/88 backdrop-blur-sm p-0 sm:p-4`}
      onClick={(e) => {
        if (e.target === e.currentTarget && !disableBackdropClose) {
          onClose();
        }
      }}
    >
      <div
        ref={cardRef}
        className={`datapad-sheet-card w-full ${maxWidthClass} flex flex-col overflow-hidden shadow-2xl pb-safe-bottom ${cardClassName}`}
      >
        <SheetGrabHandle
          className={handleBgClass}
          onDismiss={disableBackdropClose ? undefined : onClose}
        />
        {breadcrumbBar}
        {children}
      </div>
    </div>
  );
};
