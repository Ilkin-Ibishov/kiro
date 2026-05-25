import { Position, Season } from '../config/types';
import { TICKS_PER_GAME_HOUR, DAYS_PER_SEASON } from '../config/constants';

/**
 * Crop definitions
 */
export interface CropDef {
  id: string;
  label: string;
  growthDays: number;    // Days to fully grow
  yield: number;         // Food units per harvest
  minFertility: number;  // Minimum soil fertility
  stages: number;        // Visual growth stages
  growsInWinter: boolean;
}

export const CROP_DEFS: Record<string, CropDef> = {
  rice: {
    id: 'rice',
    label: 'Rice',
    growthDays: 4,
    yield: 6,
    minFertility: 0.5,
    stages: 4,
    growsInWinter: false,
  },
  corn: {
    id: 'corn',
    label: 'Corn',
    growthDays: 12,
    yield: 20,
    minFertility: 0.7,
    stages: 4,
    growsInWinter: false,
  },
  potatoes: {
    id: 'potatoes',
    label: 'Potatoes',
    growthDays: 6,
    yield: 10,
    minFertility: 0.3,
    stages: 4,
    growsInWinter: false,
  },
  healroot: {
    id: 'healroot',
    label: 'Healroot',
    growthDays: 8,
    yield: 1,
    minFertility: 0.5,
    stages: 4,
    growsInWinter: false,
  },
};

/**
 * A planted crop instance
 */
export interface PlantedCrop {
  id: string;
  cropId: string;
  position: Position;
  growth: number;        // 0.0 to 1.0 (percentage grown)
  planted: number;       // Tick when planted
  harvestable: boolean;
  dead: boolean;
}

/**
 * GrowthSystem: Manages crop growth, seasons, harvesting
 */
export class GrowthSystem {
  private crops: PlantedCrop[] = [];
  private nextCropId: number = 0;

  getCrops(): PlantedCrop[] {
    return this.crops;
  }

  getCropAt(x: number, y: number): PlantedCrop | null {
    return this.crops.find(c => c.position.x === x && c.position.y === y) || null;
  }

  /**
   * Plant a crop at a position
   */
  plant(cropId: string, position: Position, currentTick: number): PlantedCrop | null {
    const def = CROP_DEFS[cropId];
    if (!def) return null;

    // Check if already planted here
    if (this.getCropAt(position.x, position.y)) return null;

    const crop: PlantedCrop = {
      id: `crop_${this.nextCropId++}`,
      cropId,
      position,
      growth: 0,
      planted: currentTick,
      harvestable: false,
      dead: false,
    };

    this.crops.push(crop);
    return crop;
  }

  /**
   * Update all crop growth
   * @param ticks Game ticks passed
   * @param season Current season
   * @param fertility Map fertility values (optional)
   */
  update(ticks: number, season: Season): void {
    const ticksPerGrowthDay = TICKS_PER_GAME_HOUR * 24; // 1 growth day = 1 game day

    for (const crop of this.crops) {
      if (crop.dead || crop.harvestable) continue;

      const def = CROP_DEFS[crop.cropId];
      if (!def) continue;

      // Check season - crops don't grow in winter (unless indoor)
      if (season === Season.Winter && !def.growsInWinter) {
        // Crop dies in winter
        crop.dead = true;
        continue;
      }

      // Growth rate: how much growth per tick
      const totalGrowthTicks = def.growthDays * ticksPerGrowthDay;
      const growthPerTick = 1.0 / totalGrowthTicks;

      // Apply growth (season bonus in summer)
      let seasonMultiplier = 1.0;
      if (season === Season.Summer) seasonMultiplier = 1.2;
      if (season === Season.Fall) seasonMultiplier = 0.8;

      crop.growth += growthPerTick * ticks * seasonMultiplier;

      if (crop.growth >= 1.0) {
        crop.growth = 1.0;
        crop.harvestable = true;
      }
    }
  }

  /**
   * Harvest a crop. Returns yield amount or 0 if not harvestable.
   */
  harvest(cropId: string): number {
    const idx = this.crops.findIndex(c => c.id === cropId);
    if (idx === -1) return 0;

    const crop = this.crops[idx];
    if (!crop.harvestable) return 0;

    const def = CROP_DEFS[crop.cropId];
    if (!def) return 0;

    // Remove crop
    this.crops.splice(idx, 1);
    return def.yield;
  }

  /**
   * Remove dead crops
   */
  cleanDead(): PlantedCrop[] {
    const dead = this.crops.filter(c => c.dead);
    this.crops = this.crops.filter(c => !c.dead);
    return dead;
  }

  /**
   * Get growth stage (0-based) for rendering
   */
  getGrowthStage(crop: PlantedCrop): number {
    const def = CROP_DEFS[crop.cropId];
    if (!def) return 0;
    return Math.min(def.stages - 1, Math.floor(crop.growth * def.stages));
  }

  /**
   * Serialization
   */
  serialize(): PlantedCrop[] {
    return [...this.crops];
  }

  deserialize(data: PlantedCrop[]): void {
    this.crops = data;
  }
}
