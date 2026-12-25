#!/usr/bin/env node

import fs from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import { exportMeshToGlb } from '../src/core/exporters/glbExporter';
import { exportMeshToObj } from '../src/core/exporters/objExporter';
import { exportMeshToPly } from '../src/core/exporters/plyExporter';
import { DEFAULT_PRESET_ID, PRESETS, getPresetById } from '../src/core/generators';
import { buildGreedyMesh } from '../src/core/greedyMesher';
import { deserializeScene, serializeScene } from '../src/core/serialization';
import type { ValidationDiagnostic, VoxelScene } from '../src/core/types';
import { validateScene } from '../src/core/validator';
import { VoxelGrid } from '../src/core/voxelGrid';

const CLI_VERSION = '1.0.0';

interface ParsedArgs {
  positionals: string[];
  json: boolean;
  help: boolean;
  version: boolean;
  exportId?: string;
  outPath?: string;
}

interface LoadedScene {
  filePath: string;
  scene: VoxelScene;
  warnings: ValidationDiagnostic[];
}

function printHelp(): void {
  const helpText = `VoxelForge CLI v${CLI_VERSION} — Local-first 3D voxel inspection, Greedy Meshing & export tool

Usage:
  voxelforge <command> [arguments] [options]

Commands:
  help                                              Show this help message
  presets [--export <id> --out <file>] [--json]     List procedural scenes or export a preset to JSON
  validate <file.voxelforge.json> [--json]          Validate scene schema, bounds, colors & lighting
  inspect <file.voxelforge.json> [--json]           Inspect scene metadata, palette & bounds summary
  mesh-stats <file.voxelforge.json> [--json]        Run Greedy Meshing and report quad/triangle stats
  export-glb <file.voxelforge.json> [--out <file>]  Export binary glTF 2.0 (.glb) model
  export-obj <file.voxelforge.json> [--out <file>]  Export Wavefront .obj with sibling .mtl library
  export-ply <file.voxelforge.json> [--out <file>]  Export vertex-colored Stanford .ply mesh

Options:
  --export <id>   Preset ID to export (used with "presets")
  --out, -o       Output file path for exported JSON, GLB, OBJ, or PLY
  --json          Emit machine-readable JSON to stdout
  -h, --help      Show help information
  -v, --version   Show CLI version

Examples:
  voxelforge presets
  voxelforge presets --export christmas-cabin --out cabin.voxelforge.json
  voxelforge validate cabin.voxelforge.json --json
  voxelforge inspect cabin.voxelforge.json
  voxelforge mesh-stats cabin.voxelforge.json
  voxelforge export-glb cabin.voxelforge.json --out cabin.glb
  voxelforge export-obj cabin.voxelforge.json --out cabin.obj
  voxelforge export-ply cabin.voxelforge.json --out cabin.ply
`;
  process.stdout.write(helpText);
}

function parseArgs(argv: string[]): { parsed?: ParsedArgs; error?: string; jsonHint: boolean } {
  const jsonHint = argv.includes('--json');
  const parsed: ParsedArgs = {
    positionals: [],
    json: false,
    help: false,
    version: false,
  };

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];

    if (arg === '--json') {
      parsed.json = true;
      continue;
    }
    if (arg === '-h' || arg === '--help') {
      parsed.help = true;
      continue;
    }
    if (arg === '-v' || arg === '--version') {
      parsed.version = true;
      continue;
    }

    if (arg === '--export') {
      const next = argv[i + 1];
      if (!next || next.startsWith('-')) {
        return { error: 'Option "--export" requires a preset ID value.', jsonHint };
      }
      parsed.exportId = next;
      i++;
      continue;
    }
    if (arg.startsWith('--export=')) {
      const value = arg.slice('--export='.length);
      if (!value) {
        return { error: 'Option "--export" requires a non-empty preset ID value.', jsonHint };
      }
      parsed.exportId = value;
      continue;
    }

    if (arg === '--out' || arg === '-o') {
      const next = argv[i + 1];
      if (!next || next.startsWith('-')) {
        return { error: `Option "${arg}" requires an output file path.`, jsonHint };
      }
      parsed.outPath = next;
      i++;
      continue;
    }
    if (arg.startsWith('--out=')) {
      const value = arg.slice('--out='.length);
      if (!value) {
        return { error: 'Option "--out" requires a non-empty file path.', jsonHint };
      }
      parsed.outPath = value;
      continue;
    }

    if (arg.startsWith('-')) {
      return { error: `Unknown option "${arg}". Run "voxelforge --help" for usage.`, jsonHint };
    }

    parsed.positionals.push(arg);
  }

  return { parsed, jsonHint };
}

