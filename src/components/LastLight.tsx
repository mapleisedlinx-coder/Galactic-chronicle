import React, { lazy, Suspense, useState } from 'react';
import { ArrowUpRight, Play } from 'lucide-react';
import { blank, missions, recommended, total, unavailable } from '../engine/lastLight';
import { playDatapadTone } from '../engine/sound';
import type { CharacterState, GameCatalog } from '../engine/types';
import type { ExpansionCommitFn } from './ExpansionPanels';

const Bay = lazy(() => import('./RescueBay'));
export type RescueProps = {
  state: CharacterState;
  catalog: GameCatalog;
  commit: ExpansionCommitFn;
  compact?: boolean;
};
export function LastLight(props: Partial<RescueProps>) {
  const [open, set] = useState(false);
  const { state: s, compact } = props;
  const r = s?.lastLight ?? blank(),
    m = missions[recommended(r)];
  const lock = s && unavailable(s);
  const daily = !s;
  return (
    <>
      <button
        className={'ll-call' + (compact ? ' small' : '')}
        data-testid={daily ? 'daily-flight' : 'last-light'}
        disabled={!!lock}
        onClick={() => {
          playDatapadTone('nav');
          set(true);
        }}
      >
        <span>
          <small>
            {daily
              ? 'Daily flight · Free play'
              : r.active
                ? 'Resume rescue'
                : total(r)
                  ? total(r) + ' rescued · ' + m.world
                  : 'Rescue campaign · 4.0'}
          </small>
          <strong>Last Light</strong>
          <span>
            {lock ??
              (daily
                ? 'Save three pilots in the Outer Rim'
                : !r.ending && r.book[11]
                  ? 'Decide the fate of the convoy'
                  : m.name + ' · ' + m.world)}
          </span>
        </span>
        <i>{daily ? <Play size={19} fill="currentColor" /> : <ArrowUpRight size={22} />}</i>
      </button>
      {open && (
        <Suspense fallback={<p role="status">Opening the hangar…</p>}>
          <Bay
            game={props.state && props.catalog && props.commit ? (props as RescueProps) : undefined}
            close={() => set(false)}
          />
        </Suspense>
      )}
    </>
  );
}
