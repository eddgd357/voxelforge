import type { CSSProperties } from 'react';
import {
  Activity,
  Compass,
  Grid3X3,
  Layers,
  Orbit,
  Sparkles,
  Sun,
} from 'lucide-react';
import { PRESETS } from '@/core/generators';
import { useVoxelStore } from '@/store/useVoxelStore';

interface SliderRowProps {
  id: string;
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  displayValue: string;
  onChange: (value: number) => void;
}

function SliderRow({
  id,
  label,
  value,
  min,
  max,
  step,
  displayValue,
  onChange,
}: SliderRowProps) {
  const progressPct =
    max > min ? Math.max(0, Math.min(100, ((value - min) / (max - min)) * 100)) : 0;

  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between text-[11px]">
        <label htmlFor={id} className="text-slate-300">
          {label}
        </label>
        <span className="font-mono text-[10px] text-amber-300/90 tabular-nums">
          {displayValue}
        </span>
      </div>
      <input
        id={id}
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        aria-valuetext={displayValue}
        onChange={(e) => onChange(Number(e.target.value))}
        style={{ '--vf-slider-progress': `${progressPct}%` } as CSSProperties}
        className="vf-slider w-full"
      />
    </div>
  );
}

interface ToggleRowProps {
  label: string;
  checked: boolean;
  onToggle: () => void;
  icon: 'grid' | 'turntable';
}

function ToggleRow({ label, checked, onToggle, icon }: ToggleRowProps) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={onToggle}
      className={`flex flex-1 items-center justify-between rounded-md border px-2.5 py-1.5 text-[11px] font-medium transition-colors ${
        checked
          ? 'border-sky-400/45 bg-sky-400/12 text-sky-200'
          : 'border-white/[0.07] bg-[#0c1018] text-slate-400 hover:border-white/15 hover:text-slate-200'
      }`}
    >
      <span className="flex items-center gap-1.5">
        {icon === 'grid' ? (
          <Grid3X3 className="h-3 w-3" aria-hidden="true" />
        ) : (
          <Orbit className="h-3 w-3" aria-hidden="true" />
        )}
        {label}
      </span>
      <span
        aria-hidden="true"
        className={`h-1.5 w-1.5 rounded-full ${
          checked ? 'bg-sky-400 shadow-[0_0_8px_#38bdf8]' : 'bg-slate-600'
        }`}
      />
    </button>
  );
}