function emitJson(payload: unknown): void {
  process.stdout.write(`${JSON.stringify(payload, null, 2)}\n`);
}

function fail(message: string, jsonMode: boolean, extra?: Record<string, unknown>): number {
  if (jsonMode) {
    emitJson({ ok: false, error: message, ...extra });
  } else {
    process.stderr.write(`Error: ${message}\n`);
  }
  return 1;
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function stripSceneExtension(filePath: string): string {
  const base = path.basename(filePath);
  if (/\.voxelforge\.json$/i.test(base)) {
    return base.replace(/\.voxelforge\.json$/i, '') || 'voxelforge-scene';
  }
  const ext = path.extname(base);
  return (ext ? base.slice(0, -ext.length) : base) || 'voxelforge-scene';
}

function defaultOutputPath(inputPath: string, extension: string): string {
  const dir = path.dirname(inputPath);
  const stem = stripSceneExtension(inputPath);
  return path.join(dir, `${stem}${extension}`);
}

function ensureParentDirectory(targetPath: string): void {
  const dir = path.dirname(path.resolve(targetPath));
  fs.mkdirSync(dir, { recursive: true });
}

function readSceneFileText(filePath: string): { text?: string; error?: string } {
  const resolved = path.resolve(filePath);
  try {
    const stat = fs.statSync(resolved);
    if (!stat.isFile()) {
      return { error: `Path is not a regular file: ${filePath}` };
    }
    const raw = fs.readFileSync(resolved, 'utf8');
    const text = raw.charCodeAt(0) === 0xfeff ? raw.slice(1) : raw;
    return { text };
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    return { error: `Unable to read "${filePath}": ${msg}` };
  }
}

function loadValidatedScene(
  filePath: string,
  jsonMode: boolean,
): { loaded?: LoadedScene; exitCode?: number } {
  const readRes = readSceneFileText(filePath);
  if (readRes.error !== undefined || readRes.text === undefined) {
    return { exitCode: fail(readRes.error ?? 'Failed to read scene file.', jsonMode) };
  }

  const deserialized = deserializeScene(readRes.text);
  const errors = deserialized.diagnostics.filter((d) => d.severity === 'error');
  const warnings = deserialized.diagnostics.filter((d) => d.severity === 'warning');

  if (!deserialized.scene || errors.length > 0) {
    if (jsonMode) {
      emitJson({
        ok: false,
        file: filePath,
        error: `Scene validation failed with ${errors.length} error(s).`,
        diagnostics: deserialized.diagnostics,
      });
    } else {
      process.stderr.write(`Error: Scene validation failed for "${filePath}":\n`);
      for (const diag of errors) {
        const loc = diag.path ? `${diag.path}: ` : '';
        process.stderr.write(`  [ERROR] ${loc}${diag.message}\n`);
      }
    }
    return { exitCode: 1 };
  }

  return {
    loaded: {
      filePath,
      scene: deserialized.scene,
      warnings,
    },
  };
}

function runPresetsCommand(args: ParsedArgs): number {
  if (args.exportId !== undefined) {
    const preset = getPresetById(args.exportId);
    if (!preset) {
      const available = PRESETS.map((p) => p.id).join(', ');
      return fail(
        `Unknown preset "${args.exportId}". Available presets: ${available}`,
        args.json,
        { availablePresets: PRESETS.map((p) => p.id) },
      );
    }

    const scene = preset.build();
    const serialized = `${serializeScene(scene, true)}\n`;
    const outPath = args.outPath ?? `${preset.id}.voxelforge.json`;

    try {
      ensureParentDirectory(outPath);
      fs.writeFileSync(outPath, serialized, 'utf8');
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      return fail(`Failed to write "${outPath}": ${msg}`, args.json);
    }

    const bytes = Buffer.byteLength(serialized, 'utf8');
    if (args.json) {
      emitJson({
        ok: true,
        preset: {
          id: preset.id,
          name: preset.name,
          category: preset.category,
        },
        outputPath: outPath,
        voxelCount: scene.voxels.length,
        bytes,
      });
    } else {
      process.stdout.write(`Exported preset "${preset.name}" (${preset.id})\n`);
      process.stdout.write(`  Output: ${outPath}\n`);
      process.stdout.write(`  Voxels: ${scene.voxels.length.toLocaleString()}\n`);
      process.stdout.write(`  Size:   ${formatBytes(bytes)}\n`);
    }
    return 0;
  }

  const items = PRESETS.map((preset) => ({
    id: preset.id,
    name: preset.name,
    category: preset.category,
    description: preset.description,
    isDefault: preset.id === DEFAULT_PRESET_ID,
  }));

  if (args.json) {
    emitJson({
      ok: true,
      defaultPresetId: DEFAULT_PRESET_ID,
      count: items.length,
      presets: items,
    });
    return 0;
  }

  process.stdout.write(`VoxelForge Procedural Scene Presets (${items.length}):\n\n`);
  const idWidth = Math.max(...items.map((p) => p.id.length), 8);
  const nameWidth = Math.max(...items.map((p) => p.name.length), 10);
  const catWidth = Math.max(...items.map((p) => p.category.length), 8);

  process.stdout.write(
    `${'ID'.padEnd(idWidth)}  ${'NAME'.padEnd(nameWidth)}  ${'CATEGORY'.padEnd(catWidth)}  DESCRIPTION\n`,
  );
  process.stdout.write(
    `${'-'.repeat(idWidth)}  ${'-'.repeat(nameWidth)}  ${'-'.repeat(catWidth)}  ${'-'.repeat(40)}\n`,
  );

  for (const item of items) {
    process.stdout.write(
      `${item.id.padEnd(idWidth)}  ${item.name.padEnd(nameWidth)}  ${item.category.padEnd(catWidth)}  ${item.description}\n`,
    );
  }
  process.stdout.write(
    `\nExport any preset with: voxelforge presets --export <id> --out <file.voxelforge.json>\n`,
  );
  return 0;
}

function runValidateCommand(filePath: string | undefined, jsonMode: boolean): number {
  if (!filePath) {
    return fail('Missing scene file path. Usage: voxelforge validate <file.voxelforge.json> [--json]', jsonMode);
  }

  const readRes = readSceneFileText(filePath);
  if (readRes.error !== undefined || readRes.text === undefined) {
    return fail(readRes.error ?? 'Failed to read scene file.', jsonMode);
  }

  let diagnostics: ValidationDiagnostic[];
  try {
    const parsed: unknown = JSON.parse(readRes.text);
    diagnostics = validateScene(parsed);
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Invalid JSON syntax.';
    diagnostics = [
      {
        severity: 'error',
        message: `Failed to parse scene JSON: ${msg}`,
        path: '$',
      },
    ];
  }

  const errors = diagnostics.filter((d) => d.severity === 'error');
  const warnings = diagnostics.filter((d) => d.severity === 'warning');
  const valid = errors.length === 0;

  if (jsonMode) {
    emitJson({
      ok: valid,
      valid,
      file: filePath,
      errorCount: errors.length,
      warningCount: warnings.length,
      diagnostics,
    });
  } else {
    const status = valid ? 'VALID' : 'INVALID';
    process.stdout.write(
      `${status}: ${filePath} (${errors.length} error(s), ${warnings.length} warning(s))\n`,
    );
    for (const diag of diagnostics) {
      const tag = diag.severity === 'error' ? 'ERROR' : 'WARN ';
      const loc = diag.path ? `${diag.path}: ` : '';
      process.stdout.write(`  [${tag}] ${loc}${diag.message}\n`);
    }
  }

  return valid ? 0 : 1;
}

function runInspectCommand(filePath: string | undefined, jsonMode: boolean): number {
  if (!filePath) {
    return fail('Missing scene file path. Usage: voxelforge inspect <file.voxelforge.json> [--json]', jsonMode);
  }

  const res = loadValidatedScene(filePath, jsonMode);
  if (!res.loaded) {
    return res.exitCode ?? 1;
  }

  const { scene, warnings } = res.loaded;
  const grid = VoxelGrid.fromScene(scene);
  const entries = grid.entries();
  const colorCounts = new Map<string, number>();
  let emissiveVoxels = 0;

  let occMinX = Infinity;
  let occMaxX = -Infinity;
  let occMinY = Infinity;
  let occMaxY = -Infinity;
  let occMinZ = Infinity;
  let occMaxZ = -Infinity;

  for (let i = 0; i < entries.length; i++) {
    const e = entries[i];
    if (e.x < occMinX) occMinX = e.x;
    if (e.x > occMaxX) occMaxX = e.x;
    if (e.y < occMinY) occMinY = e.y;
    if (e.y > occMaxY) occMaxY = e.y;
    if (e.z < occMinZ) occMinZ = e.z;
    if (e.z > occMaxZ) occMaxZ = e.z;

    colorCounts.set(e.data.color, (colorCounts.get(e.data.color) ?? 0) + 1);
    if (e.data.emissive !== undefined && e.data.emissive > 0) {
      emissiveVoxels++;
    }
  }

  const occupiedBounds =
    entries.length > 0
      ? {
          minX: occMinX,
          maxX: occMaxX,
          minY: occMinY,
          maxY: occMaxY,
          minZ: occMinZ,
          maxZ: occMaxZ,
          sizeX: occMaxX - occMinX + 1,
          sizeY: occMaxY - occMinY + 1,
          sizeZ: occMaxZ - occMinZ + 1,
        }
      : null;

  const topColors = Array.from(colorCounts.entries())
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, 6)
    .map(([color, count]) => ({ color, count }));

  const boundsSize = {
    sizeX: scene.bounds.maxX - scene.bounds.minX + 1,
    sizeY: scene.bounds.maxY - scene.bounds.minY + 1,
    sizeZ: scene.bounds.maxZ - scene.bounds.minZ + 1,
  };

  if (jsonMode) {
    emitJson({
      ok: true,
      file: filePath,
      scene: {
        version: scene.version,
        id: scene.id,
        name: scene.name,
        description: scene.description ?? null,
      },
      bounds: { ...scene.bounds, ...boundsSize },
      occupiedBounds,
      voxelCount: entries.length,
      serializedVoxelCount: scene.voxels.length,
      uniqueColors: colorCounts.size,
      emissiveVoxels,
      topColors,
      lighting: scene.lighting,
      warnings,
    });
    return 0;
  }

  process.stdout.write(`Scene Inspection: ${scene.name} (${scene.id})\n`);
  process.stdout.write(`  File:            ${filePath}\n`);
  process.stdout.write(`  Format Version:  ${scene.version}\n`);
  if (scene.description) {
    process.stdout.write(`  Description:     ${scene.description}\n`);
  }
  process.stdout.write(
    `  Bounds:          X[${scene.bounds.minX}..${scene.bounds.maxX}] Y[${scene.bounds.minY}..${scene.bounds.maxY}] Z[${scene.bounds.minZ}..${scene.bounds.maxZ}] (${boundsSize.sizeX}x${boundsSize.sizeY}x${boundsSize.sizeZ})\n`,
  );
  if (occupiedBounds) {
    process.stdout.write(
      `  Occupied Span:   X[${occupiedBounds.minX}..${occupiedBounds.maxX}] Y[${occupiedBounds.minY}..${occupiedBounds.maxY}] Z[${occupiedBounds.minZ}..${occupiedBounds.maxZ}] (${occupiedBounds.sizeX}x${occupiedBounds.sizeY}x${occupiedBounds.sizeZ})\n`,
    );
  } else {
    process.stdout.write('  Occupied Span:   (empty)\n');
  }
  process.stdout.write(`  Voxels:          ${entries.length.toLocaleString()}\n`);
  process.stdout.write(`  Unique Colors:   ${colorCounts.size}\n`);
  process.stdout.write(`  Emissive Voxels: ${emissiveVoxels.toLocaleString()}\n`);
  process.stdout.write(
    `  Lighting:        mood=${scene.lighting.mood}, azimuth=${scene.lighting.sunAzimuth} deg, elevation=${scene.lighting.sunElevation} deg, AO=${Math.round(scene.lighting.aoStrength * 100)}%, shadow=${Math.round(scene.lighting.shadowStrength * 100)}%\n`,
  );
  if (topColors.length > 0) {
    const swatches = topColors.map((c) => `${c.color} (${c.count})`).join(', ');
    process.stdout.write(`  Top Colors:      ${swatches}\n`);
  }
  if (warnings.length > 0) {
    process.stdout.write(`  Warnings:        ${warnings.length}\n`);
  }
  return 0;
}

