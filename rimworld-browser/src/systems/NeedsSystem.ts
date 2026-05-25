import { PawnData, PawnState, Thought } from '../config/types';
import {
  HUNGER_DRAIN_PER_HOUR,
  REST_DRAIN_PER_HOUR,
  RECREATION_DRAIN_PER_HOUR,
  TICKS_PER_GAME_HOUR,
  NEED_CRITICAL,
  NEED_LOW,
  NEED_SATISFIED,
} from '../config/constants';

/**
 * NeedsSystem: Drains pawn needs over time and triggers urgent behaviors
 * Runs every game tick, drain rates are per game-hour
 */
export class NeedsSystem {
  /**
   * Update all needs for a pawn for the given number of ticks
   */
  update(pawn: PawnData, ticks: number): void {
    const hourFraction = ticks / TICKS_PER_GAME_HOUR;

    // Drain needs
    if (pawn.state !== PawnState.Sleeping) {
      pawn.needs.rest -= REST_DRAIN_PER_HOUR * hourFraction;
    } else {
      // Sleeping restores rest
      pawn.needs.rest += 8.0 * hourFraction; // Full rest in ~12.5 hours
    }

    if (pawn.state !== PawnState.Eating) {
      pawn.needs.hunger -= HUNGER_DRAIN_PER_HOUR * hourFraction;
    }

    if (pawn.state === PawnState.Recreation) {
      pawn.needs.recreation += 10.0 * hourFraction;
    } else {
      pawn.needs.recreation -= RECREATION_DRAIN_PER_HOUR * hourFraction;
    }

    // Clamp all needs
    pawn.needs.hunger = Math.max(0, Math.min(100, pawn.needs.hunger));
    pawn.needs.rest = Math.max(0, Math.min(100, pawn.needs.rest));
    pawn.needs.recreation = Math.max(0, Math.min(100, pawn.needs.recreation));

    // Apply needs-based thoughts
    this.applyNeedThoughts(pawn);
  }

  /**
   * Determine what the pawn urgently needs (if anything)
   * Returns the most urgent need action or null
   */
  getUrgentNeed(pawn: PawnData): 'eat' | 'sleep' | 'recreate' | null {
    // Critical needs override everything
    if (pawn.needs.hunger <= NEED_CRITICAL) return 'eat';
    if (pawn.needs.rest <= NEED_CRITICAL) return 'sleep';

    // Low needs interrupt work
    if (pawn.needs.hunger <= NEED_LOW) return 'eat';
    if (pawn.needs.rest <= NEED_LOW) return 'sleep';
    if (pawn.needs.recreation <= NEED_CRITICAL) return 'recreate';

    return null;
  }

  /**
   * Check if pawn should collapse from exhaustion or starvation
   */
  checkCollapse(pawn: PawnData): boolean {
    if (pawn.needs.rest <= 0) return true;
    if (pawn.needs.hunger <= 0) return true;
    return false;
  }

  private applyNeedThoughts(pawn: PawnData): void {
    // Remove old need-based thoughts
    pawn.thoughts = pawn.thoughts.filter(t => !t.id.startsWith('need_'));

    // Hunger thoughts
    if (pawn.needs.hunger <= NEED_CRITICAL) {
      this.addThought(pawn, 'need_starving', 'Starving', -12, -1);
    } else if (pawn.needs.hunger <= NEED_LOW) {
      this.addThought(pawn, 'need_hungry', 'Hungry', -4, -1);
    }

    // Rest thoughts
    if (pawn.needs.rest <= NEED_CRITICAL) {
      this.addThought(pawn, 'need_exhausted', 'Exhausted', -8, -1);
    } else if (pawn.needs.rest <= NEED_LOW) {
      this.addThought(pawn, 'need_tired', 'Tired', -3, -1);
    }

    // Recreation thoughts
    if (pawn.needs.recreation <= NEED_CRITICAL) {
      this.addThought(pawn, 'need_rec_deprived', 'Recreation-deprived', -10, -1);
    } else if (pawn.needs.recreation <= NEED_LOW) {
      this.addThought(pawn, 'need_rec_low', 'Needs recreation', -3, -1);
    }
  }

  private addThought(pawn: PawnData, id: string, label: string, effect: number, duration: number): void {
    const existing = pawn.thoughts.find(t => t.id === id);
    if (!existing) {
      pawn.thoughts.push({
        id,
        label,
        moodEffect: effect,
        duration,
        startTick: 0,
        stackCount: 1,
      });
    }
  }
}
