import {SaveLifeMode} from './SaveLifeMode';
import { factionArt } from '../../engine/starlanes';
import { colorsFor } from '../../engine/flightDeck';
import { FactionCrestSvg } from '../FactionAndRankSvg';
import { Trash2, X } from 'lucide-react';
import {
  formatGalacticYear,
  getActiveSaveSlotId,
  loadGameState,
  loadHallOfFame,
} from '../../engine/engine';
import type { SaveSlotId } from '../../engine/saveSlots';
import { DynastyBackupSection } from '../DynastyBackupSection';
import { DeleteSlotDialog } from './DeleteSlotDialog';
import type { useTitleScreen } from './useTitleScreen';

type Props = Pick<ReturnType<typeof useTitleScreen>,
  | 'catalog'
  | 'onSaveSlotChanged'
  | 'slotsOpen'
  | 'setSlotsOpen'
  | 'setHallOfFameEntries'
  | 'activeSlotId'
  | 'setActiveSlotId'
  | 'setSlotTick'
  | 'backupFeedback'
  | 'setBackupFeedback'
  | 'saveSlots'
  | 'handleSelectSlot'
  | 'handleLoadAndPlaySlot'
  | 'handleDeleteSlot'
  | 'deleteDraft' | 'deleting' | 'deleteError' | 'cancelDeleteSlot' | 'confirmDeleteSlot'
>;

export function SaveDrawerView({ panel }: { panel: Props }) {
  const {
    onSaveSlotChanged,
    slotsOpen,
    setSlotsOpen,
    setHallOfFameEntries,
    activeSlotId,
    setActiveSlotId,
    setSlotTick,
    backupFeedback,
    setBackupFeedback,
    saveSlots,
    handleSelectSlot,
    handleLoadAndPlaySlot,
    handleDeleteSlot,deleteDraft,deleting,deleteError,cancelDeleteSlot,confirmDeleteSlot,
  } = panel;

  return (
    <>
      {slotsOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Save Slots and Backup"
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/80 sm:p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) setSlotsOpen(false);
          }}
        >
          <div className="sb-files w-full max-w-lg max-h-[88dvh] flex flex-col rounded-t-2xl sm:rounded-lg border border-white/[0.14] bg-[#11151B] overflow-hidden">
            <div className="shrink-0 flex items-center justify-between border-b border-white/[0.1] px-4 py-3.5">
              <div>
                <h2 className="font-display text-xl font-bold text-[#ECEFF4]">
                  Chronicle Save Slots
                </h2>
                <p className="font-mono-tabular text-[11px] text-[#96A3B3]">
                  Resume a life or manage your backups.
                </p>
              </div>
              <button style={{minHeight:46,minWidth:46}}
                type="button"
                aria-label="Close save slots"
                onClick={() => setSlotsOpen(false)}
                className="min-h-[46px] min-w-[46px] inline-flex items-center justify-center rounded-md border border-white/[0.12] text-[#96A3B3] hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-3">
              {saveSlots.map((slot) => {
                const slotId = slot.slotId as SaveSlotId;
                const isSelected = slotId === activeSlotId;
                const era = panel.catalog.eras.find(e => e.id === slot.eraId);
                const livery = colorsFor(slot.factionId);
                return (
                  <div
                    key={slot.slotId}
                    data-testid={'save-card-' + slot.slotId}
                    data-occupied={!slot.isEmpty}
                    style={!slot.isEmpty ? {'--file-accent':livery.light,
                      '--file-art':'url("' + new URL(slot.factionId ? factionArt(slot.factionId,era?.id) : era?.bannerImage || factionArt(), document.baseURI).href + '")'} as React.CSSProperties : undefined}
                    className={`rounded-lg border p-3.5 space-y-2.5 ${
                      isSelected
                        ? 'border-[#D98A2B] bg-[#171D26]'
                        : 'border-white/[0.1] bg-[#0D1015]'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      {!slot.isEmpty && slot.factionId && <FactionCrestSvg factionId={slot.factionId} size={35} framed={false}/>}
                      <div className="min-w-0 flex-1">
                        <div className="font-mono-tabular text-[10px] text-[#D98A2B]">
                          {slot.label.toUpperCase()} {isSelected ? '· ACTIVE' : ''}
                        </div>
                        {!slot.isEmpty ? (
                          <>
                            <div className="text-sm font-bold text-[#ECEFF4] truncate">
                              {slot.characterName ?? 'Saved Citizen'}{slot.timelineName && ' · ' + slot.timelineName}
                            </div>
                            <div className="font-mono-tabular text-[11px] text-[#96A3B3]">
                              Age {slot.age ?? 0} · {slot.eraName ?? 'Unknown Era'} ·{' '}
                              {formatGalacticYear(slot.currentYear ?? 0)}
                            </div>
                            <SaveLifeMode slot={slot}/>
                            <div className="sb-generation">
                              Generation {slot.generation ?? 1} · {slot.alive === false ? 'Life ended' : (slot.credits ?? 0).toLocaleString() + ' cr'}
                            </div>
                          </>
                        ) : (
                          <div className="text-xs text-[#64748B]">Empty Save Slot</div>
                        )}
                      </div>
                      {(
                        <button style={{minHeight:46}}
                          type="button"
                          data-testid={'save-select-'+slotId}
                          onClick={() => handleSelectSlot(slotId)}
                          className="min-h-[46px] px-2.5 rounded border border-white/[0.12] text-xs font-semibold text-[#CBD5E1]"
                        >
                          {isSelected ? 'Selected' : 'Select'}
                        </button>
                      )}
                    </div>
                    {!slot.isEmpty && (
                      <div className="flex items-center gap-2">
                        <button style={{minHeight:46}}
                          type="button"
                          onClick={() => handleLoadAndPlaySlot(slotId)}
                          className="flex-1 min-h-[46px] rounded-md bg-[#D98A2B] text-[#090B0E] text-xs font-bold"
                        >
                          Load & Resume
                        </button>
                        <button style={{minHeight:46,minWidth:46}}
                          type="button"
                          data-testid={'save-delete-'+slotId}
                          onClick={() => handleDeleteSlot(slotId)}
                          aria-label={`Clear ${slot.label}`}
                          className="min-h-[46px] min-w-[46px] inline-flex items-center justify-center rounded-md border border-[#DC4C4C]/40 bg-[#231215] text-[#F5A3A3]"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}

              {/* 1-Click Full Dynasty Backup & Restore */}
              <div className="border-t border-white/[0.08] pt-3 space-y-2.5">
                <DynastyBackupSection
                  activeSlotId={activeSlotId}
                  activeState={loadGameState(activeSlotId)}
                  onRestored={(primaryState, summary) => {
                    setActiveSlotId(getActiveSaveSlotId());
                    setSlotTick((n) => n + 1);
                    setHallOfFameEntries(loadHallOfFame());
                    setBackupFeedback(summary);
                    onSaveSlotChanged?.(primaryState);
                  }}
                />

                {backupFeedback && (
                  <div className="font-mono-tabular text-xs text-[#D98A2B]">{backupFeedback}</div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
      {deleteDraft&&<DeleteSlotDialog snapshot={deleteDraft} busy={deleting} error={deleteError} onCancel={cancelDeleteSlot} onConfirm={()=>void confirmDeleteSlot()}/>}
    </>
  );
}
