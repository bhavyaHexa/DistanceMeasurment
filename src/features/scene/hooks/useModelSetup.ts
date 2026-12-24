import { useEffect } from 'react';
import { useProgress } from '@react-three/drei';
import type * as THREE from 'three';
import type { RenderMode } from '@/types/workspace';
import { useStores } from '@/hooks/useStores';
import { warmSliceCache } from '@/utils/slice';
import { warmSnapCache } from '@/utils/snap';
import { disposeObject3D, legacyPointRemap, makeMatte, placeOnGround, setRenderMode } from '@/utils/three';

/**
 * Photogrammetry exports are Z-up, so without this the model stands on the X-Y plane instead of
 * lying on the X-Z ground grid. Assigned (not accumulated) because the glTF scene is cached and shared.
 */
const X_Z_Plane = -Math.PI / 2;

/** Reports download progress, sits the model on the grid centred at the origin, and frames it. */
export function useModelSetup(scene: THREE.Object3D, renderMode: RenderMode) {
  const { model, viewer, project, measurements, calibration } = useStores();
  const { progress } = useProgress();

  useEffect(() => {
    model.setProgress(Math.round(progress));
  }, [progress, model]);

  useEffect(() => {
    if (project.pendingFrameMigration) {
      // Points saved before the orientation fix must move with the model, or they float off it.
      const remap = legacyPointRemap(scene, X_Z_Plane);
      measurements.remapPoints(remap);
      calibration.remapPoints(remap);
      project.finishFrameMigration();
    }
    scene.rotation.set(X_Z_Plane, 0, 0);
    makeMatte(scene);
    model.setLoaded(scene, placeOnGround(scene));
    viewer.requestFit();
    // Do the one-off snap and slice preprocessing while idle, not on the user's first hover or cut.
    const warm = window.setTimeout(() => {
      warmSnapCache(scene);
      warmSliceCache(scene);
      // Slices from a saved project have no outline until the model is here to cut.
      measurements.recomputeSlices();
    }, 300);
    return () => {
      window.clearTimeout(warm);
      // Put the real materials back first so their textures are the ones disposed, not the shared grey.
      setRenderMode(scene, 'textured');
      disposeObject3D(scene);
    };
  }, [scene, model, viewer, project, measurements, calibration]);

  useEffect(() => setRenderMode(scene, renderMode), [scene, renderMode]);
}
