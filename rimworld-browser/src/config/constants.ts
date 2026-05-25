// ============================================
// GAME CONSTANTS & CONFIGURATION
// ============================================

// Map & Tiles
export const TILE_SIZE = 32;
export const MAP_WIDTH = 64;
export const MAP_HEIGHT = 64;
export const MAP_PIXEL_WIDTH = MAP_WIDTH * TILE_SIZE;
export const MAP_PIXEL_HEIGHT = MAP_HEIGHT * TILE_SIZE;

// Camera
export const CAMERA_SPEED = 500;
export const CAMERA_ZOOM_MIN = 0.5;
export const CAMERA_ZOOM_MAX = 3.0;
export const CAMERA_ZOOM_STEP = 0.1;

// Game Speed
export const TICK_RATE = 60; // ticks per second (matches Phaser FPS)
export const GAME_SPEEDS = [0, 1, 2, 4]; // pause, normal, fast, ultra
export const DEFAULT_SPEED_INDEX = 1;

// Time
export const TICKS_PER_GAME_HOUR = 120; // 2 real seconds = 1 game hour at 1x
export const HOURS_PER_DAY = 24;
export const DAYS_PER_SEASON = 15;
export const SEASONS_PER_YEAR = 4;
export const TICKS_PER_DAY = TICKS_PER_GAME_HOUR * HOURS_PER_DAY;

// Day/Night
export const DAWN_HOUR = 6;
export const DUSK_HOUR = 20;
export const NIGHT_ALPHA = 0.4; // darkness overlay alpha at night

// Pawns
export const PAWN_SPEED = 2; // tiles per second at 1x speed
export const STARTING_PAWNS = 3;
export const PAWN_SIZE = 24; // sprite size in pixels

// Needs drain rates (per game hour)
export const HUNGER_DRAIN_PER_HOUR = 2.5; // ~40 hours to starve
export const REST_DRAIN_PER_HOUR = 4.2; // ~24 hours awake before collapse
export const RECREATION_DRAIN_PER_HOUR = 3.0; // ~33 hours before recreation-deprived

// Needs thresholds
export const NEED_CRITICAL = 15;
export const NEED_LOW = 30;
export const NEED_SATISFIED = 70;

// Mood thresholds
export const MOOD_BREAK_EXTREME = 5;
export const MOOD_BREAK_MAJOR = 25;
export const MOOD_BREAK_MINOR = 35;
export const MOOD_CONTENT = 60;
export const MOOD_HAPPY = 80;

// Colors for terrain tiles
export const TERRAIN_COLORS: Record<string, number> = {
  grass: 0x4a7c3f,
  fertile_soil: 0x3d6b33,
  dirt: 0x8b7355,
  rock: 0x6b6b6b,
  water: 0x3a6ea5,
  deep_water: 0x2a5080,
  sand: 0xc2b280,
  marsh: 0x5a7a4a,
};

// Resource colors
export const RESOURCE_COLORS: Record<string, number> = {
  tree: 0x2d5a27,
  steel_ore: 0x8899aa,
  stone_chunk: 0x888888,
  gold_ore: 0xdaa520,
  silver_ore: 0xc0c0c0,
};

// UI Colors
export const UI_COLORS = {
  panel_bg: 0x1a1a2e,
  panel_border: 0x3a3a5e,
  text_primary: '#ffffff',
  text_secondary: '#aaaacc',
  bar_hunger: 0xc0392b,
  bar_rest: 0x2980b9,
  bar_recreation: 0x27ae60,
  bar_mood: 0xf39c12,
  health_bar: 0xe74c3c,
  selection: 0x00ff88,
};
