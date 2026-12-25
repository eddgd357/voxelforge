import { describe, expect, it } from 'vitest';
import { buildGreedyMesh } from '../src/core/greedyMesher';
import type { GreedyMeshResult } from '../src/core/types';
import { VoxelGrid } from '../src/core/voxelGrid';

function assertMeshIntegrity(mesh: GreedyMeshResult): void {
  const { vertexCount, triangleCount, greedyQuadCount } = mesh.stats;

  expect(vertexCount).toBe(greedyQuadCount * 4);
  expect(triangleCount).toBe(greedyQuadCount * 2);
  expect(mesh.positions.length).toBe(vertexCount * 3);
  expect(mesh.normals.length).toBe(vertexCount * 3);
  expect(mesh.colors.length).toBe(vertexCount * 3);
  expect(mesh.ao.length).toBe(vertexCount);
  expect(mesh.emissive.length).toBe(vertexCount);
  expect(mesh.indices.length).toBe(triangleCount * 3);

  for (let i = 0; i < mesh.positions.length; i++) {
    expect(Number.isFinite(mesh.positions[i])).toBe(true);
    expect(Number.isFinite(mesh.normals[i])).toBe(true);
    expect(Number.isFinite(mesh.colors[i])).toBe(true);
    expect(mesh.colors[i]).toBeGreaterThanOrEqual(0);
    expect(mesh.colors[i]).toBeLessThanOrEqual(1);
  }

  for (let i = 0; i < vertexCount; i++) {
    expect(Number.isFinite(mesh.ao[i])).toBe(true);
    expect(mesh.ao[i]).toBeGreaterThanOrEqual(0);
    expect(mesh.ao[i]).toBeLessThanOrEqual(1);

    expect(Number.isFinite(mesh.emissive[i])).toBe(true);
    expect(mesh.emissive[i]).toBeGreaterThanOrEqual(0);
    expect(mesh.emissive[i]).toBeLessThanOrEqual(1);

    const nx = mesh.normals[i * 3];
    const ny = mesh.normals[i * 3 + 1];
    const nz = mesh.normals[i * 3 + 2];
    expect(Math.hypot(nx, ny, nz)).toBeCloseTo(1, 5);
  }

  for (let t = 0; t < triangleCount; t++) {
    const i0 = mesh.indices[t * 3];
    const i1 = mesh.indices[t * 3 + 1];
    const i2 = mesh.indices[t * 3 + 2];
    expect(i0).toBeLessThan(vertexCount);
    expect(i1).toBeLessThan(vertexCount);
    expect(i2).toBeLessThan(vertexCount);
    expect(i0).not.toBe(i1);
    expect(i1).not.toBe(i2);
    expect(i0).not.toBe(i2);

    // Verify outward counter-clockwise triangle winding matches emitted normal
    const p0x = mesh.positions[i0 * 3];
    const p0y = mesh.positions[i0 * 3 + 1];
    const p0z = mesh.positions[i0 * 3 + 2];

    const e1x = mesh.positions[i1 * 3] - p0x;
    const e1y = mesh.positions[i1 * 3 + 1] - p0y;
    const e1z = mesh.positions[i1 * 3 + 2] - p0z;

    const e2x = mesh.positions[i2 * 3] - p0x;
    const e2y = mesh.positions[i2 * 3 + 1] - p0y;
    const e2z = mesh.positions[i2 * 3 + 2] - p0z;

    const cx = e1y * e2z - e1z * e2y;
    const cy = e1z * e2x - e1x * e2z;
    const cz = e1x * e2y - e1y * e2x;

    const nx = mesh.normals[i0 * 3];
    const ny = mesh.normals[i0 * 3 + 1];
    const nz = mesh.normals[i0 * 3 + 2];

    const dot = cx * nx + cy * ny + cz * nz;
    expect(dot).toBeGreaterThan(0);
  }
}

