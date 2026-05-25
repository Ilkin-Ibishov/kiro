import Phaser from 'phaser';
import {
  TILE_SIZE,
  MAP_WIDTH,
  MAP_HEIGHT,
  MAP_PIXEL_WIDTH,
  MAP_PIXEL_HEIGHT,
  CAMERA_SPEED,
  CAMERA_ZOOM_MIN,
  CAMERA_ZOOM_MAX,
  CAMERA_ZOOM_STEP,
  PAWN_SIZE,
  PAWN_SPEED,
  STARTING_PAWNS,
  NIGHT_ALPHA,
  TICKS_PER_GAME_HOUR,
} from '../config/constants';
import { TileData, PawnData, Position, ResourceType, PawnState, WorkType } from '../config/types';
import { WorldGenerator } from '../world/WorldGenerator';
import { Pathfinding } from '../utils/Pathfinding';
import { PawnGenerator } from '../entities/PawnGenerator';
import { GameClock } from '../managers/GameClock';
import { eventBus, GameEvents } from '../managers/EventBus';
import { NeedsSystem } from '../systems/NeedsSystem';
import { WorkSystem, Task } from '../systems/WorkSystem';
import { MoodSystem } from '../systems/MoodSystem';
import { BuildingSystem, PlacedBuilding } from '../systems/BuildingSystem';
import { RoomSystem } from '../systems/RoomSystem';
import { BUILDING_DEFS, BUILDING_LIST } from '../config/buildings.data';
import { PawnAI, PawnAction } from '../ai/PawnAI';

export interface PawnObject {
  data: PawnData;
  sprite: Phaser.GameObjects.Image;
  selectionRing: Phaser.GameObjects.Image;
  statusText: Phaser.GameObjects.Text;
  path: Position[];
  pathIndex: number;
  moveProgress: number;
  currentAction: PawnAction | null;
  workTimer: number;
  eatTimer: number;
  sleepTimer: number;
}

export class GameScene extends Phaser.Scene {
  // World
  public worldMap!: TileData[][];
  private terrainLayer!: Phaser.GameObjects.Container;
  private resourceLayer!: Phaser.GameObjects.Container;
  private nightOverlay!: Phaser.GameObjects.Rectangle;
  private resourceSprites: Map<string, Phaser.GameObjects.Image> = new Map();

  // Pawns
  public pawns: PawnObject[] = [];
  private selectedPawn: PawnObject | null = null;
  private pawnLayer!: Phaser.GameObjects.Container;

  // Systems
  private pathfinding!: Pathfinding;
  public gameClock!: GameClock;
  private needsSystem!: NeedsSystem;
  public workSystem!: WorkSystem;
  private moodSystem!: MoodSystem;
  public buildingSystem!: BuildingSystem;
  public roomSystem!: RoomSystem;
  private pawnAI!: PawnAI;

  // Building mode
  private buildMode: boolean = false;
  private selectedBuildingDef: string | null = null;
  private ghostSprite: Phaser.GameObjects.Rectangle | null = null;
  private buildingSprites: Map<string, Phaser.GameObjects.Rectangle> = new Map();

  // Camera controls
  private cursors!: Phaser.Types.Input.Keyboard.CursorKeys;
  private wasd!: Record<string, Phaser.Input.Keyboard.Key>;
  private isDragging: boolean = false;
  private dragStart: { x: number; y: number } = { x: 0, y: 0 };

  // Task generation timer
  private taskGenTimer: number = 0;
  private taskGenInterval: number = TICKS_PER_GAME_HOUR; // Every game hour

  constructor() {
    super({ key: 'GameScene' });
  }

