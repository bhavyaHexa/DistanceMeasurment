import { Line } from '@react-three/drei';
import { observer } from 'mobx-react-lite';
import { useStores } from '@/hooks/useStores';
import type { Vec3 } from '@/types/geometry';
import type { Measurement } from '@/types/measurement';
import { circleOutline } from '@/utils/circle';
import { midpoint } from '@/utils/geometry';
import { measureColor } from '@/utils/measureColors';
import { DraggablePointMarker } from './DraggablePointMarker';
import { PointMarker } from './PointMarker';
import { SegmentLine } from './SegmentLine';
import { ValueLabel } from './ValueLabel';

/**
 * A circle (diameter) measurement in 3D: clicked points while placing, then the finished circle outline,
 * full diameter line, label at a quarter of the diameter, and, when selected, the last clicked point as a handle to resize it.
 */
export const CircleObject = observer(function CircleObject({ measurement: m }: { measurement: Measurement }) {
  const { measurements, viewer } = useStores();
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

  const isSelected = measurements.isSelected(m.id);
  const highlighted = isSelected && !viewer.isDragging;
  const outline = circle ? circleOutline(m.a, m.b, circle.normal) : [];
  const opposite: Vec3 = [2 * m.a[0] - m.b[0], 2 * m.a[1] - m.b[1], 2 * m.a[2] - m.b[2]];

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
          <PointMarker position={m.a} color={color} />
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
