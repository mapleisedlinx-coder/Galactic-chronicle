import {ChangeChildMortalityPanel,type ChildMortalityMode} from '../ChildMortalityControl';
import React from 'react';
import { PlayingSaveBadge } from '../PlayingSaveBadge';
import type { PlayingSaveStatus } from '../../context/GameStateContext';
import { useSyncExternalStore } from 'react';
import {
  ChevronsDownUp,
  Gauge,
  ChevronsUpDown,
  Palette,
  RefreshCw,
  RotateCcw,
  Save,
  Trophy,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { getGlobalMenusState, setAllMenusOpen, subscribeCollapsiblePrefs } from '../../engine/collapsiblePrefs';
import { playDatapadTone } from '../../engine/sound';
import { useCollapsiblePreference } from '../../hooks/useCollapsiblePreference';
import { useFocusModePreference } from '../../hooks/useFocusModePreference';
import type { CharacterState } from '../../engine/types';
import { DEFAULT_GRAPHICS_PREFS, getColorSchemeById, type GraphicsPreferences } from '../../engine/graphicsPreferences';
import type { AppUpdaterController } from '../../hooks/useAppUpdater';
import { AppUpdatesSettingsPanel } from '../AppUpdateUI';
import { CollapsibleSection } from '../CollapsibleSection';
import { GraphicsSettingsPanel } from '../GraphicsSettingsPanel';
import { MusicPlayerControl } from '../MusicPlayerControl';
import { PWAInstallButton } from '../PWAInstall';
import { getActiveSaveSlotId, type SaveSlotId } from '../../engine/saveSlots';
import { DynastyBackupSection } from '../DynastyBackupSection';
import { ChangeDifficultyPanel, difficultyLabel } from '../DifficultyControl';
import { getLifeDifficulty, type LifeDifficulty } from '../../engine/difficulty';

interface PauseModalProps {
  open: boolean;
  muted: boolean;
  reduceMotion: boolean;
  activeState?: CharacterState | null;
  playingSlotId?: SaveSlotId | null;
  playingSaveStatus?: PlayingSaveStatus | null;
  graphicsPrefs?: GraphicsPreferences;
  activePlanetName?: string;
  activeJobThemeLabel?: string;
  updater?: AppUpdaterController;
  showAllUnlocked?: boolean;
  onToggleShowAllUnlocked?: () => void;
  disableTabSwipe?: boolean;
  returnToLifeAfterAgeUp?: boolean;
  onToggleReturnToLife?: () => void;
  onToggleDisableTabSwipe?: () => void;
  onOpenCommandSheet?: () => void;
  onOpenGuide?: () => void;
  onChangeGraphicsPrefs?: (next: GraphicsPreferences) => void;
  onResetGraphicsPrefs?: () => void;
  onToggleMute: () => void;
  onToggleReduceMotion: () => void;
  onOpenHallOfFame?: () => void;
  onBackupRestored?: (primaryState: CharacterState | null) => void;
  beforeRestore?: () => Promise<boolean>;
  onChangeDifficulty?: (mode: LifeDifficulty) => void;
  onChangeChildMortality?: (mode:ChildMortalityMode)=>void;
  onResume: () => void;
  onReturnTitle: () => void;
  onResetSave: () => void;
}

export const PauseModal: React.FC<PauseModalProps> = ({
  open,
  muted,
  reduceMotion,
  activeState = null,
  playingSlotId,
  playingSaveStatus = null,
  graphicsPrefs = DEFAULT_GRAPHICS_PREFS,
  activePlanetName,
  activeJobThemeLabel,
  updater,
  showAllUnlocked = false,
  onToggleShowAllUnlocked,
  disableTabSwipe = false,
  returnToLifeAfterAgeUp = false,
  onToggleReturnToLife,
  onToggleDisableTabSwipe,
  onOpenCommandSheet,
  onOpenGuide,
  onChangeGraphicsPrefs,
  onResetGraphicsPrefs,
  onToggleMute,
  onToggleReduceMotion,
  onOpenHallOfFame,
  onBackupRestored,
  beforeRestore,
  onChangeDifficulty,onChangeChildMortality,
  onResume,
  onReturnTitle,
  onResetSave,
}) => {
  const [openQuickActions, toggleQuickActions] = useCollapsiblePreference(
    'menu_pause_quick_actions',
    false
  );
  const [openDifficulty, toggleDifficulty] = useCollapsiblePreference('menu_pause_difficulty', false);
  const [openGraphics, toggleGraphics] = useCollapsiblePreference('menu_pause_graphics', false);
  const [openAudio, toggleAudio] = useCollapsiblePreference('menu_pause_audio', false);
  const [openUpdates, toggleUpdates] = useCollapsiblePreference('menu_pause_updates', false);
  const [openSystem, toggleSystem] = useCollapsiblePreference('menu_pause_system', false);
  const [focusMode, toggleFocusMode] = useFocusModePreference();
  const globalMenusState = useSyncExternalStore(
    subscribeCollapsiblePrefs,
    getGlobalMenusState,
    () => 'mixed'
  );

  if (!open) return null;

  const activeScheme = getColorSchemeById(graphicsPrefs.colorScheme);
  const densityLabel =
    graphicsPrefs.layoutDensity.charAt(0).toUpperCase() + graphicsPrefs.layoutDensity.slice(1);

  const destinations = [
    ['difficulty', 'Difficulty', openDifficulty, toggleDifficulty],
    ['graphics', 'Display', openGraphics, toggleGraphics],
    ['audio', 'Audio', openAudio, toggleAudio],
    ['system', 'Saves', openSystem, toggleSystem],
  ] as const;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="pause-modal-title"
      data-testid="pause-modal"
      className="fixed inset-0 z-50 pt-safe-top flex items-end sm:items-center justify-end sm:justify-center bg-black/80 sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onResume();
      }}
    >
      <div className="modal-cinema-enter w-full sm:max-w-lg max-h-[calc(100dvh-var(--safe-top,0px)-0.5rem)] sm:max-h-[92dvh] flex flex-col overflow-hidden rounded-t-2xl sm:rounded-lg border border-white/[0.14] bg-[#0F1319] text-[#ECEFF4] shadow-2xl">
        {/* Mobile grab handle */}
        <div className="sm:hidden pt-2.5 pb-1 flex justify-center bg-[#0B0E12]">
          <div className="w-10 h-1 rounded-full bg-white/20" aria-hidden="true" />
        </div>

        <div className="sl-menu-head shrink-0 flex items-center justify-between gap-4 border-b border-white/[0.1] bg-[#0B0E12] px-4 sm:px-5 py-3.5">
          <div className="min-w-0">
            <div className="font-mono-tabular text-[10px] text-[#D98A2B] tracking-[0.06em]">
              {activeState ? [activeState.name, activePlanetName].filter(Boolean).join(' · ') : 'Galactic Chronicle'}
            </div>
            <h2
              id="pause-modal-title"
              className="font-display text-2xl font-bold tracking-wide text-[#ECEFF4] truncate"
            >
              Game menu
            </h2>
            {activeState&&<PlayingSaveBadge status={playingSaveStatus} ownerId={activeState.id} testId='menu-save-status'/>}
          </div>
          <button
            type="button"
            aria-label="Close menu"
            onClick={onResume}
            className="min-h-[42px] min-w-[42px] flex items-center justify-center rounded-md border border-white/[0.12] bg-[#11151B] text-[#96A3B3] hover:text-white shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <nav className="sl-menu-links" aria-label="Game menu shortcuts" style={{ gridTemplateColumns: `repeat(${destinations.length}, minmax(0, 1fr))` }}>
          {destinations.map(([id, label, expanded, toggle]) => (
            <button key={id} type="button" aria-controls={'settings-' + id}
              data-testid={'menu-jump-' + id}
              onClick={() => {
                if (!expanded) toggle();
                requestAnimationFrame(() => {
                  const section = document.getElementById('settings-' + id);
                  section?.querySelector('button')?.focus({preventScroll:true});
                  section?.scrollIntoView({block:'start'});
                });
              }}>{label}</button>
          ))}
        </nav>
        <div className="flex-1 min-h-0 overflow-y-auto overscroll-y-contain touch-pan-y p-4 space-y-3">
          {/* Primary Resume + Global Menu Collapse Controls */}
          <div className="space-y-2">
            <button
              type="button"
              onClick={onResume}
              data-testid="menu-resume"
              className="w-full min-h-[46px] rounded-md bg-[#D98A2B] text-[#090B0E] text-sm font-bold hover:bg-[#E59B3E]"
            >
              Resume Chronicle
            </button>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                data-testid="menu-collapse-all-btn"
                aria-pressed={globalMenusState === 'collapsed'}
                onClick={() => {
                  playDatapadTone('nav');
                  setAllMenusOpen(false);
                }}
                className={`min-h-[44px] rounded-md border text-xs font-semibold inline-flex items-center justify-center gap-1.5 px-2.5 transition-colors ${
                  globalMenusState === 'collapsed'
                    ? 'border-[#D98A2B] bg-[#D98A2B]/15 text-[#F4D18C]'
                    : 'border-white/[0.12] bg-[#11151B] text-[#CBD5E1] hover:border-[#D98A2B]'
                }`}
              >
                <ChevronsDownUp className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>Collapse all</span>
              </button>

              <button
                type="button"
                data-testid="menu-expand-all-btn"
                aria-pressed={globalMenusState === 'open'}
                onClick={() => {
                  playDatapadTone('nav');
                  setAllMenusOpen(true);
                }}
                className={`min-h-[44px] rounded-md border text-xs font-semibold inline-flex items-center justify-center gap-1.5 px-2.5 transition-colors ${
                  globalMenusState === 'open'
                    ? 'border-[#6BA8D9] bg-[#6BA8D9]/15 text-[#BAE6FD]'
                    : 'border-white/[0.12] bg-[#11151B] text-[#CBD5E1] hover:border-[#6BA8D9]'
                }`}
              >
                <ChevronsUpDown className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>Expand all</span>
              </button>
            </div>

            <button
              type="button"
              data-testid="menu-focus-mode-toggle"
              aria-pressed={focusMode}
              onClick={() => {
                playDatapadTone('nav');
                toggleFocusMode();
              }}
              className={`w-full min-h-[44px] rounded-md border text-xs font-semibold inline-flex items-center justify-between gap-2 px-3 transition-colors ${
                focusMode
                  ? 'border-[#D98A2B] bg-[#D98A2B]/15 text-[#F4D18C]'
                  : 'border-white/[0.12] bg-[#11151B] text-[#CBD5E1] hover:border-[#D98A2B]'
              }`}
            >
              <span>Feed Focus Mode</span>
              <span className="font-mono-tabular text-[11px]">
                {focusMode ? 'FOCUSED' : 'FULL DATAPAD'}
              </span>
            </button>
          </div>

          {onToggleReturnToLife && (
            <button type="button" data-testid="menu-ageup-return-toggle" aria-pressed={returnToLifeAfterAgeUp}
              onClick={onToggleReturnToLife} className="w-full min-h-[48px] rounded-md border border-white/15 bg-[#11151B] text-left px-3 py-2 text-xs text-[#ECEFF4]">
              <span className="block font-semibold">After Age Up: {returnToLifeAfterAgeUp ? 'Return to My Life' : 'Stay in current section'}</span>
              <span className="block text-[#94A3B8]">Urgent decisions always take you to My Life.</span>
            </button>
          )}

          {/* Collapsible Quick Commands & Datapad Shortcuts */}
          <CollapsibleSection
            title="Shortcuts & controls"
            meta="Datapad"
            metaAccentClass="text-[#6BA8D9]"
            open={openQuickActions}
            onToggle={toggleQuickActions}
            compact
            testId="menu-section-quick-actions"
          >
            <div className="p-3 grid grid-cols-2 gap-2">
              {onOpenCommandSheet && (
                <button
                  type="button"
                  onClick={() => {
                    onResume();
                    onOpenCommandSheet();
                  }}
                  className="min-h-[44px] rounded-md border border-white/[0.12] bg-[#11151B] text-xs font-semibold text-[#ECEFF4] hover:border-[#D98A2B]"
                >
                  Command Search (/)
                </button>
              )}

              {onOpenGuide && (
                <button
                  type="button"
                  data-testid="menu-open-guide-btn"
                  onClick={() => {
                    onResume();
                    onOpenGuide();
                  }}
                  className="min-h-[44px] rounded-md border border-white/[0.12] bg-[#11151B] text-xs font-semibold text-[#6BA8D9] hover:border-[#6BA8D9]"
                >
                  Holocron Field Guide
                </button>
              )}

              {onOpenHallOfFame && (
                <button
                  type="button"
                  onClick={onOpenHallOfFame}
                  className="min-h-[44px] rounded-md border border-white/[0.12] bg-[#11151B] text-xs font-semibold text-[#F4D18C] inline-flex items-center justify-center gap-1.5 hover:border-[#D98A2B]"
                >
                  <Trophy className="w-3.5 h-3.5 text-[#D98A2B]" aria-hidden="true" />
                  <span>Hall of Fame</span>
                </button>
              )}

              {onToggleShowAllUnlocked && (
                <button
                  type="button"
                  data-testid="menu-toggle-sandbox-unlock-btn"
                  onClick={onToggleShowAllUnlocked}
                  className={`min-h-[44px] rounded-md border text-xs font-semibold px-2 ${
                    showAllUnlocked
                      ? 'border-[#6BA8D9] bg-[#6BA8D9]/15 text-[#BAE6FD]'
                      : 'border-white/[0.12] bg-[#11151B] text-[#CBD5E1]'
                  }`}
                >
                  {showAllUnlocked ? 'Sandbox Unlock All: On' : 'Sandbox Unlock: Off'}
                </button>
              )}

              {onChangeGraphicsPrefs && (
                <button
                  type="button"
                  data-testid="menu-toggle-job-theme-btn"
                  onClick={() => {
                    const isCurrentlyActive =
                      graphicsPrefs.jobThemeEnabled && graphicsPrefs.colorScheme === 'auto';
                    onChangeGraphicsPrefs(
                      isCurrentlyActive
                        ? { ...graphicsPrefs, jobThemeEnabled: false }
                        : {
                            ...graphicsPrefs,
                            jobThemeEnabled: true,
                            colorScheme: 'auto',
                            accentOverride: 'scheme',
                          }
                    );
                  }}
                  className={`col-span-2 min-h-[44px] rounded-md border text-xs font-semibold px-3 ${
                    graphicsPrefs.jobThemeEnabled && graphicsPrefs.colorScheme === 'auto'
                      ? 'border-[var(--theme-accent,#D98A2B)] bg-[var(--theme-accent-tint,rgba(217,138,43,0.16))] text-white'
                      : 'border-white/[0.12] bg-[#11151B] text-[#CBD5E1]'
                  }`}
                >
                  {graphicsPrefs.jobThemeEnabled && graphicsPrefs.colorScheme === 'auto'
                    ? `Flight Deck${activeJobThemeLabel ? ` (${activeJobThemeLabel})` : ''}`
                    : 'Classic display · Enable Flight Deck'}
                </button>
              )}

              {onToggleDisableTabSwipe && (
                <button
                  type="button"
                  data-testid="menu-toggle-tab-swipe-btn"
                  onClick={onToggleDisableTabSwipe}
                  className={`col-span-2 min-h-[44px] rounded-md border text-xs font-semibold px-3 ${
                    disableTabSwipe
                      ? 'border-[#D98A2B] bg-[#D98A2B]/15 text-[#F4D18C]'
                      : 'border-white/[0.12] bg-[#11151B] text-[#CBD5E1]'
                  }`}
                >
                  {disableTabSwipe ? 'Tab Swipe Gestures: Off (Tap Only)' : 'Tab Swipe Gestures: On'}
                </button>
              )}
            </div>
          </CollapsibleSection>

          {activeState && onChangeDifficulty && (
            <CollapsibleSection
              title="Life difficulty"
              meta={difficultyLabel(getLifeDifficulty(activeState))}
              icon={<Gauge className="w-4 h-4 text-[#D98A2B]" aria-hidden="true" />}
              open={openDifficulty}
              onToggle={toggleDifficulty}
              compact
              id="settings-difficulty"
              testId="menu-section-difficulty"
            >
              <ChangeDifficultyPanel state={activeState} onApply={onChangeDifficulty} />
              {onChangeChildMortality&&<ChangeChildMortalityPanel state={activeState} onApply={onChangeChildMortality}/>}
            </CollapsibleSection>
          )}

          {/* Display & HUD Settings */}
          <CollapsibleSection
            title="Display & accessibility"
            meta={`${activeScheme.name.split(' ')[0]} · ${densityLabel}`}
            icon={<Palette className="w-4 h-4 text-[#D98A2B]" aria-hidden="true" />}
            open={openGraphics}
            onToggle={toggleGraphics}
            compact
            id="settings-graphics"
            testId="menu-section-graphics"
          >
            <GraphicsSettingsPanel
              prefs={graphicsPrefs}
              reduceMotion={reduceMotion}
              activePlanetName={activePlanetName}
              activeJobThemeLabel={activeJobThemeLabel}
              onChangePrefs={(next) => onChangeGraphicsPrefs?.(next)}
              onResetPrefs={() => onResetGraphicsPrefs?.()}
              onToggleReduceMotion={onToggleReduceMotion}
            />
          </CollapsibleSection>

          {/* Audio & Soundtrack */}
          <CollapsibleSection
            title="Audio & soundtrack"
            meta={muted ? 'Muted' : 'Active'}
            metaAccentClass={muted ? 'text-[#F5A3A3]' : 'text-[#7FE0AE]'}
            icon={
              muted ? (
                <VolumeX className="w-4 h-4 text-[#F5A3A3]" aria-hidden="true" />
              ) : (
                <Volume2 className="w-4 h-4 text-[#7FE0AE]" aria-hidden="true" />
              )
            }
            open={openAudio}
            onToggle={toggleAudio}
            compact
            id="settings-audio"
            testId="menu-section-audio"
          >
            <div className="p-3.5 space-y-2.5">
              <MusicPlayerControl variant="panel" />
              <button
                type="button"
                onClick={onToggleMute}
                className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 rounded-md border border-white/[0.12] bg-[#090B0E] text-sm font-medium text-[#ECEFF4] hover:border-white/25"
              >
                {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
                {muted ? 'Unmute All Datapad Audio' : 'Mute All Datapad Audio'}
              </button>
            </div>
          </CollapsibleSection>

          {/* App Updates */}
          {updater && (
            <CollapsibleSection
              title="App updates"
              meta={
                updater.status === 'available' || updater.status === 'native_required'
                  ? 'Update Ready'
                  : updater.status === 'downloading'
                    ? `${updater.downloadProgress}%`
                    : updater.status === 'checking'
                      ? 'Checking...'
                      : `v${updater.localBuild.appVersion}`
              }
              metaAccentClass={
                updater.status === 'available' || updater.status === 'native_required'
                  ? 'text-[#D98A2B]'
                  : updater.status === 'up_to_date'
                    ? 'text-[#7FE0AE]'
                    : 'text-[#96A3B3]'
              }
              icon={
                <RefreshCw
                  className={`w-4 h-4 text-[#D98A2B] ${
                    updater.status === 'checking' ? 'animate-spin' : ''
                  }`}
                  aria-hidden="true"
                />
              }
              open={openUpdates}
              onToggle={toggleUpdates}
              compact
              testId="menu-section-updates"
            >
              <AppUpdatesSettingsPanel updater={updater} />
            </CollapsibleSection>
          )}

          {/* Save & Session */}
          <CollapsibleSection
            title="Saves, backups & title"
            meta="Session"
            metaAccentClass="text-[#96A3B3]"
            icon={<Save className="w-4 h-4 text-[#96A3B3]" aria-hidden="true" />}
            open={openSystem}
            onToggle={toggleSystem}
            compact
            id="settings-system"
            testId="menu-section-system"
          >
            <div className="p-3.5 space-y-3">
              <div className="flex justify-center">
                <PWAInstallButton updater={updater} />
              </div>

              <DynastyBackupSection
                beforeRestore={beforeRestore}
                compact
                activeSlotId={playingSlotId ?? getActiveSaveSlotId()}
                activeState={activeState}
                onRestored={(primaryState) => {
                  onBackupRestored?.(primaryState);
                }}
              />

              <button
                type="button"
                onClick={onReturnTitle}
                className="w-full min-h-[44px] rounded-md border border-white/[0.12] bg-[#090B0E] text-sm font-medium text-[#CBD5E1] hover:border-white/25"
              >
                Return to Title Screen
              </button>

              <button
                type="button"
                onClick={onResetSave}
                className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 rounded-md border border-[#DC4C4C]/45 bg-[#231215] text-sm font-medium text-[#F5A3A3] hover:bg-[#2E171B]"
              >
                <RotateCcw className="w-4 h-4" />
                Erase Active Save &amp; Start Fresh
              </button>
            </div>
          </CollapsibleSection>
        </div>
      </div>
    </div>
  );
};
