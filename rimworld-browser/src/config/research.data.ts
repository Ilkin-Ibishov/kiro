/**
 * Research tree definitions
 * Linear progression with some branching
 */

export interface ResearchProject {
  id: string;
  label: string;
  description: string;
  cost: number;          // Research points required
  prerequisites: string[]; // IDs of required research
  unlocks: string[];     // What this research unlocks (building IDs, features, etc.)
  techLevel: number;     // 1=basic, 2=intermediate, 3=advanced
}

export const RESEARCH_PROJECTS: Record<string, ResearchProject> = {
  stonecutting: {
    id: 'stonecutting',
    label: 'Stonecutting',
    description: 'Allows construction of stone walls for stronger defenses.',
    cost: 400,
    prerequisites: [],
    unlocks: ['wall_stone'],
    techLevel: 1,
  },
  cooking_basics: {
    id: 'cooking_basics',
    label: 'Cooking Basics',
    description: 'Unlocks the cook stove for preparing meals.',
    cost: 300,
    prerequisites: [],
    unlocks: ['stove', 'fine_meals'],
    techLevel: 1,
  },
  furniture: {
    id: 'furniture',
    label: 'Furniture',
    description: 'Allows crafting better beds, tables, and chairs.',
    cost: 350,
    prerequisites: [],
    unlocks: ['bed', 'table', 'chair', 'double_bed'],
    techLevel: 1,
  },
  farming: {
    id: 'farming',
    label: 'Crop Farming',
    description: 'Enables growing zones and crop cultivation.',
    cost: 300,
    prerequisites: [],
    unlocks: ['growing_zone', 'corn', 'potatoes'],
    techLevel: 1,
  },
  electricity: {
    id: 'electricity',
    label: 'Electricity',
    description: 'Unlocks basic power generation and lighting.',
    cost: 800,
    prerequisites: ['stonecutting'],
    unlocks: ['solar_panel', 'battery', 'electric_light'],
    techLevel: 2,
  },
  medicine: {
    id: 'medicine',
    label: 'Medicine Production',
    description: 'Allows crafting herbal medicine for treating injuries.',
    cost: 600,
    prerequisites: ['cooking_basics'],
    unlocks: ['medicine_crafting', 'medical_bed'],
    techLevel: 2,
  },
  machining: {
    id: 'machining',
    label: 'Machining',
    description: 'Unlocks a machining table for producing advanced items.',
    cost: 1000,
    prerequisites: ['electricity'],
    unlocks: ['machining_table', 'autopistol', 'shotgun'],
    techLevel: 2,
  },
  turrets: {
    id: 'turrets',
    label: 'Gun Turrets',
    description: 'Unlocks automated defensive turrets.',
    cost: 1200,
    prerequisites: ['machining'],
    unlocks: ['mini_turret'],
    techLevel: 3,
  },
  hydroponics: {
    id: 'hydroponics',
    label: 'Hydroponics',
    description: 'Grow crops indoors year-round with artificial basins.',
    cost: 900,
    prerequisites: ['electricity', 'farming'],
    unlocks: ['hydroponics_basin'],
    techLevel: 2,
  },
  advanced_research: {
    id: 'advanced_research',
    label: 'Advanced Research',
    description: 'Unlocks the hi-tech research bench for spacer technology.',
    cost: 1500,
    prerequisites: ['machining'],
    unlocks: ['hitech_research_bench'],
    techLevel: 3,
  },
};

export const RESEARCH_LIST = Object.values(RESEARCH_PROJECTS);
