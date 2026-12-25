import { describe, expect, it } from 'vitest';
import {
  DEFAULT_PRESET_ID,
  PRESETS,
  buildBonsaiIsland,
  buildChristmasCabin,
  buildCoastalLighthouse,
  buildCyberMech,
  buildMedievalCastle,
  buildSciFiStarfighter,
  getPresetById,
} from '../src/core/generators';
import { buildGreedyMesh } from '../src/core/greedyMesher';
import { isValidScene, validateScene } from '../src/core/validator';
import { VoxelGrid } from '../src/core/voxelGrid';

const EXPECTED_PRESET_IDS = [
  'christmas-cabin',
  'medieval-castle',
  'scifi-starfighter',
  'bonsai-island',
  'cyber-mech',
  'coastal-lighthouse',
] as const;

describe('Procedural Scene Preset Registry', () => {
  it('exposes exactly the 6 expected procedural presets with unique IDs and metadata', () => {
    expect(PRESETS).toHaveLength(6);
    const ids = PRESETS.map((p) => p.id);
    expect(ids).toEqual([...EXPECTED_PRESET_IDS]);
    expect(new Set(ids).size).toBe(6);

    for (const preset of PRESETS) {
      expect(preset.name.trim().length).toBeGreaterThan(0);
      expect(preset.category.trim().length).toBeGreaterThan(0);
      expect(preset.description.trim().length).toBeGreaterThan(10);
      expect(typeof preset.build).toBe('function');
    }
  });

  it('resolves DEFAULT_PRESET_ID and all named builders via getPresetById', () => {
    expect(DEFAULT_PRESET_ID).toBe('christmas-cabin');
    expect(getPresetById(DEFAULT_PRESET_ID)?.build).toBe(buildChristmasCabin);
    expect(getPresetById('medieval-castle')?.build).toBe(buildMedievalCastle);
    expect(getPresetById('scifi-starfighter')?.build).toBe(buildSciFiStarfighter);
    expect(getPresetById('bonsai-island')?.build).toBe(buildBonsaiIsland);
    expect(getPresetById('cyber-mech')?.build).toBe(buildCyberMech);
    expect(getPresetById('coastal-lighthouse')?.build).toBe(buildCoastalLighthouse);
    expect(getPresetById('does-not-exist')).toBeUndefined();
  });
});

describe.each(PRESETS)('Procedural Scene: $id ($name)', (preset) => {
  const scene = preset.build();

  it('passes schema validation with zero errors and zero warnings', () => {
    const diagnostics = validateScene(scene);
    const errors = diagnostics.filter((d) => d.severity === 'error');
    const warnings = diagnostics.filter((d) => d.severity === 'warning');

    expect(errors).toEqual([]);
    expect(warnings).toEqual([]);
    expect(isValidScene(scene)).toBe(true);
    expect(scene.version).toBe(1);
    expect(scene.id).toBe(preset.id);
    expect(scene.name.trim().length).toBeGreaterThan(0);
  });

  it('generates a rich, deterministic diorama (>= 400 voxels, multi-color, with emissive blocks)', () => {
    expect(scene.voxels.length).toBeGreaterThanOrEqual(400);

    const uniqueColors = new Set(scene.voxels.map((v) => v.color));
    expect(uniqueColors.size).toBeGreaterThanOrEqual(5);

    const emissiveVoxels = scene.voxels.filter(
      (v) => typeof v.emissive === 'number' && v.emissive > 0,
    );
    expect(emissiveVoxels.length).toBeGreaterThan(0);

    // Deterministic repeatability
    const rebuilt = preset.build();
    expect(rebuilt).toEqual(scene);
  });

  it('loads cleanly into VoxelGrid and Greedy-Meshes with valid buffers and strong quad reduction', () => {
    const grid = VoxelGrid.fromScene(scene);
    expect(grid.count()).toBe(scene.voxels.length);

    const mesh = buildGreedyMesh(grid);
    const { stats } = mesh;

    expect(stats.voxelCount).toBe(scene.voxels.length);
    expect(stats.naiveQuadCount).toBeGreaterThan(0);
    expect(stats.greedyQuadCount).toBeGreaterThan(0);
    expect(stats.greedyQuadCount).toBeLessThan(stats.naiveQuadCount);
    expect(stats.triangleCount).toBe(stats.greedyQuadCount * 2);
    expect(stats.vertexCount).toBe(stats.greedyQuadCount * 4);

    // Every scene achieves >40% quad reduction (organic sakura canopy bonsai-island is ~43.1%,
    // architectural/hard-surface scenes achieve 50.5% - 69.8%)
    const expectedFloor = preset.id === 'bonsai-island' ? 42 : 45;
    expect(stats.reductionPercent).toBeGreaterThanOrEqual(expectedFloor);

    // Verify buffer lengths, finite floats, and valid index bounds
    expect(mesh.positions.length).toBe(stats.vertexCount * 3);
    expect(mesh.normals.length).toBe(stats.vertexCount * 3);
    expect(mesh.colors.length).toBe(stats.vertexCount * 3);
    expect(mesh.ao.length).toBe(stats.vertexCount);
    expect(mesh.emissive.length).toBe(stats.vertexCount);
    expect(mesh.indices.length).toBe(stats.triangleCount * 3);

    for (let i = 0; i < mesh.positions.length; i++) {
      expect(Number.isFinite(mesh.positions[i])).toBe(true);
      expect(Number.isFinite(mesh.normals[i])).toBe(true);
      expect(Number.isFinite(mesh.colors[i])).toBe(true);
    }

    for (let i = 0; i < mesh.indices.length; i++) {
      expect(mesh.indices[i]).toBeLessThan(stats.vertexCount);
    }

    // Confirm emissive attribute actually propagates into the emitted mesh
    let hasEmissiveVert = false;
    for (let i = 0; i < mesh.emissive.length; i++) {
      if (mesh.emissive[i] > 0) {
        hasEmissiveVert = true;
        break;
      }
    }
    expect(hasEmissiveVert).toBe(true);
  });
});

describe('Procedural Scenes — Cross-Preset Benchmarks', () => {
  it('achieves >= 55% average quad reduction across all 6 built-in scenes', () => {
    const reductions = PRESETS.map((preset) => {
      const grid = VoxelGrid.fromScene(preset.build());
      return buildGreedyMesh(grid).stats.reductionPercent;
    });
    const avg = reductions.reduce((acc, v) => acc + v, 0) / reductions.length;
    expect(avg).toBeGreaterThanOrEqual(55);
    expect(Math.max(...reductions)).toBeGreaterThanOrEqual(65);
  });
});
