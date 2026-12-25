import type { GreedyMeshResult, VoxelData } from './types';
import type { VoxelGrid } from './voxelGrid';

const AO_CURVE: readonly [number, number, number, number] = [0.35, 0.58, 0.78, 1.0];

interface FaceSpec {
  readonly axis: 0 | 1 | 2;
  readonly dir: 1 | -1;
  readonly uAxis: 0 | 1 | 2;
  readonly vAxis: 0 | 1 | 2;
  readonly normal: readonly [number, number, number];
}

/**
 * All 6 face directions with (uAxis, vAxis) chosen such that e_u x e_v === normal.
 * This guarantees outward-facing counter-clockwise triangle winding on every face.
 */
const FACE_SPECS: readonly FaceSpec[] = [
  { axis: 0, dir: 1, uAxis: 1, vAxis: 2, normal: [1, 0, 0] },   // +X
  { axis: 0, dir: -1, uAxis: 2, vAxis: 1, normal: [-1, 0, 0] }, // -X
  { axis: 1, dir: 1, uAxis: 2, vAxis: 0, normal: [0, 1, 0] },   // +Y
  { axis: 1, dir: -1, uAxis: 0, vAxis: 2, normal: [0, -1, 0] }, // -Y
  { axis: 2, dir: 1, uAxis: 0, vAxis: 1, normal: [0, 0, 1] },   // +Z
  { axis: 2, dir: -1, uAxis: 1, vAxis: 0, normal: [0, 0, -1] }, // -Z
];

interface MaskCell {
  key: string;
  r: number;
  g: number;
  b: number;
  emissive: number;
  ao0: number;
  ao1: number;
  ao2: number;
  ao3: number;
}

function nowMs(): number {
  const perf = (globalThis as { performance?: { now?: () => number } }).performance;
  return perf?.now ? perf.now() : Date.now();
}

function parseHexToRgb(hex: string): [number, number, number] {
  const clean = hex.startsWith('#') ? hex.slice(1) : hex;
  if (clean.length === 6) {
    const num = parseInt(clean, 16);
    if (!Number.isNaN(num)) {
      return [
        ((num >> 16) & 255) / 255,
        ((num >> 8) & 255) / 255,
        (num & 255) / 255,
      ];
    }
  }
  return [0.945, 0.961, 0.976];
}

function computeCornerAoLevel(side1: number, side2: number, corner: number): 0 | 1 | 2 | 3 {
  if (side1 && side2) {
    return 0;
  }
  return (3 - (side1 + side2 + corner)) as 0 | 1 | 2 | 3;
}

/**
 * Builds an indexed, baked-AO triangle mesh from a VoxelGrid using Greedy Meshing
 * across all 6 face directions (+X, -X, +Y, -Y, +Z, -Z).
 */
