/**
 * Phase 3 Tests: Building & Rooms System
 * Run with: npx vite-node tests/phase3.test.ts
 */

import { BuildingSystem, PlacedBuilding } from '../src/systems/BuildingSystem';
import { RoomSystem, RoomType } from '../src/systems/RoomSystem';
import { WorkSystem } from '../src/systems/WorkSystem';
import { BUILDING_DEFS, BUILDING_LIST } from '../src/config/buildings.data';
import { WorldGenerator } from '../src/world/WorldGenerator';
import { TileData, TerrainType, ResourceType, WorkType } from '../src/config/types';
import { MAP_WIDTH, MAP_HEIGHT } from '../src/config/constants';

let passed = 0;
let failed = 0;

function assert(condition: boolean, message: string): void {
  if (condition) {
    console.log(`  ✓ ${message}`);
    passed++;
  } else {
    console.error(`  ✗ FAIL: ${message}`);
    failed++;
  }
}

function section(title: string): void {
  console.log(`\n━━━ ${title} ━━━`);
}

/**
 * Create a simple flat map for testing (all grass, no obstacles)
 */
function createFlatMap(): TileData[][] {
  const map: TileData[][] = [];
  for (let y = 0; y < MAP_HEIGHT; y++) {
    map[y] = [];
    for (let x = 0; x < MAP_WIDTH; x++) {
      map[y][x] = {
        terrain: TerrainType.Grass,
        resource: ResourceType.None,
        walkable: true,
        fertility: 1.0,
        building: null,
      };
    }
  }
  return map;
}

// ========================
// TEST: Building Definitions
// ========================
section('BUILDING DEFINITIONS');

assert(Object.keys(BUILDING_DEFS).length >= 10, `At least 10 building defs: ${Object.keys(BUILDING_DEFS).length}`);
assert(BUILDING_DEFS.wall !== undefined, 'Wall defined');
assert(BUILDING_DEFS.door !== undefined, 'Door defined');
assert(BUILDING_DEFS.bed !== undefined, 'Bed defined');
assert(BUILDING_DEFS.stove !== undefined, 'Stove defined');
assert(BUILDING_DEFS.research_bench !== undefined, 'Research bench defined');
assert(BUILDING_DEFS.wall.passable === false, 'Wall is not passable');
assert(BUILDING_DEFS.door.passable === true, 'Door is passable');
assert(BUILDING_DEFS.bed.provides === 'sleeping', 'Bed provides sleeping');
assert(BUILDING_DEFS.stove.provides === 'cooking', 'Stove provides cooking');

// ========================
// TEST: Building Placement
// ========================
section('BUILDING PLACEMENT');

const map1 = createFlatMap();
const bs = new BuildingSystem();
bs.setWorldMap(map1);

// Place a wall
const result1 = bs.placeBlueprint('wall', { x: 10, y: 10 });
assert(result1 !== null, 'Wall blueprint placed successfully');
assert(result1!.building.defId === 'wall', 'Building has correct defId');
assert(result1!.building.built === false, 'Building starts unbuilt');
assert(result1!.task.type === WorkType.Construct, 'Task is construction type');
assert(map1[10][10].building === result1!.building.id, 'Tile marked with building ID');
assert(map1[10][10].walkable === false, 'Tile is now not walkable (wall)');

// Place a door
const result2 = bs.placeBlueprint('door', { x: 11, y: 10 });
assert(result2 !== null, 'Door blueprint placed');
assert(map1[10][11].walkable === true, 'Door tile remains walkable');

// Can't place on existing building
const result3 = bs.placeBlueprint('wall', { x: 10, y: 10 });
assert(result3 === null, 'Cannot place on existing building');

// Can't place on water
map1[20][20].terrain = TerrainType.Water as any;
const result4 = bs.placeBlueprint('wall', { x: 20, y: 20 });
assert(result4 === null, 'Cannot place on water');

// Place a 2x1 building (table)
const result5 = bs.placeBlueprint('table', { x: 15, y: 15 });
assert(result5 !== null, 'Table (2x1) placed');
assert(map1[15][15].building !== null, 'First tile marked');
assert(map1[15][16].building !== null, 'Second tile marked');

