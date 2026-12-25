export type VoxelTool = 'add' | 'carve' | 'paint' | 'eyedropper' | 'fill' | 'box';

export type LightingMood = 'daylight' | 'golden' | 'winterNight' | 'cyberStudio';

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

export interface VoxelData {
  /** Hex color string e.g. "#e2e8f0" */
  color: string;
  /** Emissive glow strength (0..1, > 0 makes windows, lava, lights glow brightly) */
  emissive?: number;
}

export interface SerializedVoxel {
  x: number;
  y: number;
  z: number;
  color: string;
  emissive?: number;
}

export interface MirrorAxes {
  x: boolean;
  y: boolean;
  z: boolean;
}

export interface LightingConfig {
  mood: LightingMood;
  /** Sun azimuth in degrees (0..360) */
  sunAzimuth: number;
  /** Sun elevation in degrees (10..85) */
  sunElevation: number;
  /** Baked per-vertex Ambient Occlusion intensity (0..1) */
  aoStrength: number;
  /** Soft shadow intensity (0..1) */
  shadowStrength: number;
  /** Show subtle 3D floor grid */
  showGrid: boolean;
  /** Turntable slow camera rotation */
  autoRotate: boolean;
}

export interface VoxelScene {
  version: 1;
  id: string;
  name: string;
  description?: string;
  /** Symmetric bounding volume size per axis (e.g., 32 means [-16..15] for x,z and [0..31] for y) */
  bounds: { minX: number; maxX: number; minY: number; maxY: number; minZ: number; maxZ: number };
  voxels: SerializedVoxel[];
  lighting: LightingConfig;
}

export interface VoxelPreset {
  id: string;
  name: string;
  category: string;
  description: string;
  build: () => VoxelScene;
}

export interface GreedyMeshResult {
  /** Interleaved or separate vertex attribute arrays */
  positions: Float32Array;
  normals: Float32Array;
  colors: Float32Array;
  /** Per-vertex baked ambient occlusion in [0..1] */
  ao: Float32Array;
  /** Per-vertex emissive intensity in [0..1] */
  emissive: Float32Array;
  indices: Uint32Array;
  stats: {
    voxelCount: number;
    naiveQuadCount: number;
    greedyQuadCount: number;
    triangleCount: number;
    vertexCount: number;
    reductionPercent: number;
    buildTimeMs: number;
  };
}

export interface RaycastHit {
  /** Coordinates of the solid voxel that was hit */
  voxel: Vec3;
  /** Coordinates of the empty adjacent cell along the hit face normal (where Add places a block) */
  adjacent: Vec3;
  /** Unit normal of the hit face */
  normal: Vec3;
  /** Ray distance t */
  distance: number;
}

export interface ValidationDiagnostic {
  severity: 'error' | 'warning';
  message: string;
  path?: string;
}

export interface TelemetryStats {
  fps: number;
  frameMs: number;
  width: number;
  height: number;
}

export const CURATED_PALETTE: Array<{ name: string; color: string; emissive?: number }> = [
  { name: 'Snow White', color: '#f1f5f9' },
  { name: 'Warm Stone', color: '#94a3b8' },
  { name: 'Slate Rock', color: '#475569' },
  { name: 'Obsidian', color: '#1e293b' },
  { name: 'Cedar Wood', color: '#92400e' },
  { name: 'Oak Plank', color: '#b45309' },
  { name: 'Terracotta', color: '#c2410c' },
  { name: 'Crimson Brick', color: '#dc2626' },
  { name: 'Pine Needles', color: '#15803d' },
  { name: 'Moss Green', color: '#22c55e' },
  { name: 'Glacier Blue', color: '#38bdf8' },
  { name: 'Ocean Cobalt', color: '#2563eb' },
  { name: 'Royal Violet', color: '#7c3aed' },
  { name: 'Warm Lantern', color: '#fbbf24', emissive: 0.95 },
  { name: 'Neon Cyan', color: '#22d3ee', emissive: 0.95 },
  { name: 'Lava Glow', color: '#fb7185', emissive: 0.95 },
];
