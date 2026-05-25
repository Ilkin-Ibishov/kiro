/**
 * Phase 5 Tests: Research, Growth, Save/Load & Integration
 * Run with: npx vite-node tests/phase5.test.ts
 */

import { ResearchSystem } from '../src/systems/ResearchSystem';
import { GrowthSystem, CROP_DEFS, PlantedCrop } from '../src/systems/GrowthSystem';
import { SaveManager, SaveData } from '../src/managers/SaveManager';
import { RESEARCH_PROJECTS, RESEARCH_LIST } from '../src/config/research.data';
import { PawnGenerator } from '../src/entities/PawnGenerator';
import { WorldGenerator } from '../src/world/WorldGenerator';
import { NeedsSystem } from '../src/systems/NeedsSystem';
import { WorkSystem } from '../src/systems/WorkSystem';
import { MoodSystem } from '../src/systems/MoodSystem';
import { BuildingSystem } from '../src/systems/BuildingSystem';
import { StorytellerSystem, StoryEventType } from '../src/systems/StorytellerSystem';
import { CombatSystem } from '../src/systems/CombatSystem';
import { Season, PawnState, SkillType, Passion } from '../src/config/types';
import { TICKS_PER_GAME_HOUR, TICKS_PER_DAY, MAP_WIDTH, MAP_HEIGHT } from '../src/config/constants';

// Mock localStorage for testing
const store: Record<string, string> = {};
(globalThis as any).localStorage = {
  getItem: (key: string) => store[key] ?? null,
  setItem: (key: string, val: string) => { store[key] = val; },
  removeItem: (key: string) => { delete store[key]; },
};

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

// ========================
// TEST: Research Definitions
// ========================
section('RESEARCH DEFINITIONS');

assert(Object.keys(RESEARCH_PROJECTS).length === 10, `10 research projects: ${Object.keys(RESEARCH_PROJECTS).length}`);
assert(RESEARCH_PROJECTS.stonecutting !== undefined, 'Stonecutting defined');
assert(RESEARCH_PROJECTS.electricity !== undefined, 'Electricity defined');
assert(RESEARCH_PROJECTS.turrets !== undefined, 'Turrets defined');
assert(RESEARCH_PROJECTS.electricity.prerequisites.includes('stonecutting'), 'Electricity requires stonecutting');
assert(RESEARCH_PROJECTS.turrets.prerequisites.includes('machining'), 'Turrets requires machining');
assert(RESEARCH_PROJECTS.stonecutting.cost === 400, 'Stonecutting costs 400');

// ========================
// TEST: Research System
// ========================
section('RESEARCH SYSTEM');

const research = new ResearchSystem();

// Initial state
const available = research.getAvailable();
const noPrereqs = RESEARCH_LIST.filter(r => r.prerequisites.length === 0);
assert(available.length === noPrereqs.length, `Available = no-prereq count: ${available.length}`);
assert(research.getCompleted().length === 0, 'No research completed initially');

// Set current project
const set1 = research.setCurrentProject('stonecutting');
assert(set1 === true, 'Set stonecutting as current');
assert(research.getCurrentProject()!.project.id === 'stonecutting', 'Current project is stonecutting');

// Can't set project with unmet prerequisites
const set2 = research.setCurrentProject('electricity');
assert(set2 === false, 'Cannot set electricity (requires stonecutting)');

// Progress research
const pawnGen = new PawnGenerator(42);
const researcher = pawnGen.generate(32, 32);
// Give researcher high intellectual
const intSkill = researcher.skills.find(s => s.type === SkillType.Intellectual)!;
intSkill.level = 10;

// Add enough progress to complete
let completed = false;
for (let i = 0; i < 100; i++) {
  completed = research.addProgress(researcher, 60); // 60 ticks per iteration
  if (completed) break;
}
assert(completed, 'Research completed with enough work');
assert(research.isCompleted('stonecutting'), 'Stonecutting marked complete');
assert(research.getCurrentProject() === null, 'No current project after completion');

