import { describe, expect, it } from 'vitest';
import { exportMeshToGlb } from '../src/core/exporters/glbExporter';
import { exportMeshToObj } from '../src/core/exporters/objExporter';
import { exportMeshToPly } from '../src/core/exporters/plyExporter';
import { buildChristmasCabin } from '../src/core/generators';
import { buildGreedyMesh } from '../src/core/greedyMesher';
import {
  MAX_HISTORY_ENTRIES,
  canRedo,
  canUndo,
  createHistory,
  pushHistory,
  redoHistory,
  resetHistory,
  undoHistory,
} from '../src/core/history';
import {
  base64UrlDecode,
  base64UrlEncode,
  decodeSceneFromHash,
  deserializeScene,
  encodeSceneToHash,
  serializeScene,
  utf8Decode,
  utf8Encode,
} from '../src/core/serialization';
import type { GreedyMeshResult, VoxelScene } from '../src/core/types';
import { isValidScene, validateScene } from '../src/core/validator';
import { DEFAULT_BOUNDS, VoxelGrid } from '../src/core/voxelGrid';

function buildSampleMesh(): GreedyMeshResult {
  const grid = new VoxelGrid();
  // Base matte stone block + glowing warm lantern on top
  grid.fillBox({ x: 0, y: 0, z: 0 }, { x: 1, y: 0, z: 1 }, { color: '#94a3b8' });
  grid.set(0, 1, 0, { color: '#fbbf24', emissive: 0.95 });
  grid.set(1, 1, 1, { color: '#dc2626' });
  return buildGreedyMesh(grid);
}

function makeValidScene(overrides?: Partial<VoxelScene>): VoxelScene {
  return {
    version: 1,
    id: 'sample-scene',
    name: 'Sample Voxel Scene',
    description: 'A compact test diorama',
    bounds: { ...DEFAULT_BOUNDS },
    voxels: [
      { x: 0, y: 0, z: 0, color: '#f1f5f9' },
      { x: 1, y: 0, z: 0, color: '#fbbf24', emissive: 0.95 },
      { x: -1, y: 2, z: 3, color: '#2563eb' },
    ],
    lighting: {
      mood: 'golden',
      sunAzimuth: 120,
      sunElevation: 35,
      aoStrength: 0.8,
      shadowStrength: 0.7,
      showGrid: true,
      autoRotate: false,
    },
    ...overrides,
  };
}

function expectedSrgbToLinear(c: number): number {
  if (c <= 0.04045) return c / 12.92;
  return Math.pow((c + 0.055) / 1.055, 2.4);
}

