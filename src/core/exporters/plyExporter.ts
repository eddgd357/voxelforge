import type { GreedyMeshResult } from '../types';

function clampByte(v: number): number {
  const n = Math.round(v * 255);
  return n < 0 ? 0 : n > 255 ? 255 : n;
}

function fmtFloat(v: number): string {
  if (Math.abs(v - Math.round(v)) < 1e-6) {
    return String(Math.round(v));
  }
  return v.toFixed(4);
}

/**
 * Exports a GreedyMeshResult into valid ASCII Stanford Polygon (.ply) format
 * containing per-vertex position, normal, sRGB color, and triangular faces.
 */
export function exportMeshToPly(mesh: GreedyMeshResult): string {
  const vertexCount = mesh.positions.length / 3;
  const triangleCount = mesh.indices.length / 3;

  const lines: string[] = [
    'ply',
    'format ascii 1.0',
    'comment Exported by VoxelForge Greedy Mesher',
    `element vertex ${vertexCount}`,
    'property float x',
    'property float y',
    'property float z',
    'property float nx',
    'property float ny',
    'property float nz',
    'property uchar red',
    'property uchar green',
    'property uchar blue',
    `element face ${triangleCount}`,
    'property list uchar int vertex_indices',
    'end_header',
  ];

  for (let i = 0; i < vertexCount; i++) {
    const b = i * 3;
    const x = fmtFloat(mesh.positions[b]);
    const y = fmtFloat(mesh.positions[b + 1]);
    const z = fmtFloat(mesh.positions[b + 2]);
    const nx = fmtFloat(mesh.normals[b]);
    const ny = fmtFloat(mesh.normals[b + 1]);
    const nz = fmtFloat(mesh.normals[b + 2]);
    const red = clampByte(mesh.colors[b]);
    const green = clampByte(mesh.colors[b + 1]);
    const blue = clampByte(mesh.colors[b + 2]);
    lines.push(`${x} ${y} ${z} ${nx} ${ny} ${nz} ${red} ${green} ${blue}`);
  }

  for (let t = 0; t < triangleCount; t++) {
    const ti = t * 3;
    lines.push(`3 ${mesh.indices[ti]} ${mesh.indices[ti + 1]} ${mesh.indices[ti + 2]}`);
  }

  return `${lines.join('\n')}\n`;
}
