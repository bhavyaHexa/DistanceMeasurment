import { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import type { Vec3 } from '@/types/geometry';
import { crosshairSvg } from './crosshair';

/** Size of the magnifier on screen, in CSS pixels. */
const SIZE = 150;
/** The zoomed view is drawn at up to this many times the screen resolution, then scaled down, for crisp edges. */
const SUPERSAMPLE = 2;
/** How much closer the magnifier looks than the main view. */
const ZOOM = 4;
/** Space between the point and the round magnifier's rim, along the diagonal the magnifier sits on (CSS pixels). */
const RIM_GAP = 32;
/** How far the magnifier's box is offset from the point on each axis, so its rim is RIM_GAP from the point. */
const GAP = Math.max(0, (SIZE / 2 + RIM_GAP) / Math.SQRT2 - SIZE / 2);
/** Space between the magnifier and the viewport edge. */
const EDGE = 8;

/** Drawn this wide in the magnifier's centre. */
const CROSSHAIR_SIZE = 48;
const CROSSHAIR = crosshairSvg(
  CROSSHAIR_SIZE,
  `position:absolute;left:${(SIZE - CROSSHAIR_SIZE) / 2}px;top:${(SIZE - CROSSHAIR_SIZE) / 2}px`,
);

const _projected = new THREE.Vector3();

/**
 * A small round magnifier beside `point`: the scene re-rendered ZOOM times closer around it (supersampled
 * for sharpness), with a fine crosshair on the point itself, so it can be placed precisely. It sits next to the point and moves with it.
 *
 * Each frame the zoomed view is drawn into a corner of the WebGL canvas and copied into the
 * magnifier's own 2D canvas, before the main view is drawn over that corner. Being a DOM element
 * above the point markers, the magnifier is never covered by them.
 */
export function PointLoupe({ point }: { point: Vec3 }) {
  const { gl, scene, camera, size } = useThree();
  const loupeCamera = useMemo(() => new THREE.PerspectiveCamera(), []);
  const frame = useRef<{ box: HTMLDivElement; canvas: HTMLCanvasElement } | null>(null);

  useEffect(() => {
    const parent = gl.domElement.parentElement;
    if (!parent) return;
    const box = document.createElement('div');
    box.setAttribute('aria-hidden', 'true');
    Object.assign(box.style, {
      position: 'absolute',
      left: '0',
      top: '0',
      width: `${SIZE}px`,
      height: `${SIZE}px`,
      zIndex: '200',
      pointerEvents: 'none',
      overflow: 'hidden',
      borderRadius: '50%',
      border: '2px solid white',
      boxShadow: '0 0 0 1px rgb(0 0 0 / 0.12), 0 6px 18px rgb(0 0 0 / 0.22)',
      background: '#eef0f3',
      visibility: 'hidden',
    });
    const canvas = document.createElement('canvas');
    Object.assign(canvas.style, { position: 'absolute', inset: '0', width: `${SIZE}px`, height: `${SIZE}px` });
    box.appendChild(canvas);
    box.insertAdjacentHTML('beforeend', CROSSHAIR);
    parent.appendChild(box);
    frame.current = { box, canvas };
    return () => {
      box.remove();
      frame.current = null;
    };
  }, [gl]);

  // Before the main render (priority 1, from the axes gizmo's HUD), which then paints over the corner used here.
  useFrame(() => {
    const current = frame.current;
    if (!current || !(camera instanceof THREE.PerspectiveCamera)) return;
    const { width: w, height: h } = size;
    // No room for it in a very small viewport.
    if (w < SIZE + 2 * EDGE || h < SIZE + 2 * EDGE) {
      current.box.style.visibility = 'hidden';
      return;
    }

    // Where the point is on screen, in CSS pixels from the top-left.
    _projected.set(point[0], point[1], point[2]).project(camera);
    const sx = ((_projected.x + 1) / 2) * w;
    const sy = ((1 - _projected.y) / 2) * h;

    // Above-right of the point; flipped to the other side when there is no room.
    let left = sx + GAP;
    if (left + SIZE > w - EDGE) left = sx - GAP - SIZE;
    let top = sy - GAP - SIZE;
    if (top < EDGE) top = sy + GAP;
    left = Math.min(Math.max(left, EDGE), w - SIZE - EDGE);
    top = Math.min(Math.max(top, EDGE), h - SIZE - EDGE);
    current.box.style.transform = `translate(${left}px, ${top}px)`;
    current.box.style.visibility = 'visible';

    // The same view, cropped to a square around the point.
    const crop = SIZE / ZOOM;
    loupeCamera.copy(camera);
    loupeCamera.setViewOffset(w, h, sx - crop / 2, sy - crop / 2, crop, crop);

    // Drawn larger than shown when the canvas has room, then scaled down: smoother edges, finer detail.
    const scale = Math.max(1, Math.min(SUPERSAMPLE, Math.floor(Math.min(w, h) / SIZE)));
    const region = SIZE * scale;

    // The main render leaves autoClear off (the HUD turns it off), so clear the corner to the background first.
    gl.setScissorTest(true);
    gl.setScissor(0, 0, region, region);
    gl.setViewport(0, 0, region, region);
    if (scene.background instanceof THREE.Color) gl.setClearColor(scene.background);
    gl.clear();
    gl.render(scene, loupeCamera);
    gl.setScissorTest(false);
    gl.setViewport(0, 0, w, h);

    // Copy that corner (the bottom-left of the drawing buffer) into the magnifier, scaling it down to fit.
    const dpr = gl.getPixelRatio();
    const px = Math.round(SIZE * dpr);
    const source = Math.round(region * dpr);
    const { canvas } = current;
    if (canvas.width !== px) canvas.width = canvas.height = px;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(gl.domElement, 0, gl.domElement.height - source, source, source, 0, 0, px, px);
  }, 0.5);

  return null;
}