// Electricity should now be available
const available2 = research.getAvailable();
assert(available2.some(r => r.id === 'electricity'), 'Electricity now available');

// Set and complete electricity
research.setCurrentProject('electricity');
for (let i = 0; i < 200; i++) {
  if (research.addProgress(researcher, 60)) break;
}
assert(research.isCompleted('electricity'), 'Electricity completed');

// Machining should now be available (requires electricity)
const available3 = research.getAvailable();
assert(available3.some(r => r.id === 'machining'), 'Machining now available');

// Check unlock
assert(research.isUnlocked('wall_stone'), 'Stone wall unlocked by stonecutting');

// ========================
// TEST: Research Serialization
// ========================
section('RESEARCH SERIALIZATION');

const serialized = research.serialize();
assert(serialized.completed.length === 2, `2 completed in serialized: ${serialized.completed.length}`);
assert(serialized.completed.includes('stonecutting'), 'Contains stonecutting');
assert(serialized.completed.includes('electricity'), 'Contains electricity');

const research2 = new ResearchSystem();
research2.deserialize(serialized);
assert(research2.isCompleted('stonecutting'), 'Deserialized: stonecutting complete');
assert(research2.isCompleted('electricity'), 'Deserialized: electricity complete');

// ========================
// TEST: Growth System - Crop Definitions
// ========================
section('GROWTH - CROP DEFINITIONS');

assert(Object.keys(CROP_DEFS).length === 4, `4 crop types: ${Object.keys(CROP_DEFS).length}`);
assert(CROP_DEFS.rice.growthDays === 4, 'Rice grows in 4 days');
assert(CROP_DEFS.corn.growthDays === 12, 'Corn grows in 12 days');
assert(CROP_DEFS.potatoes.yield === 10, 'Potatoes yield 10');
assert(CROP_DEFS.rice.growsInWinter === false, 'Rice dies in winter');

// ========================
// TEST: Growth System - Planting & Growing
// ========================
section('GROWTH - PLANTING & GROWING');

const growth = new GrowthSystem();

// Plant rice
const crop1 = growth.plant('rice', { x: 30, y: 30 }, 0);
assert(crop1 !== null, 'Rice planted');
assert(crop1!.growth === 0, 'Starts at 0 growth');
assert(crop1!.harvestable === false, 'Not harvestable initially');

// Can't plant twice at same position
const crop2 = growth.plant('rice', { x: 30, y: 30 }, 0);
assert(crop2 === null, 'Cannot plant at same position');

// Plant at different position
const crop3 = growth.plant('corn', { x: 31, y: 30 }, 0);
assert(crop3 !== null, 'Corn planted at different pos');

// Grow for some time (spring)
growth.update(TICKS_PER_GAME_HOUR * 24, Season.Spring); // 1 day
const crops = growth.getCrops();
const riceCrop = crops.find(c => c.cropId === 'rice')!;
assert(riceCrop.growth > 0, `Rice grew after 1 day: ${riceCrop.growth.toFixed(3)}`);
assert(riceCrop.growth < 1, 'Rice not fully grown in 1 day');

// Grow rice to completion (4 days)
growth.update(TICKS_PER_GAME_HOUR * 24 * 5, Season.Spring); // 5 more days
assert(riceCrop.harvestable === true, 'Rice harvestable after enough days');

// ========================
// TEST: Growth System - Harvesting
// ========================
section('GROWTH - HARVESTING');

const harvestYield = growth.harvest(riceCrop.id);
assert(harvestYield === 6, `Rice yield correct: ${harvestYield}`);
assert(growth.getCropAt(30, 30) === null, 'Crop removed after harvest');

// Can't harvest unharvested crop
const cornCrop = growth.getCrops().find(c => c.cropId === 'corn')!;
const earlyHarvest = growth.harvest(cornCrop.id);
assert(earlyHarvest === 0, 'Cannot harvest unfinished crop');

