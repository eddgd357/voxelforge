# VoxelForge Architecture

VoxelForge is designed as a **local-first 3D voxel creation engine** with a
clean boundary between platform-agnostic geometry/export algorithms and
browser-only WebGL2 rendering and UI. This separation allows the exact same
Greedy Mesher, scene validator, procedural generators, and 3D exporters to power
both the interactive browser studio and the standalone zero-dependency Node.js
CLI.

---

## 1. Layered System Overview

```mermaid
flowchart TB
  subgraph Core["src/core/ (Pure ES2022 — Zero DOM / Zero Node Globals)"]
    Types["types.ts\nDomain types & palette"]
    Grid["voxelGrid.ts\nVoxelGrid + Amanatides-Woo 3D DDA"]
    Mesher["greedyMesher.ts\n6-Axis Greedy Mesher + Baked 4-Corner AO"]
    Valid["validator.ts & serialization.ts\nSchema checks, JSON & Compact URL Hash"]
    Gens["generators/\n6 Procedural Voxel Scenes"]
    Exporters["exporters/\nglTF 2.0 (.glb), Wavefront (.obj/.mtl), Stanford (.ply)"]
    Hist["history.ts\n50-Step Immutable Undo/Redo Stack"]
  end

  subgraph Studio["Browser Studio (React 19 + Zustand + Raw WebGL2)"]
    Store["src/store/useVoxelStore.ts\nCentral Reactive State"]
    Engine["src/renderer/VoxelWebGL2Engine.ts\n5-Pass GLSL ES 3.00 Renderer"]
    UI["src/components/\nTopBar, ToolPalette, Viewport3D, InspectorPanel, Modals"]
    ExportMgr["src/export/exportManager.ts\nBlob Download & PNG Framebuffer Capture"]
  end

  subgraph CLI["Standalone Zero-Dependency Node.js CLI"]
    CliBin["cli/index.ts -> dist-cli/cli/index.js\nOnly node:fs, node:path, node:process"]
  end

  Grid --> Mesher
  Gens --> Grid
  Mesher --> Exporters
  Valid --> Store
  Hist --> Store
  Mesher --> Store
  Store --> Engine
  Store --> UI
  Exporters --> ExportMgr

  Valid --> CliBin
  Gens --> CliBin
  Grid --> CliBin
  Mesher --> CliBin
  Exporters --> CliBin
```

### Key Architectural Invariant

Nothing inside `src/core/` may reference `window`, `document`, `WebGL2RenderingContext`,
`Buffer`, or Node built-ins. Even UTF-8 encoding/decoding and base64url hashing
in `src/core/serialization.ts` are implemented in pure ES2022 TypeScript. As a
result, `tsconfig.cli.json` compiles `cli/` and `src/core/` into a self-contained
CommonJS bundle with zero external runtime dependencies.

---

## 2. Voxel Storage & 3D DDA Raycasting (`src/core/voxelGrid.ts`)

### Sparse Coordinate Storage

`VoxelGrid` stores occupied voxels in a `Map<string, VoxelEntry>` keyed by
integer coordinate triples (`"x,y,z"`), constrained to an explicit integer
bounding box (`DEFAULT_BOUNDS`: `x, z ∈ [-16, 15]`, `y ∈ [0, 31]`).

- **Mirror symmetry (`applyMirrored`)**: Reflects edits across any combination
  of X, Y, and Z bounds centers while deduplicating symmetric hits on center
  planes.
- **3D Flood Fill (`floodFill3D`)**: 6-connected breadth-first region recoloring
  capped at 4,096 voxels per stroke for predictable latency.
- **Box Fill (`fillBox`)**: Axis-aligned volumetric placement or carving clamped
  to scene bounds.

### Amanatides & Woo 3D DDA Raycasting (`raycastVoxels`)

Interactive sculpting requires pixel-exact face identification without triangle
barycentric ambiguity:

1. Perform a slab AABB intersection against the voxel grid bounds to find the
   entry interval `[tEnter, tExit]` and outer entry face normal.
2. Step cell-by-cell along the ray using exact `tMaxX / tMaxY / tMaxZ` and
   `tDeltaX / tDeltaY / tDeltaZ` increments until hitting an occupied voxel.
3. Return both `voxel` (the hit solid cell for **Carve**, **Paint**, **Fill**,
   and **Eyedropper**) and `adjacent` (the neighboring empty cell along the hit
   face normal for **Add** and **Box**).
4. If the ray exits the grid without hitting a solid voxel and points downward
   (`dy < 0`), fall back cleanly to intersecting the `y = bounds.minY` studio
   ground plane so users can start building directly on an empty floor.

