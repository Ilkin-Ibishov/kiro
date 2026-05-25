/**
 * Phase 4 Tests: Events & Combat System
 * Run with: npx vite-node tests/phase4.test.ts
 */

import { StorytellerSystem, StoryEventType, StoryEvent } from '../src/systems/StorytellerSystem';
import { CombatSystem, CombatEntity } from '../src/systems/CombatSystem';
import { NotificationManager, NotificationType } from '../src/managers/NotificationManager';
import { MoodSystem, MentalBreakType } from '../src/systems/MoodSystem';
import { PawnGenerator } from '../src/entities/PawnGenerator';
import { WorldGenerator } from '../src/world/WorldGenerator';
import { PawnState } from '../src/config/types';
import { TICKS_PER_DAY, TICKS_PER_GAME_HOUR, MAP_WIDTH, MAP_HEIGHT } from '../src/config/constants';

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
// TEST: Storyteller System
// ========================
section('STORYTELLER - BASIC');

const storyteller = new StorytellerSystem();

// No events in first 2 days
let event = storyteller.update(TICKS_PER_DAY * 1, 1000, 3);
assert(event === null, 'No event on day 1 (grace period)');

event = storyteller.update(TICKS_PER_DAY * 1.5, 1000, 3);
assert(event === null, 'No event on day 1.5 (grace period)');

// After grace period with enough time passed, events should eventually fire
section('STORYTELLER - EVENT GENERATION');

let eventFired = false;
for (let tick = TICKS_PER_DAY * 3; tick < TICKS_PER_DAY * 30; tick += 60) {
  const ev = storyteller.update(tick, 5000, 3);
  if (ev) {
    eventFired = true;
    assert(ev.type !== undefined, `Event type exists: ${ev.type}`);
    assert(ev.message.length > 0, `Event has message: ${ev.message}`);
    assert(ev.severity >= 1 && ev.severity <= 5, `Severity in range: ${ev.severity}`);
    break;
  }
}
assert(eventFired, 'Event eventually fired after grace period');

// Test force event
section('STORYTELLER - FORCE EVENT');

const storyteller2 = new StorytellerSystem();
const forcedEvent: StoryEvent = {
  type: StoryEventType.Raid,
  severity: 3,
  data: { raiderCount: 5, raiderStrength: 2, spawnPosition: { x: 0, y: 32 }, raidPoints: 350 },
  message: 'Test raid!',
};
storyteller2.forceEvent(forcedEvent);
const forced = storyteller2.update(TICKS_PER_DAY * 5, 1000, 3);
assert(forced !== null, 'Forced event returned');
assert(forced!.type === StoryEventType.Raid, 'Forced event is raid');
assert(forced!.data.raiderCount === 5, 'Forced event has correct data');

// Test escalation
section('STORYTELLER - ESCALATION');

const storyteller3 = new StorytellerSystem();
const events: StoryEvent[] = [];
for (let tick = TICKS_PER_DAY * 3; tick < TICKS_PER_DAY * 100; tick += 60) {
  const ev = storyteller3.update(tick, 10000, 3);
  if (ev) events.push(ev);
}
assert(events.length >= 3, `Multiple events generated over time: ${events.length}`);
assert(storyteller3.getDifficulty() > 1.0, `Difficulty escalated: ${storyteller3.getDifficulty().toFixed(2)}`);

// Verify raid events have spawn positions
const raids = events.filter(e => e.type === StoryEventType.Raid);
if (raids.length > 0) {
  assert(raids[0].data.spawnPosition !== undefined, 'Raid has spawn position');
  assert(raids[0].data.raiderCount >= 1, `Raid has raiders: ${raids[0].data.raiderCount}`);
}

// ========================
// TEST: Combat System - Entity Creation
// ========================
section('COMBAT - ENTITY CREATION');

const combat = new CombatSystem();
const worldGen = new WorldGenerator(42);
const worldMap = worldGen.generate();
combat.setWorldMap(worldMap);

