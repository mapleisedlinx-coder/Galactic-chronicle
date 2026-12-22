import React, { useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ArrowUpRight, X } from 'lucide-react';
import { arcade, gameIds, recordRun, wings, type Records, type Result, type Wing } from '../../engine/arcade';
import type { MinigameType } from '../../engine/types';
import { MinigameModal } from '../MinigameModal';

// Six insignia drawn on a common instrument dial.
const marks: Record<Wing, string> = {
  flight: 'M32 8 54 51 32 41 10 51Z M32 19V41 M24 52H40 M28 58H36',
  combat: 'M8 32H25 M39 32H56 M32 8V25 M32 39V56 M14 24V14H24 M40 14H50V24 M50 40V50H40 M24 50H14V40 M29 32L32 29 35 32 32 35Z',
  table: 'M12 20 26 14 38 45 24 51Z M30 16 48 11 56 43 42 47 M21 30 25 32 25 37 21 35Z M39 23 45 27 41 33Z',
  craft: 'M32 7 49 26 32 57 15 26Z M15 26H49 M32 7 25 26 32 57 39 26Z',
  field: 'M13 42 32 52 51 42 M13 32 32 42 51 32 M12 22 32 11 52 22 32 32Z M29 22H35',
  deep: 'M10 46 32 33 54 46 M10 35 32 22 54 35 M10 24 32 11 54 24 M25 48 32 44 39 48 32 54Z',
};

function Insignia({ wing }: { wing: Wing }) {
  return <svg width="58" height="58" viewBox="0 0 80 80" fill="none" stroke="currentColor" aria-hidden="true">
    <circle cx="40" cy="40" r="38" strokeDasharray="1 4" strokeWidth="3" opacity=".55" />
    <circle cx="40" cy="40" r="33" strokeDasharray="42 10" opacity=".5" />
    <path transform="translate(8 8)" d={marks[wing]} strokeWidth="2.3" strokeLinejoin="round" strokeLinecap="round" />
  </svg>;
}
const signal = (wing: Wing) => ({ '--signal': wings[wing][1] } as React.CSSProperties);

export default function Practice({ close }: { close: () => void }) {
  const [filter, setFilter] = useState<Wing | 'all'>('all');
  const [id, setId] = useState<MinigameType>();
  const [result, setResult] = useState<Result>();
  const [best, setBest] = useState<Records>({});
  const dialog = useRef<HTMLDialogElement>(null);
  const lastCard = useRef<HTMLButtonElement | null>(null);
  const retry = useRef<HTMLButtonElement>(null);
  const wins = Object.values(best).filter(r => r?.won);
  const guide = id && arcade[id];
  const back = () => { setId(undefined); setResult(undefined); };
  useLayoutEffect(() => {
    const el = dialog.current!;
    el.showModal();
    return () => el.close();
  }, []);
  useLayoutEffect(() => {
    if (result) retry.current?.focus();
    else if (!id) lastCard.current?.focus({ preventScroll: true });
    else dialog.current?.focus();
  }, [id, result]);

  return createPortal(<dialog className="gc-practice" ref={dialog} aria-label="Practice arcade"
    onCancel={e => { e.preventDefault(); if (id) back(); else close(); }}>
    <div className="gc-shelf" hidden={!!id}>
      <header>
        <div>
          <small>Galactic Chronicle &nbsp; / &nbsp; Simulator</small>
          <h1>Practice arcade</h1>
        </div>
        <button data-testid="close-arcade" type="button" aria-label="Close arcade" onClick={close}><X /></button>
      </header>
      <p>No costs or rewards. Your records last until you close the arcade.</p>
      <div className="gc-record">
        <span>Won <b>{wins.length} / {gameIds.length}</b></span>
        <span>Won at 90+ <b>{wins.filter(r => r.score >= 90).length}</b></span>
      </div>
      <nav aria-label="Game groups">
        <button type="button" aria-pressed={filter === 'all'} onClick={() => setFilter('all')}>All games</button>
        {(Object.keys(wings) as Wing[]).map(key =>
          <button type="button" style={signal(key)} key={key} aria-pressed={filter === key}
            onClick={() => setFilter(key)}>{wings[key][0]}</button>)}
      </nav>
      <section aria-label="Choose a game" className="gc-cards">
        {gameIds.filter(key => filter === 'all' || arcade[key].wing === filter).map(key => {
          const item = arcade[key];
          const record = best[key];
          return <button type="button" key={key} style={signal(item.wing)} data-testid={'play-' + key}
            onClick={e => { lastCard.current = e.currentTarget; setId(key); }}>
            <Insignia wing={item.wing} />
            <span>
              <small>{record ? (record.won ? 'Won' : 'Attempt') + ' · ' + record.score + ' pts' : wings[item.wing][0]}</small>
              <strong>{item.title}</strong>
              <span>{item.goal}</span>
            </span>
            <ArrowUpRight size={16} aria-hidden="true" />
          </button>;
        })}
      </section>
    </div>
    {id && guide && (result ?
      <section className="gc-result" data-testid="practice-result" style={signal(guide.wing)}>
        <Insignia wing={guide.wing} />
        <small>{guide.title} · Practice</small>
        <h1>{result.won ? result.score >= 90 ? 'Mastery run' : 'Success' : 'Try again'}</h1>
        <div><b>{result.score} pts</b> · Session best {best[id]?.score}</div>
        <p>{result.won ? guide.goal : guide.touch}</p>
        <button type="button" ref={retry} data-testid="retry-game" onClick={() => setResult(undefined)}>Play again</button>
        <button type="button" onClick={back}>Choose another game</button>
      </section> :
      <MinigameModal practice config={{ mode: 'fun', id, type: id, title: guide.title, subtitle: guide.goal }}
        bestScore={best[id]?.score} onCancel={back}
        onComplete={run => { setBest(prev => recordRun(prev, id, run)); setResult(run); }} />)}
  </dialog>, document.body);
}
