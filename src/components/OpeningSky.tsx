import React from 'react';

// An asymmetric courier with two engine booms and a copper dorsal fin.
export function OpeningSky({ paused }: { paused: boolean }) {
  return (
    <span className="sl-sky" data-paused={paused} aria-hidden="true">
      {[0, 1, 2].map((i) => (
        <svg key={i} viewBox="0 0 200 48" fill="none">
          <path d="M0 21 109 19V23ZM6 32 123 30V33Z" fill="#a6eaff" opacity=".45" />
          <path
            d="M113 21 97 4 115 8 153 22 122 45 109 44 124 28Z"
            fill="#2c2a33"
            stroke="#c98b53"
          />
          <path d="M106 18 135 15 143 9 151 9 163 17 195 23 200 27 159 32 111 29Z" fill="#0d1726" />
          <path d="M109 18 135 15 143 9H151L163 17 194 23 158 21 139 18Z" fill="#c3895a" />
          <path d="M149 12H154L160 17H150Z" fill="#1e2737" />
          <path d="M112 25 158 27 135 32 109 30Z" fill="#454252" />
          <path
            d="M105 18V24M110 28V33"
            stroke="#85e4ff"
            strokeWidth="4"
            style={{ filter: 'drop-shadow(0 0 4px #95eaff)' }}
          />
          <path d="M175 23h6M143 25h4" stroke="#ffe4bc" strokeWidth="1.6" />
        </svg>
      ))}
    </span>
  );
}
