import React, { useEffect, useRef } from 'react';
import { ArrowRight, Flame, Scale, ShieldAlert, Sparkles } from 'lucide-react';
import type {
  DramaticTurningPointKind,
  DramaticTurningPointRecord,
  TurningPointChoice,
} from '../engine/dramaticPacing';
import { formatGalacticYear } from '../engine/enginePrimitives';

interface TurningPointSpotlightProps {
  turningPoint: DramaticTurningPointRecord;
  characterName: string;
  guardianContext?:{planet:string;policy:string;source:string};
  onResolveChoice: (choiceId: string) => void;
}

const SCENE_ART_BY_KIND: Record<DramaticTurningPointKind, string> = {
  guardian_rescue: 'art/moments/health.webp',
  war_homeworld: 'art/moments/battle.webp',
  friend_betrayal: 'art/hangar.webp',
  hostile_takeover: 'art/coruscant.webp',
  force_trial: 'art/starlight.webp',
  board_confidence: 'art/moments/credits.webp',
  consortium_confidence: 'art/moments/trade.webp',
  public_confidence: 'art/moments/diplomacy.webp',
  command_confidence: 'art/moments/archive.webp',
};

const KIND_ICON_LABEL: Record<DramaticTurningPointKind, { icon: React.ReactNode; label: string }> = {
  guardian_rescue:{icon:<ShieldAlert className="w-4 h-4" aria-hidden="true"/>,label:'Guardian response'},
  war_homeworld: {
    icon: <Flame className="w-4 h-4" aria-hidden="true" />,
    label: 'Homeworld Crisis',
  },
  friend_betrayal: {
    icon: <ShieldAlert className="w-4 h-4" aria-hidden="true" />,
    label: 'Personal Betrayal',
  },
  hostile_takeover: {
    icon: <Scale className="w-4 h-4" aria-hidden="true" />,
    label: 'Corporate Siege',
  },
  consortium_confidence: {icon:<Scale className="w-4 h-4" aria-hidden="true"/>,label:'Consortium Confidence'},
  board_confidence: {icon:<Scale className="w-4 h-4" aria-hidden="true"/>,label:'Board Confidence'},
  public_confidence: {icon:<Scale className="w-4 h-4" aria-hidden="true"/>,label:'Public Confidence'},
  command_confidence: {icon:<ShieldAlert className="w-4 h-4" aria-hidden="true"/>,label:'Command Confidence'},
  force_trial: {
    icon: <Sparkles className="w-4 h-4" aria-hidden="true" />,
    label: 'Force Crucible',
  },
};

const TONE_ACCENT: Record<TurningPointChoice['tone'], string> = {
  bold: 'hover:border-[#E05A4F]/70 focus-visible:ring-[#E05A4F]',
  measured: 'hover:border-[#38BDF8]/70 focus-visible:ring-[#38BDF8]',
  ruthless: 'hover:border-[#D98A2B]/70 focus-visible:ring-[#D98A2B]',
  light: 'hover:border-[#60A5FA]/70 focus-visible:ring-[#60A5FA]',
  dark: 'hover:border-[#A78BFA]/70 focus-visible:ring-[#A78BFA]',
};

