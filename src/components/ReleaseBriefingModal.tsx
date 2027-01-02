import React, { useEffect, useMemo, useState } from 'react';
import { ArrowRight, X } from 'lucide-react';
import releaseNotesJson from '../data/release_notes.json';
import { deckArt, worldArt } from '../engine/starlight';
import { HoloSceneSchematic, type HoloSchematicKey } from './HoloSceneSchematics';
import { playDatapadTone } from '../engine/sound';
import { SheetGrabHandle } from './UnifiedSheetModal';

type ReleaseCategory = 'all' | 'life' | 'careers' | 'upgrades' | 'artwork' | 'events' | 'combat';
import { visibleReleaseHighlights, type ReleaseJumpTarget } from '../engine/navigation/releaseBriefing';
export type { ReleaseJumpTarget } from '../engine/navigation/releaseBriefing';

interface ReleaseHighlight {
  id: string;
  category: Exclude<ReleaseCategory, 'all'>;
  title: string;
  metric: string;
  summary: string;
  jumpTarget: ReleaseJumpTarget;
}

interface ReleaseNotesData {
  version: string;
  codename: string;
  releasedLabel: string;
  summary: string;
  highlights: ReleaseHighlight[];
  roadmap?: { version: string; title: string; goal: string }[];
  roadmapCompleted?: boolean;
}

const RELEASE_DATA = releaseNotesJson as ReleaseNotesData;

const FILTER_TABS: Array<{ id: ReleaseCategory; label: string }> = [
  { id: 'all', label: 'All Updates' },
  { id: 'life', label: 'Life & Stories' },
  { id: 'careers', label: 'Work & Politics' },
  { id: 'upgrades', label: 'Upgrades' },
  { id: 'artwork', label: 'Artwork' },
  { id: 'events', label: 'Events & Perks' },
  { id: 'combat', label: 'Conflict' },
];

const CATEGORY_LABELS: Record<Exclude<ReleaseCategory, 'all'>, string> = {
  life: 'Life & Stories',
  combat: 'Conflict',
  careers: 'Work & Politics',
  upgrades: 'Progression Upgrades',
  artwork: 'Family Archive',
  events: 'Events & Commendations',
};

const SCHEMATIC_GALLERY: Array<{
  key: HoloSchematicKey;
  title: string;
  caption: string;
}> = [
  {
    key: 'senate_rotunda',
    title: 'Senate Rotunda',
    caption: 'Diplomatic Chambers & Civic Law',
  },
  {
    key: 'droid_workshop',
    title: 'Droidsmith Bay',
    caption: 'Heuristic Cores & Cybernetics',
  },
  {
    key: 'sabacc_lounge',
    title: 'Sabacc Lounge',
    caption: 'High-Stakes Cantina Tables',
  },
  {
    key: 'bounty_safehouse',
    title: 'Bounty Safehouse',
    caption: 'Outer Rim Armory & Contracts',
  },
];

interface ReleaseBriefingModalProps {
  open: boolean;
  onClose: () => void;
  onJumpToTab?: (tab: ReleaseJumpTarget) => void;
  jumpLockReason?: (tab: ReleaseJumpTarget) => string|null;
}