// ========================
// TEST: Building Completion
// ========================
section('BUILDING COMPLETION');

bs.completeBuilding(result1!.building.id);
const completedBuilding = bs.getBuildings().find(b => b.id === result1!.building.id);
assert(completedBuilding!.built === true, 'Building marked as built');

// ========================
// TEST: Building Removal
// ========================
section('BUILDING REMOVAL');

const wallId = result1!.building.id;
bs.removeBuilding(wallId);
assert(bs.getBuildingAt(10, 10) === null, 'Building removed from system');
assert(map1[10][10].building === null, 'Tile cleared');
assert(map1[10][10].walkable === true, 'Tile walkable again');

// ========================
// TEST: Building Damage
// ========================
section('BUILDING DAMAGE');

const wallResult = bs.placeBlueprint('wall', { x: 5, y: 5 });
assert(wallResult !== null, 'Placed wall for damage test');
bs.completeBuilding(wallResult!.building.id);

const destroyed = bs.damageBuilding(wallResult!.building.id, 100);
assert(destroyed === false, 'Not destroyed at 100 damage (HP=200)');

const destroyed2 = bs.damageBuilding(wallResult!.building.id, 150);
assert(destroyed2 === true, 'Destroyed at 150 more damage');
assert(bs.getBuildingAt(5, 5) === null, 'Destroyed building removed');

// ========================
// TEST: Find Nearest Provider
// ========================
section('FIND PROVIDERS');

const map2 = createFlatMap();
const bs2 = new BuildingSystem();
bs2.setWorldMap(map2);

// Place and complete some beds
const bed1 = bs2.placeBlueprint('bed', { x: 20, y: 20 });
bs2.completeBuilding(bed1!.building.id);
const bed2 = bs2.placeBlueprint('bed', { x: 30, y: 30 });
bs2.completeBuilding(bed2!.building.id);

const nearest = bs2.findNearestProvider({ x: 22, y: 22 }, 'sleeping');
assert(nearest !== null, 'Found nearest sleeping provider');
assert(nearest!.position.x === 20 && nearest!.position.y === 20, 'Nearest is correct bed');

const allBeds = bs2.getBuildingsProviding('sleeping');
assert(allBeds.length === 2, `Found all beds: ${allBeds.length}`);

const noStove = bs2.findNearestProvider({ x: 22, y: 22 }, 'cooking');
assert(noStove === null, 'No cooking provider when none exists');

// ========================
// TEST: Room Detection
// ========================
section('ROOM DETECTION');

// Create a simple enclosed room: walls on all sides with a door
const map3 = createFlatMap();
const bs3 = new BuildingSystem();
bs3.setWorldMap(map3);
const rs = new RoomSystem();
rs.setWorldMap(map3);
rs.setBuildingSystem(bs3);

// Build a 5x5 room (walls around perimeter, door on south wall)
// Walls: top row
for (let x = 10; x < 15; x++) {
  const r = bs3.placeBlueprint('wall', { x, y: 10 });
  if (r) bs3.completeBuilding(r.building.id);
}
// Walls: bottom row (with door at x=12)
for (let x = 10; x < 15; x++) {
  if (x === 12) {
    const r = bs3.placeBlueprint('door', { x, y: 14 });
    if (r) bs3.completeBuilding(r.building.id);
  } else {
    const r = bs3.placeBlueprint('wall', { x, y: 14 });
    if (r) bs3.completeBuilding(r.building.id);
  }
}
// Walls: left column
for (let y = 11; y < 14; y++) {
  const r = bs3.placeBlueprint('wall', { x: 10, y });
  if (r) bs3.completeBuilding(r.building.id);
}
// Walls: right column
for (let y = 11; y < 14; y++) {
  const r = bs3.placeBlueprint('wall', { x: 14, y });
  if (r) bs3.completeBuilding(r.building.id);
}

// Recalculate rooms
rs.recalculateRooms();
const rooms = rs.getRooms();

assert(rooms.length >= 1, `At least 1 room detected: ${rooms.length}`);

