import { Position, PawnData, PawnState, SkillType, TileData } from '../config/types';
import { MAP_WIDTH, MAP_HEIGHT } from '../config/constants';

/**
 * Combat entity (colonist or raider)
 */
export interface CombatEntity {
  id: string;
  name: string;
  position: Position;
  health: number;
  maxHealth: number;
  damage: number;       // damage per hit
  attackSpeed: number;  // ticks between attacks
  attackRange: number;  // tiles (1 = melee, >1 = ranged)
  accuracy: number;     // 0-1 hit chance base
  armor: number;        // damage reduction 0-1
  isHostile: boolean;
  isDowned: boolean;
  isDead: boolean;
  lastAttackTick: number;
  target: string | null; // target entity ID
}

/**
 * Cover modifier for tiles
 */
export interface CoverData {
  position: Position;
  coverValue: number; // 0 = none, 0.5 = low, 0.75 = high
}

/**
 * Combat event log entry
 */
export interface CombatLogEntry {
  tick: number;
  attackerId: string;
  targetId: string;
  damage: number;
  hit: boolean;
  message: string;
}

/**
 * CombatSystem: Handles attacks, damage, cover, and combat resolution
 */
export class CombatSystem {
  private entities: Map<string, CombatEntity> = new Map();
  private combatLog: CombatLogEntry[] = [];
  private worldMap: TileData[][] | null = null;

  setWorldMap(map: TileData[][]): void {
    this.worldMap = map;
  }

  registerEntity(entity: CombatEntity): void {
    this.entities.set(entity.id, entity);
  }

  removeEntity(id: string): void {
    this.entities.delete(id);
  }

  getEntity(id: string): CombatEntity | undefined {
    return this.entities.get(id);
  }

  getAllHostile(): CombatEntity[] {
    return Array.from(this.entities.values()).filter(e => e.isHostile && !e.isDead && !e.isDowned);
  }

  getAllFriendly(): CombatEntity[] {
    return Array.from(this.entities.values()).filter(e => !e.isHostile && !e.isDead && !e.isDowned);
  }

  getCombatLog(): CombatLogEntry[] {
    return this.combatLog.slice(-20); // Last 20 entries
  }

  /**
   * Create a combat entity from a pawn
   */
  createFromPawn(pawn: PawnData, isHostile: boolean = false): CombatEntity {
    const shootingSkill = pawn.skills.find(s => s.type === SkillType.Shooting)?.level ?? 3;
    const meleeSkill = pawn.skills.find(s => s.type === SkillType.Melee)?.level ?? 3;
    const bestCombatSkill = Math.max(shootingSkill, meleeSkill);

    return {
      id: pawn.id,
      name: pawn.name,
      position: { ...pawn.position },
      health: 100,
      maxHealth: 100,
      damage: 10 + bestCombatSkill * 2,
      attackSpeed: Math.max(30, 80 - bestCombatSkill * 4), // ticks between attacks
      attackRange: shootingSkill > meleeSkill ? 8 : 1,
      accuracy: 0.5 + bestCombatSkill * 0.03,
      armor: 0.05,
      isHostile,
      isDowned: false,
      isDead: false,
      lastAttackTick: 0,
      target: null,
    };
  }

  /**
   * Create a raider entity
   */
  createRaider(id: string, name: string, position: Position, strength: number): CombatEntity {
    return {
      id,
      name,
      position,
      health: 80 + strength * 20,
      maxHealth: 80 + strength * 20,
      damage: 8 + strength * 5,
      attackSpeed: 70 - strength * 5,
      attackRange: Math.random() < 0.6 ? 6 : 1, // 60% ranged
      accuracy: 0.4 + strength * 0.1,
      armor: 0.05 + strength * 0.05,
      isHostile: true,
      isDowned: false,
      isDead: false,
      lastAttackTick: 0,
      target: null,
    };
  }

