import Phaser from 'phaser';
import { GameClock } from '../managers/GameClock';
import { eventBus, GameEvents } from '../managers/EventBus';
import { PawnData, Passion, PawnState } from '../config/types';
import { UI_COLORS } from '../config/constants';
import { ColonyResources } from '../systems/WorkSystem';
import { BUILDING_LIST, BuildingDef } from '../config/buildings.data';

/**
 * UI Scene - renders HUD overlay on top of GameScene
 */
export class UIScene extends Phaser.Scene {
  private timeText!: Phaser.GameObjects.Text;
  private speedButtons: Phaser.GameObjects.Container[] = [];
  private resourceText!: Phaser.GameObjects.Text;

  // Pawn panel
  private pawnPanel!: Phaser.GameObjects.Container;
  private pawnNameText!: Phaser.GameObjects.Text;
  private pawnTraitsText!: Phaser.GameObjects.Text;
  private pawnSkillsText!: Phaser.GameObjects.Text;
  private pawnNeedsText!: Phaser.GameObjects.Text;
  private pawnStateText!: Phaser.GameObjects.Text;
  private pawnThoughtsText!: Phaser.GameObjects.Text;
  private controlsText!: Phaser.GameObjects.Text;

  private gameClock: GameClock | null = null;
  private currentSpeedIndex: number = 1;

  constructor() {
    super({ key: 'UIScene' });
  }

  create(): void {
    // Top bar
    const topBar = this.add.rectangle(
      this.cameras.main.width / 2, 20,
      this.cameras.main.width, 40,
      UI_COLORS.panel_bg, 0.88
    );
    topBar.setScrollFactor(0);

    // Time display
    this.timeText = this.add.text(10, 8, 'Loading...', {
      fontSize: '14px',
      color: UI_COLORS.text_primary,
      fontFamily: 'monospace',
    });

    // Speed controls
    this.createSpeedControls();

    // Resource display (top right)
    this.resourceText = this.add.text(this.cameras.main.width - 10, 8, '', {
      fontSize: '12px',
      color: '#ffdd88',
      fontFamily: 'monospace',
      align: 'right',
    });
    this.resourceText.setOrigin(1, 0);

    // Controls help
    this.controlsText = this.add.text(10, this.cameras.main.height - 65,
      'WASD: Pan | Scroll: Zoom | Click: Select | Space: Pause | 1/2/3: Speed | B: Build Menu | ESC: Cancel', {
        fontSize: '10px',
        color: UI_COLORS.text_secondary,
        fontFamily: 'monospace',
      });
    this.controlsText.setAlpha(0.6);

    // Build menu
    this.createBuildMenu();

    // Pawn info panel
    this.createPawnPanel();

    // Events
    eventBus.on(GameEvents.PAWN_SELECTED, (pawnData: PawnData) => {
      this.showPawnPanel(pawnData);
    });
    eventBus.on(GameEvents.PAWN_DESELECTED, () => {
      this.hidePawnPanel();
    });
    eventBus.on(GameEvents.SPEED_CHANGED, (index: number) => {
      this.currentSpeedIndex = index;
      this.updateSpeedButtons();
    });

    this.scale.on('resize', (gameSize: Phaser.Structs.Size) => {
      this.repositionUI(gameSize.width, gameSize.height);
    });
  }

  update(): void {
    if (!this.gameClock) {
      this.gameClock = this.registry.get('gameClock') as GameClock;
    }

    if (this.gameClock) {
      this.timeText.setText(this.gameClock.getTimeString());
    }

    // Update resources
    const workSystem = this.registry.get('workSystem');
    if (workSystem) {
      const res = workSystem.getResources() as ColonyResources;
      this.resourceText.setText(
        `Wood:${res.wood} Steel:${res.steel} Stone:${res.stone} Food:${res.rawFood} Meals:${res.meals} Gold:${res.gold}`
      );
    }

    // Update pawn panel
    const selectedPawn = this.registry.get('selectedPawn');
    if (selectedPawn) {
      this.updatePawnPanel(selectedPawn.data);
    }
  }