function runMeshStatsCommand(filePath: string | undefined, jsonMode: boolean): number {
  if (!filePath) {
    return fail('Missing scene file path. Usage: voxelforge mesh-stats <file.voxelforge.json> [--json]', jsonMode);
  }

  const res = loadValidatedScene(filePath, jsonMode);
  if (!res.loaded) {
    return res.exitCode ?? 1;
  }

  const { scene } = res.loaded;
  const grid = VoxelGrid.fromScene(scene);
  const mesh = buildGreedyMesh(grid);
  const { stats } = mesh;
  const quadsSaved = Math.max(0, stats.naiveQuadCount - stats.greedyQuadCount);

  if (jsonMode) {
    emitJson({
      ok: true,
      file: filePath,
      scene: {
        id: scene.id,
        name: scene.name,
      },
      stats: {
        ...stats,
        quadsSaved,
      },
    });
    return 0;
  }

  process.stdout.write(`Greedy Meshing Stats: ${scene.name} (${scene.id})\n`);
  process.stdout.write(`  Voxel Count:     ${stats.voxelCount.toLocaleString()}\n`);
  process.stdout.write(`  Naive Quads:     ${stats.naiveQuadCount.toLocaleString()}\n`);
  process.stdout.write(`  Greedy Quads:    ${stats.greedyQuadCount.toLocaleString()}\n`);
  process.stdout.write(`  Quads Saved:     ${quadsSaved.toLocaleString()}\n`);
  process.stdout.write(`  Triangle Count:  ${stats.triangleCount.toLocaleString()}\n`);
  process.stdout.write(`  Vertex Count:    ${stats.vertexCount.toLocaleString()}\n`);
  process.stdout.write(`  Reduction:       ${stats.reductionPercent.toFixed(1)}%\n`);
  process.stdout.write(`  Build Time:      ${stats.buildTimeMs.toFixed(2)} ms\n`);
  return 0;
}

