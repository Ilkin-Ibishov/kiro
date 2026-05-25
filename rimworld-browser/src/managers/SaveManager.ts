import { PawnData, TileData, Position, GameTime } from '../config/types';
import { ColonyResources } from '../systems/WorkSystem';
import { PlacedBuilding, Zone } from '../systems/BuildingSystem';
import { PlantedCrop } from '../systems/GrowthSystem';

/**
 * Save file structure
 */
export interface SaveData {
  version: number;
  timestamp: number;
  seed: number;
  gameTime: GameTime;
  pawns: PawnData[];
  resources: ColonyResources;
  buildings: PlacedBuilding[];
  zones: Zone[];
  crops: PlantedCrop[];
  research: { completed: string[]; current: string | null; progress: number };
  storyteller: { raidCount: number; difficulty: number };
  worldMap: TileData[][];
}

const SAVE_KEY = 'rimworld_browser_save';
const AUTOSAVE_KEY = 'rimworld_browser_autosave';
const SAVE_VERSION = 1;

/**
 * SaveManager: Handles serialization/deserialization of game state to localStorage
 */
export class SaveManager {
  /**
   * Save the game state
   */
  save(data: Omit<SaveData, 'version' | 'timestamp'>, slot: string = SAVE_KEY): boolean {
    try {
      const saveData: SaveData = {
        version: SAVE_VERSION,
        timestamp: Date.now(),
        ...data,
      };

      const json = JSON.stringify(saveData);
      localStorage.setItem(slot, json);
      return true;
    } catch (e) {
      console.error('Save failed:', e);
      return false;
    }
  }

  /**
   * Load game state
   */
  load(slot: string = SAVE_KEY): SaveData | null {
    try {
      const json = localStorage.getItem(slot);
      if (!json) return null;

      const data = JSON.parse(json) as SaveData;

      // Version check
      if (data.version !== SAVE_VERSION) {
        console.warn(`Save version mismatch: ${data.version} vs ${SAVE_VERSION}`);
        return null;
      }

      return data;
    } catch (e) {
      console.error('Load failed:', e);
      return null;
    }
  }

  /**
   * Auto-save
   */
  autoSave(data: Omit<SaveData, 'version' | 'timestamp'>): boolean {
    return this.save(data, AUTOSAVE_KEY);
  }

  /**
   * Load auto-save
   */
  loadAutoSave(): SaveData | null {
    return this.load(AUTOSAVE_KEY);
  }

  /**
   * Check if a save exists
   */
  hasSave(slot: string = SAVE_KEY): boolean {
    return localStorage.getItem(slot) !== null;
  }

  /**
   * Check if auto-save exists
   */
  hasAutoSave(): boolean {
    return localStorage.getItem(AUTOSAVE_KEY) !== null;
  }

  /**
   * Delete a save
   */
  deleteSave(slot: string = SAVE_KEY): void {
    localStorage.removeItem(slot);
  }

  /**
   * Get save info without loading full data
   */
  getSaveInfo(slot: string = SAVE_KEY): { timestamp: number; pawns: number } | null {
    try {
      const json = localStorage.getItem(slot);
      if (!json) return null;
      const data = JSON.parse(json) as SaveData;
      return {
        timestamp: data.timestamp,
        pawns: data.pawns?.length ?? 0,
      };
    } catch {
      return null;
    }
  }

  /**
   * Get the size of saved data in KB
   */
  getSaveSize(slot: string = SAVE_KEY): number {
    const json = localStorage.getItem(slot);
    if (!json) return 0;
    return Math.round(json.length / 1024);
  }
}
