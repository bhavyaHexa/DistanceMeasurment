import * as THREE from 'three';
import { acceleratedRaycast, computeBoundsTree, disposeBoundsTree } from 'three-mesh-bvh';

/**
 * Raycasts against a mesh with a bounds tree (BVH) only test the few triangles near the ray instead
 * of all of them. Scans have millions of triangles, so without this every hover pick stalls the frame.
 * Meshes without a tree fall back to three.js's normal raycast.
 */
// The cast only reconciles two type declarations: by default this builds the MeshBVH three's types expect.
THREE.BufferGeometry.prototype.computeBoundsTree =
  computeBoundsTree as unknown as THREE.BufferGeometry['computeBoundsTree'];
THREE.BufferGeometry.prototype.disposeBoundsTree = disposeBoundsTree;
THREE.Mesh.prototype.raycast = acceleratedRaycast;

/**
 * Builds a bounds tree for each mesh that lacks one. Skinned or morphed meshes are skipped: the tree
 * is built from the rest pose, so picks on a deformed mesh would miss.
 */
export function buildBoundsTree(meshes: readonly THREE.Mesh[]) {
  for (const mesh of meshes) {
    const deformed =
      (mesh as THREE.SkinnedMesh).isSkinnedMesh || (mesh.morphTargetInfluences?.some((w) => w !== 0) ?? false);
    if (deformed || mesh.geometry.boundsTree) continue;
    mesh.geometry.computeBoundsTree();
  }
}
