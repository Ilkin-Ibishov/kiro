import { GameTime, Season } from '../config/types';
import {
  GAME_SPEEDS,
  DEFAULT_SPEED_INDEX,
  TICKS_PER_GAME_HOUR,
  HOURS_PER_DAY,
  DAYS_PER_SEASON,
  SEASONS_PER_YEAR,
} from '../config/constants';

/**
 * Manages game time progression, speed, and day/night cycle
 */
export class GameClock {
  private tick: number = 0;
  private speedIndex: number = DEFAULT_SPEED_INDEX;
  private accumulator: number = 0;

  getTime(): GameTime {
    const totalHours = Math.floor(this.tick / TICKS_PER_GAME_HOUR);
    const hour = totalHours % HOURS_PER_DAY;
    const totalDays = Math.floor(totalHours / HOURS_PER_DAY);
    const day = totalDays % DAYS_PER_SEASON + 1;
    const totalSeasons = Math.floor(totalDays / DAYS_PER_SEASON);
    const seasonIndex = totalSeasons % SEASONS_PER_YEAR;
    const year = Math.floor(totalSeasons / SEASONS_PER_YEAR) + 5500;

    const seasons: Season[] = [Season.Spring, Season.Summer, Season.Fall, Season.Winter];

    return {
      tick: this.tick,
      hour,
      day,
      season: seasons[seasonIndex],
      year,
    };
  }

  /**
   * Update clock - call every frame with delta time in ms
   * Returns number of game ticks that passed this frame
   */
  update(deltaMs: number): number {
    const speed = GAME_SPEEDS[this.speedIndex];
    if (speed === 0) return 0;

    // At speed 1, we want 60 game ticks per real second
    // deltaMs is in milliseconds, so we calculate ticks
    this.accumulator += (deltaMs / 1000) * 60 * speed;
    const ticksThisFrame = Math.floor(this.accumulator);
    this.accumulator -= ticksThisFrame;

    this.tick += ticksThisFrame;
    return ticksThisFrame;
  }

  getTick(): number {
    return this.tick;
  }

  getSpeed(): number {
    return GAME_SPEEDS[this.speedIndex];
  }

  getSpeedIndex(): number {
    return this.speedIndex;
  }

  isPaused(): boolean {
    return this.speedIndex === 0;
  }

  pause(): void {
    this.speedIndex = 0;
  }

  setSpeed(index: number): void {
    if (index >= 0 && index < GAME_SPEEDS.length) {
      this.speedIndex = index;
    }
  }

  togglePause(): void {
    if (this.speedIndex === 0) {
      this.speedIndex = DEFAULT_SPEED_INDEX;
    } else {
      this.speedIndex = 0;
    }
  }

  increaseSpeed(): void {
    if (this.speedIndex < GAME_SPEEDS.length - 1) {
      this.speedIndex++;
    }
  }

  decreaseSpeed(): void {
    if (this.speedIndex > 0) {
      this.speedIndex--;
    }
  }

  /**
   * Get the "daylight" factor: 0 = full night, 1 = full day
   * Smooth transition during dawn/dusk
   */
  getDaylightFactor(): number {
    const time = this.getTime();
    const hour = time.hour + (this.tick % TICKS_PER_GAME_HOUR) / TICKS_PER_GAME_HOUR;

    // Dawn: 5-7, Dusk: 19-21
    if (hour >= 7 && hour <= 19) return 1.0; // Full day
    if (hour >= 21 || hour <= 5) return 0.0; // Full night
    if (hour > 5 && hour < 7) return (hour - 5) / 2; // Dawn
    if (hour > 19 && hour < 21) return 1 - (hour - 19) / 2; // Dusk

    return 0.5;
  }

  getTimeString(): string {
    const time = this.getTime();
    const hourStr = time.hour.toString().padStart(2, '0');
    return `${time.season} Day ${time.day}, ${hourStr}:00 - Year ${time.year}`;
  }
}