const pawnGen = new PawnGenerator(99);
const testPawn = pawnGen.generate(32, 32);
const pawnEntity = combat.createFromPawn(testPawn);

assert(pawnEntity.id === testPawn.id, 'Entity has pawn ID');
assert(pawnEntity.health === 100, 'Entity starts at 100 HP');
assert(pawnEntity.isHostile === false, 'Colony pawn is not hostile');
assert(pawnEntity.damage > 0, `Entity has damage: ${pawnEntity.damage}`);
assert(pawnEntity.accuracy > 0 && pawnEntity.accuracy <= 1, `Accuracy in range: ${pawnEntity.accuracy}`);

// Create raider
const raider = combat.createRaider('raider_1', 'Raider Scum', { x: 5, y: 5 }, 2);
assert(raider.isHostile === true, 'Raider is hostile');
assert(raider.health > 80, `Raider has health based on strength: ${raider.health}`);
assert(raider.damage > 8, `Raider damage scales with strength: ${raider.damage}`);

// ========================
// TEST: Combat System - Registration & Targeting
// ========================
section('COMBAT - REGISTRATION & TARGETING');

combat.registerEntity(pawnEntity);
combat.registerEntity(raider);

const hostiles = combat.getAllHostile();
assert(hostiles.length === 1, `1 hostile entity: ${hostiles.length}`);

const friendlies = combat.getAllFriendly();
assert(friendlies.length === 1, `1 friendly entity: ${friendlies.length}`);

assert(combat.isCombatActive() === true, 'Combat is active with hostiles');

// ========================
// TEST: Combat System - Attack Resolution
// ========================
section('COMBAT - ATTACK RESOLUTION');

// Place entities in range of each other
pawnEntity.position = { x: 32, y: 32 };
raider.position = { x: 33, y: 32 }; // Adjacent for melee

// Run combat for several ticks
let hitRegistered = false;
for (let tick = 0; tick < 500; tick++) {
  const entries = combat.update(tick);
  if (entries.length > 0) {
    hitRegistered = true;
    assert(entries[0].message.length > 0, `Combat log message: ${entries[0].message}`);
    break;
  }
}
assert(hitRegistered, 'Attack resolved within 500 ticks');

// Check combat log
const log = combat.getCombatLog();
assert(log.length > 0, `Combat log has entries: ${log.length}`);

// ========================
// TEST: Combat System - Damage & Death
// ========================
section('COMBAT - DAMAGE & DEATH');

const combat2 = new CombatSystem();
const attacker: CombatEntity = {
  id: 'attacker',
  name: 'Attacker',
  position: { x: 10, y: 10 },
  health: 100,
  maxHealth: 100,
  damage: 200, // Guaranteed kill
  attackSpeed: 1,
  attackRange: 1,
  accuracy: 1.0, // Always hits
  armor: 0,
  isHostile: true,
  isDowned: false,
  isDead: false,
  lastAttackTick: -100,
  target: null,
};

const victim: CombatEntity = {
  id: 'victim',
  name: 'Victim',
  position: { x: 11, y: 10 },
  health: 50,
  maxHealth: 50,
  damage: 10,
  attackSpeed: 100,
  attackRange: 1,
  accuracy: 0.5,
  armor: 0,
  isHostile: false,
  isDowned: false,
  isDead: false,
  lastAttackTick: 0,
  target: null,
};

combat2.registerEntity(attacker);
combat2.registerEntity(victim);

// Run one attack
const result = combat2.update(200);
assert(result.length > 0, 'Attack executed');
assert(victim.health <= 0, `Victim health <= 0: ${victim.health}`);
assert(victim.isDead || victim.isDowned, 'Victim is dead or downed');

// ========================
// TEST: Cover System
// ========================
section('COMBAT - COVER');

const combat3 = new CombatSystem();
combat3.setWorldMap(worldMap);

// Test cover value (depends on world map)
const coverBehindNothing = combat3.getCoverValue({ x: 32, y: 32 }, { x: 35, y: 32 });
// Clear area should have no cover
assert(coverBehindNothing >= 0, `Cover value is valid: ${coverBehindNothing}`);

