import { exportMeshToGlb } from '@/core/exporters/glbExporter';
import { exportMeshToObj } from '@/core/exporters/objExporter';
import { exportMeshToPly } from '@/core/exporters/plyExporter';
import { serializeScene } from '@/core/serialization';
import type { GreedyMeshResult, VoxelScene } from '@/core/types';

function toArrayBuffer(bytes: Uint8Array): ArrayBuffer {
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  return copy.buffer;
}

function triggerDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  anchor.style.display = 'none';
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);

  setTimeout(() => {
    URL.revokeObjectURL(url);
  }, 1500);
}

/**
 * Normalizes a scene or asset name into a safe cross-platform filename stem.
 */
export function sanitizeFilename(name: string): string {
  const normalized = name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^[_-]+|[_-]+$/g, '')
    .slice(0, 64);

  return normalized.length > 0 ? normalized : 'voxelforge-scene';
}

/**
 * Exports a greedy-meshed voxel model as a binary glTF 2.0 (.glb) file.
 */
export function exportGlbFile(mesh: GreedyMeshResult, name: string): void {
  const base = sanitizeFilename(name);
  const glbBytes = exportMeshToGlb(mesh, base);
  const blob = new Blob([toArrayBuffer(glbBytes)], {
    type: 'model/gltf-binary',
  });
  triggerDownload(blob, `${base}.glb`);
}

/**
 * Exports a greedy-meshed voxel model as Wavefront .obj and companion .mtl files.
 */
export function exportObjFiles(mesh: GreedyMeshResult, name: string): void {
  const base = sanitizeFilename(name);
  const { obj, mtl } = exportMeshToObj(mesh, base);

  const objBlob = new Blob([obj], { type: 'text/plain;charset=utf-8' });
  const mtlBlob = new Blob([mtl], { type: 'text/plain;charset=utf-8' });

  triggerDownload(objBlob, `${base}.obj`);
  setTimeout(() => {
    triggerDownload(mtlBlob, `${base}.mtl`);
  }, 120);
}

/**
 * Exports a greedy-meshed voxel model as a vertex-colored Stanford PLY (.ply) file.
 */
export function exportPlyFile(mesh: GreedyMeshResult, name: string): void {
  const base = sanitizeFilename(name);
  const plyText = exportMeshToPly(mesh);
  const blob = new Blob([plyText], { type: 'text/plain;charset=utf-8' });
  triggerDownload(blob, `${base}.ply`);
}

/**
 * Captures the current WebGL2 viewport canvas as a lossless PNG snapshot.
 */
export async function exportPngSnapshot(
  canvas: HTMLCanvasElement,
  name: string
): Promise<void> {
  const base = sanitizeFilename(name);
  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((result) => {
      if (result) {
        resolve(result);
      } else {
        reject(new Error('Unable to capture PNG snapshot from WebGL2 canvas.'));
      }
    }, 'image/png');
  });

  triggerDownload(blob, `${base}.png`);
}

/**
 * Exports the full VoxelScene document as formatted JSON (.voxelforge.json).
 */
export function exportSceneJson(scene: VoxelScene): void {
  const base = sanitizeFilename(scene.name || scene.id || 'voxelforge-scene');
  const jsonText = serializeScene(scene);
  const blob = new Blob([jsonText], {
    type: 'application/json;charset=utf-8',
  });
  triggerDownload(blob, `${base}.voxelforge.json`);
}
