import Phaser from 'phaser';

export class sperm extends Phaser.Scene {
  constructor() {
    super({ key: 'sperm' });
    this.gridSize = 20;
    this.cols = 0;
    this.rows = 0;
    this.grid = [];
    this.timer = 0;
    this.stepInterval = 200;

    this.cellCount = 0;
    this.countText = null;
    this.bgOrgan = null;
    this.currentLevel = 1;
  }

  init(data) {
    this.currentLevel = (data && data.level) ? data.level : 1;
  }

  preload() {
    this.load.image('fondo_automata', `${import.meta.env.BASE_URL}assets/fondo_automata.png`);

    for (let i = 1; i <= 5; i++) {
      this.load.image(`org${i}`, `${import.meta.env.BASE_URL}assets/org${i}.png`);
    }
  }

  create() {
    const halfWidth = this.scale.width / 2;
    const height = this.scale.height;

    this.cameras.main.setViewport(halfWidth, 0, halfWidth, height);

    this.cols = Math.floor(halfWidth / this.gridSize);
    this.rows = Math.floor(height / this.gridSize);

    this.grid = this.createEmptyGrid();
    this.cellCount = 0;

    // Fondo base detrás del órgano
    this.add.rectangle(0, 0, halfWidth, height, 0x16213e)
      .setOrigin(0, 0)
      .setDepth(-20);

    // Órgano temático del nivel (org1..org5) encima del rectángulo base
    this.applyOrganBackground(this.currentLevel);

    // Fondo autómata sutil encima del órgano (si existe)
    if (this.textures.exists('fondo_automata')) {
      const bg = this.add.image(0, 0, 'fondo_automata');
      bg.setOrigin(0, 0);
      bg.setDisplaySize(halfWidth, height);
      bg.setAlpha(0.25);
      bg.setDepth(-10);
    }

    this.graphics = this.add.graphics().setDepth(1);

    this.add.text(20, 20, 'PANTALLA 2: Juego de la Vida', {
      fontSize: '18px',
      color: '#ff2e63',
      fontStyle: 'bold'
    }).setDepth(10);

    this.countText = this.add.text(20, 45, 'Células Vivas: 0', {
      fontSize: '15px',
      color: '#00fff5',
      fontStyle: 'bold'
    }).setDepth(10);

    this.game.events.off('liquid-hit-bottom');
    this.game.events.on('liquid-hit-bottom', (data) => {
      this.spawnAutomataFromLiquid(data);
    });

    this.game.events.off('sperm-level-sync');
    this.game.events.on('sperm-level-sync', ({ level }) => {
      this.currentLevel = level;
      this.applyOrganBackground(level);
    });
  }

  applyOrganBackground(levelNumber = 1) {
    const key = `org${levelNumber}`;
    console.log('[sperm] applyOrganBackground:', {
      levelNumber,
      key,
      exists: this.textures?.exists(key),
      sysActive: !!this.sys?.isActive(),
      addScene: !!this.add?.scene
    });

    if (!this || !this.sys || !this.add || !this.add.scene || !this.textures || !this.scale) {
      return;
    }

    if (!this.sys.isActive()) {
      if (this.time && !this._retryOrganBg) {
        this._retryOrganBg = true;
        this.time.delayedCall(0, () => {
          this._retryOrganBg = false;
          this.applyOrganBackground(levelNumber);
        });
      }
      return;
    }

    if (!this.textures.exists(key)) {
      return;
    }

    const halfWidth = this.scale.width / 2;
    const height = this.scale.height;

    if (!this.bgOrgan || !this.bgOrgan.scene) {
      this.bgOrgan = this.add.image(halfWidth / 2, height / 2, key);
      this.bgOrgan.setDisplaySize(halfWidth, height);
      this.bgOrgan.setAlpha(1);
      this.bgOrgan.setDepth(-5);
    } else {
      this.bgOrgan.setTexture(key);
      this.bgOrgan.setDisplaySize(halfWidth, height);
      this.bgOrgan.setPosition(halfWidth / 2, height / 2);
      this.bgOrgan.setAlpha(1);
      this.bgOrgan.setDepth(-5);
    }
    console.log('[sperm] bgOrgan:', this.bgOrgan);
  }

