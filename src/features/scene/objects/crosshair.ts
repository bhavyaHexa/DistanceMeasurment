/**
 * The one crosshair used for every draggable point: in the magnifier and on a point marker while it is hovered.
 * Four short hairlines with a gap round the point and a small dot on it, each line edged in white so it
 * reads on any surface. Coordinates are relative to the centre; strokes keep their width at any size.
 */
export const CROSSHAIR_COLOR = '#f59e0b';
/** Where each arm starts and ends, measured from the centre. */
const ARM_INNER = 6;
const ARM_OUTER = 22;
/** Half the drawing's width: the arms plus room for their white edge. */
const EXTENT = ARM_OUTER + 2;

export const CROSSHAIR_ARMS: readonly (readonly [number, number, number, number])[] = [
  [0, -ARM_OUTER, 0, -ARM_INNER],
  [0, ARM_INNER, 0, ARM_OUTER],
  [-ARM_OUTER, 0, -ARM_INNER, 0],
  [ARM_INNER, 0, ARM_OUTER, 0],
];

export const CROSSHAIR_VIEW_BOX = `${-EXTENT} ${-EXTENT} ${EXTENT * 2} ${EXTENT * 2}`;

/** The crosshair as SVG markup `size` CSS pixels wide, for DOM built outside React (the magnifier). */
export function crosshairSvg(size: number, style = ''): string {
  const arms = CROSSHAIR_ARMS.map(
    ([x1, y1, x2, y2]) => `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" vector-effect="non-scaling-stroke" />`,
  ).join('');
  return `<svg viewBox="${CROSSHAIR_VIEW_BOX}" width="${size}" height="${size}" style="${style}" aria-hidden="true">
  <g stroke="white" stroke-width="2.5" stroke-linecap="round" opacity="0.7">${arms}</g>
  <g stroke="${CROSSHAIR_COLOR}" stroke-width="1" stroke-linecap="round">${arms}</g>
  <circle r="2" fill="${CROSSHAIR_COLOR}" stroke="white" stroke-width="1" vector-effect="non-scaling-stroke" />
</svg>`;
}
