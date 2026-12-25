import type { GreedyMeshResult } from '../types';

interface MaterialDef {
  name: string;
  r: number;
  g: number;
  b: number;
  emissive: number;
}

function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function toHexByte(v: number): string {
  return Math.round(clamp01(v) * 255)
    .toString(16)
    .padStart(2, '0');
}

function fmtFloat(v: number): string {
  if (Math.abs(v - Math.round(v)) < 1e-6) {
    return String(Math.round(v));
  }
  return v.toFixed(4);
}

/**
 * Exports a GreedyMeshResult into valid Wavefront .obj and .mtl text files,
 * grouped cleanly by voxel color + emissive material.
 */
export function exportMeshToObj(
  mesh: GreedyMeshResult,
  name = 'voxelforge_model',
): { obj: string; mtl: string } {
  const safeName = name.replace(/[^a-zA-Z0-9_-]/g, '_') || 'voxelforge_model';
  const vertexCount = mesh.positions.length / 3;
  const triangleCount = mesh.indices.length / 3;

  const objLines: string[] = [
    '# VoxelForge Wavefront OBJ Export',
    `# Vertices: ${vertexCount}, Triangles: ${triangleCount}`,
    `mtllib ${safeName}.mtl`,
    `o ${safeName}`,
  ];

  // Emit vertex positions
  for (let i = 0; i < vertexCount; i++) {
    const base = i * 3;
    objLines.push(
      `v ${fmtFloat(mesh.positions[base])} ${fmtFloat(mesh.positions[base + 1])} ${fmtFloat(mesh.positions[base + 2])}`,
    );
  }

  // Deduplicate normals (typically at most 6 axis normals for voxel meshes)
  const normalMap = new Map<string, number>();
  const vertexNormalIndex = new Uint32Array(vertexCount);
  let normalCounter = 0;

  for (let i = 0; i < vertexCount; i++) {
    const base = i * 3;
    const nx = mesh.normals[base];
    const ny = mesh.normals[base + 1];
    const nz = mesh.normals[base + 2];
    const key = `${fmtFloat(nx)} ${fmtFloat(ny)} ${fmtFloat(nz)}`;
    let nIdx = normalMap.get(key);
    if (nIdx === undefined) {
      normalCounter++;
      nIdx = normalCounter;
      normalMap.set(key, nIdx);
      objLines.push(`vn ${key}`);
    }
    vertexNormalIndex[i] = nIdx;
  }

  // Group triangles by material (color + emissive)
  const materials = new Map<string, MaterialDef>();
  const facesByMaterial = new Map<string, string[]>();

  for (let t = 0; t < triangleCount; t++) {
    const ti = t * 3;
    const i0 = mesh.indices[ti];
    const i1 = mesh.indices[ti + 1];
    const i2 = mesh.indices[ti + 2];

    const cBase = i0 * 3;
    const r = clamp01(mesh.colors[cBase]);
    const g = clamp01(mesh.colors[cBase + 1]);
    const b = clamp01(mesh.colors[cBase + 2]);
    const em = clamp01(mesh.emissive[i0] ?? 0);
    const emPct = Math.round(em * 100);

    const matName =
      emPct > 0
        ? `mat_${toHexByte(r)}${toHexByte(g)}${toHexByte(b)}_e${emPct}`
        : `mat_${toHexByte(r)}${toHexByte(g)}${toHexByte(b)}`;

    if (!materials.has(matName)) {
      materials.set(matName, { name: matName, r, g, b, emissive: em });
      facesByMaterial.set(matName, []);
    }

    const v0 = i0 + 1;
    const v1 = i1 + 1;
    const v2 = i2 + 1;
    const n0 = vertexNormalIndex[i0];
    const n1 = vertexNormalIndex[i1];
    const n2 = vertexNormalIndex[i2];

    facesByMaterial.get(matName)!.push(`f ${v0}//${n0} ${v1}//${n1} ${v2}//${n2}`);
  }

  // Emit grouped faces sorted by material name for deterministic output
  const sortedMatNames = Array.from(materials.keys()).sort();
  for (const matName of sortedMatNames) {
    objLines.push(`usemtl ${matName}`);
    const faces = facesByMaterial.get(matName)!;
    for (let i = 0; i < faces.length; i++) {
      objLines.push(faces[i]);
    }
  }

  // Build accompanying MTL file
  const mtlLines: string[] = [
    '# VoxelForge Material Library',
    `# Materials: ${sortedMatNames.length}`,
  ];

  for (const matName of sortedMatNames) {
    const m = materials.get(matName)!;
    mtlLines.push('');
    mtlLines.push(`newmtl ${m.name}`);
    mtlLines.push('Ka 0.0600 0.0600 0.0600');
    mtlLines.push(`Kd ${m.r.toFixed(4)} ${m.g.toFixed(4)} ${m.b.toFixed(4)}`);
    if (m.emissive > 0) {
      mtlLines.push(
        `Ke ${(m.r * m.emissive).toFixed(4)} ${(m.g * m.emissive).toFixed(4)} ${(m.b * m.emissive).toFixed(4)}`,
      );
    } else {
      mtlLines.push('Ke 0.0000 0.0000 0.0000');
    }
    mtlLines.push('Ks 0.0500 0.0500 0.0500');
    mtlLines.push('Ns 24.0000');
    mtlLines.push('d 1.0000');
    mtlLines.push('illum 2');
  }

  return {
    obj: `${objLines.join('\n')}\n`,
    mtl: `${mtlLines.join('\n')}\n`,
  };
}
