import { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  Box,
  Camera,
  Download,
  FileCode2,
  FileJson2,
  Shapes,
  Upload,
  X,
} from 'lucide-react';
import { deserializeScene } from '@/core/serialization';
import {
  exportGlbFile,
  exportObjFiles,
  exportPlyFile,
  exportPngSnapshot,
  exportSceneJson,
} from '@/export/exportManager';
import { useVoxelStore } from '@/store/useVoxelStore';

interface ExportModalProps {
  canvas: HTMLCanvasElement | null;
}

export function ExportModal({ canvas }: ExportModalProps) {
  const open = useVoxelStore((s) => s.exportOpen);
  const setOpen = useVoxelStore((s) => s.setExportOpen);
  const scene = useVoxelStore((s) => s.scene);
  const mesh = useVoxelStore((s) => s.mesh);
  const importScene = useVoxelStore((s) => s.importScene);
  const addToast = useVoxelStore((s) => s.addToast);

  const [assetName, setAssetName] = useState(scene.name);
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [importErrors, setImportErrors] = useState<string[]>([]);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (open) {
      setAssetName(scene.name || 'voxelforge-scene');
      setImportErrors([]);
      setBusyAction(null);
    }
  }, [open, scene.name]);

  if (!open) return null;

  const effectiveName = assetName.trim() || scene.name || 'voxelforge-scene';
  const hasGeometry = mesh.stats.voxelCount > 0;

  const handleGlb = () => {
    if (!hasGeometry) return;
    try {
      exportGlbFile(mesh, effectiveName);
      addToast(`Exported ${effectiveName}.glb (Binary glTF 2.0)`, 'success');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'GLB export failed';
      addToast(msg, 'error');
    }
  };

  const handleObj = () => {
    if (!hasGeometry) return;
    try {
      exportObjFiles(mesh, effectiveName);
      addToast(`Exported ${effectiveName}.obj & .mtl`, 'success');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'OBJ export failed';
      addToast(msg, 'error');
    }
  };

  const handlePly = () => {
    if (!hasGeometry) return;
    try {
      exportPlyFile(mesh, effectiveName);
      addToast(`Exported ${effectiveName}.ply (Vertex Colored)`, 'success');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'PLY export failed';
      addToast(msg, 'error');
    }
  };

  const handlePng = async () => {
    if (!canvas) {
      addToast('3D viewport canvas is not ready yet', 'warning');
      return;
    }
    setBusyAction('png');
    try {
      await exportPngSnapshot(canvas, effectiveName);
      addToast(`Saved PNG snapshot (${effectiveName}.png)`, 'success');
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'PNG snapshot export failed';
      addToast(msg, 'error');
    } finally {
      setBusyAction(null);
    }
  };

  const handleSaveJson = () => {
    try {
      exportSceneJson({
        ...scene,
        name: effectiveName,
      });
      addToast(`Saved ${effectiveName}.voxelforge.json`, 'success');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'JSON save failed';
      addToast(msg, 'error');
    }
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setImportErrors([]);
    try {
      const text = await file.text();
      const result = deserializeScene(text);
      if (!result.scene) {
        const errors = result.diagnostics
          .filter((d) => d.severity === 'error')
          .map((d) => (d.path ? `${d.path}: ${d.message}` : d.message));
        setImportErrors(
          errors.length > 0 ? errors : ['Invalid .voxelforge.json scene file.'],
        );
        return;
      }

      importScene(result.scene, file.name);
      setOpen(false);
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Failed to read scene JSON file.';
      setImportErrors([msg]);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
      onClick={() => setOpen(false)}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="export-modal-title"
        className="w-full max-w-xl overflow-hidden rounded-xl border border-white/10 bg-[#0f131c] shadow-2xl shadow-black/80"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-white/[0.08] px-5 py-3.5">
          <div className="flex items-center gap-2.5">
            <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-amber-500/15 text-amber-400">
              <Download className="h-4 w-4" />
            </div>
            <div>
              <h2
                id="export-modal-title"
                className="text-sm font-semibold tracking-tight text-slate-100"
              >
                Export 3D Asset &amp; Scene Project
              </h2>
              <p className="text-[11px] text-slate-400">
                Greedy-meshed geometry with baked AO, vertex colors &amp; clean outward normals
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setOpen(false)}
            aria-label="Close export modal"
            className="rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-white/10 hover:text-slate-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        <div className="max-h-[75vh] space-y-4 overflow-y-auto p-5">
          {/* Asset Name + Mesh Summary */}
          <div className="flex flex-col gap-3 rounded-lg border border-white/[0.07] bg-[#151b28] p-3.5 sm:flex-row sm:items-end sm:justify-between">
            <div className="flex-1 space-y-1">
              <label
                htmlFor="vf-export-name"
                className="block text-[10px] font-semibold uppercase tracking-[0.12em] text-slate-400"
              >
                Asset Filename
              </label>
              <input
                id="vf-export-name"
                type="text"
                value={assetName}
                onChange={(e) => setAssetName(e.target.value)}
                placeholder="voxelforge-scene"
                className="w-full rounded-md border border-white/10 bg-[#090b10] px-2.5 py-1.5 text-xs text-slate-100 placeholder-slate-500 focus:border-amber-400/60 focus:outline-none"
              />
            </div>

            <div className="flex shrink-0 items-center gap-3 font-mono text-[11px] tabular-nums">
              <div className="rounded bg-[#090b10]/80 px-2.5 py-1.5 text-center">
                <div className="text-[9px] uppercase text-slate-500">Voxels</div>
                <div className="font-semibold text-slate-100">
                  {mesh.stats.voxelCount.toLocaleString()}
                </div>
              </div>
              <div className="rounded bg-[#090b10]/80 px-2.5 py-1.5 text-center">
                <div className="text-[9px] uppercase text-slate-500">Triangles</div>
                <div className="font-semibold text-sky-300">
                  {mesh.stats.triangleCount.toLocaleString()}
                </div>
              </div>
              <div className="rounded bg-[#090b10]/80 px-2.5 py-1.5 text-center">
                <div className="text-[9px] uppercase text-slate-500">Saved</div>
                <div className="font-semibold text-amber-300">
                  {Math.round(mesh.stats.reductionPercent)}%
                </div>
              </div>
            </div>
          </div>

          {/* 3D Mesh & Snapshot Exports */}
          <div>
            <h3 className="mb-2 text-[10px] font-semibold uppercase tracking-[0.12em] text-slate-400">
              3D Models &amp; Renders
            </h3>
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              <button
                type="button"
                onClick={handleGlb}
                disabled={!hasGeometry}
                className="group flex items-start gap-3 rounded-lg border border-amber-500/40 bg-amber-500/10 p-3 text-left transition-all hover:border-amber-400/70 hover:bg-amber-500/15 disabled:cursor-not-allowed disabled:opacity-40"
              >
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-amber-500/20 text-amber-300">
                  <Box className="h-4 w-4" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-1">
                    <span className="text-xs font-semibold text-amber-200">
                      Binary glTF 2.0
                    </span>
                    <span className="rounded bg-amber-500/25 px-1.5 py-0.5 font-mono text-[9px] font-semibold text-amber-200">
                      .glb
                    </span>
                  </div>
                  <p className="mt-0.5 text-[11px] leading-snug text-slate-400">
                    Self-contained mesh for Blender, Unity, Unreal &amp; Three.js
                  </p>
                </div>
              </button>

              <button
                type="button"
                onClick={handleObj}
                disabled={!hasGeometry}
                className="group flex items-start gap-3 rounded-lg border border-white/[0.08] bg-[#151b28] p-3 text-left transition-all hover:border-sky-400/45 hover:bg-[#1a2233] disabled:cursor-not-allowed disabled:opacity-40"
              >
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-sky-400/15 text-sky-300">
                  <Shapes className="h-4 w-4" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-1">
                    <span className="text-xs font-semibold text-slate-100">
                      Wavefront OBJ
                    </span>
                    <span className="rounded bg-white/[0.07] px-1.5 py-0.5 font-mono text-[9px] text-sky-300">
                      .obj + .mtl
                    </span>
                  </div>
                  <p className="mt-0.5 text-[11px] leading-snug text-slate-400">
                    Universal ASCII mesh with companion material library
                  </p>
                </div>
              </button>

              <button
                type="button"
                onClick={handlePly}
                disabled={!hasGeometry}
                className="group flex items-start gap-3 rounded-lg border border-white/[0.08] bg-[#151b28] p-3 text-left transition-all hover:border-sky-400/45 hover:bg-[#1a2233] disabled:cursor-not-allowed disabled:opacity-40"
              >
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-sky-400/15 text-sky-300">
                  <FileCode2 className="h-4 w-4" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-1">
                    <span className="text-xs font-semibold text-slate-100">
                      Stanford PLY
                    </span>
                    <span className="rounded bg-white/[0.07] px-1.5 py-0.5 font-mono text-[9px] text-sky-300">
                      .ply
                    </span>
                  </div>
                  <p className="mt-0.5 text-[11px] leading-snug text-slate-400">
                    Vertex-colored polygon mesh for MeshLab &amp; 3D printing
                  </p>
                </div>
              </button>

              <button
                type="button"
                onClick={() => void handlePng()}
                disabled={!canvas || busyAction === 'png'}
                className="group flex items-start gap-3 rounded-lg border border-white/[0.08] bg-[#151b28] p-3 text-left transition-all hover:border-sky-400/45 hover:bg-[#1a2233] disabled:cursor-not-allowed disabled:opacity-40"
              >
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-emerald-400/15 text-emerald-300">
                  <Camera className="h-4 w-4" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-1">
                    <span className="text-xs font-semibold text-slate-100">
                      PNG Snapshot
                    </span>
                    <span className="rounded bg-white/[0.07] px-1.5 py-0.5 font-mono text-[9px] text-emerald-300">
                      .png
                    </span>
                  </div>
                  <p className="mt-0.5 text-[11px] leading-snug text-slate-400">
                    {busyAction === 'png'
                      ? 'Capturing WebGL2 framebuffer...'
                      : 'Lossless studio render of the active camera view'}
                  </p>
                </div>
              </button>
            </div>
          </div>

          {/* Scene Project Save / Import */}
          <div className="border-t border-white/[0.08] pt-4">
            <h3 className="mb-2 text-[10px] font-semibold uppercase tracking-[0.12em] text-slate-400">
              VoxelForge Project Document
            </h3>
            <div className="flex flex-col gap-2 sm:flex-row">
              <button
                type="button"
                onClick={handleSaveJson}
                className="flex flex-1 items-center justify-center gap-2 rounded-lg border border-white/10 bg-[#151b28] px-3 py-2 text-xs font-medium text-slate-200 transition-colors hover:border-amber-400/45 hover:text-amber-200"
              >
                <FileJson2 className="h-3.5 w-3.5 text-amber-400" />
                Save .voxelforge.json
              </button>

              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="flex flex-1 items-center justify-center gap-2 rounded-lg border border-white/10 bg-[#151b28] px-3 py-2 text-xs font-medium text-slate-200 transition-colors hover:border-sky-400/45 hover:text-sky-200"
              >
                <Upload className="h-3.5 w-3.5 text-sky-400" />
                Import .voxelforge.json
              </button>

              <input
                ref={fileInputRef}
                type="file"
                accept=".json,.voxelforge.json,application/json"
                onChange={(e) => void handleImportFile(e)}
                className="hidden"
              />
            </div>

            {importErrors.length > 0 && (
              <div className="mt-2.5 rounded-lg border border-rose-500/35 bg-rose-500/10 p-2.5 text-xs text-rose-200">
                <div className="mb-1 flex items-center gap-1.5 font-semibold text-rose-300">
                  <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                  Scene Import Validation Failed
                </div>
                <ul className="list-disc space-y-0.5 pl-4 text-[11px] text-rose-200/90">
                  {importErrors.slice(0, 4).map((err, i) => (
                    <li key={`${i}-${err}`}>{err}</li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between border-t border-white/[0.08] bg-[#090b10]/50 px-5 py-2.5 text-[11px] text-slate-400">
          <span>100% local-first export — no cloud upload required</span>
          <button
            type="button"
            onClick={() => setOpen(false)}
            className="rounded-md bg-white/[0.07] px-3 py-1 text-xs font-medium text-slate-200 transition-colors hover:bg-white/[0.14]"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