describe('Wavefront OBJ + MTL exporter (exportMeshToObj)', () => {
  it('emits valid mtllib, v, vn, usemtl, 1-indexed f lines and matching .mtl Kd/Ke materials', () => {
    const mesh = buildSampleMesh();
    const { obj, mtl } = exportMeshToObj(mesh, 'My Model! #1');

    // Unsafe characters in model name are sanitized
    expect(obj).toContain('mtllib My_Model___1.mtl');
    expect(obj).toContain('o My_Model___1');

    const objLines = obj.trim().split('\n');
    const vLines = objLines.filter((l) => l.startsWith('v '));
    const vnLines = objLines.filter((l) => l.startsWith('vn '));
    const usemtlLines = objLines.filter((l) => l.startsWith('usemtl '));
    const fLines = objLines.filter((l) => l.startsWith('f '));

    expect(vLines).toHaveLength(mesh.stats.vertexCount);
    expect(vnLines.length).toBeGreaterThan(0);
    expect(vnLines.length).toBeLessThanOrEqual(6); // axis-aligned voxel normals deduplicated
    expect(fLines).toHaveLength(mesh.stats.triangleCount);
    expect(usemtlLines.length).toBe(3); // stone, red, emissive lantern

    // Verify every face uses valid 1-indexed v//vn tokens
    for (const face of fLines) {
      const tokens = face.slice(2).trim().split(/\s+/);
      expect(tokens).toHaveLength(3);
      for (const tok of tokens) {
        const match = /^(\d+)\/\/(\d+)$/.exec(tok);
        expect(match).not.toBeNull();
        const vIdx = Number(match![1]);
        const nIdx = Number(match![2]);
        expect(vIdx).toBeGreaterThanOrEqual(1);
        expect(vIdx).toBeLessThanOrEqual(mesh.stats.vertexCount);
        expect(nIdx).toBeGreaterThanOrEqual(1);
        expect(nIdx).toBeLessThanOrEqual(vnLines.length);
      }
    }

    // Verify matching .mtl definitions for every referenced material
    const usedMats = usemtlLines.map((l) => l.slice('usemtl '.length).trim());
    const mtlLines = mtl.trim().split('\n');
    const definedMats = mtlLines
      .filter((l) => l.startsWith('newmtl '))
      .map((l) => l.slice('newmtl '.length).trim());

    expect(definedMats).toEqual(usedMats);

    // Non-emissive materials have Ke 0.0000 0.0000 0.0000; emissive lantern has positive Ke
    expect(mtl).toContain('mat_fbbf24_e95');
    expect(mtl).toContain('Ke 0.0000 0.0000 0.0000');

    const lanternBlockStart = mtl.indexOf('newmtl mat_fbbf24_e95');
    expect(lanternBlockStart).toBeGreaterThan(-1);
    const lanternBlock = mtl.slice(lanternBlockStart, lanternBlockStart + 250);
    const kdMatch = /Kd (\d+\.\d+) (\d+\.\d+) (\d+\.\d+)/.exec(lanternBlock);
    const keMatch = /Ke (\d+\.\d+) (\d+\.\d+) (\d+\.\d+)/.exec(lanternBlock);
    expect(kdMatch).not.toBeNull();
    expect(keMatch).not.toBeNull();
    expect(Number(kdMatch![1])).toBeCloseTo(0xfb / 255, 3);
    expect(Number(keMatch![1])).toBeCloseTo((0xfb / 255) * 0.95, 3);
    expect(Number(keMatch![2])).toBeGreaterThan(0.5);
  });

  it('handles an empty mesh gracefully', () => {
    const empty = buildGreedyMesh(new VoxelGrid());
    const { obj, mtl } = exportMeshToObj(empty, 'empty');
    expect(obj).toContain('mtllib empty.mtl');
    expect(obj).toContain('# Vertices: 0, Triangles: 0');
    expect(mtl).toContain('# Materials: 0');
  });
});

describe('Stanford PLY exporter (exportMeshToPly)', () => {
  it('emits valid ASCII PLY header, exact vertex/face counts, RGB 0..255, and valid 0-indexed triangles', () => {
    const mesh = buildSampleMesh();
    const ply = exportMeshToPly(mesh);
    const lines = ply.trim().split('\n');

    expect(lines[0]).toBe('ply');
    expect(lines[1]).toBe('format ascii 1.0');
    expect(lines).toContain(`element vertex ${mesh.stats.vertexCount}`);
    expect(lines).toContain(`element face ${mesh.stats.triangleCount}`);
    expect(lines).toContain('property uchar red');
    expect(lines).toContain('property uchar green');
    expect(lines).toContain('property uchar blue');

    const headerEnd = lines.indexOf('end_header');
    expect(headerEnd).toBeGreaterThan(0);

    const body = lines.slice(headerEnd + 1);
    expect(body).toHaveLength(mesh.stats.vertexCount + mesh.stats.triangleCount);

    // Validate vertex rows: x y z nx ny nz red green blue
    for (let i = 0; i < mesh.stats.vertexCount; i++) {
      const parts = body[i].split(/\s+/);
      expect(parts).toHaveLength(9);
      for (let j = 0; j < 6; j++) {
        expect(Number.isFinite(Number(parts[j]))).toBe(true);
      }
      for (let j = 6; j < 9; j++) {
        const byte = Number(parts[j]);
        expect(Number.isInteger(byte)).toBe(true);
        expect(byte).toBeGreaterThanOrEqual(0);
        expect(byte).toBeLessThanOrEqual(255);
      }
    }

    // Validate face rows: 3 i0 i1 i2
    for (let t = 0; t < mesh.stats.triangleCount; t++) {
      const parts = body[mesh.stats.vertexCount + t].split(/\s+/);
      expect(parts).toHaveLength(4);
      expect(parts[0]).toBe('3');
      for (let k = 1; k <= 3; k++) {
        const idx = Number(parts[k]);
        expect(Number.isInteger(idx)).toBe(true);
        expect(idx).toBeGreaterThanOrEqual(0);
        expect(idx).toBeLessThan(mesh.stats.vertexCount);
      }
    }
  });

  it('handles an empty mesh with zero vertex and zero face elements', () => {
    const empty = buildGreedyMesh(new VoxelGrid());
    const ply = exportMeshToPly(empty);
    expect(ply).toContain('element vertex 0');
    expect(ply).toContain('element face 0');
    expect(ply.trim().endsWith('end_header')).toBe(true);
  });
});