/** Finds the 4-vertex quad index matching a target normal and exact plane coordinate. */
function findQuadsWithNormal(
  mesh: GreedyMeshResult,
  targetNormal: readonly [number, number, number],
  planeAxis: 0 | 1 | 2,
  planeValue: number,
): number[] {
  const quadCount = mesh.stats.greedyQuadCount;
  const matches: number[] = [];
  for (let q = 0; q < quadCount; q++) {
    const v0 = q * 4;
    const nx = mesh.normals[v0 * 3];
    const ny = mesh.normals[v0 * 3 + 1];
    const nz = mesh.normals[v0 * 3 + 2];
    if (
      nx === targetNormal[0] &&
      ny === targetNormal[1] &&
      nz === targetNormal[2] &&
      mesh.positions[v0 * 3 + planeAxis] === planeValue
    ) {
      matches.push(q);
    }
  }
  return matches;
}

describe('buildGreedyMesh — core meshing & quad reduction', () => {
  it('returns empty typed arrays and zero stats for an empty grid', () => {
    const grid = new VoxelGrid();
    const mesh = buildGreedyMesh(grid);

    expect(mesh.positions.length).toBe(0);
    expect(mesh.normals.length).toBe(0);
    expect(mesh.colors.length).toBe(0);
    expect(mesh.ao.length).toBe(0);
    expect(mesh.emissive.length).toBe(0);
    expect(mesh.indices.length).toBe(0);
    expect(mesh.stats).toMatchObject({
      voxelCount: 0,
      naiveQuadCount: 0,
      greedyQuadCount: 0,
      triangleCount: 0,
      vertexCount: 0,
      reductionPercent: 0,
    });
    expect(mesh.stats.buildTimeMs).toBeGreaterThanOrEqual(0);
  });

  it('meshes a single voxel into exactly 6 quads, 12 triangles, 24 vertices with all 6 normals and AO = 1.0', () => {
    const grid = new VoxelGrid();
    grid.set(2, 3, -1, { color: '#ff8040', emissive: 0.75 });

    const mesh = buildGreedyMesh(grid);
    assertMeshIntegrity(mesh);

    expect(mesh.stats).toMatchObject({
      voxelCount: 1,
      naiveQuadCount: 6,
      greedyQuadCount: 6,
      triangleCount: 12,
      vertexCount: 24,
      reductionPercent: 0,
    });

    // All 6 cardinal normals appear exactly 4 times (once per quad vertex)
    const normalCounts = new Map<string, number>();
    for (let i = 0; i < mesh.stats.vertexCount; i++) {
      const key = `${mesh.normals[i * 3]},${mesh.normals[i * 3 + 1]},${mesh.normals[i * 3 + 2]}`;
      normalCounts.set(key, (normalCounts.get(key) ?? 0) + 1);
      expect(mesh.ao[i]).toBeCloseTo(1.0, 5);
      expect(mesh.emissive[i]).toBeCloseTo(0.75, 5);
      expect(mesh.colors[i * 3]).toBeCloseTo(255 / 255, 4);
      expect(mesh.colors[i * 3 + 1]).toBeCloseTo(128 / 255, 4);
      expect(mesh.colors[i * 3 + 2]).toBeCloseTo(64 / 255, 4);
    }

    expect(normalCounts.size).toBe(6);
    for (const count of normalCounts.values()) {
      expect(count).toBe(4);
    }

    // Vertex positions span exactly [2,3] x [3,4] x [-1,0]
    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    let maxY = -Infinity;
    let minZ = Infinity;
    let maxZ = -Infinity;
    for (let i = 0; i < mesh.stats.vertexCount; i++) {
      minX = Math.min(minX, mesh.positions[i * 3]);
      maxX = Math.max(maxX, mesh.positions[i * 3]);
      minY = Math.min(minY, mesh.positions[i * 3 + 1]);
      maxY = Math.max(maxY, mesh.positions[i * 3 + 1]);
      minZ = Math.min(minZ, mesh.positions[i * 3 + 2]);
      maxZ = Math.max(maxZ, mesh.positions[i * 3 + 2]);
    }
    expect([minX, maxX, minY, maxY, minZ, maxZ]).toEqual([2, 3, 3, 4, -1, 0]);
  });

  it.each([
    { axis: 'X', second: [1, 0, 0] as const },
    { axis: 'Y', second: [0, 1, 0] as const },
    { axis: 'Z', second: [0, 0, 1] as const },
  ])(
    'culls the internal face and merges coplanar side quads for 2 adjacent same-color voxels along $axis',
    ({ second }) => {
      const grid = new VoxelGrid();
      grid.set(0, 0, 0, { color: '#38bdf8' });
      grid.set(second[0], second[1], second[2], { color: '#38bdf8' });

      const mesh = buildGreedyMesh(grid);
      assertMeshIntegrity(mesh);

      // 2 voxels = 12 faces minus 2 hidden internal faces = 10 naive quads -> merged into 6 box quads
      expect(mesh.stats.voxelCount).toBe(2);
      expect(mesh.stats.naiveQuadCount).toBe(10);
      expect(mesh.stats.greedyQuadCount).toBe(6);
      expect(mesh.stats.triangleCount).toBe(12);
      expect(mesh.stats.vertexCount).toBe(24);
      expect(mesh.stats.reductionPercent).toBe(40);
    },
  );

  it('merges a solid 4x4x4 monochrome cube from 96 naive quads down to exactly 6 greedy quads (>90% reduction)', () => {
    const grid = new VoxelGrid();
    grid.fillBox({ x: 0, y: 0, z: 0 }, { x: 3, y: 3, z: 3 }, { color: '#94a3b8' });

    const mesh = buildGreedyMesh(grid);
    assertMeshIntegrity(mesh);

    expect(mesh.stats.voxelCount).toBe(64);
    expect(mesh.stats.naiveQuadCount).toBe(6 * 16); // 96 outer voxel faces
    expect(mesh.stats.greedyQuadCount).toBe(6); // 1 merged 4x4 quad per side!
    expect(mesh.stats.triangleCount).toBe(12);
    expect(mesh.stats.vertexCount).toBe(24);
    expect(mesh.stats.reductionPercent).toBeGreaterThan(90);
    expect(mesh.stats.reductionPercent).toBeCloseTo(93.8, 1);
  });

  it('prevents improper merging across different colors', () => {
    const grid = new VoxelGrid();
    grid.set(0, 0, 0, { color: '#dc2626' });
    grid.set(1, 0, 0, { color: '#2563eb' });

    const mesh = buildGreedyMesh(grid);
    assertMeshIntegrity(mesh);

    // Internal shared face is still culled (10 naive quads), but no side faces may merge
    expect(mesh.stats.naiveQuadCount).toBe(10);
    expect(mesh.stats.greedyQuadCount).toBe(10);
    expect(mesh.stats.reductionPercent).toBe(0);
  });

  it('prevents improper merging across different emissive intensities of the same color', () => {
    const grid = new VoxelGrid();
    grid.set(0, 0, 0, { color: '#fbbf24', emissive: 0 });
    grid.set(1, 0, 0, { color: '#fbbf24', emissive: 0.95 });

    const mesh = buildGreedyMesh(grid);
    assertMeshIntegrity(mesh);

    expect(mesh.stats.naiveQuadCount).toBe(10);
    expect(mesh.stats.greedyQuadCount).toBe(10);

    let nonEmissiveVerts = 0;
    let emissiveVerts = 0;
    for (let i = 0; i < mesh.stats.vertexCount; i++) {
      if (mesh.emissive[i] === 0) nonEmissiveVerts++;
      if (Math.abs(mesh.emissive[i] - 0.95) < 1e-4) emissiveVerts++;
    }
    expect(nonEmissiveVerts).toBe(20);
    expect(emissiveVerts).toBe(20);
  });

  it('does not merge alternating colors in a 4x4 checkerboard slab', () => {
    const grid = new VoxelGrid();
    for (let z = 0; z < 4; z++) {
      for (let x = 0; x < 4; x++) {
        const color = (x + z) % 2 === 0 ? '#f1f5f9' : '#1e293b';
        grid.set(x, 0, z, { color });
      }
    }

    const mesh = buildGreedyMesh(grid);
    assertMeshIntegrity(mesh);

    expect(mesh.stats.voxelCount).toBe(16);
    expect(mesh.stats.greedyQuadCount).toBe(mesh.stats.naiveQuadCount);
    expect(mesh.stats.reductionPercent).toBe(0);
  });
});