// ========================
// TEST: Growth System - Winter Kill
// ========================
section('GROWTH - SEASONS');

const growth2 = new GrowthSystem();
growth2.plant('rice', { x: 10, y: 10 }, 0);

// Update in winter
growth2.update(TICKS_PER_GAME_HOUR * 24, Season.Winter);
const winterCrop = growth2.getCrops()[0];
assert(winterCrop.dead === true, 'Rice dies in winter');

// Clean dead
const dead = growth2.cleanDead();
assert(dead.length === 1, 'Dead crop cleaned');
assert(growth2.getCrops().length === 0, 'No crops remaining');

// Summer bonus
const growth3 = new GrowthSystem();
const summer1 = growth3.plant('rice', { x: 5, y: 5 }, 0)!;
growth3.update(TICKS_PER_GAME_HOUR * 24, Season.Summer);
const summerGrowth = summer1.growth;

const growth4 = new GrowthSystem();
const spring1 = growth4.plant('rice', { x: 5, y: 5 }, 0)!;
growth4.update(TICKS_PER_GAME_HOUR * 24, Season.Spring);
const springGrowth = spring1.growth;

assert(summerGrowth > springGrowth, `Summer grows faster: ${summerGrowth.toFixed(3)} > ${springGrowth.toFixed(3)}`);

// ========================
// TEST: Growth Stages
// ========================
section('GROWTH - STAGES');

const growth5 = new GrowthSystem();
const stageCrop = growth5.plant('rice', { x: 1, y: 1 }, 0)!;
assert(growth5.getGrowthStage(stageCrop) === 0, 'Stage 0 at start');

stageCrop.growth = 0.5;
assert(growth5.getGrowthStage(stageCrop) === 2, `Stage 2 at 50%: ${growth5.getGrowthStage(stageCrop)}`);

stageCrop.growth = 0.99;
assert(growth5.getGrowthStage(stageCrop) === 3, `Stage 3 at 99%: ${growth5.getGrowthStage(stageCrop)}`);

// ========================
// TEST: Save Manager
// ========================
section('SAVE/LOAD');

const saveManager = new SaveManager();

// Create mock save data
const worldGen = new WorldGenerator(123);
const worldMap = worldGen.generate();
const testPawns = [pawnGen.generate(32, 32), pawnGen.generate(34, 32)];

const saveData = {
  seed: 123,
  gameTime: { tick: 5000, hour: 12, day: 3, season: Season.Spring, year: 5500 },
  pawns: testPawns,
  resources: { wood: 50, steel: 30, stone: 10, rawFood: 25, meals: 5, gold: 2, silver: 15 },
  buildings: [],
  zones: [],
  crops: [],
  research: { completed: ['stonecutting'], current: 'electricity', progress: 400 },
  storyteller: { raidCount: 2, difficulty: 1.2 },
  worldMap,
};

// Save
const saved = saveManager.save(saveData);
assert(saved === true, 'Save successful');
assert(saveManager.hasSave(), 'Save exists');

// Load
const loaded = saveManager.load();
assert(loaded !== null, 'Load successful');
assert(loaded!.seed === 123, 'Seed preserved');
assert(loaded!.pawns.length === 2, 'Pawns preserved');
assert(loaded!.resources.wood === 50, 'Resources preserved');
assert(loaded!.research.completed.includes('stonecutting'), 'Research preserved');
assert(loaded!.gameTime.hour === 12, 'Game time preserved');

// Save info
const info = saveManager.getSaveInfo();
assert(info !== null, 'Save info available');
assert(info!.pawns === 2, 'Save info shows pawn count');

// Save size
const size = saveManager.getSaveSize();
assert(size > 0, `Save size: ${size}KB`);

// Auto-save
saveManager.autoSave(saveData);
assert(saveManager.hasAutoSave(), 'Auto-save exists');
const autoLoaded = saveManager.loadAutoSave();
assert(autoLoaded !== null, 'Auto-save loaded');

