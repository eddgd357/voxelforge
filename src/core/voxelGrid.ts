import type {
  MirrorAxes,
  RaycastHit,
  SerializedVoxel,
  Vec3,
  VoxelData,
  VoxelScene,
} from './types';

export interface VoxelBounds {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  minZ: number;
  maxZ: number;
}

export interface VoxelEntry {
  x: number;
  y: number;
  z: number;
  data: VoxelData;
}

export const DEFAULT_BOUNDS: VoxelBounds = {
  minX: -16,
  maxX: 15,
  minY: 0,
  maxY: 31,
  minZ: -16,
  maxZ: 15,
};

export function voxelKey(x: number, y: number, z: number): string {
  return `${x},${y},${z}`;
}

export function normalizeHexColor(color: string): string {
  const trimmed = color.trim();
  if (/^#[0-9a-fA-F]{6}$/.test(trimmed)) {
    return trimmed.toLowerCase();
  }
  if (/^#[0-9a-fA-F]{3}$/.test(trimmed)) {
    const r = trimmed[1];
    const g = trimmed[2];
    const b = trimmed[3];
    return `#${r}${r}${g}${g}${b}${b}`.toLowerCase();
  }
  return '#f1f5f9';
}

function normalizeVoxelData(data: VoxelData): VoxelData {
  const color = normalizeHexColor(data.color);
  const rawEmissive = data.emissive;
  if (typeof rawEmissive === 'number' && Number.isFinite(rawEmissive) && rawEmissive > 0) {
    const emissive = Math.min(1, Math.max(0, rawEmissive));
    return { color, emissive };
  }
  return { color };
}

function voxelDataEquals(a: VoxelData, b: VoxelData): boolean {
  const ae = a.emissive ?? 0;
  const be = b.emissive ?? 0;
  return a.color === b.color && Math.abs(ae - be) < 1e-4;
}

export class VoxelGrid {
  readonly bounds: VoxelBounds;
  private readonly voxels: Map<string, VoxelEntry>;

  constructor(bounds: VoxelBounds = DEFAULT_BOUNDS) {
    this.bounds = {
      minX: Math.trunc(bounds.minX),
      maxX: Math.trunc(bounds.maxX),
      minY: Math.trunc(bounds.minY),
      maxY: Math.trunc(bounds.maxY),
      minZ: Math.trunc(bounds.minZ),
      maxZ: Math.trunc(bounds.maxZ),
    };
    this.voxels = new Map<string, VoxelEntry>();
  }

  inBounds(x: number, y: number, z: number): boolean {
    const ix = Math.trunc(x);
    const iy = Math.trunc(y);
    const iz = Math.trunc(z);
    return (
      ix >= this.bounds.minX &&
      ix <= this.bounds.maxX &&
      iy >= this.bounds.minY &&
      iy <= this.bounds.maxY &&
      iz >= this.bounds.minZ &&
      iz <= this.bounds.maxZ
    );
  }

  get(x: number, y: number, z: number): VoxelData | undefined {
    const entry = this.voxels.get(voxelKey(Math.trunc(x), Math.trunc(y), Math.trunc(z)));
    return entry ? { ...entry.data } : undefined;
  }

  set(x: number, y: number, z: number, data: VoxelData): boolean {
    const ix = Math.trunc(x);
    const iy = Math.trunc(y);
    const iz = Math.trunc(z);
    if (!this.inBounds(ix, iy, iz)) {
      return false;
    }
    this.voxels.set(voxelKey(ix, iy, iz), {
      x: ix,
      y: iy,
      z: iz,
      data: normalizeVoxelData(data),
    });
    return true;
  }

  delete(x: number, y: number, z: number): boolean {
    return this.voxels.delete(voxelKey(Math.trunc(x), Math.trunc(y), Math.trunc(z)));
  }

  has(x: number, y: number, z: number): boolean {
    return this.voxels.has(voxelKey(Math.trunc(x), Math.trunc(y), Math.trunc(z)));
  }

  clear(): void {
    this.voxels.clear();
  }

  count(): number {
    return this.voxels.size;
  }

  entries(): VoxelEntry[] {
    const result: VoxelEntry[] = new Array(this.voxels.size);
    let idx = 0;
    for (const entry of this.voxels.values()) {
      result[idx++] = {
        x: entry.x,
        y: entry.y,
        z: entry.z,
        data: { ...entry.data },
      };
    }
    return result;
  }

  /** Fast internal read-only iterable without cloning per entry */
  rawValues(): IterableIterator<VoxelEntry> {
    return this.voxels.values();
  }

