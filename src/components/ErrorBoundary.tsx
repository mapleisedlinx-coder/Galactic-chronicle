import React from 'react';
import { AlertTriangle, Download, RefreshCw, Trash2 } from 'lucide-react';

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, errorMessage: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error?.message || 'Unexpected datapad runtime fault.',
    };
  }

  handleExportSaves = () => {
    try {
      const snapshot: Record<string, string | null> = {};
      for (let i = 0; i < window.localStorage.length; i += 1) {
        const key = window.localStorage.key(i);
        if (
          key &&
          (key.startsWith('sw_life_sim') ||
            key.startsWith('galactic_chronicle') ||
            key.startsWith('gc_'))
        ) {
          snapshot[key] = window.localStorage.getItem(key);
        }
      }
      const blob = new Blob([JSON.stringify(snapshot, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `galactic-chronicle-emergency-backup-${Date.now()}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } catch {
      // Ignore blob download restrictions
    }
  };

  handleResetActiveSlot = () => {
    try {
      const keysToClear: string[] = [];
      for (let i = 0; i < window.localStorage.length; i += 1) {
        const key = window.localStorage.key(i);
        if (
          key &&
          (key.startsWith('sw_life_sim_save') ||
            key.startsWith('sw_life_sim_active') ||
            key.startsWith('galactic_chronicle_save'))
        ) {
          keysToClear.push(key);
        }
      }
      for (const k of keysToClear) {
        window.localStorage.removeItem(k);
      }
    } catch {
      // Ignore storage errors
    }
    window.location.reload();
  };

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <div className="min-h-screen bg-[#0B0F14] text-[#E6EDF5] flex items-center justify-center p-4">
        <div className="w-full max-w-md rounded-2xl border border-[#F07171]/40 bg-[#121923] p-6 shadow-2xl space-y-4">
          <div className="flex items-start gap-3">
            <AlertTriangle className="w-6 h-6 text-[#F07171] shrink-0 mt-0.5" aria-hidden="true" />
            <div className="space-y-1">
              <div className="font-mono-tabular text-[11px] uppercase tracking-wider text-[#E0A43E]">
                Datapad Diagnostics Recovery
              </div>
              <h1 className="font-display text-xl font-bold text-white">
                Holo-Core Interrupted
              </h1>
              <p className="text-xs text-[#94A3B8] leading-relaxed">
                {this.state.errorMessage}
              </p>
            </div>
          </div>

          <div className="flex flex-col gap-2.5 pt-2">
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="min-h-[46px] inline-flex items-center justify-center gap-2 rounded-xl bg-[#E0A43E] px-4 text-sm font-bold text-[#0B0F14] hover:bg-[#EBBA61]"
            >
              <RefreshCw className="w-4 h-4 shrink-0" aria-hidden="true" />
              Reload Datapad
            </button>

            <button
              type="button"
              onClick={this.handleExportSaves}
              className="min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl border border-[#2C3A4F] bg-[#16202C] px-4 text-xs font-semibold text-[#E6EDF5] hover:border-[#38BDF8]"
            >
              <Download className="w-4 h-4 shrink-0" aria-hidden="true" />
              Export Emergency Save Backup (.json)
            </button>

            <button
              type="button"
              onClick={this.handleResetActiveSlot}
              className="min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl border border-[#F07171]/40 bg-[#231419] px-4 text-xs font-semibold text-[#FCA5A5] hover:bg-[#2E1A21]"
            >
              <Trash2 className="w-4 h-4 shrink-0" aria-hidden="true" />
              Clear Active Save Slots &amp; Recover
            </button>
          </div>
        </div>
      </div>
    );
  }
}