export const TurningPointSpotlight: React.FC<TurningPointSpotlightProps> = ({
  turningPoint,
  characterName,guardianContext,
  onResolveChoice,
}) => {
  const firstChoiceRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    firstChoiceRef.current?.focus({ preventScroll: true });
  }, [turningPoint.id]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const idx = Number(e.key) - 1;
      if (Number.isInteger(idx) && idx >= 0 && idx < turningPoint.choices.length) {
        const target = turningPoint.choices[idx];
        if (target) {
          e.preventDefault();
          onResolveChoice(target.id);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [turningPoint, onResolveChoice]);

  const artSrc = `${import.meta.env.BASE_URL}${SCENE_ART_BY_KIND[turningPoint.sceneKey]}`;
  const kindMeta = KIND_ICON_LABEL[turningPoint.kind];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="turning-point-title"
      data-testid="turning-point-spotlight"
      data-turning-point-kind={turningPoint.kind}
      className="fixed inset-0 z-[70] flex items-center justify-center bg-[#04060A]/94 backdrop-blur-md p-3 sm:p-5 overflow-y-auto"
    >
      <div className="relative w-full max-w-3xl max-h-[calc(100dvh-2rem)] flex flex-col my-auto rounded-2xl border border-white/15 bg-[#0A0E16] shadow-[0_32px_96px_rgba(0,0,0,0.88)] overflow-hidden">
        {/* Atmospheric Scene Plate */}
        <div className="relative h-32 sm:h-36 w-full shrink-0 overflow-hidden bg-[#06090F]">
          <img
            src={artSrc}
            alt=""
            aria-hidden="true"
            className="w-full h-full object-cover object-center opacity-75 scale-[1.02]"
          />
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-t from-[#0A0E16] via-[#0A0E16]/55 to-black/30"
          />
          <div className="absolute inset-x-0 bottom-0 px-5 sm:px-7 pb-3 flex flex-wrap items-end justify-between gap-2">
            <div className="min-w-0">
              <div
                className="inline-flex items-center gap-2 text-[11px] font-mono-tabular font-semibold uppercase tracking-[0.16em]"
                style={{ color: turningPoint.accentColor }}
              >
                {kindMeta.icon}
                <span>{turningPoint.eyebrow}</span>
              </div>
              <h2
                id="turning-point-title"
                className="mt-1 text-2xl sm:text-[26px] font-semibold tracking-tight text-[#F8FAFC] leading-tight"
              >
                {turningPoint.title}
              </h2>
            </div>
            <div className="text-right font-mono-tabular text-xs text-[#94A3B8] shrink-0">
              <div>{characterName}</div>
              <div>
                Age {turningPoint.triggeredAge} · {formatGalacticYear(turningPoint.triggeredYear)}
              </div>
            </div>
          </div>
        </div>

        {/* Center-Stage Narrative & Stakes */}
        <div className="px-5 sm:px-7 pb-5 sm:pb-6 pt-2 space-y-3.5 overflow-y-auto">
          <div className="rounded-xl border border-white/10 bg-white/[0.03] px-4 py-2.5">
            <div className="text-[11px] font-mono-tabular uppercase tracking-[0.14em] text-[#94A3B8]">
              What Is At Stake · {kindMeta.label}
            </div>
            <p className="mt-1 text-sm sm:text-[15px] font-medium text-[#F1F5F9] leading-snug">
              {turningPoint.stakesLine}
            </p>
          </div>

          <p className="text-sm sm:text-[15px] text-[#CBD5E1] leading-relaxed max-w-2xl">
            {turningPoint.narrative}
          </p>

          {turningPoint.kind==='guardian_rescue'&&guardianContext&&<section data-testid="guardian-rescue-source" className="rounded-lg border border-[#71C6B2]/45 p-3 text-xs text-[#CBD5E1] space-y-1"><b className="text-[#B9F5E7]">Recorded emergency · {guardianContext.planet}</b><p>{guardianContext.source}</p><p>Childhood mortality: {guardianContext.policy}. Choosing safe stabilization needs no fee or action point. A treatment option appears only if actual care and payer are available.</p></section>}
          {/* Deliberate High-Stakes Choices */}
          <div className="space-y-2" role="group" aria-label="Turning point decisions">
            {turningPoint.choices.map((choice, idx) => (
              <button
                key={choice.id}
                ref={idx === 0 ? firstChoiceRef : undefined}
                type="button"
                data-testid={`turning-point-choice-${choice.id}`}
                onClick={() => onResolveChoice(choice.id)}
                className={`group w-full text-left rounded-xl border border-white/12 bg-[#101622] hover:bg-[#151D2C] px-4 sm:px-5 py-3 transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 ${TONE_ACCENT[choice.tone]}`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 text-[11px] font-mono-tabular uppercase tracking-[0.14em] text-[#94A3B8]">
                      <span className="text-[#E2E8F0] font-semibold">[{idx + 1}]</span>
                      <span style={{ color: turningPoint.accentColor }}>{choice.stance}</span>
                    </div>
                    <div className="mt-0.5 text-[15px] font-semibold text-[#F8FAFC] leading-snug">
                      {choice.label}
                    </div>
                    <p className="mt-0.5 text-xs sm:text-[13px] text-[#CBD5E1] leading-snug">
                      {choice.description}
                    </p>
                    {choice.consequenceHint && (
                      <div className="mt-1.5 text-[11px] font-mono-tabular text-[#94A3B8]">
                        {choice.consequenceHint}
                      </div>
                    )}
                  </div>
                  <ArrowRight
                    className="w-4 h-4 text-[#64748B] group-hover:text-[#F8FAFC] group-hover:translate-x-0.5 transition-all shrink-0 mt-1"
                    aria-hidden="true"
                  />
                </div>
              </button>
            ))}
          </div>

          <div className="flex items-center justify-between text-[11px] font-mono-tabular text-[#64748B] pt-0.5">
            <span>Press 1–{turningPoint.choices.length} or click a path to commit.</span>
            <span>Your choice is permanent.</span>
          </div>
        </div>
      </div>
    </div>
  );
};
