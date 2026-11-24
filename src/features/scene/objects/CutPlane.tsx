import { Line } from '@react-three/drei';
import * as THREE from 'three';
import type { Vec3 } from '@/types/geometry';
import type { PlaneFrame } from '@/utils/slice';

interface CutPlaneProps {
  frame: PlaneFrame;
  /** Side lengths along the frame's `u` and `v`. */
  width: number;
  height: number;
  color: string;
}

/** A translucent rectangle lying in a slice's cutting plane, so you can see where the cut is. It does not catch clicks. */
export function CutPlane({ frame, width, height, color }: CutPlaneProps) {
  const rotation = new THREE.Quaternion().setFromRotationMatrix(
    new THREE.Matrix4().makeBasis(new THREE.Vector3(...frame.u), new THREE.Vector3(...frame.v), new THREE.Vector3(...frame.normal)),
  );
  const corner = (su: number, sv: number): Vec3 => [
    frame.center[0] + frame.u[0] * su * (width / 2) + frame.v[0] * sv * (height / 2),
    frame.center[1] + frame.u[1] * su * (width / 2) + frame.v[1] * sv * (height / 2),
    frame.center[2] + frame.u[2] * su * (width / 2) + frame.v[2] * sv * (height / 2),
  ];

  return (
    <group>
      <mesh position={frame.center} quaternion={rotation} raycast={() => null} renderOrder={5}>
        <planeGeometry args={[width, height]} />
        <meshBasicMaterial color={color} transparent opacity={0.07} side={THREE.DoubleSide} depthWrite={false} />
      </mesh>
      <Line
        points={[corner(-1, -1), corner(1, -1), corner(1, 1), corner(-1, 1), corner(-1, -1)]}
        color={color}
        lineWidth={1.25}
        transparent
        opacity={0.5}
        depthTest={false}
        renderOrder={6}
        raycast={() => null}
      />
    </group>
  );
}
