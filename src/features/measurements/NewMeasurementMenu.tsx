import { ChevronDown, Diameter, Plus, Ruler, Spline } from 'lucide-react';
import { useCallback, useRef, useState } from 'react';
import { Button } from '@/components/ui/Button';
import { useDismiss } from '@/hooks/useDismiss';

interface NewMeasurementMenuProps {
  onStraight: () => void;
  onCurve: () => void;
  onDiameter: () => void;
}

/** "New" button that opens a choice between a curved (slice), straight, or diameter (circle) measurement. */
export function NewMeasurementMenu({ onStraight, onCurve, onDiameter }: NewMeasurementMenuProps) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const close = useCallback(() => setOpen(false), []);
  useDismiss(ref, open, close);

  const choose = (action: () => void) => {
    close();
    action();
  };

  return (
    <div ref={ref} className="relative">
      <Button
        size="sm"
        icon={Plus}
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
      >
        New
        <ChevronDown aria-hidden className="size-3.5" />
      </Button>
      {open && (
        <div
          role="menu"
          className="absolute top-full right-0 z-20 mt-1 min-w-40 rounded-lg border border-gray-200 bg-white py-1 shadow-lg"
        >
          <button
            type="button"
            role="menuitem"
            onClick={() => choose(onCurve)}
            className="flex h-10 w-full cursor-pointer items-center gap-2.5 px-3 text-left text-sm text-gray-700 hover:bg-gray-50"
          >
            <Spline aria-hidden className="size-4" />
            Curve
          </button>
          <button
            type="button"
            role="menuitem"
            onClick={() => choose(onStraight)}
            className="flex h-10 w-full cursor-pointer items-center gap-2.5 px-3 text-left text-sm text-gray-700 hover:bg-gray-50"
          >
            <Ruler aria-hidden className="size-4" />
            Straight
          </button>
          <button
            type="button"
            role="menuitem"
            onClick={() => choose(onDiameter)}
            className="flex h-10 w-full cursor-pointer items-center gap-2.5 px-3 text-left text-sm text-gray-700 hover:bg-gray-50"
          >
            <Diameter aria-hidden className="size-4" />
            Diameter
          </button>
        </div>
      )}
    </div>
  );
}
