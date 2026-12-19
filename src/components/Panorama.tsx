import { useId } from 'react';
// Small vector prints keep the journal available on the first offline launch.
const palettes: Record<string, string[]> = {
  coruscant: ['#301859', '#e87095', '#ffd393', '#753f78', '#27204b'],
  lothal: ['#4279a0', '#fee096', '#fffadf', '#db9752', '#804344'],
  bespin: ['#90374d', '#ffad7f', '#ffe9b2', '#cb6368', '#592944'],
  naboo: ['#157995', '#bbebc6', '#ffffcc', '#499b87', '#184d57'],
  kamino: ['#182f58', '#92d8db', '#ccf9ff', '#438199', '#172f50'],
  mon_cala: ['#354d99', '#f89ca0', '#ffdfbf', '#665cab', '#263763'],
  tatooine: ['#c24937', '#ffbb6a', '#fff9c2', '#dc722d', '#873325'],
  corellia: ['#143543', '#ade2ca', '#f5d485', '#357682', '#153847'],
  hoth: ['#293a80', '#b3ffff', '#e9ffff', '#759dce', '#34457d'],
};
export function Panorama({ id }: { id: string }) {
  const uid = useId();
  const [sky, horizon, sun, mid, front] = palettes[id] ?? palettes.hoth;
  const city = id === 'coruscant' || id === 'corellia';
  const water = ['mon_cala', 'kamino', 'naboo'].includes(id);
  const cold = id === 'hoth';
  return (
    <svg aria-hidden="true" viewBox="0 0 440 166" preserveAspectRatio="xMidYMid slice">
      <defs>
        <linearGradient id={uid} x2="0%" y2="100%">
          <stop stopColor={sky} />
          <stop offset=".75" stopColor={horizon} />
        </linearGradient>
      </defs>
      <rect width="440" height="166" fill={'url(#' + uid + ')'} />
      {Array.from({ length: 40 }, (_, i) => (
        <circle
          key={i}
          fill={sun}
          opacity=".8"
          cx={(i * 73) % 437}
          cy={(i * i * 109) % 78}
          r={i % 6 === 0 ? 1.1 : 0.5}
        />
      ))}
      <circle fill={sun} cx={308} cy={70} r={48} />
      <circle fill="none" stroke={sun} opacity=".4" cx={308} cy={70} r={54} />
      {id === 'tatooine' ? (
        <circle fill={sun} cx={240} cy={83} r={19} />
      ) : (
        <path
          fill={sun}
          opacity=".55"
          d="M108 46l110-2 42-6 32 6 65 1zM335 69l47-8 58 8zM48 28l27-5 80 6z"
        />
      )}
      <path
        fill={mid}
        d={
          cold
            ? 'M0 60L46 95 92 45 142 94 224 28 289 106 360 70 407 103 440 75V166H0Z'
            : 'M0 104 Q65 28 165 93T336 92Q390 66 440 73V166H0Z'
        }
      />
      {cold && (
        <path
          fill={sun}
          d="M92 45L67 81 91 66 106 83ZM224 28L161 81 217 56 198 93 234 61 260 73Z"
        />
      )}
      {city &&
        Array.from({ length: 27 }, (_, i) => {
          const h = 26 + ((i * 31) % 77);
          return (
            <g
              key={i}
              transform={'translate(' + i * 17 + ' ' + (136 - h) + ')'}
              fill={i % 3 ? front : mid}
            >
              <rect width="16" height={h} />
              <path d="M3 2V-5H7V-23H8V-8H13V2Z" />
              <path stroke={sun} strokeDasharray="3 3" d="M4 4H15M4 10H13M4 16H10M4 22H15" />
            </g>
          );
        })}
      {id === 'corellia' && (
        <path fill={front} d="M0 21L301 30 278 37H69V124H46V37H0ZM240 32H242V71H240Z" />
      )}
      {water && (
        <>
          <rect fill={front} y="108" width="440" height="58" />
          {Array.from({ length: 30 }, (_, i) => (
            <rect
              key={i}
              x={(i * 93) % 410}
              y={110 + ((i * 29) % 54)}
              width={i % 3 ? 24 : 51}
              height="2"
              opacity=".68"
              fill={i % 3 ? mid : horizon}
            />
          ))}
        </>
      )}
      {id === 'naboo' &&
        [204, 237, 270, 303, 336, 369, 402, 435].map((x, i) => (
          <g key={x} fill={front} transform={'translate(' + x + ' 89)'}>
            <path d="M0 0H34V24H30C30 2 4 2 4 24H0Z" />
            {i % 3 === 1 && <path d="M-5 1V-27Q-5-37 1-39L3-49 5-39Q11-37 11-27V1Z" />}
          </g>
        ))}
      {id === 'lothal' && (
        <path
          fill={front}
          d="M250 103L260 79 274 76 277 52 286 44 299 102ZM338 104L350 77 367 75 377 107Z"
        />
      )}
      {id === 'mon_cala' &&
        [48, 92, 250, 360, 400].map((x, i) => (
          <g key={x} fill={front}>
            <ellipse cx={x} cy={108} rx={31} ry={18 + (i % 3) * 11} />
            <ellipse cx={x} cy={97} rx={11} ry={3} fill={horizon} />
          </g>
        ))}
      {(id === 'bespin' || id === 'kamino') &&
        [76, 222, 360].map((x, i) => (
          <g
            key={x}
            fill={front}
            transform={
              'translate(' + x + ' ' + [83, 69, 92][i] + ') scale(' + [0.75, 0.54, 1][i] + ')'
            }
          >
            <path d="M-60 0Q0-13 60 0Q40 14 12 15L5 32 0 70 -5 32 -12 15Q-40 14-60 0ZM-30 0V-11H-16V-24H-9V-44H-7V-16H10V-26H14V-12H22V0Z" />
            <path stroke={sun} d="M-48 2H48" />
          </g>
        ))}
      {id === 'kamino' &&
        Array.from({ length: 48 }, (_, i) => (
          <path
            key={i}
            stroke={sun}
            opacity=".4"
            d={'M' + i * 10 + ' ' + ((i * 73) % 105) + 'l-14 32'}
          />
        ))}
      {!water && <path fill={front} d="M0 87Q84 68 204 119T440 102V166H0Z" />}
      <path fill={sky} opacity=".65" d="M0 109Q159 170 266 140T440 144V166H0Z" />
      <g transform="translate(180 39) rotate(-13)">
        <path fill={front} d="M0 0L26-2 38-10 36-2 61 1 34 4 23 11 25 4Z" />
        <path stroke={sun} d="M-95 1H4" />
      </g>
    </svg>
  );
}
