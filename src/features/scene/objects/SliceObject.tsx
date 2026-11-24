import { Line } from '@react-three/drei';
import { Move3d, MoveHorizontal, MoveVertical } from 'lucide-react';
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

const along = (from: Vec3, axis: Vec3, distance: number): Vec3 => [
  from[0] + axis[0] * distance,
  from[1] + axis[1] * distance,
  from[2] + axis[2] * distance,
];

/**
 * A slice measurement in 3D: the outline where the cutting plane meets the model and the part of it that is
 * measured. When selected it shows S and E, which slide along the cut to choose the length. While its plane is
 * being adjusted it shows the plane instead, with handles to move and resize it, and A and B, which aim it.
 */
export const SliceObject = observer(function SliceObject({ measurement: m }: { measurement: Measurement }) {
  const { measurements, viewer } = useStores();
  if (!m.visible || !m.a) return null;

  const color = measureColor(m.colorIndex);
  if (!m.b) return <PointMarker position={m.a} color={color} />;

  const isSelected = measurements.isSelected(m.id);
  const adjusting = measurements.isAdjustingPlane(m.id);
  const slice = m.slice;
  const result = slice?.result;
  const measured = result && (slice.loop ? result.loop : result.arc);
  // Nothing to draw when the cut found no outline: show the straight line A-B instead, as a hint.
  const path: Vec3[] | null = measured && measured.length >= 2 ? measured : null;
  const labelAt = path ? path[Math.floor(path.length / 2)] : midpoint(m.a, m.b);
  const plane = adjusting ? measurements.slicePlane(m) : null;
  const size = measurements.planeSize(m);

  return (
    <group>
      {plane && <CutPlane frame={plane.frame} width={size.width} height={size.height} color={color} />}
      {isSelected && result && !slice.loop && result.outline.length >= 2 && (
        <Line points={result.outline} color={color} lineWidth={1.5} transparent opacity={0.3} depthTest={false} renderOrder={997} />
      )}
      {path ? (
        <group>
          <Line points={path} color={color} lineWidth={3.5} depthTest={false} renderOrder={998} />
          {isSelected && !viewer.isDragging && (
            <Line points={path} color="#ffffff" lineWidth={1.2} depthTest={false} renderOrder={999} />
          )}
        </group>
      ) : (
        <SegmentLine a={m.a} b={m.b} color={color} dashed />
      )}
      <ValueLabel position={labelAt} color={color} text={measurements.formatValue(m)} emphasized={isSelected} />

      {isSelected && slice && !adjusting && (
        <>
          <DraggablePointMarker
            target={{ kind: 'cut', id: m.id, end: 'start' }}
            position={slice.start}
            color={color}
            label="S"
            compact
            title="Start: drag along the cut"
          />
          <DraggablePointMarker
            target={{ kind: 'cut', id: m.id, end: 'end' }}
            position={slice.end}
            color={color}
            label="E"
            compact
            title="End: drag along the cut"
          />
        </>
      )}

      {adjusting && slice && plane && (
        <>
          <DraggablePointMarker
            target={{ kind: 'measurement', id: m.id, end: 'a' }}
            position={m.a}
            color={color}
            hollow
            compact
            title="Aim the plane"
          />
          <DraggablePointMarker
            target={{ kind: 'measurement', id: m.id, end: 'b' }}
            position={m.b}
            color={color}
            hollow
            compact
            title="Aim the plane"
          />
          <DraggablePointMarker
            target={{ kind: 'plane', id: m.id, part: 'offset' }}
            position={along(plane.frame.center, plane.frame.normal, measurements.knobDistance)}
            color={color}
            icon={Move3d}
            square
            compact
            title="Move the plane"
          />
          <DraggablePointMarker
            target={{ kind: 'plane', id: m.id, part: 'width' }}
            position={along(plane.frame.center, plane.frame.u, size.width / 2)}
            color={color}
            icon={MoveHorizontal}
            square
            compact
            title="Resize the plane"
          />
          <DraggablePointMarker
            target={{ kind: 'plane', id: m.id, part: 'height' }}
            position={along(plane.frame.center, plane.frame.v, size.height / 2)}
            color={color}
            icon={MoveVertical}
            square
            compact
            title="Resize the plane"
          />
        </>
      )}

      {!isSelected && (
        <>
          <PointMarker position={slice?.start ?? m.a} color={color} />
          <PointMarker position={slice?.end ?? m.b} color={color} />
        </>
      )}
    </group>
  );
});
