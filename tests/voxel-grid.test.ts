import { describe, expect, it } from 'vitest';
import type { MirrorAxes, VoxelScene } from '../src/core/types';
import {
  DEFAULT_BOUNDS,
  VoxelGrid,
  normalizeHexColor,
  raycastVoxels,
  voxelKey,
  type VoxelBounds,
} from '../src/core/voxelGrid';

function makeMinimalScene(
  voxels: VoxelScene['voxels'],
  bounds: VoxelBounds = DEFAULT_BOUNDS,
): VoxelScene {
  return {
    version: 1,
    id: 'test-scene',
    name: 'Test Scene',
    bounds: { ...bounds },
    voxels,
    lighting: {
      mood: 'daylight',
      sunAzimuth: 45,
      sunElevation: 55,
      aoStrength: 0.75,
      shadowStrength: 0.65,
      showGrid: true,
      autoRotate: false,
    },
  };
}

describe('VoxelGrid helpers', () => {
  it('voxelKey formats positive, zero, and negative coordinates deterministically', () => {
    expect(voxelKey(0, 0, 0)).toBe('0,0,0');
    expect(voxelKey(-16, 31, 15)).toBe('-16,31,15');
    expect(voxelKey(4, 12, -7)).toBe('4,12,-7');
  });

  it('normalizeHexColor normalizes 6-digit, expands 3-digit, trims, and falls back cleanly', () => {
    expect(normalizeHexColor('  #AB12ef  ')).toBe('#ab12ef');
    expect(normalizeHexColor('#F0A')).toBe('#ff00aa');
    expect(normalizeHexColor('#08c')).toBe('#0088cc');
    expect(normalizeHexColor('not-a-color')).toBe('#f1f5f9');
    expect(normalizeHexColor('#12345')).toBe('#f1f5f9');
    expect(normalizeHexColor('')).toBe('#f1f5f9');
  });
});

