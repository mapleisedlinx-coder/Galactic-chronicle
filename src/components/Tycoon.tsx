import React, { useState } from 'react';
import { Boxes, ChartNoAxesCombined, Package, Warehouse } from 'lucide-react';
import { cash } from '../engine/boardActions';
import type { Board, statement } from '../engine/companies';
import { buyMarketAsset, getMarketPrice, sellMarketAsset } from '../engine/engine';
import type { Company } from '../engine/livingWorld';
import { marketLabel } from '../engine/regions';
import { buildings, capacity, inputFor, plans, routeQuote, syndicateSupplyShield } from '../engine/tycoon';
import type { CharacterState as Life, GameCatalog } from '../engine/types';
import type { ExpansionCommitFn } from './ExpansionPanels';

type Desk = {
  s: Life;
  b: Board;
  f: Company;
  action: (id: string) => React.ReactNode;
};

export function Supply({ s, b, f, action, books }: Desk & { books: ReturnType<typeof statement> }) {
  const lots = b.yard?.lots ?? [];
  const dispatch = b.yard?.dispatch;
  const ports = [b.hq, ...b.branches];
  const [target, setTarget] = useState(dispatch?.to ?? b.hq.id);
  const port = ports.find(p => p.id === target) ?? b.hq;
  const current = ports.find(p => p.id === dispatch?.to);
  const quote = routeQuote(s, s.world!, f, b, port);
  const home = routeQuote(s, s.world!, f, b, b.hq);
  const shield = syndicateSupplyShield(s);
  const paused = f.crisis || b.losses >= 2;
  const crate = inputFor(f.kind);
  return <>
    <section className="br-yard" data-testid="br-yard">
      <div className="br-flex">
        <span><small>{b.hq.name} · {home.reason || 'Lanes open'}</small>
          <strong>{crate.name}</strong></span>
        <Boxes size={28} aria-hidden />
      </div>
      <div className="br-bays">
        {Array.from({ length: capacity(b) }, (_, i) => (
          <span key={i} className={lots[i] ? 'loaded' : ''}>
            <Package size={17} aria-hidden /> {lots[i] ? cash(lots[i]) : 'Empty'}
          </span>
        ))}
      </div>
      <div className="br-flex">
        <small data-testid="br-stock">{lots.length}/{capacity(b)} stocked</small>
        <b data-testid="br-order">{current ? (dispatch?.mode === 'relief' ? 'Relief' : 'Sale') + ' → ' + current.name
          : lots.length ? 'Reserve' : 'No stock'}</b>
      </div>
    </section>
    <p data-testid="tycoon-syndicate-shield">
      <strong>Syndicate Lane Shield:</strong>{' '}
      {shield.controlledLanes > 0
        ? `${shield.controlledLanes} controlled lane${shield.controlledLanes === 1 ? '' : 's'} (${shield.monopolyLanes} monopol${shield.monopolyLanes === 1 ? 'y' : 'ies'}) · -${shield.shieldPct}% disruption loss · +${cash(shield.arbitrageBonus)} route arbitrage.`
        : 'Inactive — control smuggling lanes in Career → Syndicate to cut disruption losses up to 55% and boost route trade quotes.'}
    </p>
    {paused ? <p>Operations paused. Stock stays in storage until you reopen.</p> :
      books.yard.disruption > 0 ?
        <p className="br-alert">Shortfall at {b.hq.name} · −{cash(books.yard.disruption)}.
          {' '}Keep a crate in reserve to cover 60% of sales and avoid 180 cr in idle costs.</p> :
        <p>{home.reason && lots.length ? 'Your reserve will protect production this year.' :
          'A reserve waits until a shortage hits headquarters.'} One crate covers one shortage and pays {cash(crate.basePrice)} at year end.</p>}
    {lots.length > 0 && !paused && <>
      <h3>Dispatch one crate</h3>
      {ports.length > 1 && <select aria-label="Shipment destination" value={port.id}
        onChange={e => setTarget(e.target.value)}>{ports.map(p =>
          <option key={p.id} value={p.id}>{p.name} · {p.region}</option>)}</select>}
      <div className="br-supply">
        <div className="br-flex">
          <b>{port.name}</b>
          <span>{quote.reason || marketLabel(quote.supply)} · {quote.supply}/100</span>
        </div>
        <meter min="0" max="100" value={quote.supply} aria-label="Regional supply" />
      </div>
      {action('trade-' + port.id)}
      {action('relief-' + port.id)}
      {action('reserve')}
      <small>Change the order freely until year end. Keep a second crate to protect production while shipping. Margin uses the oldest crate’s cost, before profit sharing.</small>
    </>}
    {!paused && !b.offer && lots.length < capacity(b) && <>
      <h3>Restock</h3>
      <p>Buy or unload one crate per company each year. The depot on the Sites tab holds three.</p>
      {action('source')}
      {action('unload')}
    </>}
  </>;
}

