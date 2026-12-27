// Drawn on a 40 × 48 unit grid so the lettering stays crisp in offline builds.
const glyphs: Record<string, string> = {
  A:'M0 48 13 0H27L40 48H28L26 38H14L12 48ZM16 28H24L20 10Z',
  C:'M38 0V11H13V37H38V48H9L1 40V8L9 0Z',
  E:'M2 0H38V10H14V19H34V29H14V38H38V48H2Z',
  G:'M38 0V10H13V38H27V29H20V20H39V48H8L1 41V7L8 0Z',
  H:'M2 0H14V18H26V0H38V48H26V29H14V48H2Z',
  I:'M7 0H33V9H26V39H33V48H7V39H14V9H7Z',
  L:'M2 0H14V37H37V48H2Z',
  N:'M2 0H15L27 27V0H38V48H25L13 21V48H2Z',
  O:'M1 8 9 0H31L39 8V40L31 48H9L1 40ZM13 10V38H27V10Z',
  R:'M2 0H31L38 7V24L31 31 40 48H26L18 32H14V48H2ZM14 10V22H26V10Z',
  T:'M0 0H40V11H26V48H14V11H0Z',
};

export function StarboundMark() {
  return (
    <svg viewBox="0 0 394 116" fill="currentColor" fillRule="evenodd" aria-hidden="true">
      <path d="M0 2H19V50H14V7H0ZM394 2H375V50H380V7H394Z"/>
      {['GALACTIC', 'CHRONICLE'].map((word, row) => (
        <g key={word} transform={'translate(' + (row ? 1 : 23) + ' ' + (row ? 63 : 2) + ')'}>
          {[...word].map((letter, index) =>
            <path key={index} d={glyphs[letter]} transform={'translate(' + index * 44 + ' 0)'} />
          )}
        </g>
      ))}
    </svg>
  );
}