  /**
   * Process one tick of combat for all entities
   */
  update(currentTick: number): CombatLogEntry[] {
    const newEntries: CombatLogEntry[] = [];

    for (const entity of this.entities.values()) {
      if (entity.isDead || entity.isDowned) continue;

      // Find target
      if (!entity.target || !this.isValidTarget(entity.target)) {
        entity.target = this.findNearestTarget(entity);
      }

      if (!entity.target) continue;
      const target = this.entities.get(entity.target);
      if (!target) continue;

      // Check range
      const dist = this.distance(entity.position, target.position);
      if (dist > entity.attackRange) continue; // Out of range, needs to move closer

      // Check attack cooldown
      if (currentTick - entity.lastAttackTick < entity.attackSpeed) continue;

      // Attack!
      entity.lastAttackTick = currentTick;
      const entry = this.resolveAttack(entity, target, currentTick);
      newEntries.push(entry);
      this.combatLog.push(entry);
    }

    // Trim log
    if (this.combatLog.length > 100) {
      this.combatLog = this.combatLog.slice(-50);
    }

    return newEntries;
  }

  /**
   * Resolve a single attack
   */
  private resolveAttack(attacker: CombatEntity, target: CombatEntity, tick: number): CombatLogEntry {
    // Calculate hit chance
    let hitChance = attacker.accuracy;

    // Cover bonus for target
    const cover = this.getCoverValue(target.position, attacker.position);
    hitChance *= (1 - cover);

    // Range penalty for ranged
    if (attacker.attackRange > 1) {
      const dist = this.distance(attacker.position, target.position);
      hitChance *= Math.max(0.3, 1 - (dist / (attacker.attackRange * 2)));
    }

    const hit = Math.random() < hitChance;

    if (hit) {
      // Apply damage (reduced by armor)
      const effectiveDamage = Math.max(1, attacker.damage * (1 - target.armor));
      target.health -= effectiveDamage;

      if (target.health <= 0) {
        target.health = 0;
        if (Math.random() < 0.3) {
          target.isDead = true;
        } else {
          target.isDowned = true;
        }
      }

      return {
        tick,
        attackerId: attacker.id,
        targetId: target.id,
        damage: effectiveDamage,
        hit: true,
        message: `${attacker.name} hit ${target.name} for ${Math.floor(effectiveDamage)} damage${target.isDead ? ' (KILLED)' : target.isDowned ? ' (DOWNED)' : ''}`,
      };
    } else {
      return {
        tick,
        attackerId: attacker.id,
        targetId: target.id,
        damage: 0,
        hit: false,
        message: `${attacker.name} missed ${target.name}`,
      };
    }
  }

  /**
   * Get cover value for a target being shot at from a direction
   */
  getCoverValue(targetPos: Position, attackerPos: Position): number {
    if (!this.worldMap) return 0;

    // Check tiles adjacent to target in the direction of the attacker
    const dx = Math.sign(attackerPos.x - targetPos.x);
    const dy = Math.sign(attackerPos.y - targetPos.y);

    // Check the tile between attacker and target
    const coverX = targetPos.x + dx;
    const coverY = targetPos.y + dy;

    if (coverX < 0 || coverX >= MAP_WIDTH || coverY < 0 || coverY >= MAP_HEIGHT) return 0;

    const tile = this.worldMap[coverY][coverX];

    // Walls provide high cover
    if (tile.building && !tile.walkable) return 0.75;

    // Trees/rocks provide low cover
    if (tile.resource && tile.resource !== 'none') return 0.4;

    return 0;
  }

  private findNearestTarget(entity: CombatEntity): string | null {
    let nearest: CombatEntity | null = null;
    let nearestDist = Infinity;

    for (const other of this.entities.values()) {
      if (other.id === entity.id) continue;
      if (other.isDead || other.isDowned) continue;
      if (other.isHostile === entity.isHostile) continue; // Same team

      const dist = this.distance(entity.position, other.position);
      if (dist < nearestDist) {
        nearestDist = dist;
        nearest = other;
      }
    }

    return nearest?.id ?? null;
  }

  private isValidTarget(targetId: string): boolean {
    const target = this.entities.get(targetId);
    return target !== undefined && !target.isDead && !target.isDowned;
  }

  private distance(a: Position, b: Position): number {
    return Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
  }

  /**
   * Check if combat is still active (any hostiles alive)
   */
  isCombatActive(): boolean {
    return this.getAllHostile().length > 0;
  }

  /**
   * Clear all combat entities
   */
  clear(): void {
    this.entities.clear();
    this.combatLog = [];
  }
}
