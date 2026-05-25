type EventCallback = (...args: any[]) => void;

/**
 * Simple pub/sub event system for decoupled communication between game systems
 */
export class EventBus {
  private listeners: Map<string, EventCallback[]> = new Map();

  on(event: string, callback: EventCallback): void {
    if (!this.listeners.has(event)) {
      this.listeners.set(event, []);
    }
    this.listeners.get(event)!.push(callback);
  }

  off(event: string, callback: EventCallback): void {
    const callbacks = this.listeners.get(event);
    if (callbacks) {
      const idx = callbacks.indexOf(callback);
      if (idx !== -1) callbacks.splice(idx, 1);
    }
  }

  emit(event: string, ...args: any[]): void {
    const callbacks = this.listeners.get(event);
    if (callbacks) {
      for (const cb of callbacks) {
        cb(...args);
      }
    }
  }

  clear(): void {
    this.listeners.clear();
  }
}

// Singleton event bus
export const eventBus = new EventBus();

// Event names
export const GameEvents = {
  PAWN_SELECTED: 'pawn:selected',
  PAWN_DESELECTED: 'pawn:deselected',
  PAWN_ARRIVED: 'pawn:arrived',
  PAWN_STATE_CHANGED: 'pawn:state_changed',
  SPEED_CHANGED: 'time:speed_changed',
  HOUR_CHANGED: 'time:hour_changed',
  DAY_CHANGED: 'time:day_changed',
  SEASON_CHANGED: 'time:season_changed',
  RESOURCE_CHANGED: 'resource:changed',
  TILE_CLICKED: 'tile:clicked',
  BUILD_SELECTED: 'build:selected',
};
