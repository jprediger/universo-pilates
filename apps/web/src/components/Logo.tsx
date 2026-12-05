/**
 * Logo: symbol + UNIVERSO / PILATES in one SVG, so the parts stay aligned at any size (HTML text
 * snaps to pixels). Horizontal (default): symbol | text, the symbol's top and bottom exactly on the
 * cap top of UNIVERSO and the baseline of PILATES (156.2 = cap height 0.703 × 107 + gap + PILATES
 * baseline). Stacked: symbol above, text centered below.
 * Symbol paths traced from docs/brand/logo-reference.png (see docs/brand/logo-mark.svg).
 */
export function Logo({ className, stacked }: { className?: string; stacked?: boolean }) {
  // Stacked layout: symbol 3.4× (≈ half the text width, as in the reference), text centered at x.
  const x = 328;
  const symbol = stacked ? `translate(${x - (94.3 * 3.4) / 2} 0) scale(3.4)` : 'scale(1.708)';
  const top = stacked ? 91.45 * 3.4 + 60 : 0;
  return (
    <svg
      viewBox={stacked ? `0 0 ${x * 2} ${top + 156.2}` : '0 0 922 156.2'}
      overflow="visible"
      role="img"
      aria-label="Universo Pilates"
      className={className}
    >
      <g transform={symbol}>
        <path
          className="fill-primary"
          d="M0 1.5C14.2 1.6 26 10.8 26 22.8V49.7C26 62.6 29.4 68.5 34.1 74.5 17.9 80.9 0 64.5 0 40.1ZM94.3 33.9C84.9 35.5 75.3 44.5 69.5 57 61.8 73.4 49.2 92.5 22.2 82.4 40.6 95.5 61.7 93.5 77 82 87.3 74.2 94 61 94.3 48.6Z"
        />
        <path
          className="fill-brand-sage"
          d="M94.3 0V29C83.9 31 72 40.7 66.8 50.6 58.2 67 48.8 74.3 38.1 75.7 48 69.4 53.9 58.8 54.7 42.7 55.8 20.2 71.7 0.5 94.3 0Z"
        />
      </g>
      {!stacked && (
        <line
          x1="216"
          x2="216"
          y2="156.2"
          className="stroke-primary"
          strokeWidth="1"
          vectorEffect="non-scaling-stroke"
        />
      )}
      {/* Centered text: shift by half the letter spacing, which also trails the last letter. */}
      <g
        className="font-sans"
        fontWeight="450"
        textAnchor={stacked ? 'middle' : undefined}
        transform={`translate(0 ${top})`}
      >
        <text
          x={stacked ? x + 20.3 / 2 : 266}
          y="75.2"
          fontSize="107"
          letterSpacing="20.3"
          className="fill-primary"
        >
          UNIVERSO
        </text>
        <text
          x={stacked ? x + 52.2 / 2 : 301.5}
          y="156.2"
          fontSize="64.5"
          letterSpacing="52.2"
          className="fill-brand-sage"
        >
          PILATES
        </text>
      </g>
    </svg>
  );
}
