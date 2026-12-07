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
    this.level6SpawnEvent = null;
    this.level6FaucetVisuals = [];
    this.level6WallVisuals = [];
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

    this.incomingOrangeDrops = new Map();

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
      if (this.currentLevel === 6) {
        this.setupLevel6Cells();
      } else {
        this.clearLevel6FaucetVisuals();
        this.clearLevel6WallVisuals();
      }
    });

    this.game.events.off('orange-drop-position');
    this.game.events.on('orange-drop-position', (dropData) => {
      if (!dropData) return;
      if (this.currentLevel === 6) {
        if (this.incomingOrangeDrops) {
          this.incomingOrangeDrops.set(dropData.id, {
            normX: dropData.normX,
            normY: dropData.normY,
            lastSeen: this.time.now
          });
        }
        this.handleOrangeDropCollision(dropData);
      }
    });
    this.game.events.off('orange-drop-removed');
    this.game.events.on('orange-drop-removed', ({ id }) => {
      if (this.incomingOrangeDrops && id) {
        this.incomingOrangeDrops.delete(id);
      }
    });

    if (this.currentLevel === 6) {
      this.setupLevel6Cells();
    }
  }

  createLevel6WallVisuals() {
  this.clearLevel6WallVisuals();

  const halfWidth = this.scale.width / 2;
  const height = this.scale.height;
  const thickness = 10;

  const topY = 155;
  const leftX = 32;
  const rightX = halfWidth - 32;
  const lowerSideY = height * 0.68;

  const topWidth = Math.max(20, (rightX - leftX) + thickness);
  const sideHeight = Math.max(20, (lowerSideY + 22) - topY);
  const sideCenterY = topY + sideHeight / 2;

  const wallSpecs = [
    {
      x: (leftX + rightX) / 2,
      y: topY,
      w: topWidth,
      h: thickness
    },
    {
      x: leftX,
      y: sideCenterY,
      w: thickness,
      h: sideHeight
    },
    {
      x: rightX,
      y: sideCenterY,
      w: thickness,
      h: sideHeight
    }
  ];

  for (const spec of wallSpecs) {
    const rect = this.add.rectangle(spec.x, spec.y, spec.w, spec.h, 0x64748b, 0.85)
      .setStrokeStyle(1, 0xcbd5e1)
      .setDepth(12);
    this.level6WallVisuals.push(rect);
  }
}