  create(): void {
    // Generate world
    const worldGen = new WorldGenerator();
    this.worldMap = worldGen.generate();

    // Init pathfinding
    this.pathfinding = new Pathfinding(this.worldMap);

    // Init game clock
    this.gameClock = new GameClock();

    // Init systems
    this.needsSystem = new NeedsSystem();
    this.workSystem = new WorkSystem();
    this.workSystem.setWorldMap(this.worldMap);
    this.moodSystem = new MoodSystem();
    this.buildingSystem = new BuildingSystem();
    this.buildingSystem.setWorldMap(this.worldMap);
    this.roomSystem = new RoomSystem();
    this.roomSystem.setWorldMap(this.worldMap);
    this.roomSystem.setBuildingSystem(this.buildingSystem);
    this.pawnAI = new PawnAI(this.needsSystem, this.workSystem, this.moodSystem);

    // Render map
    this.renderMap();

    // Setup camera
    this.setupCamera();

    // Setup input
    this.setupInput();

    // Night overlay
    this.nightOverlay = this.add.rectangle(
      MAP_PIXEL_WIDTH / 2,
      MAP_PIXEL_HEIGHT / 2,
      MAP_PIXEL_WIDTH,
      MAP_PIXEL_HEIGHT,
      0x000022,
      0
    );
    this.nightOverlay.setDepth(100);

    // Create pawn layer
    this.pawnLayer = this.add.container(0, 0);
    this.pawnLayer.setDepth(50);

    // Spawn starting pawns
    this.spawnStartingPawns();

    // Generate initial resource tasks
    const center = { x: Math.floor(MAP_WIDTH / 2), y: Math.floor(MAP_HEIGHT / 2) };
    this.workSystem.generateResourceTasks(center, 12);

    // Make systems accessible to UI
    this.registry.set('gameClock', this.gameClock);
    this.registry.set('pawns', this.pawns);
    this.registry.set('selectedPawn', null);
    this.registry.set('workSystem', this.workSystem);
    this.registry.set('buildingSystem', this.buildingSystem);
    this.registry.set('roomSystem', this.roomSystem);
    this.registry.set('gameScene', this);

    // Listen for speed changes from UI
    eventBus.on(GameEvents.SPEED_CHANGED, (index: number) => {
      this.gameClock.setSpeed(index);
    });

    // Listen for build commands
    eventBus.on(GameEvents.BUILD_SELECTED, (defId: string | null) => {
      this.setBuildMode(defId);
    });
  }

  update(_time: number, delta: number): void {
    // Update game clock
    const ticks = this.gameClock.update(delta);

    // Camera movement
    this.updateCamera(delta);

    // Update day/night
    this.updateDayNight();

    // Update game systems
    if (ticks > 0) {
      this.updateSystems(ticks);
    }
  }

  // ==========================================
  // SYSTEMS UPDATE
  // ==========================================

  private updateSystems(ticks: number): void {
    const currentTick = this.gameClock.getTick();

    // Periodically generate tasks
    this.taskGenTimer += ticks;
    if (this.taskGenTimer >= this.taskGenInterval) {
      this.taskGenTimer = 0;
      const center = { x: Math.floor(MAP_WIDTH / 2), y: Math.floor(MAP_HEIGHT / 2) };
      this.workSystem.generateResourceTasks(center, 15);
      this.workSystem.generateCookingTask(center);
    }

    // Update each pawn
    for (const pawn of this.pawns) {
      // Update needs
      this.needsSystem.update(pawn.data, ticks);

      // Update mood
      this.moodSystem.update(pawn.data, currentTick);

      // AI decision making
      this.updatePawnAI(pawn, ticks, currentTick);

      // Movement
      this.updatePawnMovement(pawn, ticks);

      // Update status text
      this.updatePawnStatusText(pawn);
    }
  }

