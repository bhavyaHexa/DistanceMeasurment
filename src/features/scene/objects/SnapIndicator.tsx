import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import type { Vec3 } from '@/types/geometry';

/** On-screen size of the sprite in CSS pixels: a 10px dot plus room for its shadow. */
const SIZE_PX = 16;
/** Texture pixels per CSS pixel, so the dot stays crisp on high-DPI screens. */
const TEXTURE_SCALE = 4;

let dotTexture: THREE.CanvasTexture | null = null;

/** A blue dot with a white ring and a soft shadow, drawn once and shared. */
function getDotTexture(): THREE.CanvasTexture {
  if (dotTexture) return dotTexture;
  const px = SIZE_PX * TEXTURE_SCALE;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = px;
  const ctx = canvas.getContext('2d')!;
  const center = px / 2;
  const radius = 5 * TEXTURE_SCALE;
  const ring = 1.5 * TEXTURE_SCALE;

  ctx.shadowColor = 'rgba(0, 0, 0, 0.3)';
  ctx.shadowBlur = 3 * TEXTURE_SCALE;
  ctx.shadowOffsetY = 1 * TEXTURE_SCALE;
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(center, center, radius, 0, Math.PI * 2);
  ctx.fill();

  ctx.shadowColor = 'transparent';
  ctx.fillStyle = '#2563eb'; // Tailwind blue-600
  ctx.beginPath();
  ctx.arc(center, center, radius - ring, 0, Math.PI * 2);
  ctx.fill();

  dotTexture = new THREE.CanvasTexture(canvas);
  dotTexture.colorSpace = THREE.SRGBColorSpace;
  return dotTexture;
}

const _view = new THREE.Vector3();
const noRaycast = () => null;

/**
 * Small dot showing where a click will place the next point, or which point a click selects.
 *
 * It stays mounted and is moved straight from the store in each frame, so following the cursor
 * re-renders no React and mounts no DOM: an `<Html>` overlay did both on every pointer move.
 * The dot keeps the same pixel size at any distance and draws on top of the model.
 */
export function SnapIndicator({ getPosition }: { getPosition: () => Vec3 | null }) {
  const sprite = useRef<THREE.Sprite>(null);

  useFrame(({ camera, size }) => {
    const dot = sprite.current;
    if (!dot) return;
    const position = getPosition();
    dot.visible = position !== null;
    if (!position) return;

    dot.position.set(position[0], position[1], position[2]);
    // World units per CSS pixel at the dot's depth, so its scale gives a fixed size on screen.
    let worldPerPx: number;
    if ((camera as THREE.OrthographicCamera).isOrthographicCamera) {
      const ortho = camera as THREE.OrthographicCamera;
      worldPerPx = (ortho.top - ortho.bottom) / ortho.zoom / size.height;
    } else {
      const perspective = camera as THREE.PerspectiveCamera;
      const depth = -_view.copy(dot.position).applyMatrix4(camera.matrixWorldInverse).z;
      worldPerPx = (2 * depth * Math.tan(THREE.MathUtils.degToRad(perspective.fov) / 2)) / perspective.zoom / size.height;
    }
    dot.scale.setScalar(SIZE_PX * worldPerPx);
  });

  return (
    <sprite ref={sprite} visible={false} renderOrder={1001} raycast={noRaycast} frustumCulled={false}>
      <spriteMaterial map={getDotTexture()} transparent depthTest={false} depthWrite={false} />
    </sprite>
  );
}
