import { observer } from 'mobx-react-lite';
import { FlipHorizontal2, RotateCcw } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { useStores } from '@/hooks/useStores';
import type { Measurement, SliceStatus } from '@/types/measurement';
import { cn } from '@/utils/cn';

const PROBLEMS: Partial<Record<SliceStatus, string>> = {
  degenerate: 'A and B point along the view, so the cut plane is undefined. Rotate the view and place them again.',
  'no-cut': 'The plane does not cross the model here.',
  'not-same-cut': 'A and B are not on the same cut outline. Move one of them onto the same part of the model.',
};

/** What a selected slice measures: the arc between A and B or the whole loop, which arc, and the plane's tilt. */
export const SliceControls = observer(function SliceControls({ measurement: m }: { measurement: Measurement }) {
  const { measurements } = useStores();
  const slice = m.slice;
  if (!slice) return null;
  const result = slice.result;
  const problem = result ? PROBLEMS[result.status] : undefined;
  const hasLoop = result?.loopLength != null;

  const choices = [
    { loop: false, label: 'Arc A → B', value: measurements.formatSliceLength(m, 'arc'), enabled: !problem },
    { loop: true, label: 'Whole loop', value: measurements.formatSliceLength(m, 'loop'), enabled: hasLoop },
  ];

  return (
    <div className="flex flex-col gap-2">
      <div role="radiogroup" aria-label="Length to report" className="grid grid-cols-2 gap-1 rounded-lg border border-gray-200 bg-white p-[3px]">
        {choices.map(({ loop, label, value, enabled }) => {
          const checked = slice.loop === loop;
          return (
            <button
              key={label}
              type="button"
              role="radio"
              aria-checked={checked}
              disabled={!enabled}
              onClick={() => measurements.setSlice(m.id, { loop })}
              className={cn(
                'flex h-11 cursor-pointer flex-col items-center justify-center rounded-md disabled:cursor-not-allowed disabled:opacity-40',
                checked ? 'bg-blue-600 text-white' : 'text-gray-700 hover:bg-gray-50',
              )}
            >
              <span className={cn('text-[11px] font-semibold', checked ? 'text-white/85' : 'text-gray-600')}>{label}</span>
              <span className="text-xs tabular-nums">{value}</span>
            </button>
          );
        })}
      </div>

      {problem && <p className="rounded-md bg-amber-50 px-2.5 py-2 text-xs text-amber-900">{problem}</p>}
      {result?.status === 'open' && !slice.loop && (
        <p className="rounded-md bg-amber-50 px-2.5 py-2 text-xs text-amber-900">
          The cut outline is not closed here (a hole in the scan), so only the arc is measured.
        </p>
      )}
      {result?.bridged && !problem && (
        <p className="rounded-md bg-amber-50 px-2.5 py-2 text-xs text-amber-900">
          The cut had a gap (a crack in the scan); it was bridged with a straight line.
        </p>
      )}

      <div className="flex items-center gap-2 rounded-lg border border-gray-200 bg-white px-2.5 py-2">
        <label htmlFor={`tilt-${m.id}`} className="text-xs font-medium text-gray-700">
          Tilt
        </label>
        <input
          id={`tilt-${m.id}`}
          type="range"
          min={-90}
          max={90}
          step={1}
          value={slice.tilt}
          onChange={(event) => measurements.setSlice(m.id, { tilt: Number(event.target.value) })}
          className="min-w-0 flex-1 cursor-pointer accent-blue-600"
        />
        <span className="w-10 text-right text-xs tabular-nums text-gray-700">{slice.tilt}°</span>
        <button
          type="button"
          aria-label="Reset tilt"
          disabled={slice.tilt === 0}
          onClick={() => measurements.setSlice(m.id, { tilt: 0 })}
          className="cursor-pointer text-gray-500 hover:text-gray-900 disabled:cursor-default disabled:opacity-30"
        >
          <RotateCcw aria-hidden className="size-3.5" />
        </button>
      </div>

      <div className="flex items-center justify-between gap-2">
        <Button
          size="sm"
          variant="secondary"
          icon={FlipHorizontal2}
          disabled={!hasLoop || slice.loop}
          onClick={() => measurements.setSlice(m.id, { flipped: !slice.flipped })}
        >
          Flip side
        </Button>
        <span className="text-xs text-gray-600">
          Straight A–B <span className="font-semibold text-gray-900 tabular-nums">{measurements.formatStraight(m)}</span>
        </span>
      </div>
    </div>
  );
});