  private updatePawnAI(pawn: PawnObject, ticks: number, currentTick: number): void {
    // If pawn is currently moving to a destination, don't re-decide
    if (pawn.data.state === PawnState.Moving && pawn.path.length > 0) return;

    // If pawn is working on a task
    if (pawn.data.state === PawnState.Working && pawn.currentAction?.task) {
      pawn.workTimer += ticks;
      if (pawn.workTimer >= 10) { // Apply work every 10 ticks
        const completed = this.workSystem.doWork(pawn.currentAction.task, pawn.data, pawn.workTimer);
        pawn.workTimer = 0;
        if (completed) {
          this.onTaskCompleted(pawn, pawn.currentAction.task);
          pawn.data.state = PawnState.Idle;
          pawn.currentAction = null;
          this.pawnAI.resetDecision(pawn.data.id);
        }
      }
      return;
    }

    // If eating
    if (pawn.data.state === PawnState.Eating) {
      pawn.eatTimer += ticks;
      if (pawn.eatTimer >= TICKS_PER_GAME_HOUR * 0.5) { // Eating takes 30 game-minutes
        pawn.eatTimer = 0;
        pawn.data.state = PawnState.Idle;
        this.moodSystem.addThought(pawn.data, 'ate_meal', 'Ate meal', 5, TICKS_PER_GAME_HOUR * 12, currentTick);
        this.pawnAI.resetDecision(pawn.data.id);
      }
      return;
    }

    // If sleeping
    if (pawn.data.state === PawnState.Sleeping) {
      pawn.sleepTimer += ticks;
      if (pawn.data.needs.rest >= 95 || pawn.sleepTimer >= TICKS_PER_GAME_HOUR * 8) {
        pawn.sleepTimer = 0;
        pawn.data.state = PawnState.Idle;
        pawn.data.needs.rest = Math.min(100, pawn.data.needs.rest);
        this.moodSystem.addThought(pawn.data, 'slept_ground', 'Slept on the ground', -4, TICKS_PER_GAME_HOUR * 12, currentTick);
        this.pawnAI.resetDecision(pawn.data.id);
      }
      return;
    }

    // If in mental break, wander randomly
    if (pawn.data.state === PawnState.MentalBreak) {
      if (pawn.path.length === 0 && Math.random() < 0.02) {
        const target = this.getRandomWalkablePos(pawn.data.position, 5);
        if (target) this.commandPawnMove(pawn, target);
      }
      return;
    }

    // Recreation
    if (pawn.data.state === PawnState.Recreation) {
      pawn.workTimer += ticks;
      if (pawn.data.needs.recreation >= 70 || pawn.workTimer >= TICKS_PER_GAME_HOUR * 2) {
        pawn.workTimer = 0;
        pawn.data.state = PawnState.Idle;
        this.pawnAI.resetDecision(pawn.data.id);
      }
      return;
    }

    // Idle - get new action from AI
    if (pawn.data.state === PawnState.Idle) {
      const action = this.pawnAI.decide(pawn.data, currentTick);
      this.executeAction(pawn, action, currentTick);
    }
  }

  private executeAction(pawn: PawnObject, action: PawnAction, currentTick: number): void {
    pawn.currentAction = action;

    switch (action.type) {
      case 'work':
        if (action.task && action.target) {
          // Move to task position first
          const adjacent = this.getAdjacentWalkable(action.target);
          if (adjacent) {
            pawn.data.state = PawnState.Moving;
            this.commandPawnMove(pawn, adjacent);
            // When arrived, start working
            const onArrival = () => {
              pawn.data.state = PawnState.Working;
              pawn.workTimer = 0;
            };
            // Check arrival in movement update
            pawn.data.state = PawnState.Moving;
            this.commandPawnMoveWithCallback(pawn, adjacent, onArrival);
          } else {
            // Can't reach, unassign
            this.workSystem.unassignPawnTasks(pawn.data.id);
            pawn.currentAction = null;
          }
        }
        break;

      case 'eat':
        pawn.data.state = PawnState.Eating;
        pawn.eatTimer = 0;
        break;

      case 'sleep':
        pawn.data.state = PawnState.Sleeping;
        pawn.sleepTimer = 0;
        break;

      case 'recreate':
        pawn.data.state = PawnState.Recreation;
        pawn.workTimer = 0;
        if (action.target) {
          this.commandPawnMove(pawn, action.target);
        }
        break;

      case 'wander':
        if (action.target) {
          const target = this.getRandomWalkablePos(pawn.data.position, 4);
          if (target) {
            this.commandPawnMove(pawn, target);
          }
        }
        break;

      case 'mental_break':
        pawn.data.state = PawnState.MentalBreak;
        break;

      case 'idle':
      default:
        break;
    }
  }

  private onTaskCompleted(pawn: PawnObject, task: Task): void {
    // Check if it's a construction task
    if (task.type === WorkType.Construct && task.id.startsWith('build_')) {
      const buildingId = task.id.replace('build_', '');
      this.buildingSystem.completeBuilding(buildingId);
      this.completeBuildingVisual(buildingId);
    }

    // Remove resource sprite from map
    const key = `${task.position.x},${task.position.y}`;
    const sprite = this.resourceSprites.get(key);
    if (sprite) {
      sprite.destroy();
      this.resourceSprites.delete(key);
    }

    // Update pathfinding map
    this.pathfinding.updateMap(this.worldMap);

    // Emit resource change event
    eventBus.emit(GameEvents.RESOURCE_CHANGED, this.workSystem.getResources());
  }

