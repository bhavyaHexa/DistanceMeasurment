import { Html } from '@react-three/drei';
import type { LucideIcon } from 'lucide-react';
import type { Vec3 } from '@/types/geometry';
import type { DragTarget } from '@/types/workspace';
import { cn } from '@/utils/cn';
import { usePointDrag } from '../hooks/usePointDrag';

interface DraggablePointMarkerProps {
  target: DragTarget;
  position: Vec3;
  color: string;
  /** Letter shown inside the marker (calibration points A/B, a slice's S/E). */
  label?: string;
  /** Icon shown inside the marker, for the handles of a slice's plane. */
  icon?: LucideIcon;
  /** A square handle, for things that are not points on the model (a slice's plane). */
  square?: boolean;
  /** White with a coloured rim and no label: a quieter handle. */
  hollow?: boolean;
  /** A smaller, lighter handle. */
  compact?: boolean;
  /** Tooltip. */
  title?: string;
}

export function DraggablePointMarker({ target, position, color, label, icon: Icon, square, hollow, compact, title }: DraggablePointMarkerProps) {
  const onPointerDown = usePointDrag(target, position);

  return (
    <Html position={position} center zIndexRange={hollow ? [96, 0] : [100, 0]}>
      <span
        role="presentation"
        title={title}
        draggable={false}
        onPointerDown={onPointerDown}
        onDragStart={(event) => event.preventDefault()}
        className={cn(
          'flex cursor-grab items-center justify-center font-semibold shadow-md',
          compact ? 'border-2 text-[10px]' : 'border-[3px] text-[11px]',
          'transition-transform select-none hover:scale-125 active:cursor-grabbing',
          square ? 'rounded-md' : 'rounded-full',
          label || Icon ? (compact ? 'size-5' : 'size-6') : compact ? 'size-3.5' : 'size-4',
          hollow ? 'bg-white' : 'border-white text-white',
        )}
        style={hollow ? { borderColor: color, color } : { background: color }}
      >
        {Icon ? <Icon aria-hidden className={compact ? 'size-3' : 'size-3.5'} /> : label}
      </span>
    </Html>
  );
}