  clone(): VoxelGrid {
    const copy = new VoxelGrid(this.bounds);
    for (const [key, entry] of this.voxels.entries()) {
      copy.voxels.set(key, {
        x: entry.x,
        y: entry.y,
        z: entry.z,
        data: { ...entry.data },
      });
    }
    return copy;
  }

  applyMirrored(
    x: number,
    y: number,
    z: number,
    mirror: MirrorAxes,
    fn: (mx: number, my: number, mz: number) => void,
  ): void {
    const ix = Math.trunc(x);
    const iy = Math.trunc(y);
    const iz = Math.trunc(z);

    const xs = mirror.x ? [ix, this.bounds.minX + this.bounds.maxX - ix] : [ix];
    const ys = mirror.y ? [iy, this.bounds.minY + this.bounds.maxY - iy] : [iy];
    const zs = mirror.z ? [iz, this.bounds.minZ + this.bounds.maxZ - iz] : [iz];

    const visited = new Set<string>();
    for (const cx of xs) {
      for (const cy of ys) {
        for (const cz of zs) {
          if (!this.inBounds(cx, cy, cz)) continue;
          const k = voxelKey(cx, cy, cz);
          if (visited.has(k)) continue;
          visited.add(k);
          fn(cx, cy, cz);
        }
      }
    }
  }

  floodFill3D(
    x: number,
    y: number,
    z: number,
    newData: VoxelData,
    maxVoxels = 4096,
  ): number {
    const sx = Math.trunc(x);
    const sy = Math.trunc(y);
    const sz = Math.trunc(z);

    const startEntry = this.voxels.get(voxelKey(sx, sy, sz));
    if (!startEntry) {
      return 0;
    }

    const replacement = normalizeVoxelData(newData);
    const targetData = startEntry.data;
    if (voxelDataEquals(targetData, replacement)) {
      return 0;
    }

    const queue: Vec3[] = [{ x: sx, y: sy, z: sz }];
    const visited = new Set<string>([voxelKey(sx, sy, sz)]);
    let modified = 0;
    let head = 0;

    const dirs: readonly [number, number, number][] = [
      [1, 0, 0],
      [-1, 0, 0],
      [0, 1, 0],
      [0, -1, 0],
      [0, 0, 1],
      [0, 0, -1],
    ];

    while (head < queue.length && modified < maxVoxels) {
      const curr = queue[head++];
      const key = voxelKey(curr.x, curr.y, curr.z);
      const entry = this.voxels.get(key);
      if (!entry || !voxelDataEquals(entry.data, targetData)) {
        continue;
      }

      this.voxels.set(key, {
        x: curr.x,
        y: curr.y,
        z: curr.z,
        data: { ...replacement },
      });
      modified++;

      for (let i = 0; i < dirs.length; i++) {
        const nx = curr.x + dirs[i][0];
        const ny = curr.y + dirs[i][1];
        const nz = curr.z + dirs[i][2];
        if (!this.inBounds(nx, ny, nz)) continue;
        const nKey = voxelKey(nx, ny, nz);
        if (visited.has(nKey)) continue;
        const neighbor = this.voxels.get(nKey);
        if (neighbor && voxelDataEquals(neighbor.data, targetData)) {
          visited.add(nKey);
          queue.push({ x: nx, y: ny, z: nz });
        }
      }
    }

    return modified;
  }

  fillBox(a: Vec3, b: Vec3, data: VoxelData | null): number {
    const x0 = Math.max(this.bounds.minX, Math.min(Math.trunc(a.x), Math.trunc(b.x)));
    const x1 = Math.min(this.bounds.maxX, Math.max(Math.trunc(a.x), Math.trunc(b.x)));
    const y0 = Math.max(this.bounds.minY, Math.min(Math.trunc(a.y), Math.trunc(b.y)));
    const y1 = Math.min(this.bounds.maxY, Math.max(Math.trunc(a.y), Math.trunc(b.y)));
    const z0 = Math.max(this.bounds.minZ, Math.min(Math.trunc(a.z), Math.trunc(b.z)));
    const z1 = Math.min(this.bounds.maxZ, Math.max(Math.trunc(a.z), Math.trunc(b.z)));

    if (x0 > x1 || y0 > y1 || z0 > z1) {
      return 0;
    }

    const normalized = data ? normalizeVoxelData(data) : null;
    let affected = 0;

    for (let y = y0; y <= y1; y++) {
      for (let z = z0; z <= z1; z++) {
        for (let x = x0; x <= x1; x++) {
          if (normalized) {
            this.voxels.set(voxelKey(x, y, z), {
              x,
              y,
              z,
              data: { ...normalized },
            });
            affected++;
          } else if (this.voxels.delete(voxelKey(x, y, z))) {
            affected++;
          }
        }
      }
    }

    return affected;
  }