  // ==========================================
  // MAP RENDERING
  // ==========================================

  private renderMap(): void {
    this.terrainLayer = this.add.container(0, 0);
    this.resourceLayer = this.add.container(0, 0);
    this.resourceLayer.setDepth(10);

    for (let y = 0; y < MAP_HEIGHT; y++) {
      for (let x = 0; x < MAP_WIDTH; x++) {
        const tile = this.worldMap[y][x];
        const px = x * TILE_SIZE;
        const py = y * TILE_SIZE;

        // Terrain
        const terrainSprite = this.add.image(px, py, `terrain_${tile.terrain}`);
        terrainSprite.setOrigin(0, 0);
        this.terrainLayer.add(terrainSprite);

        // Resource overlay
        if (tile.resource !== ResourceType.None) {
          const resourceSprite = this.add.image(px, py, `resource_${tile.resource}`);
          resourceSprite.setOrigin(0, 0);
          this.resourceLayer.add(resourceSprite);
          this.resourceSprites.set(`${x},${y}`, resourceSprite);
        }
      }
    }
  }

  // ==========================================
  // CAMERA
  // ==========================================

  private setupCamera(): void {
    const cam = this.cameras.main;
    cam.setBounds(0, 0, MAP_PIXEL_WIDTH, MAP_PIXEL_HEIGHT);
    cam.setZoom(1.5);
    cam.centerOn(MAP_PIXEL_WIDTH / 2, MAP_PIXEL_HEIGHT / 2);
  }

  private setupInput(): void {
    this.cursors = this.input.keyboard!.createCursorKeys();
    this.wasd = {
      w: this.input.keyboard!.addKey('W'),
      a: this.input.keyboard!.addKey('A'),
      s: this.input.keyboard!.addKey('S'),
      d: this.input.keyboard!.addKey('D'),
    };

    // Speed controls
    this.input.keyboard!.on('keydown-SPACE', () => {
      this.gameClock.togglePause();
      eventBus.emit(GameEvents.SPEED_CHANGED, this.gameClock.getSpeedIndex());
    });
    this.input.keyboard!.on('keydown-ONE', () => {
      this.gameClock.setSpeed(1);
      eventBus.emit(GameEvents.SPEED_CHANGED, 1);
    });
    this.input.keyboard!.on('keydown-TWO', () => {
      this.gameClock.setSpeed(2);
      eventBus.emit(GameEvents.SPEED_CHANGED, 2);
    });
    this.input.keyboard!.on('keydown-THREE', () => {
      this.gameClock.setSpeed(3);
      eventBus.emit(GameEvents.SPEED_CHANGED, 3);
    });

    // Mouse zoom
    this.input.on('wheel', (_pointer: Phaser.Input.Pointer, _gos: any, _dx: number, dy: number) => {
      const cam = this.cameras.main;
      const newZoom = Phaser.Math.Clamp(
        cam.zoom + (dy > 0 ? -CAMERA_ZOOM_STEP : CAMERA_ZOOM_STEP),
        CAMERA_ZOOM_MIN,
        CAMERA_ZOOM_MAX
      );
      cam.setZoom(newZoom);
    });

    // Mouse drag for camera panning
    this.input.on('pointerdown', (pointer: Phaser.Input.Pointer) => {
      if (pointer.middleButtonDown() || pointer.rightButtonDown()) {
        this.isDragging = true;
        this.dragStart = { x: pointer.x, y: pointer.y };
      }
    });

    this.input.on('pointermove', (pointer: Phaser.Input.Pointer) => {
      if (this.isDragging) {
        const cam = this.cameras.main;
        cam.scrollX -= (pointer.x - this.dragStart.x) / cam.zoom;
        cam.scrollY -= (pointer.y - this.dragStart.y) / cam.zoom;
        this.dragStart = { x: pointer.x, y: pointer.y };
      }
    });

    this.input.on('pointerup', (pointer: Phaser.Input.Pointer) => {
      if (this.isDragging) {
        this.isDragging = false;
      } else if (pointer.leftButtonReleased()) {
        this.handleClick(pointer);
      }
    });
  }

