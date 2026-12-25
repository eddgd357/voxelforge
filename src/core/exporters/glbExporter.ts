import type { GreedyMeshResult } from '../types';
import { utf8Encode } from '../serialization';

const GLB_MAGIC = 0x46546c67; // "glTF"
const GLB_VERSION = 2;
const CHUNK_TYPE_JSON = 0x4e4f534a; // "JSON"
const CHUNK_TYPE_BIN = 0x004e4942; // "BIN\0"

const TARGET_ARRAY_BUFFER = 34962;
const TARGET_ELEMENT_ARRAY_BUFFER = 34963;
const COMPONENT_FLOAT = 5126;
const COMPONENT_UNSIGNED_INT = 5125;
const MODE_TRIANGLES = 4;

/** Exact IEC 61966-2-1 sRGB to linear RGB transfer function required by glTF 2.0 COLOR_0. */
function srgbToLinear(c: number): number {
  const clamped = c < 0 ? 0 : c > 1 ? 1 : c;
  if (clamped <= 0.04045) {
    return clamped / 12.92;
  }
  return Math.pow((clamped + 0.055) / 1.055, 2.4);
}

function pad4(n: number): number {
  return (n + 3) & ~3;
}

/**
 * Exports a GreedyMeshResult into a valid glTF 2.0 binary (.glb) buffer.
 * Includes POSITION (with exact min/max), NORMAL, COLOR_0 (linear RGB VEC3),
 * INDICES (UNSIGNED_INT), and a single doubleSided=false PBR material.
 */
