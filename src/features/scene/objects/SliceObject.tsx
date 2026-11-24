import { Line } from '@react-three/drei';
import { observer } from 'mobx-react-lite';
import { useStores } from '@/hooks/useStores';
import type { Vec3 } from '@/types/geometry';
import type { Measurement } from '@/types/measurement';
import { midpoint } from '@/utils/geometry';
import { measureColor } from '@/utils/measureColors';
import { CutPlane } from './CutPlane';
import { DraggablePointMarker } from './DraggablePointMarker';
import { PointMarker } from './PointMarker';
import { SegmentLine } from './SegmentLine';
import { ValueLabel } from './ValueLabel';

/** The preview plane is this many times the model's radius across. */
const PLANE_SIZE_FACTOR = 2.4;

/**
 * A slice measurement in 3D: the outline where the cutting plane meets the model (the arc from A to B, or the
 * whole loop), its length, and the plane itself while selected. A and B are draggable when selected.
 */
export const SliceObject = observer(function SliceObject({ measurement: m }: { measurement: Measurement }) {
  const { measurements, model, viewer } = useStores();
  if (!m.visible || !m.a) return null;

  const color = measureColor(m.colorIndex);
  if (!m.b) return <PointMarker position={m.a} color={color} />;

  const isSelected = measurements.isSelected(m.id);
  const result = m.slice?.result;
  const outline = result && (m.slice!.loop ? result.loop : result.arc);
  // Nothing to draw when the cut found no outline: show the straight line A-B instead, as a hint.
  const path: Vec3[] | null = outline && outline.length >= 2 ? outline : null;
  const labelAt = path ? path[Math.floor(path.length / 2)] : midpoint(m.a, m.b);

  return (
    <group>
      {isSelected && result && (
        <CutPlane
          center={midpoint(m.a, m.b)}
          normal={result.normal}
          size={model.boundingRadius * PLANE_SIZE_FACTOR}
          color={color}
        />
      )}
      {path ? (
        <group>
          <Line points={path} color={color} lineWidth={4} depthTest={false} renderOrder={998} />
          {isSelected && !viewer.isDragging && (
            <Line points={path} color="#ffffff" lineWidth={1.5} depthTest={false} renderOrder={999} />
          )}
        </group>
      ) : (
        <SegmentLine a={m.a} b={m.b} color={color} dashed />
      )}
      <ValueLabel position={labelAt} color={color} text={measurements.formatValue(m)} emphasized={isSelected} />
      {isSelected ? (
        <>
          <DraggablePointMarker target={{ kind: 'measurement', id: m.id, end: 'a' }} position={m.a} color={color} />
          <DraggablePointMarker target={{ kind: 'measurement', id: m.id, end: 'b' }} position={m.b} color={color} />
        </>
      ) : (
        <>
          <PointMarker position={m.a} color={color} />
          <PointMarker position={m.b} color={color} />
        </>
      )}
    </group>
  );
});