function runExportGlbCommand(
  filePath: string | undefined,
  outFlag: string | undefined,
  jsonMode: boolean,
): number {
  if (!filePath) {
    return fail('Missing scene file path. Usage: voxelforge export-glb <file.voxelforge.json> [--out <model.glb>] [--json]', jsonMode);
  }

  const res = loadValidatedScene(filePath, jsonMode);
  if (!res.loaded) {
    return res.exitCode ?? 1;
  }

  const { scene } = res.loaded;
  const grid = VoxelGrid.fromScene(scene);
  const mesh = buildGreedyMesh(grid);
  const outPath = outFlag ?? defaultOutputPath(filePath, '.glb');
  const modelName = scene.name || stripSceneExtension(outPath);
  const glbBytes = exportMeshToGlb(mesh, modelName);

  try {
    ensureParentDirectory(outPath);
    fs.writeFileSync(outPath, glbBytes);
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    return fail(`Failed to write GLB file "${outPath}": ${msg}`, jsonMode);
  }

  if (jsonMode) {
    emitJson({
      ok: true,
      format: 'glb',
      inputPath: filePath,
      outputPath: outPath,
      bytes: glbBytes.byteLength,
      stats: mesh.stats,
    });
  } else {
    process.stdout.write(`Exported binary glTF 2.0 (.glb)\n`);
    process.stdout.write(`  Output:    ${outPath}\n`);
    process.stdout.write(`  Size:      ${formatBytes(glbBytes.byteLength)}\n`);
    process.stdout.write(
      `  Geometry:  ${mesh.stats.voxelCount.toLocaleString()} voxels -> ${mesh.stats.triangleCount.toLocaleString()} triangles (${mesh.stats.reductionPercent.toFixed(1)}% quad reduction)\n`,
    );
  }
  return 0;
}

