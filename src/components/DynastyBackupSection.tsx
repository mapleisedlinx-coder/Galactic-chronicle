import React, { useMemo, useState } from 'react';
import { Archive, CheckCircle2, Download, RotateCcw, Upload, X } from 'lucide-react';
import type { CharacterState } from '../engine/types';
import {
  exportCharacterSaveJson,
  migrateCharacterState,
} from '../engine/engine';
import {
  exportFullDynastyBundleJson,
  inspectDynastyBackupBundle,
  restoreFullDynastyBundle,
  type DynastyBackupInspection,
  type SaveSlotId,
} from '../engine/saveSlots';
import { downloadTextFile } from '../engine/fileDownload';
import { playDatapadTone } from '../engine/sound';

interface DynastyBackupSectionProps {
  activeSlotId: SaveSlotId;
  activeState: CharacterState | null;
  onRestored: (primaryState: CharacterState | null, summaryMessage: string) => void;
  compact?: boolean;
}

export const DynastyBackupSection: React.FC<DynastyBackupSectionProps> = ({
  activeSlotId,
  activeState,
  onRestored,
  compact = false,
}) => {
  const [showPasteBox, setShowPasteBox] = useState(false);
  const [rawJsonInput, setRawJsonInput] = useState('');
  const [pendingRawJson, setPendingRawJson] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const pendingPreview: DynastyBackupInspection | null = useMemo(
    () => (pendingRawJson ? inspectDynastyBackupBundle(pendingRawJson) : null),
    [pendingRawJson]
  );

  const handleExportActiveSlot = async () => {
    if (!activeState) {
      setFeedback('Select or load a populated save slot first.');
      return;
    }
    const json = exportCharacterSaveJson(activeState);
    const slug =
      activeState.name
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '') || 'save';
    const filename = `galactic-chronicle-${slug}.json`;
    const result = await downloadTextFile(filename, json, 'application/json;charset=utf-8');
    if (result.success) {
      playDatapadTone('confirm');
      setFeedback(`Exported active slot (${filename}).`);
    } else {
      setShowPasteBox(true);
      setRawJsonInput(json);
      setFeedback('Save JSON placed below for copying.');
    }
  };

  const handleExportFullDynasty = async () => {
    const json = exportFullDynastyBundleJson();
    const dateStamp = new Date().toISOString().slice(0, 10);
    const filename = `galactic-chronicle-dynasty-backup-${dateStamp}.json`;
    const result = await downloadTextFile(filename, json, 'application/json;charset=utf-8');
    if (result.success) {
      playDatapadTone('promote');
      setFeedback(
        `Exported Full Dynasty Archive (${filename}) — includes all 5 slots, Hall of Fame, Feats, Weekly Medals & Settings.`
      );
    } else {
      setShowPasteBox(true);
      setRawJsonInput(json);
      setFeedback('Full Dynasty Archive JSON placed below for copying.');
    }
  };

  const stageBackupTextForPreview = (raw: string, sourceLabel: string) => {
    const check = inspectDynastyBackupBundle(raw);
    if (!check.valid) {
      playDatapadTone('alert');
      setPendingRawJson(null);
      setFeedback(check.error ?? `Could not validate ${sourceLabel}.`);
      return;
    }
    playDatapadTone('nav');
    setPendingRawJson(raw);
    setFeedback(`Validated ${check.formatLabel} — review contents below and confirm restore.`);
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      stageBackupTextForPreview(text, file.name);
    } catch {
      playDatapadTone('alert');
      setFeedback('Failed to read backup file.');
    }
    e.target.value = '';
  };

  const handleConfirmRestore = () => {
    if (!pendingRawJson) return;
    const res = restoreFullDynastyBundle(pendingRawJson, activeSlotId);
    if (res.success) {
      playDatapadTone('promote');
      const parts = [
        `${res.importedCount} slot${res.importedCount === 1 ? '' : 's'}`,
        res.hallOfFameCount > 0 ? `${res.hallOfFameCount} Hall of Fame` : null,
        res.achievementsCount > 0 ? `${res.achievementsCount} Feats` : null,
        res.weeklyRecordsCount > 0 ? `${res.weeklyRecordsCount} Weekly` : null,
        res.restoredPreferences ? 'Preferences' : null,
      ].filter(Boolean);
      const summary = `Restored Dynasty Archive (${parts.join(' · ')}).`;
      const safePrimary = res.primaryState
        ? (migrateCharacterState(res.primaryState) ?? res.primaryState)
        : null;
      setPendingRawJson(null);
      setRawJsonInput('');
      setShowPasteBox(false);
      setFeedback(summary);
      onRestored(safePrimary, summary);
    } else {
      playDatapadTone('alert');
      setFeedback(res.error ?? 'Restore failed.');
    }
  };

  return (
    <div data-testid="dynasty-backup-section" className="space-y-2.5">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
        <button
          type="button"
          data-testid="export-full-dynasty-btn"
          onClick={handleExportFullDynasty}
          className="sm:col-span-2 min-h-[46px] px-3 rounded-md border border-[#6EE7B7]/45 bg-[#0D1A15] hover:border-[#6EE7B7] text-xs font-bold text-[#6EE7B7] inline-flex items-center justify-center gap-2"
        >
          <Archive className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>1-Click Full Dynasty Backup (.json)</span>
        </button>

        {!compact && (
          <button
            type="button"
            data-testid="export-active-slot-btn"
            onClick={handleExportActiveSlot}
            className="min-h-[42px] px-3 rounded-md border border-white/[0.12] bg-[#0D1015] text-xs font-semibold text-[#ECEFF4] inline-flex items-center justify-center gap-1.5"
          >
            <Download className="w-3.5 h-3.5 text-[#D98A2B]" aria-hidden="true" />
            <span>Export Active Slot</span>
          </button>
        )}

        <label className="min-h-[42px] px-3 rounded-md border border-white/[0.12] bg-[#0D1015] text-xs font-semibold text-[#ECEFF4] inline-flex items-center justify-center gap-1.5 cursor-pointer hover:border-[#6BA8D9]">
          <Upload className="w-3.5 h-3.5 text-[#6BA8D9]" aria-hidden="true" />
          <span>Restore Archive File (.json)</span>
          <input
            type="file"
            data-testid="dynasty-backup-file-input"
            accept=".json,application/json"
            onChange={handleImportFile}
            className="sr-only"
          />
        </label>

        <button
          type="button"
          onClick={() => setShowPasteBox((v) => !v)}
          className={`${compact ? '' : 'sm:col-span-2'} min-h-[42px] px-3 rounded-md border border-white/[0.12] bg-[#0D1015] text-xs font-semibold text-[#CBD5E1] inline-flex items-center justify-center gap-1.5`}
        >
          <Upload className="w-3.5 h-3.5 text-[#96A3B3]" aria-hidden="true" />
          <span>{showPasteBox ? 'Hide JSON Paste Box' : 'Paste Backup JSON'}</span>
        </button>
      </div>

      {showPasteBox && (
        <div className="space-y-2 rounded-lg border border-white/[0.1] bg-[#090B0E] p-2.5">
          <textarea
            value={rawJsonInput}
            onChange={(e) => setRawJsonInput(e.target.value)}
            rows={4}
            placeholder="Paste exported Galactic Chronicle Dynasty Archive JSON..."
            className="w-full rounded-md border border-white/[0.12] bg-[#0D1015] p-2.5 font-mono-tabular text-xs text-[#ECEFF4]"
          />
          <button
            type="button"
            data-testid="inspect-pasted-backup-btn"
            onClick={() => stageBackupTextForPreview(rawJsonInput, 'pasted JSON')}
            className="w-full min-h-[42px] rounded-md bg-[#6BA8D9] text-[#090B0E] text-xs font-bold inline-flex items-center justify-center gap-1.5"
          >
            <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Inspect &amp; Preview Restore</span>
          </button>
        </div>
      )}

      {pendingPreview && pendingPreview.valid && (
        <div
          data-testid="dynasty-restore-preview-card"
          className="rounded-lg border border-[#D98A2B]/60 bg-[#17140E] p-3 space-y-2"
        >
          <div className="flex items-start justify-between gap-2">
            <div>
              <div className="font-mono-tabular text-[11px] font-bold text-[#F4D18C] inline-flex items-center gap-1">
                <CheckCircle2 className="w-3.5 h-3.5 text-[#6EE7B7]" aria-hidden="true" />
                <span>READY TO RESTORE · {pendingPreview.formatLabel}</span>
              </div>
              <div className="font-mono-tabular text-[11px] text-[#CBD5E1] mt-0.5">
                {pendingPreview.slotPreviews.length} Save Slot(s) · {pendingPreview.hallOfFameCount} Hall of Fame · {pendingPreview.achievementsCount} Feats · {pendingPreview.weeklyRecordsCount} Weekly
              </div>
            </div>
            <button
              type="button"
              aria-label="Cancel restore preview"
              onClick={() => setPendingRawJson(null)}
              className="min-h-[32px] min-w-[32px] inline-flex items-center justify-center rounded border border-white/[0.12] text-[#96A3B3] hover:text-white"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>

          {pendingPreview.slotPreviews.length > 0 && (
            <div className="space-y-1 border-t border-white/[0.08] pt-2">
              {pendingPreview.slotPreviews.map((sp) => (
                <div key={sp.slotId} className="font-mono-tabular text-[11px] text-[#E2E8F0]">
                  · {sp.slotId.toUpperCase()}: {sp.characterName} (Age {sp.age} · {sp.eraId})
                </div>
              ))}
            </div>
          )}

          <button
            type="button"
            data-testid="confirm-dynasty-restore-btn"
            onClick={handleConfirmRestore}
            className="w-full min-h-[42px] rounded-md bg-[#D98A2B] hover:bg-[#E59B3E] text-[#090B0E] text-xs font-bold inline-flex items-center justify-center gap-1.5"
          >
            <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Confirm Overwrite &amp; Restore</span>
          </button>
        </div>
      )}

      {feedback && (
        <div data-testid="dynasty-backup-feedback" className="font-mono-tabular text-xs text-[#D98A2B]">
          {feedback}
        </div>
      )}
    </div>
  );
};
