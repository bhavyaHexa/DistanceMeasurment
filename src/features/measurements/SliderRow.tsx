interface SliderRowProps {
  label: string;
  min: number;
  max: number;
  step: number;
  value: number;
  /** Text shown beside the slider. */
  display: string;
  onChange: (value: number) => void;
}

/** A labelled slider with its current value beside it. */
export function SliderRow({ label, min, max, step, value, display, onChange }: SliderRowProps) {
  return (
    <label className="flex items-center gap-2 text-xs font-medium text-gray-700">
      <span className="w-12 shrink-0">{label}</span>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(event) => onChange(Number(event.target.value))}
        className="min-w-0 flex-1 cursor-pointer accent-blue-600"
      />
      <span className="w-16 shrink-0 text-right font-normal tabular-nums">{display}</span>
    </label>
  );
}
