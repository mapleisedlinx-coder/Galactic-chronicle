import React, { useMemo, useState } from 'react';
import { BookOpen, Check, Copy, Download, ExternalLink, Film, Milestone, Pause, Play, Share2, X } from 'lucide-react';
import type { CharacterState, GameCatalog } from '../engine/types';
import { compileSagaHolocron } from '../engine/engine';
import { exportLifeStoryText } from '../engine/galacticExpansion';
import {
  buildLifeStoryFilename,
  canShareTextFile,
  downloadTextFile,
  shareTextFile,
  type DownloadTextFileResult,
} from '../engine/fileDownload';
import { playDatapadTone } from '../engine/sound';

interface SagaHolocronViewProps {
  state: CharacterState;
  catalog: GameCatalog;
  inline?: boolean;
  onClose?: () => void;
  breadcrumbBar?: React.ReactNode;
}

export const SagaHolocronView: React.FC<SagaHolocronViewProps> = ({
  state,
  catalog,
  inline = false,
  onClose,
  breadcrumbBar,
}) => {
  const [tab, setTab] = useState<'crawl' | 'episodes' | 'timeline'>('crawl');
  const [crawlPlaying, setCrawlPlaying] = useState(true);
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [copiedTxt, setCopiedTxt] = useState(false);
  const [downloadResult, setDownloadResult] = useState<DownloadTextFileResult | null>(null);

  const holocron = useMemo(() => compileSagaHolocron(state, catalog), [state, catalog]);
  const storyTxt = useMemo(() => exportLifeStoryText(state, catalog), [state, catalog]);
  const storyFilename = useMemo(
    () => buildLifeStoryFilename(state.name, Math.max(1, state.generation ?? 1)),
    [state.name, state.generation]
  );

  const activeNode =
    holocron.timelineNodes.find((n) => n.id === selectedNodeId) ??
    holocron.timelineNodes[holocron.timelineNodes.length - 1] ??
    null;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(holocron.shareableMarkdown);
      setCopied(true);
      playDatapadTone('holonet');
      setTimeout(() => setCopied(false), 2200);
    } catch {
      setCopied(false);
    }
  };

  const handleCopyTxt = async () => {
    try {
      await navigator.clipboard.writeText(storyTxt);
      setCopiedTxt(true);
      playDatapadTone('confirm');
      setTimeout(() => setCopiedTxt(false), 2200);
    } catch {
      setCopiedTxt(false);
    }
  };

  const handleDownloadStory = async () => {
    const result = await downloadTextFile(storyFilename, storyTxt);
    playDatapadTone('victory');
    setDownloadResult(result);
  };

  const handleShareStory = async () => {
    const shared = await shareTextFile(storyFilename, storyTxt, `${state.name} — Galactic Chronicle`);
    if (shared) {
      playDatapadTone('confirm');
    }
  };

  return (
    <div
      data-testid={inline ? 'saga-holocron-inline' : undefined}
      className={
        inline
          ? 'w-full flex flex-col rounded-2xl border border-[#243449] bg-[#090E16] text-white overflow-hidden'
          : 'w-full max-w-3xl max-h-[92dvh] flex flex-col rounded-t-3xl sm:rounded-2xl border border-[#243449] bg-[#090E16] text-white overflow-hidden'
      }
    >
      {!inline && (
        <div className="sm:hidden pt-2.5 pb-1 flex justify-center bg-[#0F1622]">
          <div className="w-10 h-1.5 rounded-full bg-[#334155]" aria-hidden="true" />
        </div>
      )}
      {breadcrumbBar}

      <header className="shrink-0 border-b border-[#1C2736] bg-[#0F1622] px-4 py-3.5 sm:px-5 flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="font-mono-tabular text-[11px] text-[#E0A43E] truncate">
            {holocron.sagaHeader} · {holocron.timelineNodes.length} Recorded Milestones
          </div>
          <h2 className="text-base sm:text-lg font-bold text-white truncate">
            {holocron.currentEpisodeTitle}
          </h2>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleCopy}
            className="min-h-[44px] px-3 rounded-lg border border-[#243449] bg-[#101824] text-xs font-semibold text-[#E2E8F0] hover:border-[#E0A43E] inline-flex items-center gap-1.5 whitespace-nowrap"
          >
            {copied ? (
              <Check className="w-3.5 h-3.5 text-[#6EE7B7]" aria-hidden="true" />
            ) : (
              <Copy className="w-3.5 h-3.5 text-[#E0A43E]" aria-hidden="true" />
            )}
            <span>{copied ? 'Copied' : 'Copy Saga'}</span>
          </button>
          <button
            type="button"
            data-testid="saga-download-txt-btn"
            onClick={handleDownloadStory}
            className="min-h-[44px] px-3 rounded-lg bg-[#E0A43E] text-[#090D12] hover:bg-[#EBBA61] text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Download (.txt)</span>
          </button>
          {!inline && onClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Close Saga Holocron"
              className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-lg border border-[#243449] bg-[#101824] text-[#94A3B8] hover:text-white"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          )}
        </div>
      </header>
      {downloadResult && (
        <div
          data-testid="saga-download-status"
          className="shrink-0 border-b border-[#243449] bg-[#0F1B2B] px-4 py-2.5 text-xs text-[#E2E8F0] flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
        >
          <span className="leading-relaxed break-words sm:flex-1">{downloadResult.locationHint}</span>
          <div className="flex flex-wrap items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={handleCopyTxt}
              className="min-h-[36px] px-2.5 rounded-lg border border-[#2B435E] bg-[#101824] text-[11px] font-semibold text-[#E2E8F0] hover:border-[#E0A43E] inline-flex items-center gap-1"
            >
              {copiedTxt ? <Check className="w-3 h-3 text-[#6EE7B7]" aria-hidden="true" /> : <Copy className="w-3 h-3 text-[#E0A43E]" aria-hidden="true" />}
              <span>{copiedTxt ? 'Copied' : 'Copy (.txt)'}</span>
            </button>
            {canShareTextFile() && (
              <button
                type="button"
                onClick={handleShareStory}
                className="min-h-[36px] px-2.5 rounded-lg border border-[#38BDF8]/50 bg-[#0F2030] text-[11px] font-semibold text-[#9ED8FF] inline-flex items-center gap-1"
              >
                <Share2 className="w-3 h-3" aria-hidden="true" />
                <span>Share / Save As</span>
              </button>
            )}
            <a
              href={downloadResult.dataUrl}
              download={downloadResult.filename}
              target="_blank"
              rel="noopener noreferrer"
              className="min-h-[36px] px-2.5 rounded-lg border border-[#E0A43E]/55 bg-[#1B1710] text-[11px] font-semibold text-[#F4D18C] hover:border-[#E0A43E] inline-flex items-center gap-1"
            >
              <ExternalLink className="w-3 h-3" aria-hidden="true" />
              <span>Save in New Tab</span>
            </a>
            <button
              type="button"
              onClick={() => setDownloadResult(null)}
              aria-label="Dismiss download notice"
              className="min-h-[36px] min-w-[36px] inline-flex items-center justify-center rounded-lg border border-[#243449] bg-[#101824] text-[#94A3B8] hover:text-white"
            >
              <X className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>
        </div>
      )}

        {/* Sub-Tabs */}
        <div className="shrink-0 border-b border-[#1C2736] bg-[#0D141F] px-4 py-2 flex items-center gap-2 overflow-x-auto">
          <button
            type="button"
            onClick={() => {
              playDatapadTone('holonet');
              setTab('crawl');
            }}
            className={`min-h-[44px] px-3.5 rounded-lg text-xs font-semibold whitespace-nowrap inline-flex items-center gap-1.5 ${
              tab === 'crawl'
                ? 'bg-[#E0A43E] text-[#090D12] font-bold'
                : 'border border-[#243449] bg-[#101824] text-[#CBD5E1]'
            }`}
          >
            <Film className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Opening Crawl</span>
          </button>
          <button
            type="button"
            onClick={() => {
              playDatapadTone('nav');
              setTab('episodes');
            }}
            className={`min-h-[44px] px-3.5 rounded-lg text-xs font-semibold whitespace-nowrap inline-flex items-center gap-1.5 ${
              tab === 'episodes'
                ? 'bg-[#E0A43E] text-[#090D12] font-bold'
                : 'border border-[#243449] bg-[#101824] text-[#CBD5E1]'
            }`}
          >
            <BookOpen className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Saga Chapters ({holocron.chapters.length})</span>
          </button>
          <button
            type="button"
            onClick={() => {
              playDatapadTone('nav');
              setTab('timeline');
            }}
            className={`min-h-[44px] px-3.5 rounded-lg text-xs font-semibold whitespace-nowrap inline-flex items-center gap-1.5 ${
              tab === 'timeline'
                ? 'bg-[#E0A43E] text-[#090D12] font-bold'
                : 'border border-[#243449] bg-[#101824] text-[#CBD5E1]'
            }`}
          >
            <Milestone className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Life Timeline</span>
          </button>
        </div>

        <div className={inline ? 'p-4 sm:p-5' : 'flex-1 overflow-y-auto p-4 sm:p-6'}>
          {tab === 'crawl' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs text-[#94A3B8]">
                  Dynamically generated from your live career, alliances, forged relics, and canon divergences.
                </p>
                <button
                  type="button"
                  onClick={() => setCrawlPlaying((p) => !p)}
                  className="min-h-[44px] px-3.5 rounded-lg border border-[#2C425E] bg-[#111C2C] text-xs font-semibold text-[#E0A43E] inline-flex items-center gap-1.5 shrink-0"
                >
                  {crawlPlaying ? (
                    <>
                      <Pause className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Flat Read Mode</span>
                    </>
                  ) : (
                    <>
                      <Play className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Perspective Mode</span>
                    </>
                  )}
                </button>
              </div>

              {/* Starfield Crawl Stage */}
              <div
                className="relative rounded-2xl border border-[#243449] bg-[#04060A] overflow-hidden px-5 py-8 sm:px-10 sm:py-10"
                style={{
                  backgroundImage:
                    'radial-gradient(1px 1px at 14% 22%, rgba(255,255,255,0.65), transparent), radial-gradient(1px 1px at 78% 18%, rgba(255,255,255,0.5), transparent), radial-gradient(1.5px 1.5px at 46% 68%, rgba(224,164,62,0.55), transparent), radial-gradient(1px 1px at 88% 76%, rgba(255,255,255,0.45), transparent)',
                }}
              >
                <div className="text-center text-xs sm:text-sm tracking-wide text-[#7DD3FC] mb-5">
                  A long time ago in a galaxy far, far away....
                </div>

                <div
                  className="mx-auto max-w-xl transition-transform duration-500"
                  style={
                    crawlPlaying
                      ? {
                          transform: 'perspective(360px) rotateX(14deg)',
                          transformOrigin: '50% 100%',
                        }
                      : undefined
                  }
                >
                  <div className="text-center space-y-1 mb-5">
                    <div className="font-mono-tabular text-xs font-bold tracking-[0.22em] text-[#E0A43E]">
                      {holocron.openingCrawlTitle}
                    </div>
                    <h3 className="text-lg sm:text-2xl font-extrabold tracking-wider text-[#F4C44E]">
                      {holocron.openingCrawlSubtitle}
                    </h3>
                  </div>

                  <div className="space-y-4 text-sm sm:text-base font-medium leading-relaxed text-[#F5D061] text-justify">
                    {holocron.openingCrawlParagraphs.map((para, idx) => (
                      <p key={idx}>{para}</p>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}

          {tab === 'episodes' && (
            <div className="space-y-4">
              {holocron.chapters.map((ch) => (
                <article
                  key={ch.episodeNumber}
                  className="rounded-xl border border-[#1E2C3E] bg-[#0F1622] p-4 sm:p-5 space-y-2.5"
                >
                  <div className="font-mono-tabular text-xs text-[#E0A43E]">
                    Episode {ch.episodeRoman} · {ch.eraTag} · {ch.ageRange}
                  </div>
                  <h3 className="text-base sm:text-lg font-bold text-white">{ch.title}</h3>
                  <p className="text-sm text-[#CBD5E1] leading-relaxed">{ch.prose}</p>
                  <div className="pt-2 border-t border-[#1B2738] text-xs text-[#94A3B8] space-y-1">
                    {ch.highlights.map((h, i) => (
                      <div key={i}>• {h}</div>
                    ))}
                  </div>
                </article>
              ))}
            </div>
          )}

          {tab === 'timeline' && (
            <div className="space-y-4">
              <div className="text-xs text-[#94A3B8]">
                Tap any turning point across {state.name}’s lifespan to inspect the Holocron entry.
              </div>

              {/* Horizontal Scrubber Ribbon */}
              <div className="flex items-stretch gap-2 overflow-x-auto pb-2">
                {holocron.timelineNodes.map((node) => {
                  const selected = activeNode?.id === node.id;
                  return (
                    <button
                      key={node.id}
                      type="button"
                      onClick={() => {
                        playDatapadTone('nav');
                        setSelectedNodeId(node.id);
                      }}
                      className={`min-h-[60px] min-w-[148px] max-w-[180px] shrink-0 text-left rounded-xl border p-3 transition-colors ${
                        selected
                          ? 'border-[#E0A43E] bg-[#1A1610] text-white'
                          : 'border-[#1E2C3E] bg-[#0F1622] text-[#CBD5E1] hover:border-[#334C6B]'
                      }`}
                    >
                      <div className="font-mono-tabular text-[11px] text-[#E0A43E]">
                        {node.yearLabel} · Age {node.age}
                      </div>
                      <div className="text-xs font-semibold truncate mt-0.5">{node.title}</div>
                    </button>
                  );
                })}
              </div>

              {activeNode && (
                <section className="rounded-xl border border-[#263850] bg-[#0F1622] p-4 sm:p-5 space-y-2">
                  <div className="font-mono-tabular text-xs text-[#7DD3FC]">
                    {activeNode.yearLabel} · Age {activeNode.age} · {activeNode.category.toUpperCase()}
                  </div>
                  <h3 className="text-base font-bold text-white">{activeNode.title}</h3>
                  <p className="text-sm text-[#CBD5E1] leading-relaxed">{activeNode.detail}</p>
                </section>
              )}
            </div>
          )}
        </div>
      </div>
  );
};

interface SagaHolocronCrawlModalProps {
  open: boolean;
  state: CharacterState;
  catalog: GameCatalog;
  onClose: () => void;
  breadcrumbBar?: React.ReactNode;
}

export const SagaHolocronCrawlModal: React.FC<SagaHolocronCrawlModalProps> = ({
  open,
  state,
  catalog,
  onClose,
  breadcrumbBar,
}) => {
  if (!open) return null;
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Saga Holocron & Opening Crawl"
      data-testid="saga-holocron-modal"
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#04070C]/90 sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <SagaHolocronView
        state={state}
        catalog={catalog}
        onClose={onClose}
        breadcrumbBar={breadcrumbBar}
      />
    </div>
  );
};
