/**
 * Phase 2 Tests: Pawn Intelligence Systems
 * Run with: npx ts-node --esm tests/phase2.test.ts
 * Or: npx vite-node tests/phase2.test.ts
 */

import { NeedsSystem } from '../src/systems/NeedsSystem';
import { WorkSystem, ColonyResources } from '../src/systems/WorkSystem';
import { MoodSystem, MentalBreakType } from '../src/systems/MoodSystem';
import { PawnAI } from '../src/ai/PawnAI';
import { PawnGenerator } from '../src/entities/PawnGenerator';
import { WorldGenerator } from '../src/world/WorldGenerator';
import { GameClock } from '../src/managers/GameClock';
import { Pathfinding } from '../src/utils/Pathfinding';
import { PawnData, PawnState, WorkType, ResourceType, TICKS_PER_GAME_HOUR } from '../src/config/types';
import { TICKS_PER_GAME_HOUR as TPH, HUNGER_DRAIN_PER_HOUR, REST_DRAIN_PER_HOUR, MAP_WIDTH, MAP_HEIGHT } from '../src/config/constants';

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
// TEST: Pawn Generation
// ========================
section('PAWN GENERATION');

const pawnGen = new PawnGenerator(42);
const pawn1 = pawnGen.generate(32, 32);

assert(pawn1.name.length > 0, 'Pawn has a name');
assert(pawn1.nickname.length > 0, 'Pawn has a nickname');
assert(pawn1.age >= 18 && pawn1.age <= 55, `Pawn age valid: ${pawn1.age}`);
assert(pawn1.traits.length >= 2 && pawn1.traits.length <= 3, `Pawn has 2-3 traits: ${pawn1.traits.length}`);
assert(pawn1.skills.length === 8, `Pawn has 8 skills: ${pawn1.skills.length}`);
assert(pawn1.needs.hunger >= 70, `Pawn starts with hunger >= 70: ${pawn1.needs.hunger}`);
assert(pawn1.needs.rest >= 70, `Pawn starts with rest >= 70: ${pawn1.needs.rest}`);
assert(pawn1.state === PawnState.Idle, 'Pawn starts idle');
assert(pawn1.position.x === 32 && pawn1.position.y === 32, 'Pawn position correct');

// Check work priorities
assert(pawn1.workPriorities[WorkType.Firefight] === 1, 'Firefight priority is 1');
assert(Object.keys(pawn1.workPriorities).length === Object.values(WorkType).length, 'All work types have priorities');

// Unique pawns
const pawn2 = pawnGen.generate(34, 32);
assert(pawn1.name !== pawn2.name || pawn1.id !== pawn2.id, 'Two pawns are unique');

// ========================
// TEST: Needs System
// ========================
section('NEEDS SYSTEM');

const needsSystem = new NeedsSystem();
const testPawn = pawnGen.generate(32, 32);
testPawn.needs.hunger = 80;
testPawn.needs.rest = 80;
testPawn.needs.recreation = 60;

// Drain needs for 1 game hour
needsSystem.update(testPawn, TPH);
assert(testPawn.needs.hunger < 80, `Hunger drained: ${testPawn.needs.hunger.toFixed(1)}`);
assert(testPawn.needs.rest < 80, `Rest drained: ${testPawn.needs.rest.toFixed(1)}`);
assert(testPawn.needs.recreation < 60, `Recreation drained: ${testPawn.needs.recreation.toFixed(1)}`);

// Test hunger drain rate
const hungerBefore = testPawn.needs.hunger;
needsSystem.update(testPawn, TPH);
const hungerAfter = testPawn.needs.hunger;
const hungerDrain = hungerBefore - hungerAfter;
assert(Math.abs(hungerDrain - HUNGER_DRAIN_PER_HOUR) < 0.1, `Hunger drain rate correct: ${hungerDrain.toFixed(2)} per hour`);

// Test sleeping restores rest
testPawn.needs.rest = 30;
testPawn.state = PawnState.Sleeping;
const restBefore = testPawn.needs.rest;
needsSystem.update(testPawn, TPH);
assert(testPawn.needs.rest > restBefore, `Sleeping restores rest: ${testPawn.needs.rest.toFixed(1)}`);
testPawn.state = PawnState.Idle;

// Test urgent needs detection
testPawn.needs.hunger = 10;
assert(needsSystem.getUrgentNeed(testPawn) === 'eat', 'Critical hunger triggers eat');

testPawn.needs.hunger = 50;
testPawn.needs.rest = 10;
assert(needsSystem.getUrgentNeed(testPawn) === 'sleep', 'Critical rest triggers sleep');

