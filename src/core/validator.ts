import type { LightingMood, ValidationDiagnostic, VoxelScene } from './types';

const VALID_MOODS: ReadonlySet<LightingMood> = new Set<LightingMood>([
  'daylight',
  'golden',
  'winterNight',
  'cyberStudio',
]);

const HEX_COLOR_RE = /^#[0-9a-fA-F]{6}$/;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isFiniteInteger(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value) && Number.isInteger(value);
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

export function validateScene(scene: unknown): ValidationDiagnostic[] {
  const diagnostics: ValidationDiagnostic[] = [];

  if (!isRecord(scene)) {
    diagnostics.push({
      severity: 'error',
      message: 'Scene payload must be a JSON object.',
      path: '$',
    });
    return diagnostics;
  }

  if (scene.version !== 1) {
    diagnostics.push({
      severity: 'error',
      message: `Unsupported scene version: expected 1, received ${String(scene.version)}.`,
      path: 'version',
    });
  }

  if (typeof scene.id !== 'string' || scene.id.trim().length === 0) {
    diagnostics.push({
      severity: 'error',
      message: 'Scene id must be a non-empty string.',
      path: 'id',
    });
  }

  if (typeof scene.name !== 'string' || scene.name.trim().length === 0) {
    diagnostics.push({
      severity: 'error',
      message: 'Scene name must be a non-empty string.',
      path: 'name',
    });
  }

  if (scene.description !== undefined && typeof scene.description !== 'string') {
    diagnostics.push({
      severity: 'warning',
      message: 'Scene description should be a string.',
      path: 'description',
    });
  }

  // Validate bounds
  let validBounds: {
    minX: number;
    maxX: number;
    minY: number;
    maxY: number;
    minZ: number;
    maxZ: number;
  } | null = null;

  if (!isRecord(scene.bounds)) {
    diagnostics.push({
      severity: 'error',
      message: 'Scene bounds must be an object with minX, maxX, minY, maxY, minZ, maxZ.',
      path: 'bounds',
    });
  } else {
    const b = scene.bounds;
    const keys = ['minX', 'maxX', 'minY', 'maxY', 'minZ', 'maxZ'] as const;
    let allInts = true;
    for (const k of keys) {
      if (!isFiniteInteger(b[k])) {
        allInts = false;
        diagnostics.push({
          severity: 'error',
          message: `Bound "${k}" must be a finite integer.`,
          path: `bounds.${k}`,
        });
      }
    }
    if (allInts) {
      const minX = b.minX as number;
      const maxX = b.maxX as number;
      const minY = b.minY as number;
      const maxY = b.maxY as number;
      const minZ = b.minZ as number;
      const maxZ = b.maxZ as number;

      if (minX > maxX) {
        diagnostics.push({
          severity: 'error',
          message: `bounds.minX (${minX}) cannot exceed bounds.maxX (${maxX}).`,
          path: 'bounds',
        });
      }
      if (minY > maxY) {
        diagnostics.push({
          severity: 'error',
          message: `bounds.minY (${minY}) cannot exceed bounds.maxY (${maxY}).`,
          path: 'bounds',
        });
      }
      if (minZ > maxZ) {
        diagnostics.push({
          severity: 'error',
          message: `bounds.minZ (${minZ}) cannot exceed bounds.maxZ (${maxZ}).`,
          path: 'bounds',
        });
      }

      if (minX <= maxX && minY <= maxY && minZ <= maxZ) {
        validBounds = { minX, maxX, minY, maxY, minZ, maxZ };
        const volume = (maxX - minX + 1) * (maxY - minY + 1) * (maxZ - minZ + 1);
        if (volume > 262_144) {
          diagnostics.push({
            severity: 'warning',
            message: `Large bounding volume (${volume} cells) may increase meshing memory usage.`,
            path: 'bounds',
          });
        }
      }
    }
  }

  // Validate lighting
  if (!isRecord(scene.lighting)) {
    diagnostics.push({
      severity: 'error',
      message: 'Scene lighting configuration must be an object.',
      path: 'lighting',
    });
  } else {
    const l = scene.lighting;
    if (typeof l.mood !== 'string' || !VALID_MOODS.has(l.mood as LightingMood)) {
      diagnostics.push({
        severity: 'error',
        message: `Invalid lighting mood "${String(l.mood)}". Expected daylight, golden, winterNight, or cyberStudio.`,
        path: 'lighting.mood',
      });
    }
    if (!isFiniteNumber(l.sunAzimuth)) {
      diagnostics.push({
        severity: 'error',
        message: 'lighting.sunAzimuth must be a finite number.',
        path: 'lighting.sunAzimuth',
      });
    } else if (l.sunAzimuth < 0 || l.sunAzimuth > 360) {
      diagnostics.push({
        severity: 'warning',
        message: 'lighting.sunAzimuth is outside the recommended [0, 360] degree range.',
        path: 'lighting.sunAzimuth',
      });
    }

    if (!isFiniteNumber(l.sunElevation)) {
      diagnostics.push({
        severity: 'error',
        message: 'lighting.sunElevation must be a finite number.',
        path: 'lighting.sunElevation',
      });
    } else if (l.sunElevation < 10 || l.sunElevation > 85) {
      diagnostics.push({
        severity: 'warning',
        message: 'lighting.sunElevation is outside the recommended [10, 85] degree range.',
        path: 'lighting.sunElevation',
      });
    }

    if (!isFiniteNumber(l.aoStrength) || l.aoStrength < 0 || l.aoStrength > 1) {
      diagnostics.push({
        severity: 'error',
        message: 'lighting.aoStrength must be a number in [0, 1].',
        path: 'lighting.aoStrength',
      });
    }
    if (!isFiniteNumber(l.shadowStrength) || l.shadowStrength < 0 || l.shadowStrength > 1) {
      diagnostics.push({
        severity: 'error',
        message: 'lighting.shadowStrength must be a number in [0, 1].',
        path: 'lighting.shadowStrength',
      });
    }
    if (typeof l.showGrid !== 'boolean') {
      diagnostics.push({
        severity: 'error',
        message: 'lighting.showGrid must be a boolean.',
        path: 'lighting.showGrid',
      });
    }
    if (typeof l.autoRotate !== 'boolean') {
      diagnostics.push({
        severity: 'error',
        message: 'lighting.autoRotate must be a boolean.',
        path: 'lighting.autoRotate',
      });
    }
  }

  // Validate voxels
  if (!Array.isArray(scene.voxels)) {
    diagnostics.push({
      severity: 'error',
      message: 'Scene voxels must be an array.',
      path: 'voxels',
    });
  } else {
    if (scene.voxels.length === 0) {
      diagnostics.push({
        severity: 'warning',
        message: 'Scene contains zero voxels.',
        path: 'voxels',
      });
    }

    const seenCoords = new Set<string>();
    let outOfBoundsCount = 0;
    let duplicateCount = 0;
    const maxPerVoxelIssues = 20;
    let voxelErrorCount = 0;

    for (let i = 0; i < scene.voxels.length; i++) {
      const v = scene.voxels[i];
      if (!isRecord(v)) {
        if (voxelErrorCount < maxPerVoxelIssues) {
          diagnostics.push({
            severity: 'error',
            message: 'Voxel entry must be an object.',
            path: `voxels[${i}]`,
          });
        }
        voxelErrorCount++;
        continue;
      }

      const validCoords =
        isFiniteInteger(v.x) && isFiniteInteger(v.y) && isFiniteInteger(v.z);
      if (!validCoords) {
        if (voxelErrorCount < maxPerVoxelIssues) {
          diagnostics.push({
            severity: 'error',
            message: 'Voxel coordinates (x, y, z) must be finite integers.',
            path: `voxels[${i}]`,
          });
        }
        voxelErrorCount++;
      }

      if (typeof v.color !== 'string' || !HEX_COLOR_RE.test(v.color.trim())) {
        if (voxelErrorCount < maxPerVoxelIssues) {
          diagnostics.push({
            severity: 'error',
            message: `Invalid voxel hex color "${String(v.color)}". Expected "#rrggbb".`,
            path: `voxels[${i}].color`,
          });
        }
        voxelErrorCount++;
      }

      if (v.emissive !== undefined) {
        if (!isFiniteNumber(v.emissive) || v.emissive < 0 || v.emissive > 1) {
          if (voxelErrorCount < maxPerVoxelIssues) {
            diagnostics.push({
              severity: 'error',
              message: 'Voxel emissive intensity must be a number in [0, 1].',
              path: `voxels[${i}].emissive`,
            });
          }
          voxelErrorCount++;
        }
      }

      if (validCoords) {
        const vx = v.x as number;
        const vy = v.y as number;
        const vz = v.z as number;

        if (
          validBounds &&
          (vx < validBounds.minX ||
            vx > validBounds.maxX ||
            vy < validBounds.minY ||
            vy > validBounds.maxY ||
            vz < validBounds.minZ ||
            vz > validBounds.maxZ)
        ) {
          outOfBoundsCount++;
        }

        const key = `${vx},${vy},${vz}`;
        if (seenCoords.has(key)) {
          duplicateCount++;
        } else {
          seenCoords.add(key);
        }
      }
    }

    if (voxelErrorCount > maxPerVoxelIssues) {
      diagnostics.push({
        severity: 'error',
        message: `Additional ${voxelErrorCount - maxPerVoxelIssues} voxel validation errors omitted.`,
        path: 'voxels',
      });
    }

    if (outOfBoundsCount > 0) {
      diagnostics.push({
        severity: 'warning',
        message: `${outOfBoundsCount} voxel(s) lie outside scene bounds and will be clipped on load.`,
        path: 'voxels',
      });
    }

    if (duplicateCount > 0) {
      diagnostics.push({
        severity: 'warning',
        message: `${duplicateCount} duplicate voxel coordinate(s) detected; later entries overwrite earlier ones.`,
        path: 'voxels',
      });
    }
  }

  return diagnostics;
}

export function isValidScene(scene: unknown): scene is VoxelScene {
  return validateScene(scene).every((d) => d.severity !== 'error');
}
