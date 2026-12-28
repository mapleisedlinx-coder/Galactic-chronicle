import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ArrowUpRight, X } from 'lucide-react';
import { arcade, gameIds, recordRun, wings, type Records, type Result, type Wing } from '../../engine/arcade';
import { arcadeArt } from '../../engine/experienceArt';
import type { MinigameType } from '../../engine/types';
import { MinigameModal } from '../MinigameModal';
import { BackdropCanvas } from './BackdropCanvas';
import { GAME_BACKDROPS, preloadAllBackdrops, type BackdropKey } from './canvasArt';

const wingArt: Record<Wing, BackdropKey> = {
  flight: 'canyon', combat: 'orbital', table: 'cantina', craft: 'sanctum', field: 'forge', deep: 'durasteel',
};
const signal = (wing: Wing) => ({
  '--signal': wings[wing][1],
  '--arena-art': 'url("' + new URL(GAME_BACKDROPS[wingArt[wing]], document.baseURI).href + '")',
} as React.CSSProperties);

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
  useEffect(() => { preloadAllBackdrops(); }, []);
  useLayoutEffect(() => {
    if (result) retry.current?.focus();
    else if (!id) lastCard.current?.focus({ preventScroll: true });
    else dialog.current?.focus();
  }, [id, result]);

  return createPortal(<dialog className="gc-practice" ref={dialog} aria-label="Practice arcade"
    onCancel={e => { e.preventDefault(); if (id) back(); else close(); }}>
    {!id && (
      <div className="gc-practice-bg" aria-hidden="true">
        <BackdropCanvas animated={false} backdrop="durasteel" dim={0.76} moteColor="rgba(120,218,252,0.22)" moteCount={12} cornerColor="rgba(120,218,252,0.22)" />
      </div>
    )}
    <div className="gc-shelf" hidden={!!id}>
      <header>
        <div>
          <small>Galactic Chronicle &nbsp; / &nbsp; Simulator</small>
          <h1>Practice arcade</h1>
        </div>
        <button data-testid="close-arcade" type="button" aria-label="Close arcade" onClick={close}><X /></button>
      </header>
      <p>
        Practice runs have no costs or rewards and reset when you close. Winning these games during
        a live life advances Arcade Mastery ranks, scaling duty pay and unlocking an annual Focus
        Surge (+1 AP).
      </p>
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
            <img className="gc-card-art" src={arcadeArt(key)} alt="" loading="lazy" />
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
        <img className="gc-result-art" src={arcadeArt(id)} alt="" />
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