testPawn.needs.rest = 50;
testPawn.needs.hunger = 50;
assert(needsSystem.getUrgentNeed(testPawn) === null, 'No urgent need when satisfied');

// Test collapse
testPawn.needs.hunger = 0;
assert(needsSystem.checkCollapse(testPawn) === true, 'Collapse at 0 hunger');
testPawn.needs.hunger = 50;
testPawn.needs.rest = 0;
assert(needsSystem.checkCollapse(testPawn) === true, 'Collapse at 0 rest');

// Test need thoughts
testPawn.needs.hunger = 12;
testPawn.needs.rest = 50;
testPawn.thoughts = [];
needsSystem.update(testPawn, 1);
assert(testPawn.thoughts.some(t => t.id === 'need_starving'), 'Starving thought added');

// ========================
// TEST: Mood System
// ========================
section('MOOD SYSTEM');

const moodSystem = new MoodSystem();
const moodPawn = pawnGen.generate(32, 32);
moodPawn.thoughts = [];
moodPawn.needs.mood = 50;

// Add positive thought
moodSystem.addThought(moodPawn, 'test_good', 'Good thing', 10, 1000, 0);
assert(moodPawn.thoughts.length === 1, 'Thought added');
assert(moodPawn.thoughts[0].moodEffect === 10, 'Thought has correct mood effect');

// Update mood - should move toward target
moodSystem.update(moodPawn, 100);
assert(moodPawn.needs.mood > 50, `Mood increased with positive thought: ${moodPawn.needs.mood.toFixed(1)}`);

// Test thought expiration
moodPawn.thoughts = [{ id: 'old', label: 'Old', moodEffect: 5, duration: 100, startTick: 0, stackCount: 1 }];
moodSystem.update(moodPawn, 200); // 200 > duration of 100
assert(!moodPawn.thoughts.some(t => t.id === 'old'), 'Expired thought removed');

// Test mental break check at extreme mood
moodPawn.needs.mood = 3; // Below extreme threshold
moodPawn.state = PawnState.Idle;
// Run many times to check probability
let breakTriggered = false;
for (let i = 0; i < 200; i++) {
  if (moodSystem.checkMentalBreak(moodPawn) !== MentalBreakType.None) {
    breakTriggered = true;
    break;
  }
}
assert(breakTriggered, 'Mental break triggered at extreme mood (probabilistic)');

// Test iron-willed reduces break chance
moodPawn.traits = [{ id: 'iron_willed', label: 'Iron-Willed', description: '', moodOffset: 0, workSpeedFactor: 1, disabledWork: [] }];
let iwBreaks = 0;
for (let i = 0; i < 1000; i++) {
  if (moodSystem.checkMentalBreak(moodPawn) !== MentalBreakType.None) iwBreaks++;
}
moodPawn.traits = [];
let normalBreaks = 0;
for (let i = 0; i < 1000; i++) {
  if (moodSystem.checkMentalBreak(moodPawn) !== MentalBreakType.None) normalBreaks++;
}
assert(iwBreaks < normalBreaks, `Iron-willed reduces breaks: ${iwBreaks} vs ${normalBreaks}`);

// ========================
// TEST: Work System
// ========================
section('WORK SYSTEM');

const workSystem = new WorkSystem();
const worldGen = new WorldGenerator(123);
const worldMap = worldGen.generate();
workSystem.setWorldMap(worldMap);

const initialRes = workSystem.getResources();
assert(initialRes.wood === 30, `Starting wood: ${initialRes.wood}`);
assert(initialRes.steel === 20, `Starting steel: ${initialRes.steel}`);
assert(initialRes.meals === 10, `Starting meals: ${initialRes.meals}`);

// Generate tasks
const center = { x: MAP_WIDTH / 2, y: MAP_HEIGHT / 2 };
workSystem.generateResourceTasks(center, 12);
const tasks = workSystem.getTasks();
assert(tasks.length > 0, `Tasks generated: ${tasks.length}`);

// Find task for pawn
const workerPawn = pawnGen.generate(32, 32);
const foundTask = workSystem.findTaskForPawn(workerPawn);
assert(foundTask !== null, 'Found task for pawn');

if (foundTask) {
  // Assign and do work
  workSystem.assignTask(foundTask, workerPawn.id);
  assert(foundTask.assignedPawn === workerPawn.id, 'Task assigned to pawn');

  // Do work until complete
  const prevProgress = foundTask.progress;
  workSystem.doWork(foundTask, workerPawn, 60);
  assert(foundTask.progress > prevProgress, `Work progressed: ${foundTask.progress.toFixed(1)}`);
}