describe('buildGreedyMesh — baked 4-corner AO & diagonal flip invariance', () => {
  it('darkens vertices inside a concave 3-voxel corner to exact AO curve levels (< 1.0)', () => {
    const grid = new VoxelGrid();
    // Base floor voxel at (0, 0, 0) plus two raised walls at (0, 1, 1) and (1, 1, 0)
    // On the +Y face of (0,0,0), corner (1,1,1) has both side1 and side2 solid -> level 0 -> ao = 0.35
    grid.set(0, 0, 0, { color: '#f1f5f9' });
    grid.set(0, 1, 1, { color: '#f1f5f9' });
    grid.set(1, 1, 0, { color: '#f1f5f9' });

    const mesh = buildGreedyMesh(grid);
    assertMeshIntegrity(mesh);

    // Find the +Y face at y = 1 (top of voxel (0,0,0))
    const topQuads = findQuadsWithNormal(mesh, [0, 1, 0], 1, 1);
    expect(topQuads).toHaveLength(1);

    const base = topQuads[0] * 4;
    const aos = [mesh.ao[base], mesh.ao[base + 1], mesh.ao[base + 2], mesh.ao[base + 3]];

    // Corner 0 = unoccluded (1.0), Corner 1 & 3 = 1 side occluder (0.78), Corner 2 = 2 side occluders (0.35)
    expect(aos[0]).toBeCloseTo(1.0, 5);
    expect(aos[1]).toBeCloseTo(0.78, 5);
    expect(aos[2]).toBeCloseTo(0.35, 5);
    expect(aos[3]).toBeCloseTo(0.78, 5);
    expect(Math.min(...aos)).toBeLessThan(1.0);
  });

  it('computes AO level 1 (0.58) when one side and one corner occluder meet at a vertex', () => {
    const grid = new VoxelGrid();
    grid.set(0, 0, 0, { color: '#f1f5f9' });
    // Single side occluder (0,1,1) + diagonal corner occluder (1,1,1), no (1,1,0)
    grid.set(0, 1, 1, { color: '#f1f5f9' });
    grid.set(1, 1, 1, { color: '#f1f5f9' });

    const mesh = buildGreedyMesh(grid);
    assertMeshIntegrity(mesh);

    const topQuads = findQuadsWithNormal(mesh, [0, 1, 0], 1, 1);
    expect(topQuads).toHaveLength(1);

    const base = topQuads[0] * 4;
    const aos = [mesh.ao[base], mesh.ao[base + 1], mesh.ao[base + 2], mesh.ao[base + 3]];

    // Corner 2 has side1=1, side2=0, corner=1 -> level 1 -> 0.58
    expect(aos[0]).toBeCloseTo(1.0, 5);
    expect(aos[1]).toBeCloseTo(0.78, 5);
    expect(aos[2]).toBeCloseTo(0.58, 5);
    expect(aos[3]).toBeCloseTo(1.0, 5);
  });

  it('flips the quad diagonal symmetrically to preserve rotational AO invariance', () => {
    // Orientation A: concave corner at Corner 2 (+x, +z) -> ao0+ao2 (1.35) < ao1+ao3 (1.56) -> FLIPPED diagonal (v1-v3)
    const gridA = new VoxelGrid();
    gridA.set(0, 0, 0, { color: '#f1f5f9' });
    gridA.set(0, 1, 1, { color: '#f1f5f9' });
    gridA.set(1, 1, 0, { color: '#f1f5f9' });
    const meshA = buildGreedyMesh(gridA);
    assertMeshIntegrity(meshA);

    // Orientation B (rotated 90 deg around Y): concave corner at Corner 1 (-x, +z) -> ao0+ao2 (1.56) >= ao1+ao3 (1.35) -> STANDARD diagonal (v0-v2)
    const gridB = new VoxelGrid();
    gridB.set(0, 0, 0, { color: '#f1f5f9' });
    gridB.set(0, 1, 1, { color: '#f1f5f9' });
    gridB.set(-1, 1, 0, { color: '#f1f5f9' });
    const meshB = buildGreedyMesh(gridB);
    assertMeshIntegrity(meshB);

    const qA = findQuadsWithNormal(meshA, [0, 1, 0], 1, 1)[0];
    const qB = findQuadsWithNormal(meshB, [0, 1, 0], 1, 1)[0];

    const baseA = qA * 4;
    const baseB = qB * 4;

    const idxA = Array.from(meshA.indices.slice(qA * 6, qA * 6 + 6)).map((v) => v - baseA);
    const idxB = Array.from(meshB.indices.slice(qB * 6, qB * 6 + 6)).map((v) => v - baseB);

    // Flipped pattern: [0, 1, 3, 1, 2, 3] (shared diagonal edge is vertices 1 & 3)
    expect(idxA).toEqual([0, 1, 3, 1, 2, 3]);
    // Standard pattern: [0, 1, 2, 0, 2, 3] (shared diagonal edge is vertices 0 & 2)
    expect(idxB).toEqual([0, 1, 2, 0, 2, 3]);

    // In BOTH rotated orientations, the diagonal connects the two 0.78 vertices (never 0.35 <-> 1.0)
    const sharedEdgeA = [meshA.ao[baseA + 1], meshA.ao[baseA + 3]];
    const sharedEdgeB = [meshB.ao[baseB + 0], meshB.ao[baseB + 2]];
    expect(sharedEdgeA[0]).toBeCloseTo(0.78, 5);
    expect(sharedEdgeA[1]).toBeCloseTo(0.78, 5);
    expect(sharedEdgeB[0]).toBeCloseTo(0.78, 5);
    expect(sharedEdgeB[1]).toBeCloseTo(0.78, 5);
  });

  it('prevents merging coplanar same-color voxels when their baked AO differs', () => {
    const grid = new VoxelGrid();
    // 3-long flat floor strip of identical color at y=0
    grid.set(0, 0, 0, { color: '#94a3b8' });
    grid.set(1, 0, 0, { color: '#94a3b8' });
    grid.set(2, 0, 0, { color: '#94a3b8' });
    // Single wall block casting AO onto (0,0,0) and corner of (1,0,0) only
    grid.set(0, 1, 1, { color: '#94a3b8' });

    const mesh = buildGreedyMesh(grid);
    assertMeshIntegrity(mesh);

    // Top of the 3-voxel strip cannot merge into 1 quad because (0,0,0), (1,0,0), (2,0,0) have distinct AO keys
    const topStripQuads = findQuadsWithNormal(mesh, [0, 1, 0], 1, 1);
    expect(topStripQuads.length).toBe(3);

    // Bottom of the 3-voxel strip at y=0 has uniform AO=1.0 -> merges into 1 single quad!
    const bottomStripQuads = findQuadsWithNormal(mesh, [0, -1, 0], 1, 0);
    expect(bottomStripQuads.length).toBe(1);
  });
});

