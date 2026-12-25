import type { LightingConfig, VoxelScene } from '../types';
import { DEFAULT_BOUNDS, VoxelGrid } from '../voxelGrid';

export class SceneBuilder {
  readonly grid: VoxelGrid;

  constructor() {
    this.grid = new VoxelGrid(DEFAULT_BOUNDS);
  }

  set(x: number, y: number, z: number, color: string, emissive?: number): this {
    this.grid.set(Math.round(x), Math.round(y), Math.round(z), {
      color,
      emissive,
    });
    return this;
  }

  clear(x: number, y: number, z: number): this {
    this.grid.delete(Math.round(x), Math.round(y), Math.round(z));
    return this;
  }

  has(x: number, y: number, z: number): boolean {
    return this.grid.has(Math.round(x), Math.round(y), Math.round(z));
  }

  box(
    x0: number,
    y0: number,
    z0: number,
    x1: number,
    y1: number,
    z1: number,
    color: string,
    emissive?: number,
  ): this {
    const minX = Math.min(x0, x1);
    const maxX = Math.max(x0, x1);
    const minY = Math.min(y0, y1);
    const maxY = Math.max(y0, y1);
    const minZ = Math.min(z0, z1);
    const maxZ = Math.max(z0, z1);

    for (let y = minY; y <= maxY; y++) {
      for (let z = minZ; z <= maxZ; z++) {
        for (let x = minX; x <= maxX; x++) {
          this.set(x, y, z, color, emissive);
        }
      }
    }
    return this;
  }

  clearBox(
    x0: number,
    y0: number,
    z0: number,
    x1: number,
    y1: number,
    z1: number,
  ): this {
    const minX = Math.min(x0, x1);
    const maxX = Math.max(x0, x1);
    const minY = Math.min(y0, y1);
    const maxY = Math.max(y0, y1);
    const minZ = Math.min(z0, z1);
    const maxZ = Math.max(z0, z1);

    for (let y = minY; y <= maxY; y++) {
      for (let z = minZ; z <= maxZ; z++) {
        for (let x = minX; x <= maxX; x++) {
          this.clear(x, y, z);
        }
      }
    }
    return this;
  }

  hollowBox(
    x0: number,
    y0: number,
    z0: number,
    x1: number,
    y1: number,
    z1: number,
    color: string,
    emissive?: number,
  ): this {
    const minX = Math.min(x0, x1);
    const maxX = Math.max(x0, x1);
    const minY = Math.min(y0, y1);
    const maxY = Math.max(y0, y1);
    const minZ = Math.min(z0, z1);
    const maxZ = Math.max(z0, z1);

    for (let y = minY; y <= maxY; y++) {
      for (let z = minZ; z <= maxZ; z++) {
        for (let x = minX; x <= maxX; x++) {
          if (
            x === minX ||
            x === maxX ||
            y === minY ||
            y === maxY ||
            z === minZ ||
            z === maxZ
          ) {
            this.set(x, y, z, color, emissive);
          }
        }
      }
    }
    return this;
  }

  disc(
    cx: number,
    y: number,
    cz: number,
    radius: number,
    color: string,
    emissive?: number,
    hollow = false,
  ): this {
    const rCeil = Math.ceil(radius);
    const r2 = radius * radius;
    const innerR2 = Math.max(0, (radius - 1.15) * (radius - 1.15));

    for (let dz = -rCeil; dz <= rCeil; dz++) {
      for (let dx = -rCeil; dx <= rCeil; dx++) {
        const d2 = dx * dx + dz * dz;
        if (d2 <= r2 && (!hollow || d2 >= innerR2)) {
          this.set(cx + dx, y, cz + dz, color, emissive);
        }
      }
    }
    return this;
  }

  cylinder(
    cx: number,
    y0: number,
    cz: number,
    radius: number,
    height: number,
    color: string,
    emissive?: number,
    hollow = false,
  ): this {
    for (let dy = 0; dy < height; dy++) {
      this.disc(cx, y0 + dy, cz, radius, color, emissive, hollow);
    }
    return this;
  }

  ellipsoid(
    cx: number,
    cy: number,
    cz: number,
    rx: number,
    ry: number,
    rz: number,
    color: string,
    emissive?: number,
  ): this {
    const xMin = Math.floor(cx - rx);
    const xMax = Math.ceil(cx + rx);
    const yMin = Math.floor(cy - ry);
    const yMax = Math.ceil(cy + ry);
    const zMin = Math.floor(cz - rz);
    const zMax = Math.ceil(cz + rz);

    for (let y = yMin; y <= yMax; y++) {
      for (let z = zMin; z <= zMax; z++) {
        for (let x = xMin; x <= xMax; x++) {
          const nx = (x - cx) / rx;
          const ny = (y - cy) / ry;
          const nz = (z - cz) / rz;
          if (nx * nx + ny * ny + nz * nz <= 1.0) {
            this.set(x, y, z, color, emissive);
          }
        }
      }
    }
    return this;
  }

  line(
    x0: number,
    y0: number,
    z0: number,
    x1: number,
    y1: number,
    z1: number,
    color: string,
    thickness = 0,
    emissive?: number,
  ): this {
    const steps = Math.max(
      1,
      Math.ceil(Math.hypot(x1 - x0, y1 - y0, z1 - z0) * 2),
    );
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const px = Math.round(x0 + (x1 - x0) * t);
      const py = Math.round(y0 + (y1 - y0) * t);
      const pz = Math.round(z0 + (z1 - z0) * t);
      if (thickness <= 0) {
        this.set(px, py, pz, color, emissive);
      } else {
        for (let dy = -thickness; dy <= thickness; dy++) {
          for (let dz = -thickness; dz <= thickness; dz++) {
            for (let dx = -thickness; dx <= thickness; dx++) {
              if (dx * dx + dy * dy + dz * dz <= thickness * thickness + 0.5) {
                this.set(px + dx, py + dy, pz + dz, color, emissive);
              }
            }
          }
        }
      }
    }
    return this;
  }

  toScene(meta: {
    id: string;
    name: string;
    description: string;
    lighting: LightingConfig;
  }): VoxelScene {
    return {
      version: 1,
      id: meta.id,
      name: meta.name,
      description: meta.description,
      bounds: { ...this.grid.bounds },
      voxels: this.grid.toSerialized(),
      lighting: { ...meta.lighting },
    };
  }
}

/** Deterministic pseudo-random value in [0, 1) from integer coordinates and seed. */
export function hash3D(x: number, y: number, z: number, seed = 1337): number {
  let h =
    Math.imul(x, 374761393) ^
    Math.imul(y, 668265263) ^
    Math.imul(z, 2147483647) ^
    Math.imul(seed, 1597334677);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h = h ^ (h >>> 16);
  return (h >>> 0) / 4294967296;
}