  private createSpeedControls(): void {
    const startX = this.cameras.main.width / 2 - 80;
    const y = 12;
    const labels = ['||', '>', '>>', '>>>'];

    const speedLabel = this.add.text(startX - 55, y, 'Speed:', {
      fontSize: '12px',
      color: UI_COLORS.text_primary,
      fontFamily: 'monospace',
    });

    for (let i = 0; i < labels.length; i++) {
      const btn = this.add.container(startX + i * 45, y);
      const bg = this.add.rectangle(0, 0, 38, 22,
        i === this.currentSpeedIndex ? 0x4a4a8e : 0x2a2a4e
      );
      bg.setStrokeStyle(1, 0x6a6a9e);
      bg.setInteractive({ useHandCursor: true });

      const label = this.add.text(0, 0, labels[i], {
        fontSize: '11px',
        color: '#ffffff',
        fontFamily: 'monospace',
      });
      label.setOrigin(0.5, 0.5);

      btn.add([bg, label]);
      btn.setData('bg', bg);

      bg.on('pointerdown', () => {
        this.currentSpeedIndex = i;
        eventBus.emit(GameEvents.SPEED_CHANGED, i);
        this.updateSpeedButtons();
      });

      this.speedButtons.push(btn);
    }
  }

  private updateSpeedButtons(): void {
    for (let i = 0; i < this.speedButtons.length; i++) {
      const bg = this.speedButtons[i].getData('bg') as Phaser.GameObjects.Rectangle;
      bg.setFillStyle(i === this.currentSpeedIndex ? 0x4a4a8e : 0x2a2a4e);
    }
  }

  private createPawnPanel(): void {
    const pw = 280;
    const ph = 450;
    const x = this.cameras.main.width - pw - 10;
    const y = 50;

    this.pawnPanel = this.add.container(x, y);
    this.pawnPanel.setVisible(false);

    const bg = this.add.rectangle(pw / 2, ph / 2, pw, ph, UI_COLORS.panel_bg, 0.93);
    bg.setStrokeStyle(1, UI_COLORS.panel_border);
    this.pawnPanel.add(bg);

    this.pawnNameText = this.add.text(10, 10, '', {
      fontSize: '15px', color: '#ffffff', fontFamily: 'monospace', fontStyle: 'bold',
    });
    this.pawnPanel.add(this.pawnNameText);

    this.pawnStateText = this.add.text(10, 32, '', {
      fontSize: '11px', color: '#88ccff', fontFamily: 'monospace',
    });
    this.pawnPanel.add(this.pawnStateText);

    this.pawnTraitsText = this.add.text(10, 52, '', {
      fontSize: '10px', color: '#ccccee', fontFamily: 'monospace',
      wordWrap: { width: pw - 20 }, lineSpacing: 2,
    });
    this.pawnPanel.add(this.pawnTraitsText);

    this.pawnSkillsText = this.add.text(10, 105, '', {
      fontSize: '10px', color: '#aaddaa', fontFamily: 'monospace', lineSpacing: 1,
    });
    this.pawnPanel.add(this.pawnSkillsText);

    this.pawnNeedsText = this.add.text(10, 260, '', {
      fontSize: '11px', color: '#ffcc88', fontFamily: 'monospace', lineSpacing: 3,
    });
    this.pawnPanel.add(this.pawnNeedsText);

    this.pawnThoughtsText = this.add.text(10, 350, '', {
      fontSize: '10px', color: '#ddaaff', fontFamily: 'monospace',
      wordWrap: { width: pw - 20 }, lineSpacing: 2,
    });
    this.pawnPanel.add(this.pawnThoughtsText);
  }

  private showPawnPanel(data: PawnData): void {
    this.pawnPanel.setVisible(true);
    this.updatePawnPanel(data);
  }

  private hidePawnPanel(): void {
    this.pawnPanel.setVisible(false);
  }

  private updatePawnPanel(data: PawnData): void {
    this.pawnNameText.setText(`${data.name} "${data.nickname}"`);

    const stateLabel = this.getStateLabel(data.state);
    this.pawnStateText.setText(`${stateLabel} | Age: ${data.age} | Pos: ${data.position.x},${data.position.y}`);

    const traitStr = data.traits.map(t => `[${t.label}]`).join(' ');
    this.pawnTraitsText.setText(`Traits: ${traitStr}`);

    const skillStr = data.skills.map(s => {
      const pi = s.passion === Passion.Major ? '**' : s.passion === Passion.Minor ? '* ' : '  ';
      const bar = '#'.repeat(Math.min(s.level, 15)) + '-'.repeat(Math.max(0, 15 - s.level));
      return `${pi}${s.type.padEnd(13)} ${s.level.toString().padStart(2)} [${bar}]`;
    }).join('\n');
    this.pawnSkillsText.setText(`Skills:\n${skillStr}`);

    const nb = (v: number) => {
      const filled = Math.floor(v / 10);
      return '|'.repeat(filled) + '.'.repeat(10 - filled);
    };
    const needsStr = [
      `Hunger:  [${nb(data.needs.hunger)}] ${Math.floor(data.needs.hunger)}%`,
      `Rest:    [${nb(data.needs.rest)}] ${Math.floor(data.needs.rest)}%`,
      `Joy:     [${nb(data.needs.recreation)}] ${Math.floor(data.needs.recreation)}%`,
      `Mood:    [${nb(data.needs.mood)}] ${Math.floor(data.needs.mood)}%`,
    ].join('\n');
    this.pawnNeedsText.setText(needsStr);

    // Thoughts
    if (data.thoughts.length > 0) {
      const tStr = data.thoughts.slice(0, 6).map(t => {
        const sign = t.moodEffect >= 0 ? '+' : '';
        return `  ${sign}${t.moodEffect} ${t.label}`;
      }).join('\n');
      this.pawnThoughtsText.setText(`Thoughts:\n${tStr}`);
    } else {
      this.pawnThoughtsText.setText('Thoughts: (none)');
    }
  }

