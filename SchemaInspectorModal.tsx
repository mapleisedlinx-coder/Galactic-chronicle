import React, { useState } from 'react';
import { Check, Copy, X } from 'lucide-react';
import { BASE_CATALOG, MASTER_SCHEMAS } from '../engine/catalog';
import type { GameCatalog } from '../engine/types';

type SchemaTab =
  | 'eras'
  | 'factions'
  | 'jobs'
  | 'events'
  | 'transitions'
  | 'planets'
  | 'starships'
  | 'forcePowers'
  | 'careerMilestones';

interface SchemaInspectorModalProps {
  open: boolean;
  catalog?: GameCatalog;
  activeEraId?: string;
  onClose: () => void;
}

export const SchemaInspectorModal: React.FC<SchemaInspectorModalProps> = ({
  open,
  catalog = BASE_CATALOG,
  activeEraId,
  onClose,
}) => {
  const [activeTab, setActiveTab] = useState<SchemaTab>('planets');
  const [viewMode, setViewMode] = useState<'schema' | 'sample'>('sample');
  const [copied, setCopied] = useState(false);

  if (!open) return null;

  const jobsLabel = activeEraId ? `jobs_${activeEraId}.json` : 'jobs_[era_id].json';
  const eventsLabel = activeEraId ? `events_${activeEraId}.json` : 'events_[era_id].json';

  const tabLabels: { id: SchemaTab; label: string; count: number }[] = [
    { id: 'eras', label: 'eras.json', count: catalog.eras.length },
    { id: 'factions', label: 'factions.json', count: catalog.factions.length },
    { id: 'jobs', label: jobsLabel, count: catalog.jobs.length },
    { id: 'events', label: eventsLabel, count: catalog.events.length },
    { id: 'transitions', label: 'transitions.json', count: catalog.transitions.length },
    { id: 'planets', label: 'planets.json', count: (catalog.planets ?? []).length },
    { id: 'starships', label: 'starships.json', count: (catalog.starships ?? []).length },
    { id: 'forcePowers', label: 'force_powers.json', count: (catalog.forcePowers ?? []).length },
    {
      id: 'careerMilestones',
      label: 'career_milestones.json',
      count: (catalog.careerMilestones ?? []).length,
    },
  ];

  const hasMasterSchema =
    activeTab === 'eras' ||
    activeTab === 'factions' ||
    activeTab === 'jobs' ||
    activeTab === 'events';
  const payload =
    viewMode === 'schema' && hasMasterSchema
      ? MASTER_SCHEMAS[activeTab]
      : catalog[activeTab];

  const serialized = JSON.stringify(payload, null, 2);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(serialized);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard may be unavailable in restricted frames
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="schema-modal-title"
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/80 sm:p-6"
    >
      <div className="flex flex-col w-full max-w-3xl max-h-[90dvh] rounded-t-2xl sm:rounded-2xl border border-[#253142] bg-[#111720] text-[#E6EDF5] shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between gap-4 px-5 py-4 border-b border-[#1E2937]">
          <div className="min-w-0">
            <h2 id="schema-modal-title" className="font-display text-2xl font-bold tracking-wide text-[#F1F5F9]">
              Master JSON Schemas & Live Data
            </h2>
            <p className="text-xs text-[#94A3B8] mt-0.5">
              Dynamic per-era jobs, branching events, and era transitions strictly separated from engine logic
            </p>
          </div>
          <button
            type="button"
            aria-label="Close schema inspector"
            onClick={onClose}
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg text-[#94A3B8] hover:bg-[#19222E] hover:text-white shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3 border-b border-[#1E2937] bg-[#0D131B]">
          <div className="flex flex-wrap items-center gap-1" role="tablist" aria-label="Schema files">
            {tabLabels.map((tab) => (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={activeTab === tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`min-h-[40px] px-3 rounded-lg font-mono-tabular text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  activeTab === tab.id
                    ? 'bg-[#E0A43E] text-[#0B0F14]'
                    : 'text-[#94A3B8] hover:text-[#E6EDF5] hover:bg-[#19222E]'
                }`}
              >
                {tab.label} ({tab.count})
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2">
            <div className="flex items-center p-0.5 rounded-lg bg-[#161F2B] border border-[#253142]">
              <button
                type="button"
                onClick={() => setViewMode('schema')}
                className={`min-h-[36px] px-3 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                  viewMode === 'schema'
                    ? 'bg-[#253142] text-white'
                    : 'text-[#94A3B8] hover:text-white'
                }`}
              >
                JSON Schema
              </button>
              <button
                type="button"
                onClick={() => setViewMode('sample')}
                className={`min-h-[36px] px-3 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                  viewMode === 'sample'
                    ? 'bg-[#253142] text-white'
                    : 'text-[#94A3B8] hover:text-white'
                }`}
              >
                Live Data
              </button>
            </div>
            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex items-center gap-1.5 min-h-[40px] px-3 rounded-lg border border-[#253142] bg-[#161F2B] text-xs font-medium text-[#E6EDF5] hover:bg-[#1E2A3A] whitespace-nowrap shrink-0"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-[#4EBA87]" /> : <Copy className="w-3.5 h-3.5" />}
              {copied ? 'Copied' : 'Copy'}
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-5 bg-[#0A0E14]">
          <pre className="font-mono text-xs leading-relaxed text-[#CBD5E1] whitespace-pre-wrap break-words">
            {serialized}
          </pre>
        </div>
      </div>
    </div>
  );
};
