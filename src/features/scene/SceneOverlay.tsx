import { observer } from 'mobx-react-lite';
import { SELECTION_ENABLED } from '@/config/features';
import { useStores } from '@/hooks/useStores';
import { CalibrationGuides } from './objects/CalibrationGuides';
import { MeasurementObject } from './objects/MeasurementObject';
import { SelectionHighlights } from './objects/SelectionHighlights';
import { SnapIndicator } from './objects/SnapIndicator';

/** Everything drawn on top of the model: calibration points, measurements and the snap ring. */
export const SceneOverlay = observer(function SceneOverlay() {
  const { measurements, viewer, workspace } = useStores();

  return (
    <group>
      {workspace.step === 'calibrate' && <CalibrationGuides />}
      {workspace.step === 'measure' &&
        measurements.items.map((m) => <MeasurementObject key={m.id} measurement={m} />)}
      {SELECTION_ENABLED && workspace.step === 'measure' && <SelectionHighlights />}
      {viewer.snapPreview && <SnapIndicator position={viewer.snapPreview} />}
    </group>
  );
});