describe('glTF 2.0 Binary exporter (exportMeshToGlb)', () => {
  it('writes exact GLB v2 header, 4-byte aligned JSON & BIN chunks, accessors, bounds, and linear vertex colors', () => {
    const mesh = buildSampleMesh();
    const glb = exportMeshToGlb(mesh, 'SampleCube');
    const view = new DataView(glb.buffer, glb.byteOffset, glb.byteLength);

    // 12-byte GLB header
    expect(glb.byteLength % 4).toBe(0);
    expect(view.getUint32(0, true)).toBe(0x46546c67); // "glTF"
    expect(view.getUint32(4, true)).toBe(2); // version 2
    expect(view.getUint32(8, true)).toBe(glb.byteLength);

    // Chunk 0: JSON
    const jsonChunkLen = view.getUint32(12, true);
    const jsonChunkType = view.getUint32(16, true);
    expect(jsonChunkLen % 4).toBe(0);
    expect(jsonChunkType).toBe(0x4e4f534a); // "JSON"

    const jsonBytes = glb.subarray(20, 20 + jsonChunkLen);
    const jsonText = utf8Decode(jsonBytes);
    // Any trailing padding bytes in the JSON chunk must be ASCII space (0x20)
    const trimmedLen = utf8Encode(jsonText.trimEnd()).length;
    for (let i = trimmedLen; i < jsonChunkLen; i++) {
      expect(jsonBytes[i]).toBe(0x20);
    }
    const doc = JSON.parse(jsonText) as {
      asset: { version: string; generator: string };
      scenes: Array<{ name: string; nodes: number[] }>;
      materials: Array<{ doubleSided: boolean }>;
      meshes: Array<{
        primitives: Array<{
          attributes: { POSITION: number; NORMAL: number; COLOR_0: number };
          indices: number;
          mode: number;
        }>;
      }>;
      buffers: Array<{ byteLength: number }>;
      bufferViews: Array<{ buffer: number; byteOffset: number; byteLength: number; target: number }>;
      accessors: Array<{
        bufferView: number;
        componentType: number;
        count: number;
        type: string;
        min?: number[];
        max?: number[];
      }>;
    };

    expect(doc.asset.version).toBe('2.0');
    expect(doc.scenes[0].name).toBe('SampleCube');
    expect(doc.materials[0].doubleSided).toBe(false);

    const prim = doc.meshes[0].primitives[0];
    expect(prim.mode).toBe(4); // TRIANGLES
    expect(prim.attributes).toEqual({ POSITION: 0, NORMAL: 1, COLOR_0: 2 });
    expect(prim.indices).toBe(3);

    // Exact POSITION accessor min/max bounds
    const posAcc = doc.accessors[0];
    expect(posAcc.type).toBe('VEC3');
    expect(posAcc.componentType).toBe(5126); // FLOAT
    expect(posAcc.count).toBe(mesh.stats.vertexCount);
    expect(posAcc.min).toEqual([0, 0, 0]);
    expect(posAcc.max).toEqual([2, 2, 2]);

    // NORMAL, COLOR_0, indices accessors
    expect(doc.accessors[1]).toMatchObject({ type: 'VEC3', componentType: 5126, count: mesh.stats.vertexCount });
    expect(doc.accessors[2]).toMatchObject({ type: 'VEC3', componentType: 5126, count: mesh.stats.vertexCount });
    expect(doc.accessors[3]).toMatchObject({ type: 'SCALAR', componentType: 5125, count: mesh.indices.length });

    // Chunk 1: BIN
    const binHeaderStart = 20 + jsonChunkLen;
    const binChunkLen = view.getUint32(binHeaderStart, true);
    const binChunkType = view.getUint32(binHeaderStart + 4, true);
    expect(binChunkLen % 4).toBe(0);
    expect(binChunkType).toBe(0x004e4942); // "BIN\0"
    expect(binChunkLen).toBe(doc.buffers[0].byteLength);
    expect(binHeaderStart + 8 + binChunkLen).toBe(glb.byteLength);

    // Verify actual binary payload values inside BIN chunk
    const binDataStart = binHeaderStart + 8;
    const posView = doc.bufferViews[0];
    const normView = doc.bufferViews[1];
    const colView = doc.bufferViews[2];
    const idxView = doc.bufferViews[3];

    for (let i = 0; i < mesh.positions.length; i++) {
      expect(view.getFloat32(binDataStart + posView.byteOffset + i * 4, true)).toBeCloseTo(
        mesh.positions[i],
        5,
      );
      expect(view.getFloat32(binDataStart + normView.byteOffset + i * 4, true)).toBeCloseTo(
        mesh.normals[i],
        5,
      );
      expect(view.getFloat32(binDataStart + colView.byteOffset + i * 4, true)).toBeCloseTo(
        expectedSrgbToLinear(mesh.colors[i]),
        5,
      );
    }

    for (let i = 0; i < mesh.indices.length; i++) {
      expect(view.getUint32(binDataStart + idxView.byteOffset + i * 4, true)).toBe(
        mesh.indices[i],
      );
    }
  });

  it('produces a valid single-chunk GLB for an empty mesh', () => {
    const empty = buildGreedyMesh(new VoxelGrid());
    const glb = exportMeshToGlb(empty, 'EmptyScene');
    const view = new DataView(glb.buffer, glb.byteOffset, glb.byteLength);

    expect(view.getUint32(0, true)).toBe(0x46546c67);
    expect(view.getUint32(4, true)).toBe(2);
    expect(view.getUint32(8, true)).toBe(glb.byteLength);

    const jsonLen = view.getUint32(12, true);
    expect(view.getUint32(16, true)).toBe(0x4e4f534a);
    expect(20 + jsonLen).toBe(glb.byteLength);

    const doc = JSON.parse(utf8Decode(glb.subarray(20, 20 + jsonLen))) as {
      asset: { version: string };
      scenes: Array<{ name: string }>;
    };
    expect(doc.asset.version).toBe('2.0');
    expect(doc.scenes[0].name).toBe('EmptyScene');
  });

  it('exports the full Alpine Christmas Cabin scene into a valid binary GLB', () => {
    const cabin = buildChristmasCabin();
    const mesh = buildGreedyMesh(VoxelGrid.fromScene(cabin));
    const glb = exportMeshToGlb(mesh, cabin.name);
    const view = new DataView(glb.buffer, glb.byteOffset, glb.byteLength);

    expect(view.getUint32(0, true)).toBe(0x46546c67);
    expect(view.getUint32(4, true)).toBe(2);
    expect(view.getUint32(8, true)).toBe(glb.byteLength);
    expect(glb.byteLength).toBeGreaterThan(10_000);
  });
});

