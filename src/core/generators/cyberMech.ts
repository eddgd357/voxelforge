import type { VoxelScene } from '../types';
import { SceneBuilder } from './builder';

const OBSIDIAN = '#1e293b';
const SLATE = '#475569';
const STEEL = '#94a3b8';
const TITANIUM = '#f1f5f9';
const COBALT = '#2563eb';
const CRIMSON = '#dc2626';
const VISOR_AMBER = '#fbbf24';
const CORE_CYAN = '#22d3ee';
const THRUST_ROSE = '#fb7185';

export function buildCyberMech(): VoxelScene {
  const b = new SceneBuilder();

  // 0. Sleek armored cyber-hangar display pedestal at y = 0
  b.box(-10, 0, -7, 9, 0, 8, OBSIDIAN);
  b.box(-8, 0, -5, 7, 0, 6, SLATE);
  b.box(-9, 0, 8, 8, 0, 8, CORE_CYAN, 0.92);
  b.box(-9, 0, -7, 8, 0, -7, VISOR_AMBER, 0.88);
  b.box(-10, 0, -5, -10, 0, 6, CORE_CYAN, 0.85);
  b.box(9, 0, -5, 9, 0, 6, CORE_CYAN, 0.85);

  // 1. Armored Bipedal Feet & Articulated Legs (y = 1..13, symmetric around x = -0.5)
  const legCenters = [-5, 4];

  for (const cx of legCenters) {
    // Heavy splayed mech foot (y = 1..2)
    b.box(cx - 2, 1, -2, cx + 2, 2, 3, OBSIDIAN);
    // Front twin armored toe claws
    b.box(cx - 2, 1, 4, cx - 1, 2, 5, SLATE);
    b.box(cx + 1, 1, 4, cx + 2, 2, 5, SLATE);
    // Rear stabilizer heel spur
    b.box(cx - 1, 1, -4, cx + 1, 2, -3, SLATE);

    // Ankle hydraulic joint (y = 3..4)
    b.box(cx - 1, 3, -1, cx + 1, 4, 1, STEEL);

    // Armored shin greaves (y = 5..8)
    b.box(cx - 2, 5, -2, cx + 2, 8, 2, SLATE);
    b.box(cx - 1, 5, 2, cx + 1, 8, 2, TITANIUM);
    b.box(cx, 6, 2, cx, 7, 2, COBALT);

    // Articulated knee guard protruding forward (y = 8..10)
    b.box(cx - 1, 8, 3, cx + 1, 10, 3, TITANIUM);
    b.set(cx, 9, 3, VISOR_AMBER, 0.92);
    b.box(cx - 1, 9, -1, cx + 1, 9, 1, OBSIDIAN);

    // Heavy armored thighs (y = 10..13)
    b.box(cx - 2, 10, -2, cx + 2, 13, 2, OBSIDIAN);
    b.box(cx - 1, 11, 2, cx + 1, 12, 2, SLATE);
    b.box(cx - 2, 11, -1, cx - 2, 12, 1, STEEL);
    b.box(cx + 2, 11, -1, cx + 2, 12, 1, STEEL);
  }

  // 2. Pelvis & Armored Waist Assembly (y = 12..15)
  b.box(-4, 12, -2, 3, 14, 2, OBSIDIAN);
  b.box(-2, 12, 2, 1, 14, 3, SLATE);
  b.box(-1, 13, 3, 0, 13, 3, COBALT);
  b.box(-3, 15, -2, 2, 15, 2, STEEL);
  b.box(-1, 15, 2, 0, 15, 2, OBSIDIAN);

  // 3. Broad V-Shaped Armored Torso & Cyan Reactor Core (y = 16..23)
  b.box(-5, 16, -3, 4, 22, 3, OBSIDIAN);
  b.box(-5, 17, 3, 4, 22, 3, SLATE);
  b.box(-4, 18, 4, -2, 21, 4, TITANIUM);
  b.box(1, 18, 4, 3, 21, 4, TITANIUM);
  b.box(-2, 21, 4, 1, 22, 4, COBALT);
  b.box(-2, 16, 4, 1, 17, 4, SLATE);

  // Recessed Glowing Neon-Cyan Arc Reactor Core (x = -1..0, y = 18..20, z = 4)
  b.box(-1, 18, 3, 0, 20, 3, OBSIDIAN);
  b.box(-1, 18, 4, 0, 20, 4, CORE_CYAN, 1.0);
  b.set(-4, 19, 4, CORE_CYAN, 0.9);
  b.set(3, 19, 4, CORE_CYAN, 0.9);

  // Collar armored cowl framing the head (y = 23)
  b.box(-5, 23, -3, 4, 23, 1, SLATE);
  b.box(-4, 23, -3, 3, 23, -2, TITANIUM);

  // 4. Rear Jump-Jet Backpack Thruster Assembly (z = -6..-4, y = 16..23)
  b.box(-4, 17, -5, -1, 22, -4, SLATE);
  b.box(0, 17, -5, 3, 22, -4, SLATE);
  b.box(-3, 18, -6, -2, 21, -6, OBSIDIAN);
  b.box(1, 18, -6, 2, 21, -6, OBSIDIAN);
  b.box(-3, 16, -6, -2, 17, -6, THRUST_ROSE, 0.95);
  b.box(1, 16, -6, 2, 17, -6, THRUST_ROSE, 0.95);
  b.set(-3, 22, -6, CRIMSON);
  b.set(2, 22, -6, CRIMSON);

  // 5. Angular Armored Mech Head & Glowing Amber Optic Visor (y = 23..28)
  b.box(-2, 23, -2, 1, 26, 2, OBSIDIAN);
  b.box(-3, 24, -2, 2, 26, 1, SLATE);
  b.box(-2, 27, -2, 1, 27, 2, TITANIUM);
  b.box(-1, 28, -2, 0, 28, 1, COBALT);

  // Fierce horizontal glowing amber optic visor (z = 2..3)
  b.box(-2, 25, 2, 1, 25, 3, VISOR_AMBER, 1.0);
  b.set(-3, 25, 2, VISOR_AMBER, 0.92);
  b.set(2, 25, 2, VISOR_AMBER, 0.92);
  b.box(-1, 23, 3, 0, 24, 3, TITANIUM);

  // Swept-back communications antennae horns (y = 27..30)
  b.set(-3, 27, -1, TITANIUM);
  b.set(-4, 28, -2, TITANIUM);
  b.set(-4, 29, -3, STEEL);
  b.set(-4, 30, -3, VISOR_AMBER, 0.92);

  b.set(2, 27, -1, TITANIUM);
  b.set(3, 28, -2, TITANIUM);
  b.set(3, 29, -3, STEEL);
  b.set(3, 30, -3, VISOR_AMBER, 0.92);

  // 6. Broad Shoulder Pauldrons & Twin Over-Shoulder Rail Cannons
  b.box(-9, 19, -3, -6, 23, 3, OBSIDIAN);
  b.box(-9, 22, -2, -6, 23, 2, TITANIUM);
  b.box(-9, 20, -2, -9, 21, 2, COBALT);

  b.box(5, 19, -3, 8, 23, 3, OBSIDIAN);
  b.box(5, 22, -2, 8, 23, 2, TITANIUM);
  b.box(8, 20, -2, 8, 21, 2, COBALT);

  // Twin Over-Shoulder Rail Cannons (x = -7 and x = +6, y = 24..25, z = -4..7)
  for (const sx of [-7, 6]) {
    b.box(sx - 1, 24, -4, sx + 1, 25, 1, SLATE);
    b.box(sx, 24, 2, sx, 25, 6, OBSIDIAN);
    b.set(sx, 25, 3, CORE_CYAN, 0.92);
    b.set(sx, 25, 5, CORE_CYAN, 0.92);
    b.set(sx, 24, 7, VISOR_AMBER, 0.98);
  }

  // 7. Articulated Combat Arms: Left Energy Riot Shield & Right Plasma Cannon
  b.box(-8, 15, -1, -7, 18, 1, STEEL);
  b.box(6, 15, -1, 7, 18, 1, STEEL);

  // Left forearm + Angular Obsidian Aegis Energy Shield
  b.box(-9, 13, -1, -7, 15, 3, SLATE);
  b.box(-10, 11, -1, -10, 19, 5, OBSIDIAN);
  b.box(-10, 12, 0, -10, 18, 4, SLATE);
  b.box(-10, 14, 1, -10, 16, 3, COBALT);
  b.box(-10, 11, 0, -10, 11, 4, CORE_CYAN, 0.95);
  b.box(-10, 19, 0, -10, 19, 4, CORE_CYAN, 0.95);
  b.box(-10, 12, 5, -10, 18, 5, CORE_CYAN, 0.95);

  // Right forearm Heavy Plasma Blaster Cannon aimed forward
  b.box(6, 13, -1, 8, 15, 4, SLATE);
  b.box(6, 12, 3, 8, 15, 7, OBSIDIAN);
  b.box(7, 15, 3, 7, 15, 6, TITANIUM);
  b.box(7, 13, 8, 7, 14, 9, STEEL);
  b.set(7, 14, 10, CORE_CYAN, 1.0);
  b.set(8, 14, 5, CORE_CYAN, 0.92);

  return b.toScene({
    id: 'cyber-mech',
    name: 'Aegis-09 Mech',
    description:
      'Articulated dark-steel bipedal combat mech on a cyber-hangar deck, featuring a glowing amber optic visor, neon-cyan arc reactor core, dual over-shoulder rail cannons, energy riot shield, and forearm plasma blaster.',
    lighting: {
      mood: 'cyberStudio',
      sunAzimuth: 205,
      sunElevation: 40,
      aoStrength: 0.85,
      shadowStrength: 0.78,
      showGrid: true,
      autoRotate: false,
    },
  });
}