---

## 3. Greedy Meshing & Baked Ambient Occlusion (`src/core/greedyMesher.ts`)

Rendering each voxel as 6 separate quads (12 triangles) wastes vertices on
hidden interior faces and creates thousands of coplanar triangles. VoxelForge's
`buildGreedyMesh` collapses adjacent coplanar faces while preserving crisp
crevice shading.

### Pipeline Stages

1. **Tight Bounds & Dense Volume Cache**: Computes the occupied bounding box of
   the scene. When the padded volume `(sx × sy × sz)` fits within `262,144`
   cells, occupancy and material pointers are packed into flat typed arrays for
   O(1) neighbor queries; larger sparse worlds seamlessly fall back to map
   lookups.
2. **6-Axis Sweeping & Hidden-Face Culling**: Sweeps slice-by-slice across all
   six face directions (`+X, -X, +Y, -Y, +Z, -Z`). Each `FaceSpec` pairs
   `(uAxis, vAxis)` such that `e_u × e_v === normal`, guaranteeing consistent
   outward counter-clockwise triangle winding. Any face whose neighbor along
   the face normal is solid is immediately culled.
3. **4-Corner Baked Ambient Occlusion**: For each visible face, the mesher
   samples three neighbors in the adjacent empty slice (`side1`, `side2`,
   `corner`) around every vertex corner:
   ```text
   level = (side1 && side2) ? 0 : 3 - (side1 + side2 + corner)
   ao    = [0.35, 0.58, 0.78, 1.0][level]
   ```
4. **2D Mask Packing & Greedy Rectangle Merging**: Each visible slice cell is
   keyed by `color | quantizedEmissive | aoPacked` (4 corners × 2 bits). The
   2D sweep expands maximal width `w` along `u` and maximal height `h` along
   `v` where every cell shares the exact same key, emitting a single quad (4
   vertices, 2 triangles) and clearing the merged mask region.
5. **Anisotropy-Free Diagonal Flip**: When triangulating a quad, if
   `ao0 + ao2 < ao1 + ao3`, the quad diagonal is flipped so linear barycentric
   interpolation remains visually symmetric in concave corners.
6. **Telemetry Reporting**: Returns typed attribute buffers (`positions`,
   `normals`, `colors`, `ao`, `emissive`, `indices`) alongside real-time metrics
   (`voxelCount`, `naiveQuadCount`, `greedyQuadCount`, `triangleCount`,
   `vertexCount`, `reductionPercent`, `buildTimeMs`).

---

## 4. Raw WebGL2 Rendering Pipeline (`src/renderer/VoxelWebGL2Engine.ts`)

VoxelForge renders directly on **WebGL2 (GLSL ES 3.00)** with zero external 3D
engine dependencies (no Three.js or Babylon.js). Matrix math (`perspective`,
`ortho`, `lookAt`, `multiply`, `invert`) runs on pre-allocated `Float32Array`
scratch buffers to avoid per-frame garbage collection.

```mermaid
flowchart LR
  Mesh["GreedyMeshResult\n(VBOs + EBO)"] --> Pass1["Pass 1: Shadow Map\n1024×1024 Ortho Depth FBO"]
  Pass1 --> Pass2["Pass 2: Sky Dome\nFullscreen Procedural Atmosphere"]
  Pass2 --> Pass3["Pass 3: Voxel Geometry\n3×3 PCF Shadows + Baked AO + ACES"]
  Pass3 --> Pass4["Pass 4: Floor Grid\nfwidth Anti-Aliased Grid + Floor Shadow"]
  Pass4 --> Pass5["Pass 5: Hover Cursor\nTranslucent Fill + Wireframe Cube"]
```

### Pass Details

- **Pass 1 — Directional Shadow Map**: Renders voxel positions from an
  orthographic sun camera into a `1024×1024` depth texture (`uShadowMap`) sized
  dynamically to the scene's bounding sphere.
- **Pass 2 — Procedural Atmospheric Sky**: Draws a single full-screen triangle
  without vertex buffers, unprojecting NDC coordinates via `uInvViewProj` to
  blend zenith/horizon/ground gradients, a soft horizon glow band, directional
  solar/lunar scattering, and a subtle studio vignette.
- **Pass 3 — Voxel Shading**:
  - Converts sRGB vertex colors to linear light (`pow(vColor, 2.2)`).
  - Applies normal-offset bias and a **3×3 PCF kernel** against `uShadowMap`
    scaled by `uShadowStrength`.
  - Modulates sky/ground hemisphere ambient light and a subtle counter-fill
    light by the baked per-vertex AO (`uAoStrength`), plus Blinn-Phong satin
    highlights.
  - Adds self-illuminating **emissive radiance** (`vEmissive`) so lanterns,
    lava, neon accents, and thrusters stay vibrant across all moods.
  - Applies gentle distance aerial perspective fog, **ACES filmic tone
    mapping**, and sRGB gamma encoding (`pow(mapped, 1/2.2)`).
