import React from 'react';
import type { Hull } from '../engine/rescueFlight';

export function Ship({ hull }: { hull: Hull }) {
  return (
    <svg viewBox="0 0 64 64" aria-hidden="true" className="ll-craft">
      <path d="M18 43L21 61L25 43M39 43L43 61L46 43" fill="#64faff" />
      <path
        fill="#879cb6"
        stroke="#273753"
        strokeWidth="1.3"
        d={
          [
            'M30 7L36 14L45 31L59 42L56 50L32 44L8 50L5 42L19 31Z',
            'M32 10L49 29L57 6L60 38L43 47H21L4 38L7 6L15 29Z',
            'M32 8L55 17L60 38L45 49L32 44L19 49L4 38L9 17Z',
          ][hull]
        }
      />
      <path
        fill={['#ff8342', '#65c3ff', '#cda2ff'][hull]}
        d="M20 24L20 43L7 46L10 38ZM44 24V43L57 46L54 38Z"
      />
      <path
        d="M32 2Q41 12 40 38L35 49H29L24 38Q23 12 32 2"
        fill="#f2e4d3"
        stroke="#5a7083"
        strokeWidth="1.3"
      />
      <path d="M32 2Q41 12 40 38L35 49H32" fill="#a6b5c7" />
      <path d="M32 11L37 21L32 26L27 21Z" fill="#17456a" stroke="#6ff6ff" />
      <path
        d="M17 44V33L21 25L25 33V44ZM39 44V33L43 25L47 33V44Z"
        fill="#eef5f8"
        stroke="#576e82"
        strokeWidth="1.3"
      />
      <path d="M17 45H25M39 45H47" stroke="#89fcff" strokeWidth="3" />
    </svg>
  );
}
export function Rock() {
  return (
    <svg viewBox="0 0 50 50" aria-hidden="true" className="ll-rock">
      <path fill="#586681" d="M5 29L11 12L30 5L43 16L40 33L23 45L10 40Z" />
      <path fill="#97a5b6" d="M5 29L11 12L30 5L21 18L12 20Z" />
      <path fill="#343e55" d="M43 16L40 33L23 45L10 40L29 32Z" />
      <path fill="#75859b" d="M21 18L30 5L43 16L31 15Z" />
      <path fill="#485572" d="M14 28L19 23L26 25L24 31L16 33Z" />
      <path fill="#8692a4" d="M39 43L45 38L48 42L42 46ZM3 6L5 4L9 7L6 11Z" />
    </svg>
  );
}
