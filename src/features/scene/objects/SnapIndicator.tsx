import { Html } from '@react-three/drei';
import type { Vec3 } from '@/types/geometry';
import { HTML_PASS_THROUGH } from './htmlPassThrough';

/** Small dot showing where a click will place the next point (the same dot point selection used for hover). */
export function SnapIndicator({ position }: { position: Vec3 }) {
  return (
    <Html position={position} center style={HTML_PASS_THROUGH} zIndexRange={[110, 0]}>
      <span className="block size-2.5 rounded-full border-[1.5px] border-white bg-blue-600 shadow" />
    </Html>
  );
}
