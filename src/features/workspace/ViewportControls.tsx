import { observer } from 'mobx-react-lite';
import { Maximize, Move, Rotate3d } from 'lucide-react';
import type { ReactNode } from 'react';
import { SELECTION_ENABLED } from '@/config/features';
import { useStores } from '@/hooks/useStores';
import { RenderModeSwitch } from './RenderModeSwitch';
import { SelectionInfo, SelectionToolbar } from './SelectionControls';
import { ViewToolButton } from './ViewToolButton';

interface ViewportControlsProps {
  /** Pinned to the viewport's top-left corner, above the selection tools (e.g. the original video). */
  children?: ReactNode;
}

/**
 * Floating controls over the 3D view: whatever is pinned top-left, the render mode switch (textured / shaded / wireframe) top-right and
 * the camera tools in one row at the bottom. The current hint is announced to screen readers only.
 */
export const ViewportControls = observer(function ViewportControls({ children }: ViewportControlsProps) {
  const { viewer, workspace } = useStores();
  const hint = workspace.hint;
  const showSelection = SELECTION_ENABLED && workspace.step === 'measure';

  return (
    <>
      {(children || showSelection) && (
        <div className="absolute top-4 left-4 flex max-h-[calc(100%-6rem)] flex-col items-start gap-2">
          {children}
          {showSelection && (
            <>
              <SelectionToolbar />
              <SelectionInfo />
            </>
          )}
        </div>
      )}

      <RenderModeSwitch className="absolute top-4 right-4" />

      {/* Kept clear of the axes gizmo (bottom-right) on narrow viewports, centred on wider ones. */}
      <div className="pointer-events-none absolute inset-x-4 bottom-5 flex justify-center pr-32 md:pr-0">
        <div
          role="toolbar"
          aria-label="View"
          className="pointer-events-auto flex items-center gap-0.5 rounded-xl border border-gray-200 bg-white p-1 shadow-md"
        >
          <ViewToolButton
            icon={Rotate3d}
            label="Rotate"
            shortcut="R"
            active={viewer.viewTool === 'rotate'}
            onClick={() => viewer.setViewTool('rotate')}
          />
          <ViewToolButton
            icon={Move}
            label="Pan"
            shortcut="P"
            active={viewer.viewTool === 'pan'}
            onClick={() => viewer.setViewTool('pan')}
          />
          <ViewToolButton icon={Maximize} label="Fit" shortcut="F" onClick={viewer.requestFit} />
        </div>
      </div>

      <p role="status" className="sr-only">
        {hint?.text}
      </p>
    </>
  );
});
