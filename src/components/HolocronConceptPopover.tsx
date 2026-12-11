import React, { useEffect, useState } from 'react';
import { BookOpen, ChevronLeft, ChevronRight, X } from 'lucide-react';
import { getHolocronConcept, type HolocronConceptDef } from '../engine/chronicleSystems';
import { playDatapadTone } from '../engine/sound';

const CONCEPT_EVENT_NAME = 'gc:open-holocron-concept';
const MAX_NESTED_DEPTH = 3;

export function openHolocronConcept(termId: string): void {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent(CONCEPT_EVENT_NAME, { detail: { termId } }));
}

interface ConceptTokenProps {
  termId: string;
  label?: string;
  className?: string;
  asSpan?: boolean;
}

/**
 * Inline tap-to-inspect concept token modeled on Crusader Kings 3 nested tooltips.
 * Clicking/tapping opens the thumb-reachable Holocron Concept Sheet without pausing flow.
 */
export const ConceptToken: React.FC<ConceptTokenProps> = ({
  termId,
  label,
  className = '',
  asSpan = false,
}) => {
  const concept = getHolocronConcept(termId);
  const text = label ?? concept?.title ?? termId;
  const sharedClass = `inline-flex items-center gap-1 border-b border-dashed border-sky-400/70 text-sky-300 hover:text-sky-200 hover:border-sky-300 transition-colors active:scale-[0.97] cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-400/70 rounded-sm px-0.5 ${className}`;

  const handleTrigger = (e: React.SyntheticEvent) => {
    e.stopPropagation();
    e.preventDefault();
    playDatapadTone('tap');
    openHolocronConcept(termId);
  };

  if (asSpan) {
    return (
      <span
        role="button"
        tabIndex={0}
        data-testid={`concept-token-${termId}`}
        onClick={handleTrigger}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') handleTrigger(e);
        }}
        className={sharedClass}
        title={`Inspect: ${text}`}
      >
        <span>{text}</span>
      </span>
    );
  }

  return (
    <button
      type="button"
      data-testid={`concept-token-${termId}`}
      onClick={handleTrigger}
      className={sharedClass}
      title={`Inspect: ${text}`}
    >
      <span>{text}</span>
    </button>
  );
};

/**
 * Global thumb-reachable bottom inspection sheet (mobile) / anchored overlay (desktop)
 * supporting up to 3 levels of nested tap-through concept links.
 */
export const HolocronConceptSheet: React.FC = () => {
  const [stack, setStack] = useState<string[]>([]);

  useEffect(() => {
    const onOpen = (evt: Event) => {
      const detail = (evt as CustomEvent<{ termId?: string }>).detail;
      if (!detail?.termId || !getHolocronConcept(detail.termId)) return;
      setStack([detail.termId]);
    };
    window.addEventListener(CONCEPT_EVENT_NAME, onOpen);
    return () => window.removeEventListener(CONCEPT_EVENT_NAME, onOpen);
  }, []);

  useEffect(() => {
    if (stack.length === 0) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setStack([]);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [stack.length]);

  if (stack.length === 0) return null;

  const currentId = stack[stack.length - 1];
  const concept: HolocronConceptDef | null = getHolocronConcept(currentId);
  if (!concept) return null;

  const depth = stack.length;
  const canNestDeeper = depth < MAX_NESTED_DEPTH;
  const relatedConcepts = concept.relatedTerms
    .map((id) => getHolocronConcept(id))
    .filter((c): c is HolocronConceptDef => Boolean(c));

  return (
    <div
      data-testid="holocron-concept-sheet"
      className="fixed inset-0 z-[95] flex items-end sm:items-center justify-center bg-slate-950/75 backdrop-blur-sm p-2 sm:p-4"
      onClick={() => setStack([])}
      role="dialog"
      aria-modal="true"
      aria-label={`Holocron Concept: ${concept.title}`}
    >
      <div
        className="w-full max-w-md rounded-2xl border border-sky-400/35 bg-[#0D141F] text-slate-100 shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-2 px-4 py-3 border-b border-slate-800/90 bg-slate-900/70">
          <div className="flex items-center gap-2 min-w-0">
            {stack.length > 1 ? (
              <button
                type="button"
                onClick={() => {
                  playDatapadTone('tap');
                  setStack((prev) => prev.slice(0, -1));
                }}
                className="min-h-[44px] min-w-[44px] -ml-2 inline-flex items-center justify-center rounded-lg text-sky-300 hover:bg-sky-500/15 active:scale-[0.97]"
                aria-label="Back to previous concept"
              >
                <ChevronLeft className="w-5 h-5" />
              </button>
            ) : (
              <BookOpen className="w-4 h-4 text-sky-400 shrink-0" />
            )}
            <div className="min-w-0">
              <div className="text-[10px] font-mono uppercase tracking-[0.18em] text-sky-400">
                Holocron Codex · {concept.badge} · Depth {depth}/{MAX_NESTED_DEPTH}
              </div>
              <h3 className="text-base font-bold text-white truncate">{concept.title}</h3>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setStack([])}
            className="min-h-[44px] min-w-[44px] -mr-2 inline-flex items-center justify-center rounded-lg text-slate-400 hover:text-white hover:bg-slate-800/80 active:scale-[0.97]"
            aria-label="Close concept tooltip"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-4 space-y-3">
          <p className="text-sm text-slate-100 leading-relaxed font-medium">{concept.summary}</p>
          <p className="text-xs text-slate-300 leading-relaxed border-l-2 border-sky-400/40 pl-3">
            {concept.details}
          </p>

          {relatedConcepts.length > 0 && (
            <div className="pt-2 border-t border-slate-800/80">
              <div className="text-[10px] font-mono uppercase tracking-[0.16em] text-slate-400 mb-2">
                {canNestDeeper ? 'Inspect Connected Systems' : 'Maximum Nesting Depth Reached'}
              </div>
              <div className="grid grid-cols-1 gap-1.5">
                {relatedConcepts.map((rel) => (
                  <button
                    key={rel.id}
                    type="button"
                    disabled={!canNestDeeper}
                    onClick={() => {
                      if (!canNestDeeper) return;
                      playDatapadTone('tap');
                      setStack((prev) => [...prev, rel.id]);
                    }}
                    className={`min-h-[44px] w-full flex items-center justify-between gap-2 px-3 py-2 rounded-lg border text-left transition-colors active:scale-[0.98] ${
                      canNestDeeper
                        ? 'border-slate-700/80 bg-slate-900/60 hover:border-sky-400/50 hover:bg-sky-950/30 text-slate-100 cursor-pointer'
                        : 'border-slate-800/60 bg-slate-900/30 text-slate-500 cursor-not-allowed'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-semibold truncate">{rel.title}</div>
                      <div className="text-[11px] text-slate-400 truncate">{rel.badge}</div>
                    </div>
                    <ChevronRight className="w-4 h-4 text-sky-400 shrink-0" />
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
