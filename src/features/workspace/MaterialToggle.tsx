import { observer } from 'mobx-react-lite';
import { Box } from 'lucide-react';
import { useStores } from '@/hooks/useStores';
import { cn } from '@/utils/cn';

/** Shows or hides the model's material (texture); the T key does the same. */
export const MaterialToggle = observer(function MaterialToggle({ className }: { className?: string }) {
  const { viewer } = useStores();
  const on = viewer.showTexture;

  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-keyshortcuts="T"
      title={`${on ? 'Hide' : 'Show'} material (T)`}
      onClick={viewer.toggleTexture}
      className={cn(
        'flex cursor-pointer items-center gap-2.5 rounded-xl border border-gray-200 bg-white py-1.5 pr-3 pl-1.5 shadow-sm transition-shadow hover:shadow-md',
        className,
      )}
    >
      <span aria-hidden className="flex size-8 items-center justify-center rounded-lg bg-blue-50 text-blue-600">
        <Box className="size-[18px]" />
      </span>
      <span className="text-sm font-semibold text-gray-900">Material</span>
      <span
        aria-hidden
        className={cn(
          'relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors',
          on ? 'bg-blue-600' : 'bg-gray-300',
        )}
      >
        <span
          className={cn(
            'size-4 rounded-full bg-white shadow-sm transition-transform motion-reduce:transition-none',
            on ? 'translate-x-[18px]' : 'translate-x-0.5',
          )}
        />
      </span>
    </button>
  );
});