export function exportMeshToGlb(
  mesh: GreedyMeshResult,
  name = 'VoxelForgeModel',
): Uint8Array {
  const modelName = name.trim() || 'VoxelForgeModel';
  const vertexCount = mesh.positions.length / 3;
  const indexCount = mesh.indices.length;

  const material = {
    name: 'VoxelMaterial',
    doubleSided: false,
    pbrMetallicRoughness: {
      baseColorFactor: [1, 1, 1, 1],
      metallicFactor: 0.05,
      roughnessFactor: 0.82,
    },
  };

  if (vertexCount === 0 || indexCount === 0) {
    const emptyDoc = {
      asset: { version: '2.0', generator: 'VoxelForge 1.0' },
      scene: 0,
      scenes: [{ name: modelName, nodes: [0] }],
      nodes: [{ name: modelName }],
      materials: [material],
    };
    const jsonBytes = utf8Encode(JSON.stringify(emptyDoc));
    const jsonPaddedLen = pad4(jsonBytes.length);
    const totalLen = 12 + 8 + jsonPaddedLen;

    const out = new Uint8Array(totalLen);
    const view = new DataView(out.buffer);
    view.setUint32(0, GLB_MAGIC, true);
    view.setUint32(4, GLB_VERSION, true);
    view.setUint32(8, totalLen, true);
    view.setUint32(12, jsonPaddedLen, true);
    view.setUint32(16, CHUNK_TYPE_JSON, true);
    out.set(jsonBytes, 20);
    for (let i = jsonBytes.length; i < jsonPaddedLen; i++) {
      out[20 + i] = 0x20;
    }
    return out;
  }

  // Compute exact POSITION min/max bounds
  let minX = Infinity;
  let minY = Infinity;
  let minZ = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  let maxZ = -Infinity;

  for (let i = 0; i < vertexCount; i++) {
    const b = i * 3;
    const x = mesh.positions[b];
    const y = mesh.positions[b + 1];
    const z = mesh.positions[b + 2];
    if (x < minX) minX = x;
    if (y < minY) minY = y;
    if (z < minZ) minZ = z;
    if (x > maxX) maxX = x;
    if (y > maxY) maxY = y;
    if (z > maxZ) maxZ = z;
  }

  // Convert sRGB vertex colors to linear RGB VEC3 for glTF 2.0 COLOR_0
  const linearColors = new Float32Array(vertexCount * 3);
  for (let i = 0; i < vertexCount * 3; i++) {
    linearColors[i] = srgbToLinear(mesh.colors[i]);
  }

  // Compute 4-byte aligned bufferView byte offsets
  const posByteLen = vertexCount * 3 * 4;
  const normByteLen = vertexCount * 3 * 4;
  const colByteLen = vertexCount * 3 * 4;
  const idxByteLen = indexCount * 4;

  const posOffset = 0;
  const normOffset = posOffset + posByteLen;
  const colOffset = normOffset + normByteLen;
  const idxOffset = colOffset + colByteLen;
  const rawBinLen = idxOffset + idxByteLen;
  const binPaddedLen = pad4(rawBinLen);

  // Assemble little-endian binary payload
  const binBuffer = new ArrayBuffer(binPaddedLen);
  const binView = new DataView(binBuffer);

  let cursor = posOffset;
  for (let i = 0; i < mesh.positions.length; i++) {
    binView.setFloat32(cursor, mesh.positions[i], true);
    cursor += 4;
  }

  cursor = normOffset;
  for (let i = 0; i < mesh.normals.length; i++) {
    binView.setFloat32(cursor, mesh.normals[i], true);
    cursor += 4;
  }

  cursor = colOffset;
  for (let i = 0; i < linearColors.length; i++) {
    binView.setFloat32(cursor, linearColors[i], true);
    cursor += 4;
  }

  cursor = idxOffset;
  for (let i = 0; i < indexCount; i++) {
    binView.setUint32(cursor, mesh.indices[i], true);
    cursor += 4;
  }
  // Remaining padding bytes in binBuffer are already zero-initialized (0x00)

  const gltfDoc = {
    asset: {
      version: '2.0',
      generator: 'VoxelForge 1.0',
    },
    scene: 0,
    scenes: [
      {
        name: modelName,
        nodes: [0],
      },
    ],
    nodes: [
      {
        name: modelName,
        mesh: 0,
      },
    ],
    materials: [material],
    meshes: [
      {
        name: modelName,
        primitives: [
          {
            attributes: {
              POSITION: 0,
              NORMAL: 1,
              COLOR_0: 2,
            },
            indices: 3,
            material: 0,
            mode: MODE_TRIANGLES,
          },
        ],
      },
    ],
    buffers: [
      {
        byteLength: binPaddedLen,
      },
    ],
    bufferViews: [
      {
        buffer: 0,
        byteOffset: posOffset,
        byteLength: posByteLen,
        target: TARGET_ARRAY_BUFFER,
      },
      {
        buffer: 0,
        byteOffset: normOffset,
        byteLength: normByteLen,
        target: TARGET_ARRAY_BUFFER,
      },
      {
        buffer: 0,
        byteOffset: colOffset,
        byteLength: colByteLen,
        target: TARGET_ARRAY_BUFFER,
      },
      {
        buffer: 0,
        byteOffset: idxOffset,
        byteLength: idxByteLen,
        target: TARGET_ELEMENT_ARRAY_BUFFER,
      },
    ],
    accessors: [
      {
        bufferView: 0,
        byteOffset: 0,
        componentType: COMPONENT_FLOAT,
        count: vertexCount,
        type: 'VEC3',
        min: [minX, minY, minZ],
        max: [maxX, maxY, maxZ],
      },
      {
        bufferView: 1,
        byteOffset: 0,
        componentType: COMPONENT_FLOAT,
        count: vertexCount,
        type: 'VEC3',
      },
      {
        bufferView: 2,
        byteOffset: 0,
        componentType: COMPONENT_FLOAT,
        count: vertexCount,
        type: 'VEC3',
      },
      {
        bufferView: 3,
        byteOffset: 0,
        componentType: COMPONENT_UNSIGNED_INT,
        count: indexCount,
        type: 'SCALAR',
      },
    ],
  };

  const jsonBytes = utf8Encode(JSON.stringify(gltfDoc));
  const jsonPaddedLen = pad4(jsonBytes.length);

  const totalLen = 12 + 8 + jsonPaddedLen + 8 + binPaddedLen;
  const glb = new Uint8Array(totalLen);
  const view = new DataView(glb.buffer);

  // 12-byte GLB header
  view.setUint32(0, GLB_MAGIC, true);
  view.setUint32(4, GLB_VERSION, true);
  view.setUint32(8, totalLen, true);

  // Chunk 0: JSON (padded with 0x20 ASCII spaces)
  const jsonChunkStart = 12;
  view.setUint32(jsonChunkStart, jsonPaddedLen, true);
  view.setUint32(jsonChunkStart + 4, CHUNK_TYPE_JSON, true);
  glb.set(jsonBytes, jsonChunkStart + 8);
  for (let i = jsonBytes.length; i < jsonPaddedLen; i++) {
    glb[jsonChunkStart + 8 + i] = 0x20;
  }

  // Chunk 1: BIN (padded with 0x00 bytes)
  const binChunkStart = jsonChunkStart + 8 + jsonPaddedLen;
  view.setUint32(binChunkStart, binPaddedLen, true);
  view.setUint32(binChunkStart + 4, CHUNK_TYPE_BIN, true);
  glb.set(new Uint8Array(binBuffer), binChunkStart + 8);

  return glb;
}
