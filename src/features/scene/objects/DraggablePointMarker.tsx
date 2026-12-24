import { Html } from '@react-three/drei';
import type { LucideIcon } from 'lucide-react';
import { observer } from 'mobx-react-lite';
import type { ComponentType, CSSProperties } from 'react';
import { useStores } from '@/hooks/useStores';
import type { Vec3 } from '@/types/geometry';
import type { DragTarget } from '@/types/workspace';
import { cn } from '@/utils/cn';
import { usePointDrag } from '../hooks/usePointDrag';
import { CrosshairIcon } from './CrosshairIcon';
import { PointLoupe } from './PointLoupe';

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
  /**
   * Icon that replaces the label while the pointer is over the marker; a crosshair by default for points. The disc
   * behind it disappears too, so the surface under the point stays visible.
   */
  hoverIcon?: ComponentType<{ className?: string }>;
}

/**
 * A handle that can be dragged. A point on the model (anything but a square or icon handle) shows a crosshair while
 * hovered and a magnifier while dragged, so it can be placed precisely.
 */
export const DraggablePointMarker = observer(function DraggablePointMarker({
  target,
  position,
  color,
  label,
  icon: Icon,
  square,
  hollow,
  compact,
  title,
  hoverIcon,
}: DraggablePointMarkerProps) {
  const { viewer } = useStores();
  const onPointerDown = usePointDrag(target, position);
  const isPoint = !Icon && !square;
  const HoverIcon = hoverIcon ?? (isPoint ? CrosshairIcon : undefined);
  const dragged = viewer.drag?.target;
  const isDragged = isPoint && !!dragged && JSON.stringify(dragged) === JSON.stringify(target);
  // The colour goes through a CSS variable so hover classes can drop the disc (inline styles would win over them).
  const bareOnHover = !!HoverIcon && !Icon && !hollow;

  return (
    <>
    {isDragged && <PointLoupe point={position} />}
    <Html position={position} center zIndexRange={hollow ? [96, 0] : [100, 0]}>
      <span
        role="presentation"
        title={title}
        draggable={false}
        onPointerDown={onPointerDown}
        onDragStart={(event) => event.preventDefault()}
        className={cn(
          'group flex cursor-grab items-center justify-center font-semibold shadow-md',
          compact ? 'border-2 text-[10px]' : 'border-[3px] text-[11px]',
          'transition-transform select-none hover:scale-125 active:cursor-grabbing',
          square ? 'rounded-md' : 'rounded-full',
          label || Icon ? (compact ? 'size-5' : 'size-6') : compact ? 'size-3.5' : 'size-4',
          hollow ? 'bg-white' : 'border-white text-white',
          bareOnHover &&
            'bg-(--marker) hover:scale-100 hover:border-transparent hover:bg-transparent hover:text-(--marker) hover:shadow-none',
        )}
        style={
          hollow
            ? { borderColor: color, color }
            : bareOnHover
              ? ({ '--marker': color } as CSSProperties)
              : { background: color }
        }
      >
        {Icon ? (
          <Icon aria-hidden className={compact ? 'size-3' : 'size-3.5'} />
        ) : HoverIcon ? (
          <>
            <span className="group-hover:hidden">{label}</span>
            <HoverIcon
              className={cn(
                'hidden shrink-0 group-hover:block',
                bareOnHover ? (compact ? 'size-6' : 'size-8') : compact ? 'size-3' : 'size-3.5',
              )}
            />
          </>
        ) : (
          label
        )}
      </span>
    </Html>
    </>
  );
});
