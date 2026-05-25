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
} from '../config/constants';
import { TileData, PawnData, Position, ResourceType, PawnState } from '../config/types';
import { WorldGenerator } from '../world/WorldGenerator';
import { Pathfinding } from '../utils/Pathfinding';
import { PawnGenerator } from '../entities/PawnGenerator';
import { GameClock } from '../managers/GameClock';
import { eventBus, GameEvents } from '../managers/EventBus';

interface PawnObject {
  data: PawnData;
  sprite: Phaser.GameObjects.Image;
  selectionRing: Phaser.GameObjects.Image;
  path: Position[];
  pathIndex: number;
  moveProgress: number;
}

export class GameScene extends Phaser.Scene {
  // World
  private worldMap!: TileData[][];
  private terrainLayer!: Phaser.GameObjects.Container;
  private resourceLayer!: Phaser.GameObjects.Container;
  private nightOverlay!: Phaser.GameObjects.Rectangle;

  // Pawns
  private pawns: PawnObject[] = [];
  private selectedPawn: PawnObject | null = null;
  private pawnLayer!: Phaser.GameObjects.Container;

  // Systems
  private pathfinding!: Pathfinding;
  private gameClock!: GameClock;

  // Camera controls
  private cursors!: Phaser.Types.Input.Keyboard.CursorKeys;
  private wasd!: Record<string, Phaser.Input.Keyboard.Key>;
  private isDragging: boolean = false;
  private dragStart: { x: number; y: number } = { x: 0, y: 0 };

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

    // Make game clock accessible to UI
    this.registry.set('gameClock', this.gameClock);
    this.registry.set('pawns', this.pawns);
    this.registry.set('selectedPawn', null);

    // Listen for speed changes from UI
    eventBus.on(GameEvents.SPEED_CHANGED, (index: number) => {
      this.gameClock.setSpeed(index);
    });
  }

  update(_time: number, delta: number): void {
    // Update game clock
    const ticks = this.gameClock.update(delta);

    // Camera movement
    this.updateCamera(delta);

    // Update day/night
    this.updateDayNight();

    // Update pawns
    if (ticks > 0) {
      this.updatePawns(ticks);
    }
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
    // Center on map center (starting area)
    cam.centerOn(MAP_PIXEL_WIDTH / 2, MAP_PIXEL_HEIGHT / 2);
  }

  private setupInput(): void {
    // Keyboard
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
      if (pointer.middleButtonDown() || (pointer.rightButtonDown())) {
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

    // Right-click context (move pawn)
    this.input.on('pointerdown', (pointer: Phaser.Input.Pointer) => {
      if (pointer.rightButtonDown() && this.selectedPawn) {
        const worldPoint = this.cameras.main.getWorldPoint(pointer.x, pointer.y);
        const tileX = Math.floor(worldPoint.x / TILE_SIZE);
        const tileY = Math.floor(worldPoint.y / TILE_SIZE);

        if (tileX >= 0 && tileX < MAP_WIDTH && tileY >= 0 && tileY < MAP_HEIGHT) {
          this.commandPawnMove(this.selectedPawn, { x: tileX, y: tileY });
        }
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
      const offsetX = (i - 1) * 2; // Space them out
      const px = centerX + offsetX;
      const py = centerY;

      const pawnData = pawnGen.generate(px, py);

      // Create sprite
      const sprite = this.add.image(
        px * TILE_SIZE + TILE_SIZE / 2,
        py * TILE_SIZE + TILE_SIZE / 2,
        `pawn_${i}`
      );
      sprite.setDisplaySize(PAWN_SIZE, PAWN_SIZE);
      sprite.setInteractive({ useHandCursor: true });

      // Selection ring (hidden by default)
      const selectionRing = this.add.image(
        sprite.x,
        sprite.y,
        'pawn_selection'
      );
      selectionRing.setDisplaySize(PAWN_SIZE + 4, PAWN_SIZE + 4);
      selectionRing.setVisible(false);

      this.pawnLayer.add(selectionRing);
      this.pawnLayer.add(sprite);

      const pawnObj: PawnObject = {
        data: pawnData,
        sprite,
        selectionRing,
        path: [],
        pathIndex: 0,
        moveProgress: 0,
      };

      this.pawns.push(pawnObj);

      // Click to select
      sprite.on('pointerdown', (pointer: Phaser.Input.Pointer) => {
        if (pointer.leftButtonDown()) {
          this.selectPawn(pawnObj);
        }
      });
    }

    this.registry.set('pawns', this.pawns);
  }

  private selectPawn(pawn: PawnObject): void {
    // Deselect previous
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

    // Check if clicking on a pawn - handled by sprite events
    // If not, deselect
    const clickedPawn = this.pawns.find(p => {
      const pawnTileX = Math.floor((p.sprite.x - TILE_SIZE / 2) / TILE_SIZE);
      const pawnTileY = Math.floor((p.sprite.y - TILE_SIZE / 2) / TILE_SIZE);
      return (
        Math.abs(pawnTileX - tileX) <= 0 &&
        Math.abs(pawnTileY - tileY) <= 0
      );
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
      pawn.data.state = PawnState.Moving;
    }
  }

  private updatePawns(ticks: number): void {
    for (const pawn of this.pawns) {
      this.updatePawnMovement(pawn, ticks);
      this.updatePawnIdleBehavior(pawn, ticks);
    }
  }

  private updatePawnMovement(pawn: PawnObject, ticks: number): void {
    if (pawn.data.state !== PawnState.Moving || pawn.path.length === 0) return;

    const speed = PAWN_SPEED * ticks / 60; // tiles to move this frame
    pawn.moveProgress += speed;

    while (pawn.moveProgress >= 1 && pawn.pathIndex < pawn.path.length) {
      pawn.moveProgress -= 1;
      pawn.data.position = pawn.path[pawn.pathIndex];
      pawn.pathIndex++;
    }

    // Update sprite position
    if (pawn.pathIndex < pawn.path.length) {
      // Interpolate between current and next tile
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
      // Arrived at destination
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
      pawn.data.state = PawnState.Idle;
      eventBus.emit(GameEvents.PAWN_ARRIVED, pawn.data);
    }
  }

  private updatePawnIdleBehavior(pawn: PawnObject, _ticks: number): void {
    // When idle, pawns randomly wander nearby (simple for now)
    if (pawn.data.state !== PawnState.Idle) return;

    // 0.5% chance per tick to wander
    if (Math.random() > 0.005) return;

    const { x, y } = pawn.data.position;
    const wanderX = x + Math.floor(Math.random() * 5) - 2;
    const wanderY = y + Math.floor(Math.random() * 5) - 2;

    if (wanderX >= 0 && wanderX < MAP_WIDTH && wanderY >= 0 && wanderY < MAP_HEIGHT) {
      if (this.worldMap[wanderY][wanderX].walkable) {
        this.commandPawnMove(pawn, { x: wanderX, y: wanderY });
      }
    }
  }
}