describe('HistoryState (undo/redo stack, max 50)', () => {
  it('initializes with default maxEntries = 50 and no undo/redo available', () => {
    const history = createHistory('v0');
    expect(MAX_HISTORY_ENTRIES).toBe(50);
    expect(history.present).toBe('v0');
    expect(history.past).toEqual([]);
    expect(history.future).toEqual([]);
    expect(history.maxEntries).toBe(50);
    expect(canUndo(history)).toBe(false);
    expect(canRedo(history)).toBe(false);
    expect(undoHistory(history)).toBe(history);
    expect(redoHistory(history)).toBe(history);
  });

  it('pushes, undoes, redoes, and clears redo future when branching', () => {
    const h0 = createHistory(0);
    const h1 = pushHistory(h0, 1);
    const h2 = pushHistory(h1, 2);
    const h3 = pushHistory(h2, 3);

    // Immutability check
    expect(h0.past).toEqual([]);
    expect(h3.present).toBe(3);
    expect(h3.past).toEqual([0, 1, 2]);
    expect(canUndo(h3)).toBe(true);
    expect(canRedo(h3)).toBe(false);

    const u1 = undoHistory(h3);
    expect(u1.present).toBe(2);
    expect(u1.future).toEqual([3]);
    expect(canRedo(u1)).toBe(true);

    const u2 = undoHistory(u1);
    expect(u2.present).toBe(1);
    expect(u2.future).toEqual([2, 3]);

    const r1 = redoHistory(u2);
    expect(r1.present).toBe(2);
    expect(r1.past).toEqual([0, 1]);
    expect(r1.future).toEqual([3]);

    // Pushing a new state discards the redo future branch
    const branched = pushHistory(u2, 99);
    expect(branched.present).toBe(99);
    expect(branched.past).toEqual([0, 1]);
    expect(branched.future).toEqual([]);
    expect(canRedo(branched)).toBe(false);
  });

  it('caps past history at 50 entries and supports resetHistory', () => {
    let state = createHistory(0);
    for (let i = 1; i <= 75; i++) {
      state = pushHistory(state, i);
    }

    expect(state.present).toBe(75);
    expect(state.past).toHaveLength(50);
    expect(state.past[0]).toBe(25);
    expect(state.past[49]).toBe(74);

    // Undoing all 50 steps reaches state 25 and stops
    for (let i = 0; i < 50; i++) {
      state = undoHistory(state);
    }
    expect(state.present).toBe(25);
    expect(canUndo(state)).toBe(false);
    expect(state.future).toHaveLength(50);

    const fresh = resetHistory(1000, 10);
    expect(fresh.present).toBe(1000);
    expect(fresh.past).toEqual([]);
    expect(fresh.future).toEqual([]);
    expect(fresh.maxEntries).toBe(10);
  });
});

