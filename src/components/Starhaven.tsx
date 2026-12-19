import { lazy, Suspense, useId, useState } from 'react';
import { ChevronRight, Orbit } from 'lucide-react';
import type { CharacterState } from '../engine/types';
import type { ExpansionCommitFn } from './ExpansionPanels';
import { bays, layout, port, dockIncome } from '../engine/starhaven';
import './starhaven.css';

const Dock = lazy(() => import('./StarhavenDock'));
export type HavenProps = {
  state?: CharacterState;
  commit?: ExpansionCommitFn;
  full?: boolean;
  startCareer?: () => void;
};
export function Starhaven(props: HavenProps) {
  const [open, show] = useState(false);
  const log = props.state?.station;
  const p = port(log);
  const complete = p.records.length === 6;
  const line = complete
    ? p.rescued + ' sheltered · ' + dockIncome(p) + ' cr/year'
    : log
      ? 'Arrival ' + (p.records.length + 1) + '/6 · ' + p.rescued + ' sheltered'
      : props.state
        ? 'Shelter a convoy · Start at the docks'
        : 'Build a station · 6 ships';
  return (
    <>
      <button
        type="button"
        className="sh-launch"
        data-testid="starhaven"
        onClick={() => show(true)}
      >
        <Station grid={log?.turns.length ? p.grid : [3, 0, 1, 4, 5, 2]} />
        <span>
          <small>
            <Orbit size={14} />
            {props.state ? 'Orbital command' : 'Station sim'}
          </small>
          <b>Starhaven</b>
          <span>{line}</span>
        </span>
        <ChevronRight size={18} />
      </button>
      {open && (
        <Suspense fallback={<div role="status">Approaching Starhaven…</div>}>
          <Dock {...props} close={() => show(false)} />
        </Suspense>
      )}
    </>
  );
}
const points = [
  [125, 103],
  [330, 53],
  [535, 103],
  [535, 239],
  [330, 289],
  [125, 239],
];
const stars = Array.from({ length: 100 }, (_, i) => [
  (i * 2339) % 659,
  (i * i * 3751) % 337,
  i % 7 === 0 ? 1.6 : 0.75,
]);
function Module({ id }: { id: number }) {
  const color = bays[id].color;
  return (
    <g stroke="#131931" strokeWidth="2.4" strokeLinejoin="round">
      <path fill="#131b37" d="M-48-6L-34-16H33L48-6V14L31 27H-30L-48 14Z" />
      <path fill="#536087" d="M-48-6L-21-21H22L48-6 30 10H-29Z" />
      <path fill={color} stroke="none" d="M-39 8L-26 16H25L40 6V10L27 21H-29L-39 13Z" />
      {id === 0 ? (
        <>
          <path fill="#26726e" d="M-32-5A32 34 0 0 1 32-5Q0 16-32-5" />
          <path
            stroke={color}
            strokeWidth="3"
            fill="none"
            d="M-31-6A31 32 0 0 1 31-6M-16 0Q-17-32 0-38Q16-33 17 0M0 5V-37M-28-21Q0-9 28-21"
          />
          <path
            fill="#93eca8"
            d="M-30-9L-21-16 -17-10 -10-22 -1-10 11-15 16-9 24-14 29-6Q0 11-30-9"
          />
        </>
      ) : id === 1 ? (
        <>
          <path fill="#dce5ed" d="M-36-28L-21-36H22L36-27V-6L21 3H-19L-36-7Z" />
          <rect x="-29" y="-17" width="58" height="12" rx="4" fill="#2b3b5a" />
          <path stroke="#f06470" strokeWidth="7" d="M-13-26H13M0-35V-17" />
        </>
      ) : id === 2 ? (
        <>
          {[-24, 0, 24].map((x, i) => (
            <g key={x} transform={'translate(' + x + ',' + (i === 1 ? -13 : 0) + ')'}>
              <rect x="-10" y="-30" width="20" height="28" fill="#8f5860" />
              <ellipse cy="-30" rx="10" ry="5" fill="#ffd195" />
              <path stroke={color} strokeWidth="4" d="M-8-18H8M-8-11H8" />
            </g>
          ))}
        </>
      ) : id === 3 ? (
        <>
          <path fill="#849ecc" d="M-39-19L-14-35H27L40-21V-4H-39Z" />
          <path fill="#21325c" d="M-33-17H23V1H-33Z" />
          <path stroke={color} strokeWidth="3" d="M-32-4V-16H22V-4" />
          <path fill="#e7e9f8" d="M-34 7L-7-12 14 8 -9 4Z" />
        </>
      ) : id === 4 ? (
        <>
          {[-24, 0, 24].map((x, i) => (
            <g key={x} transform={'translate(' + x + ',' + (i === 1 ? -10 : 0) + ')'}>
              <rect x="-11" y="-18" width="22" height="18" fill="#a75f65" />
              <path fill={color} d="M-14-16L0-32 14-16Z" />
              <rect x="-4" y="-12" width="8" height="9" fill="#ffe4ab" stroke="none" />
            </g>
          ))}
        </>
      ) : (
        <>
          <path fill="#8c96b7" d="M-21-1L-8-32H7L21-1Z" />
          <path d="M-27-25Q8-7 24-51Z" fill="#b4bcda" />
          <path d="M-3-35L-16-56" stroke={color} strokeWidth="4" />
          <circle cx="-16" cy="-56" r="5" fill="#faefcb" />
        </>
      )}
    </g>
  );
}

