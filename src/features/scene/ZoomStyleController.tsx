import { useEffect } from 'react';
import { useThree } from '@react-three/fiber';
import { observer } from 'mobx-react-lite';
import { useStores } from '@/hooks/useStores';

/** Wheel events this controller sent itself, so it does not flip them a second time. */
const flipped = new WeakSet<Event>();

/**
 * Sets which way the mouse wheel zooms: in the CAD zoom style wheel up zooms out (as in SolidWorks), in the
 * Web style it zooms in. The orbit controls have no setting for that, so each wheel event over the view is stopped before it
 * reaches them and sent again with its direction reversed. Trackpad pinches (wheel events with Ctrl held)
 * keep their natural direction. Zooming toward the pointer and stopping at once are set on the controls.
 */
export const ZoomStyleController = observer(function ZoomStyleController() {
  const { viewer } = useStores();
  const controls = useThree((state) => state.controls) as { domElement?: HTMLElement } | null;
  // The orbit controls zoom in on wheel up; flip the wheel when that is not the chosen direction.
  const reverse = !viewer.wheelUpZoomsIn;

  useEffect(() => {
    const element = controls?.domElement;
    if (!element || !reverse) return;
    const onWheel = (event: WheelEvent) => {
      if (flipped.has(event) || event.ctrlKey || !(event.target instanceof Node) || !element.contains(event.target)) return;
      event.stopImmediatePropagation();
      event.preventDefault();
      const copy = new WheelEvent('wheel', {
        bubbles: true,
        cancelable: true,
        clientX: event.clientX,
        clientY: event.clientY,
        screenX: event.screenX,
        screenY: event.screenY,
        deltaX: event.deltaX,
        deltaY: -event.deltaY,
        deltaZ: event.deltaZ,
        deltaMode: event.deltaMode,
        shiftKey: event.shiftKey,
        altKey: event.altKey,
        metaKey: event.metaKey,
      });
      flipped.add(copy);
      event.target.dispatchEvent(copy);
    };
    window.addEventListener('wheel', onWheel, { capture: true, passive: false });
    return () => window.removeEventListener('wheel', onWheel, { capture: true });
  }, [controls, reverse]);

  return null;
});