- **Pass 4 — Studio Floor & Contact Shadows**: Computes crisp screen-space
  derivative (`fwidth`) minor (1-unit) and major (4-unit) grid lines with
  colored X/Z origin axes and a 3×3 PCF shadow catcher on the floor plane.
- **Pass 5 — Hover Voxel Preview**: Highlights the active raycast target cell
  using a translucent box fill and wireframe cube tinted to the active tool
  (crimson for Carve, amber for Eyedropper, swatch color for Add/Paint/Box).

### Resilience & Capture

- Initialized with `preserveDrawingBuffer: true` so lossless PNG snapshots can
  be captured directly from the live framebuffer.
- Tracks viewport resizing with `ResizeObserver` and HiDPI pixel ratios.
- Listens to `webglcontextlost` and `webglcontextrestored` events to recover
  GPU resources automatically if the graphics driver resets.

---

## 5. Scene Format, Validation & URL Sharing

### `.voxelforge.json` (Schema v1)

Every saved or generated scene conforms to `VoxelScene`:

- `version`: `1`
- `id` and `name` (plus optional `description`)
- `bounds`: `{ minX, maxX, minY, maxY, minZ, maxZ }`
- `voxels`: sorted array of `{ x, y, z, color, emissive? }`
- `lighting`: `{ mood, sunAzimuth, sunElevation, aoStrength, shadowStrength, showGrid, autoRotate }`

`validateScene()` (`src/core/validator.ts`) returns structured
`ValidationDiagnostic` records distinguishing hard `error` diagnostics (invalid
version, malformed bounds, non-integer coordinates, invalid `#rrggbb` colors,
out-of-range emissive or lighting values) from non-fatal `warning` diagnostics
(empty scene, out-of-bounds voxels clipped on load, duplicate coordinates, or
unusually large volumes).

### Compact URL Hash Encoding (`src/core/serialization.ts`)

`encodeSceneToHash()` deduplicates `(color, emissive)` pairs into a compact
palette table `p` and packs voxels into a flat integer stream `[x, y, z, paletteIdx, ...]`,
then encodes the UTF-8 payload using URL-safe base64url. `decodeSceneFromHash()`
accepts raw tokens, `#<token>`, or `#scene=<token>`, validates the unpacked
payload, and rejects malformed links safely.

---

## 6. Standards-Compliant 3D Exporters (`src/core/exporters/`)

All three exporters operate directly on `GreedyMeshResult`, ensuring exported
3D models inherit the exact quad reductions and clean outward normals computed
by the Greedy Mesher:

| Format | Module | Key Specification Details |
| --- | --- | --- |
| **glTF 2.0 Binary (`.glb`)** | `glbExporter.ts` | Little-endian 12-byte GLB header + 4-byte aligned `JSON` (`0x20`-padded) and `BIN` (`0x00`-padded) chunks; `POSITION` (with exact `min`/`max`), `NORMAL`, IEC 61966-2-1 linear `COLOR_0`, `UNSIGNED_INT` indices, and PBR metallic-roughness material |
| **Wavefront (`.obj` + `.mtl`)** | `objExporter.ts` | Deduplicated vertex normals (`vn`), faces grouped deterministically by quantized color + emissive material (`usemtl`), paired with a sibling `.mtl` library defining `Ka`, `Kd`, `Ke`, `Ks`, `Ns` |
| **Stanford Polygon (`.ply`)** | `plyExporter.ts` | ASCII 1.0 header and geometry storing per-vertex `x y z nx ny nz red green blue` and 3-vertex triangle face records |

---

## 7. Standalone Zero-Dependency CLI (`cli/index.ts`)

The CLI imports exclusively from Node built-in modules (`node:fs`, `node:path`,
`node:process`) and relative `../src/core/...` modules:

- Compiled via `pnpm build:cli` (`tsc -p tsconfig.cli.json`) to
  `dist-cli/cli/index.js` and exposed as the `"voxelforge"` binary in
  `package.json`.
- Supports `--json` across all data-producing commands (`presets`, `validate`,
  `inspect`, `mesh-stats`, `export-glb`, `export-obj`, `export-ply`) for
  scripted asset pipelines and CI verification.
- Uses predictable exit codes (`0` on success, `1` on validation, I/O, or
  argument errors) and writes human-readable errors to `stderr`.
