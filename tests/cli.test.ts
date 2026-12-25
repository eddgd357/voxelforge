import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

const THIS_DIR = path.dirname(fileURLToPath(import.meta.url));
const PROJECT_ROOT = path.resolve(THIS_DIR, '..');
const CLI_ENTRY = path.join(PROJECT_ROOT, 'dist-cli', 'cli', 'index.js');

interface CliRunResult {
  status: number | null;
  stdout: string;
  stderr: string;
}

function runCli(args: string[]): CliRunResult {
  const res = spawnSync(process.execPath, [CLI_ENTRY, ...args], {
    cwd: PROJECT_ROOT,
    encoding: 'utf8',
    timeout: 15_000,
  });
  if (res.error) {
    throw res.error;
  }
  return {
    status: res.status,
    stdout: res.stdout ?? '',
    stderr: res.stderr ?? '',
  };
}

describe('VoxelForge Standalone CLI (dist-cli/cli/index.js)', () => {
  let tmpDir: string;
  let cabinScenePath: string;
  let invalidSchemaPath: string;
  let corruptJsonPath: string;

  beforeAll(() => {
    expect(fs.existsSync(CLI_ENTRY)).toBe(true);
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'voxelforge-cli-test-'));
    cabinScenePath = path.join(tmpDir, 'christmas-cabin.voxelforge.json');
    invalidSchemaPath = path.join(tmpDir, 'invalid-schema.voxelforge.json');
    corruptJsonPath = path.join(tmpDir, 'corrupt.voxelforge.json');

    fs.writeFileSync(
      invalidSchemaPath,
      JSON.stringify({
        version: 99,
        id: '',
        name: '',
        bounds: { minX: 5, maxX: -5, minY: 0, maxY: 1, minZ: 0, maxZ: 1 },
        voxels: [{ x: 0.5, y: 0, z: 0, color: 'not-hex' }],
        lighting: { mood: 'invalid' },
      }),
      'utf8',
    );
    fs.writeFileSync(corruptJsonPath, '{ invalid json syntax', 'utf8');
  });

  afterAll(() => {
    if (tmpDir && fs.existsSync(tmpDir)) {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  it('prints help output with exit code 0 for "help" and "--help"', () => {
    for (const args of [['help'], ['--help'], []]) {
      const res = runCli(args);
      expect(res.status).toBe(0);
      expect(res.stdout).toContain('VoxelForge CLI');
      expect(res.stdout).toContain('presets');
      expect(res.stdout).toContain('validate');
      expect(res.stdout).toContain('inspect');
      expect(res.stdout).toContain('mesh-stats');
      expect(res.stdout).toContain('export-glb');
      expect(res.stdout).toContain('export-obj');
      expect(res.stdout).toContain('export-ply');
    }
  });

  it('reports CLI version cleanly in text and JSON modes', () => {
    const textRes = runCli(['--version']);
    expect(textRes.status).toBe(0);
    expect(textRes.stdout).toContain('voxelforge 1.0.0');

    const jsonRes = runCli(['--version', '--json']);
    expect(jsonRes.status).toBe(0);
    const payload = JSON.parse(jsonRes.stdout) as { ok: boolean; name: string; version: string };
    expect(payload).toEqual({ ok: true, name: 'voxelforge', version: '1.0.0' });
  });

  it('lists all 6 procedural presets via "presets --json" and human-readable table', () => {
    const jsonRes = runCli(['presets', '--json']);
    expect(jsonRes.status).toBe(0);

    const payload = JSON.parse(jsonRes.stdout) as {
      ok: boolean;
      defaultPresetId: string;
      count: number;
      presets: Array<{ id: string; name: string; category: string; isDefault: boolean }>;
    };
    expect(payload.ok).toBe(true);
    expect(payload.count).toBe(6);
    expect(payload.defaultPresetId).toBe('christmas-cabin');
    expect(payload.presets).toHaveLength(6);
    expect(payload.presets.map((p) => p.id)).toEqual([
      'christmas-cabin',
      'medieval-castle',
      'scifi-starfighter',
      'bonsai-island',
      'cyber-mech',
      'coastal-lighthouse',
    ]);

    const tableRes = runCli(['presets']);
    expect(tableRes.status).toBe(0);
    for (const preset of payload.presets) {
      expect(tableRes.stdout).toContain(preset.id);
    }
  });

  it('exports the "christmas-cabin" preset to JSON via "presets --export"', () => {
    const res = runCli([
      'presets',
      '--export',
      'christmas-cabin',
      '--out',
      cabinScenePath,
      '--json',
    ]);
    expect(res.status).toBe(0);
    expect(fs.existsSync(cabinScenePath)).toBe(true);

    const payload = JSON.parse(res.stdout) as {
      ok: boolean;
      preset: { id: string; name: string };
      outputPath: string;
      voxelCount: number;
      bytes: number;
    };
    expect(payload.ok).toBe(true);
    expect(payload.preset.id).toBe('christmas-cabin');
    expect(payload.outputPath).toBe(cabinScenePath);
    expect(payload.voxelCount).toBeGreaterThanOrEqual(400);
    expect(payload.bytes).toBeGreaterThan(1000);
  });

  it('fails cleanly when exporting an unknown preset ID', () => {
    const res = runCli(['presets', '--export', 'nonexistent-preset', '--json']);
    expect(res.status).toBe(1);
    const payload = JSON.parse(res.stdout) as { ok: boolean; error: string; availablePresets: string[] };
    expect(payload.ok).toBe(false);
    expect(payload.error).toContain('Unknown preset');
    expect(payload.availablePresets).toHaveLength(6);
  });

  it('validates a valid scene file with exit code 0 in both text and JSON modes', () => {
    const textRes = runCli(['validate', cabinScenePath]);
    expect(textRes.status).toBe(0);
    expect(textRes.stdout).toContain('VALID:');

    const jsonRes = runCli(['validate', cabinScenePath, '--json']);
    expect(jsonRes.status).toBe(0);
    const payload = JSON.parse(jsonRes.stdout) as {
      ok: boolean;
      valid: boolean;
      errorCount: number;
      warningCount: number;
    };
    expect(payload.ok).toBe(true);
    expect(payload.valid).toBe(true);
    expect(payload.errorCount).toBe(0);
    expect(payload.warningCount).toBe(0);
  });

  it('returns exit code 1 for invalid schema, corrupt JSON, and missing files in "validate"', () => {
    const invalidRes = runCli(['validate', invalidSchemaPath, '--json']);
    expect(invalidRes.status).toBe(1);
    const invalidPayload = JSON.parse(invalidRes.stdout) as {
      ok: boolean;
      valid: boolean;
      errorCount: number;
    };
    expect(invalidPayload.ok).toBe(false);
    expect(invalidPayload.valid).toBe(false);
    expect(invalidPayload.errorCount).toBeGreaterThan(0);

    const corruptRes = runCli(['validate', corruptJsonPath]);
    expect(corruptRes.status).toBe(1);
    expect(corruptRes.stdout).toContain('INVALID:');

    const missingPath = path.join(tmpDir, 'does-not-exist.voxelforge.json');
    const missingRes = runCli(['validate', missingPath]);
    expect(missingRes.status).toBe(1);
    expect(missingRes.stderr).toContain('Unable to read');
  });

  it('inspects a scene file via "inspect --json" and reports palette, bounds, and emissive stats', () => {
    const res = runCli(['inspect', cabinScenePath, '--json']);
    expect(res.status).toBe(0);

    const payload = JSON.parse(res.stdout) as {
      ok: boolean;
      scene: { version: number; id: string; name: string };
      voxelCount: number;
      uniqueColors: number;
      emissiveVoxels: number;
      occupiedBounds: { sizeX: number; sizeY: number; sizeZ: number } | null;
      topColors: Array<{ color: string; count: number }>;
    };
    expect(payload.ok).toBe(true);
    expect(payload.scene.version).toBe(1);
    expect(payload.scene.id).toBe('christmas-cabin');
    expect(payload.voxelCount).toBeGreaterThanOrEqual(400);
    expect(payload.uniqueColors).toBeGreaterThanOrEqual(5);
    expect(payload.emissiveVoxels).toBeGreaterThan(0);
    expect(payload.occupiedBounds).not.toBeNull();
    expect(payload.occupiedBounds!.sizeX).toBeGreaterThan(0);
    expect(payload.topColors.length).toBeGreaterThan(0);
  });

  it('runs Greedy Meshing via "mesh-stats --json" and verifies reductionPercent > 40', () => {
    const res = runCli(['mesh-stats', cabinScenePath, '--json']);
    expect(res.status).toBe(0);

    const payload = JSON.parse(res.stdout) as {
      ok: boolean;
      scene: { id: string; name: string };
      stats: {
        voxelCount: number;
        naiveQuadCount: number;
        greedyQuadCount: number;
        quadsSaved: number;
        triangleCount: number;
        vertexCount: number;
        reductionPercent: number;
        buildTimeMs: number;
      };
    };
    expect(payload.ok).toBe(true);
    expect(payload.scene.id).toBe('christmas-cabin');
    expect(payload.stats.voxelCount).toBeGreaterThanOrEqual(400);
    expect(payload.stats.greedyQuadCount).toBeLessThan(payload.stats.naiveQuadCount);
    expect(payload.stats.quadsSaved).toBe(
      payload.stats.naiveQuadCount - payload.stats.greedyQuadCount,
    );
    expect(payload.stats.triangleCount).toBe(payload.stats.greedyQuadCount * 2);
    expect(payload.stats.vertexCount).toBe(payload.stats.greedyQuadCount * 4);
    expect(payload.stats.reductionPercent).toBeGreaterThan(40);
  });

  it('exports a valid binary glTF 2.0 (.glb) file via "export-glb --out"', () => {
    const glbPath = path.join(tmpDir, 'cabin.glb');
    const res = runCli(['export-glb', cabinScenePath, '--out', glbPath, '--json']);
    expect(res.status).toBe(0);
    expect(fs.existsSync(glbPath)).toBe(true);

    const payload = JSON.parse(res.stdout) as {
      ok: boolean;
      format: string;
      outputPath: string;
      bytes: number;
    };
    expect(payload.ok).toBe(true);
    expect(payload.format).toBe('glb');
    expect(payload.outputPath).toBe(glbPath);

    const buf = fs.readFileSync(glbPath);
    expect(buf.byteLength).toBe(payload.bytes);
    expect(buf.byteLength % 4).toBe(0);
    expect(buf.readUInt32LE(0)).toBe(0x46546c67); // "glTF" magic
    expect(buf.readUInt32LE(4)).toBe(2); // glTF version 2
    expect(buf.readUInt32LE(8)).toBe(buf.byteLength);
    expect(buf.readUInt32LE(16)).toBe(0x4e4f534a); // "JSON" chunk
  });

  it('exports both .obj and sibling .mtl files via "export-obj --out"', () => {
    const objPath = path.join(tmpDir, 'cabin.obj');
    const mtlPath = path.join(tmpDir, 'cabin.mtl');
    const res = runCli(['export-obj', cabinScenePath, '--out', objPath, '--json']);
    expect(res.status).toBe(0);
    expect(fs.existsSync(objPath)).toBe(true);
    expect(fs.existsSync(mtlPath)).toBe(true);

    const payload = JSON.parse(res.stdout) as {
      ok: boolean;
      format: string;
      outputPath: string;
      mtlOutputPath: string;
      objBytes: number;
      mtlBytes: number;
    };
    expect(payload.ok).toBe(true);
    expect(payload.format).toBe('obj');
    expect(payload.outputPath).toBe(objPath);
    expect(payload.mtlOutputPath).toBe(mtlPath);
    expect(payload.objBytes).toBeGreaterThan(100);
    expect(payload.mtlBytes).toBeGreaterThan(50);

    const objText = fs.readFileSync(objPath, 'utf8');
    const mtlText = fs.readFileSync(mtlPath, 'utf8');
    expect(objText).toContain('mtllib cabin.mtl');
    expect(objText).toContain('\nv ');
    expect(objText).toContain('\nvn ');
    expect(objText).toContain('\nusemtl ');
    expect(objText).toContain('\nf ');
    expect(mtlText).toContain('newmtl ');
    expect(mtlText).toContain('Kd ');
    expect(mtlText).toContain('Ke ');
  });

  it('exports a valid ASCII Stanford .ply file via "export-ply --out"', () => {
    const plyPath = path.join(tmpDir, 'cabin.ply');
    const res = runCli(['export-ply', cabinScenePath, '--out', plyPath, '--json']);
    expect(res.status).toBe(0);
    expect(fs.existsSync(plyPath)).toBe(true);

    const payload = JSON.parse(res.stdout) as {
      ok: boolean;
      format: string;
      outputPath: string;
      bytes: number;
    };
    expect(payload.ok).toBe(true);
    expect(payload.format).toBe('ply');
    expect(payload.bytes).toBeGreaterThan(100);

    const plyText = fs.readFileSync(plyPath, 'utf8');
    expect(plyText.startsWith('ply\nformat ascii 1.0\n')).toBe(true);
    expect(plyText).toContain('element vertex ');
    expect(plyText).toContain('element face ');
    expect(plyText).toContain('end_header\n');
  });

  it('supports --export=<id> and --out=<path> equals-sign flag syntax and fails cleanly on invalid export inputs', () => {
    const eqScenePath = path.join(tmpDir, 'mech.voxelforge.json');
    const eqRes = runCli(['presets', '--export=cyber-mech', `--out=${eqScenePath}`, '--json']);
    expect(eqRes.status).toBe(0);
    expect(fs.existsSync(eqScenePath)).toBe(true);

    const badExport = runCli(['export-glb', invalidSchemaPath, '--json']);
    expect(badExport.status).toBe(1);
    const parsed = JSON.parse(badExport.stdout) as { ok: boolean; error: string };
    expect(parsed.ok).toBe(false);
    expect(parsed.error).toContain('validation failed');
  });

  it('rejects unknown options, missing option values, unknown commands, and missing file args cleanly', () => {
    const badInvocations: string[][] = [
      ['--unknown-option'],
      ['presets', '--export'],
      ['export-glb', cabinScenePath, '--out'],
      ['unknown-command'],
      ['validate'],
      ['inspect'],
      ['mesh-stats'],
      ['export-glb'],
      ['export-obj'],
      ['export-ply'],
    ];

    for (const args of badInvocations) {
      const res = runCli(args);
      expect(res.status).toBe(1);
      expect(res.stderr).toContain('Error:');

      const jsonRes = runCli([...args, '--json']);
      expect(jsonRes.status).toBe(1);
      const parsed = JSON.parse(jsonRes.stdout) as { ok: boolean; error: string };
      expect(parsed.ok).toBe(false);
      expect(typeof parsed.error).toBe('string');
      expect(parsed.error.length).toBeGreaterThan(0);
    }
  });
});