// ========================
// TEST: Combat - isCombatActive
// ========================
section('COMBAT - STATE');

const combat4 = new CombatSystem();
assert(combat4.isCombatActive() === false, 'No combat without hostiles');

const hostile: CombatEntity = { ...raider, id: 'h1' };
combat4.registerEntity(hostile);
assert(combat4.isCombatActive() === true, 'Combat active with hostile');

hostile.isDead = true;
assert(combat4.isCombatActive() === false, 'No combat after hostile dies');

combat4.clear();
assert(combat4.getAllHostile().length === 0, 'Clear removes all entities');

// ========================
// TEST: Notification Manager
// ========================
section('NOTIFICATIONS');

const notifs = new NotificationManager();

notifs.info('Test info message');
assert(notifs.getActive().length === 1, 'Info notification added');
assert(notifs.getActive()[0].type === NotificationType.Info, 'Type is info');

notifs.warn('Warning!');
notifs.danger('DANGER!');
notifs.success('Success!');
assert(notifs.getActive().length === 4, `4 notifications: ${notifs.getActive().length}`);

// Dismiss
const id = notifs.getActive()[0].id;
notifs.dismiss(id);
assert(notifs.getActive().length === 3, 'Dismissed one notification');

// Clear
notifs.clear();
assert(notifs.getActive().length === 0, 'All notifications cleared');

// Max notifications cap
for (let i = 0; i < 15; i++) {
  notifs.info(`Message ${i}`);
}
assert(notifs.getActive().length <= 8, `Capped at max: ${notifs.getActive().length}`);

// ========================
// TEST: Mood/Mental Breaks Integration
// ========================
section('MENTAL BREAKS INTEGRATION');

const moodSystem = new MoodSystem();
const breakPawn = pawnGen.generate(32, 32);
breakPawn.needs.mood = 3; // Extreme low mood
breakPawn.state = PawnState.Idle;
breakPawn.traits = []; // No iron willed

// Should eventually trigger a break
let breakType = MentalBreakType.None;
for (let i = 0; i < 500; i++) {
  const bt = moodSystem.checkMentalBreak(breakPawn);
  if (bt !== MentalBreakType.None) {
    breakType = bt;
    break;
  }
}
assert(breakType !== MentalBreakType.None, `Mental break triggered: ${breakType}`);
assert(
  breakType === MentalBreakType.Berserk ||
  breakType === MentalBreakType.Tantrum ||
  breakType === MentalBreakType.FoodBinge,
  'Extreme mood gives severe break types'
);

// Test at minor threshold
breakPawn.needs.mood = 33;
let minorBreakType = MentalBreakType.None;
for (let i = 0; i < 5000; i++) {
  const bt = moodSystem.checkMentalBreak(breakPawn);
  if (bt !== MentalBreakType.None) {
    minorBreakType = bt;
    break;
  }
}
assert(minorBreakType === MentalBreakType.SadWander, `Minor threshold gives sad wander: ${minorBreakType}`);

// ========================
// TEST: Event Types Coverage
// ========================
section('EVENT TYPES COVERAGE');

// Generate many events to check variety
const storyteller4 = new StorytellerSystem();
const eventTypes = new Set<string>();
for (let tick = TICKS_PER_DAY * 3; tick < TICKS_PER_DAY * 200; tick += 30) {
  const ev = storyteller4.update(tick, 8000, 3);
  if (ev) eventTypes.add(ev.type);
}
assert(eventTypes.size >= 3, `Multiple event types generated: ${Array.from(eventTypes).join(', ')}`);
assert(eventTypes.has(StoryEventType.Raid), 'Raids generated');

// ========================
// SUMMARY
// ========================
console.log('\n' + '═'.repeat(50));
console.log(`PHASE 4 TEST RESULTS: ${passed} passed, ${failed} failed`);
console.log('═'.repeat(50));

if (failed > 0) {
  process.exit(1);
}