function runExportObjCommand(
  filePath: string | undefined,
  outFlag: string | undefined,
  jsonMode: boolean,
): number {
  if (!filePath) {
    return fail('Missing scene file path. Usage: voxelforge export-obj <file.voxelforge.json> [--out <model.obj>] [--json]', jsonMode);
  }

  const res = loadValidatedScene(filePath, jsonMode);
  if (!res.loaded) {
    return res.exitCode ?? 1;
  }

  const { scene } = res.loaded;
  const grid = VoxelGrid.fromScene(scene);
  const mesh = buildGreedyMesh(grid);

  const objPath = outFlag ?? defaultOutputPath(filePath, '.obj');
  const objExt = path.extname(objPath);
  const objStem = (objExt ? path.basename(objPath, objExt) : path.basename(objPath)) || 'voxelforge_model';
  const mtlFilename = `${objStem}.mtl`;
  const mtlPath = path.join(path.dirname(objPath), mtlFilename);

  const exported = exportMeshToObj(mesh, objStem);
  const objContent = exported.obj.replace(/^mtllib\s+.+$/m, `mtllib ${mtlFilename}`);

  try {
    ensureParentDirectory(objPath);
    fs.writeFileSync(objPath, objContent, 'utf8');
    fs.writeFileSync(mtlPath, exported.mtl, 'utf8');
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    return fail(`Failed to write OBJ/MTL files at "${objPath}": ${msg}`, jsonMode);
  }

  const objBytes = Buffer.byteLength(objContent, 'utf8');
  const mtlBytes = Buffer.byteLength(exported.mtl, 'utf8');

  if (jsonMode) {
    emitJson({
      ok: true,
      format: 'obj',
      inputPath: filePath,
      outputPath: objPath,
      mtlOutputPath: mtlPath,
      objBytes,
      mtlBytes,
      stats: mesh.stats,
    });
  } else {
    process.stdout.write(`Exported Wavefront OBJ + MTL\n`);
    process.stdout.write(`  OBJ Output: ${objPath} (${formatBytes(objBytes)})\n`);
    process.stdout.write(`  MTL Output: ${mtlPath} (${formatBytes(mtlBytes)})\n`);
    process.stdout.write(
      `  Geometry:   ${mesh.stats.voxelCount.toLocaleString()} voxels -> ${mesh.stats.triangleCount.toLocaleString()} triangles (${mesh.stats.reductionPercent.toFixed(1)}% quad reduction)\n`,
    );
  }
  return 0;
}