clearLevel6WallVisuals() {
  if (!Array.isArray(this.level6WallVisuals)) {
    this.level6WallVisuals = [];
    return;
  }
  for (const rect of this.level6WallVisuals) {
    if (rect && rect.destroy) {
      rect.destroy();
    }
  }
  this.level6WallVisuals = [];
}

  createLevel6FaucetVisuals() {
    this.clearLevel6FaucetVisuals();

    const halfWidth = this.scale.width / 2;
    const height = this.scale.height;

    const specs = [
      { x: halfWidth * 0.28, y: 155, angle: Math.PI / 2 },
      { x: halfWidth * 0.72, y: 155, angle: Math.PI / 2 },
      { x: 32, y: height * 0.38, angle: 0 },
      { x: 32, y: height * 0.68, angle: 0 },
      { x: halfWidth - 32, y: height * 0.38, angle: 0 },
      { x: halfWidth - 32, y: height * 0.68, angle: 0 }
    ];

    for (const s of specs) {
      const box = this.add.rectangle(s.x, s.y, 34, 24, 0x475569)
        .setStrokeStyle(2, 0xfbbf24)
        .setRotation(s.angle)
        .setDepth(20);

      this.level6FaucetVisuals.push(box);
    }
  }

  clearLevel6FaucetVisuals() {
    if (!Array.isArray(this.level6FaucetVisuals)) {
      this.level6FaucetVisuals = [];
      return;
    }

    for (const box of this.level6FaucetVisuals) {
      if (box && box.destroy) {
        box.destroy();
      }
    }
    this.level6FaucetVisuals = [];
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

  setupLevel6Cells() {
    this.createLevel6FaucetVisuals();
    this.createLevel6WallVisuals();
    // 2 grupos compactos en la zona inferior para que tengan vecinos y se expandan
    this.spawnCellClusterBottom(Math.floor(this.cols * 0.25), this.rows - 3);
    this.spawnCellClusterBottom(Math.floor(this.cols * 0.65), this.rows - 3);
    this.updateCellCount();

    if (this.level6SpawnEvent) {
      this.level6SpawnEvent.remove();
    }

    this.level6SpawnEvent = this.time.addEvent({
      delay: 1100,
      callback: () => {
        if (this.currentLevel === 6) {
          const baseCol = Phaser.Math.Between(2, Math.max(2, this.cols - 5));
          const baseRow = Math.max(1, this.rows - 3);
          this.spawnCellClusterBottom(baseCol, baseRow);
          this.updateCellCount();
        }
      },
      loop: true
    });
  }

  spawnCellClusterBottom(startCol, startRow) {
    if (!this.cols || !this.rows || !this.grid) return;

    // Bloque 3x2 de células juntas para sobrevivir y expandirse en el Juego de la Vida
    const cluster = [
      [1, 1, 1],
      [1, 1, 1]
    ];

    for (let dr = 0; dr < cluster.length; dr++) {
      for (let dc = 0; dc < cluster[dr].length; dc++) {
        if (cluster[dr][dc] !== 1) continue;
        const c = Phaser.Math.Clamp(startCol + dc, 0, this.cols - 1);
        const r = Phaser.Math.Clamp(startRow + dr, 0, this.rows - 1);
        this.grid[c][r] = 1;
      }
    }
  }

  spawnBottomCells(amount = 2) {
    if (!this.cols || !this.rows || !this.grid) return;

    const minRow = Math.max(0, this.rows - 4);
    const maxRow = Math.max(0, this.rows - 1);

    let spawned = 0;
    let attempts = 0;

    while (spawned < amount && attempts < 40) {
      attempts++;
      const c = Phaser.Math.Between(1, Math.max(1, this.cols - 2));
      const r = Phaser.Math.Between(minRow, maxRow);

      if (this.grid[c][r] === 0) {
        this.grid[c][r] = 1;
        spawned++;
      }
    }

    this.updateCellCount();
  }

  ensureMinimumCellsLevel6() {
    if (this.currentLevel !== 6) return;
    if (this.cellCount <= 0) {
      const midCol = Math.max(1, Math.floor(this.cols / 2) - 1);
      const bottomRow = Math.max(1, this.rows - 3);
      this.spawnCellClusterBottom(midCol, bottomRow);
      this.updateCellCount();
    }
  }

  handleOrangeDropCollision(dropData) {
    if (!dropData || !this.grid || !this.cols || !this.rows) return;

    const col = Phaser.Math.Clamp(
      Math.floor((dropData.normX ?? 0.5) * this.cols),
      0,
      this.cols - 1
    );
    const row = Phaser.Math.Clamp(
      Math.floor((dropData.normY ?? 0.5) * this.rows),
      0,
      this.rows - 1
    );

    let hitCell = false;

    for (let dc = -1; dc <= 1 && !hitCell; dc++) {
      for (let dr = -1; dr <= 1 && !hitCell; dr++) {
        const c = col + dc;
        const r = row + dr;
        if (c >= 0 && c < this.cols && r >= 0 && r < this.rows) {
          if (this.grid[c][r] === 1) {
            this.grid[c][r] = 0;
            hitCell = true;
          }
        }
      }
    }

    if (hitCell) {
      this.updateCellCount();
      this.ensureMinimumCellsLevel6();
      this.game.events.emit('orange-drop-consumed', { id: dropData.id });
    }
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
    this.ensureMinimumCellsLevel6();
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

  clearLevel6FaucetVisuals() {
    if (!Array.isArray(this.level6FaucetVisuals)) {
      this.level6FaucetVisuals = [];
      return;
    }

    for (const box of this.level6FaucetVisuals) {
      if (box && box.destroy) {
        box.destroy();
      }
    }
    this.level6FaucetVisuals = [];
  }

  shutdown() {
    this.bgOrgan = null;
    this.countText = null;
    this.clearLevel6FaucetVisuals();
    this.clearLevel6WallVisuals();

    if (this.level6SpawnEvent) {
      this.level6SpawnEvent.remove();
      this.level6SpawnEvent = null;
    }

    if (this.game && this.game.events) {
      this.game.events.off('sperm-level-sync');
      this.game.events.off('liquid-hit-bottom');
      this.game.events.off('orange-drop-position');
      this.game.events.off('orange-drop-removed');
    }
  }

  drawGrid() {
    if (!this.graphics || !this.graphics.scene) return;
    this.graphics.clear();

    const radius = this.gridSize / 2;
    this.graphics.fillStyle(0x00ff66, 1);

    for (let c = 0; c < this.cols; c++) {
      for (let r = 0; r < this.rows; r++) {
        if (this.grid[c][r] === 1) {
          const centerX = c * this.gridSize + radius;
          const centerY = r * this.gridSize + radius;

          this.graphics.fillCircle(centerX, centerY, radius - 1);
        }
      }
    }

    if (this.currentLevel === 6 && this.incomingOrangeDrops) {
      const halfWidth = this.scale.width / 2;
      const height = this.scale.height;
      const now = this.time ? this.time.now : 0;

      this.graphics.fillStyle(0xff7a00, 1);
      for (const [id, info] of this.incomingOrangeDrops.entries()) {
        if (!info || now - info.lastSeen > 120) {
          this.incomingOrangeDrops.delete(id);
          continue;
        }
        const px = Phaser.Math.Clamp((info.normX ?? 0.5) * halfWidth, 0, halfWidth);
        const py = Phaser.Math.Clamp((info.normY ?? 0.5) * height, 0, height);
        this.graphics.fillCircle(px, py, 4);
      }
    }
  }
}
//green (0x00ff66,1)
//white (0xffffff)
// npm run dev