/** Icons for the two lengths a slice can report. Both draw in `currentColor`. */

interface IconProps {
  className?: string;
}

/** The part of the cut from the start point (filled) to the end point (hollow). */
export function ArcLengthIcon({ className }: IconProps) {
  return (
    <svg aria-hidden viewBox="0 0 30 14" fill="none" stroke="currentColor" className={className}>
      <path d="M5 10Q15 0 25 10" strokeWidth={2} />
      <circle cx={5} cy={10} r={3.2} fill="currentColor" stroke="none" />
      <circle cx={25} cy={10} r={3} fill="white" strokeWidth={2} />
    </svg>
  );
}

/** A circle with a line right across it through the centre, ending on the rim at both sides. */
export function DiameterIcon({ className }: IconProps) {
  return (
    <svg aria-hidden viewBox="0 0 16 16" fill="none" stroke="currentColor" className={className}>
      <circle cx={8} cy={8} r={6.5} strokeWidth={1.6} />
      <path d="M3.4 12.6L12.6 3.4" strokeWidth={1.8} strokeLinecap="round" />
    </svg>
  );
}

/** A circle with a line from its centre (a dot) out to the rim. */
export function RadiusIcon({ className }: IconProps) {
  return (
    <svg aria-hidden viewBox="0 0 16 16" fill="none" stroke="currentColor" className={className}>
      <circle cx={8} cy={8} r={6.5} strokeWidth={1.6} />
      <path d="M8 8L12.6 3.4" strokeWidth={1.8} strokeLinecap="round" />
      <circle cx={8} cy={8} r={1.8} fill="currentColor" stroke="none" />
    </svg>
  );
}

/** The whole closed outline of the cut. */
export function LoopLengthIcon({ className }: IconProps) {
  return (
    <svg aria-hidden viewBox="0 0 16 16" fill="none" stroke="currentColor" className={className}>
      <circle cx={8} cy={8} r={6} strokeWidth={2.2} />
    </svg>
  );
}
