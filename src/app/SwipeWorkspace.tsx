import { useRef, useState } from 'react';
import { playDatapadTone } from '../engine/sound';
import {
  PRIMARY_TAB_LABELS,
  detectHorizontalSwipe,
  getAdjacentTab,
  shouldIgnoreTabSwipeTarget,
} from '../engine/navigation';
import type { PrimaryTabId } from '../engine/navigation';

import type { ReactNode } from 'react';

interface Props {
  activeTab: PrimaryTabId;
  visibleTabs?: PrimaryTabId[];
  stageTabLabels: Record<PrimaryTabId, string>;
  disabled: boolean;
  handleSwitchTab: (tab: PrimaryTabId) => void;
  children: ReactNode;
}

type Point = { clientX: number; clientY: number };

// Track hints here so moving a pointer does not rerender the entire game.
export function SwipeWorkspace({ activeTab, visibleTabs, stageTabLabels, disabled, handleSwitchTab, children }: Props) {
  const swipeTouchRef = useRef<{
    x: number;
    y: number;
    lastX: number;
    lastY: number;
    t: number;
    ignore: boolean;
    pointerId?: number;
  } | null>(null);
  const [swipeHint, setSwipeHint] = useState<{
    dir: 'next' | 'prev';
    targetLabel: string;
  } | null>(null);
  const commitTabSwipe = (dx: number, dy: number, elapsedMs: number) => {
    setSwipeHint(null);
    const dir = detectHorizontalSwipe(dx, dy, elapsedMs);
    if (!dir) return;
    const nextTab = getAdjacentTab(activeTab, dir, visibleTabs);
    if (nextTab) {
      playDatapadTone('nav');
      handleSwitchTab(nextTab);
    }
  };

  const updateSwipeHint = (dx: number, dy: number) => {
    const absX = Math.abs(dx);
    const absY = Math.abs(dy);
    if (absX >= 28 && absX > absY * 1.2) {
      const dir: 'next' | 'prev' = dx < 0 ? 'next' : 'prev';
      const nextTab = getAdjacentTab(activeTab, dir, visibleTabs);
      if (nextTab) {
        const label = stageTabLabels[nextTab] ?? PRIMARY_TAB_LABELS[nextTab];
        setSwipeHint((prev) =>
          prev?.dir === dir && prev.targetLabel === label ? prev : { dir, targetLabel: label }
        );
        return;
      }
    }
    setSwipeHint((prev) => (prev ? null : prev));
  };

  function begin(point: Point, target: EventTarget, pointerId?: number) {
    const { clientX: x, clientY: y } = point;
    swipeTouchRef.current = {
      x, y, lastX: x, lastY: y, t: Date.now(), ignore: shouldIgnoreTabSwipeTarget(target), pointerId,
    };
  }

  function move(point: Point) {
    const start = swipeTouchRef.current;
    if (disabled || !start || start.ignore) return;
    start.lastX = point.clientX;
    start.lastY = point.clientY;
    updateSwipeHint(point.clientX - start.x, point.clientY - start.y);
  }

  function finish(point?: Point) {
    const start = swipeTouchRef.current;
    swipeTouchRef.current = null;
    if (disabled || !start || start.ignore) {
      setSwipeHint(null);
      return;
    }
    commitTabSwipe(
      (point?.clientX ?? start.lastX) - start.x,
      (point?.clientY ?? start.lastY) - start.y,
      Date.now() - start.t,
    );
  }

  return (
    <main
      data-testid="main-swipe-workspace"
      className="relative z-10 mx-auto w-full max-w-7xl flex-1 px-3 sm:px-6 pt-3 pb-28 lg:pb-8 touch-pan-y overscroll-x-contain"
      onTouchStart={e => {
        if (disabled || e.touches.length !== 1) {
          swipeTouchRef.current = null;
          setSwipeHint(null);
        } else begin(e.touches[0], e.target);
      }}
      onTouchMove={e => { if (e.touches.length === 1) move(e.touches[0]); }}
      onTouchEnd={e => finish(e.changedTouches[0])}
      onTouchCancel={() => finish()}
      onPointerDown={e => {
        if (e.pointerType !== 'touch' && e.button === 0 && !disabled) begin(e, e.target, e.pointerId);
      }}
      onPointerMove={e => {
        if (e.pointerType !== 'touch' && swipeTouchRef.current?.pointerId === e.pointerId) move(e);
      }}
      onPointerUp={e => {
        if (e.pointerType !== 'touch' && swipeTouchRef.current?.pointerId === e.pointerId) finish(e);
      }}
      onPointerCancel={e => { if (swipeTouchRef.current?.pointerId === e.pointerId) finish(); }}
    >
      {swipeHint && (
        <div
          data-testid="tab-swipe-indicator"
          aria-hidden="true"
          className={`fixed top-1/2 -translate-y-1/2 z-50 pointer-events-none px-3 py-1.5 rounded-md border border-[var(--theme-accent,#D98A2B)] bg-[var(--theme-surface,#11151B)]/95 font-mono-tabular text-xs font-bold text-[var(--theme-accent,#D98A2B)] shadow-lg ${
            swipeHint.dir === 'next' ? 'right-3' : 'left-3'
          }`}
        >
          {swipeHint.dir === 'next'
            ? `${swipeHint.targetLabel} →`
            : `← ${swipeHint.targetLabel}`}
        </div>
      )}

      {children}
    </main>
  );
}
