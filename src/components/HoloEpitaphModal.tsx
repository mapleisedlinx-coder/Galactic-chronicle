import React, { useEffect, useRef, useState } from 'react';
import { Download, Share2, Sparkles, X } from 'lucide-react';
import {
  exportHoloEpitaphPng,
  renderHoloEpitaphCanvas,
  type HoloEpitaphData,
} from '../engine/holoEpitaphCard';
import { playDatapadTone } from '../engine/sound';

interface HoloEpitaphModalProps {
  open: boolean;
  data: HoloEpitaphData | null;
  onClose: () => void;
}

export const HoloEpitaphModal: React.FC<HoloEpitaphModalProps> = ({
  open,
  data,
  onClose,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!open || !data || !canvasRef.current) return;
    setStatusMessage(null);
    renderHoloEpitaphCanvas(canvasRef.current, data, 1080, 1920);
  }, [open, data]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open || !data) return null;

  const handleExport = async (shareMode: boolean) => {
    if (!canvasRef.current || busy) return;
    setBusy(true);
    playDatapadTone('confirm');
    const res = await exportHoloEpitaphPng(canvasRef.current, data.id, shareMode);
    setBusy(false);
    setStatusMessage(res.message);
    playDatapadTone(res.success ? 'victory' : 'alert');
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Holo-Epitaph Card"
      data-testid="holo-epitaph-modal"
      className="fixed inset-0 z-[60] flex items-end sm:items-center justify-center bg-black/85 sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full sm:max-w-md max-h-[94dvh] flex flex-col rounded-t-2xl sm:rounded-xl border border-white/[0.16] bg-[#0F1319] text-[#ECEFF4] overflow-hidden shadow-2xl">
        <div className="shrink-0 flex items-center justify-between border-b border-white/[0.1] bg-[#0B0E12] px-4 py-3">
          <div className="min-w-0">
            <div className="font-mono-tabular text-[10px] text-[#E0A43E] inline-flex items-center gap-1">
              <Sparkles className="w-3 h-3" aria-hidden="true" />
              <span>9:16 HOLO-EPITAPH CARD</span>
            </div>
            <h2 className="font-display text-lg font-bold text-white truncate">
              {data.characterName}
            </h2>
          </div>
          <button
            type="button"
            data-testid="close-holo-epitaph-btn"
            aria-label="Close Holo-Epitaph Card"
            onClick={onClose}
            className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-lg border border-white/[0.12] text-[#96A3B3] hover:text-white"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto p-4 flex flex-col items-center gap-3 bg-[#090C11]">
          <canvas
            ref={canvasRef}
            data-testid="holo-epitaph-canvas"
            className="w-full max-w-[290px] aspect-[9/16] rounded-xl border border-white/[0.16] shadow-2xl bg-[#070A0F]"
          />
          {statusMessage && (
            <div
              data-testid="holo-epitaph-status"
              className="font-mono-tabular text-xs text-[#6EE7B7] text-center"
            >
              {statusMessage}
            </div>
          )}
        </div>

        <div className="shrink-0 border-t border-white/[0.1] bg-[#0B0E12] p-3.5 grid grid-cols-2 gap-2">
          <button
            type="button"
            data-testid="download-holo-epitaph-png-btn"
            disabled={busy}
            onClick={() => handleExport(false)}
            className="min-h-[46px] px-3 rounded-lg bg-[#D98A2B] hover:bg-[#E59B3E] text-[#090B0E] text-xs font-bold inline-flex items-center justify-center gap-1.5 disabled:opacity-50"
          >
            <Download className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Save PNG Card</span>
          </button>
          <button
            type="button"
            data-testid="share-holo-epitaph-png-btn"
            disabled={busy}
            onClick={() => handleExport(true)}
            className="min-h-[46px] px-3 rounded-lg border border-[#6BA8D9]/55 bg-[#102033] hover:border-[#6BA8D9] text-[#BAE6FD] text-xs font-bold inline-flex items-center justify-center gap-1.5 disabled:opacity-50"
          >
            <Share2 className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Share Image</span>
          </button>
        </div>
      </div>
    </div>
  );
};
