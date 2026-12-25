# Contributing to VoxelForge

Thank you for your interest in contributing to **VoxelForge**! Whether you are
reporting a bug, optimizing the Greedy Mesher, adding a procedural voxel preset,
improving WebGL2 shaders, or expanding the standalone Node.js CLI, your help is
welcome.

## Getting Started

### Prerequisites

- **Node.js** 20 or later
- **pnpm** 9 or 10 (`corepack enable` or `npm install -g pnpm`)
- A browser with **WebGL2** support for interactive studio development

### Local Setup

```bash
git clone https://github.com/<owner>/voxelforge.git
cd voxelforge
pnpm install
```

### Useful Development Commands

| Command | Description |
| --- | --- |
| `pnpm dev` | Launch the Vite development server for the 3D studio (`http://127.0.0.1:5176`) |
| `pnpm typecheck` | Run strict TypeScript type-checking across studio, core, CLI, and tests |
| `pnpm build:cli` | Compile the standalone zero-dependency Node.js CLI to `dist-cli/` |
| `pnpm test` | Run the Vitest test suite (run `pnpm build:cli` first so CLI tests execute against the latest build) |
| `pnpm build` | Build the production web studio bundle into `dist/` |
| `pnpm preview` | Preview the production web studio bundle locally |
| `pnpm cli -- --help` | Run the CLI directly from TypeScript source via `tsx` |

## Architecture Guidelines

VoxelForge separates platform-agnostic geometry/export logic from browser-only
rendering and React UI:

1. **`src/core/`** — Pure TypeScript data structures, voxel world storage,
   Greedy Meshing with baked per-vertex ambient occlusion, DDA raycasting,
   scene serialization & validation, procedural presets, and 3D exporters
   (`GLB`, `OBJ`/`MTL`, `PLY`). **Must remain browser-free** (no `window`,
   `document`, or WebGL imports) so the standalone Node.js CLI can bundle it
   with zero third-party runtime dependencies.
2. **`src/renderer/`** — Raw WebGL2 rendering pipeline (`VoxelWebGL2Engine`),
   custom GLSL ES 3.00 shaders, 1024×1024 directional shadow mapping with 3×3
   PCF soft shadows, ACES filmic tone mapping, orbit camera, and telemetry.
3. **`src/store/`, `src/export/` & `src/components/`** — Zustand state
   management (with 50-step undo/redo history), browser download wrappers, and
   the interactive React studio UI.
4. **`cli/`** — Standalone Node.js CLI using only Node built-in modules
   (`node:fs`, `node:path`, `node:process`) and relative imports from
   `../src/core/...`.

See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for deeper technical details.

## Coding Standards

- **Strict TypeScript**: Keep `strict`, `noUnusedLocals`, `noUnusedParameters`,
  and `noFallthroughCasesInSwitch` green at all times.
- **Zero-dependency CLI**: Never import third-party packages inside `cli/` or
  `src/core/`. Always use relative `../src/core/...` imports inside `cli/` so
  `tsconfig.cli.json` compiles cleanly to CommonJS.
- **Pure, idiomatic English**: Write all UI copy, CLI output, code comments,
  commit messages, and documentation in clear English.
- **No hardcoded local paths or personal identifiers**: Use repository-relative
  paths and `https://github.com/<owner>/voxelforge` placeholders in docs.
- **Deterministic tests**: Add unit tests in `tests/` for new meshing rules,
  validation edge cases, exporters, presets, or CLI flags.

## Submitting a Pull Request

1. Fork the repository and create a feature branch from `main`:
   ```bash
   git checkout -b feat/my-improvement
   ```
2. Make focused, well-tested changes.
3. Run the full verification sequence before pushing:
   ```bash
   pnpm typecheck
   pnpm build:cli
   pnpm test
   pnpm build
   ```
4. Open a pull request against `main` using the PR template and describe how
   you verified the change.

## Community Standards

All contributors and maintainers are expected to follow our
[Code of Conduct](CODE_OF_CONDUCT.md).
