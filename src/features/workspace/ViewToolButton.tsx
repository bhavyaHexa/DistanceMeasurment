import type { LucideIcon } from 'lucide-react';
import { cn } from '@/utils/cn';

interface ViewToolButtonProps {
  icon: LucideIcon;
  label: string;
  /** Keyboard shortcut, announced to assistive tech and shown in the tooltip. */
  shortcut: string;
  active?: boolean;
  onClick: () => void;
}

/** One camera tool in the viewport's bottom toolbar: icon and name. */
export function ViewToolButton({ icon: Icon, label, shortcut, active, onClick }: ViewToolButtonProps) {
  return (
    <button
      type="button"
      title={`${label} (${shortcut})`}
      aria-keyshortcuts={shortcut}
      aria-pressed={active}
      onClick={onClick}
      className={cn(
        'inline-flex h-10 cursor-pointer items-center gap-2 rounded-lg px-3.5 text-[13px] font-medium transition-colors',
        active ? 'bg-blue-50 text-blue-700' : 'text-gray-700 hover:bg-gray-100 hover:text-gray-900',
      )}
    >
      <Icon aria-hidden className="size-[18px]" />
      {label}
    </button>
  );
}
