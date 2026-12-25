import type { VoxelPreset } from '../types';
import { buildBonsaiIsland } from './bonsaiIsland';
import { buildChristmasCabin } from './christmasCabin';
import { buildCoastalLighthouse } from './coastalLighthouse';
import { buildCyberMech } from './cyberMech';
import { buildMedievalCastle } from './medievalCastle';
import { buildSciFiStarfighter } from './sciFiStarfighter';

export const DEFAULT_PRESET_ID = 'christmas-cabin';

export const PRESETS: VoxelPreset[] = [
  {
    id: 'christmas-cabin',
    name: 'Alpine Christmas Cabin',
    category: 'Diorama',
    description:
      'Snow-covered cedar-log alpine chalet with steep snowy roof, glowing hearth windows, chimney smoke puffs, decorated Christmas tree, snowman, and garden fence.',
    build: buildChristmasCabin,
  },
  {
    id: 'medieval-castle',
    name: 'Citadel Keep',
    category: 'Architecture',
    description:
      'Crenellated medieval stone keep with four corner watchtowers, arched drawbridge gate, glowing torch sconces, fluttering crimson banner, and moat.',
    build: buildMedievalCastle,
  },
  {
    id: 'scifi-starfighter',
    name: 'Valkyrie Interceptor',
    category: 'Sci-Fi',
    description:
      'Swept-wing space interceptor hovering over a glowing hangar pad with neon-cyan cockpit canopy, wingtip laser cannons, and twin neon-rose plasma thrusters.',
    build: buildSciFiStarfighter,
  },
  {
    id: 'bonsai-island',
    name: 'Sakura Sky Island',
    category: 'Fantasy',
    description:
      'Floating craggy rock island with emerald moss terrace, cascading cyan waterfall, twisted cherry-blossom bonsai tree, and glowing stone lantern.',
    build: buildBonsaiIsland,
  },
  {
    id: 'cyber-mech',
    name: 'Aegis-09 Mech',
    category: 'Mecha',
    description:
      'Articulated dark-steel bipedal combat mech with glowing amber optic visor, cyan reactor core, dual over-shoulder rail cannons, and energy shield.',
    build: buildCyberMech,
  },
  {
    id: 'coastal-lighthouse',
    name: 'Cape Beacon Lighthouse',
    category: 'Coastal',
    description:
      'Red-and-white striped stone lighthouse perched on a coastal cliff with glowing golden beacon lantern room, terracotta keeper cottage, pier, and foaming surf.',
    build: buildCoastalLighthouse,
  },
];

export function getPresetById(id: string): VoxelPreset | undefined {
  return PRESETS.find((preset) => preset.id === id);
}

export {
  buildChristmasCabin,
  buildMedievalCastle,
  buildSciFiStarfighter,
  buildBonsaiIsland,
  buildCyberMech,
  buildCoastalLighthouse,
};
