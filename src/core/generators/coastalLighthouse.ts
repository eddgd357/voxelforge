import type { VoxelScene } from '../types';
import { SceneBuilder } from './builder';

const OCEAN_DEEP = '#2563eb';
const OCEAN_MID = '#38bdf8';
const FOAM = '#f1f5f9';
const SLATE = '#475569';
const STONE = '#94a3b8';
const STONE_LIGHT = '#cbd5e1';
const GRASS_DARK = '#15803d';
const MOSS = '#22c55e';
const WHITE = '#f1f5f9';
const CRIMSON = '#dc2626';
const CRIMSON_DARK = '#991b1b';
const TERRACOTTA = '#c2410c';
const CEDAR = '#92400e';
const OAK = '#b45309';
const OBSIDIAN = '#1e293b';
const BEACON_GOLD = '#fbbf24';
const BEACON_CORE = '#fde047';

function buildOctagonLayer(
  b: SceneBuilder,
  cx: number,
  y: number,
  cz: number,
  r: number,
  color: string,
): void {
  b.box(cx - r, y, cz - r, cx + r, y, cz + r, color);
  if (r >= 2) {
    b.clear(cx - r, y, cz - r);
    b.clear(cx + r, y, cz - r);
    b.clear(cx - r, y, cz + r);
    b.clear(cx + r, y, cz + r);
  }
}