  toSerialized(): SerializedVoxel[] {
    const list: SerializedVoxel[] = new Array(this.voxels.size);
    let idx = 0;
    for (const entry of this.voxels.values()) {
      const sv: SerializedVoxel = {
        x: entry.x,
        y: entry.y,
        z: entry.z,
        color: entry.data.color,
      };
      if (entry.data.emissive !== undefined && entry.data.emissive > 0) {
        sv.emissive = entry.data.emissive;
      }
      list[idx++] = sv;
    }

    list.sort((a, b) => a.y - b.y || a.z - b.z || a.x - b.x);
    return list;
  }

  static fromScene(scene: VoxelScene): VoxelGrid {
    const grid = new VoxelGrid(scene.bounds);
    for (let i = 0; i < scene.voxels.length; i++) {
      const v = scene.voxels[i];
      grid.set(v.x, v.y, v.z, {
        color: v.color,
        emissive: v.emissive,
      });
    }
    return grid;
  }
}

function clampInt(val: number, min: number, max: number): number {
  return val < min ? min : val > max ? max : val;
}

/**
 * Exact Amanatides & Woo 3D DDA ray-voxel traversal.
 * Each integer voxel (x, y, z) occupies world-space [x, x+1] x [y, y+1] x [z, z+1].
 * Falls back cleanly to intersecting the y = bounds.minY ground plane when clicking empty floor.
 */