  private updateCamera(delta: number): void {
    const cam = this.cameras.main;
    const speed = (CAMERA_SPEED * delta) / 1000 / cam.zoom;

    if (this.cursors.left.isDown || this.wasd.a.isDown) cam.scrollX -= speed;
    if (this.cursors.right.isDown || this.wasd.d.isDown) cam.scrollX += speed;
    if (this.cursors.up.isDown || this.wasd.w.isDown) cam.scrollY -= speed;
    if (this.cursors.down.isDown || this.wasd.s.isDown) cam.scrollY += speed;
  }

  // ==========================================
  // DAY/NIGHT
  // ==========================================

  private updateDayNight(): void {
    const daylight = this.gameClock.getDaylightFactor();
    const alpha = NIGHT_ALPHA * (1 - daylight);
    this.nightOverlay.setAlpha(alpha);
  }

  // ==========================================
  // PAWNS
  // ==========================================

  private spawnStartingPawns(): void {
    const centerX = Math.floor(MAP_WIDTH / 2);
    const centerY = Math.floor(MAP_HEIGHT / 2);
    const pawnGen = new PawnGenerator();

    for (let i = 0; i < STARTING_PAWNS; i++) {
      const offsetX = (i - 1) * 2;
      const px = centerX + offsetX;
      const py = centerY;

      const pawnData = pawnGen.generate(px, py);

      const sprite = this.add.image(
        px * TILE_SIZE + TILE_SIZE / 2,
        py * TILE_SIZE + TILE_SIZE / 2,
        `pawn_${i}`
      );
      sprite.setDisplaySize(PAWN_SIZE, PAWN_SIZE);
      sprite.setInteractive({ useHandCursor: true });

      const selectionRing = this.add.image(sprite.x, sprite.y, 'pawn_selection');
      selectionRing.setDisplaySize(PAWN_SIZE + 4, PAWN_SIZE + 4);
      selectionRing.setVisible(false);

      const statusText = this.add.text(sprite.x, sprite.y - 16, '', {
        fontSize: '9px',
        color: '#ffffff',
        fontFamily: 'monospace',
        backgroundColor: '#000000aa',
        padding: { x: 2, y: 1 },
      });
      statusText.setOrigin(0.5, 1);
      statusText.setDepth(60);

      this.pawnLayer.add(selectionRing);
      this.pawnLayer.add(sprite);
      this.pawnLayer.add(statusText);

      const pawnObj: PawnObject = {
        data: pawnData,
        sprite,
        selectionRing,
        statusText,
        path: [],
        pathIndex: 0,
        moveProgress: 0,
        currentAction: null,
        workTimer: 0,
        eatTimer: 0,
        sleepTimer: 0,
      };

      this.pawns.push(pawnObj);

      sprite.on('pointerdown', (pointer: Phaser.Input.Pointer) => {
        if (pointer.leftButtonDown()) {
          this.selectPawn(pawnObj);
        }
      });
    }

    this.registry.set('pawns', this.pawns);
  }

  private updatePawnStatusText(pawn: PawnObject): void {
    let status = '';
    switch (pawn.data.state) {
      case PawnState.Working:
        status = 'Working';
        break;
      case PawnState.Sleeping:
        status = 'Zzz...';
        break;
      case PawnState.Eating:
        status = 'Eating';
        break;
      case PawnState.Recreation:
        status = 'Relaxing';
        break;
      case PawnState.MentalBreak:
        status = '!! BREAK !!';
        break;
      case PawnState.Downed:
        status = 'DOWNED';
        break;
      case PawnState.Moving:
        status = '';
        break;
      default:
        status = '';
    }
    pawn.statusText.setText(status);
    pawn.statusText.setPosition(pawn.sprite.x, pawn.sprite.y - 16);
  }

  private selectPawn(pawn: PawnObject): void {
    if (this.selectedPawn) {
      this.selectedPawn.selectionRing.setVisible(false);
    }
    this.selectedPawn = pawn;
    pawn.selectionRing.setVisible(true);
    this.registry.set('selectedPawn', pawn);
    eventBus.emit(GameEvents.PAWN_SELECTED, pawn.data);
  }

