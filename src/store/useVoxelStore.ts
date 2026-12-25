import { create } from 'zustand';
import { DEFAULT_PRESET_ID, PRESETS, getPresetById } from '@/core/generators';
import { buildGreedyMesh } from '@/core/greedyMesher';
import {
  canRedo,
  canUndo,
  createHistory,
  pushHistory,
  redoHistory,
  undoHistory,
} from '@/core/history';
import type { HistoryState } from '@/core/history';
import { decodeSceneFromHash, encodeSceneToHash } from '@/core/serialization';
import type {
  GreedyMeshResult,
  LightingConfig,
  MirrorAxes,
  RaycastHit,
  TelemetryStats,
  Vec3,
  VoxelData,
  VoxelScene,
  VoxelTool,
} from '@/core/types';
import { VoxelGrid } from '@/core/voxelGrid';

export type ToastKind = 'success' | 'info' | 'warning' | 'error';

export interface ToastItem {
  id: string;
  message: string;
  kind: ToastKind;
}

export interface VoxelStoreState {
  scene: VoxelScene;
  grid: VoxelGrid;
  mesh: GreedyMeshResult;
  history: HistoryState<VoxelScene>;
  activePresetId: string | null;
  activeTool: VoxelTool;
  activeColor: string;
  activeEmissive: number;
  mirror: MirrorAxes;
  boxStart: Vec3 | null;
  telemetry: TelemetryStats;
  engineError: string | null;
  exportOpen: boolean;
  shortcutsOpen: boolean;
  toasts: ToastItem[];

  loadPreset: (presetId: string) => void;
  importScene: (scene: VoxelScene, label?: string) => void;
  clearScene: () => void;
  applyVoxelHit: (hit: RaycastHit) => void;
  setTool: (tool: VoxelTool) => void;
  setColor: (color: string, emissive?: number) => void;
  setEmissive: (emissive: number) => void;
  toggleMirror: (axis: keyof MirrorAxes) => void;
  clearBoxStart: () => void;
  updateLighting: (patch: Partial<LightingConfig>) => void;
  undo: () => void;
  redo: () => void;
  shareLink: () => Promise<void>;
  setTelemetry: (telemetry: TelemetryStats) => void;
  setEngineError: (error: string | null) => void;
  setExportOpen: (open: boolean) => void;
  setShortcutsOpen: (open: boolean) => void;
  addToast: (message: string, kind?: ToastKind) => void;
  removeToast: (id: string) => void;
  pauseToast: (id: string) => void;
  resumeToast: (id: string) => void;
}

function buildInitialBoot(): {
  scene: VoxelScene;
  grid: VoxelGrid;
  mesh: GreedyMeshResult;
  history: HistoryState<VoxelScene>;
  activePresetId: string | null;
} {
  let decodedScene: VoxelScene | null = null;
  let activePresetId: string | null = null;

  if (typeof window !== 'undefined' && window.location.hash.length > 1) {
    try {
      const decoded = decodeSceneFromHash(window.location.hash);
      if (decoded.scene) {
        decodedScene = decoded.scene;
        const sceneId = decoded.scene.id;
        const matched = PRESETS.find((p) => p.id === sceneId);
        activePresetId = matched ? matched.id : null;
      }
    } catch {
      decodedScene = null;
    }
  }

  let scene: VoxelScene;
  if (decodedScene) {
    scene = decodedScene;
  } else {
    const defaultPreset = getPresetById(DEFAULT_PRESET_ID) ?? PRESETS[0];
    scene = defaultPreset.build();
    activePresetId = defaultPreset.id;
  }

  const grid = VoxelGrid.fromScene(scene);
  const mesh = buildGreedyMesh(grid);
  const history = createHistory<VoxelScene>(scene);

  return { scene, grid, mesh, history, activePresetId };
}

function makeVoxelData(color: string, emissive: number): VoxelData {
  return emissive > 0.01 ? { color, emissive } : { color };
}

