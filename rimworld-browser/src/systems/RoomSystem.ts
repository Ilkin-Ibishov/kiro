import { Position, TileData } from '../config/types';
import { MAP_WIDTH, MAP_HEIGHT } from '../config/constants';
import { PlacedBuilding, BuildingSystem } from './BuildingSystem';
import { BUILDING_DEFS } from '../config/buildings.data';

/**
 * A detected room in the colony
 */
export interface Room {
  id: string;
  tiles: Position[];
  size: number;
  beauty: number;
  impressiveness: number;
  isOutdoors: boolean;
  buildings: string[]; // building IDs in this room
  type: RoomType;
}

export enum RoomType {
  Outdoors = 'outdoors',
  Bedroom = 'bedroom',
  Barracks = 'barracks',
  DiningRoom = 'dining_room',
  Kitchen = 'kitchen',
  Workshop = 'workshop',
  RecRoom = 'rec_room',
  Laboratory = 'laboratory',
  Storage = 'storage',
  Generic = 'generic',
}

/**
 * RoomSystem: Detects enclosed rooms via flood-fill and calculates room stats
 */
export class RoomSystem {
  private rooms: Room[] = [];
  private worldMap: TileData[][] = [];
  private buildingSystem!: BuildingSystem;
  private nextRoomId = 0;

  setWorldMap(map: TileData[][]): void {
    this.worldMap = map;
  }

  setBuildingSystem(buildingSystem: BuildingSystem): void {
    this.buildingSystem = buildingSystem;
  }

  getRooms(): Room[] {
    return this.rooms;
  }

  getRoomAt(x: number, y: number): Room | null {
    return this.rooms.find(r => r.tiles.some(t => t.x === x && t.y === y)) || null;
  }

  /**
   * Recalculate all rooms (call when buildings change)
   */
  recalculateRooms(): void {
    this.rooms = [];
    const visited = new Set<string>();

    for (let y = 0; y < MAP_HEIGHT; y++) {
      for (let x = 0; x < MAP_WIDTH; x++) {
        const key = `${x},${y}`;
        if (visited.has(key)) continue;

        const tile = this.worldMap[y][x];
        // Start flood-fill from walkable tiles (or tiles with passable buildings)
        if (!this.isFloorTile(x, y)) {
          visited.add(key);
          continue;
        }

        // Flood-fill to find connected space
        const roomTiles = this.floodFill(x, y, visited);
        if (roomTiles.length === 0) continue;

        // Check if the room is enclosed (doesn't touch map edges)
        const isEnclosed = this.isEnclosed(roomTiles, visited);

        if (isEnclosed && roomTiles.length <= 200) {
          // It's a valid room
          const room = this.createRoom(roomTiles);
          this.rooms.push(room);
        }
        // Large spaces or touching edges = outdoors (not tracked as rooms)
      }
    }
  }

  /**
   * Flood-fill from a starting tile to find all connected floor tiles
   */
  private floodFill(startX: number, startY: number, globalVisited: Set<string>): Position[] {
    const tiles: Position[] = [];
    const queue: Position[] = [{ x: startX, y: startY }];
    const localVisited = new Set<string>();
    localVisited.add(`${startX},${startY}`);

    while (queue.length > 0) {
      const pos = queue.shift()!;
      tiles.push(pos);
      globalVisited.add(`${pos.x},${pos.y}`);

      // Check 4-directional neighbors
      const dirs = [
        { x: 0, y: -1 }, { x: 1, y: 0 },
        { x: 0, y: 1 }, { x: -1, y: 0 },
      ];

      for (const d of dirs) {
        const nx = pos.x + d.x;
        const ny = pos.y + d.y;
        const key = `${nx},${ny}`;

        if (nx < 0 || nx >= MAP_WIDTH || ny < 0 || ny >= MAP_HEIGHT) continue;
        if (localVisited.has(key)) continue;
        if (!this.isFloorTile(nx, ny)) continue;

        localVisited.add(key);
        queue.push({ x: nx, y: ny });
      }

      // Safety: don't let rooms get too large
      if (tiles.length > 500) break;
    }

    return tiles;
  }

  /**
   * Check if a set of tiles forms an enclosed room (all borders are walls/doors)
   */
  private isEnclosed(tiles: Position[], visited: Set<string>): boolean {
    const tileSet = new Set(tiles.map(t => `${t.x},${t.y}`));

    for (const tile of tiles) {
      // If any tile is on the map edge, it's not enclosed
      if (tile.x <= 0 || tile.x >= MAP_WIDTH - 1 || tile.y <= 0 || tile.y >= MAP_HEIGHT - 1) {
        return false;
      }

      const dirs = [
        { x: 0, y: -1 }, { x: 1, y: 0 },
        { x: 0, y: 1 }, { x: -1, y: 0 },
      ];

      for (const d of dirs) {
        const nx = tile.x + d.x;
        const ny = tile.y + d.y;

        if (nx < 0 || nx >= MAP_WIDTH || ny < 0 || ny >= MAP_HEIGHT) {
          return false;
        }

        // If neighbor is in the room, that's fine
        if (tileSet.has(`${nx},${ny}`)) continue;

        // Neighbor must be a wall, door, or other impassable building
        const neighborTile = this.worldMap[ny][nx];
        if (neighborTile.building !== null) {
          // Has a building (wall or door) - that's a valid enclosure boundary
          continue;
        }

        // If it's unwalkable natural terrain (rock), also valid
        if (!neighborTile.walkable) continue;

        // It's open walkable ground with no building - room is not enclosed
        return false;
      }
    }

    return true;
  }

