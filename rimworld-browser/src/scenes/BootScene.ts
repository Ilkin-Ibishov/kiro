import Phaser from 'phaser';
import { TILE_SIZE, TERRAIN_COLORS, RESOURCE_COLORS, PAWN_SIZE, UI_COLORS } from '../config/constants';
import { TerrainType, ResourceType } from '../config/types';

/**
 * Boot scene: generates texture atlases for terrain and entities
 * Since we're doing a simple MVP, we generate colored rectangles as sprites
 */
export class BootScene extends Phaser.Scene {
  constructor() {
    super({ key: 'BootScene' });
  }

  preload(): void {
    // Nothing to load from disk - we generate all assets procedurally
  }

  create(): void {
    this.generateTerrainTextures();
    this.generateResourceTextures();
    this.generatePawnTextures();
    this.generateUITextures();

    // Start game
    this.scene.start('GameScene');
    this.scene.start('UIScene');
  }

  private generateTerrainTextures(): void {
    // Generate a colored tile for each terrain type
    for (const [key, color] of Object.entries(TERRAIN_COLORS)) {
      const graphics = this.add.graphics();
      graphics.fillStyle(color);
      graphics.fillRect(0, 0, TILE_SIZE, TILE_SIZE);

      // Add slight variation/border for visual clarity
      graphics.lineStyle(1, this.darken(color, 0.2), 0.3);
      graphics.strokeRect(0, 0, TILE_SIZE, TILE_SIZE);

      graphics.generateTexture(`terrain_${key}`, TILE_SIZE, TILE_SIZE);
      graphics.destroy();
    }
  }

  private generateResourceTextures(): void {
    // Tree - green circle on transparent
    const treeG = this.add.graphics();
    treeG.fillStyle(RESOURCE_COLORS.tree);
    treeG.fillCircle(TILE_SIZE / 2, TILE_SIZE / 2, TILE_SIZE * 0.4);
    treeG.fillStyle(0x1a4a15);
    treeG.fillCircle(TILE_SIZE / 2 - 3, TILE_SIZE / 2 - 3, TILE_SIZE * 0.2);
    treeG.generateTexture('resource_tree', TILE_SIZE, TILE_SIZE);
    treeG.destroy();

    // Steel ore - grey angular shape
    const steelG = this.add.graphics();
    steelG.fillStyle(RESOURCE_COLORS.steel_ore);
    steelG.fillRoundedRect(4, 6, TILE_SIZE - 8, TILE_SIZE - 12, 4);
    steelG.fillStyle(0x667788);
    steelG.fillRoundedRect(8, 10, TILE_SIZE - 16, TILE_SIZE - 20, 2);
    steelG.generateTexture('resource_steel_ore', TILE_SIZE, TILE_SIZE);
    steelG.destroy();

    // Stone chunk - brown-grey rock
    const stoneG = this.add.graphics();
    stoneG.fillStyle(RESOURCE_COLORS.stone_chunk);
    stoneG.fillRoundedRect(6, 8, TILE_SIZE - 12, TILE_SIZE - 16, 6);
    stoneG.generateTexture('resource_stone_chunk', TILE_SIZE, TILE_SIZE);
    stoneG.destroy();

    // Gold ore - golden rock
    const goldG = this.add.graphics();
    goldG.fillStyle(RESOURCE_COLORS.gold_ore);
    goldG.fillRoundedRect(5, 7, TILE_SIZE - 10, TILE_SIZE - 14, 4);
    goldG.fillStyle(0xffcc00);
    goldG.fillRoundedRect(9, 11, TILE_SIZE - 18, TILE_SIZE - 22, 2);
    goldG.generateTexture('resource_gold_ore', TILE_SIZE, TILE_SIZE);
    goldG.destroy();
  }

  private generatePawnTextures(): void {
    // Pawn body - a colored circle with a direction indicator
    const colors = [0x3498db, 0xe74c3c, 0x2ecc71, 0xf39c12, 0x9b59b6];

    for (let i = 0; i < colors.length; i++) {
      const g = this.add.graphics();
      // Body circle
      g.fillStyle(colors[i]);
      g.fillCircle(PAWN_SIZE / 2, PAWN_SIZE / 2, PAWN_SIZE * 0.4);
      // Outline
      g.lineStyle(2, 0xffffff, 0.8);
      g.strokeCircle(PAWN_SIZE / 2, PAWN_SIZE / 2, PAWN_SIZE * 0.4);
      // Direction dot (south-facing by default)
      g.fillStyle(0xffffff);
      g.fillCircle(PAWN_SIZE / 2, PAWN_SIZE / 2 + 4, 3);
      g.generateTexture(`pawn_${i}`, PAWN_SIZE, PAWN_SIZE);
      g.destroy();
    }

    // Selection ring
    const selG = this.add.graphics();
    selG.lineStyle(2, UI_COLORS.selection, 1);
    selG.strokeCircle(PAWN_SIZE / 2, PAWN_SIZE / 2, PAWN_SIZE * 0.55);
    selG.generateTexture('pawn_selection', PAWN_SIZE, PAWN_SIZE);
    selG.destroy();

    // Raider pawn (red tinted)
    const raiderG = this.add.graphics();
    raiderG.fillStyle(0xcc3333);
    raiderG.fillCircle(PAWN_SIZE / 2, PAWN_SIZE / 2, PAWN_SIZE * 0.4);
    raiderG.lineStyle(2, 0xff0000, 0.8);
    raiderG.strokeCircle(PAWN_SIZE / 2, PAWN_SIZE / 2, PAWN_SIZE * 0.4);
    raiderG.generateTexture('pawn_raider', PAWN_SIZE, PAWN_SIZE);
    raiderG.destroy();
  }

  private generateUITextures(): void {
    // Simple panel background
    const panelG = this.add.graphics();
    panelG.fillStyle(UI_COLORS.panel_bg, 0.9);
    panelG.fillRoundedRect(0, 0, 100, 100, 4);
    panelG.lineStyle(1, UI_COLORS.panel_border, 0.8);
    panelG.strokeRoundedRect(0, 0, 100, 100, 4);
    panelG.generateTexture('ui_panel', 100, 100);
    panelG.destroy();

    // Button
    const btnG = this.add.graphics();
    btnG.fillStyle(0x2a2a4e, 1);
    btnG.fillRoundedRect(0, 0, 40, 30, 4);
    btnG.lineStyle(1, 0x4a4a7e, 1);
    btnG.strokeRoundedRect(0, 0, 40, 30, 4);
    btnG.generateTexture('ui_button', 40, 30);
    btnG.destroy();

    // Active button
    const btnActiveG = this.add.graphics();
    btnActiveG.fillStyle(0x4a4a8e, 1);
    btnActiveG.fillRoundedRect(0, 0, 40, 30, 4);
    btnActiveG.lineStyle(1, 0x7a7abe, 1);
    btnActiveG.strokeRoundedRect(0, 0, 40, 30, 4);
    btnActiveG.generateTexture('ui_button_active', 40, 30);
    btnActiveG.destroy();
  }

  private darken(color: number, amount: number): number {
    const r = Math.max(0, ((color >> 16) & 0xff) * (1 - amount));
    const g = Math.max(0, ((color >> 8) & 0xff) * (1 - amount));
    const b = Math.max(0, (color & 0xff) * (1 - amount));
    return (Math.floor(r) << 16) | (Math.floor(g) << 8) | Math.floor(b);
  }
}
