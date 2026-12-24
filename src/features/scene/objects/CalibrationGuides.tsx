import { observer } from 'mobx-react-lite';
import { useStores } from '@/hooks/useStores';
import { CALIBRATION_COLOR } from '@/utils/measureColors';
import { CrosshairIcon } from './CrosshairIcon';
import { DraggablePointMarker } from './DraggablePointMarker';
import { PointLoupe } from './PointLoupe';
import { SegmentLine } from './SegmentLine';

/** Draft calibration points A/B (a crosshair on hover) and the line between them, with a magnifier on the point being dragged. The chosen calibration is not drawn. */
export const CalibrationGuides = observer(function CalibrationGuides() {
  const { calibration, viewer } = useStores();
  const { a, b } = calibration.draft;
  const drag = viewer.drag;
  const dragged = drag?.target.kind === 'calibration' ? drag.target.end : null;
  const loupeAt = dragged === 'a' ? a : dragged === 'b' ? b : null;

  return (
    <group>
      {a && b && <SegmentLine a={a} b={b} color={CALIBRATION_COLOR} highlighted />}
      {a && <DraggablePointMarker target={{ kind: 'calibration', end: 'a' }} position={a} color={CALIBRATION_COLOR} label="A" hoverIcon={CrosshairIcon} title="Drag to move point A" />}
      {b && <DraggablePointMarker target={{ kind: 'calibration', end: 'b' }} position={b} color={CALIBRATION_COLOR} label="B" hoverIcon={CrosshairIcon} title="Drag to move point B" />}
      {loupeAt && <PointLoupe point={loupeAt} />}
    </group>
  );
});
