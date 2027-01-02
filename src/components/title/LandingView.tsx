import { lazy, Suspense, useState } from 'react';
import { ArtGallery } from './ArtGallery';
import { StarboundMark } from '../StarboundMark';
import { landscape } from '../../engine/reimagined';
import { getJobById } from '../../engine/catalogIndex';
import { playerPortrait } from '../../engine/starlight';
import { Butterfly } from '../Butterfly';
import {
  ArrowLeft,
  ArrowRight,
  Compass,
  Crown,
  FolderOpen,
  HelpCircle,
  Play,
  Trophy,
  Zap,
} from 'lucide-react';
import { TOTAL_CHARTED_WORLDS, TOTAL_PLAYABLE_EVENTS, TOTAL_PLAYABLE_JOBS } from '../../engine/catalog';
import { formatGalacticYear, loadHallOfFame } from '../../engine/engine';
import { getEraPacingGuidance } from '../../engine/simulation/eraPacing';
import { playDatapadTone } from '../../engine/sound';
import { CharacterAvatar } from '../CharacterAvatar';
import { EraBackdropImage } from '../DatapadEmblem';
import { LightboxCueBadge } from '../ImageLightbox';
import { APP_VERSION } from '../../engine/appUpdater';
import releaseNotesJson from '../../data/release_notes.json';
import type { useTitleScreen } from './useTitleScreen';

type Props = Pick<ReturnType<typeof useTitleScreen>,
  | 'catalog'
  | 'savedState'
  | 'launchChooserOpen'
  | 'onContinue'
  | 'viewMode'
  | 'setViewMode'
  | 'setSlotsOpen'
  | 'setReleaseNotesOpen'
  | 'setHallOfFameEntries'
  | 'setHallOfFameOpen'
  | 'setGuideOpen'
  | 'activeSlotId'
  | 'populatedSlotCount'
  | 'lightbox'
  | 'eraGalleryItems'
  | 'selectedEra'
  | 'browseEra'
  | 'handleQuickRandomStart'
  | 'handleQuickAdultStart'
  | 'handleLaunchScenario'
  | 'onStartNew'
  | 'focus'
  | 'savedWorld'
  | 'savedEra'
>;

const Practice = lazy(() => import('../minigames/Practice'));
const ScenariosModal = lazy(() =>
  import('../ScenariosModal').then((m) => ({ default: m.ScenariosModal }))
);

