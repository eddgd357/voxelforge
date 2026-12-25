import { useCallback, useEffect, useRef, useState } from 'react';
import { ExportModal } from '@/components/ExportModal';
import { InspectorPanel } from '@/components/InspectorPanel';
import { ShortcutsModal } from '@/components/ShortcutsModal';
import { ToastContainer } from '@/components/ToastContainer';
import { ToolPalette } from '@/components/ToolPalette';
import { TopBar } from '@/components/TopBar';
import { Viewport3D } from '@/components/Viewport3D';
import { decodeSceneFromHash } from '@/core/serialization';
import type { VoxelTool } from '@/core/types';
import type { VoxelWebGL2Engine } from '@/renderer/VoxelWebGL2Engine';
import { useVoxelStore } from '@/store/useVoxelStore';

const TOOL_HOTKEYS: Record<string, VoxelTool> = {
  '1': 'add',
  '2': 'carve',
  '3': 'paint',
  '4': 'eyedropper',
  '5': 'fill',
  '6': 'box',
};

function isEditableElement(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  return (
    tag === 'INPUT' ||
    tag === 'TEXTAREA' ||
    tag === 'SELECT' ||
    target.isContentEditable
  );
}

export default function App() {
  const engineRef = useRef<VoxelWebGL2Engine | null>(null);
  const [canvasEl, setCanvasEl] = useState<HTMLCanvasElement | null>(null);

  const handleEngineReady = useCallback(
    (engine: VoxelWebGL2Engine | null, canvas: HTMLCanvasElement | null) => {
      engineRef.current = engine;
      setCanvasEl(canvas);
    },
    [],
  );

  const handleResetView = useCallback(() => {
    engineRef.current?.resetCamera();
    useVoxelStore.getState().addToast('Camera view reset', 'info');
  }, []);

  // Global keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const state = useVoxelStore.getState();

      if (e.key === 'Escape') {
        if (state.exportOpen) {
          state.setExportOpen(false);
          return;
        }
        if (state.shortcutsOpen) {
          state.setShortcutsOpen(false);
          return;
        }
        if (state.boxStart) {
          state.clearBoxStart();
          state.addToast('Cancelled Box Fill anchor', 'info');
        }
        return;
      }

      if (isEditableElement(e.target)) {
        return;
      }

      const isMod = e.ctrlKey || e.metaKey;
      const lower = e.key.toLowerCase();

      if (isMod && lower === 'z') {
        e.preventDefault();
        if (e.shiftKey) {
          state.redo();
        } else {
          state.undo();
        }
        return;
      }

      if (isMod && lower === 'y') {
        e.preventDefault();
        state.redo();
        return;
      }

      if (isMod && lower === 'e') {
        e.preventDefault();
        state.setShortcutsOpen(false);
        state.setExportOpen(!state.exportOpen);
        return;
      }

      if (isMod || e.altKey) {
        return;
      }

      if (e.key === '?') {
        e.preventDefault();
        state.setExportOpen(false);
        state.setShortcutsOpen(!state.shortcutsOpen);
        return;
      }

      if (state.exportOpen || state.shortcutsOpen) {
        return;
      }

      const mappedTool = TOOL_HOTKEYS[e.key];
      if (mappedTool) {
        e.preventDefault();
        state.setTool(mappedTool);
        return;
      }

      if (lower === 'x' || lower === 'y' || lower === 'z') {
        e.preventDefault();
        state.toggleMirror(lower);
        return;
      }

      if (lower === 'g') {
        e.preventDefault();
        state.updateLighting({ showGrid: !state.scene.lighting.showGrid });
        return;
      }

      if (lower === 't') {
        e.preventDefault();
        state.updateLighting({ autoRotate: !state.scene.lighting.autoRotate });
        return;
      }

      if (lower === 'r') {
        e.preventDefault();
        engineRef.current?.resetCamera();
        state.addToast('Camera view reset', 'info');
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  // Support pasting/loading shared scene hash links dynamically
  useEffect(() => {
    const onHashChange = () => {
      if (window.location.hash.length <= 1) return;
      const decoded = decodeSceneFromHash(window.location.hash);
      if (decoded.scene) {
        useVoxelStore.getState().importScene(decoded.scene, decoded.scene.name);
      }
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  return (
    <div className="flex h-screen w-screen flex-col overflow-hidden bg-[#090b10] text-slate-100">
      <TopBar onResetView={handleResetView} />
      <div className="flex flex-1 min-h-0 overflow-hidden">
        <ToolPalette />
        <Viewport3D onEngineReady={handleEngineReady} />
        <InspectorPanel />
      </div>
      <ExportModal canvas={canvasEl} />
      <ShortcutsModal />
      <ToastContainer />
    </div>
  );
}