export const ReleaseBriefingModal: React.FC<ReleaseBriefingModalProps> = ({
  open,
  onClose,
  onJumpToTab,
  jumpLockReason,
}) => {
  const [activeCategory, setActiveCategory] = useState<ReleaseCategory>('all');
  const [showOlder, setShowOlder] = useState(false);
  const [heroImgFailed, setHeroImgFailed] = useState(false);
  const [shipyardImgFailed, setShipyardImgFailed] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  const filteredHighlights = useMemo(() => {
    if (activeCategory === 'all') return RELEASE_DATA.highlights;
    return RELEASE_DATA.highlights.filter((item) => item.category === activeCategory);
  }, [activeCategory]);

  useEffect(()=>{if(open)setShowOlder(false);},[open]);
  const visibleHighlights=visibleReleaseHighlights(filteredHighlights,showOlder);
  if (!open) return null;

  const showArtworkShowcase = activeCategory === 'all' || activeCategory === 'artwork';

  return (
    <div
      data-testid="release-briefing-modal"
      role="dialog"
      aria-modal="true"
      aria-label={`Version ${RELEASE_DATA.version} Release Briefing`}
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/80 backdrop-blur-sm p-0 sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="datapad-sheet-card w-full sm:max-w-3xl max-h-[92dvh] flex flex-col rounded-t-3xl sm:rounded-2xl border border-white/[0.14] bg-[#0B0F16] text-[#ECEFF4] overflow-hidden shadow-2xl pb-safe-bottom">
        <SheetGrabHandle className="bg-[#0E1624]" onDismiss={onClose} />
        {/* Hero Art Header with Measured Dark Contrast Scrim */}
        <div className="relative shrink-0 h-44 sm:h-52 w-full overflow-hidden border-b border-white/[0.1] bg-[#0E1624]">
          {!heroImgFailed ? (
            <img
              src="./art/starlight.webp"
              alt="Couriers above a port at dawn"
              referrerPolicy="no-referrer"
              onError={() => setHeroImgFailed(true)}
              className="h-full w-full object-cover"
            />
          ) : (
            <div className="h-full w-full bg-gradient-to-br from-[#12263A] via-[#0E1624] to-[#090D14]" />
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-[#0B0F16] via-[#0B0F16]/65 to-black/25" />

          <button
            type="button"
            data-testid="release-briefing-close-btn"
            onClick={() => {
              playDatapadTone('nav');
              onClose();
            }}
            aria-label="Close Release Briefing"
            className="absolute top-3 right-3 min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-xl border border-white/[0.18] bg-[#0B0F16]/80 text-[#ECEFF4] hover:border-[#D98A2B] transition-colors"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>

          <div className="absolute bottom-3.5 left-4 right-16 space-y-1">
            <div className="font-mono-tabular text-xs text-[#D98A2B] flex flex-wrap items-center gap-x-2 gap-y-0.5">
              <span>Version {RELEASE_DATA.version}</span>
              <span aria-hidden="true">·</span>
              <span className="text-[#CBD5E1]">{RELEASE_DATA.codename}</span>
            </div>
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#ECEFF4] leading-tight [text-wrap:balance]">
              Galactic Chronicle {RELEASE_DATA.version} Expansion
            </h2>
          </div>
        </div>

        {/* Category Filter Tabs (Functional Segmented Buttons) */}
        <div className="shrink-0 px-4 py-3 border-b border-white/[0.08] bg-[#0E131C] overflow-x-auto">
          <div className="flex items-center gap-1.5 min-w-max">
            {FILTER_TABS.map((tab) => {
              const isActive = activeCategory === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  data-testid={`release-filter-${tab.id}`}
                  onClick={() => {
                    playDatapadTone('nav');
                    setActiveCategory(tab.id);
                    setShowOlder(false);
                  }}
                  className={`min-h-[44px] px-3.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                    isActive
                      ? 'bg-[#D98A2B] text-[#090B0E]'
                      : 'bg-[#151C28] text-[#96A3B3] hover:text-[#ECEFF4]'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 min-h-0 overflow-y-auto overscroll-y-contain touch-pan-y px-4 sm:px-6 py-4 space-y-6">
          <p className="text-sm text-[#96A3B3] leading-relaxed">{RELEASE_DATA.summary}</p>

          {activeCategory === 'all' && RELEASE_DATA.roadmap && (
            <details data-testid="release-roadmap" className="rounded-xl border border-white/15 bg-[#102337] px-4">
              <summary className="cursor-pointer py-3 text-sm font-bold text-[#9ce3d6]">{RELEASE_DATA.roadmapCompleted ? 'Completed · Road to 10.0' : 'What’s next · Development roadmap'}</summary>
              <p className="text-xs text-slate-300">{RELEASE_DATA.roadmapCompleted ? 'The five milestones were developed in sequence and are included in this single release.' : 'Proposed future releases. Scope and order can change after testing.'}</p>
              <ol className="py-3 space-y-3">
                {RELEASE_DATA.roadmap.map(item => <li key={item.version}>
                  <strong className="text-sm text-[#ffcf87]">{item.version} · {item.title}</strong>
                  <p className="text-sm text-slate-200">{item.goal}</p>
                </li>)}
              </ol>
            </details>
          )}

          {/* Bundled Artwork & Holographic Schematics Showcase */}
          {showArtworkShowcase && (
            <section className="space-y-3">
              <div className="flex items-baseline justify-between gap-2">
                <h3 className="font-display text-base font-bold text-[#ECEFF4]">
                  Scenes from Starlight
                </h3>
                <span className="font-mono-tabular text-xs text-[#64748B]">Offline-Ready</span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <figure className="rounded-xl border border-white/[0.1] bg-[#111722] overflow-hidden">
                  <div className="relative aspect-video w-full bg-[#0E1624]">
                    {!shipyardImgFailed ? (
                      <img
                        src={deckArt('quarters')}
                        alt="Amber light in a private cabin"
                        referrerPolicy="no-referrer"
                        onError={() => setShipyardImgFailed(true)}
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <div className="h-full w-full bg-gradient-to-br from-[#12263A] to-[#090D14]" />
                    )}
                    <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/25 to-transparent" />
                    <figcaption className="absolute bottom-2.5 left-3 right-3">
                      <div className="text-xs font-bold text-white">Captain’s quarters</div>
                      <div className="text-[11px] text-[#CBD5E1]">
                        Six rooms · Three lighting presets
                      </div>
                    </figcaption>
                  </div>
                </figure>

                <figure className="rounded-xl border border-white/[0.1] bg-[#111722] overflow-hidden">
                  <div className="relative aspect-video w-full bg-[#0E1624]">
                    {!heroImgFailed ? (
                      <img
                        src={worldArt(4)}
                        alt="Ruins beside a forest pool"
                        referrerPolicy="no-referrer"
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <div className="h-full w-full bg-gradient-to-br from-[#1B2234] to-[#090D14]" />
                    )}
                    <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/25 to-transparent" />
                    <figcaption className="absolute bottom-2.5 left-3 right-3">
                      <div className="text-xs font-bold text-white">Beyond the cities</div>
                      <div className="text-[11px] text-[#CBD5E1]">
                        Districts · Landmarks · Expeditions
                      </div>
                    </figcaption>
                  </div>
                </figure>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                {SCHEMATIC_GALLERY.map((item) => (
                  <div
                    key={item.key}
                    className="rounded-xl border border-[var(--dp-border)] bg-[var(--dp-surface)] overflow-hidden"
                  >
                    <div className="aspect-video w-full overflow-hidden border-b border-[var(--dp-border)]">
                      <HoloSceneSchematic schematic={item.key} />
                    </div>
                    <div className="px-2.5 py-2">
                      <div className="text-xs font-semibold text-[var(--dp-ink)] truncate">
                        {item.title}
                      </div>
                      <div className="text-[10px] text-[var(--dp-ink-muted)] truncate">{item.caption}</div>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* Hairline-Separated Feature Highlights */}
          <section className="divide-y divide-white/[0.08] border-t border-white/[0.08]">
            {visibleHighlights.map((item) => (
              <div
                key={item.id}
                data-testid="release-highlight"
                data-highlight-id={item.id}
                className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="space-y-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-x-2 text-xs text-[#96A3B3]">
                    <span className="text-[#6BA8D9] font-medium">
                      {CATEGORY_LABELS[item.category]}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono-tabular text-[#D98A2B] font-semibold">
                      {item.metric}
                    </span>
                  </div>
                  <h4 className="text-sm sm:text-base font-bold text-[#ECEFF4]">{item.title}</h4>
                  <p className="text-xs sm:text-sm text-[#96A3B3] leading-relaxed">
                    {item.summary}
                  </p>
                </div>

                {onJumpToTab && jumpLockReason?.(item.jumpTarget) && (
                  <p className="text-[11px] text-[#CBD5E1] max-w-[180px]">
                    {jumpLockReason(item.jumpTarget)}
                  </p>
                )}
                {onJumpToTab && !jumpLockReason?.(item.jumpTarget) && (
                  <button
                    type="button"
                    data-testid={'release-explore-'+item.id}
                    onClick={() => {
                      playDatapadTone('confirm');
                      onJumpToTab(item.jumpTarget);
                    }}
                    className="min-h-[44px] px-4 rounded-lg border border-white/[0.14] bg-[#141C29] text-xs font-semibold text-[#ECEFF4] hover:border-[#D98A2B] inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0"
                  >
                    <span>Explore</span>
                    <ArrowRight className="w-3.5 h-3.5 text-[#D98A2B]" aria-hidden="true" />
                  </button>
                )}
              </div>
            ))}
            {visibleHighlights.length < filteredHighlights.length && (
              <div className="py-3 flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs text-[#CBD5E1]" aria-live="polite">
                  Showing {visibleHighlights.length} of {filteredHighlights.length} highlights.
                </p>
                <button type="button" data-testid="release-show-older" onClick={()=>setShowOlder(true)} className="min-h-[44px] px-4 rounded-lg border border-white/20 text-sm font-semibold text-white">
                  Show all {filteredHighlights.length} highlights
                </button>
              </div>
            )}
          </section>
        </div>

        {/* Footer Action Bar */}
        <div className="shrink-0 px-4 sm:px-6 py-3 border-t border-white/[0.08] bg-[#0E131C] flex items-center justify-between gap-3">
          <div className="font-mono-tabular text-xs text-[#64748B]">
            Galactic Chronicle v{RELEASE_DATA.version} · Saves auto-migrated
          </div>
          <button
            type="button"
            onClick={() => {
              playDatapadTone('confirm');
              onClose();
            }}
            className="min-h-[44px] px-5 rounded-lg bg-[#D98A2B] text-[#090B0E] text-xs sm:text-sm font-bold hover:bg-[#E59B3E] whitespace-nowrap shrink-0"
          >
            Continue
          </button>
        </div>
      </div>
    </div>
  );
};