  /**
   * Check if a tile is a "floor" tile (walkable interior space)
   * For room detection, doors are treated as BOUNDARIES (not floor),
   * since rooms end at doors.
   */
  private isFloorTile(x: number, y: number): boolean {
    if (x < 0 || x >= MAP_WIDTH || y < 0 || y >= MAP_HEIGHT) return false;
    const tile = this.worldMap[y][x];

    // If tile has a building, check what kind
    if (tile.building) {
      const building = this.buildingSystem.getBuildingAt(x, y);
      if (building) {
        const def = BUILDING_DEFS[building.defId];
        // Doors are NOT floor for room detection (they are boundaries)
        if (def?.id === 'door') return false;
        // Passable furniture (chairs) count as floor
        if (def?.passable) return true;
        // Impassable buildings (walls, beds, tables) are NOT floor
        return false;
      }
    }

    // Regular walkable ground is floor
    return tile.walkable;
  }

  /**
   * Create a room from tiles and calculate its stats
   */
  private createRoom(tiles: Position[]): Room {
    const buildingIds: string[] = [];
    let totalBeauty = 0;

    // Find buildings in/adjacent to this room
    for (const tile of tiles) {
      const building = this.buildingSystem.getBuildingAt(tile.x, tile.y);
      if (building && building.built) {
        if (!buildingIds.includes(building.id)) {
          buildingIds.push(building.id);
          const def = BUILDING_DEFS[building.defId];
          if (def) totalBeauty += def.beauty;
        }
      }

      // Also check adjacent tiles for wall-like buildings that contribute
      const dirs = [{ x: 0, y: -1 }, { x: 1, y: 0 }, { x: 0, y: 1 }, { x: -1, y: 0 }];
      for (const d of dirs) {
        const nx = tile.x + d.x;
        const ny = tile.y + d.y;
        const adjBuilding = this.buildingSystem.getBuildingAt(nx, ny);
        if (adjBuilding && adjBuilding.built && !buildingIds.includes(adjBuilding.id)) {
          buildingIds.push(adjBuilding.id);
          const def = BUILDING_DEFS[adjBuilding.defId];
          if (def) totalBeauty += def.beauty;
        }
      }
    }

    const size = tiles.length;
    const beauty = size > 0 ? totalBeauty / size : 0;

    // Impressiveness based on size + beauty
    const impressiveness = Math.min(100, (size * 2) + (beauty * 10) + (buildingIds.length * 3));

    // Determine room type
    const type = this.determineRoomType(buildingIds);

    return {
      id: `room_${this.nextRoomId++}`,
      tiles,
      size,
      beauty,
      impressiveness,
      isOutdoors: false,
      buildings: buildingIds,
      type,
    };
  }

  /**
   * Determine room type based on what buildings are in it
   */
  private determineRoomType(buildingIds: string[]): RoomType {
    const buildings = buildingIds
      .map(id => this.buildingSystem.getBuildings().find(b => b.id === id))
      .filter(Boolean) as PlacedBuilding[];

    const provides = new Set<string>();
    for (const b of buildings) {
      const def = BUILDING_DEFS[b.defId];
      if (def?.provides) provides.add(def.provides);
    }

    if (provides.has('sleeping')) {
      const bedCount = buildings.filter(b => b.defId === 'bed').length;
      return bedCount > 1 ? RoomType.Barracks : RoomType.Bedroom;
    }
    if (provides.has('cooking')) return RoomType.Kitchen;
    if (provides.has('research')) return RoomType.Laboratory;
    if (provides.has('eating')) return RoomType.DiningRoom;
    if (provides.has('recreation')) return RoomType.RecRoom;

    return RoomType.Generic;
  }

  /**
   * Get mood modifier for a pawn being in a room
   */
  getRoomMoodEffect(room: Room | null): { id: string; label: string; effect: number } | null {
    if (!room || room.isOutdoors) return null;

    if (room.impressiveness >= 80) {
      return { id: 'room_impressive', label: `Impressive ${room.type}`, effect: 6 };
    } else if (room.impressiveness >= 50) {
      return { id: 'room_decent', label: `Decent ${room.type}`, effect: 2 };
    } else if (room.impressiveness <= 10) {
      return { id: 'room_awful', label: `Awful ${room.type}`, effect: -3 };
    }

    return null;
  }
}