// Test consume meal
const mealsBefore = workSystem.getResources().meals;
const ate = workSystem.consumeMeal();
assert(ate === true, 'Consumed meal successfully');
assert(workSystem.getResources().meals === mealsBefore - 1, 'Meal count decreased');

// Test cooking task generation
workSystem.generateCookingTask(center);
const cookTask = workSystem.getTasks().find(t => t.type === WorkType.Cook);
assert(cookTask !== undefined, 'Cooking task generated');

// ========================
// TEST: Pathfinding
// ========================
section('PATHFINDING');

const pathfinding = new Pathfinding(worldMap);

// Path in clear area (center is cleared in generator)
const path1 = pathfinding.findPath({ x: 32, y: 32 }, { x: 35, y: 32 });
assert(path1 !== null, 'Path found in clear area');
assert(path1!.length > 0, `Path has steps: ${path1!.length}`);
assert(path1![path1!.length - 1].x === 35 && path1![path1!.length - 1].y === 32, 'Path ends at target');

// No path to unwalkable tile (water)
let waterTile: { x: number; y: number } | null = null;
for (let y = 0; y < MAP_HEIGHT && !waterTile; y++) {
  for (let x = 0; x < MAP_WIDTH && !waterTile; x++) {
    if (!worldMap[y][x].walkable) waterTile = { x, y };
  }
}
if (waterTile) {
  const path2 = pathfinding.findPath({ x: 32, y: 32 }, waterTile);
  assert(path2 === null, 'No path to unwalkable tile');
}

// ========================
// TEST: Game Clock
// ========================
section('GAME CLOCK');

const clock = new GameClock();
assert(clock.getSpeed() === 1, 'Default speed is 1');
assert(!clock.isPaused(), 'Not paused by default');

// Advance time
const ticksBefore = clock.getTick();
const ticked = clock.update(1000); // 1 second at speed 1
assert(ticked > 0, `Ticks advanced: ${ticked}`);
assert(clock.getTick() > ticksBefore, 'Tick count increased');

// Pause
clock.pause();
assert(clock.isPaused(), 'Paused after pause()');
const ticksPaused = clock.update(1000);
assert(ticksPaused === 0, 'No ticks when paused');

// Speed change
clock.setSpeed(3);
assert(clock.getSpeed() === 4, 'Speed 3 = 4x');

// Time string
clock.setSpeed(1);
clock.togglePause();
const timeStr = clock.getTimeString();
assert(timeStr.includes('Day'), `Time string has day: ${timeStr}`);

// Daylight factor
const daylight = clock.getDaylightFactor();
assert(daylight >= 0 && daylight <= 1, `Daylight factor in range: ${daylight}`);

// ========================
// TEST: Pawn AI Decision Making
// ========================
section('PAWN AI');

const aiNeedsSystem = new NeedsSystem();
const aiWorkSystem = new WorkSystem();
aiWorkSystem.setWorldMap(worldMap);
const aiMoodSystem = new MoodSystem();
const ai = new PawnAI(aiNeedsSystem, aiWorkSystem, aiMoodSystem);

const aiPawn = pawnGen.generate(32, 32);

// Starving pawn should eat
aiPawn.needs.hunger = 10;
aiPawn.needs.rest = 80;
aiPawn.state = PawnState.Idle;
const eatAction = ai.decide(aiPawn, 1000);
assert(eatAction.type === 'eat', `Hungry pawn decides to eat: ${eatAction.type}`);

// Exhausted pawn should sleep
aiPawn.needs.hunger = 80;
aiPawn.needs.rest = 10;
const sleepAction = ai.decide(aiPawn, 2000);
assert(sleepAction.type === 'sleep', `Tired pawn decides to sleep: ${sleepAction.type}`);

// Satisfied pawn should work (if tasks available)
aiPawn.needs.hunger = 80;
aiPawn.needs.rest = 80;
aiPawn.needs.recreation = 60;
aiWorkSystem.generateResourceTasks(center, 12);
const workAction = ai.decide(aiPawn, 3000);
assert(workAction.type === 'work' || workAction.type === 'wander', `Satisfied pawn works or wanders: ${workAction.type}`);

// ========================
// SUMMARY
// ========================
console.log('\n' + '═'.repeat(50));
console.log(`PHASE 2 TEST RESULTS: ${passed} passed, ${failed} failed`);
console.log('═'.repeat(50));

if (failed > 0) {
  process.exit(1);
}
