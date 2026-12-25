import type {
  LightingConfig,
  LightingMood,
  SerializedVoxel,
  ValidationDiagnostic,
  VoxelScene,
} from './types';
import { validateScene } from './validator';
import { normalizeHexColor } from './voxelGrid';

const BASE64URL_ALPHABET =
  'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';

const BASE64URL_LOOKUP: Int16Array = (() => {
  const table = new Int16Array(128).fill(-1);
  for (let i = 0; i < BASE64URL_ALPHABET.length; i++) {
    table[BASE64URL_ALPHABET.charCodeAt(i)] = i;
  }
  // Also tolerate standard base64 '+' and '/' if passed externally
  table['+'.charCodeAt(0)] = 62;
  table['/'.charCodeAt(0)] = 63;
  return table;
})();

const UTF8_ENCODER = new TextEncoder();
const UTF8_DECODER = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true });

/** UTF-8 string encoder powered by the standard WHATWG TextEncoder API. */
export function utf8Encode(text: string): Uint8Array {
  return UTF8_ENCODER.encode(text);
}

/** UTF-8 byte decoder powered by the standard WHATWG TextDecoder API (strict fatal mode). */
export function utf8Decode(bytes: Uint8Array): string {
  return UTF8_DECODER.decode(bytes);
}

export function base64UrlEncode(bytes: Uint8Array): string {
  const parts: string[] = [];
  const len = bytes.length;

  for (let i = 0; i < len; i += 3) {
    const b0 = bytes[i];
    const has1 = i + 1 < len;
    const has2 = i + 2 < len;
    const b1 = has1 ? bytes[i + 1] : 0;
    const b2 = has2 ? bytes[i + 2] : 0;

    const triplet = (b0 << 16) | (b1 << 8) | b2;
    parts.push(BASE64URL_ALPHABET[(triplet >> 18) & 63]);
    parts.push(BASE64URL_ALPHABET[(triplet >> 12) & 63]);
    if (has1) {
      parts.push(BASE64URL_ALPHABET[(triplet >> 6) & 63]);
    }
    if (has2) {
      parts.push(BASE64URL_ALPHABET[triplet & 63]);
    }
  }

  return parts.join('');
}

export function base64UrlDecode(encoded: string): Uint8Array {
  const clean = encoded.trim().replace(/=+$/, '');
  if (clean.length === 0) {
    return new Uint8Array(0);
  }
  const mod = clean.length % 4;
  if (mod === 1) {
    throw new Error('Invalid base64url length.');
  }

  const outLen = Math.floor((clean.length * 3) / 4);
  const out = new Uint8Array(outLen);
  let outIdx = 0;

  for (let i = 0; i < clean.length; i += 4) {
    const c0 = clean.charCodeAt(i);
    const c1 = clean.charCodeAt(i + 1);
    const has2 = i + 2 < clean.length;
    const has3 = i + 3 < clean.length;
    const c2 = has2 ? clean.charCodeAt(i + 2) : 0;
    const c3 = has3 ? clean.charCodeAt(i + 3) : 0;

    const v0 = c0 < 128 ? BASE64URL_LOOKUP[c0] : -1;
    const v1 = c1 < 128 ? BASE64URL_LOOKUP[c1] : -1;
    const v2 = has2 ? (c2 < 128 ? BASE64URL_LOOKUP[c2] : -1) : 0;
    const v3 = has3 ? (c3 < 128 ? BASE64URL_LOOKUP[c3] : -1) : 0;

    if (v0 < 0 || v1 < 0 || v2 < 0 || v3 < 0) {
      throw new Error('Invalid character in base64url input.');
    }

    const triplet = (v0 << 18) | (v1 << 12) | (v2 << 6) | v3;
    out[outIdx++] = (triplet >> 16) & 0xff;
    if (has2 && outIdx < outLen) {
      out[outIdx++] = (triplet >> 8) & 0xff;
    }
    if (has3 && outIdx < outLen) {
      out[outIdx++] = triplet & 0xff;
    }
  }

  return out;
}

