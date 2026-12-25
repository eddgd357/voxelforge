import type { VoxelScene } from '../types';
import { SceneBuilder } from './builder';

const OBSIDIAN = '#1e293b';
const SLATE = '#475569';
const TITANIUM = '#f1f5f9';
const STEEL = '#94a3b8';
const COBALT = '#2563eb';
const GLACIER = '#38bdf8';
const CRIMSON = '#dc2626';
const NEON_CYAN = '#22d3ee';
const NEON_ROSE = '#fb7185';
const HOT_CORE = '#fda4af';

export function buildSciFiStarfighter(): VoxelScene {
  const b = new SceneBuilder();

  // 1. Sleek low-profile holographic hangar landing pad at y = 0
  for (let z = -11; z <= 11; z++) {
    for (let x = -11; x <= 10; x++) {
      const ax = Math.abs(x + 0.5);
      const az = Math.abs(z);
      if (ax + az <= 17.5) {
        b.set(x, 0, z, OBSIDIAN);
      }
    }
  }
  // Pad inner slate deck & glowing cyan docking guide strips
  b.box(-8, 0, -8, 7, 0, 8, SLATE);
  b.box(-6, 0, -6, 5, 0, 6, OBSIDIAN);
  b.box(-9, 0, -6, -9, 0, 6, NEON_CYAN, 0.9);
  b.box(8, 0, -6, 8, 0, 6, NEON_CYAN, 0.9);
  b.box(-5, 0, 9, 4, 0, 9, NEON_CYAN, 0.9);
  b.box(-5, 0, -9, 4, 0, -9, NEON_ROSE, 0.85);

  // Subtle corner docking pylons (y = 1..2)
  const pylons: Array<[number, number]> = [
    [-9, 8], [8, 8], [-9, -8], [8, -8],
  ];
  for (const [px, pz] of pylons) {
    b.set(px, 1, pz, SLATE);
    b.set(px, 2, pz, NEON_CYAN, 0.92);
  }

  // 2. Main Fuselage Body (hovering at y = 7..10, z = -10..13, symmetric around x = -0.5)
  // Core central hull (z = -10..5)
  b.box(-3, 8, -10, 2, 10, 4, SLATE);
  b.box(-2, 7, -9, 1, 7, 6, OBSIDIAN); // Armored ventral belly
  b.box(-2, 10, -9, 1, 10, 3, TITANIUM); // Dorsal titanium fairing
  b.box(-1, 11, -8, 0, 11, -1, COBALT); // Dorsal cobalt racing spine

  // Tapered forward nose cone (z = 5..13)
  b.box(-2, 8, 5, 1, 9, 8, SLATE);
  b.box(-1, 10, 5, 0, 10, 7, TITANIUM);
  b.box(-1, 8, 9, 0, 9, 11, TITANIUM);
  b.set(-1, 8, 12, COBALT);
  b.set(0, 8, 12, COBALT);
  b.set(-1, 8, 13, NEON_CYAN, 0.92); // Forward targeting sensor tip
  b.set(0, 8, 13, NEON_CYAN, 0.92);

  // Side air intakes flanking the cockpit
  b.box(-4, 8, -3, -4, 9, 3, OBSIDIAN);
  b.box(3, 8, -3, 3, 9, 3, OBSIDIAN);
  b.set(-4, 8, 4, GLACIER);
  b.set(3, 8, 4, GLACIER);

  // 3. Glowing Cyan Cockpit Canopy (x = -2..1, y = 10..12, z = -1..5)
  b.box(-2, 10, 0, 1, 11, 4, NEON_CYAN, 0.92);
  b.box(-1, 12, 0, 0, 12, 3, NEON_CYAN, 0.96);
  b.box(-1, 11, 5, 0, 11, 5, NEON_CYAN, 0.9);
  // Obsidian canopy frame ribs
  b.set(-2, 11, 0, OBSIDIAN);
  b.set(1, 11, 0, OBSIDIAN);
  b.set(-1, 12, -1, OBSIDIAN);
  b.set(0, 12, -1, OBSIDIAN);

  // 4. Swept Delta Main Wings (symmetric x = -14..-4 and x = 3..13)
  for (let i = 0; i <= 10; i++) {
    const lx = -4 - i;
    const rx = 3 + i;
    // Sweep leading edge backward as wing extends outward
    const zFront = Math.round(2 - i * 0.75);
    const zBack = Math.round(-9 - i * 0.2);
    const wingY = i < 7 ? 8 : 9; // Subtle upward wingtip camber

    for (let z = zBack; z <= zFront; z++) {
      let col = SLATE;
      if (z === zFront) {
        col = TITANIUM; // Crisp white leading edge
      } else if (i === 4 || i === 5) {
        col = COBALT; // Squadron stripe
      } else if (z === zBack) {
        col = OBSIDIAN; // Trailing aileron edge
      }
      b.set(lx, wingY, z, col);
      b.set(rx, wingY, z, col);

      // Wing root armor thickness near fuselage
      if (i <= 3 && z >= zBack + 2 && z <= zFront - 1) {
        b.set(lx, wingY + 1, z, i === 0 ? TITANIUM : SLATE);
        b.set(rx, wingY + 1, z, i === 0 ? TITANIUM : SLATE);
      }
    }
  }

  // Upward-canted wingtip vertical stabilizers (x = -14 and x = +13)
  for (let dy = 0; dy <= 4; dy++) {
    const zStart = -11 - Math.floor(dy * 0.4);
    const zEnd = -5 - Math.floor(dy * 0.6);
    for (let z = zStart; z <= zEnd; z++) {
      const col = dy === 4 ? CRIMSON : z === zEnd ? TITANIUM : OBSIDIAN;
      b.set(-14, 9 + dy, z, col);
      b.set(13, 9 + dy, z, col);
    }
  }

  // Twin Wingtip Laser Cannons extending forward with glowing neon-cyan tips
  b.box(-14, 9, -5, -14, 9, 2, STEEL);
  b.box(13, 9, -5, 13, 9, 2, STEEL);
  b.set(-14, 9, 3, NEON_CYAN, 0.98);
  b.set(13, 9, 3, NEON_CYAN, 0.98);
  // Secondary mid-wing blaster barrels
  b.box(-8, 8, -1, -8, 8, 4, OBSIDIAN);
  b.box(7, 8, -1, 7, 8, 4, OBSIDIAN);
  b.set(-8, 8, 5, NEON_CYAN, 0.95);
  b.set(7, 8, 5, NEON_CYAN, 0.95);

  // 5. Dual Twin Neon-Rose Plasma Thrusters & Afterburner Plumes
  // Left engine pod (x = -5..-3, y = 8..10, z = -11..-6) & Right pod (x = 2..4)
  b.box(-5, 8, -11, -3, 10, -6, OBSIDIAN);
  b.box(2, 8, -11, 4, 10, -6, OBSIDIAN);
  b.box(-4, 10, -10, -4, 10, -7, STEEL);
  b.box(3, 10, -10, 3, 10, -7, STEEL);

  // Incandescent plasma thruster cores at z = -11
  b.box(-4, 8, -11, -4, 9, -11, HOT_CORE, 1.0);
  b.box(3, 8, -11, 3, 9, -11, HOT_CORE, 1.0);
  // Center auxiliary thruster between the pods
  b.box(-1, 8, -11, 0, 9, -11, NEON_ROSE, 0.98);

  // Glowing tapered plasma exhaust plumes trailing back to z = -15
  b.box(-4, 8, -12, -4, 9, -13, NEON_ROSE, 0.96);
  b.box(3, 8, -12, 3, 9, -13, NEON_ROSE, 0.96);
  b.set(-4, 9, -14, NEON_ROSE, 0.92);
  b.set(3, 9, -14, NEON_ROSE, 0.92);
  b.set(-4, 9, -15, HOT_CORE, 0.88);
  b.set(3, 9, -15, HOT_CORE, 0.88);
  b.set(-1, 9, -12, NEON_ROSE, 0.9);
  b.set(0, 9, -12, NEON_ROSE, 0.9);

  // 6. Twin Canted Dorsal Tail Fins rising above the engine nacelles
  for (let dy = 0; dy <= 5; dy++) {
    const zBack = -11;
    const zFront = -6 - Math.floor(dy * 0.7);
    for (let z = zBack; z <= zFront; z++) {
      const col = dy >= 4 ? COBALT : z === zFront ? TITANIUM : SLATE;
      b.set(-4, 11 + dy, z, col);
      b.set(3, 11 + dy, z, col);
    }
  }

  return b.toScene({
    id: 'scifi-starfighter',
    name: 'Valkyrie Interceptor',
    description:
      'Swept-wing sci-fi space interceptor hovering above a glowing launch deck, featuring a neon-cyan cockpit canopy, wingtip laser cannons, and twin neon-rose plasma thrusters.',
    lighting: {
      mood: 'cyberStudio',
      sunAzimuth: 215,
      sunElevation: 42,
      aoStrength: 0.82,
      shadowStrength: 0.75,
      showGrid: true,
      autoRotate: false,
    },
  });
}