describe('buildGreedyMesh — sparse fallback & complex integrity', () => {
  it('handles sparse large-bounds volumes (>262,144 padded cells) cleanly without dense allocation', () => {
    const grid = new VoxelGrid({
      minX: -100,
      maxX: 100,
      minY: 0,
      maxY: 100,
      minZ: -100,
      maxZ: 100,
    });
    // Padded span: (80+3) * (60+3) * (80+3) = 434,007 > 262,144 -> forces sparse map lookup path
    grid.set(-40, 0, -40, { color: '#22c55e' });
    grid.set(40, 60, 40, { color: '#7c3aed', emissive: 0.5 });

    const mesh = buildGreedyMesh(grid);
    assertMeshIntegrity(mesh);

    expect(mesh.stats.voxelCount).toBe(2);
    expect(mesh.stats.naiveQuadCount).toBe(12);
    expect(mesh.stats.greedyQuadCount).toBe(12);
    expect(mesh.stats.triangleCount).toBe(24);
    expect(mesh.stats.vertexCount).toBe(48);
  });

  it('produces valid finite buffers and indices for a multi-material stepped structure', () => {
    const grid = new VoxelGrid();
    grid.fillBox({ x: -3, y: 0, z: -3 }, { x: 3, y: 0, z: 3 }, { color: '#475569' });
    grid.fillBox({ x: -2, y: 1, z: -2 }, { x: 2, y: 2, z: 2 }, { color: '#92400e' });
    grid.fillBox({ x: -1, y: 1, z: -1 }, { x: 1, y: 2, z: 1 }, null); // hollow interior
    grid.set(0, 2, 2, { color: '#fbbf24', emissive: 0.95 }); // glowing lantern window
    grid.set(0, 3, 0, { color: '#22d3ee', emissive: 0.95 });

    const mesh = buildGreedyMesh(grid);
    assertMeshIntegrity(mesh);

    expect(mesh.stats.voxelCount).toBe(grid.count());
    expect(mesh.stats.greedyQuadCount).toBeLessThan(mesh.stats.naiveQuadCount);
    expect(mesh.stats.reductionPercent).toBeGreaterThan(30);
  });
});
