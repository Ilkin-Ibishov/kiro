import { PawnData, PawnState, Position } from '../config/types';
import { TICKS_PER_GAME_HOUR, MAP_WIDTH, MAP_HEIGHT } from '../config/constants';
import { NeedsSystem } from '../systems/NeedsSystem';
import { WorkSystem, Task } from '../systems/WorkSystem';
import { MoodSystem, MentalBreakType } from '../systems/MoodSystem';

/**
 * PawnAI: Determines what each pawn should do each tick
 * Decision hierarchy:
 *   1. Emergency (mental break, downed)
 *   2. Critical needs (starving, exhausted)
 *   3. Low needs (hungry, tired)
 *   4. Work (based on priorities)
 *   5. Recreation (if need is low)
 *   6. Idle wander
 */
export interface PawnAction {
  type: 'move' | 'work' | 'eat' | 'sleep' | 'recreate' | 'wander' | 'idle' | 'mental_break';
  target?: Position;
  task?: Task;
}

export class PawnAI {
  private needsSystem: NeedsSystem;
  private workSystem: WorkSystem;
  private moodSystem: MoodSystem;

  // Track last decision tick to avoid re-deciding every tick
  private lastDecisionTick: Map<string, number> = new Map();
  private decisionCooldown = 60; // Re-evaluate every 60 ticks (1 second)

  // Track mental break duration
  private breakTimers: Map<string, number> = new Map();
  private breakDuration = TICKS_PER_GAME_HOUR * 4; // 4 game hours

  constructor(needsSystem: NeedsSystem, workSystem: WorkSystem, moodSystem: MoodSystem) {
    this.needsSystem = needsSystem;
    this.workSystem = workSystem;
    this.moodSystem = moodSystem;
  }

  /**
   * Decide what a pawn should do right now
   */
  decide(pawn: PawnData, currentTick: number): PawnAction {
    // Don't re-decide if pawn is busy and cooldown not expired
    const lastDecision = this.lastDecisionTick.get(pawn.id) || 0;
    if (
      currentTick - lastDecision < this.decisionCooldown &&
      pawn.state !== PawnState.Idle
    ) {
      return { type: 'idle' };
    }

    this.lastDecisionTick.set(pawn.id, currentTick);

    // 1. Check mental break
    if (pawn.state === PawnState.MentalBreak) {
      const timer = this.breakTimers.get(pawn.id) || 0;
      if (timer <= 0) {
        // Break ended
        pawn.state = PawnState.Idle;
        this.breakTimers.delete(pawn.id);
      } else {
        this.breakTimers.set(pawn.id, timer - this.decisionCooldown);
        return { type: 'mental_break' };
      }
    }

    // Check for new mental break
    const breakType = this.moodSystem.checkMentalBreak(pawn);
    if (breakType !== MentalBreakType.None) {
      pawn.state = PawnState.MentalBreak;
      this.breakTimers.set(pawn.id, this.breakDuration);
      this.moodSystem.addThought(pawn, 'had_break', 'Had mental break', -5, TICKS_PER_GAME_HOUR * 24, currentTick);
      return { type: 'mental_break' };
    }

    // 2. Check if downed (collapsed from exhaustion/starvation)
    if (this.needsSystem.checkCollapse(pawn)) {
      pawn.state = PawnState.Downed;
      return { type: 'idle' };
    }

    // 3. Check urgent needs
    const urgentNeed = this.needsSystem.getUrgentNeed(pawn);
    if (urgentNeed === 'eat') {
      return this.decideEat(pawn);
    }
    if (urgentNeed === 'sleep') {
      return this.decideSleep(pawn);
    }
    if (urgentNeed === 'recreate') {
      return this.decideRecreation(pawn);
    }

    // 4. Check if it's sleep time (night hours 22-6)
    const hour = Math.floor(currentTick / (TICKS_PER_GAME_HOUR)) % 24;
    if (hour >= 22 || hour < 6) {
      if (pawn.needs.rest < 80) {
        return this.decideSleep(pawn);
      }
    }

    // 5. Find work
    const currentTask = this.workSystem.getActiveTaskForPawn(pawn.id);
    if (currentTask) {
      // Already has a task, continue it
      return { type: 'work', task: currentTask, target: currentTask.position };
    }

    const newTask = this.workSystem.findTaskForPawn(pawn);
    if (newTask) {
      this.workSystem.assignTask(newTask, pawn.id);
      return { type: 'work', task: newTask, target: newTask.position };
    }

    // 6. Recreation if need is moderate
    if (pawn.needs.recreation < 50) {
      return this.decideRecreation(pawn);
    }

    // 7. Wander
    return this.decideWander(pawn);
  }

  private decideEat(pawn: PawnData): PawnAction {
    // Try to eat (simplified: eat at current position)
    if (this.workSystem.consumeMeal()) {
      pawn.needs.hunger = Math.min(100, pawn.needs.hunger + 50);
      return { type: 'eat' };
    }
    // No food available - just be hungry and keep going
    return this.decideWander(pawn);
  }

  private decideSleep(pawn: PawnData): PawnAction {
    // Sleep at current position (simplified: no bed system yet - added in Phase 3)
    return { type: 'sleep' };
  }

  private decideRecreation(pawn: PawnData): PawnAction {
    // Simple recreation: wander to a nearby spot
    return { type: 'recreate', target: this.getRandomNearbyPos(pawn.position) };
  }

  private decideWander(pawn: PawnData): PawnAction {
    return { type: 'wander', target: this.getRandomNearbyPos(pawn.position) };
  }

  private getRandomNearbyPos(pos: Position): Position {
    const dx = Math.floor(Math.random() * 7) - 3;
    const dy = Math.floor(Math.random() * 7) - 3;
    return {
      x: Math.max(0, Math.min(MAP_WIDTH - 1, pos.x + dx)),
      y: Math.max(0, Math.min(MAP_HEIGHT - 1, pos.y + dy)),
    };
  }

  /**
   * Force re-evaluation on next tick
   */
  resetDecision(pawnId: string): void {
    this.lastDecisionTick.delete(pawnId);
  }
}