describe('VoxelGrid CRUD & bounds enforcement', () => {
  it('starts empty with DEFAULT_BOUNDS', () => {
    const grid = new VoxelGrid();
    expect(grid.bounds).toEqual(DEFAULT_BOUNDS);
    expect(grid.count()).toBe(0);
    expect(grid.has(0, 0, 0)).toBe(false);
    expect(grid.get(0, 0, 0)).toBeUndefined();
    expect(grid.entries()).toEqual([]);
  });

  it('sets, reads, updates, checks, and deletes voxels accurately', () => {
    const grid = new VoxelGrid();

    expect(grid.set(1, 2, 3, { color: '#DC2626' })).toBe(true);
    expect(grid.count()).toBe(1);
    expect(grid.has(1, 2, 3)).toBe(true);
    expect(grid.get(1, 2, 3)).toEqual({ color: '#dc2626' });

    // Overwriting an existing voxel updates data without increasing count
    expect(grid.set(1, 2, 3, { color: '#38BDF8', emissive: 0.85 })).toBe(true);
    expect(grid.count()).toBe(1);
    expect(grid.get(1, 2, 3)).toEqual({ color: '#38bdf8', emissive: 0.85 });

    // Delete returns true when present, false when already absent
    expect(grid.delete(1, 2, 3)).toBe(true);
    expect(grid.delete(1, 2, 3)).toBe(false);
    expect(grid.has(1, 2, 3)).toBe(false);
    expect(grid.get(1, 2, 3)).toBeUndefined();
    expect(grid.count()).toBe(0);
  });

  it('normalizes colors, clamps emissive to [0, 1], and omits non-positive or NaN emissive', () => {
    const grid = new VoxelGrid();
    grid.set(0, 0, 0, { color: '#f0a', emissive: 2.5 });
    grid.set(1, 0, 0, { color: '#112233', emissive: 0 });
    grid.set(2, 0, 0, { color: '#112233', emissive: -0.4 });
    grid.set(3, 0, 0, { color: '#112233', emissive: Number.NaN });

    expect(grid.get(0, 0, 0)).toEqual({ color: '#ff00aa', emissive: 1 });
    expect(grid.get(1, 0, 0)).toEqual({ color: '#112233' });
    expect(grid.get(2, 0, 0)).toEqual({ color: '#112233' });
    expect(grid.get(3, 0, 0)).toEqual({ color: '#112233' });
  });

  it('returns defensive copies from get() and entries()', () => {
    const grid = new VoxelGrid();
    grid.set(0, 1, 2, { color: '#fbbf24', emissive: 0.9 });

    const fetched = grid.get(0, 1, 2);
    expect(fetched).toBeDefined();
    fetched!.color = '#000000';
    fetched!.emissive = 0;

    const entries = grid.entries();
    entries[0].data.color = '#ffffff';

    expect(grid.get(0, 1, 2)).toEqual({ color: '#fbbf24', emissive: 0.9 });
  });

  it('enforces bounding volume strictly across all 6 faces and truncates non-integer coords', () => {
    const grid = new VoxelGrid(DEFAULT_BOUNDS);

    // Exact corners are in bounds
    expect(grid.inBounds(-16, 0, -16)).toBe(true);
    expect(grid.inBounds(15, 31, 15)).toBe(true);
    expect(grid.set(-16, 0, -16, { color: '#f1f5f9' })).toBe(true);
    expect(grid.set(15, 31, 15, { color: '#f1f5f9' })).toBe(true);

    // Out-of-bounds along every axis is rejected
    expect(grid.set(-17, 0, 0, { color: '#ff0000' })).toBe(false);
    expect(grid.set(16, 0, 0, { color: '#ff0000' })).toBe(false);
    expect(grid.set(0, -1, 0, { color: '#ff0000' })).toBe(false);
    expect(grid.set(0, 32, 0, { color: '#ff0000' })).toBe(false);
    expect(grid.set(0, 0, -17, { color: '#ff0000' })).toBe(false);
    expect(grid.set(0, 0, 16, { color: '#ff0000' })).toBe(false);
    expect(grid.count()).toBe(2);

    // Non-integer coordinates truncate toward zero
    expect(grid.set(2.9, 3.7, -4.8, { color: '#22c55e' })).toBe(true);
    expect(grid.has(2, 3, -4)).toBe(true);
  });

  it('clear() empties the grid while preserving bounds', () => {
    const customBounds: VoxelBounds = { minX: -4, maxX: 4, minY: 0, maxY: 8, minZ: -4, maxZ: 4 };
    const grid = new VoxelGrid(customBounds);
    grid.set(0, 0, 0, { color: '#ffffff' });
    grid.set(1, 2, 3, { color: '#000000' });
    expect(grid.count()).toBe(2);

    grid.clear();
    expect(grid.count()).toBe(0);
    expect(grid.bounds).toEqual(customBounds);
  });

  it('clone() creates an independent deep copy', () => {
    const original = new VoxelGrid();
    original.set(0, 0, 0, { color: '#92400e' });
    original.set(2, 4, -3, { color: '#fbbf24', emissive: 0.95 });

    const copy = original.clone();
    expect(copy.bounds).toEqual(original.bounds);
    expect(copy.count()).toBe(2);
    expect(copy.get(2, 4, -3)).toEqual({ color: '#fbbf24', emissive: 0.95 });

    // Mutating copy does not affect original
    copy.set(0, 0, 0, { color: '#000000' });
    copy.set(5, 5, 5, { color: '#22d3ee' });
    copy.delete(2, 4, -3);

    expect(original.count()).toBe(2);
    expect(original.get(0, 0, 0)).toEqual({ color: '#92400e' });
    expect(original.has(5, 5, 5)).toBe(false);
    expect(original.has(2, 4, -3)).toBe(true);
  });

  it('toSerialized() emits deterministically sorted voxels (y, z, x) and preserves positive emissive', () => {
    const grid = new VoxelGrid();
    grid.set(3, 2, 1, { color: '#aaaaaa' });
    grid.set(-1, 0, 2, { color: '#bbbbbb' });
    grid.set(2, 0, -1, { color: '#cccccc', emissive: 0.75 });
    grid.set(-2, 0, -1, { color: '#dddddd', emissive: 0 });

    expect(grid.toSerialized()).toEqual([
      { x: -2, y: 0, z: -1, color: '#dddddd' },
      { x: 2, y: 0, z: -1, color: '#cccccc', emissive: 0.75 },
      { x: -1, y: 0, z: 2, color: '#bbbbbb' },
      { x: 3, y: 2, z: 1, color: '#aaaaaa' },
    ]);
  });

  it('VoxelGrid.fromScene() loads bounds and voxels and clips out-of-bounds entries', () => {
    const bounds: VoxelBounds = { minX: -2, maxX: 2, minY: 0, maxY: 4, minZ: -2, maxZ: 2 };
    const scene = makeMinimalScene(
      [
        { x: 0, y: 0, z: 0, color: '#f1f5f9' },
        { x: 2, y: 4, z: -2, color: '#fbbf24', emissive: 0.9 },
        { x: 99, y: 0, z: 0, color: '#dc2626' }, // out of bounds -> clipped
      ],
      bounds,
    );

    const grid = VoxelGrid.fromScene(scene);
    expect(grid.bounds).toEqual(bounds);
    expect(grid.count()).toBe(2);
    expect(grid.get(0, 0, 0)).toEqual({ color: '#f1f5f9' });
    expect(grid.get(2, 4, -2)).toEqual({ color: '#fbbf24', emissive: 0.9 });
    expect(grid.has(99, 0, 0)).toBe(false);
  });
});

