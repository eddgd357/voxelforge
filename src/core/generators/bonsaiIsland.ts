import type { VoxelScene } from '../types';
import { SceneBuilder } from './builder';

const SLATE = '#475569';
const STONE = '#94a3b8';
const STONE_LIGHT = '#cbd5e1';
const MOSS = '#22c55e';
const GRASS_DARK = '#15803d';
const CEDAR = '#92400e';
const DARK_BARK = '#78350f';
const WATER_BLUE = '#38bdf8';
const WATER_GLOW = '#22d3ee';
const FOAM = '#f1f5f9';
const SAKURA_LIGHT = '#fbcfe8';
const SAKURA_PINK = '#f472b6';
const SAKURA_ROSE = '#fb7185';
const VIOLET_SHADE = '#7c3aed';
const LANTERN_GLOW = '#fbbf24';

function buildChamferedPad(
  b: SceneBuilder,
  cx: number,
  y: number,
  cz: number,
  rx: number,
  rz: number,
  color: string,
): void {
  b.box(cx - rx, y, cz - rz, cx + rx, y, cz + rz, color);
  if (rx >= 2 && rz >= 2) {
    b.clear(cx - rx, y, cz - rz);
    b.clear(cx + rx, y, cz - rz);
    b.clear(cx - rx, y, cz + rz);
    b.clear(cx + rx, y, cz + rz);
  }
}

function buildSakuraPad(
  b: SceneBuilder,
  cx: number,
  cy: number,
  cz: number,
  rx: number,
  rz: number,
  accent: string,
): void {
  // Violet shadow underside
  buildChamferedPad(b, cx, cy - 1, cz, Math.max(1, rx - 1), Math.max(1, rz - 1), VIOLET_SHADE);
  // Wide lush sakura pink mid-canopy
  buildChamferedPad(b, cx, cy, cz, rx, rz, SAKURA_PINK);
  // Crisp rose front accent band
  b.box(cx - Math.max(1, rx - 2), cy, cz + rz, cx + Math.max(1, rx - 2), cy, cz + rz, accent);
  // Sunlit pale cherry blossom crown on top
  buildChamferedPad(b, cx, cy + 1, cz, Math.max(1, rx - 1), Math.max(1, rz - 1), SAKURA_LIGHT);
}

