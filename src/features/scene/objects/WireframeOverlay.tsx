import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';

/**
 * Dark mesh edges, drawn over the grey model. Each vertex is pulled a hair toward the camera along its
 * line of sight, which keeps it on the same spot on screen but puts the line just in front of its own
 * faces (polygon offset does not work with the logarithmic depth buffer). Edges on hidden faces stay hidden.
 */
const EDGES = new THREE.MeshBasicMaterial({ color: '#111827', wireframe: true, transparent: true, opacity: 0.55 });
EDGES.onBeforeCompile = (shader) => {
  shader.vertexShader = shader.vertexShader.replace(
    '#include <project_vertex>',
    THREE.ShaderChunk.project_vertex.replace(
      'gl_Position = projectionMatrix * mvPosition;',
      'mvPosition.xyz *= 0.999;\n\tgl_Position = projectionMatrix * mvPosition;',
    ),
  );
};

const noRaycast = () => {};

/**
 * The wireframe view: the edges of every mesh in `root`, sharing its geometry. Kept outside the model
 * so picking, snapping, slicing and export never see it; it follows each mesh's world placement.
 */
export function WireframeOverlay({ root }: { root: THREE.Object3D }) {
  const sources = useMemo(() => {
    const meshes: THREE.Mesh[] = [];
    root.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) meshes.push(obj as THREE.Mesh);
    });
    return meshes;
  }, [root]);
  const overlays = useRef<(THREE.Mesh | null)[]>([]);

  useFrame(() => {
    sources.forEach((source, i) => overlays.current[i]?.matrixWorld.copy(source.matrixWorld));
  });

  return (
    <group>
      {sources.map((source, i) => (
        <mesh
          key={source.uuid}
          ref={(mesh) => {
            overlays.current[i] = mesh;
          }}
          geometry={source.geometry}
          material={EDGES}
          matrixAutoUpdate={false}
          matrixWorldAutoUpdate={false}
          raycast={noRaycast}
          renderOrder={1}
        />
      ))}
    </group>
  );
}
