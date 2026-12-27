import { lazy, Suspense, useState } from 'react';
import { landscape } from '../../engine/reimagined';
import { Starhaven } from '../Starhaven';
import { GhostSignal } from '../GhostSignal';
import { Redline } from '../Redline';
import { playerPortrait } from '../../engine/starlight';
import { LastLight } from '../LastLight';
import { Butterfly } from '../Butterfly';
import { ChallengeStart } from '../WorldSetup';
import {
  ArrowLeft,
  ArrowRight,
  Calendar,
  Compass,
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
  | 'onStartNew'
  | 'onContinue'
  | 'viewMode'
  | 'setViewMode'
  | 'setSlotsOpen'
  | 'setReleaseNotesOpen'
  | 'setHallOfFameEntries'
  | 'setHallOfFameOpen'
  | 'setGuideOpen'
  | 'setScenariosOpen'
  | 'setScenariosInitialTab'
  | 'activeSlotId'
  | 'saveSlots'
  | 'populatedSlotCount'
  | 'lightbox'
  | 'eraGalleryItems'
  | 'selectedEra'
  | 'browseEra'
  | 'handleQuickRandomStart'
  | 'handleQuickAdultStart'
  | 'focus'
  | 'savedWorld'
  | 'savedEra'
>;

const Practice = lazy(() => import('../minigames/Practice'));

export function LandingView({ panel }: { panel: Props }) {
  const {
    catalog,
    savedState,
    onStartNew,
    onContinue,
    viewMode,
    setViewMode,
    setSlotsOpen,
    setReleaseNotesOpen,
    setHallOfFameEntries,
    setHallOfFameOpen,
    setGuideOpen,
    setScenariosOpen,
    setScenariosInitialTab,
    activeSlotId,
    saveSlots,
    populatedSlotCount,
    lightbox,
    eraGalleryItems,
    selectedEra,
    browseEra,
    handleQuickRandomStart,
    handleQuickAdultStart,
    focus,
    savedWorld,
    savedEra,
  } = panel;
  const [practice, setPractice] = useState(false);

  return (
    <>
      {viewMode === 'landing' && (
        <main className="relative z-10 mx-auto flex w-full max-w-6xl flex-1 flex-col justify-center px-4 py-8 sm:px-6 lg:py-12">
          <div className="fd-menu">
            {/* Left Primary Launch Column */}
            <div className="wf-welcome">
              <div className="fd-launch">
              <div className="space-y-3.5">
                <div
                  data-testid="title-version-eyebrow"
                  className="font-mono-tabular text-xs font-medium text-[#E2A138] tracking-[0.14em] uppercase"
                >
                   {catalog.eras.length} ERAS · {TOTAL_CHARTED_WORLDS}+ WORLDS · v{APP_VERSION} {releaseNotesJson.codename}
                </div>
                <h1 className="font-display text-5xl sm:text-7xl font-extrabold uppercase tracking-[0.015em] text-[#F4F7FB] leading-[0.96] [text-wrap:balance] drop-shadow-[0_4px_24px_rgba(0,0,0,0.65)]">
                  Galactic <span>Chronicle</span>
                </h1>
                <p className="max-w-xl text-sm sm:text-base text-[#BAC7D6] leading-relaxed">
                  {savedState ? 'Continue your story or start a new life.' : 'From the Jedi Order to the Outer Rim. Choose your era and shape a family across generations.'}
                </p>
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
                      {...playerPortrait(savedState)}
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

              {/* Primary Launch Buttons */}
              <div className="wf-launch grid grid-cols-2 gap-2">
                <button
                  type="button"
                  data-testid="title-new-life-btn"
                  onClick={() => {
                    playDatapadTone('confirm');
                    setViewMode('step1');
                  }}
                  className={`min-h-[52px] px-4 rounded-lg text-sm font-bold inline-flex items-center justify-center gap-2 whitespace-nowrap ${
                    savedState ? 'aaa-cta-secondary' : 'aaa-cta-primary'
                  }`}
                >
                  <span>New life</span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </button>

                <button
                  type="button"
                  data-testid="title-weekly-seed-btn"
                  onClick={() => {
                    playDatapadTone('nav');
                    setScenariosInitialTab('weekly');
                    setScenariosOpen(true);
                  }}
                  className="aaa-cta-secondary min-h-[52px] px-4 rounded-lg text-sm font-semibold inline-flex items-center justify-center gap-2 whitespace-nowrap border-[#6BA8D9]/45"
                >
                  <Calendar className="w-4 h-4 text-[#7DD3FC]" aria-hidden="true" />
                  <span>Weekly challenge</span>
                </button>

                <button
                  type="button"
                  data-testid="title-scenarios-btn"
                  onClick={() => {
                    playDatapadTone('nav');
                    setScenariosInitialTab('scenarios');
                    setScenariosOpen(true);
                  }}
                  className="aaa-cta-secondary min-h-[52px] px-4 rounded-lg text-sm font-semibold inline-flex items-center justify-center gap-2 whitespace-nowrap"
                >
                  <Compass className="w-4 h-4 text-[#6BA8D9]" aria-hidden="true" />
                  <span>Scenarios</span>
                </button>

                <button
                  type="button"
                  data-testid="title-quick-start-btn"
                  onClick={handleQuickRandomStart}
                  className="aaa-cta-secondary min-h-[52px] px-4 rounded-lg text-sm font-semibold inline-flex items-center justify-center gap-2 whitespace-nowrap"
                >
                  <Zap className="w-4 h-4 text-[#E2A138]" aria-hidden="true" />
                  <span>Random · Age 0</span>
                </button>
              </div>

              <button
                type="button"
                data-testid="title-adult-start-btn"
                onClick={handleQuickAdultStart}
                className="aaa-cta-secondary flex w-full items-center justify-between gap-2 rounded-lg px-4 min-h-[48px] text-sm font-semibold border-[#E2A138]/40"
              >
                <span className="inline-flex items-center gap-2">
                  <Zap className="w-4 h-4 text-[#E2A138]" aria-hidden="true" />
                  <span>Quick start · Age 18</span>
                </span>
                <span className="inline-flex items-center gap-1.5 text-xs text-[#F4D18C]">
                  Careers &amp; travel ready <ArrowRight size={16} />
                </span>
              </button>

              </div>
              <div className="fd-stories">
              <h2 className="fd-heading">Stories &amp; challenges</h2>
              {savedState && <Butterfly life={savedState} />}
              <LastLight />
              <button type="button" className="aaa-cta-secondary flex w-full items-center justify-between gap-2 rounded-lg px-4 min-h-[48px] text-sm font-semibold"
                data-testid="open-arcade" onClick={() => setPractice(true)}>
                <span>Practice arcade</span>
                <span className="inline-flex items-center gap-2 text-xs text-sky-200">29 games <ArrowRight size={16} /></span>
              </button>
              {practice && <Suspense fallback={<p role="status">Opening arcade…</p>}>
                <Practice close={() => setPractice(false)} />
              </Suspense>}

              <section aria-label="Featured adventures" className="sh-featured">
              <Starhaven full={populatedSlotCount === saveSlots.length}
                startCareer={() => onStartNew({name:'Sera Tann',stationStart:true,eraId:'clone_wars',startingYear:-22,
                  startingAge:20,speciesId:'human',homeworld:'Corellia',forceSensitive:false,factionId:'independent_civilian'})}/>
              <GhostSignal full={populatedSlotCount === saveSlots.length}
                startCareer={() => onStartNew({name:'Vega Orin',signalStart:true,eraId:'clone_wars',startingYear:-22,
                  startingAge:18,speciesId:'human',homeworld:'Taris',forceSensitive:false,factionId:'independent_civilian'})}/>
              <Redline full={populatedSlotCount === saveSlots.length}
                startCareer={() => onStartNew({name:'Kira Vale',redlineStart:true,eraId:'clone_wars',startingYear:-22,
                  startingAge:18,speciesId:'human',homeworld:'Taris',forceSensitive:false,factionId:'independent_civilian'})}/>
              </section>
              <div className="gp-stories">
              <button type="button" data-testid="beacon-start" disabled={populatedSlotCount===saveSlots.length}
                className="bl-start gp-poster" style={{gridColumn:'1 / -1', backgroundImage:"linear-gradient(0deg,#040a14f5,#07152822),url(./art/orbit.webp)"}}
                onClick={()=>onStartNew({name:'Ari Venn',beaconStart:true,eraId:'clone_wars',startingYear:-22,
                  startingAge:28,speciesId:'human',homeworld:'Ryloth',forceSensitive:false,factionId:'galactic_republic'})}>
                <span>Fleet command · 22 BBY</span>
                <strong>The Ninth Beacon</strong>
                <span>{populatedSlotCount===saveSlots.length?'Save slots full':'Rescue 36 civilians · Start in empty slot →'}</span>
              </button>
              <button type="button" data-testid="refugee-start" disabled={populatedSlotCount===saveSlots.length}
                className="bl-start gp-poster" style={{backgroundImage:"linear-gradient(0deg, #060e1bee, #060e1b00 95%), url(./art/pulse-last-seat.webp)"}}
                onClick={()=>onStartNew({name:'Tavi Oran',refugeeStart:true,eraId:'late_republic',startingYear:-49,
                  startingAge:21,speciesId:'human',homeworld:'Ryloth',forceSensitive:false,factionId:'independent_civilian'})}>
                <span>Ryloth · 49 BBY</span>
                <strong>The Last Seat</strong>
                <span>{populatedSlotCount===saveSlots.length?'Save slots full':'Start in empty slot →'}</span>
              </button>
              <button type="button" data-testid="bacta-start" disabled={populatedSlotCount===saveSlots.length}
                className="bl-start gp-poster" onClick={()=>onStartNew({name:'Ren Talla',bactaStart:true,eraId:'clone_wars',
                  startingYear:-22,startingAge:21,speciesId:'human',homeworld:'Corellia',forceSensitive:false,
                  factionId:'independent_civilian'})}>
                <span>Clone Wars · 22 BBY</span>
                <strong>The Bacta Line</strong>
                <span>{populatedSlotCount===saveSlots.length?'Save slots full':'Start in empty slot →'}</span>
              </button>
              </div>
              <ChallengeStart catalog={catalog} start={onStartNew} hasSave={!!savedState} />

              {/* Clean Mobile Utility Strip */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1 md:hidden">
                <button
                  type="button"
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
              <h2 className="fd-heading">Explore the eras</h2>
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
            </div>
          </div>
        </main>
      )}
    </>
  );
}