describe('VoxelGrid.applyMirrored', () => {
  const collectMirrored = (
    grid: VoxelGrid,
    x: number,
    y: number,
    z: number,
    mirror: MirrorAxes,
  ): string[] => {
    const hits: string[] = [];
    grid.applyMirrored(x, y, z, mirror, (mx, my, mz) => {
      hits.push(voxelKey(mx, my, mz));
    });
    return hits.sort();
  };

  it('supports no mirroring and single-axis X, Y, Z reflections', () => {
    // DEFAULT_BOUNDS: minX=-16, maxX=15 (sum=-1); minY=0, maxY=31 (sum=31); minZ=-16, maxZ=15 (sum=-1)
    const grid = new VoxelGrid(DEFAULT_BOUNDS);

    expect(collectMirrored(grid, 2, 5, 3, { x: false, y: false, z: false })).toEqual([
      '2,5,3',
    ]);
    expect(collectMirrored(grid, 2, 5, 3, { x: true, y: false, z: false })).toEqual(
      ['2,5,3', '-3,5,3'].sort(),
    );
    expect(collectMirrored(grid, 2, 5, 3, { x: false, y: true, z: false })).toEqual(
      ['2,5,3', '2,26,3'].sort(),
    );
    expect(collectMirrored(grid, 2, 5, 3, { x: false, y: false, z: true })).toEqual(
      ['2,5,3', '2,5,-4'].sort(),
    );
  });

  it('supports two-axis (XY, XZ, YZ) and full three-axis (XYZ) mirror combinations', () => {
    const grid = new VoxelGrid(DEFAULT_BOUNDS);

    expect(collectMirrored(grid, 1, 2, 3, { x: true, y: true, z: false })).toHaveLength(4);
    expect(collectMirrored(grid, 1, 2, 3, { x: true, y: false, z: true })).toHaveLength(4);
    expect(collectMirrored(grid, 1, 2, 3, { x: false, y: true, z: true })).toHaveLength(4);

    const xyz = collectMirrored(grid, 1, 2, 3, { x: true, y: true, z: true });
    expect(xyz).toEqual(
      [
        '1,2,3',
        '-2,2,3',
        '1,29,3',
        '-2,29,3',
        '1,2,-4',
        '-2,2,-4',
        '1,29,-4',
        '-2,29,-4',
      ].sort(),
    );
  });

  it('deduplicates symmetric coordinates on center planes and skips out-of-bounds points', () => {
    const oddBounds: VoxelBounds = { minX: -2, maxX: 2, minY: 0, maxY: 4, minZ: -2, maxZ: 2 };
    const grid = new VoxelGrid(oddBounds);

    // (0, 2, 0) is the exact center of all 3 axes -> should only invoke once
    expect(collectMirrored(grid, 0, 2, 0, { x: true, y: true, z: true })).toEqual(['0,2,0']);

    // Out of bounds coordinate yields zero invocations
    expect(collectMirrored(grid, 10, 2, 0, { x: true, y: false, z: false })).toEqual([]);
  });
});

