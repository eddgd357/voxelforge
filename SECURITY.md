# Security Policy

## Supported Versions

VoxelForge is actively maintained on the latest `1.x` release line. Security
fixes are applied to the `main` branch and released as patch updates.

| Version | Supported |
| ------- | --------- |
| 1.x     | Yes       |
| < 1.0   | No        |

## Security Model

VoxelForge is a **local-first** studio and zero-dependency Node.js CLI:

- **No backend or telemetry**: All voxel sculpting, Greedy Meshing, WebGL2
  rendering, and 3D exports (`GLB`, `OBJ`/`MTL`, `PLY`) execute entirely on the
  user's device.
- **Strict scene validation**: Both the browser studio and the CLI validate
  `.voxelforge.json` files against structural, coordinate-bound, and color
  constraints before constructing meshes or exporting geometry.
- **Zero third-party CLI runtime dependencies**: The compiled CLI bundle only
  imports Node.js built-in modules (`node:fs`, `node:path`, `node:process`),
  minimizing supply-chain exposure.

## Reporting a Vulnerability

If you discover a security vulnerability in VoxelForge—such as a malicious
`.voxelforge.json` scene causing unbounded memory allocation, path traversal in
CLI export output, or unsafe WebGL/DOM handling—please **do not** open a public
issue.

Instead, report it privately using GitHub Security Advisories:

- `https://github.com/eddgd357/voxelforge/security/advisories/new`

Please include:

1. A clear description of the vulnerability and its potential impact.
2. Minimal reproduction steps (for example, a sample `.voxelforge.json` file or
   CLI command).
3. Affected environment details (Node.js version, browser, OS).
4. Any suggested remediation or patch, if available.

## Response Timeline

- **Acknowledgment**: Within 72 hours of receiving your report.
- **Triage & Assessment**: Within 7 days, including severity classification and
  remediation plan.
- **Fix & Disclosure**: Coordinated disclosure once a fix has been tested and
  published.
