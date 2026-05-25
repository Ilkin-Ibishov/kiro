import Phaser from 'phaser';
import { GameClock } from '../managers/GameClock';
import { eventBus, GameEvents } from '../managers/EventBus';
import { PawnData, SkillType, Passion } from '../config/types';
import { UI_COLORS } from '../config/constants';

/**
 * UI Scene - renders on top of the game scene
 * Handles HUD elements: time display, speed controls, resource bar, pawn info panel
 */
export class UIScene extends Phaser.Scene {
  private timeText!: Phaser.GameObjects.Text;
  private speedText!: Phaser.GameObjects.Text;
  private speedButtons: Phaser.GameObjects.Container[] = [];
  private pawnPanel!: Phaser.GameObjects.Container;
  private pawnNameText!: Phaser.GameObjects.Text;
  private pawnTraitsText!: Phaser.GameObjects.Text;
  private pawnSkillsText!: Phaser.GameObjects.Text;
  private pawnNeedsText!: Phaser.GameObjects.Text;
  private pawnStateText!: Phaser.GameObjects.Text;
  private controlsText!: Phaser.GameObjects.Text;

  private gameClock: GameClock | null = null;
  private currentSpeedIndex: number = 1;

  constructor() {
    super({ key: 'UIScene' });
  }

  create(): void {
    // Top bar background
    const topBar = this.add.rectangle(
      this.cameras.main.width / 2, 20,
      this.cameras.main.width, 40,
      UI_COLORS.panel_bg, 0.85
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

    // Controls help (bottom left)
    this.controlsText = this.add.text(10, this.cameras.main.height - 80, 
      'Controls:\nWASD/Arrows - Pan Camera\nScroll - Zoom\nLeft Click - Select Pawn\nRight Click - Move Selected Pawn\nSpace - Pause | 1/2/3 - Speed', {
      fontSize: '11px',
      color: UI_COLORS.text_secondary,
      fontFamily: 'monospace',
      lineSpacing: 4,
    });
    this.controlsText.setAlpha(0.7);

    // Pawn info panel (right side, hidden by default)
    this.createPawnPanel();

    // Listen for events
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

    // Handle resize
    this.scale.on('resize', (gameSize: Phaser.Structs.Size) => {
      this.repositionUI(gameSize.width, gameSize.height);
    });
  }

  update(): void {
    // Get game clock from registry
    if (!this.gameClock) {
      this.gameClock = this.registry.get('gameClock') as GameClock;
    }

    if (this.gameClock) {
      this.timeText.setText(this.gameClock.getTimeString());
    }

    // Update pawn panel if a pawn is selected
    const selectedPawn = this.registry.get('selectedPawn');
    if (selectedPawn) {
      this.updatePawnPanel(selectedPawn.data);
    }
  }

  private createSpeedControls(): void {
    const startX = this.cameras.main.width / 2 - 80;
    const y = 12;
    const labels = ['⏸', '▶', '▶▶', '▶▶▶'];

    this.speedText = this.add.text(startX - 50, y, 'Speed:', {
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
      btn.setData('index', i);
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
      const btn = this.speedButtons[i];
      const bg = btn.getData('bg') as Phaser.GameObjects.Rectangle;
      if (i === this.currentSpeedIndex) {
        bg.setFillStyle(0x4a4a8e);
      } else {
        bg.setFillStyle(0x2a2a4e);
      }
    }
  }

  private createPawnPanel(): void {
    const panelWidth = 260;
    const panelHeight = 400;
    const x = this.cameras.main.width - panelWidth - 10;
    const y = 50;

    this.pawnPanel = this.add.container(x, y);
    this.pawnPanel.setVisible(false);

    // Background
    const bg = this.add.rectangle(
      panelWidth / 2, panelHeight / 2,
      panelWidth, panelHeight,
      UI_COLORS.panel_bg, 0.92
    );
    bg.setStrokeStyle(1, UI_COLORS.panel_border);
    this.pawnPanel.add(bg);

    // Title / Name
    this.pawnNameText = this.add.text(10, 10, '', {
      fontSize: '16px',
      color: '#ffffff',
      fontFamily: 'monospace',
      fontStyle: 'bold',
    });
    this.pawnPanel.add(this.pawnNameText);

    // State
    this.pawnStateText = this.add.text(10, 35, '', {
      fontSize: '11px',
      color: '#88ccff',
      fontFamily: 'monospace',
    });
    this.pawnPanel.add(this.pawnStateText);

    // Traits
    this.pawnTraitsText = this.add.text(10, 55, '', {
      fontSize: '11px',
      color: '#ccccee',
      fontFamily: 'monospace',
      wordWrap: { width: panelWidth - 20 },
      lineSpacing: 2,
    });
    this.pawnPanel.add(this.pawnTraitsText);

    // Skills
    this.pawnSkillsText = this.add.text(10, 120, '', {
      fontSize: '11px',
      color: '#aaddaa',
      fontFamily: 'monospace',
      lineSpacing: 2,
    });
    this.pawnPanel.add(this.pawnSkillsText);

    // Needs
    this.pawnNeedsText = this.add.text(10, 270, '', {
      fontSize: '12px',
      color: '#ffcc88',
      fontFamily: 'monospace',
      lineSpacing: 4,
    });
    this.pawnPanel.add(this.pawnNeedsText);
  }

  private showPawnPanel(data: PawnData): void {
    this.pawnPanel.setVisible(true);
    this.updatePawnPanel(data);
  }

  private hidePawnPanel(): void {
    this.pawnPanel.setVisible(false);
  }

  private updatePawnPanel(data: PawnData): void {
    // Name
    this.pawnNameText.setText(`${data.name} "${data.nickname}"`);

    // State
    this.pawnStateText.setText(`State: ${data.state} | Age: ${data.age}`);

    // Traits
    const traitStr = data.traits.map(t => `• ${t.label}`).join('\n');
    this.pawnTraitsText.setText(`Traits:\n${traitStr}`);

    // Skills
    const skillStr = data.skills.map(s => {
      const passionIcon = s.passion === Passion.Major ? '🔥🔥' : s.passion === Passion.Minor ? '🔥' : '  ';
      const bar = '█'.repeat(Math.min(s.level, 15)) + '░'.repeat(Math.max(0, 15 - s.level));
      return `${passionIcon} ${s.type.padEnd(13)} ${s.level.toString().padStart(2)} ${bar}`;
    }).join('\n');
    this.pawnSkillsText.setText(`Skills:\n${skillStr}`);

    // Needs
    const needsStr = [
      `Hunger:     ${this.needBar(data.needs.hunger)}  ${Math.floor(data.needs.hunger)}%`,
      `Rest:       ${this.needBar(data.needs.rest)}  ${Math.floor(data.needs.rest)}%`,
      `Recreation: ${this.needBar(data.needs.recreation)}  ${Math.floor(data.needs.recreation)}%`,
      `Mood:       ${this.needBar(data.needs.mood)}  ${Math.floor(data.needs.mood)}%`,
    ].join('\n');
    this.pawnNeedsText.setText(`Needs:\n${needsStr}`);
  }

  private needBar(value: number): string {
    const filled = Math.floor(value / 10);
    return '█'.repeat(filled) + '░'.repeat(10 - filled);
  }

  private repositionUI(width: number, height: number): void {
    // Reposition pawn panel
    if (this.pawnPanel) {
      this.pawnPanel.setPosition(width - 270, 50);
    }
    if (this.controlsText) {
      this.controlsText.setPosition(10, height - 80);
    }
  }
}