export function Station({
  grid,
  slot,
  select,
}: {
  grid: number[];
  slot?: number;
  select?: (i: number) => void;
}) {
  const uid = useId().replace(/:/g, '');
  const ref = (id: string) => 'url(#' + uid + id + ')';
  const { pairs } = layout(grid);
  return (
    <div className="sh-scene">
      <svg viewBox="0 0 660 342" aria-hidden="true">
        <defs>
          <linearGradient id={uid + 'sky'} x1="0" x2=".8" y2="1">
            <stop stopColor="#040d24" />
            <stop offset=".6" stopColor="#182154" />
            <stop offset="1" stopColor="#845169" />
          </linearGradient>
          <linearGradient id={uid + 'metal'}>
            <stop stopColor="#657ca2" />
            <stop offset=".28" stopColor="#b7c9db" />
            <stop offset=".48" stopColor="#687da2" />
            <stop offset=".69" stopColor="#353f66" />
            <stop offset="1" stopColor="#111831" />
          </linearGradient>
          <radialGradient id={uid + 'glow'}>
            <stop stopColor="#fff8d5" />
            <stop offset=".2" stopColor="#ffb66a" stopOpacity=".8" />
            <stop offset="1" stopColor="#e9748a" stopOpacity="0" />
          </radialGradient>
          <linearGradient id={uid + 'sea'} x1=".5" x2=".52" y2=".3">
            <stop stopColor="#ffc384" />
            <stop offset=".09" stopColor="#b97685" />
            <stop offset=".46" stopColor="#48436f" />
            <stop offset="1" stopColor="#091732" />
          </linearGradient>
        </defs>
        <rect width="660" height="342" fill={ref('sky')} />
        {stars.map(([x, y, r], i) => (
          <circle key={i} cx={x} cy={y} r={r} fill="#f9eadd" opacity={i % 3 ? 0.8 : 0.4} />
        ))}
        <circle cx="598" cy="57" r="35" fill="#e69b87" />
        <circle cx="588" cy="62" r="36" fill="#252559" />
        <path
          d="M0 290Q288 365 660 156"
          fill="none"
          stroke="#e6ccf1"
          strokeWidth=".8"
          opacity=".3"
        />
        <circle cx="558" cy="654" r="432" fill={ref('sea')} stroke="#ffde9b" strokeWidth="3" />
        <circle cx="535" cy="216" r="128" fill={ref('glow')} />
        <g transform="translate(330 171)">
          {[0, 1].map((i) => (
            <g key={i} transform={'translate(0 ' + (i ? 0 : 14) + ')'} fill="none">
              <ellipse rx="237" ry="118" stroke={i ? ref('metal') : '#0a142c'} strokeWidth="24" />
              <ellipse
                rx="237"
                ry="118"
                stroke={i ? '#272e51' : '#829cd1'}
                strokeWidth={i ? 12 : 3}
                strokeDasharray={i ? '9 3' : '3 10'}
              />
            </g>
          ))}
          {points.map(([x, y], i) => (
            <g key={i}>
              <path d={'M0 7L' + (x - 330) + ' ' + (y - 164)} stroke="#0c102a" strokeWidth="28" />
              <path d={'M0 0L' + (x - 330) + ' ' + (y - 171)} stroke="#647596" strokeWidth="20" />
              <path
                d={'M0 0L' + (x - 330) + ' ' + (y - 171)}
                stroke={grid[i] < 0 ? '#222e53' : bays[grid[i]].color}
                strokeWidth="5"
                strokeDasharray="17 4"
              />
            </g>
          ))}
          {pairs.map((on, i) => {
            if (!on) return null;
            const a = grid.indexOf(i * 2),
              b = grid.indexOf(i * 2 + 1);
            const k = (a + 1) % 6 === b ? a : b;
            return (
              <path
                key={i}
                d={
                  'M' +
                  (points[k][0] - 330) +
                  ' ' +
                  (points[k][1] - 171) +
                  'A237 118 0 0 1 ' +
                  (points[(k + 1) % 6][0] - 330) +
                  ' ' +
                  (points[(k + 1) % 6][1] - 171)
                }
                stroke="#fcdb83"
                strokeWidth="6"
                fill="none"
              />
            );
          })}
          <path fill={ref('metal')} stroke="#151b36" strokeWidth="3" d="M-60-3H60L30 47H-30Z" />
          <path d="M-25-9L-11-73H11L25-9" fill={ref('metal')} stroke="#1a2142" strokeWidth="3" />
          <path d="M0-68V-88M-20-54V-69M20-54V-69" stroke="#99b5d7" strokeWidth="3" />
          <circle cy="-88" r="4" fill="#ff926c" className="sh-pulse" />
          {[0, 1, 2].map((i) => (
            <g
              key={i}
              transform={
                'translate(0 ' +
                (-42 + i * 24) +
                ') scale(' +
                (i === 0 ? 0.55 : i === 1 ? 0.78 : 1) +
                ')'
              }
            >
              <rect x="-62" y="-2" width="124" height="25" rx="12" fill="#101831" />
              <ellipse rx="62" ry="19" fill={ref('metal')} stroke="#9eb5db" strokeWidth="2" />
              <ellipse rx="45" ry="12" fill="#253156" />
              <ellipse rx="24" ry="6" fill="#fada99" />
              <path
                d="M-54 14Q0 40 54 14"
                stroke="#9cfbff"
                strokeWidth="4"
                fill="none"
                strokeDasharray="6 4"
              />
            </g>
          ))}
        </g>
        {points.map(([x, y], i) => (
          <g key={i} transform={'translate(' + x + ' ' + y + ')'}>
            {grid[i] < 0 ? (
              <ellipse
                rx="36"
                ry="26"
                fill="#0b1531"
                stroke="#788dbb"
                strokeWidth="2.5"
                strokeDasharray="6 5"
              />
            ) : (
              <Module id={grid[i]} />
            )}
          </g>
        ))}
        <g className="sh-shuttle">
          <path fill="#95e8fa" d="M8 196L62 191V199Z" />
          <path fill="#edd9bb" d="M54 183L98 193 55 204 66 193Z" />
          <path fill="#485676" d="M62 186L83 193 60 196Z" />
        </g>
      </svg>
      {select &&
        points.map(([x, y], i) => (
          <button
            key={i}
            type="button"
            data-testid={'sh-slot-' + i}
            style={{ left: x / 6.6 + '%', top: y / 3.42 + '%' }}
            aria-label={'Berth ' + (i + 1) + ' · ' + (bays[grid[i]]?.name ?? 'Empty')}
            aria-pressed={slot === i}
            onClick={() => select(i)}
          >
            <span className={grid[i] < 0 ? 'sh-empty' : ''}>
              {grid[i] < 0 ? '+' : bays[grid[i]].name}
            </span>
          </button>
        ))}
    </div>
  );
}
