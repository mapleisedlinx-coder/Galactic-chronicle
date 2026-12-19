import { lazy, Suspense, useState } from 'react';
import { ChevronRight, Radio } from 'lucide-react';
import type { CharacterState } from '../engine/types';
import type { ExpansionCommitFn } from './ExpansionPanels';
import './ghostSignal.css';

const Console = lazy(() => import('./SignalConsole'));
export type SignalProps = {
  state?: CharacterState;
  commit?: ExpansionCommitFn;
  full?: boolean;
  startCareer?: () => void;
};

export function GhostSignal(props: SignalProps) {
  const [open, show] = useState(false);
  const log = props.state?.signal;
  return (
    <>
      <button
        style={
          {
            '--gs-art': 'url(' + new URL('./art/orbit.webp', document.baseURI).href + ')',
          } as import('react').CSSProperties
        }
        className="gs-banner"
        type="button"
        data-testid="ghost-signal"
        onClick={() => show(true)}
      >
        <span>
          <small>
            <Radio size={15} />{' '}
            {log?.flight ? 'Droid online' : props.state ? 'Salvage fleet' : 'Droid rescue'}
          </small>
          <b>Ghost Signal</b>
          <span>
            {log?.flight
              ? 'Resume ' + log.flight.pilot
              : props.state
                ? (log?.reports.length ?? 0) + ' / 3 recordings'
                : 'Droid rescue · 3 wrecks'}
          </span>
        </span>
        <svg viewBox="0 0 132 96" aria-hidden="true">
          <g transform="rotate(12 68 50)">
            <path
              fill="#122043"
              stroke="#b09dfe"
              strokeWidth="2"
              d="M28 61L22 33 37 14 84 11 107 27 110 56 90 75 86 88H39Z"
            />
            <path fill="#cbcffa" d="M24 33L37 14 84 11 107 27 101 35 46 36Z" />
            <path fill="#7169bb" d="M24 34L46 36 46 62 35 68 28 60Z" />
            <path fill="#ffbf68" d="M34 29L44 13 58 13 48 32ZM22 36L33 39 36 62 27 61Z" />
            <rect
              x="39"
              y="28"
              width="72"
              height="43"
              rx="17"
              fill="#080e23"
              stroke="#9d98ee"
              strokeWidth="4"
            />
            <path d="M48 45Q70 32 99 40" stroke="#718bc4" strokeWidth="3" fill="none" />
            {[63, 91].map((x) => (
              <g key={x}>
                <circle cx={x} cy="51" r="12" fill="#6dfffb" opacity=".16" />
                <rect x={x - 4} y="43" width="8" height="16" rx="4" fill="#7afff4" />
              </g>
            ))}
            <path d="M37 18L31 3M98 64L113 82" stroke="#deceff" strokeWidth="3" />
            <circle cx="30" cy="4" r="4" fill="#8cfff4" />
            <path fill="#8076c4" d="M33 78l10-10 16 9-9 16H32ZM77 75l9-2 3 15-13 3Z" />
            <path stroke="#62f3ef" d="M54 82H70" strokeWidth="4" />
          </g>
        </svg>
        <ChevronRight size={20} />
      </button>
      {open && (
        <Suspense fallback={<span role="status">Tuning receiver…</span>}>
          <Console {...props} close={() => show(false)} />
        </Suspense>
      )}
    </>
  );
}
