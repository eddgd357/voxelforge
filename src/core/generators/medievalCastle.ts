import type { VoxelScene } from '../types';
import { SceneBuilder } from './builder';

const WATER_DEEP = '#2563eb';
const WATER_LIGHT = '#38bdf8';
const MOSS = '#22c55e';
const GRASS_DARK = '#15803d';
const STONE = '#94a3b8';
const STONE_LIGHT = '#cbd5e1';
const SLATE = '#475569';
const OBSIDIAN = '#1e293b';
const CEDAR = '#92400e';
const OAK = '#b45309';
const CRIMSON = '#dc2626';
const CRIMSON_DARK = '#991b1b';
const TORCH_GLOW = '#fbbf24';
const GOLD_TRIM = '#fde047';

export function buildMedievalCastle(): VoxelScene {
  const b = new SceneBuilder();

  // 1. Moat water basin (y = 0) surrounding the fortress island
  b.box(-13, 0, -13, 12, 0, 12, WATER_DEEP);
  // Crisp glacier shimmer channels in moat
  b.box(-11, 0, 10, -4, 0, 10, WATER_LIGHT);
  b.box(3, 0, 10, 10, 0, 10, WATER_LIGHT);
  b.box(-11, 0, -11, 10, 0, -11, WATER_LIGHT);
  b.box(-11, 0, -8, -11, 0, 7, WATER_LIGHT);
  b.box(10, 0, -8, 10, 0, 7, WATER_LIGHT);

  // Corner grassy bank islets
  b.box(-13, 1, -13, -12, 1, -12, GRASS_DARK);
  b.box(11, 1, -13, 12, 1, -12, GRASS_DARK);
  b.box(-13, 1, 11, -12, 1, 12, MOSS);
  b.box(11, 1, 11, 12, 1, 12, MOSS);

  // 2. Castle Island Cliff Skirt & Courtyard Deck (y = 1)
  b.clearBox(-9, 0, -9, 8, 0, 8); // Hollow invisible core under courtyard & tower bases
  b.box(-9, 1, -9, 8, 1, 8, STONE);
  b.box(-7, 1, -7, 6, 1, 6, STONE_LIGHT);
  // Mossy courtyard garden beds
  b.box(-7, 1, 3, -5, 1, 6, MOSS);
  b.box(4, 1, 3, 6, 1, 6, MOSS);

  // 3. Drawbridge & Moat Causeway (x = -2..1, z = 9..13)
  b.box(-2, 1, 9, 1, 1, 12, OAK);
  b.box(-3, 0, 12, 2, 0, 13, SLATE);
  b.box(-2, 1, 13, 1, 1, 13, STONE);
  for (let z = 9; z <= 12; z++) {
    b.set(-2, 2, z, CEDAR);
    b.set(1, 2, z, CEDAR);
  }
  b.set(-2, 3, 12, TORCH_GLOW, 0.95);
  b.set(1, 3, 12, TORCH_GLOW, 0.95);

  // 4. Outer Curtain Walls (x = -9..8, z = -9..8, y = 2..8)
  for (let y = 2; y <= 8; y++) {
    const wallCol = y === 2 || y === 8 ? SLATE : STONE;
    b.box(-9, y, -9, 8, y, -9, wallCol);
    b.box(-9, y, 8, 8, y, 8, wallCol);
    b.box(-9, y, -9, -9, y, 8, wallCol);
    b.box(8, y, -9, 8, y, 8, wallCol);
  }

  // Parapet crenellations (merlons) on all 4 curtain walls at y = 9
  for (let x = -6; x <= 5; x += 2) {
    b.set(x, 9, -9, STONE_LIGHT);
    b.set(x, 9, 8, STONE_LIGHT);
  }
  for (let z = -6; z <= 5; z += 2) {
    b.set(-9, 9, z, STONE_LIGHT);
    b.set(8, 9, z, STONE_LIGHT);
  }

  // 5. Grand Arched Gatehouse (x = -4..3, z = 7..9, y = 2..12)
  b.box(-4, 2, 7, 3, 11, 9, STONE);
  b.box(-4, 11, 7, 3, 11, 9, SLATE);
  for (let x = -4; x <= 3; x += 2) {
    b.set(x, 12, 9, STONE_LIGHT);
    b.set(x, 12, 7, STONE_LIGHT);
  }
  // Carve arched drawbridge portal (x = -2..1, y = 2..6, z = 7..9)
  b.clearBox(-2, 2, 7, 1, 5, 9);
  b.clearBox(-1, 6, 7, 0, 6, 9);
  // Portcullis iron teeth hanging from top of arch
  b.set(-2, 5, 8, OBSIDIAN);
  b.set(-1, 6, 8, OBSIDIAN);
  b.set(0, 6, 8, OBSIDIAN);
  b.set(1, 5, 8, OBSIDIAN);

  // Twin glowing torch sconces flanking the gatehouse arch
  b.set(-3, 5, 10, OBSIDIAN);
  b.set(-3, 6, 10, TORCH_GLOW, 0.98);
  b.set(2, 5, 10, OBSIDIAN);
  b.set(2, 6, 10, TORCH_GLOW, 0.98);

  // Hanging crimson heraldic banners on front gatehouse
  b.box(-4, 7, 10, -4, 9, 10, CRIMSON);
  b.set(-4, 8, 10, GOLD_TRIM);
  b.box(3, 7, 10, 3, 9, 10, CRIMSON);
  b.set(3, 8, 10, GOLD_TRIM);

  // 6. Four Corner Watchtowers with Crimson Turret Spires
  const towerOrigins: Array<[number, number]> = [
    [-10, -10],
    [6, -10],
    [-10, 6],
    [6, 6],
  ];

  for (const [tx, tz] of towerOrigins) {
    for (let y = 1; y <= 13; y++) {
      const col = y <= 2 || y === 13 ? SLATE : STONE;
      b.box(tx, y, tz, tx + 3, y, tz, col);
      b.box(tx, y, tz + 3, tx + 3, y, tz + 3, col);
      b.box(tx, y, tz, tx, y, tz + 3, col);
      b.box(tx + 3, y, tz, tx + 3, y, tz + 3, col);
    }

    // Arrow-slit embrasures
    const midX = tx < 0 ? tx : tx + 3;
    const midZ = tz < 0 ? tz : tz + 3;
    b.box(midX, 8, tz + 1, midX, 9, tz + 1, OBSIDIAN);
    b.box(tx + 1, 8, midZ, tx + 1, 9, midZ, OBSIDIAN);

    // Corbeled stone battlement rim at y = 14
    b.hollowBox(tx, 14, tz, tx + 3, 14, tz + 3, STONE_LIGHT);

    // Pointed crimson spire roof (y = 15..19)
    b.hollowBox(tx, 15, tz, tx + 3, 15, tz + 3, CRIMSON_DARK);
    b.box(tx + 1, 16, tz + 1, tx + 2, 17, tz + 2, CRIMSON);
    b.set(tx + 1, 18, tz + 1, CRIMSON);
    b.set(tx + 2, 18, tz + 2, CRIMSON);
    b.set(tx + 1, 19, tz + 1, GOLD_TRIM);
  }

  // 7. Central High Keep (x = -4..3, z = -5..2, y = 2..20)
  b.hollowBox(-4, 2, -5, 3, 19, 2, STONE);
  // Corner slate quoins reinforcing the keep
  b.box(-4, 2, -5, -4, 19, -5, SLATE);
  b.box(3, 2, -5, 3, 19, -5, SLATE);
  b.box(-4, 2, 2, -4, 19, 2, SLATE);
  b.box(3, 2, 2, 3, 19, 2, SLATE);

  // Keep roof deck & parapet merlons
  b.box(-4, 19, -5, 3, 19, 2, SLATE);
  for (let x = -4; x <= 3; x += 2) {
    b.set(x, 20, -5, STONE_LIGHT);
    b.set(x, 20, 2, STONE_LIGHT);
  }
  for (let z = -5; z <= 2; z += 2) {
    b.set(-4, 20, z, STONE_LIGHT);
    b.set(3, 20, z, STONE_LIGHT);
  }

  // Keep grand oak doorway facing courtyard
  b.box(-1, 2, 2, 0, 5, 2, CEDAR);

  // Glowing golden great-hall arched windows on all 4 sides
  b.box(-2, 11, 2, -2, 14, 2, TORCH_GLOW, 0.94);
  b.box(1, 11, 2, 1, 14, 2, TORCH_GLOW, 0.94);
  b.box(-2, 11, -5, -2, 14, -5, TORCH_GLOW, 0.9);
  b.box(1, 11, -5, 1, 14, -5, TORCH_GLOW, 0.9);
  b.box(-4, 12, -2, -4, 14, -1, TORCH_GLOW, 0.92);
  b.box(3, 12, -2, 3, 14, -1, TORCH_GLOW, 0.92);

  // Upper turret belfry & fluttering Crimson Royal Banner
  b.box(-2, 20, -3, 1, 22, 0, STONE);
  b.box(-2, 23, -3, 1, 23, 0, CRIMSON_DARK);
  b.box(0, 24, -1, 0, 29, -1, OAK);
  b.set(0, 30, -1, GOLD_TRIM);
  // Fluttering crimson banner streaming to +X
  b.box(1, 27, -1, 3, 29, -1, CRIMSON);
  b.box(4, 27, 0, 6, 29, 0, CRIMSON);
  b.box(2, 28, -1, 3, 28, -1, GOLD_TRIM);
  b.set(5, 28, 0, GOLD_TRIM);

  // Courtyard glowing brazier
  b.box(-1, 2, 4, 0, 2, 5, SLATE);
  b.set(-1, 3, 4, TORCH_GLOW, 0.98);
  b.set(0, 3, 5, TORCH_GLOW, 0.95);

  return b.toScene({
    id: 'medieval-castle',
    name: 'Citadel Keep',
    description:
      'Crenellated medieval stone fortress with four corner watchtowers, arched drawbridge gate, glowing torch sconces, fluttering crimson royal banner, and azure moat.',
    lighting: {
      mood: 'golden',
      sunAzimuth: 135,
      sunElevation: 32,
      aoStrength: 0.85,
      shadowStrength: 0.78,
      showGrid: true,
      autoRotate: false,
    },
  });
}
