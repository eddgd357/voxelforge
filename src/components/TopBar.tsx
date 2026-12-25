import {
  ChevronDown,
  Download,
  Focus,
  HelpCircle,
  Moon,
  Orbit,
  Redo2,
  Share2,
  Sparkles,
  Sun,
  Sunset,
  Undo2,
} from 'lucide-react';
import { PRESETS } from '@/core/generators';
import { canRedo as checkCanRedo, canUndo as checkCanUndo } from '@/core/history';
import type { LightingConfig, LightingMood } from '@/core/types';
import { useVoxelStore } from '@/store/useVoxelStore';

interface TopBarProps {
  onResetView: () => void;
}

const MOOD_PRESETS: Array<{
  mood: LightingMood;
  label: string;
  patch: Partial<LightingConfig>;
}> = [
  {
    mood: 'daylight',
    label: 'Day',
    patch: { mood: 'daylight', sunAzimuth: 42, sunElevation: 58 },
  },
  {
    mood: 'golden',
    label: 'Golden',
    patch: { mood: 'golden', sunAzimuth: 245, sunElevation: 24 },
  },
  {
    mood: 'winterNight',
    label: 'Night',
    patch: { mood: 'winterNight', sunAzimuth: 135, sunElevation: 38 },
  },
  {
    mood: 'cyberStudio',
    label: 'Cyber',
    patch: { mood: 'cyberStudio', sunAzimuth: 310, sunElevation: 44 },
  },
];

function MoodIcon({ mood }: { mood: LightingMood }) {
  switch (mood) {
    case 'daylight':
      return <Sun className="h-3 w-3" aria-hidden="true" />;
    case 'golden':
      return <Sunset className="h-3 w-3" aria-hidden="true" />;
    case 'winterNight':
      return <Moon className="h-3 w-3" aria-hidden="true" />;
    case 'cyberStudio':
      return <Sparkles className="h-3 w-3" aria-hidden="true" />;
  }
}

function VoxelPrismLogo() {
  return (
    <svg
      width="24"
      height="24"
      viewBox="0 0 28 28"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className="shrink-0"
    >
      <defs>
        <linearGradient id="vf-top" x1="14" y1="2" x2="14" y2="14" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#fbbf24" />
          <stop offset="100%" stopColor="#f59e0b" />
        </linearGradient>
        <linearGradient id="vf-left" x1="3" y1="8" x2="14" y2="25" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#38bdf8" />
          <stop offset="100%" stopColor="#0284c7" />
        </linearGradient>
        <linearGradient id="vf-right" x1="25" y1="8" x2="14" y2="25" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#1e293b" />
          <stop offset="100%" stopColor="#0f172a" />
        </linearGradient>
      </defs>
      {/* Top isometric face */}
      <polygon
        points="14,2.5 24.5,8.5 14,14.5 3.5,8.5"
        fill="url(#vf-top)"
        stroke="#fef3c7"
        strokeOpacity="0.45"
        strokeWidth="0.9"
      />
      {/* Left isometric face */}
      <polygon
        points="3.5,8.5 14,14.5 14,25.5 3.5,19.5"
        fill="url(#vf-left)"
        stroke="#bae6fd"
        strokeOpacity="0.35"
        strokeWidth="0.9"
      />
      {/* Right isometric face */}
      <polygon
        points="24.5,8.5 14,14.5 14,25.5 24.5,19.5"
        fill="url(#vf-right)"
        stroke="#38bdf8"
        strokeOpacity="0.4"
        strokeWidth="0.9"
      />
      {/* Inner voxel highlight seam */}
      <path
        d="M14 14.5V25.5M14 14.5L24.5 8.5M14 14.5L3.5 8.5"
        stroke="#ffffff"
        strokeOpacity="0.28"
        strokeWidth="0.8"
      />
    </svg>
  );
}