// Delete
saveManager.deleteSave();
assert(!saveManager.hasSave(), 'Save deleted');

// ========================
// TEST: Integration - Full Game Loop Simulation
// ========================
section('INTEGRATION - GAME LOOP');

// Simulate a mini game loop
const needsSystem = new NeedsSystem();
const workSystem = new WorkSystem();
workSystem.setWorldMap(worldMap);
const moodSystem = new MoodSystem();
const storyteller = new StorytellerSystem();
const combatSystem = new CombatSystem();
combatSystem.setWorldMap(worldMap);
const researchSys = new ResearchSystem();
const growthSys = new GrowthSystem();

// Create pawns
const pawns = [
  pawnGen.generate(30, 30),
  pawnGen.generate(32, 32),
  pawnGen.generate(34, 30),
];

// Simulate 5 game days
let tick = 0;
let eventsTriggered = 0;
let mealsEaten = 0;

for (let day = 0; day < 5; day++) {
  for (let hour = 0; hour < 24; hour++) {
    const ticks = TICKS_PER_GAME_HOUR;
    tick += ticks;

    // Update needs
    for (const pawn of pawns) {
      needsSystem.update(pawn, ticks);
      moodSystem.update(pawn, tick);

      // Auto-eat when hungry
      if (pawn.needs.hunger < 30 && workSystem.consumeMeal()) {
        pawn.needs.hunger = Math.min(100, pawn.needs.hunger + 50);
        mealsEaten++;
      }

      // Auto-sleep at night
      if (hour >= 22 || hour < 6) {
        pawn.state = PawnState.Sleeping;
      } else {
        pawn.state = PawnState.Idle;
      }
    }

    // Update crops
    const season = day < 3 ? Season.Spring : Season.Summer;
    growthSys.update(ticks, season);

    // Check storyteller (skip grace period)
    const ev = storyteller.update(tick + TICKS_PER_DAY * 3, workSystem.getColonyWealth(), pawns.length);
    if (ev) eventsTriggered++;
  }
}

assert(tick === TICKS_PER_GAME_HOUR * 24 * 5, `Simulated 5 days: ${tick} ticks`);
assert(mealsEaten > 0, `Pawns ate meals: ${mealsEaten}`);

// Pawns should have varying needs
for (const pawn of pawns) {
  assert(pawn.needs.hunger >= 0 && pawn.needs.hunger <= 100, `Pawn hunger valid: ${pawn.needs.hunger.toFixed(1)}`);
  assert(pawn.needs.rest >= 0 && pawn.needs.rest <= 100, `Pawn rest valid: ${pawn.needs.rest.toFixed(1)}`);
  assert(pawn.needs.mood >= 0 && pawn.needs.mood <= 100, `Pawn mood valid: ${pawn.needs.mood.toFixed(1)}`);
}

// Plant and grow crops
growthSys.plant('rice', { x: 20, y: 20 }, 0);
growthSys.update(TICKS_PER_DAY * 5, Season.Summer);
const harvestable = growthSys.getCrops().filter(c => c.harvestable);
assert(harvestable.length > 0, 'Crops are harvestable after 5 days');

// ========================
// TEST: Integration - Wealth Scaling
// ========================
section('INTEGRATION - WEALTH');

const ws2 = new WorkSystem();
ws2.setWorldMap(worldMap);
const wealth1 = ws2.getColonyWealth();
ws2.addResource('gold', 50);
const wealth2 = ws2.getColonyWealth();
assert(wealth2 > wealth1, `Wealth increased with gold: ${wealth1} -> ${wealth2}`);
assert(wealth2 - wealth1 === 500, `Gold adds 10 per unit: diff=${wealth2 - wealth1}`);

// ========================
// SUMMARY
// ========================
console.log('\n' + '═'.repeat(50));
console.log(`PHASE 5 TEST RESULTS: ${passed} passed, ${failed} failed`);
console.log('═'.repeat(50));

if (failed > 0) {
  process.exit(1);
}
