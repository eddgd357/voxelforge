# Changelog

All notable changes to **VoxelForge** are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

## [1.0.0] - 2026-12-25

### Added

- **Core Voxel Engine (`src/core/`)**:
  - `VoxelGrid` with bounded sparse coordinate storage, X/Y/Z mirror symmetry,
    6-connected 3D flood fill, volumetric box fill, and exact Amanatides & Woo
    3D DDA raycasting with ground-plane fallback.
  - 6-axis **Greedy Mesher** (`buildGreedyMesh`) with hidden-face culling,
    4-corner baked per-vertex Ambient Occlusion, anisotropy-free quad diagonal
    flipping, emissive material preservation, and live reduction telemetry.
  - Schema validation (`validateScene`) and `.voxelforge.json` v1 serialization
    plus compact indexed-palette base64url `#scene=` URL hash sharing.
  - Six built-in procedural voxel presets: **Alpine Christmas Cabin**,
    **Citadel Keep**, **Valkyrie Interceptor**, **Sakura Sky Island**,
    **Aegis-09 Mech**, and **Cape Beacon Lighthouse**.
  - Standards-compliant 3D exporters for **binary glTF 2.0 (`.glb`)**,
    **Wavefront (`.obj` + `.mtl`)**, and **Stanford Polygon (`.ply`)**.
  - Immutable 50-step undo/redo history stack.
- **Raw WebGL2 Studio Renderer (`src/renderer/VoxelWebGL2Engine.ts`)**:
  - 5-pass GLSL ES 3.00 pipeline with zero external 3D library dependencies:
    1024×1024 orthographic shadow map, procedural atmospheric sky dome, 3×3 PCF
    soft shadows with baked AO and ACES filmic tone mapping, `fwidth`
    anti-aliased floor grid with contact shadows, and tool-tinted hover voxel
    preview.
  - Four curated lighting moods (`daylight`, `golden`, `winterNight`,
    `cyberStudio`), live sun azimuth/elevation/AO/shadow controls, turntable
    auto-rotate, HiDPI resize sync, and WebGL context-loss recovery.
- **Interactive React 19 Studio UI (`src/components/`, `src/store/`)**:
  - Six sculpting tools (`Add`, `Carve`, `Paint`, `Eyedropper`, `Fill`, `Box`),
    16-swatch curated palette with emissive glow toggle, live Greedy Meshing
    telemetry inspector, keyboard shortcuts modal, shareable URL copy, and
    multi-format export/import dialog (including lossless PNG snapshots).
- **Standalone Zero-Dependency Node.js CLI (`cli/index.ts`)**:
  - Commands: `help`, `presets`, `validate`, `inspect`, `mesh-stats`,
    `export-glb`, `export-obj` (writes `.obj` + sibling `.mtl`), and
    `export-ply`, with `--json` output support across all data commands.
- **Open-Source Documentation & Workflows**:
  - `README.md`, `docs/ARCHITECTURE.md`, `CONTRIBUTING.md`, `CODE_OF_CONDUCT.md`,
    `SECURITY.md`, `LICENSE` (MIT), GitHub Actions CI & Pages deployment
    workflows, and issue/PR templates.

[Unreleased]: https://github.com/eddgd357/voxelforge/compare/v1.0.0...HEAD
[1.0.0]: https://github.com/eddgd357/voxelforge/releases/tag/v1.0.0