describe('Scene Validator (validateScene & isValidScene)', () => {
  it('accepts a valid VoxelScene with zero diagnostics', () => {
    const scene = makeValidScene();
    expect(validateScene(scene)).toEqual([]);
    expect(isValidScene(scene)).toBe(true);
  });

  it('rejects non-object payloads, invalid version, empty id/name, and malformed bounds', () => {
    expect(validateScene(null).some((d) => d.severity === 'error')).toBe(true);
    expect(validateScene([]).some((d) => d.severity === 'error')).toBe(true);

    const bad = {
      ...makeValidScene(),
      version: 2,
      id: '   ',
      name: '',
      bounds: { minX: 10, maxX: 5, minY: 0.5, maxY: 10, minZ: 0, maxZ: -1 },
    };
    const diags = validateScene(bad);
    const paths = diags.filter((d) => d.severity === 'error').map((d) => d.path);

    expect(isValidScene(bad)).toBe(false);
    expect(paths).toContain('version');
    expect(paths).toContain('id');
    expect(paths).toContain('name');
    expect(paths).toContain('bounds.minY');
  });

  it('rejects invalid lighting settings and invalid voxel entries', () => {
    const bad = {
      ...makeValidScene(),
      lighting: {
        mood: 'volcano',
        sunAzimuth: Number.NaN,
        sunElevation: Number.POSITIVE_INFINITY,
        aoStrength: 1.5,
        shadowStrength: -0.2,
        showGrid: 'yes',
        autoRotate: 0,
      },
      voxels: [
        { x: 1.5, y: 0, z: 0, color: '#ffffff' },
        { x: 0, y: 0, z: 0, color: 'red' },
        { x: 1, y: 0, z: 0, color: '#ffffff', emissive: 2 },
      ],
    };

    const diags = validateScene(bad);
    const errorPaths = diags.filter((d) => d.severity === 'error').map((d) => d.path);

    expect(isValidScene(bad)).toBe(false);
    expect(errorPaths).toContain('lighting.mood');
    expect(errorPaths).toContain('lighting.sunAzimuth');
    expect(errorPaths).toContain('lighting.sunElevation');
    expect(errorPaths).toContain('lighting.aoStrength');
    expect(errorPaths).toContain('lighting.shadowStrength');
    expect(errorPaths).toContain('lighting.showGrid');
    expect(errorPaths).toContain('lighting.autoRotate');
    expect(errorPaths).toContain('voxels[0]');
    expect(errorPaths).toContain('voxels[1].color');
    expect(errorPaths).toContain('voxels[2].emissive');
  });

  it('emits non-fatal warnings for empty voxels, duplicates, out-of-bounds voxels, sun angles, and huge bounds', () => {
    const emptyScene = makeValidScene({ voxels: [] });
    const emptyDiags = validateScene(emptyScene);
    expect(isValidScene(emptyScene)).toBe(true);
    expect(emptyDiags.some((d) => d.severity === 'warning' && d.path === 'voxels')).toBe(true);

    const noisyScene = makeValidScene({
      bounds: { minX: 0, maxX: 100, minY: 0, maxY: 100, minZ: 0, maxZ: 100 }, // > 262,144 cells
      lighting: {
        mood: 'daylight',
        sunAzimuth: 400,
        sunElevation: 5,
        aoStrength: 0.5,
        shadowStrength: 0.5,
        showGrid: true,
        autoRotate: false,
      },
      voxels: [
        { x: 0, y: 0, z: 0, color: '#ffffff' },
        { x: 0, y: 0, z: 0, color: '#000000' }, // duplicate
        { x: -5, y: 0, z: 0, color: '#ff0000' }, // out of bounds
      ],
    });

    const diags = validateScene(noisyScene);
    expect(isValidScene(noisyScene)).toBe(true);
    const warningMessages = diags.filter((d) => d.severity === 'warning').map((d) => d.message);
    expect(warningMessages.some((m) => m.includes('Large bounding volume'))).toBe(true);
    expect(warningMessages.some((m) => m.includes('outside scene bounds'))).toBe(true);
    expect(warningMessages.some((m) => m.includes('duplicate voxel'))).toBe(true);
    expect(warningMessages.some((m) => m.includes('sunAzimuth'))).toBe(true);
    expect(warningMessages.some((m) => m.includes('sunElevation'))).toBe(true);
  });

  it('truncates excessive per-voxel validation errors after 20 issues', () => {
    const manyBadVoxels = Array.from({ length: 25 }, (_, i) => ({
      x: i,
      y: 0,
      z: 0,
      color: 'invalid',
    }));
    const diags = validateScene(makeValidScene({ voxels: manyBadVoxels }));
    expect(diags.some((d) => d.message.includes('omitted'))).toBe(true);
  });
});