export function LandingView({ panel }: { panel: Props }) {
  const {
    catalog,
    savedState,
    launchChooserOpen,
    onContinue,
    viewMode,
    setViewMode,
    setSlotsOpen,
    setReleaseNotesOpen,
    setHallOfFameEntries,
    setHallOfFameOpen,
    setGuideOpen,
    activeSlotId,
    populatedSlotCount,
    lightbox,
    eraGalleryItems,
    selectedEra,
    browseEra,
    handleQuickRandomStart,
    handleQuickAdultStart,
    handleLaunchScenario,onStartNew,
    focus,
    savedWorld,
    savedEra,
  } = panel;
  const [practice, setPractice] = useState(false);
  const [scenariosOpen, setScenariosOpen] = useState(false);
  const [rulerFirst,setRulerFirst]=useState(false);
  const jump = (id: string) => {
    const target = document.getElementById(id);
    target?.focus({preventScroll: true});
    target?.scrollIntoView({block: 'start'});
  };

  return (
    <>
      {viewMode === 'landing' && (
        <main className="relative z-10 mx-auto flex w-full max-w-6xl flex-1 flex-col justify-center px-4 py-8 sm:px-6 lg:py-12">
          <div className="fd-menu">
            {/* Left Primary Launch Column */}
            <div className="wf-welcome">
              <div className="fd-launch" id="launch" tabIndex={-1}>
              <div className="sb-masthead">
                <div data-testid="title-version-eyebrow">
                  {catalog.eras.length} eras <i /> {TOTAL_CHARTED_WORLDS} worlds <i /> {releaseNotesJson.codename} · {APP_VERSION}
                </div>
                <h1><span className="sr-only">Galactic Chronicle</span><StarboundMark /></h1>
              </div>

              {/* Active Save Resume Card */}
              {savedState && (
                <section
                  data-testid="title-continue-card"
                  className="ri-resume"
                  style={{ backgroundImage: 'linear-gradient(95deg,#07111cf7 5%,#07111cb0 76%,#07111c88),url("' + landscape(savedWorld) + '")' }}
                >
                  <div className="flex items-center gap-3.5 min-w-0">
                    <CharacterAvatar
                      {...playerPortrait(savedState,savedState.age,getJobById(catalog,savedState.currentJobId,savedState))}
                      size="md"
                    />
                    <div className="min-w-0 space-y-0.5">
                      <div className="font-mono-tabular text-[11px] text-[#E2A138] tracking-[0.08em]">
                        {savedWorld?.name ?? savedState.homeworld} · {activeSlotId.replace('_', ' ').toUpperCase()}
                      </div>
                      <div className="font-display text-2xl font-bold tracking-wide text-[#F4F7FB] truncate">
                        {savedState.name}
                      </div>
                      <div className="font-mono-tabular text-xs text-[#A3B2C5] truncate">
                        Age {savedState.age} · {savedEra?.name ?? savedState.eraId} ·{' '}
                        {formatGalacticYear(savedState.currentYear)} ·{' '}
                        {savedState.credits.toLocaleString()} cr
                      </div>
                    </div>
                  </div>
                  {focus && (
                    <button type="button" data-testid="resume-priority" className="ri-resume-focus"
                      onClick={() => onContinue(undefined, true)}>
                      <span><small>Resume · {focus.detail}</small><strong>{focus.title}</strong></span>
                      <ArrowRight size={20} aria-hidden />
                    </button>
                  )}
                  <button
                    type="button"
                    data-testid="title-continue-btn"
                    onClick={() => {
                      playDatapadTone('confirm');
                      onContinue();
                    }}
                    className="aaa-cta-primary min-h-[48px] px-5 rounded-lg text-sm font-bold inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0"
                  >
                    <Play className="w-4 h-4 fill-current" aria-hidden="true" />
                    <span>Continue Life</span>
                  </button>
                </section>
              )}

              <div className="sb-start">
                <button type="button" data-testid="title-new-life-btn" data-primary={!savedState}
                  onClick={() => { playDatapadTone('confirm'); setViewMode('step1'); }}>
                  <span>New life</span><ArrowRight size={21} />
                </button>
                <div className="sb-pair">
                  <button type="button" data-testid="title-quick-start-btn" onClick={handleQuickRandomStart}>
                    <Compass size={17} /> Random birth
                  </button>
                  <button type="button" data-testid="title-adult-start-btn" onClick={handleQuickAdultStart}>
                    <Zap size={17} /> Start at 18
                  </button>
                </div>
                <button
                  type="button"
                  data-testid="open-scenarios-btn"
                  onClick={() => {
                    playDatapadTone('nav');
                    setRulerFirst(false);setScenariosOpen(true);
                  }}
                  className="w-full min-h-[46px] rounded-xl border border-[#E0A43E]/45 bg-[#121A28] hover:border-[#FCD34D] hover:bg-[#192334] px-4 text-xs sm:text-sm font-semibold text-[#FDE68A] inline-flex items-center justify-between gap-2 transition-colors"
                >
                  <span className="inline-flex items-center gap-2">
                    <Compass className="w-4 h-4 text-[#E2A138]" aria-hidden="true" />
                    <span>Optional scenarios & seeded lives</span>
                  </span>
                  <span className="font-mono-tabular text-[11px] text-[#CBD5E1]">6 journeys · 2 ruler starts · more</span>
                </button>
                <button type="button" data-testid="open-ruler-mode-btn" onClick={()=>{playDatapadTone('nav');setRulerFirst(true);setScenariosOpen(true);}} className="w-full min-h-[46px] rounded-xl border border-[#41617A] bg-[#101B29] px-4 text-xs sm:text-sm font-semibold text-[#93D5FF] inline-flex flex-wrap items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-2"><Crown className="w-4 h-4" aria-hidden="true"/>Optional Sovereign Mode</span><span className="text-[11px] text-[#CBD5E1]">Choose a polity · 3 situations</span>
                </button>
              </div>
              <nav className="sb-index" aria-label="Start options">
                <button type="button" onClick={() => jump('eras')}>Eras</button>
                <button type="button" onClick={() => {setRulerFirst(false);setScenariosOpen(true);}}>Scenarios</button>
                <button type="button" data-testid="open-arcade" onClick={() => setPractice(true)}>Arcade</button>
                {lightbox && <button type="button" data-testid="jump-gallery" onClick={() => jump('gallery')}>Gallery</button>}
                <button type="button" data-testid="title-save-slots-nav" onClick={() => setSlotsOpen(true)}>Saves</button>
              </nav>

              {savedState && <Butterfly life={savedState} />}
              {practice && <Suspense fallback={<p role="status">Opening arcade…</p>}>
                <Practice close={() => setPractice(false)} />
              </Suspense>}
              {scenariosOpen && (
                <Suspense fallback={<p role="status">Loading scenarios…</p>}>
                  <ScenariosModal
                    open={scenariosOpen}
                    suspended={launchChooserOpen}
                    rulerFirst={rulerFirst}
                    catalog={catalog}
                    onLaunchScenario={(id) => {
                      handleLaunchScenario(id);
                    }}
                    onLaunchReplay={onStartNew}
                    onClose={() => setScenariosOpen(false)}
                  />
                </Suspense>
              )}

              {/* Clean Mobile Utility Strip */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1 md:hidden">
                <button
                  type="button"
                  data-testid="title-save-slots-btn"
                  onClick={() => {
                    playDatapadTone('nav');
                    setSlotsOpen(true);
                  }}
                  className="min-h-[44px] rounded-md border border-white/[0.1] bg-[#11151B] px-2 text-xs font-semibold text-[#CBD5E1] inline-flex items-center justify-center gap-1.5 whitespace-nowrap"
                >
                  <FolderOpen className="w-3.5 h-3.5 text-[#96A3B3]" aria-hidden="true" />
                  <span>Slots ({populatedSlotCount})</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    playDatapadTone('nav');
                    setHallOfFameEntries(loadHallOfFame());
                    setHallOfFameOpen(true);
                  }}
                  className="min-h-[44px] rounded-md border border-white/[0.1] bg-[#11151B] px-2 text-xs font-semibold text-[#CBD5E1] inline-flex items-center justify-center gap-1.5 whitespace-nowrap"
                >
                  <Trophy className="w-3.5 h-3.5 text-[#D98A2B]" aria-hidden="true" />
                  <span>Legacy</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    playDatapadTone('nav');
                    setGuideOpen(true);
                  }}
                  className="min-h-[44px] rounded-md border border-white/[0.1] bg-[#11151B] px-2 text-xs font-semibold text-[#CBD5E1] inline-flex items-center justify-center gap-1.5 whitespace-nowrap"
                >
                  <HelpCircle className="w-3.5 h-3.5 text-[#6BA8D9]" aria-hidden="true" />
                  <span>Guide</span>
                </button>
                <button
                  type="button"
                  data-testid="title-release-notes-mobile-btn"
                  onClick={() => {
                    playDatapadTone('nav');
                    setReleaseNotesOpen(true);
                  }}
                  className="min-h-[44px] rounded-md border border-[#D98A2B]/45 bg-[#11151B] px-2 text-xs font-semibold text-[#F4D18C] inline-flex items-center justify-center gap-1.5 font-mono-tabular whitespace-nowrap"
                >
                  <span>v{APP_VERSION} Notes</span>
                </button>
              </div>
              </div>

            </div>
            {/* Right Tactical Era Dossier (Desktop + Compact Mobile Summary) */}
            <div className="gc-era-feature">
              <h2 tabIndex={-1} id="eras" className="fd-heading">Explore the eras</h2>
              <div className="aaa-cinema-card aaa-cinema-frame rounded-xl overflow-hidden">
                <div className="relative h-44 w-full">
                  <EraBackdropImage
                    src={selectedEra.bannerImage}
                    alt={selectedEra.name}
                    title={selectedEra.name}
                    className="h-full w-full"
                  />
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 aaa-plate-scrim-vertical"
                  />
                  {lightbox && (
                    <button
                      type="button"
                      onClick={() => {
                        const eraIdx = Math.max(
                          0,
                          catalog.eras.findIndex((e) => e.id === selectedEra.id)
                        );
                        lightbox.openLightbox(eraGalleryItems, eraIdx);
                      }}
                      aria-label={`Enlarge era artwork: ${selectedEra.name}`}
                      data-testid="title-era-inspect-btn"
                      className="group absolute inset-0 z-10 cursor-zoom-in focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#E0A43E]"
                    >
                      <LightboxCueBadge position="top-right" />
                    </button>
                  )}
                  <div className="pointer-events-none relative z-20 -mt-40 h-40 flex items-end px-4 pb-3">
                    <div>
                      <div className="font-mono-tabular text-[10px] text-[#D98A2B]">
                        FEATURED ERA · {formatGalacticYear(selectedEra.startYear)}
                      </div>
                      <div className="font-display text-2xl font-bold text-[#ECEFF4]">
                        {selectedEra.name}
                      </div>
                    </div>
                  </div>
                </div>
                <div className="p-4 space-y-3">
                  <div className="gc-eras">
                    <button type="button" aria-label="Previous era" onClick={()=>browseEra(-1)}><ArrowLeft size={17}/></button>
                    <button type="button" data-testid="choose-featured-era" onClick={()=>{playDatapadTone('confirm');setViewMode('step1')}}>Start in this era</button>
                    <button type="button" aria-label="Next era" onClick={()=>browseEra(1)}><ArrowRight size={17}/></button>
                  </div>
                  <p className="text-xs text-[#96A3B3] leading-relaxed">{selectedEra.summary}</p>
                  {(() => {
                    const pacing = getEraPacingGuidance(selectedEra);
                    if (!pacing.badgeText) return null;
                    return (
                      <div
                        data-testid="era-pacing-hint"
                        className={`text-[11px] font-medium leading-snug border-l-2 pl-2.5 ${
                          pacing.isShortEra
                            ? 'border-[#D98A2B] text-[#F4D18C]'
                            : 'border-[#6BA8D9]/70 text-[#96A3B3]'
                        }`}
                      >
                        {pacing.badgeText}
                      </div>
                    );
                  })()}
                  <div className="grid grid-cols-3 gap-2 border-t border-white/[0.08] pt-3 font-mono-tabular">
                    <div>
                      <div className="text-[10px] text-[#64748B]">CAREERS</div>
                      <div className="text-base font-bold text-[#ECEFF4]">
                        {TOTAL_PLAYABLE_JOBS}+
                      </div>
                    </div>
                    <div>
                      <div className="text-[10px] text-[#64748B]">EVENTS</div>
                      <div className="text-base font-bold text-[#ECEFF4]">
                        {TOTAL_PLAYABLE_EVENTS}+
                      </div>
                    </div>
                    <div>
                      <div className="text-[10px] text-[#64748B]">WORLDS</div>
                      <div className="text-base font-bold text-[#ECEFF4]">
                        {TOTAL_CHARTED_WORLDS}+
                      </div>
                    </div>
                  </div>
                </div>
              </div>
              <ArtGallery catalog={catalog}/>
            </div>
          </div>
        </main>
      )}
    </>
  );
}
