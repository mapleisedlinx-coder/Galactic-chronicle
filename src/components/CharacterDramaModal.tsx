import React, { useEffect, useMemo, useState } from 'react';
import { ArrowRight, CheckCircle2, MessageSquare, Sparkles, X } from 'lucide-react';
import type { CharacterState, GameCatalog } from '../engine/types';
import {
  buildCharacterDramaScene,
  getDramaBeat2,
  resolveCharacterDramaScene,
  type CharacterDramaResolution,
  type CharacterDramaScene,
} from '../engine/characterDrama';
import { contactPortrait } from '../engine/contactPortrait';
import { playerPortrait } from '../engine/starlight';
import { getJobById } from '../engine/catalogIndex';
import { landscape } from '../engine/reimagined';
import { playDatapadTone } from '../engine/sound';
import { CharacterAvatar } from './CharacterAvatar';

interface CharacterDramaModalProps {
  open: boolean;
  state: CharacterState;
  catalog: GameCatalog;
  contactId: string | null;
  onCommit: (nextState: CharacterState, toastMsg: string) => void;
  onClose: () => void;
}

export const CharacterDramaModal: React.FC<CharacterDramaModalProps> = ({
  open,
  state,
  catalog,
  contactId,
  onCommit,
  onClose,
}) => {
  const liveScene = useMemo(() => {
    if (!open || !contactId) return null;
    return buildCharacterDramaScene(state, catalog, contactId);
  }, [open, state, catalog, contactId]);

  const [presentedScene, setPresentedScene] = useState<CharacterDramaScene | null>(null);
  const scene = presentedScene ?? liveScene;
  const [beat1ChoiceId, setBeat1ChoiceId] = useState<string | null>(null);
  const [beat1Reply, setBeat1Reply] = useState<string | null>(null);
  const [staleNotice, setStaleNotice] = useState('');
  const [resolution, setResolution] = useState<CharacterDramaResolution | null>(null);
  const [finalReply, setFinalReply] = useState<string | null>(null);

  useEffect(() => {
    setPresentedScene(null);
    setStaleNotice('');
    setBeat1ChoiceId(null);
    setBeat1Reply(null);
    setResolution(null);
    setFinalReply(null);
  }, [open, contactId, state.currentYear, state.id]);

  const contact = useMemo(
    () => (contactId ? state.relationships.find((r) => r.id === contactId) ?? null : null),
    [state.relationships, contactId]
  );

  const planet = useMemo(
    () =>
      catalog.planets.find(
        (p) =>
          p.name.toLowerCase() === (state.homeworld || '').toLowerCase() ||
          p.id.toLowerCase() === (state.homeworld || '').toLowerCase()
      ),
    [catalog.planets, state.homeworld]
  );

  const currentBeat = useMemo(() => {
    if (!scene) return null;
    if (!beat1ChoiceId) return scene.beat1;
    return getDramaBeat2(scene, beat1ChoiceId);
  }, [scene, beat1ChoiceId]);

  const handleChoose = (choiceId: string) => {
    if (!scene || !currentBeat || resolution || staleNotice) return;
    const choice = currentBeat.choices.find((c) => c.id === choiceId);
    if (!choice) return;

    if (currentBeat.step === 1) {
      playDatapadTone('nav');
      setPresentedScene(scene);
      setBeat1ChoiceId(choice.id);
      setBeat1Reply(choice.replyFromContact);
      return;
    }

    // Beat 2: commit real state mutation
    const res = resolveCharacterDramaScene(state, scene, beat1ChoiceId ?? '', choice.id, catalog);
    if (!res) { setStaleNotice('This encounter has changed or already ended. Close this scene and check available contacts again. No choice was applied.'); return; }
    playDatapadTone('confirm');
    setFinalReply(choice.replyFromContact);
    setResolution(res);
    onCommit(res.nextState, `${res.headline} · ${res.outcomeSummary}`);
  };

  useEffect(() => {
    if (!open || !scene) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
        return;
      }
      if (resolution || !currentBeat || staleNotice) return;
      const idx = Number(e.key) - 1;
      if (idx >= 0 && idx < currentBeat.choices.length) {
        e.preventDefault();
        handleChoose(currentBeat.choices[idx].id);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  if (!open || !scene || !contact) return null;

  const myPortrait = playerPortrait(state, state.age, getJobById(catalog, state.currentJobId));
  const theirPortrait = contactPortrait(state, catalog, contact);
  const backdropUrl = landscape(planet);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/82 backdrop-blur-sm p-3 sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-label={`Character scene with ${scene.contactName}`}
      data-testid="character-drama-modal"
      onClick={onClose}
    >
      <div
        className="w-full max-w-3xl max-h-[92vh] flex flex-col rounded-2xl border border-white/[0.15] bg-[#0B121D] text-[#E6EEF8] shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Dual-Portrait Cinematic Stage over Planet Landscape */}
        <div
          className="relative px-4 py-4 sm:px-6 sm:py-5 border-b border-white/[0.1] bg-cover bg-center"
          style={{
            backgroundImage: `linear-gradient(180deg, rgba(8,14,24,0.78) 0%, rgba(11,18,29,0.95) 100%), url("${backdropUrl}")`,
          }}
        >
          <div className="flex items-start justify-between gap-3 mb-4">
            <div className="min-w-0 space-y-0.5">
              <div className="flex items-center gap-1.5 font-mono-tabular text-[11px] uppercase tracking-[0.12em] text-[#E2A138]">
                <MessageSquare className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>{scene.eyebrow}</span>
                <span aria-hidden="true">·</span>
                <span>{resolution ? 'Scene Complete' : `Beat ${currentBeat?.step ?? 1} of 2`}</span>
              </div>
              <h2 className="font-display text-xl sm:text-2xl font-bold text-white leading-tight">
                {scene.title}
              </h2>
              <p className="text-xs text-[#A3B2C5]">{scene.setting}</p>
            </div>
            <button
              type="button"
              data-testid="drama-close-btn"
              aria-label="Close character scene"
              onClick={onClose}
              className="min-h-[44px] min-w-[44px] rounded-lg border border-white/[0.14] bg-[#0D1624]/85 text-[#CBD5E1] hover:text-white inline-flex items-center justify-center shrink-0"
            >
              <X className="w-5 h-5" aria-hidden="true" />
            </button>
          </div>

          {/* Portrait-to-Portrait Frame */}
          <div className="grid grid-cols-2 gap-3 sm:gap-5 items-center">
            <div className="flex items-center gap-3 rounded-xl border border-white/[0.1] bg-[#09101B]/80 p-2.5 sm:p-3 min-w-0">
              <CharacterAvatar {...myPortrait} size="md" />
              <div className="min-w-0">
                <div className="text-xs sm:text-sm font-bold text-white truncate">{state.name}</div>
                <div className="font-mono-tabular text-[11px] text-[#94A3B8] truncate">
                  Age {state.age} · Morale {state.stats.morale}
                </div>
              </div>
            </div>

            <div className="flex items-center justify-end gap-3 rounded-xl border border-[#E0A43E]/30 bg-[#09101B]/85 p-2.5 sm:p-3 min-w-0 text-right">
              <div className="min-w-0">
                <div className="text-xs sm:text-sm font-bold text-[#FDE68A] truncate">
                  {scene.contactName}
                </div>
                <div className="font-mono-tabular text-[11px] text-[#CBD5E1] truncate">
                  {scene.contactRole} · Bond {resolution ? resolution.newBond : contact.affinity}/100
                </div>
              </div>
              <CharacterAvatar {...theirPortrait} size="md" />
            </div>
          </div>

          {scene.rememberedHistory && (
            <p
              data-testid="drama-remembered-history"
              className="mt-3 text-[11px] text-[#7DD3FC] font-mono-tabular"
            >
              {scene.rememberedHistory}
            </p>
          )}
        </div>

        {/* Interactive Dialogue Body */}
        <div className="flex-1 overflow-y-auto px-4 py-4 sm:px-6 sm:py-5 space-y-4">
          {staleNotice ? <div role="alert" className="rounded-xl border border-[#E0A43E]/40 p-4 text-sm">{staleNotice}</div> : resolution ? (
            <div data-testid="drama-outcome-card" className="space-y-4">
              {finalReply && (
                <blockquote className="rounded-xl border border-white/[0.1] bg-[#101A29] p-4 text-sm text-[#F1F5F9] leading-relaxed">
                  <div className="font-mono-tabular text-[11px] text-[#E2A138] mb-1">
                    {scene.contactName}
                  </div>
                  <p>{finalReply}</p>
                </blockquote>
              )}

              <div className="rounded-xl border border-[#4EBA87]/35 bg-[#0C1D19] p-4 space-y-2">
                <div className="flex items-center gap-2 text-sm font-bold text-[#6EE7B7]">
                  <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>Logged to Chronicle &amp; Memory Ledger</span>
                </div>
                <p className="text-xs text-[#D1FAE5] leading-relaxed">{resolution.memoryLogged}</p>
                <div className="font-mono-tabular text-xs font-semibold text-[#FDE68A]">
                  {resolution.outcomeSummary}
                </div>
              </div>

              <button
                type="button"
                data-testid="drama-finish-btn"
                onClick={onClose}
                className="w-full min-h-[46px] rounded-lg bg-[#D98A2B] hover:bg-[#EBBA61] text-[#090B0E] text-sm font-bold inline-flex items-center justify-center gap-2"
              >
                <span>Return to Life</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          ) : currentBeat ? (
            <>
              {beat1Reply && currentBeat.step === 2 && (
                <div className="rounded-xl border border-white/[0.08] bg-[#0E1623] px-3.5 py-2.5 text-xs text-[#B4C3D4]">
                  <span className="font-semibold text-[#E2A138]">{scene.contactName} answered: </span>
                  <span>{beat1Reply}</span>
                </div>
              )}

              <div className="rounded-xl border border-white/[0.11] bg-[#101A29] p-4 space-y-2">
                <div className="font-mono-tabular text-[11px] uppercase tracking-[0.08em] text-[#E2A138]">
                  {scene.contactName} speaks
                </div>
                <p
                  data-testid="drama-speaker-line"
                  className="text-sm sm:text-[15px] text-[#F4F7FB] leading-relaxed"
                >
                  {currentBeat.speakerLine}
                </p>
                <p className="text-xs italic text-[#94A3B8]">{currentBeat.stageDirection}</p>
              </div>

              <div className="space-y-2" role="group" aria-label="Dialogue responses">
                <div className="flex items-center justify-between text-[11px] font-mono-tabular text-[#8FA0B5]">
                  <span>Choose your response · 0 AP · Free</span>
                  <span className="hidden sm:inline">Keys 1–{currentBeat.choices.length}</span>
                </div>
                {currentBeat.choices.map((choice, idx) => (
                  <button
                    key={choice.id}
                    type="button"
                    data-testid={`drama-choice-${idx}`}
                    onClick={() => handleChoose(choice.id)}
                    className="w-full min-h-[54px] text-left rounded-xl border border-white/[0.12] bg-[#0E1725] hover:border-[#E0A43E]/70 hover:bg-[#142033] px-4 py-3 transition-colors flex flex-col gap-1"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-semibold text-white">
                        <span className="font-mono-tabular text-[#E2A138] mr-2">{idx + 1}.</span>
                        {choice.label}
                      </span>
                      <span className="font-mono-tabular text-[11px] text-[#7DD3FC] whitespace-nowrap shrink-0">
                        {choice.toneLabel}
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5 font-mono-tabular text-[11px] text-[#94A3B8]">
                      <Sparkles className="w-3 h-3 text-[#E2A138] shrink-0" aria-hidden="true" />
                      <span>{choice.preview}</span>
                    </div>
                  </button>
                ))}
              </div>
            </>
          ) : null}
        </div>
      </div>
    </div>
  );
};
