import { MAP_WIDTH, MAP_HEIGHT } from '../config/constants';
import { TerrainType, ResourceType, TileData } from '../config/types';

/**
 * Simple seeded random number generator (mulberry32)
 */
function mulberry32(seed: number): () => number {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Simple 2D noise using interpolated value noise
 */
class SimpleNoise {
  private perm: number[];
  private rng: () => number;

  constructor(seed: number) {
    this.rng = mulberry32(seed);
    this.perm = [];
    for (let i = 0; i < 256; i++) {
      this.perm[i] = i;
    }
    // Shuffle
    for (let i = 255; i > 0; i--) {
      const j = Math.floor(this.rng() * (i + 1));
      [this.perm[i], this.perm[j]] = [this.perm[j], this.perm[i]];
    }
    // Duplicate for overflow
    this.perm = [...this.perm, ...this.perm];
  }

  private fade(t: number): number {
    return t * t * t * (t * (t * 6 - 15) + 10);
  }

  private lerp(a: number, b: number, t: number): number {
    return a + t * (b - a);
  }

  private hash(x: number, y: number): number {
    return this.perm[(this.perm[x & 255] + y) & 255] / 255;
  }

  get(x: number, y: number, scale: number = 1): number {
    x *= scale;
    y *= scale;
    const ix = Math.floor(x);
    const iy = Math.floor(y);
    const fx = x - ix;
    const fy = y - iy;
    const u = this.fade(fx);
    const v = this.fade(fy);

    const a = this.hash(ix, iy);
    const b = this.hash(ix + 1, iy);
    const c = this.hash(ix, iy + 1);
    const d = this.hash(ix + 1, iy + 1);

    return this.lerp(this.lerp(a, b, u), this.lerp(c, d, u), v);
  }

  // Fractal noise (multiple octaves)
  fractal(x: number, y: number, octaves: number = 4, scale: number = 0.05): number {
    let value = 0;
    let amplitude = 1;
    let frequency = scale;
    let maxValue = 0;

    for (let i = 0; i < octaves; i++) {
      value += this.get(x, y, frequency) * amplitude;
      maxValue += amplitude;
      amplitude *= 0.5;
      frequency *= 2;
    }

    return value / maxValue;
  }
}

export class WorldGenerator {
  private seed: number;
  private map: TileData[][];
  private noise: SimpleNoise;
  private moistureNoise: SimpleNoise;
  private resourceNoise: SimpleNoise;

  constructor(seed?: number) {
    this.seed = seed ?? Math.floor(Math.random() * 2147483647);
    this.noise = new SimpleNoise(this.seed);
    this.moistureNoise = new SimpleNoise(this.seed + 1000);
    this.resourceNoise = new SimpleNoise(this.seed + 2000);
    this.map = [];
  }

  generate(): TileData[][] {
    this.map = [];

    for (let y = 0; y < MAP_HEIGHT; y++) {
      this.map[y] = [];
      for (let x = 0; x < MAP_WIDTH; x++) {
        this.map[y][x] = this.generateTile(x, y);
      }
    }

    // Place resources
    this.placeResources();

    // Ensure a clear starting area in the center
    this.clearStartingArea();

    return this.map;
  }

  private generateTile(x: number, y: number): TileData {
    const elevation = this.noise.fractal(x, y, 4, 0.04);
    const moisture = this.moistureNoise.fractal(x, y, 3, 0.06);

    let terrain: TerrainType;
    let walkable = true;
    let fertility = 0;

    if (elevation < 0.2) {
      terrain = TerrainType.DeepWater;
      walkable = false;
    } else if (elevation < 0.28) {
      terrain = TerrainType.Water;
      walkable = false;
    } else if (elevation < 0.32) {
      terrain = TerrainType.Marsh;
      fertility = 0.6;
    } else if (elevation < 0.35) {
      terrain = TerrainType.Sand;
      fertility = 0.3;
    } else if (elevation > 0.8) {
      terrain = TerrainType.Rock;
      walkable = true;
      fertility = 0;
    } else if (elevation > 0.7) {
      terrain = TerrainType.Dirt;
      fertility = 0.7;
    } else {
      // Main land area
      if (moisture > 0.6) {
        terrain = TerrainType.FertileSoil;
        fertility = 1.4;
      } else if (moisture > 0.35) {
        terrain = TerrainType.Grass;
        fertility = 1.0;
      } else {
        terrain = TerrainType.Dirt;
        fertility = 0.7;
      }
    }

    return {
      terrain,
      resource: ResourceType.None,
      walkable,
      fertility,
      building: null,
    };
  }

  private placeResources(): void {
    const rng = mulberry32(this.seed + 5000);

    for (let y = 0; y < MAP_HEIGHT; y++) {
      for (let x = 0; x < MAP_WIDTH; x++) {
        const tile = this.map[y][x];
        if (!tile.walkable) continue;

        const resourceValue = this.resourceNoise.fractal(x, y, 2, 0.08);
        const roll = rng();

        // Trees on grass/fertile soil
        if (
          (tile.terrain === TerrainType.Grass || tile.terrain === TerrainType.FertileSoil) &&
          resourceValue > 0.5 &&
          roll < 0.35
        ) {
          tile.resource = ResourceType.Tree;
          tile.walkable = false;
        }

        // Steel ore on rocky/dirt areas
        if (
          (tile.terrain === TerrainType.Rock || tile.terrain === TerrainType.Dirt) &&
          resourceValue > 0.7 &&
          roll < 0.15
        ) {
          tile.resource = ResourceType.SteelOre;
          tile.walkable = false;
        }

        // Stone chunks scattered
        if (
          tile.terrain === TerrainType.Rock &&
          roll > 0.8 &&
          roll < 0.9
        ) {
          tile.resource = ResourceType.StoneChunk;
          tile.walkable = false;
        }

        // Rare gold
        if (
          tile.terrain === TerrainType.Rock &&
          resourceValue > 0.85 &&
          roll < 0.03
        ) {
          tile.resource = ResourceType.GoldOre;
          tile.walkable = false;
        }
      }
    }
  }

  private clearStartingArea(): void {
    const centerX = Math.floor(MAP_WIDTH / 2);
    const centerY = Math.floor(MAP_HEIGHT / 2);
    const radius = 6;

    for (let y = centerY - radius; y <= centerY + radius; y++) {
      for (let x = centerX - radius; x <= centerX + radius; x++) {
        if (x < 0 || x >= MAP_WIDTH || y < 0 || y >= MAP_HEIGHT) continue;
        const dist = Math.sqrt((x - centerX) ** 2 + (y - centerY) ** 2);
        if (dist <= radius) {
          this.map[y][x].terrain = TerrainType.Grass;
          this.map[y][x].resource = ResourceType.None;
          this.map[y][x].walkable = true;
          this.map[y][x].fertility = 1.0;
        }
      }
    }
  }

  getMap(): TileData[][] {
    return this.map;
  }

  getSeed(): number {
    return this.seed;
  }
}