export function TopBar({ onResetView }: TopBarProps) {
  const activePresetId = useVoxelStore((s) => s.activePresetId);
  const sceneName = useVoxelStore((s) => s.scene.name);
  const lighting = useVoxelStore((s) => s.scene.lighting);
  const history = useVoxelStore((s) => s.history);

  const loadPreset = useVoxelStore((s) => s.loadPreset);
  const updateLighting = useVoxelStore((s) => s.updateLighting);
  const undo = useVoxelStore((s) => s.undo);
  const redo = useVoxelStore((s) => s.redo);
  const shareLink = useVoxelStore((s) => s.shareLink);
  const setExportOpen = useVoxelStore((s) => s.setExportOpen);
  const setShortcutsOpen = useVoxelStore((s) => s.setShortcutsOpen);

  const canUndoNow = checkCanUndo(history);
  const canRedoNow = checkCanRedo(history);

  return (
    <header className="flex h-12 shrink-0 items-center justify-between gap-2 border-b border-white/[0.08] bg-[#0f131c] px-3 select-none">
      {/* Left: Brand + Scene Preset Selector */}
      <div className="flex min-w-0 items-center gap-3">
        <div className="flex shrink-0 items-center gap-2">
          <VoxelPrismLogo />
          <div className="flex items-baseline gap-1.5">
            <h1 className="text-sm font-semibold tracking-tight text-slate-100">
              Voxel<span className="text-amber-400">Forge</span>
            </h1>
            <span className="rounded border border-sky-400/25 bg-sky-400/10 px-1.5 py-0.5 font-mono text-[9px] font-medium text-sky-300">
              v1.0.0
            </span>
          </div>
        </div>

        <div className="h-5 w-px shrink-0 bg-white/10" aria-hidden="true" />

        {/* Scene Preset Dropdown */}
        <div className="relative flex items-center">
          <select
            aria-label="Select procedural scene preset"
            value={activePresetId ?? '__custom__'}
            onChange={(e) => {
              if (e.target.value !== '__custom__') {
                loadPreset(e.target.value);
              }
            }}
            className="h-7 w-[176px] cursor-pointer appearance-none rounded-md border border-white/10 bg-[#151b28] pr-7 pl-2.5 text-xs font-medium text-slate-200 transition-colors hover:border-white/20 focus:border-amber-400/60"
          >
            {!activePresetId && (
              <option value="__custom__" className="bg-[#0f131c] text-slate-200">
                {sceneName || 'Custom Scene'}
              </option>
            )}
            {PRESETS.map((preset) => (
              <option
                key={preset.id}
                value={preset.id}
                className="bg-[#0f131c] text-slate-200"
              >
                {preset.name}
              </option>
            ))}
          </select>
          <ChevronDown
            className="pointer-events-none absolute right-2 h-3.5 w-3.5 text-slate-400"
            aria-hidden="true"
          />
        </div>
      </div>

      {/* Center: Lighting Mood Pills */}
      <div
        role="group"
        aria-label="Lighting Mood"
        className="flex shrink-0 items-center rounded-lg border border-white/[0.08] bg-[#090b10] p-0.5"
      >
        {MOOD_PRESETS.map(({ mood, label, patch }) => {
          const isActive = lighting.mood === mood;
          return (
            <button
              key={mood}
              type="button"
              onClick={() => updateLighting(patch)}
              aria-pressed={isActive}
              className={`flex items-center gap-1.5 rounded-md px-2.5 py-1 text-[11px] font-medium transition-all ${
                isActive
                  ? mood === 'cyberStudio' || mood === 'winterNight'
                    ? 'bg-sky-500/20 text-sky-300 shadow-sm ring-1 ring-sky-400/40'
                    : 'bg-amber-500/20 text-amber-300 shadow-sm ring-1 ring-amber-400/40'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <MoodIcon mood={mood} />
              <span>{label}</span>
            </button>
          );
        })}
      </div>

      {/* Right: Camera, History, Share, Export, Shortcuts */}
      <div className="flex shrink-0 items-center gap-1.5">
        <button
          type="button"
          onClick={() => updateLighting({ autoRotate: !lighting.autoRotate })}
          aria-pressed={lighting.autoRotate}
          aria-label="Turntable"
          title="Toggle Turntable Auto-Rotate (T)"
          className={`flex h-7 items-center gap-1.5 rounded-md border px-2 text-xs font-medium transition-colors ${
            lighting.autoRotate
              ? 'border-sky-400/50 bg-sky-400/15 text-sky-300'
              : 'border-white/[0.08] bg-[#151b28] text-slate-300 hover:border-white/20 hover:text-slate-100'
          }`}
        >
          <Orbit
            className={`h-3.5 w-3.5 ${lighting.autoRotate ? 'motion-safe:animate-spin' : ''}`}
            aria-hidden="true"
          />
          <span className="hidden xl:inline">Turntable</span>
        </button>

        <button
          type="button"
          onClick={onResetView}
          aria-label="Reset camera view"
          title="Reset Camera View (R)"
          className="flex h-7 items-center gap-1 rounded-md border border-white/[0.08] bg-[#151b28] px-2 text-xs font-medium text-slate-300 transition-colors hover:border-white/20 hover:text-slate-100"
        >
          <Focus className="h-3.5 w-3.5" aria-hidden="true" />
          <span className="hidden xl:inline">Reset</span>
        </button>

        <div className="mx-0.5 h-5 w-px bg-white/10" aria-hidden="true" />

        <button
          type="button"
          onClick={undo}
          disabled={!canUndoNow}
          title="Undo (Ctrl+Z)"
          aria-label="Undo"
          className="flex h-7 w-7 items-center justify-center rounded-md border border-white/[0.08] bg-[#151b28] text-slate-300 transition-colors hover:border-white/20 hover:text-slate-100 disabled:cursor-not-allowed disabled:opacity-35"
        >
          <Undo2 className="h-3.5 w-3.5" aria-hidden="true" />
        </button>

        <button
          type="button"
          onClick={redo}
          disabled={!canRedoNow}
          title="Redo (Ctrl+Shift+Z)"
          aria-label="Redo"
          className="flex h-7 w-7 items-center justify-center rounded-md border border-white/[0.08] bg-[#151b28] text-slate-300 transition-colors hover:border-white/20 hover:text-slate-100 disabled:cursor-not-allowed disabled:opacity-35"
        >
          <Redo2 className="h-3.5 w-3.5" aria-hidden="true" />
        </button>

        <div className="mx-0.5 h-5 w-px bg-white/10" aria-hidden="true" />

        <button
          type="button"
          onClick={() => void shareLink()}
          title="Copy shareable scene URL"
          className="flex h-7 items-center gap-1.5 rounded-md border border-white/[0.08] bg-[#151b28] px-2.5 text-xs font-medium text-slate-200 transition-colors hover:border-sky-400/40 hover:text-sky-300"
        >
          <Share2 className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Share</span>
        </button>

        <button
          type="button"
          onClick={() => setExportOpen(true)}
          title="Export GLB, OBJ, PLY, PNG, JSON (Ctrl+E)"
          className="flex h-7 items-center gap-1.5 rounded-md bg-amber-500 px-2.5 text-xs font-semibold text-[#090b10] shadow-sm shadow-amber-500/20 transition-colors hover:bg-amber-400"
        >
          <Download className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Export</span>
        </button>

        <button
          type="button"
          onClick={() => setShortcutsOpen(true)}
          title="Keyboard Shortcuts (?)"
          aria-label="Keyboard Shortcuts"
          className="flex h-7 w-7 items-center justify-center rounded-md border border-white/[0.08] bg-[#151b28] text-slate-300 transition-colors hover:border-amber-400/40 hover:text-amber-300"
        >
          <HelpCircle className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      </div>
    </header>
  );
}
