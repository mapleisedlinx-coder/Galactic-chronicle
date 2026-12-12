import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { createPortal } from 'react-dom';
import { ChevronLeft, ChevronRight, Maximize2, X, ZoomIn, ZoomOut } from 'lucide-react';
import { playDatapadTone } from '../engine/sound';
import { DatapadEmblem } from './DatapadEmblem';
import { StarshipBlueprintSvg } from './StarshipBlueprintSvg';
import { CompanionPortraitSvg, PetCreaturePortraitSvg } from './CommodityAndCompanionSvg';

export interface LightboxImageEntry {
  kind: 'image';
  src: string;
  alt: string;
  title: string;
  subtitle?: string;
  accentHex?: string;
  fallbackGradient?: string;
}

export type LightboxSvgEntry =
  | {
      kind: 'svg';
      svgVariant: 'starship';
      shipClass?: string | null;
      shipName?: string | null;
      weaponCount?: number;
      shieldRating?: number;
      powerPreset?: string | null;
      title: string;
      subtitle?: string;
      accentHex?: string;
    }
  | {
      kind: 'svg';
      svgVariant: 'companion';
      id?: string | null;
      name?: string | null;
      role?: string | null;
      species?: string | null;
      title: string;
      subtitle?: string;
      accentHex?: string;
    }
  | {
      kind: 'svg';
      svgVariant: 'creature';
      id?: string | null;
      name?: string | null;
      species?: string | null;
      title: string;
      subtitle?: string;
      accentHex?: string;
    };

export type LightboxEntry = LightboxImageEntry | LightboxSvgEntry;

interface LightboxContextValue {
  openLightbox: (items: LightboxEntry[], initialIndex?: number) => void;
  closeLightbox: () => void;
  isOpen: boolean;
}

const LightboxContext = createContext<LightboxContextValue | null>(null);

export function useLightbox(): LightboxContextValue {
  const ctx = useContext(LightboxContext);
  if (!ctx) {
    throw new Error('useLightbox must be used inside a LightboxProvider');
  }
  return ctx;
}

export function useOptionalLightbox(): LightboxContextValue | null {
  return useContext(LightboxContext);
}

interface HolographicLightboxModalProps {
  items: LightboxEntry[];
  index: number;
  zoomed: boolean;
  onClose: () => void;
  onPrev: () => void;
  onNext: () => void;
  onToggleZoom: () => void;
}

