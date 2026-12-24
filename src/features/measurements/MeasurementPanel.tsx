import { observer } from 'mobx-react-lite';
import { Download, Pencil } from 'lucide-react';
import { PanelHeader } from '@/components/PanelHeader';
import { Button } from '@/components/ui/Button';
import { useStores } from '@/hooks/useStores';
import { calibrationMode } from '@/utils/calibrationModes';
import { useMeasurementActions } from './hooks/useMeasurementActions';
import { MeasurementRow } from './MeasurementRow';
import { NewMeasurementMenu } from './NewMeasurementMenu';

export const MeasurementPanel = observer(function MeasurementPanel() {
  const { calibration, measurements, workspace } = useStores();
  const { confirmClearAll, exportCsv } = useMeasurementActions();

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="mx-4 mt-4 flex items-center gap-3 rounded-lg border border-yellow-300 bg-yellow-50 py-3 pr-3 pl-4 text-sm text-amber-900">
        <span className="flex-1">
          Calibration: {calibration.summary} ({calibrationMode(calibration.mode).name.toLowerCase()})
        </span>
        <button
          type="button"
          onClick={() => workspace.openStep('calibrate')}
          aria-label="Change calibration"
          title="Change calibration"
          className="cursor-pointer rounded p-1 hover:bg-yellow-100"
        >
          <Pencil aria-hidden className="size-4" />
        </button>
      </div>

      <PanelHeader
        title={
          <>
            Measurements
            <span className="rounded-full bg-gray-100 px-2 py-0.5 text-xs font-medium text-gray-600">
              {measurements.items.length}
            </span>
          </>
        }
        action={
          <NewMeasurementMenu
            onStraight={measurements.startNew}
            onCurve={measurements.startNewSlice}
            onDiameter={measurements.startNewCircle}
          />
        }
      />

      {measurements.items.length === 0 ? (
        <div className="flex flex-1 flex-col items-center justify-center gap-1 px-6 py-10 text-center">
          <p className="text-sm font-medium">No measurements yet</p>
          <p className="text-sm text-gray-600">
            Click New, then choose Straight to measure between two points, Curve to measure along a curved surface, or Diameter to measure a circle.
          </p>
        </div>
      ) : (
        <ul className="flex flex-1 flex-col gap-1 overflow-y-auto p-3">
          {measurements.items.map((m) => (
            <MeasurementRow key={m.id} measurement={m} />
          ))}
        </ul>
      )}

      {measurements.hasCompleted && (
        <div className="flex items-center justify-between gap-3 border-t border-gray-200 px-4 py-3">
          <Button variant="danger" size="sm" onClick={confirmClearAll}>
            Clear all
          </Button>
          <Button size="sm" icon={Download} onClick={exportCsv}>
            Export CSV
          </Button>
        </div>
      )}
    </div>
  );
});