  private deselectPawn(): void {
    if (this.selectedPawn) {
      this.selectedPawn.selectionRing.setVisible(false);
      this.selectedPawn = null;
      this.registry.set('selectedPawn', null);
      eventBus.emit(GameEvents.PAWN_DESELECTED);
    }
  }

  private handleClick(pointer: Phaser.Input.Pointer): void {
    const worldPoint = this.cameras.main.getWorldPoint(pointer.x, pointer.y);
    const tileX = Math.floor(worldPoint.x / TILE_SIZE);
    const tileY = Math.floor(worldPoint.y / TILE_SIZE);

    // Building mode: place building
    if (this.buildMode && this.selectedBuildingDef) {
      this.placeBuildingAt(this.selectedBuildingDef, tileX, tileY);
      return;
    }

    const clickedPawn = this.pawns.find(p => {
      const pawnTileX = Math.floor((p.sprite.x - TILE_SIZE / 2) / TILE_SIZE);
      const pawnTileY = Math.floor((p.sprite.y - TILE_SIZE / 2) / TILE_SIZE);
      return Math.abs(pawnTileX - tileX) <= 0 && Math.abs(pawnTileY - tileY) <= 0;
    });

    if (!clickedPawn) {
      this.deselectPawn();
    }
  }

  private commandPawnMove(pawn: PawnObject, target: Position): void {
    const start = pawn.data.position;
    const path = this.pathfinding.findPath(start, target);
    if (path && path.length > 0) {
      pawn.path = path;
      pawn.pathIndex = 0;
      pawn.moveProgress = 0;
      if (pawn.data.state === PawnState.Idle) {
        pawn.data.state = PawnState.Moving;
      }
    }
  }

  private commandPawnMoveWithCallback(pawn: PawnObject, target: Position, callback: () => void): void {
    const start = pawn.data.position;
    const path = this.pathfinding.findPath(start, target);
    if (path && path.length > 0) {
      pawn.path = path;
      pawn.pathIndex = 0;
      pawn.moveProgress = 0;
      // Store callback to execute on arrival
      (pawn as any)._arrivalCallback = callback;
    } else {
      // Can't path, execute callback immediately (work at current pos)
      callback();
    }
  }

  private updatePawnMovement(pawn: PawnObject, ticks: number): void {
    if (pawn.path.length === 0) return;

    // Speed modified by jogger/slowpoke traits
    let speedMod = 1.0;
    if (pawn.data.traits.some(t => t.id === 'jogger')) speedMod = 1.4;
    if (pawn.data.traits.some(t => t.id === 'slowpoke')) speedMod = 0.7;

    const speed = PAWN_SPEED * speedMod * ticks / 60;
    pawn.moveProgress += speed;

    while (pawn.moveProgress >= 1 && pawn.pathIndex < pawn.path.length) {
      pawn.moveProgress -= 1;
      pawn.data.position = pawn.path[pawn.pathIndex];
      pawn.pathIndex++;
    }

    if (pawn.pathIndex < pawn.path.length) {
      const current = pawn.pathIndex > 0 ? pawn.path[pawn.pathIndex - 1] : pawn.data.position;
      const next = pawn.path[pawn.pathIndex];
      const t = pawn.moveProgress;

      const px = Phaser.Math.Linear(
        current.x * TILE_SIZE + TILE_SIZE / 2,
        next.x * TILE_SIZE + TILE_SIZE / 2,
        t
      );
      const py = Phaser.Math.Linear(
        current.y * TILE_SIZE + TILE_SIZE / 2,
        next.y * TILE_SIZE + TILE_SIZE / 2,
        t
      );

      pawn.sprite.setPosition(px, py);
      pawn.selectionRing.setPosition(px, py);
    } else {
      // Arrived
      const finalPos = pawn.path[pawn.path.length - 1];
      pawn.sprite.setPosition(
        finalPos.x * TILE_SIZE + TILE_SIZE / 2,
        finalPos.y * TILE_SIZE + TILE_SIZE / 2
      );
      pawn.selectionRing.setPosition(pawn.sprite.x, pawn.sprite.y);
      pawn.data.position = finalPos;
      pawn.path = [];
      pawn.pathIndex = 0;
      pawn.moveProgress = 0;

      // Execute arrival callback if exists
      const callback = (pawn as any)._arrivalCallback;
      if (callback) {
        delete (pawn as any)._arrivalCallback;
        callback();
      } else if (pawn.data.state === PawnState.Moving) {
        pawn.data.state = PawnState.Idle;
      }

      eventBus.emit(GameEvents.PAWN_ARRIVED, pawn.data);
    }
  }