const HolographicLightboxModal: React.FC<HolographicLightboxModalProps> = ({
  items,
  index,
  zoomed,
  onClose,
  onPrev,
  onNext,
  onToggleZoom,
}) => {
  const current = items[index];
  const hasGallery = items.length > 1;
  const stageRef = useRef<HTMLDivElement | null>(null);
  const dragStateRef = useRef<{
    active: boolean;
    startX: number;
    startY: number;
    scrollLeft: number;
    scrollTop: number;
    moved: boolean;
  }>({
    active: false,
    startX: 0,
    startY: 0,
    scrollLeft: 0,
    scrollTop: 0,
    moved: false,
  });

  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const currentSrc = current?.kind === 'image' ? current.src : null;
  const imageFailed = currentSrc !== null && failedSrc === currentSrc;

  useEffect(() => {
    setFailedSrc(null);
  }, [currentSrc]);

  // Center the 2x zoomed viewport so panning works in all directions
  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    if (zoomed) {
      requestAnimationFrame(() => {
        if (!stageRef.current) return;
        const maxX = Math.max(0, stageRef.current.scrollWidth - stageRef.current.clientWidth);
        const maxY = Math.max(0, stageRef.current.scrollHeight - stageRef.current.clientHeight);
        stageRef.current.scrollLeft = Math.round(maxX / 2);
        stageRef.current.scrollTop = Math.round(maxY / 2);
      });
    } else {
      el.scrollLeft = 0;
      el.scrollTop = 0;
    }
  }, [zoomed, index]);

  // Capture-phase keyboard handler so Escape / Arrows stay scoped to Lightbox above underlying modals
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        onClose();
        return;
      }
      if (hasGallery && e.key === 'ArrowLeft') {
        e.preventDefault();
        e.stopPropagation();
        onPrev();
        return;
      }
      if (hasGallery && e.key === 'ArrowRight') {
        e.preventDefault();
        e.stopPropagation();
        onNext();
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [hasGallery, onClose, onPrev, onNext]);

  if (!current) return null;

  const accentHex = current.accentHex ?? '#E0A43E';
  const isStarship = current.kind === 'svg' && current.svgVariant === 'starship';

  const handleStagePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!zoomed || e.button !== 0) return;
    const el = stageRef.current;
    if (!el) return;
    dragStateRef.current = {
      active: true,
      startX: e.clientX,
      startY: e.clientY,
      scrollLeft: el.scrollLeft,
      scrollTop: el.scrollTop,
      moved: false,
    };
  };

  const handleStagePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const drag = dragStateRef.current;
    const el = stageRef.current;
    if (!drag.active || !el) return;
    const dx = e.clientX - drag.startX;
    const dy = e.clientY - drag.startY;
    if (Math.abs(dx) > 6 || Math.abs(dy) > 6) {
      drag.moved = true;
    }
    if (drag.moved) {
      el.scrollLeft = drag.scrollLeft - dx;
      el.scrollTop = drag.scrollTop - dy;
    }
  };

  const handleStagePointerUp = () => {
    dragStateRef.current.active = false;
  };

  const handleArtworkTap = () => {
    if (dragStateRef.current.moved) {
      dragStateRef.current.moved = false;
      return;
    }
    onToggleZoom();
  };

  const modalContent = (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="lightbox-dialog-title"
      data-testid="image-lightbox-modal"
      data-zoomed={zoomed ? 'true' : 'false'}
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          onClose();
        }
      }}
      className="fixed inset-0 z-[95] flex items-center justify-center bg-[#04070C]/90 backdrop-blur-md p-2.5 sm:p-6 pt-safe-top pb-safe-bottom"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="modal-cinema-enter relative flex w-full max-w-4xl max-h-[92dvh] flex-col overflow-hidden rounded-2xl border border-white/15 bg-[#0B111B] text-[#E6EDF5] shadow-[0_24px_80px_rgba(0,0,0,0.8)]"
      >
        {/* Top Specular Datapad Edge */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 z-20 h-[2px]"
          style={{
            background: `linear-gradient(90deg, transparent, ${accentHex} 50%, transparent)`,
            opacity: 0.85,
          }}
        />

        {/* Header Bar: Kicker · Title · Gallery Counter · Close (44x44+) */}
        <header className="shrink-0 flex items-center justify-between gap-3 border-b border-white/[0.1] bg-[#080D15] px-4 py-3 sm:px-5">
          <div className="min-w-0 flex-1 space-y-0.5">
            <div className="flex items-center gap-2 font-mono-tabular text-[11px] text-[#94A3B8]">
              <span className="font-semibold uppercase tracking-[0.12em] shrink-0" style={{ color: accentHex }}>
                Holocron Viewer
              </span>
              {hasGallery && (
                <>
                  <span className="text-[#475569]" aria-hidden="true">·</span>
                  <span data-testid="lightbox-counter" className="text-[#E6EDF5] font-semibold shrink-0">
                    {index + 1} / {items.length}
                  </span>
                </>
              )}
            </div>
            <h2
              id="lightbox-dialog-title"
              className="font-display text-base sm:text-xl font-bold tracking-wide text-white truncate"
            >
              {current.title}
            </h2>
            {current.subtitle && (
              <p className="font-mono-tabular text-[11px] text-[#94A3B8] truncate">
                {current.subtitle}
              </p>
            )}
          </div>

          <button
            type="button"
            data-testid="lightbox-close-btn"
            aria-label="Close enlarged viewer"
            onClick={onClose}
            className="min-h-[44px] min-w-[44px] shrink-0 flex items-center justify-center rounded-xl border border-white/[0.14] bg-[#101824] text-[#CBD5E1] hover:border-[#E0A43E] hover:text-white transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E0A43E]"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </header>

        {/* Inspection Stage (1x Fit or 2x Pan/Scroll) */}
        <div
          ref={stageRef}
          data-testid="lightbox-stage"
          onPointerDown={handleStagePointerDown}
          onPointerMove={handleStagePointerMove}
          onPointerUp={handleStagePointerUp}
          onPointerCancel={handleStagePointerUp}
          onClick={(e) => {
            if (e.target === e.currentTarget && !zoomed) {
              onClose();
            }
          }}
          className={`relative flex-1 min-h-0 h-[56dvh] sm:h-[62dvh] bg-[#060A11] ${
            zoomed
              ? 'overflow-auto overscroll-contain touch-pan-x touch-pan-y cursor-grab active:cursor-grabbing'
              : 'overflow-hidden flex items-center justify-center'
          }`}
        >
          <div
            className={
              zoomed
                ? 'w-[200%] min-h-[200%] flex items-center justify-center p-4 sm:p-6'
                : 'w-full h-full flex items-center justify-center p-3 sm:p-5'
            }
          >
            <div
              role="button"
              tabIndex={0}
              data-testid="lightbox-artwork-surface"
              aria-label={zoomed ? 'Reset zoom to 1x' : 'Zoom in to 2x'}
              onClick={handleArtworkTap}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  onToggleZoom();
                }
              }}
              className={`relative flex items-center justify-center rounded-xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E0A43E] ${
                zoomed ? 'w-full cursor-zoom-out' : 'max-h-full max-w-full cursor-zoom-in'
              }`}
            >
              {current.kind === 'image' ? (
                !imageFailed ? (
                  <img
                    src={current.src}
                    alt={current.alt}
                    referrerPolicy="no-referrer"
                    draggable={false}
                    onError={() => setFailedSrc(current.src)}
                    className={
                      zoomed
                        ? 'w-full h-auto max-w-none rounded-xl border border-white/10 shadow-2xl select-none'
                        : 'max-h-[50dvh] sm:max-h-[56dvh] w-auto max-w-full object-contain rounded-xl border border-white/10 shadow-2xl select-none'
                    }
                  />
                ) : (
                  <div
                    className="flex flex-col items-center justify-center gap-3 rounded-xl border border-white/12 p-8 text-center w-full max-w-lg min-h-[240px]"
                    style={{
                      background:
                        current.fallbackGradient ??
                        'radial-gradient(circle at 60% 25%, rgba(86,204,242,0.25), transparent 58%), linear-gradient(135deg, #111C2D 0%, #090F18 100%)',
                    }}
                  >
                    <DatapadEmblem className="w-14 h-14 opacity-80" />
                    <div className="font-display text-lg font-bold text-white">{current.title}</div>
                    <div className="font-mono-tabular text-xs text-[#94A3B8]">
                      Holographic visual telemetry unavailable offline
                    </div>
                  </div>
                )
              ) : current.svgVariant === 'starship' ? (
                <div
                  className={
                    zoomed
                      ? 'w-full max-w-[1120px] rounded-xl border border-white/10 bg-[#070E18] p-3 shadow-2xl'
                      : 'w-full max-w-[660px] rounded-xl border border-white/10 bg-[#070E18] p-2.5 shadow-2xl'
                  }
                >
                  <StarshipBlueprintSvg
                    shipClass={current.shipClass}
                    shipName={current.shipName}
                    weaponCount={current.weaponCount}
                    shieldRating={current.shieldRating}
                    powerPreset={current.powerPreset}
                    inspectable={false}
                    className="h-auto w-full aspect-[7/4]"
                  />
                </div>
              ) : current.svgVariant === 'companion' ? (
                <div
                  className={`flex items-center justify-center rounded-2xl border border-white/12 bg-[#070E18] p-4 shadow-2xl ${
                    zoomed ? 'w-[380px] sm:w-[460px] aspect-square' : 'w-[220px] sm:w-[270px] aspect-square'
                  }`}
                >
                  <CompanionPortraitSvg
                    id={current.id}
                    name={current.name}
                    role={current.role}
                    species={current.species}
                    inspectable={false}
                    className="w-full h-full"
                  />
                </div>
              ) : (
                <div
                  className={`flex items-center justify-center rounded-2xl border border-white/12 bg-[#070E18] p-4 shadow-2xl ${
                    zoomed ? 'w-[380px] sm:w-[460px] aspect-square' : 'w-[220px] sm:w-[270px] aspect-square'
                  }`}
                >
                  <PetCreaturePortraitSvg
                    id={current.id}
                    name={current.name}
                    species={current.species}
                    inspectable={false}
                    className="w-full h-full"
                  />
                </div>
              )}
            </div>
          </div>

          {/* Desktop Side Overlay Gallery Arrows (when 1x fit and gallery > 1) */}
          {hasGallery && !zoomed && (
            <>
              <button
                type="button"
                aria-label="Previous artwork"
                onClick={onPrev}
                className="hidden sm:flex absolute left-3 top-1/2 -translate-y-1/2 z-10 min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-white/15 bg-[#0B111B]/80 text-[#E6EDF5] hover:border-[#E0A43E] hover:text-[#F4D18C] backdrop-blur-sm transition-colors"
              >
                <ChevronLeft className="w-5 h-5" aria-hidden="true" />
              </button>
              <button
                type="button"
                aria-label="Next artwork"
                onClick={onNext}
                className="hidden sm:flex absolute right-3 top-1/2 -translate-y-1/2 z-10 min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-white/15 bg-[#0B111B]/80 text-[#E6EDF5] hover:border-[#E0A43E] hover:text-[#F4D18C] backdrop-blur-sm transition-colors"
              >
                <ChevronRight className="w-5 h-5" aria-hidden="true" />
              </button>
            </>
          )}
        </div>

        {/* Bottom Thumb-Zone Control Bar */}
        <footer className="shrink-0 flex items-center justify-between gap-2 border-t border-white/[0.1] bg-[#080D15] px-3.5 py-2.5 sm:px-5">
          {hasGallery ? (
            <button
              type="button"
              data-testid="lightbox-prev-btn"
              aria-label="Previous image"
              onClick={onPrev}
              className="min-h-[44px] min-w-[44px] shrink-0 whitespace-nowrap px-3 rounded-xl border border-white/[0.14] bg-[#101824] text-xs font-semibold text-[#E6EDF5] hover:border-[#E0A43E] hover:text-[#F4D18C] inline-flex items-center justify-center gap-1.5 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E0A43E]"
            >
              <ChevronLeft className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Prev</span>
            </button>
          ) : (
            <div className="min-w-0 font-mono-tabular text-[11px] text-[#7D8B9D] truncate">
              <span className="sm:hidden">Tap to zoom</span>
              <span className="hidden sm:inline">
                {isStarship ? 'Tap schematic to zoom' : 'Tap artwork to zoom'}
              </span>
            </div>
          )}

          <button
            type="button"
            data-testid="lightbox-zoom-btn"
            aria-pressed={zoomed}
            aria-label={zoomed ? 'Zoom out to 1x' : 'Zoom in to 2x'}
            onClick={onToggleZoom}
            className={`min-h-[44px] shrink-0 whitespace-nowrap px-3.5 sm:px-4 rounded-xl border text-xs font-semibold font-mono-tabular inline-flex items-center justify-center gap-1.5 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E0A43E] ${
              zoomed
                ? 'border-[#E0A43E] bg-[#E0A43E]/15 text-[#F4D18C]'
                : 'border-white/[0.14] bg-[#101824] text-[#CBD5E1] hover:border-[#56CCF2] hover:text-white'
            }`}
          >
            {zoomed ? (
              <>
                <ZoomOut className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>2x · Fit 1x</span>
              </>
            ) : (
              <>
                <ZoomIn className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>1x · Zoom 2x</span>
              </>
            )}
          </button>

          {hasGallery ? (
            <button
              type="button"
              data-testid="lightbox-next-btn"
              aria-label="Next image"
              onClick={onNext}
              className="min-h-[44px] min-w-[44px] shrink-0 whitespace-nowrap px-3 rounded-xl border border-white/[0.14] bg-[#101824] text-xs font-semibold text-[#E6EDF5] hover:border-[#E0A43E] hover:text-[#F4D18C] inline-flex items-center justify-center gap-1.5 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E0A43E]"
            >
              <span>Next</span>
              <ChevronRight className="w-4 h-4 shrink-0" aria-hidden="true" />
            </button>
          ) : (
            <button
              type="button"
              onClick={onClose}
              className="min-h-[44px] shrink-0 whitespace-nowrap px-3.5 rounded-xl border border-white/[0.14] bg-[#101824] text-xs font-semibold text-[#CBD5E1] hover:border-white/30 hover:text-white transition-colors"
            >
              Done
            </button>
          )}
        </footer>
      </div>
    </div>
  );

  if (typeof document !== 'undefined') {
    return createPortal(modalContent, document.body);
  }
  return modalContent;
};

