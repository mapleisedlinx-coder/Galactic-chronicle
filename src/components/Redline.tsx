import { lazy, Suspense, useState } from 'react';
import { Flag, ChevronRight } from 'lucide-react';
import type { CharacterState } from '../engine/types';
import type { RivalsStoriesCommitFn } from './RivalsAndStoriesSection';
import './redline.css';

const Race = lazy(() => import('./RedlineRace'));
export type RaceProps = {
  state?: CharacterState;
  commit?: RivalsStoriesCommitFn;
  full?: boolean;
  startCareer?: () => void;
};
export function Redline(props: RaceProps) {
  const [open, setOpen] = useState(false);
  const r = props.state?.racingState;
  const paid = r?.liveCircuit && r.lastRaceYear === props.state?.currentYear;
  return (
    <>
      <button
        className="rl-launch"
        type="button"
        data-testid="redline"
        onClick={() => setOpen(true)}
      >
        <Flag size={23} fill="currentColor" />
        <span>
          <strong>REDLINE</strong>
          <small>
            {paid
              ? 'Entry paid · Return to grid'
              : props.state
                ? 'Live racing · 4 circuits'
                : 'Practice or start a career'}
          </small>
        </span>
        <svg width="134" height="56" viewBox="0 0 134 56" aria-hidden="true">
          <path stroke="#fe805b" d="M0 32h58M15 38h24M21 17h27M3 22h44" />
          <path fill="#63eeff" d="M0 28l54-5v7zM10 43l66-8-10 6z" />
          <path fill="#130d29" d="M40 20l31 1 8-10 10 3 1 9 38 3-57 18-26-6z" />
          <path fill="#ff6544" d="M42 17l26 6 9 6-30-2zM61 34l57-6-40 12H57z" />
          <path fill="#ffe0bf" d="M90 24l44 1-41 6-18 1zM54 34l31-1-14 4H56z" />
          <path fill="#6cefff" d="M79 13l9 1 1 4-10-1zM44 23l9 1v4l-7-1z" />
        </svg>
        <ChevronRight size={20} />
      </button>
      {open && (
        <Suspense fallback={<div role="status">Preparing grid…</div>}>
          <Race {...props} close={() => setOpen(false)} />
        </Suspense>
      )}
    </>
  );
}
