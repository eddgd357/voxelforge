import { useEffect, useRef, useState } from 'react';
import { AlertTriangle, Crosshair } from 'lucide-react';
import type { Vec3, VoxelTool } from '@/core/types';
import { raycastVoxels } from '@/core/voxelGrid';
import { VoxelWebGL2Engine } from '@/renderer/VoxelWebGL2Engine';
import { useVoxelStore } from '@/store/useVoxelStore';

interface Viewport3DProps {
  onEngineReady?: (
    engine: VoxelWebGL2Engine | null,
    canvas: HTMLCanvasElement | null,
  ) => void;
}

type DragMode = 'none' | 'orbit' | 'pan' | 'sculpt-candidate';

function resolveHoverTarget(
  tool: VoxelTool,
  activeColor: string,
  hit: ReturnType<typeof raycastVoxels>,
  grid: ReturnType<typeof useVoxelStore.getState>['grid'],
): { pos: Vec3 | null; color: string } {
  if (!hit) {
    return { pos: null, color: '#38bdf8' };
  }

  if (tool === 'add' || tool === 'box') {
    if (grid.inBounds(hit.adjacent.x, hit.adjacent.y, hit.adjacent.z)) {
      return { pos: hit.adjacent, color: activeColor || '#38bdf8' };
    }
    return { pos: null, color: activeColor || '#38bdf8' };
  }

  if (!grid.has(hit.voxel.x, hit.voxel.y, hit.voxel.z)) {
    return { pos: null, color: '#38bdf8' };
  }

  if (tool === 'carve') {
    return { pos: hit.voxel, color: '#f43f5e' };
  }
  if (tool === 'eyedropper') {
    return { pos: hit.voxel, color: '#fbbf24' };
  }
  return { pos: hit.voxel, color: activeColor || '#38bdf8' };
}

