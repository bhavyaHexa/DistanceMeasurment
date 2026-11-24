import * as THREE from 'three';
import type { Vec3 } from '@/types/geometry';

interface CutPlaneProps {
  center: Vec3;
  normal: Vec3;
  /** Side length of the square. */
  size: number;
  color: string;
}

/** A translucent square lying in a slice's cutting plane, so you can see where the cut is. It does not catch clicks. */
export function CutPlane({ center, normal, size, color }: CutPlaneProps) {
  const rotation = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), new THREE.Vector3(...normal));
  return (
    <mesh position={center} quaternion={rotation} raycast={() => null} renderOrder={5}>
      <planeGeometry args={[size, size]} />
      <meshBasicMaterial color={color} transparent opacity={0.12} side={THREE.DoubleSide} depthWrite={false} />
    </mesh>
  );
}
