import { useId } from 'react';
import type { ComponentType } from 'react';
import {
  Box,
  Droplet,
  Eraser,
  FlipHorizontal2,
  PaintBucket,
  Paintbrush,
  Plus,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { CURATED_PALETTE } from '@/core/types';
import type { MirrorAxes, VoxelTool } from '@/core/types';
import { useVoxelStore } from '@/store/useVoxelStore';

interface ToolDef {
  id: VoxelTool;
  label: string;
  hotkey: string;
  description: string;
  icon: ComponentType<{ className?: string; 'aria-hidden'?: boolean }>;
}

const TOOLS: ToolDef[] = [
  {
    id: 'add',
    label: 'Add',
    hotkey: '1',
    description: 'Place voxel on hit face',
    icon: Plus,
  },
  {
    id: 'carve',
    label: 'Carve',
    hotkey: '2',
    description: 'Remove targeted voxel',
    icon: Eraser,
  },
  {
    id: 'paint',
    label: 'Paint',
    hotkey: '3',
    description: 'Recolor existing voxel',
    icon: Paintbrush,
  },
  {
    id: 'eyedropper',
    label: 'Eyedrop',
    hotkey: '4',
    description: 'Sample color & glow',
    icon: Droplet,
  },
  {
    id: 'fill',
    label: 'Fill',
    hotkey: '5',
    description: 'Flood-fill matching region',
    icon: PaintBucket,
  },
  {
    id: 'box',
    label: 'Box',
    hotkey: '6',
    description: 'Click two corners to fill box',
    icon: Box,
  },
];

const MIRROR_AXES: Array<{ axis: keyof MirrorAxes; label: string; dotColor: string }> = [
  { axis: 'x', label: 'Mirror X', dotColor: 'bg-rose-400' },
  { axis: 'y', label: 'Mirror Y', dotColor: 'bg-emerald-400' },
  { axis: 'z', label: 'Mirror Z', dotColor: 'bg-sky-400' },
];

export function ToolPalette() {
  const activeTool = useVoxelStore((s) => s.activeTool);
  const activeColor = useVoxelStore((s) => s.activeColor);
  const activeEmissive = useVoxelStore((s) => s.activeEmissive);
  const mirror = useVoxelStore((s) => s.mirror);
  const boxStart = useVoxelStore((s) => s.boxStart);
  const voxelCount = useVoxelStore((s) => s.mesh.stats.voxelCount);

  const setTool = useVoxelStore((s) => s.setTool);
  const setColor = useVoxelStore((s) => s.setColor);
  const setEmissive = useVoxelStore((s) => s.setEmissive);
  const toggleMirror = useVoxelStore((s) => s.toggleMirror);
  const clearBoxStart = useVoxelStore((s) => s.clearBoxStart);
  const clearScene = useVoxelStore((s) => s.clearScene);

  const emissiveLabelId = useId();
  const isEmissiveOn = activeEmissive > 0.01;

  return (
    <aside
      aria-label="Sculpting Tools"
      className="flex h-full w-[240px] shrink-0 flex-col border-r border-white/[0.08] bg-[#0f131c] select-none"
    >
      <div className="flex-1 space-y-4 overflow-y-auto px-3.5 py-3.5">
        {/* Sculpt Tools */}
        <section>
          <div className="mb-2 flex items-center justify-between">
            <h2 className="text-[10px] font-semibold uppercase tracking-[0.12em] text-slate-400">
              Sculpt Tools
            </h2>
            <span className="font-mono text-[10px] text-slate-500">1–6</span>
          </div>

          <div role="group" aria-label="Sculpt tools" className="grid grid-cols-2 gap-1.5">
            {TOOLS.map((tool) => {
              const Icon = tool.icon;
              const isActive = activeTool === tool.id;
              return (
                <button
                  key={tool.id}
                  type="button"
                  onClick={() => setTool(tool.id)}
                  aria-pressed={isActive}
                  aria-keyshortcuts={tool.hotkey}
                  title={`${tool.label} [${tool.hotkey}] — ${tool.description}`}
                  className={`group flex items-center justify-between rounded-lg border px-2.5 py-2 text-left transition-all ${
                    isActive
                      ? 'border-amber-500/60 bg-amber-500/15 text-amber-300 shadow-[0_0_16px_rgba(245,158,11,0.12)]'
                      : 'border-white/[0.06] bg-[#151b28] text-slate-300 hover:border-white/15 hover:bg-[#1a2233] hover:text-slate-100'
                  }`}
                >
                  <span className="flex items-center gap-1.5 text-xs font-medium">
                    <Icon
                      aria-hidden={true}
                      className={`h-3.5 w-3.5 shrink-0 ${
                        isActive ? 'text-amber-400' : 'text-slate-400 group-hover:text-slate-200'
                      }`}
                    />
                    {tool.label}
                  </span>
                  <span
                    aria-hidden="true"
                    className={`rounded px-1 py-0.5 font-mono text-[9px] leading-none ${
                      isActive
                        ? 'bg-amber-500/25 text-amber-200'
                        : 'bg-[#090b10]/70 text-slate-500'
                    }`}
                  >
                    {tool.hotkey}
                  </span>
                </button>
              );
            })}
          </div>

          {activeTool === 'box' && (
            <div className="mt-2 flex items-center justify-between rounded-md border border-sky-400/25 bg-sky-500/10 px-2.5 py-1.5 text-[11px] text-sky-200">
              <span className="truncate">
                {boxStart
                  ? `Corner 1: (${boxStart.x}, ${boxStart.y}, ${boxStart.z})`
                  : 'Click first corner to start box'}
              </span>
              {boxStart && (
                <button
                  type="button"
                  onClick={clearBoxStart}
                  className="ml-2 shrink-0 text-[10px] font-medium text-sky-300 underline hover:text-white"
                >
                  Cancel
                </button>
              )}
            </div>
          )}
        </section>

        {/* Mirror Symmetry */}
        <section className="border-t border-white/[0.06] pt-3.5">
          <div className="mb-2 flex items-center justify-between">
            <h2 className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.12em] text-slate-400">
              <FlipHorizontal2 className="h-3 w-3 text-sky-400" aria-hidden="true" />
              Mirror Symmetry
            </h2>
            <span className="font-mono text-[10px] text-slate-500">X Y Z</span>
          </div>

          <div role="group" aria-label="Mirror symmetry axes" className="grid grid-cols-3 gap-1.5">
            {MIRROR_AXES.map(({ axis, label, dotColor }) => {
              const enabled = mirror[axis];
              return (
                <button
                  key={axis}
                  type="button"
                  onClick={() => toggleMirror(axis)}
                  aria-pressed={enabled}
                  title={`Toggle ${label} (${axis.toUpperCase()})`}
                  className={`flex flex-col items-center justify-center gap-1 rounded-lg border py-1.5 text-[11px] font-medium transition-all ${
                    enabled
                      ? 'border-sky-400/60 bg-sky-400/15 text-sky-200 shadow-[0_0_12px_rgba(56,189,248,0.16)]'
                      : 'border-white/[0.06] bg-[#151b28] text-slate-400 hover:border-white/15 hover:text-slate-200'
                  }`}
                >
                  <span
                    aria-hidden="true"
                    className={`h-1.5 w-1.5 rounded-full ${dotColor} ${
                      enabled ? 'opacity-100' : 'opacity-40'
                    }`}
                  />
                  <span>{label}</span>
                </button>
              );
            })}
          </div>
        </section>

        {/* Material & Color */}
        <section className="border-t border-white/[0.06] pt-3.5">
          <div className="mb-2 flex items-center justify-between">
            <h2 className="text-[10px] font-semibold uppercase tracking-[0.12em] text-slate-400">
              Material &amp; Color
            </h2>
            <span className="font-mono text-[10px] uppercase text-slate-400">
              {activeColor}
            </span>
          </div>

          <div className="space-y-2.5 rounded-lg border border-white/[0.07] bg-[#151b28] p-2.5">
            {/* Color picker row */}
            <div className="flex items-center gap-2.5">
              <label
                className="relative flex h-9 w-11 shrink-0 cursor-pointer items-center justify-center overflow-hidden rounded-md border border-white/20 shadow-inner has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-[#fbbf24]"
                style={{
                  backgroundColor: activeColor,
                  boxShadow: isEmissiveOn
                    ? `0 0 14px ${activeColor}99, inset 0 0 6px rgba(255,255,255,0.45)`
                    : undefined,
                }}
                title="Pick custom voxel color"
              >
                <input
                  type="color"
                  value={activeColor}
                  onChange={(e) => setColor(e.target.value)}
                  aria-label="Custom voxel color"
                  className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
                />
              </label>

              <div className="min-w-0 flex-1">
                <div className="text-[11px] font-medium text-slate-200">
                  Custom Swatch
                </div>
                <div className="text-[10px] text-slate-400">
                  {isEmissiveOn
                    ? `Emissive Glow (${Math.round(activeEmissive * 100)}%)`
                    : 'Matte Diffuse Voxel'}
                </div>
              </div>
            </div>

            {/* Emissive toggle */}
            <div className="flex items-center justify-between border-t border-white/[0.06] pt-2">
              <span
                id={emissiveLabelId}
                className="flex items-center gap-1.5 text-xs text-slate-300"
              >
                <Sparkles
                  aria-hidden="true"
                  className={`h-3.5 w-3.5 ${
                    isEmissiveOn ? 'text-amber-400' : 'text-slate-500'
                  }`}
                />
                Emissive Glow
              </span>

              <button
                type="button"
                role="switch"
                aria-checked={isEmissiveOn}
                aria-labelledby={emissiveLabelId}
                onClick={() => setEmissive(isEmissiveOn ? 0 : 0.95)}
                className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full border transition-colors ${
                  isEmissiveOn
                    ? 'border-amber-400/60 bg-amber-500/80'
                    : 'border-white/10 bg-[#090b10]'
                }`}
              >
                <span
                  aria-hidden="true"
                  className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white shadow transition-transform ${
                    isEmissiveOn ? 'translate-x-4' : 'translate-x-0.5'
                  }`}
                />
              </button>
            </div>
          </div>
        </section>

        {/* Curated 16-swatch Palette */}
        <section className="border-t border-white/[0.06] pt-3.5">
          <div className="mb-2 flex items-center justify-between">
            <h2 className="text-[10px] font-semibold uppercase tracking-[0.12em] text-slate-400">
              Curated Palette
            </h2>
            <span className="text-[10px] text-slate-500">16 Swatches</span>
          </div>

          <div role="group" aria-label="Curated color swatches" className="grid grid-cols-4 gap-2">
            {CURATED_PALETTE.map((swatch) => {
              const swatchEmissive = swatch.emissive ?? 0;
              const isSelected =
                activeColor.toLowerCase() === swatch.color.toLowerCase() &&
                (swatchEmissive > 0) === isEmissiveOn;
              const hasGlow = swatchEmissive > 0;

              return (
                <button
                  key={`${swatch.name}-${swatch.color}`}
                  type="button"
                  onClick={() => setColor(swatch.color, swatchEmissive)}
                  aria-pressed={isSelected}
                  title={
                    hasGlow
                      ? `${swatch.name} (${swatch.color}) · Emissive Glow`
                      : `${swatch.name} (${swatch.color})`
                  }
                  aria-label={
                    hasGlow ? `${swatch.name} (Emissive Glow)` : swatch.name
                  }
                  className={`group relative h-8 w-full rounded-md motion-safe:transition-transform motion-safe:hover:scale-105 ${
                    isSelected
                      ? 'ring-2 ring-amber-400 ring-offset-2 ring-offset-[#0f131c]'
                      : hasGlow
                        ? 'ring-2 ring-sky-300/70 ring-offset-1 ring-offset-[#0f131c]'
                        : 'ring-1 ring-white/15 hover:ring-white/40'
                  }`}
                  style={{
                    backgroundColor: swatch.color,
                    boxShadow: hasGlow
                      ? `0 0 12px ${swatch.color}99, inset 0 0 5px rgba(255,255,255,0.45)`
                      : undefined,
                  }}
                >
                  {hasGlow && (
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute top-0.5 right-0.5 flex h-2.5 w-2.5 items-center justify-center rounded-full bg-black/55"
                    >
                      <span className="h-1.5 w-1.5 rounded-full bg-amber-300" />
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </section>
      </div>

      {/* Footer Clear Canvas */}
      <div className="shrink-0 border-t border-white/[0.08] bg-[#0c1018] p-3">
        <button
          type="button"
          onClick={clearScene}
          disabled={voxelCount === 0}
          className="flex w-full items-center justify-center gap-2 rounded-lg border border-rose-500/25 bg-rose-500/10 px-3 py-2 text-xs font-medium text-rose-300 transition-colors hover:border-rose-400/50 hover:bg-rose-500/20 hover:text-rose-200 disabled:cursor-not-allowed disabled:opacity-40"
        >
          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
          Clear Canvas
        </button>
      </div>
    </aside>
  );
}
