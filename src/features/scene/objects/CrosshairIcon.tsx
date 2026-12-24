import { CROSSHAIR_ARMS, CROSSHAIR_COLOR, CROSSHAIR_VIEW_BOX } from './crosshair';

/** The calibration crosshair (see crosshair.ts) as a React icon. Size it with `className`. */
export function CrosshairIcon({ className }: { className?: string }) {
  return (
    <svg viewBox={CROSSHAIR_VIEW_BOX} className={className} aria-hidden>
      <g stroke="white" strokeWidth={2.5} strokeLinecap="round" opacity={0.7}>
        {CROSSHAIR_ARMS.map(([x1, y1, x2, y2], i) => (
          <line key={i} x1={x1} y1={y1} x2={x2} y2={y2} vectorEffect="non-scaling-stroke" />
        ))}
      </g>
      <g stroke={CROSSHAIR_COLOR} strokeWidth={1} strokeLinecap="round">
        {CROSSHAIR_ARMS.map(([x1, y1, x2, y2], i) => (
          <line key={i} x1={x1} y1={y1} x2={x2} y2={y2} vectorEffect="non-scaling-stroke" />
        ))}
      </g>
      <circle r={2} fill={CROSSHAIR_COLOR} stroke="white" strokeWidth={1} vectorEffect="non-scaling-stroke" />
    </svg>
  );
}