// The interior should be a room (3x3 = 9 tiles inside including door)
const interiorRoom = rooms.find(r => r.size >= 3 && r.size <= 15);
assert(interiorRoom !== undefined, `Found room with reasonable size: ${interiorRoom?.size}`);

if (interiorRoom) {
  assert(interiorRoom.isOutdoors === false, 'Room is enclosed');
  assert(interiorRoom.type === RoomType.Generic, `Room type is generic (no furniture): ${interiorRoom.type}`);
}

// ========================
// TEST: Room Type Detection
// ========================
section('ROOM TYPE DETECTION');

// Add a bed inside the room to make it a bedroom
const bedInRoom = bs3.placeBlueprint('bed', { x: 11, y: 11 });
if (bedInRoom) bs3.completeBuilding(bedInRoom.building.id);

rs.recalculateRooms();
const rooms2 = rs.getRooms();
const bedroom = rooms2.find(r => r.type === RoomType.Bedroom);
assert(bedroom !== undefined, 'Room detected as bedroom after adding bed');

// ========================
// TEST: Room Stats
// ========================
section('ROOM STATS');

if (bedroom) {
  assert(bedroom.beauty !== undefined, `Room has beauty stat: ${bedroom.beauty}`);
  assert(bedroom.impressiveness >= 0, `Room has impressiveness: ${bedroom.impressiveness}`);
  assert(bedroom.buildings.length > 0, `Room has buildings: ${bedroom.buildings.length}`);
}

// ========================
// TEST: Room Mood Effects
// ========================
section('ROOM MOOD EFFECTS');

const moodEffect = rs.getRoomMoodEffect(bedroom || null);
// Small room with one bed - might be awful or neutral
assert(moodEffect === null || moodEffect.effect !== undefined, 'Mood effect has valid structure');

// Test with null room (outdoors)
const outdoorEffect = rs.getRoomMoodEffect(null);
assert(outdoorEffect === null, 'No mood effect for outdoors/null');

// ========================
// TEST: Work System - Construction Tasks
// ========================
section('CONSTRUCTION TASKS');

const ws = new WorkSystem();
const flatMap = createFlatMap();
ws.setWorldMap(flatMap);

// Test canAfford
assert(ws.canAfford({ wood: 5 }) === true, 'Can afford 5 wood');
assert(ws.canAfford({ wood: 100 }) === false, 'Cannot afford 100 wood');

// Test spendResources
const beforeWood = ws.getResources().wood;
const spent = ws.spendResources({ wood: 5, steel: 2 });
assert(spent === true, 'Spent resources successfully');
assert(ws.getResources().wood === beforeWood - 5, 'Wood decreased');

// Test colony wealth
const wealth = ws.getColonyWealth();
assert(wealth > 0, `Colony wealth calculated: ${wealth}`);

// ========================
// TEST: Zones
// ========================
section('ZONES');

const zoneBS = new BuildingSystem();
zoneBS.setWorldMap(createFlatMap());

const zone = zoneBS.createZone('growing', [
  { x: 30, y: 30 }, { x: 31, y: 30 }, { x: 32, y: 30 },
  { x: 30, y: 31 }, { x: 31, y: 31 }, { x: 32, y: 31 },
], 'rice');

assert(zone.type === 'growing', 'Zone type is growing');
assert(zone.tiles.length === 6, `Zone has 6 tiles: ${zone.tiles.length}`);
assert(zone.cropType === 'rice', 'Zone has crop type');

const stockZone = zoneBS.createZone('stockpile', [
  { x: 25, y: 25 }, { x: 26, y: 25 },
]);
assert(stockZone.type === 'stockpile', 'Stockpile zone created');

const allZones = zoneBS.getZones();
assert(allZones.length === 2, `2 zones total: ${allZones.length}`);

// ========================
// SUMMARY
// ========================
console.log('\n' + '═'.repeat(50));
console.log(`PHASE 3 TEST RESULTS: ${passed} passed, ${failed} failed`);
console.log('═'.repeat(50));

if (failed > 0) {
  process.exit(1);
}
