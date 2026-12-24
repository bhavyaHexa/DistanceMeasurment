import { observer } from 'mobx-react-lite';
import { Settings } from 'lucide-react';
import { useCallback, useRef, useState } from 'react';
import { IconButton } from '@/components/ui/IconButton';
import { useDismiss } from '@/hooks/useDismiss';
import { useStores } from '@/hooks/useStores';
import type { ZoomStyle } from '@/types/workspace';
import { cn } from '@/utils/cn';

const STYLES: readonly { style: ZoomStyle; label: string; description: string }[] = [
  {
    style: 'web',
    label: 'Web',
    description: '',
  },
  {
    style: 'cad',
    label: 'CAD',
    description: '',
  },
];


/** Settings button for the top bar. Holds the mouse zoom style: Web or CAD. */
export const SettingsMenu = observer(function SettingsMenu() {
  const { viewer } = useStores();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const close = useCallback(() => setOpen(false), []);
  useDismiss(ref, open, close);
  const current = STYLES.find((s) => s.style === viewer.zoomStyle) ?? STYLES[1];

  return (
    <div ref={ref} className="relative">
      <IconButton
        icon={Settings}
        label="Settings"
        active={open}
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
      />

      {open && (
        <div
          role="dialog"
          aria-label="Settings"
          className="absolute top-full right-0 z-20 mt-1 w-64 rounded-xl border border-gray-200 bg-white p-3 shadow-lg"
        >
          <p className="mb-2 text-xs font-semibold text-gray-900">Mouse zoom</p>
          <div role="radiogroup" aria-label="Zoom style" className="grid grid-cols-2 gap-1 rounded-lg bg-gray-100 p-1">
            {STYLES.map(({ style, label }) => {
              const active = viewer.zoomStyle === style;
              return (
                <button
                  key={style}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  onClick={() => viewer.setZoomStyle(style)}
                  className={cn(
                    'h-8 cursor-pointer rounded-md text-[13px] font-medium transition-colors',
                    active ? 'bg-white text-blue-700 shadow-sm' : 'text-gray-600 hover:text-gray-900',
                  )}
                >
                  {label}
                </button>
              );
            })}
          </div>
          <p className="mt-2 text-xs leading-relaxed text-gray-500">{current.description}</p>
        </div>
      )}
    </div>
  );
});
