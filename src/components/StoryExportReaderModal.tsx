import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  AlertCircle,
  BookMarked,
  BookOpen,
  Check,
  CheckCircle2,
  Copy,
  Download,
  FileCode2,
  FileText,
  Loader2,
  Share2,
  X,
} from 'lucide-react';
import type { AuthoredLifeStory } from '../engine/narrativeEngine';
import {
  copyTextToClipboard,
  downloadTextFile,
  shareTextFileDetailed,
  type DownloadTextFileResult,
} from '../engine/fileDownload';
import { resolveAnimatedSceneImageUrl } from '../engine/visualAtmosphere';
import { LightboxCueBadge, useOptionalLightbox, type LightboxEntry } from './ImageLightbox';
import { playDatapadTone } from '../engine/sound';

export interface StoryExportReaderModalProps {
  open: boolean;
  story: AuthoredLifeStory | null;
  filename: string;
  characterName: string;
  autoDownload?: boolean;
  onClose: () => void;
}

interface StatusNotice {
  tone: 'loading' | 'success' | 'warn';
  text: string;
}

type ReaderViewMode = 'book' | 'raw' | 'markdown';
type ReaderFontMode = 'serif' | 'sans';

export const StoryExportReaderModal: React.FC<StoryExportReaderModalProps> = ({
  open,
  story,
  filename,
  characterName,
  autoDownload = true,
  onClose,
}) => {
  const [viewMode, setViewMode] = useState<ReaderViewMode>('book');
  const [fontMode, setFontMode] = useState<ReaderFontMode>('serif');
  const [saving, setSaving] = useState(false);
  const [savingMd, setSavingMd] = useState(false);
  const [sharing, setSharing] = useState(false);
  const [copied, setCopied] = useState(false);
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});
  const [downloadResult, setDownloadResult] = useState<DownloadTextFileResult | null>(null);
  const [statusNotice, setStatusNotice] = useState<StatusNotice | null>(null);
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const lightbox = useOptionalLightbox();

  const markdownFilename = useMemo(() => {
    if (/\.txt$/i.test(filename)) return filename.replace(/\.txt$/i, '.md');
    if (/\.md$/i.test(filename)) return filename;
    return `${filename}.md`;
  }, [filename]);

  const chapterIllustrations = useMemo(() => {
    if (!story) return [];
    return story.chapters.map((ch) => ({
      chapterId: ch.id,
      src: resolveAnimatedSceneImageUrl(ch.sceneKey ?? 'era_transition_dawn'),
      title: `Chapter ${ch.romanNumeral}: ${ch.title}`,
      subtitle: [ch.spanLabel, ch.locationCue || ch.eraLabel].filter(Boolean).join(' · '),
    }));
  }, [story]);

  const chapterGallery = useMemo<LightboxEntry[]>(
    () =>
      chapterIllustrations.map((item) => ({
        kind: 'image',
        src: item.src,
        alt: item.title,
        title: item.title,
        subtitle: item.subtitle,
        accentHex: '#D98A2B',
      })),
    [chapterIllustrations]
  );

  const jumpTargets = useMemo(() => {
    if (!story) return [];
    const items: Array<{ id: string; label: string }> = [];
    if (story.openingCrawl) {
      items.push({ id: 'crawl', label: 'Crawl' });
    }
    items.push(
      { id: 'prologue', label: 'Prologue' },
      ...story.chapters.map((ch) => ({
        id: `chapter_${ch.id}`,
        label: `Ch. ${ch.romanNumeral}`,
      })),
      { id: 'epilogue', label: 'Epilogue' }
    );
    if (story.dramatisPersonae.length > 0) {
      items.push({ id: 'dramatis', label: 'Cast' });
    }
    if (story.appendixSections.length > 0) {
      items.push({ id: 'appendix', label: 'Appendix' });
    }
    return items;
  }, [story]);

  useEffect(() => {
    if (!open || !story) return;
    let cancelled = false;
    setViewMode('book');
    setCopied(false);
    setFailedImages({});
    setDownloadResult(null);

    if (!autoDownload) {
      setStatusNotice({
        tone: 'warn',
        text: `Ready to save ${filename} or ${markdownFilename} — use the export controls below.`,
      });
      return;
    }

    setSaving(true);
    setStatusNotice({
      tone: 'loading',
      text: `Preparing and saving ${filename}...`,
    });

    void downloadTextFile(filename, story.text).then((result) => {
      if (cancelled) return;
      setSaving(false);
      setDownloadResult(result);
      setStatusNotice({
        tone: result.success ? 'success' : 'warn',
        text: result.locationHint,
      });
      playDatapadTone(result.success ? 'victory' : 'confirm');
    });

    return () => {
      cancelled = true;
    };
  }, [open, story, filename, markdownFilename, autoDownload]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open || !story) return null;

  const handleScrollToAnchor = (anchorId: string) => {
    setViewMode('book');
    window.requestAnimationFrame(() => {
      const container = scrollContainerRef.current;
      if (!container) return;
      const target = container.querySelector(`[data-story-anchor="${anchorId}"]`);
      if (target && 'scrollIntoView' in target) {
        target.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    });
  };

  const handleSaveTxt = async () => {
    setSaving(true);
    setStatusNotice({ tone: 'loading', text: `Saving ${filename}...` });
    const result = await downloadTextFile(filename, story.text);
    setSaving(false);
    setDownloadResult(result);
    setStatusNotice({
      tone: result.success ? 'success' : 'warn',
      text: result.locationHint,
    });
    playDatapadTone(result.success ? 'victory' : 'confirm');
  };

  const handleSaveMarkdown = async () => {
    setSavingMd(true);
    setStatusNotice({ tone: 'loading', text: `Saving formatted book ${markdownFilename}...` });
    const result = await downloadTextFile(markdownFilename, story.markdownText || story.text);
    setSavingMd(false);
    setDownloadResult(result);
    setStatusNotice({
      tone: result.success ? 'success' : 'warn',
      text: result.locationHint,
    });
    playDatapadTone(result.success ? 'victory' : 'confirm');
  };

  const handleShare = async () => {
    setSharing(true);
    const useMd = viewMode === 'markdown';
    const res = await shareTextFileDetailed(
      useMd ? markdownFilename : filename,
      useMd ? story.markdownText || story.text : story.text,
      `${characterName} — Galactic Novelization`
    );
    setSharing(false);
    if (res.shared) {
      playDatapadTone('victory');
      setStatusNotice({ tone: 'success', text: res.message });
    } else if (res.method === 'unavailable') {
      playDatapadTone('alert');
      setStatusNotice({ tone: 'warn', text: res.message });
    } else {
      setStatusNotice({ tone: 'warn', text: res.message });
    }
  };

  const handleCopy = async () => {
    const useMd = viewMode === 'markdown';
    const payload = useMd ? story.markdownText || story.text : story.text;
    const activeName = useMd ? markdownFilename : filename;
    const ok = await copyTextToClipboard(payload);
    if (ok) {
      setCopied(true);
      playDatapadTone('confirm');
      setStatusNotice({
        tone: 'success',
        text: `Copied full ${story.wordCount.toLocaleString()}-word novelization (${activeName}) to clipboard.`,
      });
      window.setTimeout(() => setCopied(false), 2400);
    } else {
      playDatapadTone('alert');
      setStatusNotice({
        tone: 'warn',
        text: 'Clipboard access was blocked — switch to .txt or .md view to select text manually.',
      });
    }
  };

  const crawlParagraphs = story.openingCrawl
    ? story.openingCrawl.split('\n\n').filter((p) => p.trim().length > 0)
    : [];

  const bannerStyles =
    statusNotice?.tone === 'success'
      ? 'border-[#3FA372]/35 bg-[#0D1A15] text-[#9BEBC5]'
      : statusNotice?.tone === 'loading'
        ? 'border-[#6BA8D9]/35 bg-[#0E1722] text-[#A8D8FF]'
        : 'border-[#D98A2B]/40 bg-[#1A140C] text-[#F4D18C]';

  const modalContent = (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Full Galactic Saga Reader and Export"
      data-testid="story-export-reader-modal"
      className="fixed inset-0 z-[90] flex items-end sm:items-center justify-center bg-[#04060A]/90 sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-2xl h-[94dvh] sm:h-[88dvh] flex flex-col rounded-t-2xl sm:rounded-xl border border-white/[0.12] bg-[#090B0E] text-[#ECEFF4] overflow-hidden shadow-2xl">
        {/* Mobile grab indicator */}
        <div className="sm:hidden pt-2 pb-1 flex justify-center bg-[#11151B] shrink-0">
          <div className="w-10 h-1 rounded-full bg-white/20" aria-hidden="true" />
        </div>

        {/* Compact Header */}
        <header className="shrink-0 border-b border-white/[0.09] bg-[#11151B] px-4 py-3 flex items-start justify-between gap-3">
          <div className="min-w-0 space-y-0.5">
            <div className="font-mono-tabular text-[11px] text-[#D98A2B] truncate">
              {filename} · {story.chapterCount} {story.chapterCount === 1 ? 'chapter' : 'chapters'} ·{' '}
              {story.wordCount.toLocaleString()} words · ~{story.readingMinutes} min
            </div>
            <h2 className="text-base font-bold text-[#ECEFF4] truncate">
              {characterName} — Galactic Novelization
            </h2>
            <div className="text-[11px] text-[#96A3B3] truncate">
              {story.chronicleStyleLabel}
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            data-testid="story-reader-close-btn"
            aria-label="Close Story Reader"
            className="min-h-[44px] min-w-[44px] shrink-0 inline-flex items-center justify-center rounded-lg border border-white/[0.12] bg-[#0D1117] text-[#96A3B3] hover:text-white hover:border-[#D98A2B]"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </header>

        {/* Live Save / Share Status Banner */}
        {statusNotice && (
          <div
            data-testid="story-reader-save-status"
            className={`shrink-0 border-b px-4 py-2 text-xs leading-snug flex items-start gap-2 ${bannerStyles}`}
          >
            {statusNotice.tone === 'loading' ? (
              <Loader2 className="w-3.5 h-3.5 mt-0.5 shrink-0 animate-spin" aria-hidden="true" />
            ) : statusNotice.tone === 'success' ? (
              <CheckCircle2 className="w-3.5 h-3.5 mt-0.5 shrink-0" aria-hidden="true" />
            ) : (
              <AlertCircle className="w-3.5 h-3.5 mt-0.5 shrink-0" aria-hidden="true" />
            )}
            <span className="min-w-0 break-words flex-1">{statusNotice.text}</span>
          </div>
        )}

        {/* Quick-Jump & View Mode Strip */}
        <div className="shrink-0 border-b border-white/[0.08] bg-[#0D1117] px-3 py-1.5 flex items-center justify-between gap-2">
          <div
            className="flex items-center gap-1 overflow-x-auto no-scrollbar min-w-0 flex-1"
            aria-label="Chapter quick jump"
          >
            {jumpTargets.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => handleScrollToAnchor(item.id)}
                className="min-h-[36px] px-2.5 rounded text-[11px] font-semibold text-[#96A3B3] hover:text-[#ECEFF4] hover:bg-white/[0.05] whitespace-nowrap shrink-0 transition-colors"
              >
                {item.label}
              </button>
            ))}
          </div>
          <div className="shrink-0 flex items-center border-l border-white/[0.1] pl-2 gap-1">
            <button
              type="button"
              data-testid="story-reader-mode-book"
              onClick={() => setViewMode('book')}
              className={`min-h-[36px] px-2 rounded text-[11px] font-semibold inline-flex items-center gap-1 whitespace-nowrap ${
                viewMode === 'book'
                  ? 'bg-[#D98A2B] text-[#090B0E]'
                  : 'text-[#96A3B3] hover:text-[#ECEFF4]'
              }`}
            >
              <BookOpen className="w-3 h-3" aria-hidden="true" />
              <span>Book</span>
            </button>
            <button
              type="button"
              data-testid="story-reader-mode-raw"
              onClick={() => setViewMode('raw')}
              className={`min-h-[36px] px-2 rounded text-[11px] font-semibold inline-flex items-center gap-1 whitespace-nowrap ${
                viewMode === 'raw'
                  ? 'bg-[#D98A2B] text-[#090B0E]'
                  : 'text-[#96A3B3] hover:text-[#ECEFF4]'
              }`}
            >
              <FileText className="w-3 h-3" aria-hidden="true" />
              <span>.txt</span>
            </button>
            <button
              type="button"
              data-testid="story-reader-mode-markdown"
              onClick={() => setViewMode('markdown')}
              className={`min-h-[36px] px-2 rounded text-[11px] font-semibold inline-flex items-center gap-1 whitespace-nowrap ${
                viewMode === 'markdown'
                  ? 'bg-[#D98A2B] text-[#090B0E]'
                  : 'text-[#96A3B3] hover:text-[#ECEFF4]'
              }`}
            >
              <FileCode2 className="w-3 h-3" aria-hidden="true" />
              <span>.md</span>
            </button>
          </div>
        </div>

        {/* Scrollable Story Body */}
        <div
          ref={scrollContainerRef}
          className="flex-1 min-h-0 overflow-y-auto overscroll-y-contain touch-pan-y px-4 py-5 sm:px-6"
        >
          {viewMode === 'raw' ? (
            <pre
              data-testid="story-reader-raw-text"
              className="whitespace-pre-wrap break-words font-mono text-[12px] leading-relaxed text-[#CBD5E1] select-text"
            >
              {story.text}
            </pre>
          ) : viewMode === 'markdown' ? (
            <pre
              data-testid="story-reader-markdown-text"
              className="whitespace-pre-wrap break-words font-mono text-[12px] leading-relaxed text-[#CBD5E1] select-text"
            >
              {story.markdownText || story.text}
            </pre>
          ) : (
            <article
              data-testid="story-reader-book-view"
              className="max-w-prose mx-auto space-y-8 pb-6 select-text"
            >
              {/* Cover / Title Page Block & Typography Toggle */}
              <div className="border-b border-white/[0.1] pb-6 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="font-mono-tabular text-[11px] uppercase tracking-[0.14em] text-[#D98A2B]">
                    {story.subtitle}
                  </div>
                  <div
                    role="group"
                    aria-label="Reader typography"
                    className="inline-flex items-center rounded-md border border-white/[0.12] bg-[#0D1117] p-0.5 shrink-0"
                  >
                    <button
                      type="button"
                      data-testid="story-reader-font-serif"
                      onClick={() => setFontMode('serif')}
                      className={`min-h-[40px] px-2.5 rounded text-[11px] font-semibold transition-colors ${
                        fontMode === 'serif'
                          ? 'bg-[#D98A2B] text-[#090B0E]'
                          : 'text-[#96A3B3] hover:text-[#ECEFF4]'
                      }`}
                    >
                      Book Serif
                    </button>
                    <button
                      type="button"
                      data-testid="story-reader-font-sans"
                      onClick={() => setFontMode('sans')}
                      className={`min-h-[40px] px-2.5 rounded text-[11px] font-semibold transition-colors ${
                        fontMode === 'sans'
                          ? 'bg-[#D98A2B] text-[#090B0E]'
                          : 'text-[#96A3B3] hover:text-[#ECEFF4]'
                      }`}
                    >
                      Datapad Sans
                    </button>
                  </div>
                </div>

                <div className="space-y-1.5 pt-1">
                  <h1
                    data-testid="story-reader-novel-title"
                    className={`${
                      fontMode === 'serif' ? 'font-novel-serif' : ''
                    } text-2xl sm:text-3xl font-bold tracking-tight text-[#F6EFE2] leading-tight`}
                  >
                    {story.novelTitle || `${characterName}: A Galactic Chronicle`}
                  </h1>
                  {story.novelSubtitle && (
                    <p
                      data-testid="story-reader-novel-subtitle"
                      className={`${
                        fontMode === 'serif' ? 'font-novel-serif' : ''
                      } text-sm sm:text-base italic text-[#D9A24B]`}
                    >
                      {story.novelSubtitle}
                    </p>
                  )}
                </div>

                {story.epigraph && (
                  <blockquote
                    className={`${
                      fontMode === 'serif' ? 'font-novel-serif text-[13.5px]' : 'text-xs'
                    } border-t border-b border-white/[0.08] py-3 italic text-[#B6C3D4] leading-relaxed`}
                  >
                    {story.epigraph}
                  </blockquote>
                )}
              </div>

              {/* Star Wars Opening Crawl */}
              {crawlParagraphs.length > 0 && (
                <section
                  data-story-anchor="crawl"
                  data-testid="story-reader-opening-crawl"
                  className="rounded-xl border border-[#D98A2B]/25 bg-gradient-to-b from-[#060911] via-[#080B13] to-[#0B0F18] px-5 py-5 space-y-3.5 scroll-mt-4"
                >
                  <div className="font-mono-tabular text-[11px] tracking-[0.06em] text-[#7EC4F8]">
                    {crawlParagraphs[0]}
                  </div>
                  <div className="space-y-3 text-[14px] leading-[1.74] font-medium text-[#F3D184] tracking-[0.01em]">
                    {crawlParagraphs.slice(1).map((para, idx) => (
                      <p key={idx}>{para}</p>
                    ))}
                  </div>
                </section>
              )}

              {/* Prologue */}
              <section data-story-anchor="prologue" className="space-y-3.5 scroll-mt-4">
                <div className="font-mono-tabular text-[11px] uppercase tracking-[0.15em] text-[#D98A2B]">
                  Prologue
                </div>
                <div
                  className={
                    fontMode === 'serif'
                      ? 'font-novel-serif space-y-4 text-[15.5px] sm:text-[16px] leading-[1.82] text-[#E6E0D4]'
                      : 'space-y-3.5 text-[14.5px] leading-[1.76] text-[#DCE4EE]'
                  }
                >
                  {story.prologue.split('\n\n').map((para, idx) =>
                    para.trim() === '* * *' ? (
                      <div key={idx} className="novel-scene-break" aria-hidden="true">
                        * * *
                      </div>
                    ) : (
                      <p key={idx} className={idx === 0 && fontMode === 'serif' ? 'novel-dropcap' : undefined}>
                        {para}
                      </p>
                    )
                  )}
                </div>
              </section>

              {/* Chapters with Illustrated Plates & Epigraphs */}
              {story.chapters.map((ch, chapterIdx) => {
                const illustration = chapterIllustrations[chapterIdx];
                const imgBroken = Boolean(failedImages[ch.id]);
                const firstProseIdx = ch.paragraphs.findIndex((p) => p.trim() !== '* * *');
                return (
                  <section
                    key={ch.id}
                    data-story-anchor={`chapter_${ch.id}`}
                    className="border-t border-white/[0.08] pt-7 space-y-4 scroll-mt-4"
                  >
                    <div className="space-y-1">
                      <div className="font-mono-tabular text-[11px] uppercase tracking-[0.14em] text-[#D98A2B]">
                        Chapter {ch.romanNumeral} · {ch.spanLabel}
                      </div>
                      <h3
                        className={`${
                          fontMode === 'serif' ? 'font-novel-serif text-xl sm:text-2xl' : 'text-base sm:text-lg'
                        } font-bold text-[#F6EFE2]`}
                      >
                        {ch.title}
                      </h3>
                      {ch.locationCue && (
                        <div className="font-mono-tabular text-[11px] text-[#8D9EB3]">
                          {ch.locationCue}
                        </div>
                      )}
                    </div>

                    {/* Chapter Widescreen Scene Plate (Clickable Lightbox) */}
                    {illustration && (
                      <button
                        type="button"
                        data-testid={`story-chapter-art-${ch.id}`}
                        onClick={() => {
                          if (!imgBroken && lightbox) {
                            lightbox.openLightbox(chapterGallery, chapterIdx);
                          }
                        }}
                        aria-label={`Enlarge Chapter ${ch.romanNumeral} illustration: ${ch.title}`}
                        className="group relative block w-full overflow-hidden rounded-xl border border-white/[0.1] bg-[#0B0F17] text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-[#D98A2B]"
                      >
                        <div className="relative aspect-[16/9] max-h-[210px] w-full overflow-hidden bg-gradient-to-br from-[#121826] via-[#0B0F17] to-[#1A1410]">
                          {!imgBroken ? (
                            <img
                              src={illustration.src}
                              alt={`Chapter ${ch.romanNumeral}: ${ch.title}`}
                              loading="lazy"
                              referrerPolicy="no-referrer"
                              onError={() =>
                                setFailedImages((prev) => ({ ...prev, [ch.id]: true }))
                              }
                              className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                            />
                          ) : (
                            <div className="h-full w-full flex items-center justify-center px-4 text-center">
                              <span className="font-mono-tabular text-[11px] uppercase tracking-[0.16em] text-[#96A3B3]">
                                Chapter {ch.romanNumeral} · {ch.title}
                              </span>
                            </div>
                          )}
                          <div
                            className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#090B0E]/90 via-[#090B0E]/20 to-transparent"
                            aria-hidden="true"
                          />
                          {!imgBroken && lightbox && <LightboxCueBadge />}
                          <div className="pointer-events-none absolute bottom-2.5 left-3 right-12 flex items-center justify-between gap-2">
                            <span className="font-mono-tabular text-[10px] uppercase tracking-[0.14em] text-[#E6EDF5]/90 truncate">
                              {ch.locationCue || ch.eraLabel}
                            </span>
                          </div>
                        </div>
                      </button>
                    )}

                    {/* Chapter Epigraph */}
                    {ch.epigraph && (
                      <blockquote
                        className={`${
                          fontMode === 'serif' ? 'font-novel-serif text-[13px]' : 'text-[12px]'
                        } border-t border-b border-white/[0.07] py-2.5 italic text-[#A8B6C8] leading-relaxed`}
                      >
                        {ch.epigraph}
                      </blockquote>
                    )}

                    <div
                      className={
                        fontMode === 'serif'
                          ? 'font-novel-serif space-y-4 text-[15.5px] sm:text-[16px] leading-[1.82] text-[#E6E0D4]'
                          : 'space-y-3.5 text-[14.5px] leading-[1.76] text-[#DCE4EE]'
                      }
                    >
                      {ch.paragraphs.map((para, idx) =>
                        para.trim() === '* * *' ? (
                          <div key={idx} className="novel-scene-break" aria-hidden="true">
                            * * *
                          </div>
                        ) : (
                          <p
                            key={idx}
                            className={idx === firstProseIdx && fontMode === 'serif' ? 'novel-dropcap' : undefined}
                          >
                            {para}
                          </p>
                        )
                      )}
                    </div>
                  </section>
                );
              })}

              {/* Epilogue */}
              <section
                data-story-anchor="epilogue"
                className="border-t border-white/[0.1] pt-7 space-y-3.5 scroll-mt-4"
              >
                <div className="space-y-0.5">
                  <div className="font-mono-tabular text-[11px] uppercase tracking-[0.14em] text-[#D98A2B]">
                    Epilogue
                  </div>
                  <h3
                    className={`${
                      fontMode === 'serif' ? 'font-novel-serif text-xl sm:text-2xl' : 'text-base sm:text-lg'
                    } font-bold text-[#F6EFE2]`}
                  >
                    Bloodline, Relics &amp; Galactic Echo
                  </h3>
                </div>
                <div
                  className={
                    fontMode === 'serif'
                      ? 'font-novel-serif space-y-4 text-[15.5px] sm:text-[16px] leading-[1.82] text-[#E6E0D4]'
                      : 'space-y-3.5 text-[14.5px] leading-[1.76] text-[#DCE4EE]'
                  }
                >
                  {story.epilogue.split('\n\n').map((para, idx) =>
                    para.trim() === '* * *' ? (
                      <div key={idx} className="novel-scene-break" aria-hidden="true">
                        * * *
                      </div>
                    ) : (
                      <p key={idx}>{para}</p>
                    )
                  )}
                </div>
              </section>

              {/* Dramatis Personae */}
              {story.dramatisPersonae.length > 0 && (
                <section
                  data-story-anchor="dramatis"
                  className="border-t border-white/[0.1] pt-6 space-y-3 scroll-mt-4"
                >
                  <div className="font-mono-tabular text-[11px] uppercase tracking-[0.14em] text-[#6BA8D9]">
                    Dramatis Personae
                  </div>
                  <ul className="divide-y divide-white/[0.07] rounded-lg border border-white/[0.08] bg-[#0D1117] px-3.5 py-1 text-xs text-[#CBD5E1] leading-relaxed">
                    {story.dramatisPersonae.map((entry, idx) => (
                      <li key={idx} className="py-2">
                        {entry}
                      </li>
                    ))}
                  </ul>
                </section>
              )}

              {/* Story Engine & Archive Appendix */}
              {story.appendixSections.length > 0 && (
                <section
                  data-story-anchor="appendix"
                  className="border-t border-[#D98A2B]/30 pt-6 space-y-5 scroll-mt-4"
                >
                  <div className="space-y-0.5">
                    <div className="font-mono-tabular text-[11px] uppercase tracking-[0.16em] text-[#D98A2B]">
                      Chronicle &amp; Archive Appendix
                    </div>
                    <p className="text-xs text-[#8D9EB3]">
                      Complete structured record of character dossier, battle scars, living memories, delayed ripples, and armada assets included in both your .txt and .md exports.
                    </p>
                  </div>
                  <div className="space-y-4">
                    {story.appendixSections.map((sec) => (
                      <div
                        key={sec.id}
                        className="rounded-lg border border-white/[0.08] bg-[#11151B] p-3.5 space-y-2"
                      >
                        <h4 className="font-mono-tabular text-[11px] font-bold uppercase tracking-wider text-[#F4D18C]">
                          {sec.title}
                        </h4>
                        <ul className="space-y-1.5 text-xs text-[#C6D2E0] leading-relaxed">
                          {sec.lines.map((line, i) => (
                            <li key={i} className="break-words">
                              • {line}
                            </li>
                          ))}
                        </ul>
                      </div>
                    ))}
                  </div>
                </section>
              )}
            </article>
          )}
        </div>

        {/* Sticky Thumb-Zone Action Bar */}
        <footer className="shrink-0 border-t border-white/[0.1] bg-[#11151B] px-3 pt-2.5 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            <button
              type="button"
              data-testid="story-reader-save-btn"
              disabled={saving}
              onClick={handleSaveTxt}
              className="min-h-[44px] px-2.5 rounded-lg bg-[#D98A2B] hover:bg-[#E59C40] text-[#090B0E] text-xs font-bold inline-flex items-center justify-center gap-1.5 disabled:opacity-60 transition-colors"
            >
              {saving ? (
                <Loader2 className="w-4 h-4 animate-spin shrink-0" aria-hidden="true" />
              ) : (
                <Download className="w-4 h-4 shrink-0" aria-hidden="true" />
              )}
              <span className="truncate">Save .txt</span>
            </button>

            <button
              type="button"
              data-testid="story-reader-save-md-btn"
              disabled={savingMd}
              onClick={handleSaveMarkdown}
              className="min-h-[44px] px-2.5 rounded-lg border border-[#D98A2B]/45 bg-[#19140E] hover:border-[#D98A2B] text-[#F4D18C] text-xs font-bold inline-flex items-center justify-center gap-1.5 disabled:opacity-60 transition-colors"
            >
              {savingMd ? (
                <Loader2 className="w-4 h-4 animate-spin shrink-0" aria-hidden="true" />
              ) : (
                <BookMarked className="w-4 h-4 shrink-0" aria-hidden="true" />
              )}
              <span className="truncate">Save .md</span>
            </button>

            <button
              type="button"
              data-testid="story-reader-share-btn"
              disabled={sharing}
              onClick={handleShare}
              className="min-h-[44px] px-2.5 rounded-lg border border-[#6BA8D9]/45 bg-[#101822] hover:border-[#6BA8D9] text-[#A8D8FF] text-xs font-bold inline-flex items-center justify-center gap-1.5 disabled:opacity-60 transition-colors"
            >
              {sharing ? (
                <Loader2 className="w-4 h-4 animate-spin shrink-0" aria-hidden="true" />
              ) : (
                <Share2 className="w-4 h-4 shrink-0" aria-hidden="true" />
              )}
              <span className="truncate">Share</span>
            </button>

            <button
              type="button"
              data-testid="story-reader-copy-btn"
              onClick={handleCopy}
              className="min-h-[44px] px-2.5 rounded-lg border border-white/[0.14] bg-[#0D1117] hover:border-[#D98A2B] text-[#ECEFF4] text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-colors"
            >
              {copied ? (
                <Check className="w-4 h-4 text-[#3FA372] shrink-0" aria-hidden="true" />
              ) : (
                <Copy className="w-4 h-4 text-[#D98A2B] shrink-0" aria-hidden="true" />
              )}
              <span className="truncate">{copied ? 'Copied!' : 'Copy'}</span>
            </button>
          </div>
          {downloadResult?.inIframe && (
            <div className="mt-2 flex justify-center">
              <a
                href={downloadResult.dataUrl}
                download={downloadResult.filename}
                target="_blank"
                rel="noopener noreferrer"
                className="text-[11px] font-semibold text-[#F4D18C] underline underline-offset-2"
              >
                Open {downloadResult.filename} Download in New Tab
              </a>
            </div>
          )}
        </footer>
      </div>
    </div>
  );

  return typeof document !== 'undefined' ? createPortal(modalContent, document.body) : modalContent;
};
