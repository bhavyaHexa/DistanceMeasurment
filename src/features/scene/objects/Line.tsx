import { useEffect, useLayoutEffect, useMemo } from 'react';
import type { LineProps } from '@react-three/drei';
import { useThree } from '@react-three/fiber';
import { Color, Vector2, Vector3, Vector4 } from 'three';
import { Line2, LineGeometry, LineMaterial, LineSegments2, LineSegmentsGeometry } from 'three-stdlib';

/** Turns the dash pattern on or off (a shader define, so the material is rebuilt). */
function setDashed(material: LineMaterial, dashed: boolean) {
  if (dashed) material.defines.USE_DASH = '';
  else delete material.defines.USE_DASH;
  material.needsUpdate = true;
}

/**
 * drei's `<Line>`, with one fix: the material lives as long as the line, not as long as its points.
 *
 * drei disposes the material whenever the points change. A dragged point changes them every frame, so three.js
 * dropped the line shader and compiled it again, frame after frame; a compile takes tens of milliseconds (more under
 * Direct3D on Windows), which made every point drag stutter. Here only the geometry is replaced when the points
 * change; the material, and so its compiled shader, is kept. Everything else matches drei (same props, same look).
 */
export function Line({ points, color = 0xffffff, vertexColors, linewidth, lineWidth, segments, dashed, ...rest }: LineProps) {
  const size = useThree((state) => state.size);
  const line = useMemo(() => (segments ? new LineSegments2() : new Line2()), [segments]);
  const material = useMemo(() => new LineMaterial(), []);
  const firstColor = vertexColors?.[0];
  const itemSize = Array.isArray(firstColor) && firstColor.length === 4 ? 4 : 3;

  const geometry = useMemo(() => {
    const geom = segments ? new LineSegmentsGeometry() : new LineGeometry();
    const values = points.map((p) => {
      if (p instanceof Vector3 || p instanceof Vector4) return [p.x, p.y, p.z];
      if (p instanceof Vector2) return [p.x, p.y, 0];
      if (Array.isArray(p)) return p.length === 3 ? [p[0], p[1], p[2]] : [p[0], p[1], 0];
      return p as unknown as number[];
    });
    geom.setPositions(values.flat() as number[]);
    if (vertexColors) geom.setColors(vertexColors.map((c) => (c instanceof Color ? c.toArray() : [...c])).flat(), itemSize);
    return geom;
  }, [points, segments, vertexColors, itemSize]);

  useLayoutEffect(() => {
    line.computeLineDistances();
  }, [points, line]);

  useLayoutEffect(() => setDashed(material, !!dashed), [dashed, material]);

  // The old geometry goes when the points change; the material only when the line is removed.
  useEffect(() => () => geometry.dispose(), [geometry]);
  useEffect(() => () => material.dispose(), [material]);

  return (
    <primitive object={line} {...rest}>
      <primitive object={geometry} attach="geometry" />
      <primitive
        object={material}
        attach="material"
        color={vertexColors ? 0xffffff : color}
        vertexColors={Boolean(vertexColors)}
        resolution={[size.width, size.height]}
        linewidth={linewidth ?? lineWidth ?? 1}
        dashed={dashed}
        transparent={itemSize === 4}
        {...rest}
      />
    </primitive>
  );
}
