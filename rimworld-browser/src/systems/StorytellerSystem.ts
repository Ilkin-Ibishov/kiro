import { Position } from '../config/types';
import { TICKS_PER_GAME_HOUR, MAP_WIDTH, MAP_HEIGHT, TICKS_PER_DAY } from '../config/constants';

/**
 * Event types the storyteller can dispatch
 */
export enum StoryEventType {
  Raid = 'raid',
  WandererJoins = 'wanderer_joins',
  ResourceDrop = 'resource_drop',
  ColdSnap = 'cold_snap',
  HeatWave = 'heat_wave',
  ManHunterPack = 'manhunter_pack',
  TraderCaravan = 'trader_caravan',
  SolarFlare = 'solar_flare',
}

/**
 * A scheduled/triggered story event
 */
export interface StoryEvent {
  type: StoryEventType;
  severity: number;    // 1-5 scale
  data: Record<string, any>;
  message: string;
}

/**
 * StorytellerSystem: AI Director that dispatches events based on colony wealth & time
 * Modeled after RimWorld's Cassandra Classic (rising tension with recovery periods)
 */
export class StorytellerSystem {
  private lastEventTick: number = 0;
  private eventCooldown: number = TICKS_PER_DAY * 3; // Min 3 days between major events
  private minCooldown: number = TICKS_PER_DAY * 2;
  private maxCooldown: number = TICKS_PER_DAY * 7;
  private raidCount: number = 0;
  private totalEventsFired: number = 0;
  private difficultyScale: number = 1.0;

  // Queue of pending events
  private pendingEvents: StoryEvent[] = [];

  /**
   * Update storyteller - check if an event should fire
   * @param currentTick Current game tick
   * @param colonyWealth Total colony wealth
   * @param colonistCount Number of alive colonists
   * @returns StoryEvent if one should trigger, null otherwise
   */
  update(currentTick: number, colonyWealth: number, colonistCount: number): StoryEvent | null {
    // Return pending events first
    if (this.pendingEvents.length > 0) {
      return this.pendingEvents.shift()!;
    }

    // Don't fire events in the first 2 game days
    if (currentTick < TICKS_PER_DAY * 2) return null;

    // Check cooldown
    const timeSinceLastEvent = currentTick - this.lastEventTick;
    if (timeSinceLastEvent < this.eventCooldown) return null;

    // Probability increases over time since last event
    const overdueFactor = Math.min(3, timeSinceLastEvent / this.eventCooldown);
    const baseChance = 0.001 * overdueFactor; // Per-tick check

    // Force event after max cooldown
    const forceEvent = timeSinceLastEvent > this.maxCooldown;

    if (!forceEvent && Math.random() > baseChance) return null;

    // Generate event
    const event = this.generateEvent(colonyWealth, colonistCount, currentTick);
    this.lastEventTick = currentTick;
    this.totalEventsFired++;

    // Adjust cooldown based on event severity
    this.eventCooldown = Math.max(
      this.minCooldown,
      Math.min(this.maxCooldown, TICKS_PER_DAY * (4 - event.severity * 0.5))
    );

    // Slowly increase difficulty over time
    this.difficultyScale = 1.0 + (this.totalEventsFired * 0.1);

    return event;
  }

  /**
   * Generate an appropriate event based on colony state
   */
  private generateEvent(wealth: number, colonists: number, tick: number): StoryEvent {
    // Determine event category weights
    const threatWeight = this.getThreatWeight(wealth, colonists);
    const goodWeight = this.getGoodWeight(colonists);
    const neutralWeight = 30;

    const total = threatWeight + goodWeight + neutralWeight;
    const roll = Math.random() * total;

    if (roll < threatWeight) {
      return this.generateThreat(wealth, colonists);
    } else if (roll < threatWeight + goodWeight) {
      return this.generateOpportunity(colonists);
    } else {
      return this.generateNeutral();
    }
  }

  private getThreatWeight(wealth: number, colonists: number): number {
    // More wealth & more colonists = more threats
    let weight = 30;
    weight += wealth / 500; // +1 per 500 wealth
    weight += colonists * 5;
    weight += this.raidCount * 3; // Escalation
    weight *= this.difficultyScale;
    return Math.min(80, weight);
  }

  private getGoodWeight(colonists: number): number {
    // Fewer colonists = more opportunities (mercy mechanic)
    let weight = 25;
    if (colonists <= 2) weight += 20;
    if (colonists <= 1) weight += 30;
    return weight;
  }

  /**
   * Generate a threat event
   */
  private generateThreat(wealth: number, colonists: number): StoryEvent {
    // Raid is most common threat
    const roll = Math.random();

    if (roll < 0.7) {
      return this.generateRaid(wealth, colonists);
    } else if (roll < 0.85) {
      return this.generateManHunter();
    } else {
      return this.generateEnvironmentalThreat();
    }
  }

