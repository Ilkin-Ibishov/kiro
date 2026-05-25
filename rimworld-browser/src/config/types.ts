// ============================================
// CORE TYPE DEFINITIONS
// ============================================

// Terrain types
export enum TerrainType {
  Grass = 'grass',
  FertileSoil = 'fertile_soil',
  Dirt = 'dirt',
  Rock = 'rock',
  Water = 'water',
  DeepWater = 'deep_water',
  Sand = 'sand',
  Marsh = 'marsh',
}

// Resource types that can exist on tiles
export enum ResourceType {
  None = 'none',
  Tree = 'tree',
  SteelOre = 'steel_ore',
  StoneChunk = 'stone_chunk',
  GoldOre = 'gold_ore',
}

// Skill categories
export enum SkillType {
  Shooting = 'shooting',
  Melee = 'melee',
  Construction = 'construction',
  Cooking = 'cooking',
  Growing = 'growing',
  Intellectual = 'intellectual',
  Mining = 'mining',
  Medical = 'medical',
}

// Passion levels
export enum Passion {
  None = 0,
  Minor = 1,
  Major = 2,
}

// Work types
export enum WorkType {
  Firefight = 'firefight',
  Doctor = 'doctor',
  Cook = 'cook',
  Hunt = 'hunt',
  Construct = 'construct',
  Grow = 'grow',
  Mine = 'mine',
  Haul = 'haul',
  Clean = 'clean',
  Research = 'research',
}

// Pawn state
export enum PawnState {
  Idle = 'idle',
  Moving = 'moving',
  Working = 'working',
  Sleeping = 'sleeping',
  Eating = 'eating',
  Recreation = 'recreation',
  MentalBreak = 'mental_break',
  Drafted = 'drafted',
  Fleeing = 'fleeing',
  Downed = 'downed',
}

// Seasons
export enum Season {
  Spring = 'spring',
  Summer = 'summer',
  Fall = 'fall',
  Winter = 'winter',
}

// Direction for pawn facing
export enum Direction {
  North = 'north',
  South = 'south',
  East = 'east',
  West = 'west',
}

// Interfaces
export interface TileData {
  terrain: TerrainType;
  resource: ResourceType;
  walkable: boolean;
  fertility: number; // 0 to 1.4
  building: string | null;
}

export interface Position {
  x: number;
  y: number;
}

export interface SkillData {
  type: SkillType;
  level: number;
  xp: number;
  passion: Passion;
}

export interface NeedsData {
  hunger: number;    // 0-100
  rest: number;      // 0-100
  recreation: number; // 0-100
  mood: number;      // 0-100
}

export interface Thought {
  id: string;
  label: string;
  moodEffect: number; // positive or negative
  duration: number;   // in game ticks (-1 = permanent while condition active)
  startTick: number;
  stackCount: number;
}

export interface PawnData {
  id: string;
  name: string;
  nickname: string;
  age: number;
  traits: TraitDef[];
  skills: SkillData[];
  needs: NeedsData;
  thoughts: Thought[];
  state: PawnState;
  position: Position;
  workPriorities: Record<WorkType, number>; // 0=disabled, 1-4 priority
}

export interface TraitDef {
  id: string;
  label: string;
  description: string;
  moodOffset: number;
  workSpeedFactor: number;
  disabledWork: WorkType[];
}

export interface GameTime {
  tick: number;
  hour: number;
  day: number;
  season: Season;
  year: number;
}
