import { useState } from 'react';
import '../styles/flightDeck.css';
import {
  Activity, ArrowUpRight, BookOpen, BriefcaseBusiness, ChevronDown, CircleDollarSign,
  Compass, Crosshair, Eye, FlaskConical, HandCoins, Landmark, LockKeyhole, Orbit,
  Radio, Rocket, ScanLine, Shield, Sparkles, Telescope, Wrench,
} from 'lucide-react';
import type { CharacterState } from '../engine/types';
import type { PrimaryTabId } from '../engine/navigation';
import { deckLinks, reading, stations, type Station } from '../engine/flightDeck';
import { FactionCrestSvg } from './FactionAndRankSvg';
import type { QuickJumpDestination } from './DatapadQuickJumpModal';

const instruments = {
  medical: Activity, courier: Radio, pilot: Rocket, navy: Orbit, infantry: Shield, engineer: Wrench,
  civic: Landmark, agent: Eye, science: FlaskConical, merchant: CircleDollarSign, syndicate: HandCoins,
  hunter: Crosshair, force: Sparkles, young: BookOpen, retired: Telescope, prison: LockKeyhole,
  free: Compass, work: BriefcaseBusiness,
} satisfies Record<Station, typeof Activity>;

interface DeckProps {
  state: CharacterState;
  station: Station;
  faction: string;
  tab: PrimaryTabId;
  desktop: boolean;
  destinations: QuickJumpDestination[];
  visit: (destination: QuickJumpDestination) => void;
  classic: () => void;
}

export function FlightDeck({state, station, faction, tab, desktop, destinations, visit, classic}: DeckProps) {
  const [expanded, setExpanded] = useState(false);
  const { label, gauge } = stations[station];
  const Instrument = instruments[station];
  const links = deckLinks(destinations, tab, station, state.factionId, 6);
  const showLinks = desktop || expanded;
  const [all, setAll] = useState(false);
  const value = reading(gauge, state);
  const identity = <>
    <span className="fd-seal">
      <FactionCrestSvg factionId={state.factionId} factionName={faction} size={desktop ? 42 : 34} framed={false} />
    </span>
    <span className="fd-assignment">
      <small>{faction} · Your station</small>
      <strong><Instrument size={18} aria-hidden />{label}</strong>
    </span>
    <span className="fd-meter">
      <small>{gauge}</small><b>{value}</b>
      <span aria-hidden="true"><i style={{width: Math.max(0, Math.min(100, value)) + '%'}} /></span>
    </span>
  </>;
  return (
    <section className="fd-bridge" aria-label="Flight deck" data-testid="flight-deck">
      {desktop ? <div className="fd-station">{identity}</div> :
        <button type="button" className="fd-station" data-testid="deck-toggle" aria-expanded={expanded}
          aria-controls="deck-links" onClick={() => setExpanded(!expanded)}>
          {identity}<ChevronDown size={17} aria-hidden />
        </button>}
      <nav aria-label={label + ' shortcuts'} id="deck-links" hidden={!showLinks}>
        {(all ? links : links.slice(0, 3)).map(link => (
          <button key={link.id} type="button" data-testid={'deck-' + link.id} onClick={() => {
            setExpanded(false);
            setAll(false);
            visit(link);
          }}>
            {link.label}<ArrowUpRight size={15} aria-hidden />
          </button>
        ))}
        {links.length > 3 &&
          <button type="button" className="sb-more" aria-expanded={all} onClick={() => setAll(!all)}>
            {all ? 'Less' : 'More'}<ChevronDown size={16} aria-hidden />
          </button>}
      </nav>
      {tab === 'path' && <div data-testid="career-terminal-strip">
        <button type="button" data-testid="career-terminal-classic-toggle" onClick={classic}>
          <ScanLine size={16} aria-hidden /> Classic UI
        </button>
      </div>}
    </section>
  );
}
