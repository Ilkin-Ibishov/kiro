import { PawnData, PawnState, WorkType, SkillType, Position, TileData, ResourceType } from '../config/types';
import { MAP_WIDTH, MAP_HEIGHT } from '../config/constants';

/**
 * Task represents a piece of work that needs to be done
 */
export interface Task {
  id: string;
  type: WorkType;
  position: Position;
  progress: number;     // 0 to workRequired
  workRequired: number; // total work units needed
  assignedPawn: string | null;
  resourceYield?: { type: string; amount: number };
  completed: boolean;
}

/**
 * Colony resource inventory
 */
export interface ColonyResources {
  wood: number;
  steel: number;
  stone: number;
  rawFood: number;
  meals: number;
  gold: number;
  silver: number;
}

/**
 * WorkSystem: Manages task creation, assignment, and completion
 */
export class WorkSystem {
  private tasks: Task[] = [];
  private resources: ColonyResources = {
    wood: 30,
    steel: 20,
    stone: 0,
    rawFood: 40,
    meals: 10,
    gold: 0,
    silver: 0,
  };

  private worldMap: TileData[][] = [];
  private nextTaskId = 0;

  setWorldMap(map: TileData[][]): void {
    this.worldMap = map;
  }

  getResources(): ColonyResources {
    return { ...this.resources };
  }

  getTasks(): Task[] {
    return this.tasks;
  }

  getActiveTaskForPawn(pawnId: string): Task | null {
    return this.tasks.find(t => t.assignedPawn === pawnId && !t.completed) || null;
  }

  /**
   * Generate tasks from world state (auto-detect harvestable resources nearby)
   */
  generateResourceTasks(center: Position, radius: number = 15): void {
    for (let y = Math.max(0, center.y - radius); y < Math.min(MAP_HEIGHT, center.y + radius); y++) {
      for (let x = Math.max(0, center.x - radius); x < Math.min(MAP_WIDTH, center.x + radius); x++) {
        const tile = this.worldMap[y][x];
        // Don't create duplicate tasks for same position
        if (this.tasks.some(t => t.position.x === x && t.position.y === y && !t.completed)) continue;

        if (tile.resource === ResourceType.Tree) {
          this.addTask(WorkType.Haul, { x, y }, 180, { type: 'wood', amount: 25 });
        } else if (tile.resource === ResourceType.SteelOre) {
          this.addTask(WorkType.Mine, { x, y }, 300, { type: 'steel', amount: 35 });
        } else if (tile.resource === ResourceType.StoneChunk) {
          this.addTask(WorkType.Mine, { x, y }, 200, { type: 'stone', amount: 20 });
        } else if (tile.resource === ResourceType.GoldOre) {
          this.addTask(WorkType.Mine, { x, y }, 400, { type: 'gold', amount: 8 });
        }
      }
    }
  }

  /**
   * Add a cooking task if we have raw food but no meals
   */
  generateCookingTask(kitchenPos: Position): void {
    if (this.resources.rawFood >= 5 && this.resources.meals < 20) {
      const existingCook = this.tasks.find(t => t.type === WorkType.Cook && !t.completed);
      if (!existingCook) {
        this.addTask(WorkType.Cook, kitchenPos, 120, { type: 'meals', amount: 1 });
      }
    }
  }

  /**
   * Find the best available task for a pawn based on their work priorities
   */
  findTaskForPawn(pawn: PawnData): Task | null {
    // Get sorted work types by priority (1=highest, 4=lowest, 0=disabled)
    const priorities = Object.entries(pawn.workPriorities)
      .filter(([_, priority]) => priority > 0)
      .sort((a, b) => a[1] - b[1]) as [WorkType, number][];

    for (const [workType] of priorities) {
      const task = this.tasks.find(t =>
        t.type === workType &&
        !t.completed &&
        t.assignedPawn === null
      );
      if (task) return task;
    }

    return null;
  }

  /**
   * Assign a task to a pawn
   */
  assignTask(task: Task, pawnId: string): void {
    task.assignedPawn = pawnId;
  }

  /**
   * Progress work on a task. Returns true if task completed.
   */
  doWork(task: Task, pawn: PawnData, ticks: number): boolean {
    // Get relevant skill for this work type
    const skill = this.getSkillForWork(task.type, pawn);
    const skillLevel = skill?.level ?? 0;

    // Work speed = base + skill bonus
    const speedMultiplier = 1 + (skillLevel * 0.1); // 10% faster per skill level

    // Apply trait work speed factors
    let traitMultiplier = 1.0;
    for (const trait of pawn.traits) {
      traitMultiplier *= trait.workSpeedFactor;
    }

    const workDone = ticks * speedMultiplier * traitMultiplier;
    task.progress += workDone;

    // Grant XP to relevant skill
    if (skill) {
      skill.xp += ticks * (skill.passion === 2 ? 2.0 : skill.passion === 1 ? 1.5 : 1.0);
      // Level up check
      const xpNeeded = (skill.level + 1) * 100;
      if (skill.xp >= xpNeeded) {
        skill.xp -= xpNeeded;
        skill.level = Math.min(20, skill.level + 1);
      }
    }

    if (task.progress >= task.workRequired) {
      this.completeTask(task);
      return true;
    }

    return false;
  }

