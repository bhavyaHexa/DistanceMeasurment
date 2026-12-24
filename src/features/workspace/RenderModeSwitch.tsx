import { observer } from 'mobx-react-lite';
import { Box, Grid3x3, Image, type LucideIcon } from 'lucide-react';
import { useStores } from '@/hooks/useStores';
import type { RenderMode } from '@/types/workspace';
import { cn } from '@/utils/cn';

const MODES: readonly { mode: RenderMode; label: string; icon: LucideIcon }[] = [
  { mode: 'textured', label: 'Textured', icon: Image },
  { mode: 'shaded', label: 'Shaded', icon: Box },
  { mode: 'wireframe', label: 'Wireframe', icon: Grid3x3 },
];

/** Picks how the model is drawn: textured, shaded or wireframe. The T key cycles through them. */
export const RenderModeSwitch = observer(function RenderModeSwitch({ className }: { className?: string }) {
  const { viewer } = useStores();

  return (
    <div
      role="radiogroup"
      aria-label="Model display"
      aria-keyshortcuts="T"
      className={cn('flex items-center gap-0.5 rounded-xl border border-gray-200 bg-white p-1 shadow-sm', className)}
    >
      {MODES.map(({ mode, label, icon: Icon }) => {
        const active = viewer.renderMode === mode;
        return (
          <button
            key={mode}
            type="button"
            role="radio"
            aria-checked={active}
            title={`${label} (T to cycle)`}
            onClick={() => viewer.setRenderMode(mode)}
            className={cn(
              'inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg px-3 text-[13px] font-medium transition-colors',
              active ? 'bg-blue-50 text-blue-700' : 'text-gray-600 hover:bg-gray-100 hover:text-gray-900',
            )}
          >
            <Icon aria-hidden className="size-4" />
            {label}
          </button>
        );
      })}
    </div>
  );
});
