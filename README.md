<div align="center">

![VoxelForge Hero Banner](docs/assets/hero-banner.png)

# VoxelForge

**Local-first 3D voxel sculpting studio, 6-axis Greedy Mesher with baked Ambient Occlusion, raw WebGL2 shadow-mapped renderer, and zero-dependency Node.js CLI for GLB / OBJ / PLY export.**

[![CI](https://img.shields.io/github/actions/workflow/status/eddgd357/voxelforge/ci.yml?branch=main&label=CI&style=flat-square)](https://github.com/eddgd357/voxelforge/actions/workflows/ci.yml)
[![License: MITNC-1.0 (No Claude)](https://img.shields.io/badge/License-MITNC--1.0_(No_Claude)-red.svg?style=flat-square)](LICENSE)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.7-3178c6.svg?style=flat-square&logo=typescript&logoColor=white)](tsconfig.json)
[![WebGL2](https://img.shields.io/badge/Renderer-Raw%20WebGL2-38bdf8.svg?style=flat-square)](src/renderer/VoxelWebGL2Engine.ts)
[![Zero-Dep CLI](https://img.shields.io/badge/CLI-Zero%20Runtime%20Deps-10b981.svg?style=flat-square)](cli/index.ts)

</div>

> **License notice (MIT + NO CLAUDE / `MITNC-1.0`):** This project uses the custom source-available **MIT + NO CLAUDE License (`MITNC-1.0`)** — free to use, modify, and redistribute for everyone **except** Anthropic, PBC, its affiliates, crawlers, training pipelines, and Claude models/products (see [LICENSE](LICENSE)).

---

## Why VoxelForge?

VoxelForge brings desktop-grade voxel modeling and asset export directly to your
browser and terminal without cloud lock-in, accounts, or heavy 3D engine
dependencies:

- **Interactive 3D Sculpting Studio**: Six precision tools (**Add**, **Carve**,
  **Paint**, **Eyedropper**, **3D Flood Fill**, and **2-Click Box Fill**),
  real-time **X / Y / Z Mirror Symmetry**, 16 curated swatches with **Emissive
  Glow** materials, and a 50-step undo/redo stack.
- **6-Axis Greedy Meshing + Baked AO**: Culls hidden interior faces, computes
  4-corner baked Ambient Occlusion with anisotropy-free diagonal flipping, and
  merges coplanar quads—cutting triangle counts by up to **69.8%** in
  milliseconds.
- **Raw WebGL2 Multi-Pass Renderer**: Custom GLSL ES 3.00 shaders with zero
  Three.js or Babylon.js overhead—featuring 1024×1024 orthographic shadow maps,
  3×3 PCF soft shadows, procedural atmospheric skies, 4 lighting moods
  (**Day**, **Golden**, **Night**, **Cyber**), ACES filmic tone mapping, and
  screen-space anti-aliased floor grids.
- **Production 3D Exports & Shareable URLs**: Export greedy-meshed geometry to
  binary **glTF 2.0 (`.glb`)**, **Wavefront (`.obj` + `.mtl`)**, **Stanford
  (`.ply`)**, lossless **PNG snapshots**, `.voxelforge.json` project files, or
  compact `#scene=` share URLs.
- **Standalone Zero-Dependency Node.js CLI**: Validate, inspect, benchmark
  Greedy Meshing, and batch-export `.glb`, `.obj`/`.mtl`, and `.ply` models in
  CI pipelines using only Node built-in modules (`node:fs`, `node:path`,
  `node:process`).

---

## Studio Gallery

| Alpine Christmas Cabin (`winterNight`) | Citadel Keep (`daylight`) | Valkyrie Interceptor (`cyberStudio`) |
| :---: | :---: | :---: |
| ![Alpine Christmas Cabin in VoxelForge Studio](docs/assets/studio-cabin.png) | ![Citadel Keep in VoxelForge Studio](docs/assets/studio-castle.png) | ![Valkyrie Interceptor in VoxelForge Studio](docs/assets/studio-starfighter.png) |

---

## Greedy Meshing & WebGL2 Shadow Pipeline

```mermaid
flowchart LR
  Grid["VoxelGrid\n(Sparse Coordinates + Bounds)"] --> Cull["6-Axis Face Culling\n(+X -X +Y -Y +Z -Z)"]
  Cull --> AO["4-Corner Baked AO\n(side1, side2, corner -> 0.35..1.0)"]
  AO --> Merge["2D Greedy Rectangle Merge\n(Key: Color + Emissive + AO)"]
  Merge --> Flip["Anisotropy-Free Triangulation\n(Diagonal Flip + CCW Winding)"]
  Flip --> Mesh["GreedyMeshResult\n(Positions, Normals, Colors, AO, Emissive, Indices)"]

  Mesh --> Shadow["Pass 1: Shadow Map\n(1024x1024 Ortho Depth FBO)"]
  Shadow --> Sky["Pass 2: Procedural Sky\n(Atmospheric Scatter + Sun Halo)"]
  Sky --> Main["Pass 3: Voxel Shading\n(3x3 PCF Shadows + Baked AO + ACES)"]
  Main --> Floor["Pass 4: Studio Floor\n(fwidth Grid + Contact Shadows)"]
  Floor --> Cursor["Pass 5: Hover Cursor\n(DDA Raycast Target Wireframe)"]

  Mesh --> Export["3D Asset Exporters\n(.glb / .obj + .mtl / .ply)"]
```

See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for a deep dive into the DDA
raycaster, AO lookup curve, GLSL ES 3.00 shader passes, and glTF 2.0 binary
chunk layout.

---

## Quick Start

### Prerequisites

- **Node.js** 20+
- **pnpm** 9+
- Any modern browser with **WebGL2** enabled

### Install & Launch the 3D Studio

```bash
git clone https://github.com/eddgd357/voxelforge.git
cd voxelforge
pnpm install
pnpm dev
```

Open `http://127.0.0.1:5176` to launch VoxelForge Studio.

### Build, Typecheck & Test

```bash
pnpm typecheck   # Strict TypeScript check across studio, core, CLI & tests
pnpm build:cli   # Compile standalone CLI to dist-cli/cli/index.js
pnpm test        # Run Vitest unit & CLI test suite
pnpm build       # Build static studio bundle into dist/
```

---

## Standalone CLI & 3D Export Examples

Run directly via `pnpm cli -- ...` during development, or execute the compiled
zero-dependency binary `node dist-cli/cli/index.js` (or `voxelforge` when
installed globally).

```bash
# 1. List all built-in procedural voxel scenes
pnpm cli -- presets

# 2. Export a procedural scene preset to a .voxelforge.json project file
pnpm cli -- presets --export christmas-cabin --out cabin.voxelforge.json

# 3. Validate scene schema, coordinate bounds, hex colors & lighting (exit 0 ok, 1 error)
pnpm cli -- validate cabin.voxelforge.json
pnpm cli -- validate cabin.voxelforge.json --json

# 4. Inspect scene dimensions, palette usage, emissive voxel count & lighting
pnpm cli -- inspect cabin.voxelforge.json

# 5. Benchmark 6-axis Greedy Meshing (voxels, naive vs greedy quads, reduction %, ms)
pnpm cli -- mesh-stats cabin.voxelforge.json

# 6. Export production 3D models ready for Blender, Unity, Unreal, Three.js & MeshLab
pnpm cli -- export-glb cabin.voxelforge.json --out cabin.glb
pnpm cli -- export-obj cabin.voxelforge.json --out cabin.obj   # writes cabin.obj + cabin.mtl
pnpm cli -- export-ply cabin.voxelforge.json --out cabin.ply
```

All commands support `--json` for deterministic machine-readable output in CI
and batch asset pipelines.

---

## Built-In Procedural Scenes

VoxelForge ships with **6 procedural voxel dioramas** built programmatically in
`src/core/generators/`. Every scene can be loaded in the studio or exported
from the CLI via `presets --export <id>`:

| Preset ID | Name | Category | Voxels | Naive Quads | Greedy Quads | Quad Reduction | Description |
| --- | --- | --- | ---: | ---: | ---: | ---: | --- |
| `christmas-cabin` | **Alpine Christmas Cabin** | Diorama | 2,537 | 4,518 | 2,235 | **50.5%** | Snow-covered cedar-log alpine chalet with steep snowy roof, glowing hearth windows, chimney smoke puffs, decorated Christmas tree, snowman, and garden fence. |
| `medieval-castle` | **Citadel Keep** | Architecture | 2,848 | 5,122 | 1,546 | **69.8%** | Crenellated medieval stone keep with four corner watchtowers, arched drawbridge gate, glowing torch sconces, fluttering crimson banner, and moat. |
| `scifi-starfighter` | **Valkyrie Interceptor** | Sci-Fi | 1,398 | 2,526 | 802 | **68.3%** | Swept-wing space interceptor hovering over a glowing hangar pad with neon-cyan cockpit canopy, wingtip laser cannons, and twin neon-rose plasma thrusters. |
| `bonsai-island` | **Sakura Sky Island** | Fantasy | 1,816 | 2,206 | 1,255 | **43.1%** | Floating craggy rock island with emerald moss terrace, cascading cyan waterfall, twisted cherry-blossom bonsai tree, and glowing stone lantern. |
| `cyber-mech` | **Aegis-09 Mech** | Mecha | 2,541 | 2,824 | 1,175 | **58.4%** | Articulated dark-steel bipedal combat mech with glowing amber optic visor, cyan reactor core, dual over-shoulder rail cannons, and energy shield. |
| `coastal-lighthouse` | **Cape Beacon Lighthouse** | Coastal | 2,368 | 3,322 | 1,245 | **62.5%** | Red-and-white striped stone lighthouse perched on a coastal cliff with glowing golden beacon lantern room, terracotta keeper cottage, pier, and foaming surf. |

---

## Keyboard Shortcuts & Viewport Controls

| Category | Shortcut | Action |
| --- | --- | --- |
| **Sculpting Tools** | `1` / `2` / `3` / `4` / `5` / `6` | Add / Carve / Paint / Eyedropper / Flood Fill / Box Fill |
| **Viewport Camera** | `Left Click` | Apply active sculpting tool |
| **Viewport Camera** | `Right Drag` or `Alt + Left Drag` | Orbit camera |
| **Viewport Camera** | `Middle Drag` or `Shift + Right Drag` | Pan camera |
| **Viewport Camera** | `Scroll Wheel` | Zoom in / out |
| **Symmetry & Scene** | `X` / `Y` / `Z` | Toggle Mirror X / Mirror Y / Mirror Z |
| **Symmetry & Scene** | `G` / `T` / `R` | Toggle floor grid / Toggle turntable / Reset camera view |
| **History & Modals** | `Ctrl+Z` / `Ctrl+Shift+Z` (`Ctrl+Y`) | Undo / Redo edit (up to 50 steps) |
| **History & Modals** | `Ctrl+E` / `?` / `Esc` | Open Export modal / Toggle Shortcuts modal / Cancel Box or close modal |

---

## Project Structure

```text
voxelforge/
├── .github/
│   ├── ISSUE_TEMPLATE/
│   │   ├── bug_report.md
│   │   └── feature_request.md
│   ├── PULL_REQUEST_TEMPLATE.md
│   └── workflows/
│       ├── ci.yml                # Typecheck -> build:cli -> test -> build
│       └── deploy.yml            # GitHub Pages static studio deployment
├── cli/
│   └── index.ts                  # Standalone zero-dependency Node.js CLI
├── docs/
│   ├── ARCHITECTURE.md           # Meshing, WebGL2 shaders & format internals
│   └── assets/                   # Hero banner & studio showcase captures
├── src/
│   ├── components/               # React 19 studio UI & modals
│   │   ├── ExportModal.tsx
│   │   ├── InspectorPanel.tsx
│   │   ├── ShortcutsModal.tsx
│   │   ├── ToastContainer.tsx
│   │   ├── ToolPalette.tsx
│   │   ├── TopBar.tsx
│   │   └── Viewport3D.tsx
│   ├── core/                     # Browser-free pure ES2022 geometry & I/O
│   │   ├── exporters/
│   │   │   ├── glbExporter.ts    # Binary glTF 2.0 (.glb)
│   │   │   ├── objExporter.ts    # Wavefront (.obj + .mtl)
│   │   │   └── plyExporter.ts    # Stanford Polygon (.ply)
│   │   ├── generators/           # 6 procedural voxel scene builders
│   │   │   ├── bonsaiIsland.ts
│   │   │   ├── builder.ts
│   │   │   ├── christmasCabin.ts
│   │   │   ├── coastalLighthouse.ts
│   │   │   ├── cyberMech.ts
│   │   │   ├── index.ts
│   │   │   ├── medievalCastle.ts
│   │   │   └── sciFiStarfighter.ts
│   │   ├── greedyMesher.ts       # 6-axis Greedy Mesher + 4-corner baked AO
│   │   ├── history.ts            # Immutable 50-step undo/redo state
│   │   ├── serialization.ts      # .voxelforge.json & base64url hash codec
│   │   ├── types.ts              # Shared domain types & curated palette
│   │   ├── validator.ts          # Schema, bounds & color validation
│   │   └── voxelGrid.ts          # Sparse grid, mirroring, flood/box, DDA raycast
│   ├── export/
│   │   └── exportManager.ts      # Browser downloads & PNG framebuffer capture
│   ├── renderer/
│   │   └── VoxelWebGL2Engine.ts  # 5-pass raw WebGL2 GLSL ES 3.00 engine
│   ├── store/
│   │   └── useVoxelStore.ts      # Zustand studio state & actions
│   ├── styles/
│   │   └── index.css             # Tailwind CSS v4 studio theme
│   ├── App.tsx
│   └── main.tsx
├── tests/                        # Vitest unit & CLI integration tests
├── CHANGELOG.md
├── CODE_OF_CONDUCT.md
├── CONTRIBUTING.md
├── LICENSE
├── SECURITY.md
├── package.json
├── tsconfig.cli.json
├── tsconfig.json
├── vite.config.ts
└── vitest.config.ts
```

---

## Roadmap

- [ ] **MagicaVoxel `.vox` import & export** for seamless interoperability with existing voxel libraries
- [ ] **Multi-chunk worlds** (`64³+`) with incremental per-chunk Greedy Re-Meshing
- [ ] **Optional bloom post-processing pass** for emissive lanterns, neon panels, and plasma thrusters
- [ ] **Region selection & transform gizmos** (move, rotate 90°, duplicate, and mirror selections)
- [ ] **Turntable GIF / WebM video capture** directly from the WebGL2 framebuffer
- [ ] **Batch CLI directory conversion** (`voxelforge batch-export`) with glTF mesh optimization reports

---

## Contributing & Community

Contributions of all sizes are welcome! Please read [CONTRIBUTING.md](CONTRIBUTING.md),
review our [Code of Conduct](CODE_OF_CONDUCT.md), and report security issues
privately following [SECURITY.md](SECURITY.md).

## License

Released under the [MIT + NO CLAUDE License (MITNC-1.0)](LICENSE) (source-available: MIT-style permissive rights for everyone except Anthropic, PBC and its affiliates). Copyright (c) 2026 VoxelForge Contributors.
