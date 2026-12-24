import { observer } from 'mobx-react-lite';
import { SELECTION_ENABLED } from '@/config/features';
import { useStores } from '@/hooks/useStores';
import { CalibrationGuides } from './objects/CalibrationGuides';
import { MeasurementObject } from './objects/MeasurementObject';
import { SelectionHighlights } from './objects/SelectionHighlights';
import { SnapIndicator } from './objects/SnapIndicator';
import type { SceneEntity } from '@/types/selection';

const hoveredPoint = (entity: SceneEntity | null) => (entity?.kind === 'point' ? entity.point : null);

/** Everything drawn on top of the model: calibration points, measurements and the snap ring. */
export const SceneOverlay = observer(function SceneOverlay() {
  const { measurements, viewer, workspace, selection } = useStores();

  return (
    <group>
      {workspace.step === 'calibrate' && <CalibrationGuides />}
      {workspace.step === 'measure' &&
        measurements.items.map((m) => <MeasurementObject key={m.id} measurement={m} />)}
      {SELECTION_ENABLED && workspace.step === 'measure' && <SelectionHighlights />}
      {/* Read every frame, not in render, so hovering re-renders nothing here. */}
      <SnapIndicator getPosition={() => viewer.snapPreview ?? hoveredPoint(selection.hoverPreview)} />
    </group>
  );
});