export function buildGreedyMesh(grid: VoxelGrid): GreedyMeshResult {
  const t0 = nowMs();
  const voxelCount = grid.count();

  if (voxelCount === 0) {
    return {
      positions: new Float32Array(0),
      normals: new Float32Array(0),
      colors: new Float32Array(0),
      ao: new Float32Array(0),
      emissive: new Float32Array(0),
      indices: new Uint32Array(0),
      stats: {
        voxelCount: 0,
        naiveQuadCount: 0,
        greedyQuadCount: 0,
        triangleCount: 0,
        vertexCount: 0,
        reductionPercent: 0,
        buildTimeMs: Number((nowMs() - t0).toFixed(2)),
      },
    };
  }

  // Compute tight occupied bounding box so slicing only touches active regions
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  let minZ = Infinity;
  let maxZ = -Infinity;

  for (const entry of grid.rawValues()) {
    if (entry.x < minX) minX = entry.x;
    if (entry.x > maxX) maxX = entry.x;
    if (entry.y < minY) minY = entry.y;
    if (entry.y > maxY) maxY = entry.y;
    if (entry.z < minZ) minZ = entry.z;
    if (entry.z > maxZ) maxZ = entry.z;
  }

  const mins: readonly [number, number, number] = [minX, minY, minZ];
  const maxs: readonly [number, number, number] = [maxX, maxY, maxZ];

  // Build padded dense volume for O(1) neighbor & AO lookups when volume is compact
  const padMinX = minX - 1;
  const padMinY = minY - 1;
  const padMinZ = minZ - 1;
  const sx = maxX - minX + 3;
  const sy = maxY - minY + 3;
  const sz = maxZ - minZ + 3;
  const totalDense = sx * sy * sz;
  const useDense = totalDense <= 262_144;

  let denseOcc: Uint8Array | null = null;
  let denseData: Array<VoxelData | null> | null = null;
  const strideY = sx * sz;
  const strideZ = sx;

  if (useDense) {
    denseOcc = new Uint8Array(totalDense);
    denseData = new Array<VoxelData | null>(totalDense).fill(null);
    for (const entry of grid.rawValues()) {
      const idx =
        (entry.y - padMinY) * strideY +
        (entry.z - padMinZ) * strideZ +
        (entry.x - padMinX);
      denseOcc[idx] = 1;
      denseData[idx] = entry.data;
    }
  }

  const hasSolid = (x: number, y: number, z: number): number => {
    if (denseOcc !== null) {
      const lx = x - padMinX;
      const ly = y - padMinY;
      const lz = z - padMinZ;
      if (lx < 0 || lx >= sx || ly < 0 || ly >= sy || lz < 0 || lz >= sz) {
        return 0;
      }
      return denseOcc[ly * strideY + lz * strideZ + lx];
    }
    return grid.has(x, y, z) ? 1 : 0;
  };

  const getVoxel = (x: number, y: number, z: number): VoxelData | null => {
    if (denseData !== null) {
      const lx = x - padMinX;
      const ly = y - padMinY;
      const lz = z - padMinZ;
      if (lx < 0 || lx >= sx || ly < 0 || ly >= sy || lz < 0 || lz >= sz) {
        return null;
      }
      return denseData[ly * strideY + lz * strideZ + lx];
    }
    return grid.get(x, y, z) ?? null;
  };

  // Cache hex-to-rgb conversions
  const rgbCache = new Map<string, [number, number, number]>();
  const getRgb = (hex: string): [number, number, number] => {
    let rgb = rgbCache.get(hex);
    if (!rgb) {
      rgb = parseHexToRgb(hex);
      rgbCache.set(hex, rgb);
    }
    return rgb;
  };

  const posOut: number[] = [];
  const normOut: number[] = [];
  const colOut: number[] = [];
  const aoOut: number[] = [];
  const emOut: number[] = [];
  const idxOut: number[] = [];

  let naiveQuadCount = 0;
  let greedyQuadCount = 0;

  const coord: [number, number, number] = [0, 0, 0];
  const nCoord: [number, number, number] = [0, 0, 0];
  const s1Coord: [number, number, number] = [0, 0, 0];
  const s2Coord: [number, number, number] = [0, 0, 0];
  const cCoord: [number, number, number] = [0, 0, 0];
  const p0: [number, number, number] = [0, 0, 0];
  const p1: [number, number, number] = [0, 0, 0];
  const p2: [number, number, number] = [0, 0, 0];
  const p3: [number, number, number] = [0, 0, 0];

  for (let f = 0; f < FACE_SPECS.length; f++) {
    const { axis, dir, uAxis, vAxis, normal } = FACE_SPECS[f];
    const dMin = mins[axis];
    const dMax = maxs[axis];
    const uMin = mins[uAxis];
    const uMax = maxs[uAxis];
    const vMin = mins[vAxis];
    const vMax = maxs[vAxis];
    const uSize = uMax - uMin + 1;
    const vSize = vMax - vMin + 1;
    const mask: Array<MaskCell | null> = new Array<MaskCell | null>(uSize * vSize);

    for (let d = dMin; d <= dMax; d++) {
      mask.fill(null);
      let sliceHasFaces = false;
      const neighborD = d + dir;

      for (let vIdx = 0; vIdx < vSize; vIdx++) {
        const v = vMin + vIdx;
        const rowOffset = vIdx * uSize;

        for (let uIdx = 0; uIdx < uSize; uIdx++) {
          const u = uMin + uIdx;

          coord[axis] = d;
          coord[uAxis] = u;
          coord[vAxis] = v;

          const vox = getVoxel(coord[0], coord[1], coord[2]);
          if (vox === null) continue;

          // Cull hidden internal face if neighbor along face normal is occupied
          nCoord[axis] = neighborD;
          nCoord[uAxis] = u;
          nCoord[vAxis] = v;
          if (hasSolid(nCoord[0], nCoord[1], nCoord[2])) continue;

          naiveQuadCount++;
          sliceHasFaces = true;

          // Compute 4-corner baked Ambient Occlusion in the empty neighbor slice
          // Corner 0: (-u, -v), Corner 1: (+u, -v), Corner 2: (+u, +v), Corner 3: (-u, +v)
          s1Coord[axis] = neighborD;
          s2Coord[axis] = neighborD;
          cCoord[axis] = neighborD;

          // Corner 0: du = -1, dv = -1
          s1Coord[uAxis] = u - 1;
          s1Coord[vAxis] = v;
          s2Coord[uAxis] = u;
          s2Coord[vAxis] = v - 1;
          cCoord[uAxis] = u - 1;
          cCoord[vAxis] = v - 1;
          const lv0 = computeCornerAoLevel(
            hasSolid(s1Coord[0], s1Coord[1], s1Coord[2]),
            hasSolid(s2Coord[0], s2Coord[1], s2Coord[2]),
            hasSolid(cCoord[0], cCoord[1], cCoord[2]),
          );

          // Corner 1: du = +1, dv = -1
          s1Coord[uAxis] = u + 1;
          s1Coord[vAxis] = v;
          s2Coord[uAxis] = u;
          s2Coord[vAxis] = v - 1;
          cCoord[uAxis] = u + 1;
          cCoord[vAxis] = v - 1;
          const lv1 = computeCornerAoLevel(
            hasSolid(s1Coord[0], s1Coord[1], s1Coord[2]),
            hasSolid(s2Coord[0], s2Coord[1], s2Coord[2]),
            hasSolid(cCoord[0], cCoord[1], cCoord[2]),
          );

          // Corner 2: du = +1, dv = +1
          s1Coord[uAxis] = u + 1;
          s1Coord[vAxis] = v;
          s2Coord[uAxis] = u;
          s2Coord[vAxis] = v + 1;
          cCoord[uAxis] = u + 1;
          cCoord[vAxis] = v + 1;
          const lv2 = computeCornerAoLevel(
            hasSolid(s1Coord[0], s1Coord[1], s1Coord[2]),
            hasSolid(s2Coord[0], s2Coord[1], s2Coord[2]),
            hasSolid(cCoord[0], cCoord[1], cCoord[2]),
          );

          // Corner 3: du = -1, dv = +1
          s1Coord[uAxis] = u - 1;
          s1Coord[vAxis] = v;
          s2Coord[uAxis] = u;
          s2Coord[vAxis] = v + 1;
          cCoord[uAxis] = u - 1;
          cCoord[vAxis] = v + 1;
          const lv3 = computeCornerAoLevel(
            hasSolid(s1Coord[0], s1Coord[1], s1Coord[2]),
            hasSolid(s2Coord[0], s2Coord[1], s2Coord[2]),
            hasSolid(cCoord[0], cCoord[1], cCoord[2]),
          );

          const em = vox.emissive ?? 0;
          const emQuant = Math.round(em * 1000);
          const aoPacked = lv0 | (lv1 << 2) | (lv2 << 4) | (lv3 << 6);
          const [r, g, b] = getRgb(vox.color);

          mask[rowOffset + uIdx] = {
            key: `${vox.color}|${emQuant}|${aoPacked}`,
            r,
            g,
            b,
            emissive: em,
            ao0: AO_CURVE[lv0],
            ao1: AO_CURVE[lv1],
            ao2: AO_CURVE[lv2],
            ao3: AO_CURVE[lv3],
          };
        }
      }

      if (!sliceHasFaces) continue;

      const planePos = dir > 0 ? d + 1 : d;

      // Greedy rectangle merging across the 2D slice
      for (let vIdx = 0; vIdx < vSize; vIdx++) {
        for (let uIdx = 0; uIdx < uSize; ) {
          const cell = mask[vIdx * uSize + uIdx];
          if (cell === null) {
            uIdx++;
            continue;
          }

          // Expand width along u
          let w = 1;
          while (uIdx + w < uSize) {
            const next = mask[vIdx * uSize + uIdx + w];
            if (next === null || next.key !== cell.key) break;
            w++;
          }

          // Expand height along v while entire span of width w matches
          let h = 1;
          outerHeight: while (vIdx + h < vSize) {
            const nextRow = (vIdx + h) * uSize;
            for (let k = 0; k < w; k++) {
              const next = mask[nextRow + uIdx + k];
              if (next === null || next.key !== cell.key) {
                break outerHeight;
              }
            }
            h++;
          }

          // Clear merged cells in the mask
          for (let dv = 0; dv < h; dv++) {
            const clearRow = (vIdx + dv) * uSize + uIdx;
            for (let du = 0; du < w; du++) {
              mask[clearRow + du] = null;
            }
          }

          // Emit 1 merged quad (4 vertices, 2 triangles)
          const u0 = uMin + uIdx;
          const v0 = vMin + vIdx;

          p0[axis] = planePos;
          p0[uAxis] = u0;
          p0[vAxis] = v0;

          p1[axis] = planePos;
          p1[uAxis] = u0 + w;
          p1[vAxis] = v0;

          p2[axis] = planePos;
          p2[uAxis] = u0 + w;
          p2[vAxis] = v0 + h;

          p3[axis] = planePos;
          p3[uAxis] = u0;
          p3[vAxis] = v0 + h;

          const baseVertex = greedyQuadCount * 4;
          greedyQuadCount++;

          posOut.push(
            p0[0], p0[1], p0[2],
            p1[0], p1[1], p1[2],
            p2[0], p2[1], p2[2],
            p3[0], p3[1], p3[2],
          );

          normOut.push(
            normal[0], normal[1], normal[2],
            normal[0], normal[1], normal[2],
            normal[0], normal[1], normal[2],
            normal[0], normal[1], normal[2],
          );

          colOut.push(
            cell.r, cell.g, cell.b,
            cell.r, cell.g, cell.b,
            cell.r, cell.g, cell.b,
            cell.r, cell.g, cell.b,
          );

          aoOut.push(cell.ao0, cell.ao1, cell.ao2, cell.ao3);
          emOut.push(cell.emissive, cell.emissive, cell.emissive, cell.emissive);

          // Flip quad diagonal when ao0 + ao2 < ao1 + ao3 to eliminate AO anisotropy artifacts
          if (cell.ao0 + cell.ao2 < cell.ao1 + cell.ao3) {
            idxOut.push(
              baseVertex, baseVertex + 1, baseVertex + 3,
              baseVertex + 1, baseVertex + 2, baseVertex + 3,
            );
          } else {
            idxOut.push(
              baseVertex, baseVertex + 1, baseVertex + 2,
              baseVertex, baseVertex + 2, baseVertex + 3,
            );
          }

          uIdx += w;
        }
      }
    }
  }

  const triangleCount = greedyQuadCount * 2;
  const vertexCount = greedyQuadCount * 4;
  const reductionPercent =
    naiveQuadCount > 0
      ? Number((((naiveQuadCount - greedyQuadCount) / naiveQuadCount) * 100).toFixed(1))
      : 0;

  return {
    positions: new Float32Array(posOut),
    normals: new Float32Array(normOut),
    colors: new Float32Array(colOut),
    ao: new Float32Array(aoOut),
    emissive: new Float32Array(emOut),
    indices: new Uint32Array(idxOut),
    stats: {
      voxelCount,
      naiveQuadCount,
      greedyQuadCount,
      triangleCount,
      vertexCount,
      reductionPercent,
      buildTimeMs: Number((nowMs() - t0).toFixed(2)),
    },
  };
}
