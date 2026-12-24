import { observer } from 'mobx-react-lite';
import { useStores } from '@/hooks/useStores';
import type { Measurement } from '@/types/measurement';
import { cn } from '@/utils/cn';
import { measureColor } from '@/utils/measureColors';
import { DiameterIcon, RadiusIcon } from './LengthIcons';

/** What a selected circle reports: its diameter (the default) or its radius. */
export const CircleControls = observer(function CircleControls({ measurement: m }: { measurement: Measurement }) {
  const { measurements } = useStores();
  if (!m.circle) return null;
  const radiusChosen = m.circle.radius === true;
  const color = measureColor(m.colorIndex);

  const choices = [
    { radius: false, label: 'Diameter', Icon: DiameterIcon, value: measurements.formatCircle(m, 'diameter') },
    { radius: true, label: 'Radius', Icon: RadiusIcon, value: measurements.formatCircle(m, 'radius') },
  ];

  return (
    <div role="radiogroup" aria-label="Length to report" className="grid grid-cols-2 gap-1 rounded-lg bg-gray-100 p-[3px]">
      {choices.map(({ radius, label, Icon, value }) => {
        const checked = radiusChosen === radius;
        return (
          <button
            key={label}
            type="button"
            role="radio"
            aria-checked={checked}
            title={label}
            onClick={() => measurements.setCircleRadius(m.id, radius)}
            className={cn(
              'flex h-10 cursor-pointer items-center justify-center gap-2 rounded-md transition-colors',
              checked ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-600 hover:text-gray-900',
            )}
          >
            <span aria-hidden className="flex shrink-0" style={{ color }}>
              <Icon className="size-4" />
            </span>
            <span className="sr-only">{label}:</span>
            <span className="text-sm font-semibold tabular-nums">{value}</span>
          </button>
        );
      })}
    </div>
  );
});
