import type { VoxelScene } from '../types';
import { SceneBuilder } from './builder';

const SNOW = '#f1f5f9';
const SNOW_SHADE = '#e2e8f0';
const ICE_DRIP = '#bae6fd';
const EARTH = '#334155';
const STONE = '#94a3b8';
const SLATE = '#475569';
const CEDAR = '#92400e';
const DARK_WOOD = '#78350f';
const OAK = '#b45309';
const PINE = '#15803d';
const SPRUCE = '#166534';
const CRIMSON = '#dc2626';
const COBALT = '#2563eb';
const VIOLET = '#7c3aed';
const OBSIDIAN = '#1e293b';
const CARROT = '#f97316';
const SMOKE_LIGHT = '#e2e8f0';
const SMOKE_MID = '#cbd5e1';
const GLOW_GOLD = '#fbbf24';
const GLOW_STAR = '#fde047';
const GLOW_RUBY = '#fb7185';
const GLOW_CYAN = '#22d3ee';

export function buildChristmasCabin(): VoxelScene {
  const b = new SceneBuilder();

  // 1. Crisp chamfered snow-covered diorama base (y = 0) with slate rim edge
  b.box(-13, 0, -11, 12, 0, 11, SNOW);
  b.box(-11, 0, -12, 10, 0, 12, SNOW);
  // Subtle frozen-earth diorama plinth bevel on outer front/side borders
  b.box(-11, 0, 12, 10, 0, 12, EARTH);
  b.box(-11, 0, -12, 10, 0, -12, EARTH);
  b.box(-13, 0, -11, -13, 0, 11, EARTH);
  b.box(12, 0, -11, 12, 0, 11, EARTH);

  // Sculpted layered snowdrifts in back & outer corners (y = 1..2)
  b.box(-12, 1, -11, -8, 1, -6, SNOW);
  b.box(-11, 2, -10, -9, 2, -8, SNOW_SHADE);
  b.box(4, 1, -11, 11, 1, -6, SNOW);
  b.box(6, 2, -10, 10, 2, -8, SNOW_SHADE);
  b.box(-12, 1, 5, -10, 1, 9, SNOW);
  b.box(9, 1, -4, 11, 1, 1, SNOW);

  // Clean cobblestone garden walkway from front porch steps to garden gate
  b.box(-5, 0, 7, -3, 0, 9, STONE);
  b.box(-4, 0, 10, -2, 0, 11, STONE);
  b.set(-4, 0, 8, SLATE);
  b.set(-3, 0, 10, SLATE);

  // 2. Cedar-Log Alpine Cabin (x = -10..1, z = -6..4, y = 1..16)
  // Stone plinth foundation (y = 1)
  b.box(-10, 1, -6, 1, 1, 4, STONE);
  b.set(-10, 1, -6, SLATE);
  b.set(1, 1, -6, SLATE);
  b.set(-10, 1, 4, SLATE);
  b.set(1, 1, 4, SLATE);

  // Cedar-log walls (y = 2..8) with dark-timber lower/upper beams & protruding notched corners
  for (let y = 2; y <= 8; y++) {
    const logColor = y === 2 || y === 5 || y === 8 ? DARK_WOOD : CEDAR;
    b.box(-10, y, -6, 1, y, -6, logColor);
    b.box(-10, y, 4, 1, y, 4, logColor);
    b.box(-10, y, -6, -10, y, 4, logColor);
    b.box(1, y, -6, 1, y, 4, logColor);

    // Protruding interlocking corner log notches aligned with timber beams
    if (y === 2 || y === 5 || y === 8) {
      b.set(-11, y, -6, DARK_WOOD);
      b.set(2, y, -6, DARK_WOOD);
      b.set(-11, y, 4, DARK_WOOD);
      b.set(2, y, 4, DARK_WOOD);
      b.set(-10, y, -7, DARK_WOOD);
      b.set(1, y, -7, DARK_WOOD);
      b.set(-10, y, 5, DARK_WOOD);
      b.set(1, y, 5, DARK_WOOD);
    }
  }

  // 3. Cozy Front Porch Deck, Columns, Door, Christmas Wreath & Porch Lantern
  b.box(-9, 1, 5, 0, 1, 7, OAK);
  b.box(-5, 1, 7, -3, 1, 7, STONE); // Front stone threshold

  // Porch corner columns & timber railings
  b.box(-9, 2, 7, -9, 7, 7, DARK_WOOD);
  b.box(0, 2, 7, 0, 7, 7, DARK_WOOD);
  b.box(-8, 2, 7, -6, 2, 7, CEDAR);
  b.box(-2, 2, 7, -1, 2, 7, CEDAR);
  b.set(-9, 2, 6, CEDAR);
  b.set(0, 2, 6, CEDAR);

  // Porch overhang awning topped with snow
  b.box(-10, 8, 5, 1, 8, 8, DARK_WOOD);
  b.box(-10, 9, 5, 1, 9, 8, SNOW);
  b.set(-9, 7, 8, ICE_DRIP);
  b.set(-1, 7, 8, ICE_DRIP);

  // Front oak timber door (x = -5..-3, y = 2..6, z = 4)
  b.box(-5, 2, 4, -3, 6, 4, OAK);
  b.set(-3, 4, 5, GLOW_GOLD); // Brass handle
  // Festive pine door wreath with crimson bow
  b.set(-4, 5, 5, PINE);
  b.set(-4, 6, 5, CRIMSON);

  // Warm glowing hanging porch lantern beside front door
  b.set(-1, 7, 5, OBSIDIAN);
  b.set(-1, 6, 5, GLOW_GOLD, 0.98);

  // 4. Warm Glowing Golden Hearth Windows
  // Front-left window (x = -8..-7, y = 3..5, z = 4)
  b.box(-8, 3, 4, -7, 5, 4, GLOW_GOLD, 0.95);
  b.set(-8, 4, 4, GLOW_STAR, 1.0);
  b.box(-8, 2, 5, -7, 2, 5, SNOW);

  // Panoramic right-wall hearth window glowing toward the Christmas tree
  b.box(1, 3, -2, 1, 5, 1, GLOW_GOLD, 0.95);
  b.box(1, 4, -1, 1, 4, 0, GLOW_STAR, 1.0);
  b.box(2, 2, -2, 2, 2, 1, SNOW);
  b.box(2, 6, -2, 2, 6, 1, DARK_WOOD);

  // Left-wall cozy hearth window
  b.box(-10, 3, -2, -10, 5, 0, GLOW_GOLD, 0.95);
  b.set(-10, 4, -1, GLOW_STAR, 1.0);
  b.box(-11, 2, -2, -11, 2, 0, SNOW);

  // Rear hearth window
  b.box(-6, 3, -6, -3, 5, -6, GLOW_GOLD, 0.92);
  b.box(-6, 2, -7, -3, 2, -7, SNOW);

  // 5. Steep A-Frame Pitched Snowy Roof (ridge along Z from z = -8..6)
  for (let step = 0; step <= 7; step++) {
    const y = 8 + step;
    const leftX = -12 + step;
    const rightX = 3 - step;

    // Cedar gable triangles enclosing front (z = 4) & rear (z = -6)
    if (y >= 9 && leftX + 2 <= rightX - 2) {
      b.box(leftX + 2, y, -6, rightX - 2, y, -6, CEDAR);
      b.box(leftX + 2, y, 4, rightX - 2, y, 4, CEDAR);
    }

    // Timber eave edge + smooth continuous snow roof slopes
    if (step === 0) {
      b.box(leftX, y, -8, leftX, y, 6, DARK_WOOD);
      b.box(rightX, y, -8, rightX, y, 6, DARK_WOOD);
    } else {
      b.box(leftX, y, -8, leftX, y, -8, DARK_WOOD);
      b.box(leftX, y, 6, leftX, y, 6, DARK_WOOD);
      b.box(rightX, y, -8, rightX, y, -8, DARK_WOOD);
      b.box(rightX, y, 6, rightX, y, 6, DARK_WOOD);
    }
    b.box(leftX, y + 1, -8, leftX, y + 1, 6, SNOW);
    b.box(rightX, y + 1, -8, rightX, y + 1, 6, SNOW);
  }
  // Plush snow ridge cap along the very top
  b.box(-5, 16, -8, -4, 16, 6, SNOW);

  // Delicate icy icicles hanging along the roof eaves
  for (const iz of [-7, -3, 1, 5]) {
    b.set(-12, 7, iz, ICE_DRIP);
    b.set(3, 7, iz, ICE_DRIP);
  }

  // Glowing golden attic gable windows (front & rear)
  b.box(-5, 10, 4, -4, 11, 4, GLOW_GOLD, 0.96);
  b.box(-5, 10, -6, -4, 11, -6, GLOW_GOLD, 0.92);
  b.box(-5, 9, 5, -4, 9, 5, SNOW);

  // 6. Stone Chimney & Floating Smoke Puffs (x = -1..1, z = -5..-3, y = 2..18)
  for (let y = 2; y <= 18; y++) {
    const course = y % 3 === 0 ? SLATE : STONE;
    b.box(-1, y, -5, 1, y, -3, course);
  }
  b.clear(0, 18, -4); // Recessed chimney flue opening
  b.set(-1, 19, -5, SNOW);
  b.set(1, 19, -3, SNOW);

  // Drifting warm chimney smoke puffs rising gently into the night sky
  b.box(0, 20, -4, 1, 20, -4, SMOKE_MID);
  b.box(1, 22, -5, 2, 23, -4, SMOKE_LIGHT);
  b.box(3, 25, -6, 4, 26, -5, SMOKE_MID);
  b.set(5, 27, -6, SMOKE_LIGHT);

  // 7. Decorated Christmas Pine Tree (cx = 8, cz = 2, y = 1..19)
  b.box(8, 1, 2, 8, 4, 2, DARK_WOOD);
  // Crisp stepped layered pine tiers (square-octagonal layers merge cleanly!)
  const treeLayers: Array<{ y: number; r: number; snowCorners?: boolean }> = [
    { y: 4, r: 3, snowCorners: true },
    { y: 5, r: 3 },
    { y: 6, r: 2 },
    { y: 7, r: 3, snowCorners: true },
    { y: 8, r: 2 },
    { y: 9, r: 2 },
    { y: 10, r: 2, snowCorners: true },
    { y: 11, r: 2 },
    { y: 12, r: 1 },
    { y: 13, r: 2, snowCorners: true },
    { y: 14, r: 1 },
    { y: 15, r: 1 },
    { y: 16, r: 0 },
  ];

  for (const tier of treeLayers) {
    const col = tier.y <= 5 ? SPRUCE : PINE;
    const r = tier.r;
    if (r === 0) {
      b.set(8, tier.y, 2, PINE);
      continue;
    }
    b.box(8 - r, tier.y, 2 - r, 8 + r, tier.y, 2 + r, col);
    // Chamfer the 4 sharp corners for a natural tapered pine silhouette
    if (r >= 2) {
      b.clear(8 - r, tier.y, 2 - r);
      b.clear(8 + r, tier.y, 2 - r);
      b.clear(8 - r, tier.y, 2 + r);
      b.clear(8 + r, tier.y, 2 + r);
      if (tier.snowCorners) {
        b.set(8 - r, tier.y + 1, 2, SNOW);
        b.set(8 + r, tier.y + 1, 2, SNOW);
        b.set(8, tier.y + 1, 2 - r, SNOW);
        b.set(8, tier.y + 1, 2 + r, SNOW);
      }
    }
  }

  // Colorful glowing Christmas ornaments hanging around all tiers
  const ornaments: Array<[number, number, number, string]> = [
    [5, 5, 2, GLOW_RUBY],
    [11, 5, 2, GLOW_CYAN],
    [8, 5, 5, GLOW_GOLD],
    [8, 5, -1, GLOW_RUBY],
    [6, 8, 4, GLOW_CYAN],
    [10, 8, 4, GLOW_RUBY],
    [6, 8, 0, GLOW_GOLD],
    [10, 8, 0, GLOW_GOLD],
    [6, 11, 2, GLOW_RUBY],
    [10, 11, 2, GLOW_CYAN],
    [8, 11, 4, GLOW_GOLD],
    [8, 11, 0, GLOW_CYAN],
    [7, 14, 3, GLOW_RUBY],
    [9, 14, 1, GLOW_GOLD],
  ];
  for (const [ox, oy, oz, col] of ornaments) {
    b.set(ox, oy, oz, col, 0.96);
  }

  // Radiant Glowing Golden Star Topper (y = 17..19)
  b.box(8, 17, 2, 8, 19, 2, GLOW_STAR, 1.0);
  b.set(7, 18, 2, GLOW_GOLD, 0.98);
  b.set(9, 18, 2, GLOW_GOLD, 0.98);
  b.set(8, 18, 1, GLOW_GOLD, 0.98);
  b.set(8, 18, 3, GLOW_GOLD, 0.98);

  // Wrapped holiday gift boxes tucked under the Christmas tree
  b.box(5, 1, 4, 6, 2, 5, CRIMSON);
  b.set(5, 2, 5, GLOW_GOLD);
  b.set(6, 2, 4, GLOW_GOLD);

  b.box(10, 1, 4, 11, 1, 5, COBALT);
  b.set(10, 2, 4, SNOW);

  b.set(6, 1, 0, VIOLET);
  b.set(6, 2, 0, GLOW_GOLD);

  // 8. Secondary Snow-Dusted Pine behind cabin (cx = -10, cz = -9)
  b.box(-10, 2, -9, -10, 3, -9, DARK_WOOD);
  b.box(-12, 4, -11, -8, 5, -7, SPRUCE);
  b.clear(-12, 4, -11); b.clear(-8, 4, -11); b.clear(-12, 4, -7); b.clear(-8, 4, -7);
  b.clear(-12, 5, -11); b.clear(-8, 5, -11); b.clear(-12, 5, -7); b.clear(-8, 5, -7);
  b.box(-11, 6, -10, -9, 7, -8, PINE);
  b.box(-10, 8, -9, -10, 9, -9, PINE);
  b.set(-10, 10, -9, SNOW);
  b.set(-12, 6, -9, SNOW);
  b.set(-8, 6, -9, SNOW);

  // 9. Cheerful Yard Snowman (x = 4..5, z = 7..8)
  b.box(4, 1, 7, 5, 2, 8, SNOW);
  b.box(4, 3, 7, 5, 3, 8, CRIMSON); // Festive crimson scarf
  b.box(4, 4, 7, 5, 5, 8, SNOW);
  b.set(4, 5, 9, OBSIDIAN);
  b.set(5, 5, 9, OBSIDIAN);
  b.set(5, 4, 9, CARROT); // Carrot nose
  b.box(4, 6, 7, 5, 6, 8, OBSIDIAN); // Top hat

  // 10. Split-Rail Wooden Garden Fence & Glowing Gate Lantern
  b.box(-11, 1, 10, -5, 1, 10, CEDAR);
  for (const fx of [-11, -8, -5]) {
    b.set(fx, 2, 10, DARK_WOOD);
    b.set(fx, 3, 10, SNOW);
  }
  b.box(0, 1, 10, 10, 1, 10, CEDAR);
  for (const fx of [0, 3, 7, 10]) {
    b.set(fx, 2, 10, DARK_WOOD);
    if (fx !== 0) b.set(fx, 3, 10, SNOW);
  }
  b.box(10, 1, 4, 10, 1, 9, CEDAR);
  for (const fz of [4, 7]) {
    b.set(10, 2, fz, DARK_WOOD);
    b.set(10, 3, fz, SNOW);
  }

  // Glowing warm gate lantern on garden post
  b.set(0, 3, 10, GLOW_GOLD, 0.98);
  b.set(0, 4, 10, OBSIDIAN);

  return b.toScene({
    id: 'christmas-cabin',
    name: 'Alpine Christmas Cabin',
    description:
      'Snow-covered cedar-log alpine chalet with steep snowy roof, glowing golden hearth windows, stone chimney smoke puffs, decorated Christmas pine tree, snowman, and winter garden fence.',
    lighting: {
      mood: 'winterNight',
      sunAzimuth: 220,
      sunElevation: 28,
      aoStrength: 0.86,
      shadowStrength: 0.74,
      showGrid: true,
      autoRotate: false,
    },
  });
}