  /**
   * Generate a raid event
   */
  private generateRaid(wealth: number, colonists: number): StoryEvent {
    this.raidCount++;

    // Raid strength scales with wealth
    const raidPoints = Math.max(50, wealth / 150) * this.difficultyScale;

    // Each raider costs ~50-100 points
    const raiderCount = Math.max(1, Math.min(8, Math.floor(raidPoints / 70)));
    const raiderStrength = Math.min(5, 1 + Math.floor(this.raidCount / 3));

    // Spawn position - edge of map
    const spawnEdge = Math.floor(Math.random() * 4);
    let spawnPos: Position;
    switch (spawnEdge) {
      case 0: spawnPos = { x: Math.floor(Math.random() * MAP_WIDTH), y: 0 }; break;
      case 1: spawnPos = { x: MAP_WIDTH - 1, y: Math.floor(Math.random() * MAP_HEIGHT) }; break;
      case 2: spawnPos = { x: Math.floor(Math.random() * MAP_WIDTH), y: MAP_HEIGHT - 1 }; break;
      default: spawnPos = { x: 0, y: Math.floor(Math.random() * MAP_HEIGHT) }; break;
    }

    return {
      type: StoryEventType.Raid,
      severity: Math.min(5, raiderStrength),
      data: {
        raiderCount,
        raiderStrength,
        spawnPosition: spawnPos,
        raidPoints,
      },
      message: `A group of ${raiderCount} raider${raiderCount > 1 ? 's' : ''} is attacking!`,
    };
  }

  private generateManHunter(): StoryEvent {
    const animalCount = Math.floor(Math.random() * 3) + 2;
    return {
      type: StoryEventType.ManHunterPack,
      severity: 2,
      data: { animalCount },
      message: `A pack of ${animalCount} manhunting animals approaches!`,
    };
  }

  private generateEnvironmentalThreat(): StoryEvent {
    if (Math.random() < 0.5) {
      return {
        type: StoryEventType.ColdSnap,
        severity: 2,
        data: { duration: TICKS_PER_DAY * 3 },
        message: 'A cold snap has set in. Temperatures will drop dramatically.',
      };
    } else {
      return {
        type: StoryEventType.SolarFlare,
        severity: 2,
        data: { duration: TICKS_PER_DAY * 1 },
        message: 'A solar flare has disabled all electronics!',
      };
    }
  }

  /**
   * Generate an opportunity event
   */
  private generateOpportunity(colonists: number): StoryEvent {
    const roll = Math.random();

    if (roll < 0.5 || colonists <= 2) {
      // Wanderer joins
      return {
        type: StoryEventType.WandererJoins,
        severity: 1,
        data: {
          spawnPosition: this.getEdgePosition(),
        },
        message: 'A wanderer has decided to join your colony!',
      };
    } else {
      // Resource drop
      const resources = ['wood', 'steel', 'rawFood', 'meals'];
      const resource = resources[Math.floor(Math.random() * resources.length)];
      const amount = Math.floor(Math.random() * 30) + 15;
      return {
        type: StoryEventType.ResourceDrop,
        severity: 1,
        data: { resource, amount },
        message: `A supply drop has arrived: ${amount} ${resource}!`,
      };
    }
  }

  /**
   * Generate a neutral event
   */
  private generateNeutral(): StoryEvent {
    return {
      type: StoryEventType.TraderCaravan,
      severity: 1,
      data: {},
      message: 'A trade caravan passes nearby.',
    };
  }

  private getEdgePosition(): Position {
    const edge = Math.floor(Math.random() * 4);
    switch (edge) {
      case 0: return { x: Math.floor(Math.random() * MAP_WIDTH), y: 1 };
      case 1: return { x: MAP_WIDTH - 2, y: Math.floor(Math.random() * MAP_HEIGHT) };
      case 2: return { x: Math.floor(Math.random() * MAP_WIDTH), y: MAP_HEIGHT - 2 };
      default: return { x: 1, y: Math.floor(Math.random() * MAP_HEIGHT) };
    }
  }

  /**
   * Get difficulty info for UI
   */
  getInfo(): { raidCount: number; difficulty: number; nextEventIn: number; lastEventTick: number } {
    return {
      raidCount: this.raidCount,
      difficulty: this.difficultyScale,
      nextEventIn: Math.max(0, this.eventCooldown - (Date.now() - this.lastEventTick)),
      lastEventTick: this.lastEventTick,
    };
  }

  /**
   * Force an event (for testing or triggered scenarios)
   */
  forceEvent(event: StoryEvent): void {
    this.pendingEvents.push(event);
  }

  getRaidCount(): number {
    return this.raidCount;
  }

  getDifficulty(): number {
    return this.difficultyScale;
  }
}