function runExportPlyCommand(
  filePath: string | undefined,
  outFlag: string | undefined,
  jsonMode: boolean,
): number {
  if (!filePath) {
    return fail('Missing scene file path. Usage: voxelforge export-ply <file.voxelforge.json> [--out <model.ply>] [--json]', jsonMode);
  }

  const res = loadValidatedScene(filePath, jsonMode);
  if (!res.loaded) {
    return res.exitCode ?? 1;
  }

  const { scene } = res.loaded;
  const grid = VoxelGrid.fromScene(scene);
  const mesh = buildGreedyMesh(grid);
  const plyPath = outFlag ?? defaultOutputPath(filePath, '.ply');
  const plyContent = exportMeshToPly(mesh);

  try {
    ensureParentDirectory(plyPath);
    fs.writeFileSync(plyPath, plyContent, 'utf8');
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    return fail(`Failed to write PLY file "${plyPath}": ${msg}`, jsonMode);
  }

  const bytes = Buffer.byteLength(plyContent, 'utf8');

  if (jsonMode) {
    emitJson({
      ok: true,
      format: 'ply',
      inputPath: filePath,
      outputPath: plyPath,
      bytes,
      stats: mesh.stats,
    });
  } else {
    process.stdout.write(`Exported Stanford PLY (.ply)\n`);
    process.stdout.write(`  Output:   ${plyPath}\n`);
    process.stdout.write(`  Size:     ${formatBytes(bytes)}\n`);
    process.stdout.write(
      `  Geometry: ${mesh.stats.vertexCount.toLocaleString()} vertices, ${mesh.stats.triangleCount.toLocaleString()} triangles (${mesh.stats.reductionPercent.toFixed(1)}% quad reduction)\n`,
    );
  }
  return 0;
}

function main(argv: string[]): number {
  const { parsed, error, jsonHint } = parseArgs(argv);
  if (error || !parsed) {
    return fail(error ?? 'Invalid command-line arguments.', jsonHint);
  }

  if (parsed.version && parsed.positionals.length === 0) {
    if (parsed.json) {
      emitJson({ ok: true, name: 'voxelforge', version: CLI_VERSION });
    } else {
      process.stdout.write(`voxelforge ${CLI_VERSION}\n`);
    }
    return 0;
  }

  const command = parsed.positionals[0];

  if (!command || command === 'help' || parsed.help) {
    printHelp();
    return 0;
  }

  const targetFile = parsed.positionals[1];

  switch (command) {
    case 'presets':
      return runPresetsCommand(parsed);
    case 'validate':
      return runValidateCommand(targetFile, parsed.json);
    case 'inspect':
      return runInspectCommand(targetFile, parsed.json);
    case 'mesh-stats':
      return runMeshStatsCommand(targetFile, parsed.json);
    case 'export-glb':
      return runExportGlbCommand(targetFile, parsed.outPath, parsed.json);
    case 'export-obj':
      return runExportObjCommand(targetFile, parsed.outPath, parsed.json);
    case 'export-ply':
      return runExportPlyCommand(targetFile, parsed.outPath, parsed.json);
    default:
      return fail(
        `Unknown command "${command}". Run "voxelforge --help" to see available commands.`,
        parsed.json,
      );
  }
}

process.exitCode = main(process.argv.slice(2));
