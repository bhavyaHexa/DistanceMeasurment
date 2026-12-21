import { observer } from 'mobx-react-lite';
import { ChevronDown, FlipHorizontal2, RotateCcw } from 'lucide-react';
import { useStores } from '@/hooks/useStores';
import type { Measurement, SliceStatus } from '@/types/measurement';
import { cn } from '@/utils/cn';
import { measureColor } from '@/utils/measureColors';
import { ArcLengthIcon, LoopLengthIcon } from './LengthIcons';
import { SliderRow } from './SliderRow';

const PROBLEMS: Partial<Record<SliceStatus, string>> = {
  degenerate: 'A and B point along the view, so the cut plane is undefined. Rotate the view and place them again.',
  'no-cut': 'The plane does not cross the model here. Move or enlarge the plane.',
  'not-same-cut': 'The start and end points are not on the same cut outline. Drag one of them onto the same outline as the other.',
};

/**
 * What a selected slice measures: the part of the cut between the start and end points (dragged in the 3D view)
 * or the whole loop.
 * The cutting plane's tilt, position and size are tucked away under "Adjust plane".
 */
export const SliceControls = observer(function SliceControls({ measurement: m }: { measurement: Measurement }) {
  const { measurements } = useStores();
  const slice = m.slice;
  if (!slice) return null;
  const result = slice.result;
  const problem = result ? PROBLEMS[result.status] : undefined;
  const hasLoop = result?.loopLength != null;
  const adjusting = measurements.isAdjustingPlane(m.id);
  const size = measurements.planeSize(m);
  const longest = Math.max(size.width, size.height);
  const planeChanged = slice.tilt !== 0 || slice.offset !== 0 || slice.size !== null;
  const { maxOffset, minPlaneSize, maxPlaneSize } = measurements;
  const note = result?.bridged
    ? 'The cut had a crack that was bridged with a straight line.'
    : result?.status === 'open'
      ? 'The cut is not a closed loop here, so there is no whole loop.'
      : result?.status === 'ok' && !hasLoop
        ? 'The plane is smaller than the loop. Enlarge it to measure the whole loop.'
        : null;
  const canFlip = result?.status === 'ok' && !slice.loop;
  const color = measureColor(m.colorIndex);

  const choices = [
    {
      loop: false,
      label: 'Start to end',
      Icon: ArcLengthIcon,
      iconClass: 'h-3.5 w-[30px]',
      value: measurements.formatSliceLength(m, 'arc'),
      enabled: !problem,
    },
    {
      loop: true,
      label: 'Whole loop',
      Icon: LoopLengthIcon,
      iconClass: 'size-4',
      value: measurements.formatSliceLength(m, 'loop'),
      enabled: hasLoop,
    },
  ];

  return (
    <div className="flex flex-col gap-2">
      <div role="radiogroup" aria-label="Length to report" className="grid grid-cols-2 gap-1 rounded-lg bg-gray-100 p-[3px]">
        {choices.map(({ loop, label, Icon, iconClass, value, enabled }) => {
          const checked = slice.loop === loop;
          return (
            <button
              key={label}
              type="button"
              role="radio"
              aria-checked={checked}
              disabled={!enabled}
              title={label}
              onClick={() => measurements.setSlice(m.id, { loop })}
              className={cn(
                'flex h-10 cursor-pointer items-center justify-center gap-2 rounded-md transition-colors disabled:cursor-not-allowed disabled:opacity-40',
                checked ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-600 hover:text-gray-900',
              )}
            >
              <span aria-hidden className="flex shrink-0" style={{ color }}>
                <Icon className={iconClass} />
              </span>
              <span className="sr-only">{label}:</span>
              <span className="text-sm font-semibold tabular-nums">{value}</span>
            </button>
          );
        })}
      </div>

      {problem && <p className="rounded-md bg-amber-50 px-2.5 py-2 text-xs text-amber-900">{problem}</p>}
      {!problem && note && <p className="px-0.5 text-xs text-gray-500">{note}</p>}

      <div className="flex items-center justify-between px-0.5">
        <button
          type="button"
          aria-expanded={adjusting}
          onClick={() => measurements.toggleAdjustingPlane(m.id)}
          className="flex cursor-pointer items-center gap-1 text-xs font-medium text-gray-600 hover:text-gray-900"
        >
          <ChevronDown aria-hidden className={cn('size-3.5 transition-transform', !adjusting && '-rotate-90')} />
          Adjust plane
        </button>
        <button
          type="button"
          disabled={!canFlip}
          onClick={() => measurements.flipSide(m.id)}
          title="Measure the portion on the other side between the start and end points"
          className="flex cursor-pointer items-center gap-1 text-xs font-medium text-gray-600 hover:text-gray-900 disabled:cursor-default disabled:opacity-40"
        >
          <FlipHorizontal2 aria-hidden className="size-3.5" />
          Flip side
        </button>
      </div>

      {adjusting && (
        <div className="flex flex-col gap-2 rounded-lg bg-gray-50 px-2.5 py-2.5">
          <SliderRow
            label="Tilt"
            min={-90}
            max={90}
            step={1}
            value={slice.tilt}
            display={`${slice.tilt}°`}
            onChange={(tilt) => measurements.setSlice(m.id, { tilt })}
          />
          <SliderRow
            label="Move"
            min={-maxOffset}
            max={maxOffset}
            step={maxOffset / 300}
            value={slice.offset}
            display={measurements.formatSceneLength(Math.abs(slice.offset))}
            onChange={(offset) => measurements.setSlice(m.id, { offset })}
          />
          <SliderRow
            label="Size"
            min={minPlaneSize}
            max={maxPlaneSize}
            step={minPlaneSize / 2}
            value={longest}
            display={measurements.formatSceneLength(longest)}
            onChange={(value) =>
              measurements.setSlice(m.id, { size: { width: (size.width / longest) * value, height: (size.height / longest) * value } })
            }
          />
          <div className="flex items-center justify-between">
            <p className="text-xs text-gray-500">Only the cut inside the plane counts.</p>
            <button
              type="button"
              disabled={!planeChanged}
              onClick={() => measurements.resetPlane(m.id)}
              className="flex cursor-pointer items-center gap-1 text-xs font-medium text-gray-600 hover:text-gray-900 disabled:cursor-default disabled:opacity-40"
            >
              <RotateCcw aria-hidden className="size-3" />
              Reset
            </button>
          </div>
        </div>
      )}
    </div>
  );
});