  createEmptyGrid() {
    return Array(this.cols).fill(null).map(() => Array(this.rows).fill(0));
  }

  spawnAutomataFromLiquid(data) {
    const halfWidth = this.scale.width / 2;

    const impactX = data.impactX !== undefined ? data.impactX : halfWidth / 2;
    const targetCol = Phaser.Math.Clamp(
      Math.floor(impactX / this.gridSize),
      1,
      this.cols - 2
    );

    const normalizedY = data.normalizedY !== undefined ? data.normalizedY : 1;
    const targetRow = Phaser.Math.Clamp(
      Math.floor(normalizedY * this.rows) - 2,
      1,
      this.rows - 3
    );

    const pattern = [
      [0, 1, 0],
      [0, 0, 1],
      [1, 1, 1]
    ];

    for (let dc = 0; dc < 3; dc++) {
      for (let dr = 0; dr < 3; dr++) {
        const c = targetCol + dc - 1;
        const r = targetRow + dr - 1;

        if (c >= 0 && c < this.cols && r >= 0 && r < this.rows) {
          if (pattern[dr][dc] === 1) {
            this.grid[c][r] = 1;
          }
        }
      }
    }

    this.updateCellCount();
  }

  countNeighbors(grid, c, r) {
    let sum = 0;
    for (let i = -1; i <= 1; i++) {
      for (let j = -1; j <= 1; j++) {
        if (i === 0 && j === 0) continue;

        const col = c + i;
        const row = r + j;

        if (col >= 0 && col < this.cols && row >= 0 && row < this.rows) {
          sum += grid[col][row];
        }
      }
    }
    return sum;
  }

  update(time, delta) {
    this.timer += delta;

    if (this.timer >= this.stepInterval) {
      this.timer = 0;
      this.stepLifeCycle();
    }

    this.drawGrid();
  }

  stepLifeCycle() {
    const nextGrid = this.createEmptyGrid();
    let currentAliveCount = 0;

    for (let c = 0; c < this.cols; c++) {
      for (let r = 0; r < this.rows; r++) {
        const state = this.grid[c][r];
        const neighbors = this.countNeighbors(this.grid, c, r);

        if (state === 0 && neighbors === 3) {
          nextGrid[c][r] = 1;
        } else if (state === 1 && (neighbors < 2 || neighbors > 3)) {
          nextGrid[c][r] = 0;
        } else {
          nextGrid[c][r] = state;
        }

        if (nextGrid[c][r] === 1) {
          currentAliveCount++;
        }
      }
    }

    this.grid = nextGrid;

    if (this.cellCount !== currentAliveCount) {
      this.cellCount = currentAliveCount;
      if (this.countText) {
        this.countText.setText(`Células Vivas: ${this.cellCount}`);
      }
    }
  }

  updateCellCount() {
    let count = 0;
    for (let c = 0; c < this.cols; c++) {
      for (let r = 0; r < this.rows; r++) {
        if (this.grid[c][r] === 1) count++;
      }
    }
    this.cellCount = count;
    if (this.countText) {
      this.countText.setText(`Células Vivas: ${this.cellCount}`);
    }
  }

  shutdown() {
    this.bgOrgan = null;
    this.countText = null;
    if (this.game && this.game.events) {
      this.game.events.off('sperm-level-sync');
      this.game.events.off('liquid-hit-bottom');
    }
  }

  drawGrid() {
    this.graphics.clear();

    const radius = this.gridSize / 2;

    for (let c = 0; c < this.cols; c++) {
      for (let r = 0; r < this.rows; r++) {
        if (this.grid[c][r] === 1) {
          this.graphics.fillStyle(0x00ff66, 1);

          const centerX = c * this.gridSize + radius;
          const centerY = r * this.gridSize + radius;

          this.graphics.fillCircle(centerX, centerY, radius - 1);
        }
      }
    }
  }
}
//green (0x00ff66,1)
//white (0xffffff)
// npm run dev