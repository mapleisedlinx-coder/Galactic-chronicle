import React from 'react';
import { getEraCombatLore } from '../engine/eraLoreProfile';
import { designFor } from '../engine/starlight';

const hulls = {
  fork: 'M-13 0 -20 -9 9 -4 21 0 9 4 -20 9Z',
  keel: 'M-20 -6 8 -5 23 0 8 5 -20 6 -13 0Z',
  wing: 'M-8 0 -15 -15 6 -6 18 0 6 6 -15 15Z',
};
const routes = [
  'M44 115 Q48 5 303 36',
  'M44 115 303 36',
  'M44 115 Q294 150 303 36',
  'M44 115 167 75 293 122',
];
const positions = [
  [125, 40],
  [177, 76],
  [228, 111],
  [298, 122],
];
type Lane<T> = { id: T; label: string; readout: string; capacity?: number };
type Props<T> = {
  space: boolean;
  era: string;
  faction?: string;
  lanes: Lane<T>[];
  selected?: T;
  pick: (id: T) => void;
};

export function CommandTable<T extends string>({
  space,
  era,
  faction,
  lanes,
  selected,
  pick,
}: Props<T>) {
  const theme = designFor(era);
  const { allied, enemy: opponent } = getEraCombatLore(era, faction);
  const active = lanes.find((l) => l.id === selected);
  const shape = space ? hulls[theme.shape] : 'M-16 6V-6L-7 -11H9L16 -5V5L9 11H-7Z';
  return (
    <section className="sl-table" data-testid="command-table" aria-label="Tactical projection">
      <header>
        <span>{space ? allied.starfighter : allied.squadUnit}</span>
        <span>{space ? opponent.starfighter : opponent.squadUnit}</span>
      </header>
      <div>
        <svg aria-hidden="true" viewBox="0 0 350 160" fill="none">
          <g stroke={theme.light} opacity=".28" strokeWidth=".8">
            {Array.from({ length: 13 }, (_, i) => (
              <path key={i} d={'M' + (14 + i * 27) + ' 148 L' + (64 + i * 19) + ' 12'} />
            ))}
            {Array.from({ length: 9 }, (_, i) => (
              <path key={i} d={'M' + (64 - i * 6) + ' ' + (12 + i * 17) + 'h' + (228 + i * 12)} />
            ))}
            {[36, 84, 154].map((r) => (
              <ellipse key={r} cx="175" cy="80" rx={r} ry={r * 0.47} />
            ))}
          </g>
          {space ? (
            <g stroke="#7ddaff" opacity=".48">
              <circle cx="176" cy="76" r="35" fill="#163e60" />
              {[-24, -12, 0, 12, 24].map((y) => (
                <ellipse key={y} cx="176" cy={76 + y} rx={Math.sqrt(1225 - y * y)} ry="5" />
              ))}
              <ellipse cx="176" cy="76" rx="15" ry="35" />
            </g>
          ) : (
            <g stroke={theme.metal} opacity=".67">
              {[
                [76, 74],
                [219, 45],
                [235, 60],
                [122, 120],
                [259, 87],
              ].map(([x, y]) => (
                <path
                  key={x}
                  transform={'translate(' + x + ' ' + y + ')'}
                  fill="#243247"
                  d="M0 0v-16l14 -6 17 7V1L16 8ZM0 -16l16 7 15 -6 M16 -9V8"
                />
              ))}
            </g>
          )}
          {lanes.map((lane, i) => (
            <path
              d={routes[i]}
              key={lane.id}
              className={lane === active ? 'sl-course' : ''}
              stroke={lane === active ? theme.light : '#b2d7ed'}
              opacity={lane === active ? 1 : 0.4}
              strokeWidth={lane === active ? 2.5 : 1.3}
              strokeDasharray="6 4"
            />
          ))}
          {[false, true].map((enemy) => (
            <g
              key={String(enemy)}
              transform={enemy ? 'translate(304 35) rotate(158)' : 'translate(44 115) rotate(-22)'}
              color={enemy ? '#ff897b' : theme.light}
              stroke="currentColor"
              fill="#0d253b"
            >
              <path d={shape} />
              <path d={shape} transform="translate(-10 -18) scale(.53)" />
              <path d={shape} transform="translate(-10 18) scale(.53)" />
              <path
                d={space ? 'M-9 0H16M-7 -3H1' : 'M0 0H26 M-10 -6H4M-10 6H4'}
                stroke={enemy ? '#ff897b' : theme.metal}
                strokeWidth="2"
              />
            </g>
          ))}
          {active?.capacity !== undefined &&
            Array.from({ length: 12 }, (_, i) => (
              <rect
                key={i}
                x={115 + i * 10}
                y={141}
                width="7"
                height="5"
                fill={i < active.capacity! ? theme.light : '#693945'}
              />
            ))}
        </svg>
        {lanes.map((lane, i) => (
          <button
            key={lane.id}
            type="button"
            style={{ left: positions[i][0] / 3.5 + '%', top: positions[i][1] / 1.6 + '%' }}
            aria-pressed={lane === active}
            aria-label={'Plot ' + lane.label}
            title={lane.label}
            data-testid={'plot-' + lane.id}
            onClick={() => pick(lane.id)}
          >
            <span>{i + 1}</span>
          </button>
        ))}
      </div>
      <footer aria-live="polite">
        {active ? (
          <>
            <b>
              {lanes.indexOf(active) + 1} · {active.label}
            </b>
            <span>{active.readout}</span>
          </>
        ) : (
          'Choose a numbered route to preview the approach.'
        )}
      </footer>
    </section>
  );
}