export function InspectorPanel() {
  const lighting = useVoxelStore((s) => s.scene.lighting);
  const stats = useVoxelStore((s) => s.mesh.stats);
  const activePresetId = useVoxelStore((s) => s.activePresetId);

  const updateLighting = useVoxelStore((s) => s.updateLighting);
  const loadPreset = useVoxelStore((s) => s.loadPreset);

  const reductionClamped = Math.max(0, Math.min(100, stats.reductionPercent));

  return (
    <aside
      aria-label="Scene Inspector"
      className="flex h-full w-[280px] shrink-0 flex-col border-l border-white/[0.08] bg-[#0f131c] select-none"
    >
      <div className="flex-1 space-y-4 overflow-y-auto px-3.5 py-3.5">
        {/* Lighting & Atmosphere */}
        <section>
          <div className="mb-2.5 flex items-center justify-between">
            <h2 className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.12em] text-slate-400">
              <Sun className="h-3 w-3 text-amber-400" aria-hidden="true" />
              Lighting &amp; Atmosphere
            </h2>
            <Compass className="h-3 w-3 text-slate-500" aria-hidden="true" />
          </div>

          <div className="space-y-3 rounded-lg border border-white/[0.07] bg-[#151b28] p-3">
            <SliderRow
              id="vf-sun-azimuth"
              label="Sun Azimuth"
              value={lighting.sunAzimuth}
              min={0}
              max={360}
              step={1}
              displayValue={`${Math.round(lighting.sunAzimuth)}°`}
              onChange={(sunAzimuth) => updateLighting({ sunAzimuth })}
            />

            <SliderRow
              id="vf-sun-elevation"
              label="Sun Elevation"
              value={lighting.sunElevation}
              min={10}
              max={85}
              step={1}
              displayValue={`${Math.round(lighting.sunElevation)}°`}
              onChange={(sunElevation) => updateLighting({ sunElevation })}
            />

            <SliderRow
              id="vf-ao-strength"
              label="AO Strength"
              value={lighting.aoStrength}
              min={0}
              max={1}
              step={0.02}
              displayValue={`${Math.round(lighting.aoStrength * 100)}%`}
              onChange={(aoStrength) => updateLighting({ aoStrength })}
            />

            <SliderRow
              id="vf-shadow-softness"
              label="Shadow Softness"
              value={lighting.shadowStrength}
              min={0}
              max={1}
              step={0.02}
              displayValue={`${Math.round(lighting.shadowStrength * 100)}%`}
              onChange={(shadowStrength) => updateLighting({ shadowStrength })}
            />

            <div className="flex items-center gap-1.5 border-t border-white/[0.06] pt-2.5">
              <ToggleRow
                label="Floor Grid"
                icon="grid"
                checked={lighting.showGrid}
                onToggle={() => updateLighting({ showGrid: !lighting.showGrid })}
              />
              <ToggleRow
                label="Turntable"
                icon="turntable"
                checked={lighting.autoRotate}
                onToggle={() =>
                  updateLighting({ autoRotate: !lighting.autoRotate })
                }
              />
            </div>
          </div>
        </section>

        {/* Greedy Meshing Live Telemetry */}
        <section className="border-t border-white/[0.06] pt-3.5">
          <div className="mb-2 flex items-center justify-between">
            <h2 className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.12em] text-slate-400">
              <Activity className="h-3 w-3 text-sky-400" aria-hidden="true" />
              Greedy Meshing Engine
            </h2>
            <span className="rounded bg-sky-500/15 px-1.5 py-0.5 font-mono text-[9px] font-semibold text-sky-300 tabular-nums">
              -{reductionClamped.toFixed(1)}%
            </span>
          </div>

          <div className="rounded-lg border border-white/[0.07] bg-[#151b28] p-3">
            <div className="grid grid-cols-2 gap-2">
              <div className="rounded-md bg-[#0c1018] px-2.5 py-1.5">
                <div className="text-[10px] text-slate-400">Voxels</div>
                <div className="font-mono text-xs font-semibold text-slate-100 tabular-nums">
                  {stats.voxelCount.toLocaleString()}
                </div>
              </div>

              <div className="rounded-md bg-[#0c1018] px-2.5 py-1.5">
                <div className="text-[10px] text-slate-400">Build Time</div>
                <div className="font-mono text-xs font-semibold text-amber-300 tabular-nums">
                  {stats.buildTimeMs.toFixed(2)} ms
                </div>
              </div>

              <div className="rounded-md bg-[#0c1018] px-2.5 py-1.5">
                <div className="text-[10px] text-slate-400">Naive Quads</div>
                <div className="font-mono text-xs font-semibold text-slate-300 tabular-nums">
                  {stats.naiveQuadCount.toLocaleString()}
                </div>
              </div>

              <div className="rounded-md bg-[#0c1018] px-2.5 py-1.5">
                <div className="text-[10px] text-slate-400">Greedy Quads</div>
                <div className="font-mono text-xs font-semibold text-sky-300 tabular-nums">
                  {stats.greedyQuadCount.toLocaleString()}
                </div>
              </div>
            </div>

            {/* Quad Reduction Progress Bar */}
            <div className="mt-2.5 space-y-1">
              <div className="flex items-center justify-between text-[10px]">
                <span className="text-slate-400">Quad Savings</span>
                <span className="font-mono font-semibold text-emerald-400 tabular-nums">
                  {reductionClamped.toFixed(1)}% reduced
                </span>
              </div>
              <div
                role="progressbar"
                aria-label="Greedy meshing quad savings"
                aria-valuenow={Math.round(reductionClamped)}
                aria-valuemin={0}
                aria-valuemax={100}
                className="h-1.5 w-full overflow-hidden rounded-full bg-[#090b10]"
              >
                <div
                  className="h-full rounded-full bg-gradient-to-r from-sky-400 to-amber-400 transition-all duration-300"
                  style={{ width: `${reductionClamped}%` }}
                />
              </div>
            </div>
          </div>
        </section>

        {/* Procedural Scene Generators */}
        <section className="border-t border-white/[0.06] pt-3.5">
          <div className="mb-2 flex items-center justify-between">
            <h2 className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.12em] text-slate-400">
              <Layers className="h-3 w-3 text-amber-400" aria-hidden="true" />
              Procedural Scenes
            </h2>
            <span className="text-[10px] text-slate-500">
              {PRESETS.length} Presets
            </span>
          </div>

          <div className="grid grid-cols-1 gap-1.5">
            {PRESETS.map((preset) => {
              const isActive = activePresetId === preset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => loadPreset(preset.id)}
                  aria-pressed={isActive}
                  className={`group flex flex-col rounded-lg border px-2.5 py-2 text-left transition-all ${
                    isActive
                      ? 'border-amber-500/60 bg-amber-500/12 shadow-[0_0_16px_rgba(245,158,11,0.1)]'
                      : 'border-white/[0.06] bg-[#151b28] hover:border-white/15 hover:bg-[#1a2233]'
                  }`}
                >
                  <div className="flex w-full items-center justify-between gap-2">
                    <span
                      className={`flex items-center gap-1.5 truncate text-xs font-medium ${
                        isActive
                          ? 'text-amber-300'
                          : 'text-slate-200 group-hover:text-white'
                      }`}
                    >
                      {isActive && (
                        <Sparkles
                          className="h-3 w-3 shrink-0 text-amber-400"
                          aria-hidden="true"
                        />
                      )}
                      <span className="truncate">{preset.name}</span>
                    </span>
                    <span
                      className={`shrink-0 rounded px-1.5 py-0.5 text-[9px] font-medium ${
                        isActive
                          ? 'bg-amber-500/20 text-amber-200'
                          : 'bg-[#090b10]/80 text-slate-400'
                      }`}
                    >
                      {preset.category}
                    </span>
                  </div>
                  <p className="mt-1 line-clamp-1 text-[10px] text-slate-400">
                    {preset.description}
                  </p>
                </button>
              );
            })}
          </div>
        </section>
      </div>
    </aside>
  );
}
