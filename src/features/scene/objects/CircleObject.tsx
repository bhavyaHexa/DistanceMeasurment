import { useEffect } from 'react';
import { Line } from './Line';
import { observer } from 'mobx-react-lite';
import { useStores } from '@/hooks/useStores';
import type { Vec3 } from '@/types/geometry';
import type { Measurement } from '@/types/measurement';
import { circleOutline } from '@/utils/circle';
import { circleEdgeCut } from '@/utils/circleEdge';
import { midpoint } from '@/utils/geometry';
import { measureColor } from '@/utils/measureColors';
import { DraggablePointMarker } from './DraggablePointMarker';
import { PointMarker } from './PointMarker';
import { SegmentLine } from './SegmentLine';
import { ValueLabel } from './ValueLabel';

/**
 * A circle (diameter) measurement in 3D: clicked points while placing, then the finished circle outline,
 * the full diameter line (or, set to Radius, the line from the centre to the edge point), the label at a quarter of the
 * diameter, and, when selected, two handles that slide along the model in
 * the circle's plane: the centre moves the whole circle, the edge point (the last click) resizes it. Both stay on the
 * model and in the plane: free over a face lying in the plane, else where the plane cuts the model nearest the pointer. A magnifier shows the handle being dragged.
 */
export const CircleObject = observer(function CircleObject({ measurement: m }: { measurement: Measurement }) {
  const { measurements, viewer, model } = useStores();
  const isSelected = measurements.isSelected(m.id);
  const fit = m.circle;
  const scene = model.scene;

  // Selected: its centre and edge point can be dragged along where the circle's plane cuts the model. Find that
  // cut now, while idle, so the drag starts at once instead of pausing to cut a scan of hundreds of thousands of triangles.
  // Not while dragging: moving the centre moves the plane every frame, and cutting each one would stall the drag.
  const dragging = viewer.isDragging;
  useEffect(() => {
    if (!isSelected || !fit || !scene || dragging) return;
    const timer = window.setTimeout(() => circleEdgeCut(scene, fit), 0);
    return () => window.clearTimeout(timer);
  }, [isSelected, fit, scene, dragging]);

  if (!m.visible) return null;

  const color = measureColor(m.colorIndex);
  const circle = measurements.circleOf(m);

  if (!m.a || !m.b) {
    const points = m.circle?.points ?? [];
    if (points.length === 0) return null;
    return (
      <group>
        {points.map((point, index) => (
          <PointMarker key={index} position={point} color={color} />
        ))}
      </group>
    );
  }

  const highlighted = isSelected && !viewer.isDragging;
  const outline = circle ? circleOutline(m.a, m.b, circle.normal) : [];
  // Diameter: the line right across, edge point to the opposite rim. Radius: the line from the centre to the edge point.
  const showRadius = m.circle?.radius === true;
  const opposite: Vec3 = showRadius ? m.a : [2 * m.a[0] - m.b[0], 2 * m.a[1] - m.b[1], 2 * m.a[2] - m.b[2]];

  return (
    <group>
      {outline.length >= 2 && (
        <group>
          <Line points={outline} color={color} lineWidth={3.5} depthTest={false} renderOrder={998} />
          {highlighted && (
            <Line points={outline} color="#ffffff" lineWidth={1.2} depthTest={false} renderOrder={999} />
          )}
        </group>
      )}
      <SegmentLine a={m.b} b={opposite} color={color} highlighted={highlighted} />
      <ValueLabel position={midpoint(m.a, m.b)} color={color} text={measurements.formatValue(m)} emphasized={isSelected} />
      {isSelected ? (
        <>
          <DraggablePointMarker
            target={{ kind: 'measurement', id: m.id, end: 'a' }}
            position={m.a}
            color={color}
            title="Drag to move the circle"
          />
          <DraggablePointMarker
            target={{ kind: 'measurement', id: m.id, end: 'b' }}
            position={m.b}
            color={color}
            title="Drag to resize the circle"
          />
        </>
      ) : (
        <>
          <PointMarker position={m.b} color={color} />
          <PointMarker position={opposite} color={color} />
        </>
      )}
    </group>
  );
});