export function Property({ b, action }: Pick<Desk, 'b' | 'action'>) {
  return <>
    <h3>Company property · {b.yard?.buildings.length ?? 0}/3</h3>
    <p>Construction uses this year’s investment. Each land level at headquarters saves 100 cr per building.</p>
    {buildings.map(key => b.yard?.buildings.includes(key) ?
      <div key={key} className="br-line">
        <span><b>{plans[key].name}</b><small>{plans[key].effect}</small></span>
        <Warehouse aria-label="Built" size={20} />
      </div> : action('build-' + key))}
  </>;
}

export function Investments({ s, c, commit }: { s: Life; c: GameCatalog; commit: ExpansionCommitFn }) {
  const listings = c.life.galacticMarket ?? [];
  const [id, select] = useState('');
  const [note, report] = useState('');
  const sec = listings.find(v => v.id === id) ?? listings[0];
  if (!sec) return null;
  const price = getMarketPrice(s, sec);
  const holding = s.portfolio?.[sec.id];
  const shares = holding?.shares ?? 0;
  const gain = shares * (price - (holding?.avgCost ?? price));
  function trade(buy: boolean) {
    const result = (buy ? buyMarketAsset : sellMarketAsset)(s, sec.id, 1, c);
    if (result.success) commit(result.state, result.message, 'credits');
    report(result.message);
  }
  return <details className="br-invest" data-testid="br-invest">
    <summary><ChartNoAxesCombined size={18} aria-hidden /> Personal investments</summary>
    <p>Shares use your own credits and Exchange portfolio. Dividends go to you separately from company earnings.</p>
    <select aria-label="Select security" value={sec.id} onChange={e => { select(e.target.value); report(''); }}>
      {listings.map(v => <option key={v.id} value={v.id}>{v.ticker} · {v.name}</option>)}
    </select>
    <div className="br-flex"><b>{cash(price)} / share</b><span>{(100 * sec.dividendYield).toFixed(1)}% yield</span></div>
    <small>{sec.sector} · {shares} held · {cash(gain)} unrealized</small>
    <div className="br-term">
      <button data-testid="br-buy-share" disabled={s.credits < price || s.age < 16} onClick={() => trade(true)}>Buy 1</button>
      <button data-testid="br-sell-share" disabled={!shares || s.age < 16} onClick={() => trade(false)}>Sell 1</button>
    </div>
    {note && <p role="status">{note}</p>}
  </details>;
}

export function Results({ board }: { board: Board }) {
  const history = board.history.slice().reverse();
  if (!history.length) return null;
  const max = Math.max(1, ...history.map(v => Math.abs(v.net)));
  return <div className="br-trend" aria-hidden>
    {history.map(v => <span key={v.year} className={v.net < 0 ? 'loss' : 'gain'} style={{
      height: Math.max(2, Math.abs(v.net) * 46 / max) + '%',
      top: v.net < 0 ? '50%' : undefined,
      bottom: v.net >= 0 ? '50%' : undefined,
      background: v.net < 0 ? '#ff9882' : '#71e5c3',
    }} />)}
  </div>;
}
