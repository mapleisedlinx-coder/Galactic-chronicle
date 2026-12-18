import React from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import type { ShipInteriorState, ShipRoomId } from '../engine/types';
import { SHIP_ROOM_BLUEPRINTS as rooms } from '../engine/shipInteriorEngine';
import { deckArt } from '../engine/starlight';

const fixtures = [
  [
    'Forward glass',
    'The stars double in the glass just before the nav computer locks onto the next jump.',
    55,
    32,
  ],
  [
    'Game table',
    'One seat is pulled back. A half-finished game hangs in the projector beam.',
    49,
    54,
  ],
  [
    'Coolant manifold',
    'A low hum runs up through the floor grates. Every fourth beat, a valve answers.',
    54,
    44,
  ],
  [
    'Recovery station',
    'The scanner is still warm. A strip of clean dressing waits beside the tank.',
    36,
    46,
  ],
  [
    'Bedside light',
    'The cabin lamps draw from a separate cell. Even in a blackout you can find your way home.',
    36,
    42,
  ],
  [
    'Sealed crates',
    'The last crate sits a few centimetres above the deck. There is another compartment beneath it.',
    62,
    56,
  ],
] as const;

export function DeckTour({
  room,
  go,
  interior,
  save,
}: {
  room: ShipRoomId;
  go: (room: ShipRoomId) => void;
  interior: ShipInteriorState;
  save?: (interior: ShipInteriorState) => void;
}) {
  const [examined, inspect] = React.useState(false);
  const [preview, setPreview] = React.useState<ShipInteriorState['cabinLight']>('amber');
  const i = Math.max(
    0,
    rooms.findIndex((r) => r.id === room),
  );
  const [name, description, x, y] = fixtures[i];
  const move = (step: number) => {
    go(rooms[(i + step + rooms.length) % rooms.length].id);
    inspect(false);
  };
  const cabin = room === 'quarters';
  const tone = save ? interior.cabinLight : preview;
  const trophy = interior.trophies.find((t) => t.id === interior.displayTrophy);
  return (
    <section className="sl-tour" data-testid="deck-tour">
      <small>
        {save ? 'Ship interior' : 'Shipyard preview'} · {rooms[i].deckLabel}
      </small>
      <div className="sl-room" data-tone={cabin ? tone : undefined}>
        <img alt={rooms[i].title} src={deckArt(rooms[i].id)} />
        <button aria-label="Previous room" onClick={() => move(-1)}>
          <ChevronLeft />
        </button>
        <button aria-label="Next room" onClick={() => move(1)}>
          <ChevronRight />
        </button>
        <button
          className="sl-pin"
          style={{ left: x + '%', top: y + '%' }}
          aria-label={'Inspect ' + name}
          aria-expanded={examined}
          onClick={() => inspect(!examined)}
        >
          <i />
        </button>
        {cabin && trophy && (
          <span className="sl-trophy" style={{ color: trophy.accentHex }}>
            ◆ {trophy.title}
          </span>
        )}
      </div>
      <div aria-live="polite">
        <strong>{rooms[i].title}</strong>
        {examined && (
          <p>
            {name} · {description}
          </p>
        )}
      </div>
      {cabin && (
        <>
          <small>Cabin lighting{!save ? ' · Preview only' : ''}</small>
          <div role="group" aria-label="Cabin lighting" className="sl-controls">
            {(['amber', 'aurora', 'midnight'] as const).map((t) => (
              <button
                key={t}
                data-testid={'cabin-' + t}
                aria-pressed={tone === t}
                onClick={() => (save ? save({ ...interior, cabinLight: t }) : setPreview(t))}
              >
                {t}
              </button>
            ))}
          </div>
          {save && interior.trophies.length > 0 && (
            <label>
              Display a relic
              <select
                value={trophy?.id ?? ''}
                onChange={(e) => save({ ...interior, displayTrophy: e.target.value })}
              >
                <option value="">Clear shelf</option>
                {interior.trophies.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.title}
                  </option>
                ))}
              </select>
            </label>
          )}
        </>
      )}
      {!save && (
        <p>
          Use the arrows to tour all six rooms. Purchase a ship to save changes and work on board.
        </p>
      )}
    </section>
  );
}
