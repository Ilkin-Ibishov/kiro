import { PawnData, PawnState } from '../config/types';
import {
  MOOD_BREAK_MINOR,
  MOOD_BREAK_MAJOR,
  MOOD_BREAK_EXTREME,
  TICKS_PER_GAME_HOUR,
} from '../config/constants';

export enum MentalBreakType {
  None = 'none',
  SadWander = 'sad_wander',
  FoodBinge = 'food_binge',
  Tantrum = 'tantrum',
  Berserk = 'berserk',
}

/**
 * MoodSystem: Calculates mood from thoughts, handles mental breaks
 */
export class MoodSystem {
  /**
   * Recalculate mood from all active thoughts + trait offsets
   */
  update(pawn: PawnData, currentTick: number): void {
    // Remove expired thoughts
    pawn.thoughts = pawn.thoughts.filter(t => {
      if (t.duration === -1) return true; // Permanent (condition-based)
      return (currentTick - t.startTick) < t.duration;
    });

    // Base mood is 50 (neutral)
    let moodTarget = 50;

    // Sum all thought effects
    for (const thought of pawn.thoughts) {
      moodTarget += thought.moodEffect * thought.stackCount;
    }

    // Add trait mood offsets
    for (const trait of pawn.traits) {
      moodTarget += trait.moodOffset;
    }

    // Clamp target
    moodTarget = Math.max(0, Math.min(100, moodTarget));

    // Mood moves toward target gradually
    const moveSpeed = 0.5; // per update
    if (pawn.needs.mood < moodTarget) {
      pawn.needs.mood = Math.min(moodTarget, pawn.needs.mood + moveSpeed);
    } else if (pawn.needs.mood > moodTarget) {
      pawn.needs.mood = Math.max(moodTarget, pawn.needs.mood - moveSpeed);
    }
  }

  /**
   * Check if a mental break should trigger
   */
  checkMentalBreak(pawn: PawnData): MentalBreakType {
    if (pawn.state === PawnState.MentalBreak) return MentalBreakType.None;
    if (pawn.state === PawnState.Downed) return MentalBreakType.None;

    // Iron-willed trait reduces break chance
    const isIronWilled = pawn.traits.some(t => t.id === 'iron_willed');
    const isVolatile = pawn.traits.some(t => t.id === 'volatile');

    let breakChance = 0;

    if (pawn.needs.mood <= MOOD_BREAK_EXTREME) {
      breakChance = 0.02; // 2% per check for extreme breaks
    } else if (pawn.needs.mood <= MOOD_BREAK_MAJOR) {
      breakChance = 0.005; // 0.5% per check
    } else if (pawn.needs.mood <= MOOD_BREAK_MINOR) {
      breakChance = 0.001; // 0.1% per check
    }

    if (isIronWilled) breakChance *= 0.3;
    if (isVolatile) breakChance *= 2.0;

    if (breakChance > 0 && Math.random() < breakChance) {
      return this.selectBreakType(pawn.needs.mood);
    }

    return MentalBreakType.None;
  }

  private selectBreakType(mood: number): MentalBreakType {
    if (mood <= MOOD_BREAK_EXTREME) {
      const roll = Math.random();
      if (roll < 0.4) return MentalBreakType.Berserk;
      if (roll < 0.7) return MentalBreakType.Tantrum;
      return MentalBreakType.FoodBinge;
    } else if (mood <= MOOD_BREAK_MAJOR) {
      const roll = Math.random();
      if (roll < 0.5) return MentalBreakType.Tantrum;
      return MentalBreakType.FoodBinge;
    } else {
      return MentalBreakType.SadWander;
    }
  }

  /**
   * Add a thought to a pawn
   */
  addThought(pawn: PawnData, id: string, label: string, moodEffect: number, durationTicks: number, currentTick: number): void {
    const existing = pawn.thoughts.find(t => t.id === id);
    if (existing) {
      existing.stackCount = Math.min(existing.stackCount + 1, 5);
      existing.startTick = currentTick; // Refresh duration
    } else {
      pawn.thoughts.push({
        id,
        label,
        moodEffect,
        duration: durationTicks,
        startTick: currentTick,
        stackCount: 1,
      });
    }
  }
}