  // ==========================================
  // HELPERS
  // ==========================================

  private getAdjacentWalkable(pos: Position): Position | null {
    const dirs = [
      { x: 0, y: -1 }, { x: 1, y: 0 }, { x: 0, y: 1 }, { x: -1, y: 0 },
    ];
    for (const d of dirs) {
      const nx = pos.x + d.x;
      const ny = pos.y + d.y;
      if (nx >= 0 && nx < MAP_WIDTH && ny >= 0 && ny < MAP_HEIGHT) {
        if (this.worldMap[ny][nx].walkable) {
          return { x: nx, y: ny };
        }
      }
    }
    return pos; // Fallback to same position
  }

  private getRandomWalkablePos(center: Position, radius: number): Position | null {
    for (let i = 0; i < 10; i++) {
      const dx = Math.floor(Math.random() * radius * 2 + 1) - radius;
      const dy = Math.floor(Math.random() * radius * 2 + 1) - radius;
      const nx = center.x + dx;
      const ny = center.y + dy;
      if (nx >= 0 && nx < MAP_WIDTH && ny >= 0 && ny < MAP_HEIGHT) {
        if (this.worldMap[ny][nx].walkable) {
          return { x: nx, y: ny };
        }
      }
    }
    return null;
  }

  // ==========================================
  // BUILDING SYSTEM
  // ==========================================

  private setBuildMode(defId: string | null): void {
    this.buildMode = defId !== null;
    this.selectedBuildingDef = defId;

    if (this.ghostSprite) {
      this.ghostSprite.destroy();
      this.ghostSprite = null;
    }

    if (defId) {
      const def = BUILDING_DEFS[defId];
      if (def) {
        this.ghostSprite = this.add.rectangle(
          0, 0,
          def.size.w * TILE_SIZE, def.size.h * TILE_SIZE,
          def.color, 0.5
        );
        this.ghostSprite.setStrokeStyle(2, 0x00ff00, 0.8);
        this.ghostSprite.setDepth(200);
        this.ghostSprite.setVisible(false);
      }
    }
  }

  public placeBuildingAt(defId: string, tileX: number, tileY: number): boolean {
    const def = BUILDING_DEFS[defId];
    if (!def) return false;

    // Check resources
    if (!this.workSystem.canAfford(def.cost)) return false;

    // Attempt placement
    const result = this.buildingSystem.placeBlueprint(defId, { x: tileX, y: tileY });
    if (!result) return false;

    // Spend resources
    this.workSystem.spendResources(def.cost);

    // Add construction task to work system
    this.workSystem.addConstructionTask(result.task);

    // Create visual for the blueprint
    const px = tileX * TILE_SIZE + (def.size.w * TILE_SIZE) / 2;
    const py = tileY * TILE_SIZE + (def.size.h * TILE_SIZE) / 2;
    const buildingRect = this.add.rectangle(
      px, py,
      def.size.w * TILE_SIZE - 2, def.size.h * TILE_SIZE - 2,
      def.color, 0.4
    );
    buildingRect.setStrokeStyle(1, 0xffffff, 0.5);
    buildingRect.setDepth(15);
    this.buildingSprites.set(result.building.id, buildingRect);

    // Update pathfinding
    this.pathfinding.updateMap(this.worldMap);

    return true;
  }

  public completeBuildingVisual(buildingId: string): void {
    const sprite = this.buildingSprites.get(buildingId);
    if (sprite) {
      sprite.setAlpha(1);
      sprite.setStrokeStyle(1, 0xaaaaaa, 0.8);
    }
    // Recalculate rooms whenever a building is completed
    this.roomSystem.recalculateRooms();
  }
}