let toastCounter = 0;
const toastTimers = new Map<string, ReturnType<typeof setTimeout>>();

const initialBoot = buildInitialBoot();

export const useVoxelStore = create<VoxelStoreState>((set, get) => ({
  scene: initialBoot.scene,
  grid: initialBoot.grid,
  mesh: initialBoot.mesh,
  history: initialBoot.history,
  activePresetId: initialBoot.activePresetId,
  activeTool: 'add',
  activeColor: '#fbbf24',
  activeEmissive: 0,
  mirror: { x: false, y: false, z: false },
  boxStart: null,
  telemetry: { fps: 60, frameMs: 16.67, width: 0, height: 0 },
  engineError: null,
  exportOpen: false,
  shortcutsOpen: false,
  toasts: [],

  loadPreset: (presetId) => {
    const preset = getPresetById(presetId);
    if (!preset) {
      get().addToast(`Preset "${presetId}" was not found`, 'error');
      return;
    }
    const nextScene = preset.build();
    const nextGrid = VoxelGrid.fromScene(nextScene);
    const nextMesh = buildGreedyMesh(nextGrid);
    const nextHistory = createHistory<VoxelScene>(nextScene);

    set({
      scene: nextScene,
      grid: nextGrid,
      mesh: nextMesh,
      history: nextHistory,
      activePresetId: preset.id,
      boxStart: null,
    });

    get().addToast(`Loaded ${preset.name}`, 'info');
  },

  importScene: (importedScene, label) => {
    const nextGrid = VoxelGrid.fromScene(importedScene);
    const normalizedScene: VoxelScene = {
      ...importedScene,
      voxels: nextGrid.toSerialized(),
    };
    const nextMesh = buildGreedyMesh(nextGrid);
    const nextHistory = pushHistory(get().history, normalizedScene);

    set({
      scene: normalizedScene,
      grid: nextGrid,
      mesh: nextMesh,
      history: nextHistory,
      activePresetId: null,
      boxStart: null,
    });

    get().addToast(
      `Imported ${label ?? normalizedScene.name} (${nextGrid.count().toLocaleString()} voxels)`,
      'success',
    );
  },

  clearScene: () => {
    const { scene, grid, history } = get();
    if (grid.count() === 0) return;

    const nextGrid = new VoxelGrid(scene.bounds);
    const nextScene: VoxelScene = {
      ...scene,
      id: 'custom-scene',
      name: 'Untitled Sculpt',
      voxels: [],
    };
    const nextMesh = buildGreedyMesh(nextGrid);
    const nextHistory = pushHistory(history, nextScene);

    set({
      scene: nextScene,
      grid: nextGrid,
      mesh: nextMesh,
      history: nextHistory,
      activePresetId: null,
      boxStart: null,
    });

    get().addToast('Canvas cleared — press Ctrl+Z to undo', 'info');
  },

  applyVoxelHit: (hit) => {
    const {
      scene,
      grid,
      history,
      activeTool,
      activeColor,
      activeEmissive,
      mirror,
      boxStart,
    } = get();

    const voxelData = makeVoxelData(activeColor, activeEmissive);

    if (activeTool === 'eyedropper') {
      const sampled = grid.get(hit.voxel.x, hit.voxel.y, hit.voxel.z);
      if (!sampled) return;
      set({
        activeColor: sampled.color,
        activeEmissive: sampled.emissive ?? 0,
      });
      get().addToast(
        sampled.emissive && sampled.emissive > 0
          ? `Sampled ${sampled.color.toUpperCase()} (Emissive Glow)`
          : `Sampled ${sampled.color.toUpperCase()}`,
        'info',
      );
      return;
    }

    if (activeTool === 'box') {
      const target = grid.inBounds(
        hit.adjacent.x,
        hit.adjacent.y,
        hit.adjacent.z,
      )
        ? hit.adjacent
        : grid.inBounds(hit.voxel.x, hit.voxel.y, hit.voxel.z)
          ? hit.voxel
          : null;

      if (!target) return;

      if (!boxStart) {
        set({ boxStart: { ...target } });
        get().addToast(
          `Box start set (${target.x}, ${target.y}, ${target.z}) — click opposite corner`,
          'info',
        );
        return;
      }

      const nextGrid = grid.clone();
      const x0 = Math.min(boxStart.x, target.x);
      const x1 = Math.max(boxStart.x, target.x);
      const y0 = Math.min(boxStart.y, target.y);
      const y1 = Math.max(boxStart.y, target.y);
      const z0 = Math.min(boxStart.z, target.z);
      const z1 = Math.max(boxStart.z, target.z);

      let placed = 0;
      if (!mirror.x && !mirror.y && !mirror.z) {
        placed = nextGrid.fillBox(boxStart, target, voxelData);
      } else {
        for (let y = y0; y <= y1; y++) {
          for (let z = z0; z <= z1; z++) {
            for (let x = x0; x <= x1; x++) {
              nextGrid.applyMirrored(x, y, z, mirror, (mx, my, mz) => {
                if (nextGrid.set(mx, my, mz, voxelData)) {
                  placed++;
                }
              });
            }
          }
        }
      }

      if (placed === 0) {
        set({ boxStart: null });
        return;
      }

      const nextScene: VoxelScene = {
        ...scene,
        voxels: nextGrid.toSerialized(),
      };
      const nextMesh = buildGreedyMesh(nextGrid);
      const nextHistory = pushHistory(history, nextScene);

      set({
        scene: nextScene,
        grid: nextGrid,
        mesh: nextMesh,
        history: nextHistory,
        boxStart: null,
      });

      get().addToast(`Filled box (${placed.toLocaleString()} voxels)`, 'success');
      return;
    }

    const nextGrid = grid.clone();
    let changed = false;

    if (activeTool === 'add') {
      const { x, y, z } = hit.adjacent;
      if (!nextGrid.inBounds(x, y, z)) return;
      nextGrid.applyMirrored(x, y, z, mirror, (mx, my, mz) => {
        if (nextGrid.set(mx, my, mz, voxelData)) {
          changed = true;
        }
      });
    } else if (activeTool === 'carve') {
      const { x, y, z } = hit.voxel;
      if (!nextGrid.has(x, y, z)) return;
      nextGrid.applyMirrored(x, y, z, mirror, (mx, my, mz) => {
        if (nextGrid.delete(mx, my, mz)) {
          changed = true;
        }
      });
    } else if (activeTool === 'paint') {
      const { x, y, z } = hit.voxel;
      if (!nextGrid.has(x, y, z)) return;
      nextGrid.applyMirrored(x, y, z, mirror, (mx, my, mz) => {
        if (nextGrid.has(mx, my, mz)) {
          nextGrid.set(mx, my, mz, voxelData);
          changed = true;
        }
      });
    } else if (activeTool === 'fill') {
      const { x, y, z } = hit.voxel;
      if (!nextGrid.has(x, y, z)) return;
      let totalFilled = 0;
      nextGrid.applyMirrored(x, y, z, mirror, (mx, my, mz) => {
        totalFilled += nextGrid.floodFill3D(mx, my, mz, voxelData);
      });
      if (totalFilled > 0) {
        changed = true;
        get().addToast(
          `Flood filled ${totalFilled.toLocaleString()} voxels`,
          'info',
        );
      }
    }

    if (!changed) return;

    const nextScene: VoxelScene = {
      ...scene,
      voxels: nextGrid.toSerialized(),
    };
    const nextMesh = buildGreedyMesh(nextGrid);
    const nextHistory = pushHistory(history, nextScene);

    set({
      scene: nextScene,
      grid: nextGrid,
      mesh: nextMesh,
      history: nextHistory,
    });
  },

  setTool: (tool) => {
    set({
      activeTool: tool,
      boxStart: tool === 'box' ? get().boxStart : null,
    });
  },

  setColor: (color, emissive) => {
    set((state) => ({
      activeColor: color.toLowerCase(),
      activeEmissive:
        emissive !== undefined ? Math.max(0, Math.min(1, emissive)) : state.activeEmissive,
    }));
  },

  setEmissive: (emissive) => {
    set({ activeEmissive: Math.max(0, Math.min(1, emissive)) });
  },

  toggleMirror: (axis) => {
    set((state) => ({
      mirror: {
        ...state.mirror,
        [axis]: !state.mirror[axis],
      },
    }));
  },

  clearBoxStart: () => {
    set({ boxStart: null });
  },

  updateLighting: (patch) => {
    set((state) => ({
      scene: {
        ...state.scene,
        lighting: {
          ...state.scene.lighting,
          ...patch,
        },
      },
    }));
  },

  undo: () => {
    const { history, scene } = get();
    if (!canUndo(history)) return;

    const nextHistory = undoHistory(history);
    const restoredScene: VoxelScene = {
      ...nextHistory.present,
      lighting: scene.lighting,
    };
    const nextGrid = VoxelGrid.fromScene(restoredScene);
    const nextMesh = buildGreedyMesh(nextGrid);

    set({
      scene: restoredScene,
      grid: nextGrid,
      mesh: nextMesh,
      history: nextHistory,
      boxStart: null,
    });
  },

  redo: () => {
    const { history, scene } = get();
    if (!canRedo(history)) return;

    const nextHistory = redoHistory(history);
    const restoredScene: VoxelScene = {
      ...nextHistory.present,
      lighting: scene.lighting,
    };
    const nextGrid = VoxelGrid.fromScene(restoredScene);
    const nextMesh = buildGreedyMesh(nextGrid);

    set({
      scene: restoredScene,
      grid: nextGrid,
      mesh: nextMesh,
      history: nextHistory,
      boxStart: null,
    });
  },

  shareLink: async () => {
    const { scene, addToast } = get();
    try {
      const encodedHash = encodeSceneToHash(scene);
      const hashWithPrefix = encodedHash.startsWith('#')
        ? encodedHash
        : `#scene=${encodedHash}`;

      if (typeof window !== 'undefined') {
        window.history.replaceState(null, '', hashWithPrefix);
        const shareUrl = window.location.href;
        if (navigator.clipboard && navigator.clipboard.writeText) {
          await navigator.clipboard.writeText(shareUrl);
          addToast('Shareable scene URL copied to clipboard', 'success');
        } else {
          addToast('Scene encoded into browser URL hash', 'info');
        }
      }
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Unable to encode share URL';
      addToast(msg, 'warning');
    }
  },

  setTelemetry: (telemetry) => set({ telemetry }),
  setEngineError: (engineError) => set({ engineError }),
  setExportOpen: (exportOpen) => set({ exportOpen }),
  setShortcutsOpen: (shortcutsOpen) => set({ shortcutsOpen }),

  addToast: (message, kind = 'info') => {
    const id = `vf-toast-${++toastCounter}`;
    set((state) => ({
      toasts: [...state.toasts.slice(-3), { id, message, kind }],
    }));

    const timer = setTimeout(() => {
      toastTimers.delete(id);
      get().removeToast(id);
    }, 3400);
    toastTimers.set(id, timer);
  },

  removeToast: (id) => {
    const existing = toastTimers.get(id);
    if (existing !== undefined) {
      clearTimeout(existing);
      toastTimers.delete(id);
    }
    set((state) => ({
      toasts: state.toasts.filter((t) => t.id !== id),
    }));
  },

  pauseToast: (id) => {
    const existing = toastTimers.get(id);
    if (existing !== undefined) {
      clearTimeout(existing);
      toastTimers.delete(id);
    }
  },

  resumeToast: (id) => {
    if (toastTimers.has(id)) return;
    const exists = get().toasts.some((t) => t.id === id);
    if (!exists) return;

    const timer = setTimeout(() => {
      toastTimers.delete(id);
      get().removeToast(id);
    }, 3400);
    toastTimers.set(id, timer);
  },
}));
