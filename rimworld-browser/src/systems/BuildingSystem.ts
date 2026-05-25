import { Position, TileData, WorkType } from '../config/types';
import { MAP_WIDTH, MAP_HEIGHT } from '../config/constants';
import { BuildingDef, BUILDING_DEFS } from '../config/buildings.data';
import { Task } from './WorkSystem';

/**
 * A placed building in the world
 */
export interface PlacedBuilding {
  id: string;
  defId: string;
  position: Position;
  size: { w: number; h: number };
  hitPoints: number;
  maxHitPoints: number;
  built: boolean; // false = blueprint/under construction
  buildProgress: number; // 0 to workToBuild
}

/**
 * A zone designation (growing zone or stockpile)
 */
export interface Zone {
  id: string;
  type: 'stockpile' | 'growing';
  tiles: Position[];
  label: string;
  cropType?: string; // For growing zones
}

/**
 * BuildingSystem: Manages building placement, construction, zones
 */
export class BuildingSystem {
  private buildings: PlacedBuilding[] = [];
  private zones: Zone[] = [];
  private worldMap: TileData[][] = [];
  private nextBuildingId = 0;
  private nextZoneId = 0;

  setWorldMap(map: TileData[][]): void {
    this.worldMap = map;
  }

  getBuildings(): PlacedBuilding[] {
    return this.buildings;
  }

  getZones(): Zone[] {
    return this.zones;
  }

  getBuildingAt(x: number, y: number): PlacedBuilding | null {
    return this.buildings.find(b => {
      for (let dy = 0; dy < b.size.h; dy++) {
        for (let dx = 0; dx < b.size.w; dx++) {
          if (b.position.x + dx === x && b.position.y + dy === y) return true;
        }
      }
      return false;
    }) || null;
  }

  getBuildingDef(defId: string): BuildingDef | undefined {
    return BUILDING_DEFS[defId];
  }

  /**
   * Place a building blueprint. Returns the building and a construction task.
   * Returns null if placement is invalid.
   */
  placeBlueprint(defId: string, position: Position): { building: PlacedBuilding; task: Task } | null {
    const def = BUILDING_DEFS[defId];
    if (!def) return null;

    // Check if placement is valid
    if (!this.canPlace(def, position)) return null;

    const building: PlacedBuilding = {
      id: `building_${this.nextBuildingId++}`,
      defId,
      position,
      size: { ...def.size },
      hitPoints: def.hitPoints,
      maxHitPoints: def.hitPoints,
      built: false,
      buildProgress: 0,
    };

    this.buildings.push(building);

    // Mark tiles as having a building (walkable depends on building type)
    this.markTiles(building, def);

    // Create construction task
    const task: Task = {
      id: `build_${building.id}`,
      type: WorkType.Construct,
      position,
      progress: 0,
      workRequired: def.workToBuild,
      assignedPawn: null,
      completed: false,
    };

    return { building, task };
  }

  /**
   * Mark a building as complete
   */
  completeBuilding(buildingId: string): void {
    const building = this.buildings.find(b => b.id === buildingId);
    if (building) {
      building.built = true;
    }
  }

  /**
   * Check if a building can be placed at position
   */
  canPlace(def: BuildingDef, position: Position): boolean {
    for (let dy = 0; dy < def.size.h; dy++) {
      for (let dx = 0; dx < def.size.w; dx++) {
        const x = position.x + dx;
        const y = position.y + dy;

        if (x < 0 || x >= MAP_WIDTH || y < 0 || y >= MAP_HEIGHT) return false;

        const tile = this.worldMap[y][x];

        // Can't build on water
        if (tile.terrain === 'water' || tile.terrain === 'deep_water') return false;

        // Can't build where another building exists
        if (tile.building !== null) return false;
      }
    }
    return true;
  }

  /**
   * Create a zone
   */
  createZone(type: 'stockpile' | 'growing', tiles: Position[], cropType?: string): Zone {
    const zone: Zone = {
      id: `zone_${this.nextZoneId++}`,
      type,
      tiles: [...tiles],
      label: type === 'growing' ? 'Growing Zone' : 'Stockpile',
      cropType,
    };
    this.zones.push(zone);
    return zone;
  }

  /**
   * Remove a building
   */
  removeBuilding(buildingId: string): void {
    const idx = this.buildings.findIndex(b => b.id === buildingId);
    if (idx === -1) return;

    const building = this.buildings[idx];
    const def = BUILDING_DEFS[building.defId];

    // Clear tile markers
    for (let dy = 0; dy < building.size.h; dy++) {
      for (let dx = 0; dx < building.size.w; dx++) {
        const x = building.position.x + dx;
        const y = building.position.y + dy;
        if (x >= 0 && x < MAP_WIDTH && y >= 0 && y < MAP_HEIGHT) {
          this.worldMap[y][x].building = null;
          this.worldMap[y][x].walkable = true;
        }
      }
    }

    this.buildings.splice(idx, 1);
  }

  /**
   * Damage a building. Returns true if destroyed.
   */
  damageBuilding(buildingId: string, damage: number): boolean {
    const building = this.buildings.find(b => b.id === buildingId);
    if (!building) return false;

    building.hitPoints -= damage;
    if (building.hitPoints <= 0) {
      this.removeBuilding(buildingId);
      return true;
    }
    return false;
  }

  /**
   * Find the nearest building that provides a specific service
   */
  findNearestProvider(pos: Position, provides: string): PlacedBuilding | null {
    let nearest: PlacedBuilding | null = null;
    let nearestDist = Infinity;

    for (const building of this.buildings) {
      if (!building.built) continue;
      const def = BUILDING_DEFS[building.defId];
      if (def?.provides !== provides) continue;

      const dist = Math.abs(building.position.x - pos.x) + Math.abs(building.position.y - pos.y);
      if (dist < nearestDist) {
        nearestDist = dist;
        nearest = building;
      }
    }

    return nearest;
  }

  /**
   * Get all buildings providing a service
   */
  getBuildingsProviding(provides: string): PlacedBuilding[] {
    return this.buildings.filter(b => {
      if (!b.built) return false;
      const def = BUILDING_DEFS[b.defId];
      return def?.provides === provides;
    });
  }

  private markTiles(building: PlacedBuilding, def: BuildingDef): void {
    for (let dy = 0; dy < building.size.h; dy++) {
      for (let dx = 0; dx < building.size.w; dx++) {
        const x = building.position.x + dx;
        const y = building.position.y + dy;
        if (x >= 0 && x < MAP_WIDTH && y >= 0 && y < MAP_HEIGHT) {
          this.worldMap[y][x].building = building.id;
          if (!def.passable) {
            this.worldMap[y][x].walkable = false;
          }
        }
      }
    }
  }
}