describe('VoxelGrid.floodFill3D & fillBox', () => {
  it('floodFill3D recolors only 6-connected matching voxels and leaves diagonals and other colors untouched', () => {
    const grid = new VoxelGrid();
    // 6-connected L-shape of blue voxels
    grid.set(0, 0, 0, { color: '#2563eb' });
    grid.set(1, 0, 0, { color: '#2563eb' });
    grid.set(1, 1, 0, { color: '#2563eb' });
    grid.set(1, 1, 1, { color: '#2563eb' });

    // Diagonal-only blue voxel (not 6-connected to the component)
    grid.set(-1, 1, 0, { color: '#2563eb' });

    // Adjacent red voxel (different color)
    grid.set(0, 1, 0, { color: '#dc2626' });

    // Adjacent emissive blue voxel (same color, different emissive -> distinct material)
    grid.set(0, 0, 1, { color: '#2563eb', emissive: 0.9 });

    const modified = grid.floodFill3D(0, 0, 0, { color: '#22c55e' });
    expect(modified).toBe(4);

    expect(grid.get(0, 0, 0)?.color).toBe('#22c55e');
    expect(grid.get(1, 0, 0)?.color).toBe('#22c55e');
    expect(grid.get(1, 1, 0)?.color).toBe('#22c55e');
    expect(grid.get(1, 1, 1)?.color).toBe('#22c55e');

    // Untouched neighbors
    expect(grid.get(-1, 1, 0)?.color).toBe('#2563eb');
    expect(grid.get(0, 1, 0)?.color).toBe('#dc2626');
    expect(grid.get(0, 0, 1)).toEqual({ color: '#2563eb', emissive: 0.9 });
  });

  it('floodFill3D returns 0 for empty start cells or identical replacement material', () => {
    const grid = new VoxelGrid();
    grid.set(0, 0, 0, { color: '#f1f5f9' });

    expect(grid.floodFill3D(5, 5, 5, { color: '#dc2626' })).toBe(0);
    expect(grid.floodFill3D(0, 0, 0, { color: '#F1F5F9' })).toBe(0);
    expect(grid.get(0, 0, 0)).toEqual({ color: '#f1f5f9' });
  });

  it('floodFill3D enforces the maxVoxels cap strictly', () => {
    const grid = new VoxelGrid();
    // Solid 5x5x5 cube = 125 contiguous voxels
    grid.fillBox({ x: 0, y: 0, z: 0 }, { x: 4, y: 4, z: 4 }, { color: '#94a3b8' });
    expect(grid.count()).toBe(125);

    const modified = grid.floodFill3D(0, 0, 0, { color: '#fbbf24', emissive: 0.8 }, 20);
    expect(modified).toBe(20);

    let recolored = 0;
    let remaining = 0;
    for (const entry of grid.entries()) {
      if (entry.data.color === '#fbbf24') recolored++;
      if (entry.data.color === '#94a3b8') remaining++;
    }
    expect(recolored).toBe(20);
    expect(remaining).toBe(105);
  });

  it('fillBox fills axis-aligned regions regardless of corner order, clamps to bounds, and carves with null', () => {
    const grid = new VoxelGrid({ minX: -2, maxX: 2, minY: 0, maxY: 4, minZ: -2, maxZ: 2 });

    // Reversed corners spanning outside bounds -> clamped to [-2..1] x [0..2] x [-1..2] = 4*3*4 = 48
    const placed = grid.fillBox(
      { x: 1, y: 2, z: 10 },
      { x: -10, y: -5, z: -1 },
      { color: '#92400e' },
    );
    expect(placed).toBe(48);
    expect(grid.count()).toBe(48);

    // Completely out-of-bounds box affects 0 cells
    expect(grid.fillBox({ x: 5, y: 0, z: 0 }, { x: 8, y: 2, z: 2 }, { color: '#fff' })).toBe(0);

    // Carving with null removes only occupied voxels in the box
    const carved = grid.fillBox({ x: 0, y: 0, z: 0 }, { x: 2, y: 4, z: 2 }, null);
    // Intersection of [-2..1]x[0..2]x[-1..2] and [0..2]x[0..4]x[0..2] is [0..1]x[0..2]x[0..2] = 2*3*3 = 18
    expect(carved).toBe(18);
    expect(grid.count()).toBe(30);
  });
});