export function buildBonsaiIsland(): VoxelScene {
  const b = new SceneBuilder();

  // 1. Floating Craggy Rock Island (sculpted 2-voxel cliff strata tapering to spire at y = 3)
  buildChamferedPad(b, 0, 10, 0, 8, 7, STONE);
  buildChamferedPad(b, 0, 9, 0, 8, 7, STONE);
  buildChamferedPad(b, 0, 8, 0, 6, 5, SLATE);
  buildChamferedPad(b, 0, 7, 0, 6, 5, SLATE);
  buildChamferedPad(b, 0, 6, -1, 4, 3, SLATE);
  buildChamferedPad(b, 0, 5, -1, 4, 3, SLATE);
  b.box(-2, 4, -2, 1, 4, 0, SLATE);
  b.box(-1, 3, -1, 0, 3, -1, SLATE);
  // Hollow invisible center inside the thick stone strata to keep voxel count sleek
  b.clearBox(-4, 7, -3, 4, 9, 3);

  // Sculpted hanging rock stalactites & floating satellite sky rocks
  b.box(-6, 7, 2, -5, 8, 3, SLATE);
  b.set(-6, 6, 2, SLATE);
  b.box(5, 7, -4, 6, 8, -3, SLATE);
  b.set(6, 6, -4, SLATE);

  // Floating satellite pebble #1 (left)
  b.box(-12, 6, 4, -10, 7, 6, SLATE);
  b.box(-12, 8, 4, -10, 8, 6, MOSS);
  b.set(-11, 5, 5, SLATE);

  // Floating satellite pebble #2 (back-right)
  b.box(10, 8, -7, 11, 9, -6, STONE);
  b.box(10, 10, -7, 11, 10, -6, MOSS);
  b.set(10, 7, -6, SLATE);

  // 2. Emerald Moss Terrace & Zen Mound (y = 11..13)
  buildChamferedPad(b, 0, 11, 0, 8, 7, GRASS_DARK);
  buildChamferedPad(b, 0, 11, 0, 7, 6, MOSS);
  buildChamferedPad(b, -2, 12, -2, 4, 3, MOSS);
  b.box(-3, 13, -3, -1, 13, -1, GRASS_DARK);

  // 3. Spring Pond & Cascading Glowing Cyan Waterfall (y = 0..11)
  b.box(1, 11, -1, 5, 11, 5, WATER_BLUE);
  b.box(2, 11, 0, 4, 11, 4, WATER_GLOW, 0.72);
  b.box(2, 11, 5, 4, 11, 7, WATER_BLUE);
  b.set(3, 11, 6, FOAM);

  // Vertical cascading waterfall plunging all the way down to y = 0
  b.box(2, 1, 7, 2, 10, 7, WATER_BLUE);
  b.box(3, 1, 7, 3, 10, 7, WATER_GLOW, 0.78);
  b.box(4, 1, 7, 4, 10, 7, WATER_BLUE);
  b.set(3, 8, 8, FOAM);
  b.set(3, 4, 8, FOAM);

  // Swirling foaming splash pool at y = 0..1
  buildChamferedPad(b, 3, 0, 7, 3, 3, WATER_BLUE);
  b.box(2, 0, 6, 4, 0, 8, WATER_GLOW, 0.7);
  b.box(2, 1, 6, 4, 1, 8, FOAM);
  b.set(1, 1, 7, FOAM);
  b.set(5, 1, 7, FOAM);

  // Zen stepping stones leading from lantern to spring
  b.set(-3, 12, 3, STONE_LIGHT);
  b.set(-1, 12, 4, STONE_LIGHT);
  b.set(0, 12, 2, STONE_LIGHT);

  // 4. Glowing Traditional Stone Zen Lantern (Tōrō) at (-5, 12..16, 3)
  b.box(-6, 12, 2, -4, 12, 4, STONE);
  b.set(-5, 13, 3, SLATE);
  b.set(-5, 14, 3, LANTERN_GLOW, 0.96);
  b.box(-6, 15, 2, -4, 15, 4, STONE_LIGHT);
  b.set(-5, 16, 3, SLATE);

  // 5. Twisted Sculptural Cedar Bonsai Tree (y = 12..26)
  // Exposed gnarled roots gripping the moss mound
  b.line(-5, 12, -2, -2, 13, -2, DARK_BARK, 0);
  b.line(-2, 12, -5, -2, 13, -2, DARK_BARK, 0);
  b.line(0, 12, -1, -2, 13, -2, DARK_BARK, 0);

  // Main sweeping curved S-trunk
  b.line(-2, 13, -2, -4, 16, -3, CEDAR, 1);
  b.line(-4, 16, -3, -2, 19, -1, CEDAR, 1);
  b.line(-2, 19, -1, 1, 22, 0, CEDAR, 1);

  // Three asymmetric sculptural bonsai branches
  b.line(0, 21, 0, -2, 24, -1, DARK_BARK, 0);
  b.line(-1, 18, -1, 5, 19, 2, DARK_BARK, 0);
  b.line(5, 19, 2, 7, 20, 3, CEDAR, 0);
  b.line(-3, 17, -2, -7, 19, -4, DARK_BARK, 0);

  // 6. Layered Cloud-Pruned Sakura Cherry Blossom Canopies
  buildSakuraPad(b, -1, 25, -1, 5, 4, SAKURA_ROSE); // Main upper crown
  buildSakuraPad(b, 3, 23, 1, 4, 3, SAKURA_ROSE);  // Mid-right tier
  buildSakuraPad(b, 7, 20, 3, 4, 3, SAKURA_ROSE);  // Overhanging waterfall bough
  buildSakuraPad(b, -7, 20, -4, 3, 3, SAKURA_ROSE); // Left counterbalance bough

  // Falling sakura blossom petals suspended in mid-air
  const petals: Array<[number, number, number]> = [
    [8, 16, 5],
    [6, 13, 6],
    [1, 15, 6],
    [-4, 17, 2],
    [-9, 15, -1],
    [9, 18, 1],
  ];
  for (const [px, py, pz] of petals) {
    b.set(px, py, pz, SAKURA_LIGHT);
  }

  return b.toScene({
    id: 'bonsai-island',
    name: 'Sakura Sky Island',
    description:
      'Floating craggy sky island topped with an emerald moss terrace, cascading glowing cyan waterfall, twisted cherry-blossom cedar bonsai tree, and warm stone zen lantern.',
    lighting: {
      mood: 'daylight',
      sunAzimuth: 145,
      sunElevation: 54,
      aoStrength: 0.82,
      shadowStrength: 0.72,
      showGrid: true,
      autoRotate: false,
    },
  });
}