  /**
   * Consume a meal (returns true if meal available)
   */
  consumeMeal(): boolean {
    if (this.resources.meals > 0) {
      this.resources.meals--;
      return true;
    }
    if (this.resources.rawFood > 0) {
      this.resources.rawFood -= 2; // Raw food less efficient
      return true;
    }
    return false;
  }

  /**
   * Add resources directly (e.g., from starting supplies)
   */
  addResource(type: keyof ColonyResources, amount: number): void {
    this.resources[type] += amount;
  }

  /**
   * Spend resources (returns true if sufficient)
   */
  spendResources(cost: { wood?: number; steel?: number; stone?: number }): boolean {
    if ((cost.wood || 0) > this.resources.wood) return false;
    if ((cost.steel || 0) > this.resources.steel) return false;
    if ((cost.stone || 0) > this.resources.stone) return false;

    this.resources.wood -= cost.wood || 0;
    this.resources.steel -= cost.steel || 0;
    this.resources.stone -= cost.stone || 0;
    return true;
  }

  /**
   * Check if we can afford a cost
   */
  canAfford(cost: { wood?: number; steel?: number; stone?: number }): boolean {
    if ((cost.wood || 0) > this.resources.wood) return false;
    if ((cost.steel || 0) > this.resources.steel) return false;
    if ((cost.stone || 0) > this.resources.stone) return false;
    return true;
  }

  /**
   * Add a construction task directly (from BuildingSystem)
   */
  addConstructionTask(task: Task): void {
    this.tasks.push(task);
  }

  /**
   * Calculate total colony wealth (used by storyteller)
   */
  getColonyWealth(): number {
    return (
      this.resources.wood * 1 +
      this.resources.steel * 2 +
      this.resources.stone * 1 +
      this.resources.rawFood * 1 +
      this.resources.meals * 3 +
      this.resources.gold * 10 +
      this.resources.silver * 1
    );
  }

  private addTask(type: WorkType, position: Position, workRequired: number, resourceYield?: { type: string; amount: number }): void {
    this.tasks.push({
      id: `task_${this.nextTaskId++}`,
      type,
      position,
      progress: 0,
      workRequired,
      assignedPawn: null,
      resourceYield,
      completed: false,
    });
  }

  private completeTask(task: Task): void {
    task.completed = true;

    // Yield resources
    if (task.resourceYield) {
      const { type, amount } = task.resourceYield;
      if (type in this.resources) {
        (this.resources as any)[type] += amount;
      }
    }

    // If it was a resource extraction task, clear the tile
    if (task.type === WorkType.Mine || task.type === WorkType.Haul) {
      const { x, y } = task.position;
      if (x >= 0 && x < MAP_WIDTH && y >= 0 && y < MAP_HEIGHT) {
        this.worldMap[y][x].resource = ResourceType.None;
        this.worldMap[y][x].walkable = true;
      }
    }

    // If cooking, consume raw food
    if (task.type === WorkType.Cook) {
      this.resources.rawFood = Math.max(0, this.resources.rawFood - 5);
    }

    // Remove completed task after a delay
    setTimeout(() => {
      const idx = this.tasks.indexOf(task);
      if (idx !== -1) this.tasks.splice(idx, 1);
    }, 100);
  }

  private getSkillForWork(workType: WorkType, pawn: PawnData) {
    const skillMap: Record<string, SkillType> = {
      [WorkType.Cook]: SkillType.Cooking,
      [WorkType.Construct]: SkillType.Construction,
      [WorkType.Grow]: SkillType.Growing,
      [WorkType.Mine]: SkillType.Mining,
      [WorkType.Hunt]: SkillType.Shooting,
      [WorkType.Research]: SkillType.Intellectual,
      [WorkType.Haul]: SkillType.Mining, // Chopping trees uses mining
    };

    const skillType = skillMap[workType];
    if (!skillType) return null;
    return pawn.skills.find(s => s.type === skillType) || null;
  }

  /**
   * Cleanup: unassign tasks from pawns that are no longer working
   */
  unassignPawnTasks(pawnId: string): void {
    for (const task of this.tasks) {
      if (task.assignedPawn === pawnId) {
        task.assignedPawn = null;
      }
    }
  }
}
