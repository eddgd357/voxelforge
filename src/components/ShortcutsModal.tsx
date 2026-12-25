import { useEffect, useId, useRef } from 'react';
import { Keyboard, X } from 'lucide-react';
import { ModalDialog } from '@/components/ModalDialog';
import { useVoxelStore } from '@/store/useVoxelStore';

interface ShortcutGroup {
  title: string;
  items: Array<{ keys: string[]; label: string }>;
}

const SHORTCUT_GROUPS: ShortcutGroup[] = [
  {
    title: 'Sculpting Tools',
    items: [
      { keys: ['1'], label: 'Add Voxel' },
      { keys: ['2'], label: 'Carve Voxel' },
      { keys: ['3'], label: 'Paint Surface' },
      { keys: ['4'], label: 'Eyedropper Sample' },
      { keys: ['5'], label: 'Flood Fill Region' },
      { keys: ['6'], label: 'Box Fill (2 Clicks)' },
    ],
  },
  {
    title: 'Camera & Viewport',
    items: [
      { keys: ['Left Click'], label: 'Sculpt / Apply Tool' },
      { keys: ['Right Drag'], label: 'Orbit Camera' },
      { keys: ['Alt', 'Left Drag'], label: 'Orbit Camera (Alt)' },
      { keys: ['Middle Drag'], label: 'Pan Camera' },
      { keys: ['Shift', 'Right Drag'], label: 'Pan Camera (Alt)' },
      { keys: ['Scroll Wheel'], label: 'Zoom In / Out' },
    ],
  },
  {
    title: 'Symmetry & Scene',
    items: [
      { keys: ['X'], label: 'Toggle Mirror X' },
      { keys: ['Y'], label: 'Toggle Mirror Y' },
      { keys: ['Z'], label: 'Toggle Mirror Z' },
      { keys: ['G'], label: 'Toggle Floor Grid' },
      { keys: ['T'], label: 'Toggle Turntable' },
      { keys: ['R'], label: 'Reset Camera View' },
    ],
  },
  {
    title: 'History & Workspace',
    items: [
      { keys: ['Ctrl', 'Z'], label: 'Undo Edit' },
      { keys: ['Ctrl', 'Shift', 'Z'], label: 'Redo Edit' },
      { keys: ['Ctrl', 'Y'], label: 'Redo Edit (Alt)' },
      { keys: ['Ctrl', 'E'], label: 'Open Export Studio' },
      { keys: ['?'], label: 'Toggle Shortcuts' },
      { keys: ['Esc'], label: 'Close Modal / Cancel Box' },
    ],
  },
];

export function ShortcutsModal() {
  const open = useVoxelStore((s) => s.shortcutsOpen);
  const setOpen = useVoxelStore((s) => s.setShortcutsOpen);
  const titleId = useId();
  const closeButtonRef = useRef<HTMLButtonElement | null>(null);

  // Ensure the native HTML `autofocus` attribute exists for `dialog.showModal()` focusing steps
  useEffect(() => {
    closeButtonRef.current?.setAttribute('autofocus', '');
  }, []);

  return (
    <ModalDialog
      open={open}
      onClose={() => setOpen(false)}
      ariaLabelledBy={titleId}
      maxWidth="42rem"
    >
      <div className="flex shrink-0 items-center justify-between border-b border-white/[0.08] px-5 py-3.5">
        <div className="flex items-center gap-2.5">
          <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-amber-500/15 text-amber-400">
            <Keyboard className="h-4 w-4" aria-hidden="true" />
          </div>
          <div>
            <h1
              id={titleId}
              className="text-sm font-semibold tracking-tight text-slate-100"
            >
              Keyboard Shortcuts &amp; Viewport Controls
            </h1>
            <p className="text-[11px] text-slate-400">
              Rapid studio hotkeys for sculpting, symmetry, and camera navigation
            </p>
          </div>
        </div>
        <button
          ref={closeButtonRef}
          type="button"
          autoFocus
          onClick={() => setOpen(false)}
          aria-label="Close shortcuts modal"
          className="rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-white/10 hover:text-slate-100"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      <div className="grid min-h-0 flex-1 grid-cols-1 gap-4 overflow-y-auto p-5 sm:grid-cols-2">
        {SHORTCUT_GROUPS.map((group) => (
          <div
            key={group.title}
            className="rounded-lg border border-white/[0.07] bg-[#151b28]/70 p-3.5"
          >
            <h2 className="mb-2.5 text-[10px] font-semibold uppercase tracking-[0.12em] text-amber-400/90">
              {group.title}
            </h2>
            <ul className="space-y-2">
              {group.items.map((item) => (
                <li
                  key={item.label}
                  className="flex items-center justify-between gap-2 text-xs"
                >
                  <span className="text-slate-300">{item.label}</span>
                  <div className="flex shrink-0 items-center gap-1">
                    {item.keys.map((key, idx) => (
                      <span key={`${item.label}-${key}`} className="flex items-center gap-1">
                        {idx > 0 && (
                          <span className="text-[10px] text-slate-500" aria-hidden="true">
                            +
                          </span>
                        )}
                        <kbd className="rounded border border-white/15 bg-[#090b10] px-1.5 py-0.5 font-mono text-[10px] font-medium text-sky-300 shadow-inner">
                          {key}
                        </kbd>
                      </span>
                    ))}
                  </div>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>

      <div className="flex shrink-0 items-center justify-between border-t border-white/[0.08] bg-[#090b10]/50 px-5 py-2.5 text-[11px] text-slate-400">
        <span>Tip: Press Esc at any time to cancel an active Box Fill corner.</span>
        <button
          type="button"
          onClick={() => setOpen(false)}
          className="rounded-md bg-white/[0.07] px-3 py-1 text-xs font-medium text-slate-200 transition-colors hover:bg-white/[0.14]"
        >
          Done
        </button>
      </div>
    </ModalDialog>
  );
}