function normalizeScene(scene: VoxelScene): VoxelScene {
  const voxels: SerializedVoxel[] = scene.voxels.map((v) => {
    const out: SerializedVoxel = {
      x: Math.trunc(v.x),
      y: Math.trunc(v.y),
      z: Math.trunc(v.z),
      color: normalizeHexColor(v.color),
    };
    if (typeof v.emissive === 'number' && v.emissive > 0) {
      out.emissive = Number(Math.min(1, Math.max(0, v.emissive)).toFixed(3));
    }
    return out;
  });

  voxels.sort((a, b) => a.y - b.y || a.z - b.z || a.x - b.x);

  const result: VoxelScene = {
    version: 1,
    id: scene.id.trim(),
    name: scene.name.trim(),
    bounds: {
      minX: Math.trunc(scene.bounds.minX),
      maxX: Math.trunc(scene.bounds.maxX),
      minY: Math.trunc(scene.bounds.minY),
      maxY: Math.trunc(scene.bounds.maxY),
      minZ: Math.trunc(scene.bounds.minZ),
      maxZ: Math.trunc(scene.bounds.maxZ),
    },
    voxels,
    lighting: { ...scene.lighting },
  };

  if (scene.description !== undefined && scene.description.length > 0) {
    result.description = scene.description;
  }

  return result;
}

export function serializeScene(scene: VoxelScene, pretty = true): string {
  const normalized = normalizeScene(scene);
  return pretty ? JSON.stringify(normalized, null, 2) : JSON.stringify(normalized);
}

export interface DeserializeResult {
  scene: VoxelScene | null;
  diagnostics: ValidationDiagnostic[];
}

export function deserializeScene(json: string): DeserializeResult {
  let parsed: unknown;
  try {
    parsed = JSON.parse(json);
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Invalid JSON syntax.';
    return {
      scene: null,
      diagnostics: [{ severity: 'error', message: `Failed to parse scene JSON: ${msg}`, path: '$' }],
    };
  }

  const diagnostics = validateScene(parsed);
  const hasError = diagnostics.some((d) => d.severity === 'error');
  if (hasError) {
    return { scene: null, diagnostics };
  }

  return {
    scene: normalizeScene(parsed as VoxelScene),
    diagnostics,
  };
}

interface CompactSceneWire {
  v: 1;
  id: string;
  n: string;
  d?: string;
  b: [number, number, number, number, number, number];
  l: [LightingMood, number, number, number, number, number, number];
  p: Array<[string] | [string, number]>;
  vx: number[];
}

function packCompactScene(scene: VoxelScene): CompactSceneWire {
  const norm = normalizeScene(scene);
  const paletteIndex = new Map<string, number>();
  const palette: Array<[string] | [string, number]> = [];
  const vx: number[] = new Array(norm.voxels.length * 4);

  for (let i = 0; i < norm.voxels.length; i++) {
    const v = norm.voxels[i];
    const em = v.emissive ?? 0;
    const pKey = `${v.color}|${em}`;
    let pIdx = paletteIndex.get(pKey);
    if (pIdx === undefined) {
      pIdx = palette.length;
      paletteIndex.set(pKey, pIdx);
      palette.push(em > 0 ? [v.color, em] : [v.color]);
    }
    const base = i * 4;
    vx[base] = v.x;
    vx[base + 1] = v.y;
    vx[base + 2] = v.z;
    vx[base + 3] = pIdx;
  }

  const wire: CompactSceneWire = {
    v: 1,
    id: norm.id,
    n: norm.name,
    b: [
      norm.bounds.minX,
      norm.bounds.maxX,
      norm.bounds.minY,
      norm.bounds.maxY,
      norm.bounds.minZ,
      norm.bounds.maxZ,
    ],
    l: [
      norm.lighting.mood,
      norm.lighting.sunAzimuth,
      norm.lighting.sunElevation,
      norm.lighting.aoStrength,
      norm.lighting.shadowStrength,
      norm.lighting.showGrid ? 1 : 0,
      norm.lighting.autoRotate ? 1 : 0,
    ],
    p: palette,
    vx,
  };

  if (norm.description) {
    wire.d = norm.description;
  }

  return wire;
}

