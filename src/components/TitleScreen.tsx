import { OpeningSky } from './OpeningSky';
import { ArrowLeft, ArrowRight, Check, Pause, Play, Shuffle } from 'lucide-react';
import React from 'react';
import { Suspense } from 'react';
import { loadHallOfFame } from '../engine/engine';
import { playDatapadTone } from '../engine/sound';
import { DatapadEmblem } from './DatapadEmblem';
import { APP_VERSION } from '../engine/appUpdater';
import { MusicPlayerControl } from './MusicPlayerControl';
import { PWAInstallButton } from './PWAInstall';
import {
  ChallengesAndFeatsModal,
  HallOfFameModal,
  HolocronGuideModal,
  ReleaseBriefingModal,
  STEP_META,
  TITLE_BG_SRC,
  useTitleScreen,
} from './title/useTitleScreen';
import type { TitleScreenProps } from './title/useTitleScreen';
import { LandingView } from './title/LandingView';
import { CreatorPass } from './title/CreatorPass';
import { colorsFor } from '../engine/flightDeck';
import { EraStepView } from './title/EraStepView';
import { IdentityStepView } from './title/IdentityStepView';
import { ReviewStepView } from './title/ReviewStepView';
import { SaveDrawerView } from './title/SaveDrawerView';

export const TitleScreen: React.FC<TitleScreenProps> = (props) => {
  const panel = useTitleScreen(props);
  const {
    catalog,
    savedState,
    viewMode,
    setViewMode,
    setSlotsOpen,
    releaseNotesOpen,
    setReleaseNotesOpen,
    hallOfFameEntries,
    setHallOfFameEntries,
    hallOfFameOpen,
    setHallOfFameOpen,
    guideOpen,
    setGuideOpen,
    scenariosOpen,
    setScenariosOpen,
    scenariosInitialTab,
    paused,
    setPaused,
    bgFailed,
    setBgFailed,
    saveSlots,
    populatedSlotCount,
    handleLaunchScenario,
    handleRandomizeCharacter,
    handleSubmit,
  } = panel;

  return (
    <div
      className="sb-title fd-title relative min-h-[100dvh] w-full overflow-x-clip bg-[#07090D] text-[#EFF3F8] flex flex-col"
      data-testid="title-screen" data-stage={viewMode}
      style={viewMode !== 'landing' ? {'--sb-allegiance': colorsFor(panel.factionId).light} as React.CSSProperties : undefined}
    >
      {/* Full-bleed AAA Tactical Cinema key art backdrop with measured WCAG AA vignette scrim */}
      <div className="fd-panorama pointer-events-none fixed inset-0 z-0 overflow-hidden" aria-hidden="true">
        {!bgFailed && (
          <img
            src={viewMode === 'landing' ? './art/flight/frontier.webp' : panel.selectedEra.bannerImage || TITLE_BG_SRC}
            alt=""
            referrerPolicy="no-referrer"
            onError={() => setBgFailed(true)}
            className="h-full w-full object-cover object-center opacity-50 scale-[1.01]"
          />
        )}
        <div
          className="absolute inset-0"
          style={{
            background:
              'linear-gradient(95deg, rgba(7,9,13,0.92) 0%, rgba(7,9,13,0.74) 48%, rgba(7,9,13,0.52) 100%)',
          }}
        />
        <div className="absolute inset-0 bg-gradient-to-b from-[#07090D]/65 via-transparent to-[#07090D]" />
        {viewMode === 'landing' && <OpeningSky paused={paused} />}
      </div>

      <div className="status-bar-shield" aria-hidden="true" />

      {/* Top Navigation Bar — Clean 3-Zone Contract */}
      <header className="relative z-20 android-top-bar border-b border-white/[0.11] holo-glass-bar">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-2.5 sm:gap-4 px-3.5 sm:px-6">
          <div className="flex items-center gap-2 min-w-0 flex-1 overflow-hidden">
            {viewMode !== 'landing' ? (
              <button
                type="button"
                onClick={() => {
                  playDatapadTone('nav');
                  setViewMode(
                    viewMode === 'step1'
                      ? 'landing'
                      : viewMode === 'step2'
                        ? 'step1'
                        : 'step2'
                  );
                }}
                className="min-h-[38px] px-2.5 inline-flex items-center gap-1.5 rounded-md border border-white/[0.12] bg-[#11151B] text-xs font-semibold text-[#ECEFF4] hover:border-[#D98A2B] whitespace-nowrap shrink-0"
              >
                <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Back</span>
              </button>
            ) : (
              <DatapadEmblem className="w-6 h-6 shrink-0" />
            )}
            <span className="font-display text-base sm:text-xl font-bold tracking-[0.06em] text-[#ECEFF4] truncate">
              {viewMode === 'landing' ? 'STAR WARS' : 'NEW CITIZEN'}
            </span>
          </div>

          <div className="hidden md:flex items-center gap-6 text-xs font-medium text-[#96A3B3]">
            <button
              type="button"
              onClick={() => {
                playDatapadTone('nav');
                setSlotsOpen(true);
              }}
              className="hover:text-[#ECEFF4] transition-colors whitespace-nowrap shrink-0"
            >
              Save Slots ({populatedSlotCount}/{saveSlots.length})
            </button>
            <button
              type="button"
              onClick={() => {
                playDatapadTone('nav');
                setHallOfFameEntries(loadHallOfFame());
                setHallOfFameOpen(true);
              }}
              className="hover:text-[#ECEFF4] transition-colors whitespace-nowrap shrink-0"
            >
              Hall of Fame
            </button>
            <button
              type="button"
              onClick={() => {
                playDatapadTone('nav');
                setGuideOpen(true);
              }}
              className="hover:text-[#ECEFF4] transition-colors whitespace-nowrap shrink-0"
            >
              Field Guide
            </button>
            <button
              type="button"
              data-testid="title-release-notes-btn"
              onClick={() => {
                playDatapadTone('nav');
                setReleaseNotesOpen(true);
              }}
              className="text-[#D98A2B] hover:text-[#F4D18C] transition-colors font-mono-tabular whitespace-nowrap shrink-0"
            >
              What&apos;s New v{APP_VERSION}
            </button>
          </div>

          <div className="flex items-center gap-2 shrink-0">
             {viewMode==='landing' && <button type="button" className="sl-pause" onClick={()=>setPaused(!paused)} aria-label={paused?'Resume flyby':'Pause flyby'}>{paused?<Play size={16}/>:<Pause size={16}/>}</button>}
            {viewMode === 'landing' && (
              <button type="button" className="md:hidden text-xs text-amber-200 min-h-[44px] px-1"
                aria-label="What’s new in Starlanes" onClick={()=>setReleaseNotesOpen(true)}>
                v{APP_VERSION}
              </button>
            )}
            <MusicPlayerControl variant="compact" />
            <div className="hidden sm:block">
              <PWAInstallButton compact />
            </div>
          </div>
        </div>
      </header>

      {/* LANDING VIEW */}
      <LandingView panel={panel} />

      {/* 3-STEP GUIDED CHARACTER CREATOR */}
      {viewMode !== 'landing' && (
        <div className="sb-creator relative z-10 mx-auto w-full flex-1 px-4 pt-5 pb-28 sm:px-6">
          {/* Clean 3-Step Indicator + Quick Randomize */}
          <div className="sb-steps mb-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5 border-b border-white/[0.1] pb-4">
            <div className="grid grid-cols-3 sm:flex items-center gap-1.5 sm:gap-2">
              {STEP_META.map((step, idx) => {
                const isActive = viewMode === step.id;
                const stepOrder = viewMode === 'step1' ? 0 : viewMode === 'step2' ? 1 : 2;
                const isComplete = idx < stepOrder;
                const shortLabel =
                  step.id === 'step1' ? 'Era' : step.id === 'step2' ? 'Identity' : 'Launch';
                return (
                  <button
                    key={step.id}
                    aria-current={isActive ? 'step' : undefined}
                    type="button"
                    onClick={() => {
                      playDatapadTone('nav');
                      setViewMode(step.id);
                    }}
                    className={`min-h-[40px] px-2 sm:px-3 rounded-md inline-flex items-center justify-center gap-1.5 text-xs font-semibold whitespace-nowrap border transition-colors ${
                      isActive
                        ? 'border-[#D98A2B] bg-[#D98A2B]/15 text-[#F4D18C]'
                        : isComplete
                          ? 'border-[#3FA372]/40 bg-[#0F1B16] text-[#7FE0AE]'
                          : 'border-white/[0.1] bg-[#11151B] text-[#96A3B3] hover:text-white'
                    }`}
                  >
                    <span className="font-mono-tabular text-[11px]">
                      {isComplete ? <Check className="w-3.5 h-3.5" aria-hidden="true" /> : step.num}
                    </span>
                    <span className="sm:hidden">{shortLabel}</span>
                    <span className="hidden sm:inline">{step.label}</span>
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={handleRandomizeCharacter}
              className="min-h-[40px] px-3 rounded-md border border-white/[0.12] bg-[#11151B] text-xs font-semibold text-[#ECEFF4] inline-flex items-center justify-center gap-1.5 hover:border-[#D98A2B] whitespace-nowrap self-start sm:self-auto"
            >
              <Shuffle className="w-3.5 h-3.5 text-[#D98A2B]" aria-hidden="true" />
              <span>Randomize All</span>
            </button>
          </div>

          <CreatorPass panel={panel} />
          <div className="sb-editor">
            <EraStepView panel={panel} />
            <IdentityStepView panel={panel} />
            <ReviewStepView panel={panel} />
          </div>
          <div className="sb-progress fixed bottom-0 left-0 right-0 z-30 border-t border-white/[0.12] bg-[#0B0E12]/96 px-4 py-3 pb-safe">
            <div className="mx-auto flex max-w-4xl items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => {
                  playDatapadTone('nav');
                  setViewMode(
                    viewMode === 'step1'
                      ? 'landing'
                      : viewMode === 'step2'
                        ? 'step1'
                        : 'step2'
                  );
                }}
                className="min-h-[48px] px-4 rounded-md border border-white/[0.14] bg-[#11151B] text-sm font-semibold text-[#CBD5E1] inline-flex items-center gap-1.5"
              >
                <ArrowLeft className="w-4 h-4" aria-hidden="true" />
                <span>{viewMode === 'step1' ? 'Title' : 'Previous'}</span>
              </button>

              {viewMode !== 'step3' ? (
                <button
                  key="creator-next-step-btn"
                  type="button"
                  data-testid="creator-next-step-btn"
                  onClick={() => {
                    playDatapadTone('nav');
                    setViewMode(viewMode === 'step1' ? 'step2' : 'step3');
                  }}
                  className="flex-1 sm:flex-initial sm:min-w-[220px] min-h-[48px] px-6 rounded-md bg-[#D98A2B] text-[#090B0E] text-sm font-bold inline-flex items-center justify-center gap-2 hover:bg-[#E59B3E]"
                >
                  <span>
                    {viewMode === 'step1' ? 'Choose identity' : 'Family & launch'}
                  </span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </button>
              ) : (
                <button
                  key="creator-launch-btn"
                  type="button"
                  data-testid="creator-launch-btn"
                  data-start="true"
                  onClick={() => handleSubmit()}
                  className="flex-1 sm:flex-initial sm:min-w-[240px] min-h-[48px] px-6 rounded-md bg-[#D98A2B] text-[#090B0E] text-sm font-bold inline-flex items-center justify-center gap-2 hover:bg-[#E59B3E]"
                >
                  <span>Enter the Galaxy</span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Save Slots & JSON Backup Drawer */}
      <SaveDrawerView panel={panel} />

      {hallOfFameOpen && (
        <Suspense fallback={null}>
          <HallOfFameModal
            open={hallOfFameOpen}
            entries={hallOfFameEntries}
            onEntriesChange={setHallOfFameEntries}
            onClose={() => setHallOfFameOpen(false)}
          />
        </Suspense>
      )}

      {guideOpen && (
        <Suspense fallback={null}>
          <HolocronGuideModal
            open={guideOpen}
            onClose={() => setGuideOpen(false)}
            catalog={catalog}
          />
        </Suspense>
      )}

      {releaseNotesOpen && (
        <Suspense fallback={null}>
          <ReleaseBriefingModal
            open={releaseNotesOpen}
            onClose={() => setReleaseNotesOpen(false)}
          />
        </Suspense>
      )}

      {scenariosOpen && (
        <Suspense fallback={null}>
          <ChallengesAndFeatsModal
            open={scenariosOpen}
            initialTab={scenariosInitialTab}
            state={savedState}
            onClose={() => setScenariosOpen(false)}
            onLaunchScenario={handleLaunchScenario}
          />
        </Suspense>
      )}
    </div>
  );
};