export function buildCoastalLighthouse(): VoxelScene {
  const b = new SceneBuilder();

  // 1. Deep Ocean Basin & Coastal Wave Bands (y = 0)
  b.box(-13, 0, -13, 12, 0, 12, OCEAN_DEEP);
  b.box(-13, 0, 10, 12, 0, 10, OCEAN_MID);
  b.box(-13, 0, -11, 12, 0, -11, OCEAN_MID);
  b.box(-12, 0, -8, -10, 0, 6, OCEAN_MID);
  b.box(10, 0, -6, 12, 0, 8, OCEAN_MID);

  // 2. Craggy Coastal Rock Headland Cliff (clean stepped solid terraces y = 1..5)
  b.box(-9, 1, -7, 10, 1, 6, SLATE);
  b.box(-8, 2, -6, 9, 2, 5, SLATE);
  b.box(-8, 3, -6, 9, 3, 5, STONE);
  b.box(-7, 4, -5, 9, 4, 4, STONE);
  // Chamfer cliff corners cleanly for natural headland profile
  for (let y = 1; y <= 3; y++) {
    b.clear(-9, y, -7);
    b.clear(10, y, -7);
    b.clear(-9, y, 6);
    b.clear(10, y, 6);
  }
  // Hollow invisible deep underside center of cliff at y = 0..1 to keep voxel budget crisp
  b.clearBox(-6, 0, -4, 7, 1, 3);

  // Hardy green coastal grass terrace crowning the headland (y = 5)
  b.box(-7, 5, -5, 9, 5, 4, GRASS_DARK);
  b.box(-6, 5, -4, 8, 5, 3, MOSS);

  // Foaming white surf crests breaking along the cliff waterline
  b.box(-10, 0, -6, -10, 0, 5, FOAM);
  b.box(-8, 0, 7, -3, 0, 7, FOAM);
  b.box(2, 0, 7, 9, 0, 7, FOAM);
  b.box(11, 0, -5, 11, 0, 4, FOAM);
  b.box(-7, 0, -8, 8, 0, -8, FOAM);
  b.box(-10, 1, -4, -10, 1, 3, FOAM);
  b.box(11, 1, -3, 11, 1, 2, FOAM);

  // 3. Weathered Cedar Boat Pier & Stone Cliff Stairway
  b.box(-2, 1, 7, 1, 1, 12, OAK);
  b.box(-2, 0, 8, -2, 2, 8, CEDAR);
  b.box(1, 0, 8, 1, 2, 8, CEDAR);
  b.box(-2, 0, 12, -2, 2, 12, CEDAR);
  b.box(1, 0, 12, 1, 2, 12, CEDAR);
  b.set(1, 3, 12, BEACON_GOLD, 0.94); // Pier bollard lantern

  // Stepped stone staircase climbing the cliff face
  b.box(-2, 2, 6, 1, 2, 6, STONE_LIGHT);
  b.box(-2, 3, 5, 1, 3, 5, STONE_LIGHT);
  b.box(-2, 4, 4, 1, 4, 4, STONE_LIGHT);
  b.box(-2, 5, 3, 1, 5, 3, STONE_LIGHT);

  // 4. Red-and-White Striped Octagonal Lighthouse Tower (cx = -3, cz = -1, y = 5..31)
  const tx = -3;
  const tz = -1;

  // Stone tower plinth (y = 5..6)
  buildOctagonLayer(b, tx, 5, tz, 3, SLATE);
  buildOctagonLayer(b, tx, 6, tz, 3, STONE);

  // Tapering striped masonry shaft (y = 7..21)
  for (let y = 7; y <= 21; y++) {
    const r = y <= 14 ? 3 : 2;
    const band = Math.floor((y - 7) / 3) % 2;
    const stripeColor = band === 0 ? WHITE : CRIMSON;
    buildOctagonLayer(b, tx, y, tz, r, stripeColor);
  }
  // Hollow clean rectangular inner core of lower tower to keep voxel count sleek
  b.clearBox(tx - 1, 7, tz - 1, tx + 1, 20, tz + 1);

  // Arched cedar doorway facing +Z (y = 6..9)
  b.box(tx - 1, 6, tz + 3, tx + 1, 8, tz + 3, CEDAR);
  b.set(tx, 9, tz + 3, OAK);
  b.set(tx, 9, tz + 4, BEACON_GOLD, 0.92);

  // Spiral porthole windows climbing the tower
  b.set(tx, 12, tz + 3, OBSIDIAN);
  b.set(tx, 13, tz + 3, BEACON_GOLD, 0.88);
  b.set(tx - 2, 16, tz, OBSIDIAN);
  b.set(tx - 2, 17, tz, BEACON_GOLD, 0.88);
  b.set(tx, 19, tz - 2, OBSIDIAN);

  // Cantilevered Slate Gallery Observation Deck & Iron Railing (y = 22..23)
  buildOctagonLayer(b, tx, 22, tz, 3, SLATE);
  // Corner and edge railing bollards at y = 23
  for (const dx of [-3, 0, 3]) {
    for (const dz of [-3, 0, 3]) {
      if (Math.abs(dx) === 3 && Math.abs(dz) === 3) continue;
      if (dx === 0 && dz === 0) continue;
      b.set(tx + dx, 23, tz + dz, OBSIDIAN);
    }
  }
  b.set(tx - 2, 23, tz - 2, OBSIDIAN);
  b.set(tx + 2, 23, tz - 2, OBSIDIAN);
  b.set(tx - 2, 23, tz + 2, OBSIDIAN);
  b.set(tx + 2, 23, tz + 2, OBSIDIAN);

  // 5. Glowing Golden Rotating Fresnel Beacon Lantern Room (y = 24..26)
  b.box(tx - 1, 24, tz - 1, tx + 1, 26, tz + 1, BEACON_GOLD, 0.98);
  b.set(tx, 25, tz + 1, BEACON_CORE, 1.0);
  b.set(tx, 25, tz - 1, BEACON_CORE, 1.0);
  b.set(tx + 1, 25, tz, BEACON_CORE, 1.0);
  b.set(tx - 1, 25, tz, BEACON_CORE, 1.0);

  // Slender obsidian corner mullions framing the lantern room
  for (const [mx, mz] of [
    [tx - 2, tz - 2],
    [tx + 2, tz - 2],
    [tx - 2, tz + 2],
    [tx + 2, tz + 2],
  ] as const) {
    b.box(mx, 24, mz, mx, 26, mz, OBSIDIAN);
  }

  // Domed Crimson Cupola Roof & Lightning Rod Spire (y = 27..31)
  buildOctagonLayer(b, tx, 27, tz, 2, CRIMSON_DARK);
  b.box(tx - 1, 28, tz - 1, tx + 1, 28, tz + 1, CRIMSON);
  b.set(tx, 29, tz, CRIMSON);
  b.set(tx, 30, tz, STONE_LIGHT);
  b.set(tx, 31, tz, BEACON_CORE, 0.92);

  // 6. Keeper's Stone Cottage nestled beside the Lighthouse (x = 2..8, z = -4..2, y = 6..12)
  b.hollowBox(2, 6, -4, 8, 9, 2, WHITE);
  b.box(2, 6, -4, 8, 6, 2, STONE);
  // Cozy oak door & warm glowing golden cottage windows
  b.box(5, 6, 2, 6, 8, 2, OAK);
  b.box(3, 7, 2, 3, 8, 2, BEACON_GOLD, 0.94);
  b.box(8, 7, -2, 8, 8, 0, BEACON_GOLD, 0.94);
  b.box(4, 7, -4, 6, 8, -4, BEACON_GOLD, 0.9);

  // Pitched Terracotta Tile Roof (ridge along X from x = 1..9)
  for (let step = 0; step <= 3; step++) {
    const y = 10 + step;
    const zFront = 3 - step;
    const zBack = -5 + step;
    b.box(1, y, zFront, 9, y, zFront, TERRACOTTA);
    b.box(1, y, zBack, 9, y, zBack, TERRACOTTA);
    if (zBack + 1 <= zFront - 1) {
      b.box(2, y, zBack + 1, 2, y, zFront - 1, WHITE);
      b.box(8, y, zBack + 1, 8, y, zFront - 1, WHITE);
    }
  }
  // Cottage stone chimney
  b.box(6, 10, -3, 7, 14, -2, STONE);
  b.set(6, 15, -3, SLATE);

  // 7. Two soaring white coastal seagulls near the beacon
  b.set(5, 25, 4, WHITE);
  b.set(4, 26, 4, WHITE);
  b.set(6, 26, 4, WHITE);

  b.set(-10, 22, -6, WHITE);
  b.set(-11, 23, -6, WHITE);
  b.set(-9, 23, -6, WHITE);

  return b.toScene({
    id: 'coastal-lighthouse',
    name: 'Cape Beacon Lighthouse',
    description:
      'Red-and-white striped stone lighthouse on a craggy coastal cliff with a glowing golden Fresnel beacon lantern room, terracotta-roofed keeper cottage, wooden boat pier, and foaming ocean surf.',
    lighting: {
      mood: 'golden',
      sunAzimuth: 115,
      sunElevation: 26,
      aoStrength: 0.84,
      shadowStrength: 0.76,
      showGrid: true,
      autoRotate: false,
    },
  });
}
