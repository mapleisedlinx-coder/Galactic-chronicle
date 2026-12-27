import { PRIMARY_TAB_ORDER } from './tabs';
import type { PrimaryTabId } from './tabs';
import type { NavFrame } from './preferences';

export function pushNavFrame(stack: NavFrame[], frame: NavFrame): NavFrame[] {
  const top = stack[stack.length - 1];
  if (
    top &&
    top.kind === frame.kind &&
    top.label === frame.label &&
    ((top.kind === 'modal' && frame.kind === 'modal' && top.modalId === frame.modalId) ||
      (top.kind === 'tab' &&
        frame.kind === 'tab' &&
        top.tab === frame.tab &&
        top.subTab === frame.subTab))
  ) {
    return stack;
  }
  return [...stack, frame].slice(-10);
}

export function popNavFrame(stack: NavFrame[]): { popped: NavFrame | null; nextStack: NavFrame[] } {
  if (stack.length === 0) return { popped: null, nextStack: [] };
  const popped = stack[stack.length - 1];
  return { popped, nextStack: stack.slice(0, -1) };
}

export function buildBreadcrumbTrail(stack: NavFrame[], currentLabel: string): string[] {
  const crumbs: string[] = [];
  for (const frame of stack.slice(-3)) {
    if (frame.label && crumbs[crumbs.length - 1] !== frame.label) {
      crumbs.push(frame.label);
    }
  }
  if (currentLabel && crumbs[crumbs.length - 1] !== currentLabel) {
    crumbs.push(currentLabel);
  }
  return crumbs;
}

export const TAB_SWIPE_IGNORE_SELECTOR =
  'input, select, textarea, pre, canvas, svg, [data-no-swipe], [role="tablist"], [role="slider"], .overflow-x-auto';

export function shouldIgnoreTabSwipeTarget(target: EventTarget | null): boolean {
  if (!target || typeof target !== 'object') return false;
  type SwipeCheckEl = {
    closest?: (sel: string) => Element | null;
    parentElement?: Element | null;
    tagName?: string;
    getAttribute?: (name: string) => string | null;
    classList?: { contains?: (cls: string) => boolean };
    scrollWidth?: number;
    clientWidth?: number;
  };
  let current: SwipeCheckEl | null = target as SwipeCheckEl;
  for (let depth = 0; depth < 6 && current; depth += 1) {
    if (typeof current.closest !== 'function') return false;
    const matched = current.closest(TAB_SWIPE_IGNORE_SELECTOR) as SwipeCheckEl | null;
    if (!matched) return false;
    // Allow swiping across decorative icons (Lucide <svg aria-hidden="true">)
    const isDecorativeSvg =
      typeof matched.tagName === 'string' &&
      matched.tagName.toLowerCase() === 'svg' &&
      typeof matched.getAttribute === 'function' &&
      matched.getAttribute('aria-hidden') === 'true';
    if (isDecorativeSvg) {
      current = (matched.parentElement as SwipeCheckEl | null) ?? null;
      continue;
    }
    // Only block .overflow-x-auto if the container actually overflows horizontally
    const isNonOverflowingScrollBox =
      typeof matched.scrollWidth === 'number' &&
      typeof matched.clientWidth === 'number' &&
      typeof matched.classList?.contains === 'function' &&
      matched.classList.contains('overflow-x-auto') &&
      matched.scrollWidth <= matched.clientWidth + 4;
    if (isNonOverflowingScrollBox) {
      current = (matched.parentElement as SwipeCheckEl | null) ?? null;
      continue;
    }
    return true;
  }
  return false;
}

export function detectHorizontalSwipe(
  dx: number,
  dy: number,
  elapsedMs: number
): 'next' | 'prev' | null {
  if (elapsedMs > 800) return null;
  const absX = Math.abs(dx);
  const absY = Math.abs(dy);
  if (absX < 48) return null;
  if (absX <= absY * 1.3) return null;
  return dx < 0 ? 'next' : 'prev';
}

export function getAdjacentTab(
  currentTab: PrimaryTabId,
  direction: 'next' | 'prev',
  visibleTabs: PrimaryTabId[] = PRIMARY_TAB_ORDER
): PrimaryTabId | null {
  const order = visibleTabs.length > 0 ? visibleTabs : PRIMARY_TAB_ORDER;
  const idx = order.indexOf(currentTab);
  if (idx === -1) return null;
  const nextIdx = direction === 'next' ? idx + 1 : idx - 1;
  if (nextIdx < 0 || nextIdx >= order.length) return null;
  return order[nextIdx];
}