export function Viewport3D({ onEngineReady }: Viewport3DProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<VoxelWebGL2Engine | null>(null);
  const onEngineReadyRef = useRef(onEngineReady);
  onEngineReadyRef.current = onEngineReady;

  const dragRef = useRef<{
    mode: DragMode;
    pointerId: number;
    startX: number;
    startY: number;
    lastX: number;
    lastY: number;
    moved: boolean;
  }>({
    mode: 'none',
    pointerId: -1,
    startX: 0,
    startY: 0,
    lastX: 0,
    lastY: 0,
    moved: false,
  });

  const lastSceneIdRef = useRef<string | null>(null);
  const [hoverCoord, setHoverCoord] = useState<Vec3 | null>(null);

  const mesh = useVoxelStore((s) => s.mesh);
  const lighting = useVoxelStore((s) => s.scene.lighting);
  const sceneId = useVoxelStore((s) => s.scene.id);
  const sceneName = useVoxelStore((s) => s.scene.name);
  const activeTool = useVoxelStore((s) => s.activeTool);
  const boxStart = useVoxelStore((s) => s.boxStart);
  const telemetry = useVoxelStore((s) => s.telemetry);
  const engineError = useVoxelStore((s) => s.engineError);

  // Mount WebGL2 Engine
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const store = useVoxelStore.getState();
    store.setEngineError(null);

    const engine = new VoxelWebGL2Engine(canvas, {
      onTelemetry: (stats) => {
        useVoxelStore.getState().setTelemetry(stats);
      },
      onError: (msg) => {
        useVoxelStore.getState().setEngineError(msg);
      },
    });

    engineRef.current = engine;
    const current = useVoxelStore.getState();
    engine.setLighting(current.scene.lighting);
    engine.setMesh(current.mesh);
    lastSceneIdRef.current = current.scene.id;

    onEngineReadyRef.current?.(engine, canvas);

    // Non-passive wheel listener for smooth zoom without page scroll
    const handleWheel = (e: WheelEvent) => {
      e.preventDefault();
      engine.zoom(e.deltaY);
    };
    canvas.addEventListener('wheel', handleWheel, { passive: false });

    return () => {
      canvas.removeEventListener('wheel', handleWheel);
      engine.dispose();
      engineRef.current = null;
      onEngineReadyRef.current?.(null, null);
    };
  }, []);

  // Push updated Greedy Mesh to GPU
  useEffect(() => {
    const engine = engineRef.current;
    if (!engine) return;
    engine.setMesh(mesh);

    if (lastSceneIdRef.current !== null && lastSceneIdRef.current !== sceneId) {
      engine.resetCamera();
    }
    lastSceneIdRef.current = sceneId;
  }, [mesh, sceneId]);

  // Push updated Lighting Config to GPU
  useEffect(() => {
    const engine = engineRef.current;
    if (!engine) return;
    engine.setLighting(lighting);
  }, [lighting]);

  const updateHoverAt = (clientX: number, clientY: number) => {
    const engine = engineRef.current;
    if (!engine) return;

    const ray = engine.screenToRay(clientX, clientY);
    if (!ray) {
      engine.setHoverVoxel(null);
      setHoverCoord(null);
      return;
    }

    const { grid, activeTool: tool, activeColor } = useVoxelStore.getState();
    const hit = raycastVoxels(grid, ray.origin, ray.dir);
    const resolved = resolveHoverTarget(tool, activeColor, hit, grid);
    engine.setHoverVoxel(resolved.pos, resolved.color);
    setHoverCoord(resolved.pos);
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    let mode: DragMode = 'none';
    if (e.button === 1 || (e.button === 2 && e.shiftKey)) {
      mode = 'pan';
    } else if (e.button === 2 || (e.button === 0 && e.altKey)) {
      mode = 'orbit';
    } else if (e.button === 0) {
      mode = 'sculpt-candidate';
    }

    if (mode === 'none') return;

    canvas.setPointerCapture(e.pointerId);
    dragRef.current = {
      mode,
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      lastX: e.clientX,
      lastY: e.clientY,
      moved: false,
    };

    if (mode === 'orbit' || mode === 'pan') {
      engineRef.current?.setHoverVoxel(null);
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const engine = engineRef.current;
    if (!engine) return;

    const drag = dragRef.current;
    if (drag.mode === 'none') {
      updateHoverAt(e.clientX, e.clientY);
      return;
    }

    if (drag.pointerId !== e.pointerId) return;

    const dx = e.clientX - drag.lastX;
    const dy = e.clientY - drag.lastY;
    drag.lastX = e.clientX;
    drag.lastY = e.clientY;

    const totalDist = Math.hypot(
      e.clientX - drag.startX,
      e.clientY - drag.startY,
    );
    if (totalDist > 4) {
      drag.moved = true;
    }

    if (drag.mode === 'orbit') {
      engine.orbit(-dx * 0.0072, dy * 0.0064);
    } else if (drag.mode === 'pan') {
      engine.pan(dx, dy);
    } else if (drag.mode === 'sculpt-candidate') {
      updateHoverAt(e.clientX, e.clientY);
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    const engine = engineRef.current;
    const drag = dragRef.current;

    if (canvas && canvas.hasPointerCapture(e.pointerId)) {
      canvas.releasePointerCapture(e.pointerId);
    }

    const wasSculptClick =
      drag.mode === 'sculpt-candidate' &&
      drag.pointerId === e.pointerId &&
      !drag.moved;

    dragRef.current = {
      mode: 'none',
      pointerId: -1,
      startX: 0,
      startY: 0,
      lastX: 0,
      lastY: 0,
      moved: false,
    };

    if (wasSculptClick && engine) {
      const ray = engine.screenToRay(e.clientX, e.clientY);
      if (ray) {
        const state = useVoxelStore.getState();
        const hit = raycastVoxels(state.grid, ray.origin, ray.dir);
        if (hit) {
          state.applyVoxelHit(hit);
        }
      }
      updateHoverAt(e.clientX, e.clientY);
    }
  };

  const handlePointerLeave = () => {
    if (dragRef.current.mode === 'none') {
      engineRef.current?.setHoverVoxel(null);
      setHoverCoord(null);
    }
  };

  const reductionRounded = Math.round(mesh.stats.reductionPercent);

  return (
    <main
      aria-label="3D Voxel Viewport"
      className="relative flex-1 min-w-0 min-h-0 overflow-hidden bg-[#090b10] select-none"
    >
      <canvas
        ref={canvasRef}
        aria-label={`Interactive 3D voxel canvas showing ${sceneName}`}
        onContextMenu={(e) => e.preventDefault()}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        onPointerLeave={handlePointerLeave}
        className="block h-full w-full cursor-crosshair touch-none"
      />

      {/* Subtle Top-Left Scene & Hover Coordinate Chip */}
      <div className="pointer-events-none absolute top-3 left-3 flex items-center gap-2">
        <div className="flex items-center gap-2 rounded-lg border border-white/10 bg-[#090b10]/70 px-2.5 py-1 text-[11px] backdrop-blur-md">
          <span
            aria-hidden="true"
            className="h-1.5 w-1.5 rounded-full bg-amber-400 shadow-[0_0_8px_#f59e0b]"
          />
          <span className="font-medium text-slate-100">{sceneName}</span>
          <span className="text-white/20" aria-hidden="true">|</span>
          <span className="font-mono text-[10px] uppercase tracking-wider text-sky-300">
            {activeTool}
          </span>
        </div>

        {hoverCoord && (
          <div className="hidden items-center gap-1.5 rounded-lg border border-white/10 bg-[#090b10]/70 px-2 py-1 font-mono text-[10px] text-slate-300 backdrop-blur-md sm:flex tabular-nums">
            <Crosshair className="h-3 w-3 text-sky-400" aria-hidden="true" />
            <span>
              {hoverCoord.x}, {hoverCoord.y}, {hoverCoord.z}
            </span>
          </div>
        )}

        {boxStart && activeTool === 'box' && (
          <div className="flex items-center gap-1.5 rounded-lg border border-amber-400/35 bg-amber-500/15 px-2.5 py-1 font-mono text-[10px] text-amber-200 backdrop-blur-md tabular-nums">
            <span>
              Box Anchor: {boxStart.x}, {boxStart.y}, {boxStart.z} — Click opposite corner
            </span>
          </div>
        )}
      </div>

      {/* Bottom Translucent Telemetry & Controls HUD */}
      <div className="pointer-events-none absolute inset-x-3 bottom-3 flex flex-wrap items-end justify-between gap-2">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-lg border border-white/10 bg-[#090b10]/75 px-3 py-1.5 text-[11px] text-slate-300 shadow-lg backdrop-blur-md tabular-nums">
          <span className="flex items-center gap-1.5">
            <span className="text-slate-500">FPS</span>
            <span className="font-mono font-semibold text-emerald-400">
              {telemetry.fps}
            </span>
          </span>

          <span className="text-white/15">·</span>

          <span className="flex items-center gap-1.5">
            <span className="text-slate-500">Voxels</span>
            <span className="font-mono font-semibold text-slate-100">
              {mesh.stats.voxelCount.toLocaleString()}
            </span>
          </span>

          <span className="text-white/15">·</span>

          <span className="flex items-center gap-1.5">
            <span className="text-slate-500">Greedy Quads</span>
            <span className="font-mono font-semibold text-sky-300">
              {mesh.stats.greedyQuadCount.toLocaleString()}
            </span>
          </span>

          <span className="rounded bg-amber-500/15 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-amber-300">
            {reductionRounded}% fewer quads
          </span>

          <span className="text-white/15">·</span>

          <span className="flex items-center gap-1.5">
            <span className="text-slate-500">Triangles</span>
            <span className="font-mono font-semibold text-slate-200">
              {mesh.stats.triangleCount.toLocaleString()}
            </span>
          </span>
        </div>

        <div className="rounded-lg border border-white/[0.08] bg-[#090b10]/70 px-2.5 py-1.5 text-[10px] tracking-wide text-slate-400 backdrop-blur-md">
          Left-Click: Sculpt · Right-Drag: Orbit · Wheel: Zoom
        </div>
      </div>

      {/* WebGL2 Error Fallback Overlay */}
      {engineError && (
        <div
          role="alert"
          className="absolute inset-0 z-20 flex items-center justify-center bg-[#090b10]/92 p-6 backdrop-blur-sm select-text"
        >
          <div className="max-w-md rounded-xl border border-rose-500/35 bg-[#0f131c] p-5 text-center shadow-2xl">
            <div className="mx-auto mb-3 flex h-10 w-10 items-center justify-center rounded-full bg-rose-500/15 text-rose-400">
              <AlertTriangle className="h-5 w-5" aria-hidden="true" />
            </div>
            <h2 className="text-sm font-semibold text-slate-100">
              WebGL2 Renderer Unavailable
            </h2>
            <p className="mt-1.5 text-xs leading-relaxed text-slate-400">
              {engineError}
            </p>
          </div>
        </div>
      )}
    </main>
  );
}