describe('JSON Serialization & Base64URL Hash Codec', () => {
  it('round-trips scenes cleanly via serializeScene and deserializeScene (pretty and compact)', () => {
    const scene = makeValidScene({
      voxels: [
        { x: 3, y: 2, z: 1, color: '#ABCDEF' },
        { x: -1, y: 0, z: 0, color: '#FBBF24', emissive: 0.95 },
      ],
    });

    const prettyJson = serializeScene(scene, true);
    const compactJson = serializeScene(scene, false);
    expect(prettyJson).toContain('\n');
    expect(compactJson).not.toContain('\n');

    const resPretty = deserializeScene(prettyJson);
    const resCompact = deserializeScene(compactJson);

    expect(resPretty.diagnostics).toEqual([]);
    expect(resPretty.scene).not.toBeNull();
    expect(resPretty.scene).toEqual(resCompact.scene);

    // Sorted by y, z, x and hex lowercased
    expect(resPretty.scene!.voxels).toEqual([
      { x: -1, y: 0, z: 0, color: '#fbbf24', emissive: 0.95 },
      { x: 3, y: 2, z: 1, color: '#abcdef' },
    ]);
  });

  it('rejects malformed JSON and schema-invalid JSON in deserializeScene', () => {
    const syntaxErr = deserializeScene('{not valid json');
    expect(syntaxErr.scene).toBeNull();
    expect(syntaxErr.diagnostics[0].severity).toBe('error');

    const schemaErr = deserializeScene(JSON.stringify({ version: 99 }));
    expect(schemaErr.scene).toBeNull();
    expect(schemaErr.diagnostics.some((d) => d.severity === 'error')).toBe(true);
  });

  it('round-trips ASCII, Latin accents, CJK, and 4-byte emoji via pure utf8 and base64url codecs', () => {
    const text = 'VoxelForge — Château 雪夜木屋 🎄🚀✨ 100% pure ES2022!';
    const bytes = utf8Encode(text);
    expect(utf8Decode(bytes)).toBe(text);

    const encoded = base64UrlEncode(bytes);
    expect(encoded).toMatch(/^[A-Za-z0-9_-]+$/);
    expect(utf8Decode(base64UrlDecode(encoded))).toBe(text);
  });

  it('round-trips Unicode scenes via encodeSceneToHash and decodeSceneFromHash (raw, #, #scene=)', () => {
    const unicodeScene = makeValidScene({
      id: 'alpine-雪夜-🎄',
      name: 'Château 雪夜木屋 🎄✨',
      description: 'Glowing lanterns 🏮 & snowy pines 🌲 in 3D voxels — café résumé!',
    });

    const hash = encodeSceneToHash(unicodeScene);
    expect(hash).toMatch(/^[A-Za-z0-9_-]+$/);

    for (const variant of [hash, `#${hash}`, `#scene=${hash}`]) {
      const decoded = decodeSceneFromHash(variant);
      expect(decoded.diagnostics).toEqual([]);
      expect(decoded.scene).not.toBeNull();
      expect(decoded.scene!.id).toBe(unicodeScene.id);
      expect(decoded.scene!.name).toBe(unicodeScene.name);
      expect(decoded.scene!.description).toBe(unicodeScene.description);
      expect(decoded.scene!.lighting).toEqual(unicodeScene.lighting);
      expect(decoded.scene!.voxels).toHaveLength(unicodeScene.voxels.length);
    }
  });

  it('safely rejects empty, corrupted, or invalid-schema hashes in decodeSceneFromHash', () => {
    const badHashes = [
      '',
      '#',
      '#scene=',
      'A', // invalid base64url length (mod 4 === 1)
      '!!!invalid$$$chars!!!',
      base64UrlEncode(new Uint8Array([0xff, 0xfe, 0xfd])), // invalid UTF-8 bytes
      base64UrlEncode(utf8Encode('{broken json')),
      base64UrlEncode(utf8Encode(JSON.stringify({ version: 1, id: '', name: '' }))),
    ];

    for (const bad of badHashes) {
      const res = decodeSceneFromHash(bad);
      expect(res.scene).toBeNull();
      expect(res.diagnostics.some((d) => d.severity === 'error')).toBe(true);
    }
  });
});