export function raycastVoxels(
  grid: VoxelGrid,
  origin: Vec3,
  dir: Vec3,
  maxDist = 160,
): RaycastHit | null {
  const dirLen = Math.hypot(dir.x, dir.y, dir.z);
  if (dirLen < 1e-10 || maxDist <= 0) {
    return null;
  }

  const dx = dir.x / dirLen;
  const dy = dir.y / dirLen;
  const dz = dir.z / dirLen;

  const b = grid.bounds;
  const boxMinX = b.minX;
  const boxMaxX = b.maxX + 1;
  const boxMinY = b.minY;
  const boxMaxY = b.maxY + 1;
  const boxMinZ = b.minZ;
  const boxMaxZ = b.maxZ + 1;

  // Slab intersection against the grid world AABB
  let tMin = -Infinity;
  let tMax = Infinity;
  let entryNx = 0;
  let entryNy = 0;
  let entryNz = 0;

  // X slab
  if (Math.abs(dx) < 1e-12) {
    if (origin.x < boxMinX || origin.x > boxMaxX) {
      return raycastGroundPlane(b, origin, dx, dy, dz, maxDist);
    }
  } else {
    const invD = 1 / dx;
    let t0 = (boxMinX - origin.x) * invD;
    let t1 = (boxMaxX - origin.x) * invD;
    let nx = -1;
    if (t0 > t1) {
      const tmp = t0;
      t0 = t1;
      t1 = tmp;
      nx = 1;
    }
    if (t0 > tMin) {
      tMin = t0;
      entryNx = nx;
      entryNy = 0;
      entryNz = 0;
    }
    if (t1 < tMax) tMax = t1;
  }

  // Y slab
  if (Math.abs(dy) < 1e-12) {
    if (origin.y < boxMinY || origin.y > boxMaxY) {
      return raycastGroundPlane(b, origin, dx, dy, dz, maxDist);
    }
  } else {
    const invD = 1 / dy;
    let t0 = (boxMinY - origin.y) * invD;
    let t1 = (boxMaxY - origin.y) * invD;
    let ny = -1;
    if (t0 > t1) {
      const tmp = t0;
      t0 = t1;
      t1 = tmp;
      ny = 1;
    }
    if (t0 > tMin) {
      tMin = t0;
      entryNx = 0;
      entryNy = ny;
      entryNz = 0;
    }
    if (t1 < tMax) tMax = t1;
  }

  // Z slab
  if (Math.abs(dz) < 1e-12) {
    if (origin.z < boxMinZ || origin.z > boxMaxZ) {
      return raycastGroundPlane(b, origin, dx, dy, dz, maxDist);
    }
  } else {
    const invD = 1 / dz;
    let t0 = (boxMinZ - origin.z) * invD;
    let t1 = (boxMaxZ - origin.z) * invD;
    let nz = -1;
    if (t0 > t1) {
      const tmp = t0;
      t0 = t1;
      t1 = tmp;
      nz = 1;
    }
    if (t0 > tMin) {
      tMin = t0;
      entryNx = 0;
      entryNy = 0;
      entryNz = nz;
    }
    if (t1 < tMax) tMax = t1;
  }

  const tEnter = Math.max(0, tMin);
  const tExit = Math.min(maxDist, tMax);

  if (tEnter <= tExit) {
    const eps = 1e-5;
    const enteredFromOutside =
      tMin > 0 ||
      origin.x <= boxMinX ||
      origin.x >= boxMaxX ||
      origin.y <= boxMinY ||
      origin.y >= boxMaxY ||
      origin.z <= boxMinZ ||
      origin.z >= boxMaxZ;
    const tStart = enteredFromOutside ? Math.min(tExit, tEnter + eps) : 0;

    let vx = clampInt(Math.floor(origin.x + dx * tStart), b.minX, b.maxX);
    let vy = clampInt(Math.floor(origin.y + dy * tStart), b.minY, b.maxY);
    let vz = clampInt(Math.floor(origin.z + dz * tStart), b.minZ, b.maxZ);

    // If entering from outside (or starting on the outer AABB face) and the boundary cell is solid, hit immediately
    if (enteredFromOutside && grid.has(vx, vy, vz)) {
      return {
        voxel: { x: vx, y: vy, z: vz },
        adjacent: { x: vx + entryNx, y: vy + entryNy, z: vz + entryNz },
        normal: { x: entryNx, y: entryNy, z: entryNz },
        distance: tEnter,
      };
    }

    const stepX = dx > 0 ? 1 : dx < 0 ? -1 : 0;
    const stepY = dy > 0 ? 1 : dy < 0 ? -1 : 0;
    const stepZ = dz > 0 ? 1 : dz < 0 ? -1 : 0;

    const tDeltaX = stepX !== 0 ? Math.abs(1 / dx) : Infinity;
    const tDeltaY = stepY !== 0 ? Math.abs(1 / dy) : Infinity;
    const tDeltaZ = stepZ !== 0 ? Math.abs(1 / dz) : Infinity;

    let tMaxX =
      stepX !== 0 ? ((stepX > 0 ? vx + 1 : vx) - origin.x) / dx : Infinity;
    let tMaxY =
      stepY !== 0 ? ((stepY > 0 ? vy + 1 : vy) - origin.y) / dy : Infinity;
    let tMaxZ =
      stepZ !== 0 ? ((stepZ > 0 ? vz + 1 : vz) - origin.z) / dz : Infinity;

    let t = tEnter;
    let nx = 0;
    let ny = 0;
    let nz = 0;

    // Guard against infinite loops on degenerate floats
    const maxSteps =
      (b.maxX - b.minX + 1) + (b.maxY - b.minY + 1) + (b.maxZ - b.minZ + 1) + 8;

    for (let step = 0; step < maxSteps; step++) {
      if (tMaxX < tMaxY) {
        if (tMaxX < tMaxZ) {
          t = tMaxX;
          vx += stepX;
          tMaxX += tDeltaX;
          nx = -stepX;
          ny = 0;
          nz = 0;
        } else {
          t = tMaxZ;
          vz += stepZ;
          tMaxZ += tDeltaZ;
          nx = 0;
          ny = 0;
          nz = -stepZ;
        }
      } else {
        if (tMaxY < tMaxZ) {
          t = tMaxY;
          vy += stepY;
          tMaxY += tDeltaY;
          nx = 0;
          ny = -stepY;
          nz = 0;
        } else {
          t = tMaxZ;
          vz += stepZ;
          tMaxZ += tDeltaZ;
          nx = 0;
          ny = 0;
          nz = -stepZ;
        }
      }

      if (t > tExit) {
        break;
      }

      if (
        vx < b.minX ||
        vx > b.maxX ||
        vy < b.minY ||
        vy > b.maxY ||
        vz < b.minZ ||
        vz > b.maxZ
      ) {
        break;
      }

      if (grid.has(vx, vy, vz)) {
        return {
          voxel: { x: vx, y: vy, z: vz },
          adjacent: { x: vx + nx, y: vy + ny, z: vz + nz },
          normal: { x: nx, y: ny, z: nz },
          distance: t,
        };
      }
    }
  }

  return raycastGroundPlane(b, origin, dx, dy, dz, maxDist);
}

function raycastGroundPlane(
  b: VoxelBounds,
  origin: Vec3,
  dx: number,
  dy: number,
  dz: number,
  maxDist: number,
): RaycastHit | null {
  if (dy >= -1e-6) {
    return null;
  }
  const tGround = (b.minY - origin.y) / dy;
  if (tGround < 0 || tGround > maxDist) {
    return null;
  }

  const gx = Math.floor(origin.x + dx * tGround);
  const gz = Math.floor(origin.z + dz * tGround);
  if (gx < b.minX || gx > b.maxX || gz < b.minZ || gz > b.maxZ) {
    return null;
  }

  return {
    voxel: { x: gx, y: b.minY - 1, z: gz },
    adjacent: { x: gx, y: b.minY, z: gz },
    normal: { x: 0, y: 1, z: 0 },
    distance: tGround,
  };
}
