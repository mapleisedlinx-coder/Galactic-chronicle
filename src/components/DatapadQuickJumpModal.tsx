import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, Search, X } from 'lucide-react';

export interface QuickJumpDestination {
  id: string;
  label: string;
  category: string;
  keywords: string;
  action: () => void;
}

interface DatapadQuickJumpModalProps {
  open: boolean;
  destinations: QuickJumpDestination[];
  onClose: () => void;
}

export const DatapadQuickJumpModal: React.FC<DatapadQuickJumpModalProps> = ({
  open,
  destinations,
  onClose,
}) => {
  const [query, setQuery] = useState('');
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (open) {
      setQuery('');
      window.setTimeout(() => inputRef.current?.focus(), 40);
    }
  }, [open]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return destinations;
    return destinations.filter(
      (d) =>
        d.label.toLowerCase().includes(q) ||
        d.category.toLowerCase().includes(q) ||
        d.keywords.toLowerCase().includes(q)
    );
  }, [destinations, query]);

  if (!open) return null;

  return (
    <div
      data-testid="datapad-quick-jump-modal"
      className="fixed inset-0 z-50 flex items-end sm:items-start sm:pt-16 justify-center bg-black/75 backdrop-blur-sm p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Datapad Quick Jump Search"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full sm:max-w-lg rounded-t-3xl sm:rounded-2xl border border-[#2C4059] bg-[#0F1622] overflow-hidden shadow-2xl">
        <div className="px-4 py-3 border-b border-[#1E2C3E] flex items-center gap-2.5 bg-[#121C2A]">
          <Search className="w-4 h-4 text-[#4EA8DE] shrink-0" aria-hidden="true" />
          <input
            ref={inputRef}
            type="text"
            data-testid="quick-jump-input"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Jump to Sabacc, Smuggling, Ship Home, Auction, Legacy..."
            className="flex-1 min-h-[40px] bg-transparent text-sm text-white placeholder-[#64748B] outline-none"
          />
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Quick Jump"
            className="min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-lg border border-[#253142] text-[#94A3B8] hover:text-white"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <div className="max-h-[60vh] overflow-y-auto divide-y divide-[#1C2736]">
          {filtered.length === 0 ? (
            <div className="p-6 text-center text-xs text-[#94A3B8]">
              No matching datapad module for &ldquo;{query}&rdquo;.
            </div>
          ) : (
            filtered.map((dest) => (
              <button
                key={dest.id}
                type="button"
                data-testid={`quick-jump-item-${dest.id}`}
                onClick={() => {
                  onClose();
                  dest.action();
                }}
                className="w-full min-h-[52px] px-4 py-3 flex items-center justify-between gap-3 text-left hover:bg-[#152030] transition-colors"
              >
                <div className="min-w-0">
                  <div className="text-sm font-semibold text-white truncate">{dest.label}</div>
                  <div className="font-mono-tabular text-[11px] text-[#8FA0B5] truncate">
                    {dest.category}
                  </div>
                </div>
                <ArrowRight className="w-4 h-4 text-[#E0A43E] shrink-0" aria-hidden="true" />
              </button>
            ))
          )}
        </div>
      </div>
    </div>
  );
};