export const LightboxProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [items, setItems] = useState<LightboxEntry[]>([]);
  const [index, setIndex] = useState(0);
  const [zoomed, setZoomed] = useState(false);
  const previousFocusRef = useRef<HTMLElement | null>(null);
  const prevBodyOverflowRef = useRef<string | null>(null);

  const isOpen = items.length > 0;

  const openLightbox = useCallback((nextItems: LightboxEntry[], initialIndex = 0) => {
    if (!nextItems || nextItems.length === 0) return;
    if (typeof document !== 'undefined' && document.activeElement instanceof HTMLElement) {
      previousFocusRef.current = document.activeElement;
    }
    const clamped = Math.max(0, Math.min(nextItems.length - 1, initialIndex));
    playDatapadTone('tap');
    setItems(nextItems);
    setIndex(clamped);
    setZoomed(false);
  }, []);

  const closeLightbox = useCallback(() => {
    playDatapadTone('nav');
    setItems([]);
    setZoomed(false);
    requestAnimationFrame(() => {
      previousFocusRef.current?.focus?.();
      previousFocusRef.current = null;
    });
  }, []);

  const handlePrev = useCallback(() => {
    playDatapadTone('nav');
    setIndex((prev) => (items.length > 1 ? (prev - 1 + items.length) % items.length : 0));
    setZoomed(false);
  }, [items.length]);

  const handleNext = useCallback(() => {
    playDatapadTone('nav');
    setIndex((prev) => (items.length > 1 ? (prev + 1) % items.length : 0));
    setZoomed(false);
  }, [items.length]);

  const handleToggleZoom = useCallback(() => {
    playDatapadTone('tap');
    setZoomed((prev) => !prev);
  }, []);

  useEffect(() => {
    if (typeof document === 'undefined') return;
    if (isOpen) {
      prevBodyOverflowRef.current = document.body.style.overflow;
      document.body.style.overflow = 'hidden';
    } else if (prevBodyOverflowRef.current !== null) {
      document.body.style.overflow = prevBodyOverflowRef.current;
      prevBodyOverflowRef.current = null;
    }
    return () => {
      if (prevBodyOverflowRef.current !== null) {
        document.body.style.overflow = prevBodyOverflowRef.current;
        prevBodyOverflowRef.current = null;
      }
    };
  }, [isOpen]);

  const value = useMemo<LightboxContextValue>(
    () => ({ openLightbox, closeLightbox, isOpen }),
    [openLightbox, closeLightbox, isOpen]
  );

  return (
    <LightboxContext.Provider value={value}>
      {children}
      {isOpen && (
        <HolographicLightboxModal
          items={items}
          index={index}
          zoomed={zoomed}
          onClose={closeLightbox}
          onPrev={handlePrev}
          onNext={handleNext}
          onToggleZoom={handleToggleZoom}
        />
      )}
    </LightboxContext.Provider>
  );
};

interface LightboxCueBadgeProps {
  position?: 'top-right' | 'bottom-right';
  size?: 'sm' | 'md';
}

export const LightboxCueBadge: React.FC<LightboxCueBadgeProps> = ({
  position = 'top-right',
  size = 'md',
}) => {
  const posClass = position === 'bottom-right' ? 'bottom-2 right-2' : 'top-2 right-2';
  const sizeClass = size === 'sm' ? 'h-6 w-6 rounded-md' : 'h-7 w-7 rounded-lg';
  const iconClass = size === 'sm' ? 'h-3 w-3' : 'h-3.5 w-3.5';

  return (
    <span
      aria-hidden="true"
      className={`pointer-events-none absolute ${posClass} z-10 flex ${sizeClass} items-center justify-center border border-white/20 bg-[#070B11]/75 text-white/85 backdrop-blur-sm transition-transform duration-150 group-hover:scale-105 group-hover:border-[#E0A43E]/70 group-hover:text-[#F4D18C]`}
    >
      <Maximize2 className={iconClass} />
    </span>
  );
};