describe('Amanatides-Woo 3D DDA raycastVoxels', () => {
  it.each([
    {
      label: 'from -X hitting -X face (ray moving +X)',
      origin: { x: -5.5, y: 5.5, z: 0.5 },
      dir: { x: 1, y: 0, z: 0 },
      expectedNormal: { x: -1, y: 0, z: 0 },
      expectedAdjacent: { x: -1, y: 5, z: 0 },
      expectedDistance: 5.5,
    },
    {
      label: 'from +X hitting +X face (ray moving -X)',
      origin: { x: 6.5, y: 5.5, z: 0.5 },
      dir: { x: -1, y: 0, z: 0 },
      expectedNormal: { x: 1, y: 0, z: 0 },
      expectedAdjacent: { x: 1, y: 5, z: 0 },
      expectedDistance: 5.5,
    },
    {
      label: 'from +Y hitting +Y face (ray moving -Y)',
      origin: { x: 0.5, y: 12.5, z: 0.5 },
      dir: { x: 0, y: -1, z: 0 },
      expectedNormal: { x: 0, y: 1, z: 0 },
      expectedAdjacent: { x: 0, y: 6, z: 0 },
      expectedDistance: 6.5,
    },
    {
      label: 'from -Y hitting -Y face (ray moving +Y)',
      origin: { x: 0.5, y: -2.5, z: 0.5 },
      dir: { x: 0, y: 1, z: 0 },
      expectedNormal: { x: 0, y: -1, z: 0 },
      expectedAdjacent: { x: 0, y: 4, z: 0 },
      expectedDistance: 7.5,
    },
    {
      label: 'from -Z hitting -Z face (ray moving +Z)',
      origin: { x: 0.5, y: 5.5, z: -5.5 },
      dir: { x: 0, y: 0, z: 1 },
      expectedNormal: { x: 0, y: 0, z: -1 },
      expectedAdjacent: { x: 0, y: 5, z: -1 },
      expectedDistance: 5.5,
    },
    {
      label: 'from +Z hitting +Z face (ray moving -Z)',
      origin: { x: 0.5, y: 5.5, z: 6.5 },
      dir: { x: 0, y: 0, z: -1 },
      expectedNormal: { x: 0, y: 0, z: 1 },
      expectedAdjacent: { x: 0, y: 5, z: 1 },
      expectedDistance: 5.5,
    },
  ])(
    'hits solid voxel (0,5,0) accurately $label',
    ({ origin, dir, expectedNormal, expectedAdjacent, expectedDistance }) => {
      const grid = new VoxelGrid(DEFAULT_BOUNDS);
      grid.set(0, 5, 0, { color: '#dc2626' });

      const hit = raycastVoxels(grid, origin, dir);
      expect(hit).not.toBeNull();
      expect(hit!.voxel).toEqual({ x: 0, y: 5, z: 0 });
      expect(hit!.normal).toEqual(expectedNormal);
      expect(hit!.adjacent).toEqual(expectedAdjacent);
      expect(hit!.distance).toBeCloseTo(expectedDistance, 5);
    },
  );

  it('normalizes non-unit direction vectors and hits the closest occluded voxel along a diagonal ray', () => {
    const grid = new VoxelGrid(DEFAULT_BOUNDS);
    grid.set(2, 2, 2, { color: '#22c55e' });
    grid.set(5, 5, 5, { color: '#dc2626' });

    // Unnormalized diagonal ray from (-2, 2.5, 2.5) pointing toward (+10, 0, 0)
    const hit = raycastVoxels(grid, { x: -2, y: 2.5, z: 2.5 }, { x: 10, y: 0, z: 0 });
    expect(hit).not.toBeNull();
    expect(hit!.voxel).toEqual({ x: 2, y: 2, z: 2 });
    expect(hit!.distance).toBeCloseTo(4, 5);

    // Diagonal ray from (0.5, 0.5, 0.5) toward (1, 1, 1) hits (2,2,2) before (5,5,5)
    const diagHit = raycastVoxels(grid, { x: 0.5, y: 0.5, z: 0.5 }, { x: 3, y: 3, z: 3 });
    expect(diagHit).not.toBeNull();
    expect(diagHit!.voxel).toEqual({ x: 2, y: 2, z: 2 });
    expect(diagHit!.distance).toBeCloseTo(Math.hypot(1.5, 1.5, 1.5), 4);
  });

  it('hits boundary voxels directly on the outer grid AABB face', () => {
    const grid = new VoxelGrid(DEFAULT_BOUNDS);
    grid.set(DEFAULT_BOUNDS.minX, 4, 0, { color: '#38bdf8' });

    // Ray enters the grid from x = -25 moving +X directly into minX (-16)
    const hit = raycastVoxels(grid, { x: -25, y: 4.5, z: 0.5 }, { x: 1, y: 0, z: 0 });
    expect(hit).not.toBeNull();
    expect(hit!.voxel).toEqual({ x: -16, y: 4, z: 0 });
    expect(hit!.normal).toEqual({ x: -1, y: 0, z: 0 });
    expect(hit!.adjacent).toEqual({ x: -17, y: 4, z: 0 });
    expect(hit!.distance).toBeCloseTo(9, 5);
  });

  it('falls back to hitting the empty ground plane y = bounds.minY on downward rays', () => {
    const grid = new VoxelGrid(DEFAULT_BOUNDS);
    const hit = raycastVoxels(grid, { x: 3.25, y: 10, z: -4.75 }, { x: 0, y: -1, z: 0 });

    expect(hit).not.toBeNull();
    expect(hit!.voxel).toEqual({ x: 3, y: -1, z: -5 });
    expect(hit!.adjacent).toEqual({ x: 3, y: 0, z: -5 });
    expect(hit!.normal).toEqual({ x: 0, y: 1, z: 0 });
    expect(hit!.distance).toBeCloseTo(10, 5);
  });

  it('handles interior ray origins and axis-parallel rays outside the grid slab', () => {
    const grid = new VoxelGrid(DEFAULT_BOUNDS);
    grid.set(0, 5, 0, { color: '#22d3ee' });

    // Starting inside the grid bounds moving +Y hits the -Y face cleanly
    const interiorHit = raycastVoxels(grid, { x: 0.5, y: 2.5, z: 0.5 }, { x: 0, y: 1, z: 0 });
    expect(interiorHit).not.toBeNull();
    expect(interiorHit!.voxel).toEqual({ x: 0, y: 5, z: 0 });
    expect(interiorHit!.normal).toEqual({ x: 0, y: -1, z: 0 });
    expect(interiorHit!.adjacent).toEqual({ x: 0, y: 4, z: 0 });
    expect(interiorHit!.distance).toBeCloseTo(2.5, 5);

    // Axis-parallel ray completely outside the X slab returns null
    expect(raycastVoxels(grid, { x: 30, y: 5.5, z: 0.5 }, { x: 0, y: 0, z: 1 })).toBeNull();
  });

  it('returns null on misses (upward ray, outside ground bounds, zero direction, or exceeded maxDist)', () => {
    const grid = new VoxelGrid(DEFAULT_BOUNDS);
    grid.set(0, 5, 0, { color: '#f1f5f9' });

    // Pointing upward into empty sky
    expect(raycastVoxels(grid, { x: 5.5, y: 2, z: 5.5 }, { x: 0, y: 1, z: 0 })).toBeNull();

    // Pointing downward outside X/Z grid bounds
    expect(raycastVoxels(grid, { x: 50, y: 10, z: 50 }, { x: 0, y: -1, z: 0 })).toBeNull();

    // Zero-length direction vector
    expect(raycastVoxels(grid, { x: 0.5, y: 10, z: 0.5 }, { x: 0, y: 0, z: 0 })).toBeNull();

    // maxDist shorter than distance to voxel and ground
    expect(raycastVoxels(grid, { x: 0.5, y: 20, z: 0.5 }, { x: 0, y: -1, z: 0 }, 5)).toBeNull();
  });
});