function isCompactWire(obj: unknown): obj is CompactSceneWire {
  if (typeof obj !== 'object' || obj === null) return false;
  const r = obj as Record<string, unknown>;
  return (
    r.v === 1 &&
    typeof r.id === 'string' &&
    typeof r.n === 'string' &&
    Array.isArray(r.b) &&
    r.b.length === 6 &&
    Array.isArray(r.l) &&
    r.l.length === 7 &&
    Array.isArray(r.p) &&
    Array.isArray(r.vx)
  );
}

function unpackCompactScene(wire: CompactSceneWire): unknown {
  const lighting: LightingConfig = {
    mood: wire.l[0],
    sunAzimuth: wire.l[1],
    sunElevation: wire.l[2],
    aoStrength: wire.l[3],
    shadowStrength: wire.l[4],
    showGrid: Boolean(wire.l[5]),
    autoRotate: Boolean(wire.l[6]),
  };

  const voxels: SerializedVoxel[] = [];
  for (let i = 0; i + 3 < wire.vx.length; i += 4) {
    const pIdx = wire.vx[i + 3];
    const pal = wire.p[pIdx];
    if (!pal) continue;
    const v: SerializedVoxel = {
      x: wire.vx[i],
      y: wire.vx[i + 1],
      z: wire.vx[i + 2],
      color: pal[0],
    };
    if (pal.length > 1 && typeof pal[1] === 'number' && pal[1] > 0) {
      v.emissive = pal[1];
    }
    voxels.push(v);
  }

  return {
    version: 1,
    id: wire.id,
    name: wire.n,
    description: wire.d,
    bounds: {
      minX: wire.b[0],
      maxX: wire.b[1],
      minY: wire.b[2],
      maxY: wire.b[3],
      minZ: wire.b[4],
      maxZ: wire.b[5],
    },
    voxels,
    lighting,
  };
}

/**
 * Encodes a VoxelScene into a compact UTF-8 base64url string suitable for URL hash sharing.
 */
export function encodeSceneToHash(scene: VoxelScene): string {
  const compact = packCompactScene(scene);
  const json = JSON.stringify(compact);
  return base64UrlEncode(utf8Encode(json));
}

/**
 * Decodes a VoxelScene from a URL hash string (accepts raw base64url, "#<hash>", or "#scene=<hash>").
 */
export function decodeSceneFromHash(hash: string): DeserializeResult {
  try {
    let token = hash.trim();
    if (token.startsWith('#')) {
      token = token.slice(1);
    }
    if (token.startsWith('scene=')) {
      token = token.slice('scene='.length);
    }
    if (!token) {
      return {
        scene: null,
        diagnostics: [{ severity: 'error', message: 'Scene hash is empty.', path: '$' }],
      };
    }

    const bytes = base64UrlDecode(token);
    const json = utf8Decode(bytes);
    const parsed: unknown = JSON.parse(json);
    const candidate = isCompactWire(parsed) ? unpackCompactScene(parsed) : parsed;

    const diagnostics = validateScene(candidate);
    if (diagnostics.some((d) => d.severity === 'error')) {
      return { scene: null, diagnostics };
    }

    return {
      scene: normalizeScene(candidate as VoxelScene),
      diagnostics,
    };
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Malformed hash payload.';
    return {
      scene: null,
      diagnostics: [{ severity: 'error', message: `Failed to decode scene hash: ${msg}`, path: '$' }],
    };
  }
}