  private getStateLabel(state: PawnState): string {
    const labels: Record<PawnState, string> = {
      [PawnState.Idle]: 'Idle',
      [PawnState.Moving]: 'Moving',
      [PawnState.Working]: 'Working',
      [PawnState.Sleeping]: 'Sleeping',
      [PawnState.Eating]: 'Eating',
      [PawnState.Recreation]: 'Relaxing',
      [PawnState.MentalBreak]: 'MENTAL BREAK',
      [PawnState.Drafted]: 'Drafted',
      [PawnState.Fleeing]: 'Fleeing',
      [PawnState.Downed]: 'DOWNED',
    };
    return labels[state] || state;
  }

  private buildMenuPanel!: Phaser.GameObjects.Container;
  private buildMenuVisible: boolean = false;

  private createBuildMenu(): void {
    const w = this.cameras.main.width;
    const h = this.cameras.main.height;
    const panelHeight = 100;
    const panelY = h - panelHeight - 20;

    this.buildMenuPanel = this.add.container(10, panelY);
    this.buildMenuPanel.setVisible(false);

    // Background
    const bg = this.add.rectangle(w / 2 - 10, panelHeight / 2, w - 20, panelHeight, UI_COLORS.panel_bg, 0.92);
    bg.setStrokeStyle(1, UI_COLORS.panel_border);
    this.buildMenuPanel.add(bg);

    // Title
    const title = this.add.text(10, 5, 'BUILD MENU (click to place, ESC to cancel)', {
      fontSize: '11px', color: '#ffffff', fontFamily: 'monospace',
    });
    this.buildMenuPanel.add(title);

    // Building buttons
    let bx = 10;
    for (const def of BUILDING_LIST) {
      const btn = this.add.container(bx, 30);
      const btnBg = this.add.rectangle(30, 25, 60, 50, 0x2a2a4e);
      btnBg.setStrokeStyle(1, 0x5a5a8e);
      btnBg.setInteractive({ useHandCursor: true });

      const label = this.add.text(30, 10, def.label.slice(0, 6), {
        fontSize: '9px', color: '#ffffff', fontFamily: 'monospace',
      });
      label.setOrigin(0.5, 0);

      const cost = this.add.text(30, 38, this.getCostStr(def), {
        fontSize: '8px', color: '#aaaaaa', fontFamily: 'monospace',
      });
      cost.setOrigin(0.5, 0);

      btn.add([btnBg, label, cost]);
      this.buildMenuPanel.add(btn);

      btnBg.on('pointerdown', () => {
        eventBus.emit(GameEvents.BUILD_SELECTED, def.id);
      });

      bx += 68;
    }

    // Toggle build menu with B key
    this.input.keyboard!.on('keydown-B', () => {
      this.buildMenuVisible = !this.buildMenuVisible;
      this.buildMenuPanel.setVisible(this.buildMenuVisible);
    });

    // Cancel build mode with ESC
    this.input.keyboard!.on('keydown-ESC', () => {
      this.buildMenuVisible = false;
      this.buildMenuPanel.setVisible(false);
      eventBus.emit(GameEvents.BUILD_SELECTED, null);
    });
  }

  private getCostStr(def: BuildingDef): string {
    const parts: string[] = [];
    if (def.cost.wood) parts.push(`W${def.cost.wood}`);
    if (def.cost.steel) parts.push(`S${def.cost.steel}`);
    if (def.cost.stone) parts.push(`St${def.cost.stone}`);
    return parts.join(' ');
  }

  private repositionUI(width: number, height: number): void {
    if (this.pawnPanel) this.pawnPanel.setPosition(width - 290, 50);
    if (this.controlsText) this.controlsText.setPosition(10, height - 65);
    if (this.resourceText) this.resourceText.setPosition(width - 10, 8);
  }
}
