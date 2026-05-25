import { Position, TileData } from '../config/types';
import { MAP_WIDTH, MAP_HEIGHT } from '../config/constants';

interface PathNode {
  x: number;
  y: number;
  g: number;
  h: number;
  f: number;
  parent: PathNode | null;
}

/**
 * A* Pathfinding implementation for the tilemap
 */
export class Pathfinding {
  private map: TileData[][];

  constructor(map: TileData[][]) {
    this.map = map;
  }

  updateMap(map: TileData[][]): void {
    this.map = map;
  }

  /**
   * Find path from start to end using A*
   * Returns array of positions (excluding start, including end) or null if no path
   */
  findPath(start: Position, end: Position): Position[] | null {
    // Validate start and end
    if (!this.isValidTile(start.x, start.y) || !this.isValidTile(end.x, end.y)) {
      return null;
    }
    if (!this.isWalkable(end.x, end.y)) {
      return null;
    }

    const openSet: PathNode[] = [];
    const closedSet = new Set<string>();

    const startNode: PathNode = {
      x: start.x,
      y: start.y,
      g: 0,
      h: this.heuristic(start, end),
      f: 0,
      parent: null,
    };
    startNode.f = startNode.g + startNode.h;
    openSet.push(startNode);

    let iterations = 0;
    const maxIterations = MAP_WIDTH * MAP_HEIGHT * 2;

    while (openSet.length > 0 && iterations < maxIterations) {
      iterations++;

      // Find node with lowest f score
      let lowestIdx = 0;
      for (let i = 1; i < openSet.length; i++) {
        if (openSet[i].f < openSet[lowestIdx].f) {
          lowestIdx = i;
        }
      }

      const current = openSet[lowestIdx];

      // Reached the goal
      if (current.x === end.x && current.y === end.y) {
        return this.reconstructPath(current);
      }

      // Move current from open to closed
      openSet.splice(lowestIdx, 1);
      closedSet.add(`${current.x},${current.y}`);

      // Check neighbors (4-directional)
      const neighbors = this.getNeighbors(current.x, current.y);

      for (const neighbor of neighbors) {
        const key = `${neighbor.x},${neighbor.y}`;
        if (closedSet.has(key)) continue;

        const g = current.g + 1; // All moves cost 1

        const existing = openSet.find(n => n.x === neighbor.x && n.y === neighbor.y);
        if (existing) {
          if (g < existing.g) {
            existing.g = g;
            existing.f = g + existing.h;
            existing.parent = current;
          }
        } else {
          const h = this.heuristic(neighbor, end);
          openSet.push({
            x: neighbor.x,
            y: neighbor.y,
            g,
            h,
            f: g + h,
            parent: current,
          });
        }
      }
    }

    return null; // No path found
  }

  /**
   * Find the nearest walkable tile to the target
   */
  findNearestWalkable(target: Position): Position | null {
    if (this.isWalkable(target.x, target.y)) return target;

    // BFS to find nearest walkable
    const visited = new Set<string>();
    const queue: Position[] = [target];
    visited.add(`${target.x},${target.y}`);

    while (queue.length > 0) {
      const current = queue.shift()!;
      const neighbors = this.getNeighborPositions(current.x, current.y);

      for (const pos of neighbors) {
        const key = `${pos.x},${pos.y}`;
        if (visited.has(key)) continue;
        visited.add(key);

        if (this.isWalkable(pos.x, pos.y)) return pos;
        queue.push(pos);
      }
    }

    return null;
  }

  private heuristic(a: Position, b: Position): number {
    // Manhattan distance
    return Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
  }

  private reconstructPath(node: PathNode): Position[] {
    const path: Position[] = [];
    let current: PathNode | null = node;

    while (current && current.parent) {
      path.unshift({ x: current.x, y: current.y });
      current = current.parent;
    }

    return path;
  }

  private getNeighbors(x: number, y: number): Position[] {
    return this.getNeighborPositions(x, y).filter(
      pos => this.isWalkable(pos.x, pos.y)
    );
  }

  private getNeighborPositions(x: number, y: number): Position[] {
    const positions: Position[] = [];
    const dirs = [
      { x: 0, y: -1 }, // up
      { x: 1, y: 0 },  // right
      { x: 0, y: 1 },  // down
      { x: -1, y: 0 }, // left
    ];

    for (const dir of dirs) {
      const nx = x + dir.x;
      const ny = y + dir.y;
      if (this.isValidTile(nx, ny)) {
        positions.push({ x: nx, y: ny });
      }
    }

    return positions;
  }

  private isValidTile(x: number, y: number): boolean {
    return x >= 0 && x < MAP_WIDTH && y >= 0 && y < MAP_HEIGHT;
  }

  private isWalkable(x: number, y: number): boolean {
    if (!this.isValidTile(x, y)) return false;
    return this.map[y][x].walkable;
  }
}
