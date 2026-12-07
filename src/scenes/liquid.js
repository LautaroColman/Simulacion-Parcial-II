import Phaser from 'phaser';

export class liquid extends Phaser.Scene {
  constructor() {
    super({ key: 'liquid' });
    this.currentLevel = 1;
    this.boxes = [];
    this.jars = [];
    this.activeDraggedJar = null;
    this.platforms = [];
    this.droplets = [];
    this.levelObjects = [];
    this.timer = null;
    this.emitterSprite = null;
    this.levelText = null;
    this.infoContainer = null;
    this.keyG = null;
  }

  init(data) {
    if (data && data.level) {
      this.currentLevel = data.level;
    }
  }

  preload() {
    this.load.image('aguja', `${import.meta.env.BASE_URL}assets/aguja.png`);
    this.load.image('rampa', `${import.meta.env.BASE_URL}assets/rampa.png`);

    for (let i = 1; i <= 5; i++) {
      this.load.image(`orgi${i}`, `${import.meta.env.BASE_URL}assets/orgi${i}.png`);
      const labExtension = i >= 4 ? 'jpg' : 'png';
      this.load.image(`lab${i}`, `${import.meta.env.BASE_URL}assets/lab${i}.${labExtension}`);
    }
  }

  create() {
    
    const width = this.scale.width / 2;
    const height = this.scale.height;

    this.cameras.main.setViewport(0, 0, width, height);
    this.matter.world.setBounds(0, 0, width, height, 40, true, true, false, true);

    // Textura de la micro-gota (verde neón)
    if (!this.textures.exists('micro_drop')) {
      const graphics = this.add.graphics();
      graphics.fillStyle(0x00ff66, 1); //white (0xffffff) || green (0x00ff66,1)
      graphics.fillCircle(2, 2, 2);
      graphics.generateTexture('micro_drop', 4, 4);
      graphics.destroy();
    }

    // Textura circular para las esferas obstáculo
    if (!this.textures.exists('sphere_obstacle')) {
      const sGraphics = this.add.graphics();
      sGraphics.fillStyle(0xf59e0b, 1);
      sGraphics.fillCircle(24, 24, 24);
      sGraphics.lineStyle(2, 0xfef3c7, 0.9);
      sGraphics.strokeCircle(24, 24, 23);
      sGraphics.generateTexture('sphere_obstacle', 48, 48);
      sGraphics.destroy();
    }

    this.levelText = null;
    this.infoContainer = null;
    this.keyG = null;
    this.bgLab = null;

    // Fondo y título principal
    this.add.rectangle(0, 0, width, height, 0x0a0f1a)
      .setOrigin(0, 0)
      .setDepth(-20);
    this.add.text(20, 20, 'PANTALLA 1: Emisor de Líquido (Matter.js)', {
      fontSize: '18px',
      color: '#00adb5',
      fontFamily: 'Courier New'
    });

    this.levelText = this.add.text(20, 44, '', {
      fontSize: '14px',
      color: '#00ff66',
      fontFamily: 'Courier New',
      fontStyle: 'bold'
    });

    const textStyle = {
      fontSize: '12px',
      color: '#cb804a',
      fontFamily: 'Courier New'
    };

    const t1 = this.add.text(20, 66, 'Teclas [1] [2] [3] [4] [5]: Nivel | Arrastra los objetos en pantalla', textStyle);
    const t2 = this.add.text(20, 84, 'Lleva el líquido al agujero para sumarlo (50 células para ganar)', textStyle);
    const t3 = this.add.text(20, 102, 'Presiona R para reiniciar | H para ocultar info', textStyle);
    const t4 = this.add.text(20, 120, 'Presiona R para reiniciar | M para menú | H para ocultar info', textStyle);

    this.infoContainer = this.add.container(0, 0, [t1, t2, t3]);

    this.input.keyboard.removeAllListeners();
    this.input.removeAllListeners();

    this.keyG = this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.G);

    this.input.keyboard.on('keydown-H', () => {
      this.infoContainer.visible = !this.infoContainer.visible;
    });

    this.input.keyboard.on('keydown-ONE', () => {
      this.setLevel(1);
    });

    this.input.keyboard.on('keydown-TWO', () => {
      this.setLevel(2);
    });

    this.input.keyboard.on('keydown-THREE', () => {
      this.setLevel(3);
    });

    this.input.keyboard.on('keydown-FOUR', () => {
      this.setLevel(4);
    });

    this.input.keyboard.on('keydown-FIVE', () => {
      this.setLevel(5);
    });

    // Permite agarrar y arrastrar cuerpos dinámicos de Matter con el mouse
    this.matter.add.mouseSpring({
      length: 1,
      stiffness: 0.15,
      damping: 0.1
    });

    // Detectar cuándo se pulsa o suelta el mouse sobre alguna jarra
    this.input.on('pointerdown', (pointer) => {
      if (this.currentLevel === 6 && this.tryToggleFaucetAt(pointer.x, pointer.y)) {
        return;
      }
      this.activeDraggedJar = this.findJarAtPoint(pointer.x, pointer.y);
    });

    this.input.on('pointerup', () => {
      this.activeDraggedJar = null;
    });

    // --- JERINGA EMISORA ---
    const margin = 45;
    this.emitterSprite = this.add.sprite(margin, 125, 'aguja');
    this.emitterSprite.setOrigin(0.5, 0);
    this.emitterSprite.setDisplaySize(40, 80);

    this.droplets = [];
    this.timer = this.time.addEvent({
      delay: 45,
      callback: () => this.spawnMicroDropletFromNeedle(),
      loop: true
    });

    // Construir el nivel inicial
    this.buildLevel(this.currentLevel);
    if (!this.textures.exists('orange_drop')) {
      const oGraphics = this.add.graphics();
      oGraphics.fillStyle(0xff7a00, 1);
      oGraphics.fillCircle(4, 4, 4);
      oGraphics.generateTexture('orange_drop', 8, 8);
      oGraphics.destroy();
    }

    this.game.events.off('orange-drop-consumed');
  this.game.events.on('orange-drop-consumed', ({ id }) => {
  if (!Array.isArray(this.orangeDrops)) return;
  const idx = this.orangeDrops.findIndex((d) => d.id === id);
  if (idx !== -1) {
    if (this.orangeDrops[idx].sprite && this.orangeDrops[idx].sprite.destroy) {
      this.orangeDrops[idx].sprite.destroy();
    }
    this.orangeDrops.splice(idx, 1);
  }
});
  }

  updateOrganIconForLevel(levelNumber) {
    const key = `orgi${levelNumber}`;
    const exists = !!this.textures?.exists(key);

    if (!this || !this.add || !this.add.scene || !this.textures || !this.scale || !exists) {
      return;
    }

    const width = this.scale.width / 2;
    const height = this.scale.height;

    // Coordenadas inferiores por nivel (ajustables según el hueco/salida de cada nivel)
    const iconPositions = {
      1: { x: width * 0.50, y: height * 0.92 },
      2: { x: width * 0.55, y: height * 0.92 },
      3: { x: width * 0.855, y: height * 0.92 },
      4: { x: width * 0.48, y: height * 0.93 },
      5: { x: width * 0.278, y: height * 0.93 }
    };

    const pos = iconPositions[levelNumber] || { x: width * 0.5, y: height * 0.92 };

    if (!this.organIconSprite || !this.organIconSprite.scene) {
      this.organIconSprite = this.add.image(pos.x, pos.y, key);
      this.organIconSprite.setOrigin(0.5, 0.5);
    } else {
      this.organIconSprite.setTexture(key);
      this.organIconSprite.setPosition(pos.x, pos.y);
    }

    this.organIconSprite.setDisplaySize(54, 54);
    this.organIconSprite.setAlpha(1);
    this.organIconSprite.setVisible(true);
    this.organIconSprite.setDepth(50);
  }

  findJarAtPoint(x, y) {
    const MatterLib = Phaser.Physics.Matter.Matter;
    for (const jar of this.jars) {
      if (!jar.body) continue;
      if (MatterLib.Bounds.contains(jar.body.bounds, { x, y })) {
        const hitPart = MatterLib.Query.point(jar.body.parts, { x, y });
        if (hitPart.length > 0) {
          return jar;
        }
      }
    }
    return null;
  }

  configureEmitterForLevel(levelNumber) {
    const width = this.scale.width / 2;

    if (levelNumber === 1) {
      // Aguja estática en el centro
      this.emitterSprite.x = width * 0.5;
    } else if (levelNumber === 2) {
      // Aguja estática un poco a la izquierda
      this.emitterSprite.x = width * 0.36;
    } else if (levelNumber === 3) {
      // Aguja estática casi al extremo izquierdo
      this.emitterSprite.x = width * 0.14;
    } else if (levelNumber === 4) {
      // Aguja estática un poco a la derecha del centro
      this.emitterSprite.x = width * 0.62;
    } else if (levelNumber === 5) {
      // Aguja fija cerca del borde derecho
      this.emitterSprite.x = width * 0.84;
    }
    this.updateOrganIconForLevel(levelNumber)
  }

  setLevel(levelNumber) {
    if (this.currentLevel === levelNumber && this.platforms.length > 0) return;
    this.currentLevel = levelNumber;
    this.buildLevel(levelNumber);
    this.game.events.emit('level-changed', { level: levelNumber });
  }

  clearLevelObjects() {
    this.activeDraggedJar = null;

    for (const drop of this.droplets) {
      if (drop && drop.destroy) drop.destroy();
    }
    this.droplets = [];

    for (const box of this.boxes) {
      if (box && box.destroy) box.destroy();
    }
    this.boxes = [];

    for (const jar of this.jars) {
      if (jar.body) {
        this.matter.world.remove(jar.body);
      }
      if (jar.container && jar.container.destroy) {
        jar.container.destroy();
      }
    }
    this.jars = [];

    for (const item of this.levelObjects) {
      if (item.body) {
        this.matter.world.remove(item.body);
      }
      if (item.visual && item.visual.destroy) {
        item.visual.destroy();
      }
    }
    this.levelObjects = [];
    this.platforms = [];
    if (this.faucets) {
      for (const faucet of this.faucets) {
        if (faucet.rect && faucet.rect.destroy) faucet.rect.destroy();
        if (faucet.statusText && faucet.statusText.destroy) faucet.statusText.destroy();
      }
      this.faucets = [];
    }

    if (this.orangeDrops) {
      for (const oDrop of this.orangeDrops) {
        if (oDrop.sprite && oDrop.sprite.destroy) oDrop.sprite.destroy();
      }
      this.orangeDrops = [];
    }
    this.clearLevel6Walls();
  }

  applyLabBackground(levelNumber = 1) {
    const key = `lab${levelNumber}`;
    if (!this || !this.add || !this.add.scene || !this.textures || !this.scale) {
      return;
    }
    if (!this.textures.exists(key)) {
      return;
    }

    const width = this.scale.width / 2;
    const height = this.scale.height;

    if (!this.bgLab || !this.bgLab.scene) {
      this.bgLab = this.add.image(width / 2, height / 2, key);
      this.bgLab.setDisplaySize(width, height);
      this.bgLab.setAlpha(0.35);
      this.bgLab.setVisible(true);
      this.bgLab.setDepth(-10);
    } else {
      this.bgLab.setTexture(key);
      this.bgLab.setDisplaySize(width, height);
      this.bgLab.setPosition(width / 2, height / 2);
      this.bgLab.setAlpha(0.35);
      this.bgLab.setVisible(true);
      this.bgLab.setDepth(-10);
    }
  }

  createTerrainPiece(x, y, w, h) {
    const body = this.matter.add.rectangle(x, y, w, h, {
      isStatic: true,
      friction: 0.6,
      restitution: 0.1
    });

    const visual = this.add.rectangle(x, y, w, h, 0x334155);
    visual.setStrokeStyle(2, 0x94a3b8);

    this.platforms.push(visual);
    this.levelObjects.push({ body, visual });
    return visual;
  }

    createBoxAboveFloor(x, floorTopY, boxWidth, boxHeight, density = 0.25) {
    const centerY = floorTopY - boxHeight / 2 - 2;

    const box = this.matter.add.sprite(x, centerY, 'rampa', null, {
      density,
      friction: 0.95,
      frictionStatic: 1.0,
      frictionAir: 0.15,
      restitution: 0
    });

    box.setDisplaySize(boxWidth, boxHeight);

    // Opcional: si quieres que casi no rote por el choque de las gotas,
    // puedes frenar su giro residual o subir su inercia
    if (box.body) {
      box.body.inertia = box.body.inertia * 10;
      box.body.inverseInertia = 1 / box.body.inertia;
    }

    this.boxes.push(box);
    return box;
  }

  createStairSegment(x, y, w, h, angle = 0) {
    const body = this.matter.add.rectangle(x, y, w, h, {
      isStatic: true,
      angle,
      friction: 0.01,
      restitution: 0.1
    });

    const visual = this.add.rectangle(x, y, w, h, 0x475569);
    visual.setStrokeStyle(1, 0x94a3b8);
    visual.setRotation(angle);

    this.platforms.push(visual);
    this.levelObjects.push({ body, visual });
    return visual;
  }

  createSphereAt(x, y, radius = 20) {
    const sphere = this.matter.add.sprite(x, y, 'sphere_obstacle', null, {
      circle: { radius },
      density: 0.004,
      friction: 0.06,
      frictionAir: 0.015,
      restitution: 0.35
    });

    sphere.setDisplaySize(radius * 2, radius * 2);
    this.boxes.push(sphere);
    return sphere;
  }

  createJarAboveFloor(x, floorTopY, outerWidth, jarHeight, wallThickness) {
    const MatterLib = Phaser.Physics.Matter.Matter;
    const centerY = floorTopY - jarHeight / 2 - 2;

    const leftPart = MatterLib.Bodies.rectangle(
      x - outerWidth / 2 + wallThickness / 2,
      centerY,
      wallThickness,
      jarHeight
    );

    const rightPart = MatterLib.Bodies.rectangle(
      x + outerWidth / 2 - wallThickness / 2,
      centerY,
      wallThickness,
      jarHeight
    );

    const bottomPart = MatterLib.Bodies.rectangle(
      x,
      centerY + jarHeight / 2 - wallThickness / 2,
      outerWidth,
      wallThickness
    );

    const compoundBody = MatterLib.Body.create({
      parts: [leftPart, rightPart, bottomPart],
      density: 0.005,
      friction: 0.5,
      frictionAir: 0.02,
      restitution: 0.15
    });

    this.matter.world.add(compoundBody);

    const offsetX = compoundBody.position.x - x;
    const offsetY = compoundBody.position.y - centerY;

    const leftRect = this.add.rectangle(
      -outerWidth / 2 + wallThickness / 2 - offsetX,
      -offsetY,
      wallThickness,
      jarHeight,
      0x38bdf8
    ).setStrokeStyle(2, 0xe0f2fe);

    const rightRect = this.add.rectangle(
      outerWidth / 2 - wallThickness / 2 - offsetX,
      -offsetY,
      wallThickness,
      jarHeight,
      0x38bdf8
    ).setStrokeStyle(2, 0xe0f2fe);

    const bottomRect = this.add.rectangle(
      -offsetX,
      jarHeight / 2 - wallThickness / 2 - offsetY,
      outerWidth,
      wallThickness,
      0x0284c7
    ).setStrokeStyle(2, 0xe0f2fe);

    const container = this.add.container(compoundBody.position.x, compoundBody.position.y, [
      leftRect,
      rightRect,
      bottomRect
    ]);
    container.setRotation(compoundBody.angle);

    this.jars.push({ body: compoundBody, container });
    return compoundBody;
  }

  buildLevel(levelNumber) {
    this.clearLevelObjects();
    const isLevel6 = levelNumber === 6;
    if (this.emitterSprite) {
      this.emitterSprite.setVisible(!isLevel6);
    }
    this.applyLabBackground(levelNumber);
    this.configureEmitterForLevel(levelNumber);

    const width = this.scale.width / 2;
    const height = this.scale.height;

    if (this.levelText) {
      if (levelNumber === 1) {
        this.levelText.setText('NIVEL 1: 3 pisos con hueco central y cajas anchas');
      } else if (levelNumber === 2) {
        this.levelText.setText('NIVEL 2: Aguja a la izquierda + Cajas + Hueco derecha');
      } else if (levelNumber === 3) {
        this.levelText.setText('NIVEL 3: Aguja fija + Jarra + Agujero');
      } else if (levelNumber === 4) {
        this.levelText.setText('NIVEL 4: Tubo inclinado bloqueado');
      } else if (levelNumber === 5) {
        this.levelText.setText('NIVEL 5: 4 pisos, escalera de cajas y jarra');
      } else if (levelNumber === 6) {
        this.levelText.setText('NIVEL 6: 6 canillas naranjas | [6] Nivel 6');
      }
    }

    const floorY = height * 0.48;
    const floorThickness = 22;
    const floorTopY = floorY - floorThickness / 2;

    if (levelNumber === 1) {
      const gapWidth = 84;
      const boxWidth = 116; // Más ancha que el agujero (84) para taparlo bien
      const boxHeight = 32;
      const centerX = width * 0.5;
      const sideWidth = Math.max(40, (width - gapWidth) / 2);

      const floorPositionsY = [
        height * 0.38,
        height * 0.58,
        height * 0.78
      ];

      for (const fY of floorPositionsY) {
        const fTopY = fY - floorThickness / 2;

        // Tramos izquierdo y derecho con agujero en el medio
        this.createTerrainPiece(sideWidth / 2, fY, sideWidth, floorThickness);
        this.createTerrainPiece(width - sideWidth / 2, fY, sideWidth, floorThickness);

        // Caja más ancha que el agujero sobre la abertura central
        this.createBoxAboveFloor(centerX, fTopY, boxWidth, boxHeight, 0.06);
      }

    } else if (levelNumber === 2) {
      // Piso superior con abertura debajo de la aguja (width * 0.36)
      const upperFloorY = height * 0.33;
      const topGapCenterX = width * 0.36;
      const topGapWidth = 76;
      const leftTopW = Math.max(40, topGapCenterX - topGapWidth / 2);
      const rightTopW = Math.max(40, width - (topGapCenterX + topGapWidth / 2));

      this.createTerrainPiece(leftTopW / 2, upperFloorY, leftTopW, floorThickness);
      this.createTerrainPiece(topGapCenterX + topGapWidth / 2 + rightTopW / 2, upperFloorY, rightTopW, floorThickness);

      // Piso inferior con cajas a la izquierda y hueco a la derecha para bajar
      const lowerFloorY = height * 0.58;
      const lowerFloorTopY = lowerFloorY - floorThickness / 2;
      const bottomGapStartX = width * 0.50;
      const bottomGapWidth = 96;
      const leftBottomW = Math.max(50, bottomGapStartX);
      const rightBottomW = Math.max(50, width - (bottomGapStartX + bottomGapWidth));

      this.createTerrainPiece(leftBottomW / 2, lowerFloorY, leftBottomW, floorThickness);
      this.createTerrainPiece(bottomGapStartX + bottomGapWidth + rightBottomW / 2, lowerFloorY, rightBottomW, floorThickness);

      // Cajas de distintos tamaños sobre el piso inferior (base ancha, alta a la izquierda, chica a la derecha)
      const baseW = 72;
      const baseH = 48;
      const baseX = width * 0.32;
      this.createBoxAboveFloor(baseX, lowerFloorTopY, baseW, baseH, 0.05);

      const baseTopY = lowerFloorTopY - baseH - 2;
      this.createBoxAboveFloor(baseX - 16, baseTopY, 30, 44, 0.05);
      this.createBoxAboveFloor(baseX + 18, baseTopY, 26, 20, 0.05);

    } else if (levelNumber === 3) {
      const gapWidth = 70;
      const gapStartX = width * 0.82;
      const leftWidth = gapStartX;
      const rightWidth = Math.max(20, width - (gapStartX + gapWidth));

      this.createTerrainPiece(leftWidth / 2, floorY, leftWidth, floorThickness);

      if (rightWidth > 20) {
        this.createTerrainPiece(gapStartX + gapWidth + rightWidth / 2, floorY, rightWidth, floorThickness);
      }

      this.createJarAboveFloor(width * 0.5, floorTopY, 110, 85, 14);
      
    } else if (levelNumber === 4) {
      // Suelo superior con abertura de entrada debajo de la aguja (width * 0.62)
      const upperFloorY = height * 0.36;
      const entryCenterX = width * 0.62;
      const entryWidth = 88;
      const leftUpperW = entryCenterX - entryWidth / 2;
      const rightUpperW = Math.max(20, width - (entryCenterX + entryWidth / 2));

      this.createTerrainPiece(leftUpperW / 2, upperFloorY, leftUpperW, floorThickness);
      this.createTerrainPiece(entryCenterX + entryWidth / 2 + rightUpperW / 2, upperFloorY, rightUpperW, floorThickness);

      // Suelo inferior: tramo izquierdo + hueco de salida + tramo derecho
      const lowerFloorY = height * 0.76;
      const lowerGapWidth = 80;
      const lowerGapStartX = width * 0.44;
      const leftLowerW = Math.max(40, lowerGapStartX);
      const rightLowerW = Math.max(40, width - (lowerGapStartX + lowerGapWidth));

      this.createTerrainPiece(leftLowerW / 2, lowerFloorY, leftLowerW, floorThickness);
      this.createTerrainPiece(lowerGapStartX + lowerGapWidth + rightLowerW / 2, lowerFloorY, rightLowerW, floorThickness);

      // Conducto formado por piezas verticales
      const mouthTopY = upperFloorY + floorThickness / 2 + 18;
      const steps = 6;
      const segW = 42;
      const segH = 14;
      const totalDropY = lowerFloorY - mouthTopY - 18;
      const stepH = totalDropY / steps;
      const verticalAngle = Math.PI / 2;

      let lastRightX = entryCenterX + entryWidth / 2 + 12;
      let lastRightY = mouthTopY;

      for (let i = 0; i < steps; i++) {
        const rx = entryCenterX + entryWidth / 2 + 12 - i * 3;
        const ry = mouthTopY + i * stepH;
        this.createStairSegment(rx, ry, segW, segH, verticalAngle);
        lastRightX = rx;
        lastRightY = ry;

        if (i < steps - 2) {
          const lx = entryCenterX - entryWidth / 2 - 12 - i * 3;
          const ly = mouthTopY + i * stepH;
          this.createStairSegment(lx, ly, segW, segH, verticalAngle);
        }
      }

      // Rectángulo extra donde marcaba el círculo rojo para tapar la fuga derecha del tubo
      const lowerFloorTopY = lowerFloorY - floorThickness / 2;
      this.createStairSegment(
        lastRightX - 4,
        lowerFloorTopY - segW / 2,
        segW,
        segH,
        verticalAngle
      );

      // Dos cuadrados ubicados dentro de la zona baja del tubo para bloquear el paso
      const boxSize = 36;
      const tubeBoxX = width * 0.53;
      this.createBoxAboveFloor(tubeBoxX, lowerFloorTopY, boxSize, boxSize);
      this.createBoxAboveFloor(tubeBoxX, lowerFloorTopY - boxSize - 2, boxSize, boxSize);

      // Esferas bloqueando el conducto/piso
      // Tres esferas del mismo tamaño apiladas una encima de la otra dentro del tubo
      const sphereRadius = 19;
      const stackX = entryCenterX - 6;

      this.createSphereAt(stackX, lowerFloorTopY - sphereRadius, sphereRadius);
      this.createSphereAt(stackX, lowerFloorTopY - sphereRadius * 3 - 2, sphereRadius);
      this.createSphereAt(stackX, lowerFloorTopY - sphereRadius * 5 - 4, sphereRadius);
      
    } else if (levelNumber === 5) {
      const verticalAngle = Math.PI / 2;
      const segW = 34;
      const segH = 12;

      // --- PISO 1 (arriba): tramo largo a la izquierda + entrada de aguja a la derecha ---
      const floor1Y = height * 0.30;
      const miniEntryX = width * 0.84;
      const miniEntryW = 64;
      const miniRightW = Math.max(24, width - (miniEntryX + miniEntryW / 2));

      this.createTerrainPiece(miniEntryX + miniEntryW / 2 + miniRightW / 2, floor1Y, miniRightW, floorThickness);

      const floor1LeftEndX = miniEntryX - miniEntryW / 2;
      const floor1LeftW = Math.max(80, floor1LeftEndX - 10);
      this.createTerrainPiece(10 + floor1LeftW / 2, floor1Y + 12, floor1LeftW, floorThickness * 0.85);

      // --- PISO 2: tramo izquierdo un poco más corto + tramo derecho alargado hacia la izquierda ---
      const floor2Y = height * 0.49;
      const floor2TopY = floor2Y - floorThickness / 2;

      // Tramo izquierdo encogido ligeramente
      const leftFloor2W = Math.max(70, width * 0.72);
      this.createTerrainPiece(leftFloor2W / 2, floor2Y, leftFloor2W, floorThickness);

      // Tramo derecho alargado un poco más hacia la izquierda
      // Tramo derecho del piso 2 alargado más hacia la izquierda
      const rightWallX = miniEntryX + miniEntryW / 2 + 4;
      const rightStartX = width * 0.75;
      const rightFloor2W = Math.max(40, width - rightStartX);
      this.createTerrainPiece(rightStartX + rightFloor2W / 2, floor2Y, rightFloor2W, floorThickness);

      // Paredes verticales del tubo
      const miniTopY = floor1Y + floorThickness / 2 + 16;
      for (let i = 0; i < 3; i++) {
        const sy = miniTopY + i * 24;
        this.createStairSegment(miniEntryX + miniEntryW / 2 + 4, sy, segW, segH, verticalAngle);
        this.createStairSegment(miniEntryX - miniEntryW / 2 - 4, sy, segW, segH, verticalAngle);
      }

      // Rectángulos extra para cerrar el lado derecho del conducto
      this.createStairSegment(rightWallX, floor2TopY - 34, segW, segH, verticalAngle);
      this.createStairSegment(rightWallX, floor2TopY - 14, segW, segH, verticalAngle);

      // Esferas dentro del tubo
      const floor1ShelfTopY = floor1Y + 12 - (floorThickness * 0.85) / 2;
      this.createSphereAt(miniEntryX - 4, floor1ShelfTopY - 14, 14);
      this.createSphereAt(miniEntryX - 4, floor1ShelfTopY - 42, 14);
      this.createSphereAt(miniEntryX - 4, floor1ShelfTopY - 70, 14);

      // Caja móvil en la posición marcada en amarillo (borde izquierdo inferior del conducto)
      const yellowBoxX = miniEntryX - miniEntryW / 2 - 6;
      this.createBoxAboveFloor(yellowBoxX, floor2TopY, 34, 34, 0.04);

      // --- PISO 3: agujero a la derecha + cajas de distintas formas ---
      const floor3Y = height * 0.68;
      const floor3TopY = floor3Y - floorThickness / 2;
      const hole3StartX = width * 0.60;
      const hole3Width = 76;
      const left3W = Math.max(30, hole3StartX);
      const right3W = Math.max(30, width - (hole3StartX + hole3Width));

      this.createTerrainPiece(left3W / 2, floor3Y, left3W, floorThickness);
      this.createTerrainPiece(hole3StartX + hole3Width + right3W / 2, floor3Y, right3W, floorThickness);

      // 1) Rectángulo grande, 2) Cuadrado mediano, 3) Cuadrado más chico sobre el 3er piso
      this.createBoxAboveFloor(width * 0.34, floor3TopY, 74, 42, 0.05);
      this.createBoxAboveFloor(width * 0.48, floor3TopY, 42, 42, 0.05);
      this.createBoxAboveFloor(width * 0.55, floor3TopY, 28, 28, 0.05);

      // --- PISO 4 (inferior): jarra más pequeña alineada debajo del hueco del 3er piso ---
      const floor4Y = height * 0.87;
      const floor4TopY = floor4Y - floorThickness / 2;
      const bottomGapStartX = width * 0.24;
      const bottomGapWidth = 76;
      const left4W = Math.max(24, bottomGapStartX);
      const right4W = Math.max(40, width - (bottomGapStartX + bottomGapWidth));

      this.createTerrainPiece(left4W / 2, floor4Y, left4W, floorThickness);
      this.createTerrainPiece(bottomGapStartX + bottomGapWidth + right4W / 2, floor4Y, right4W, floorThickness);

      const jarUnderHoleX = hole3StartX + hole3Width / 2;
      this.createJarAboveFloor(jarUnderHoleX, floor4TopY, 76, 58, 11);
    }

  else if (levelNumber === 6) {
    if (this.emitterSprite) {
      this.emitterSprite.setVisible(false);
    }
    this.createTapFaucets();
    this.createLevel6Walls();
  }
    
    const levelTimeMap = {
      1: 25,
      2: 25,
      3: 35,
      4: 45,
      5: 75,
      6: 30
    };

    this.game.events.emit('level-timer-config', {
      level: levelNumber,
      seconds: levelTimeMap[levelNumber] ?? 30
    });

    this.updateOrganIconForLevel(levelNumber);
  }

  emitFromOpenFaucets() {
    if (!Array.isArray(this.faucets) || this.faucets.length === 0) return;
    if (!Array.isArray(this.orangeDrops)) {
      this.orangeDrops = [];
    }

    for (const faucet of this.faucets) {
      if (!faucet || !faucet.isOpen || faucet.remainingLiquid <= 0) continue;

      faucet.remainingLiquid -= 1;
      if (faucet.statusText) {
        faucet.statusText.setText(`${Math.max(0, faucet.remainingLiquid)}`);
      }

      const dropSprite = this.add.image(
        faucet.x + faucet.dirX * 18,
        faucet.y + faucet.dirY * 18,
        'orange_drop'
      ).setDepth(20);

      const speed = 6.5;
      this.orangeDrops.push({
        id: `${faucet.id}-${this.time.now}-${Math.random()}`,
        sprite: dropSprite,
        vx: faucet.dirX * speed,
        vy: faucet.dirY * speed
      });

      if (faucet.remainingLiquid <= 0) {
        faucet.remainingLiquid = 0;
        faucet.isOpen = false;
        if (faucet.rect) {
          faucet.rect.setFillStyle(0x3f1d1d);
        }
        if (faucet.statusText) {
          faucet.statusText.setText('0');
        }
      }
    }
  }

  createTapFaucets() {
    
    const width = this.scale.width / 2;
    const height = this.scale.height;
    const maxLiquid = 100;

    this.faucets = this.faucets || [];

    const specs = [
      // 2 canillas arriba (verticales)
      { id: 'top-1', x: width * 0.28, y: 155, dirX: 0, dirY: 1, angle: Math.PI / 2 },
      { id: 'top-2', x: width * 0.72, y: 155, dirX: 0, dirY: 1, angle: Math.PI / 2 },
      // 2 canillas a la izquierda (horizontales)
      { id: 'left-1', x: 32, y: height * 0.38, dirX: 1, dirY: 0, angle: 0 },
      { id: 'left-2', x: 32, y: height * 0.68, dirX: 1, dirY: 0, angle: 0 },
      // 2 canillas a la derecha (horizontales)
      { id: 'right-1', x: width - 32, y: height * 0.38, dirX: -1, dirY: 0, angle: 0 },
      { id: 'right-2', x: width - 32, y: height * 0.68, dirX: -1, dirY: 0, angle: 0 }
    ];

    this.faucets = specs.map((s) => {
      const rect = this.add.rectangle(s.x, s.y, 34, 24, 0x475569)
        .setStrokeStyle(2, 0xfbbf24)
        .setRotation(s.angle)
        .setDepth(25);

      const statusText = this.add.text(s.x, s.y + 18, `${maxLiquid}`, {
        fontSize: '11px',
        color: '#fde68a',
        fontFamily: 'Courier New',
        fontStyle: 'bold'
      }).setOrigin(0.5).setDepth(26);

      return {
        ...s,
        isOpen: false,
        remainingLiquid: maxLiquid,
        maxLiquid,
        rect,
        statusText
      };
    });
  }

  createLevel6Walls() {
    this.clearLevel6Walls();

    const width = this.scale.width / 2;
    const height = this.scale.height;
    const thickness = 10;

    const topY = 155;
    const leftX = 32;
    const rightX = width - 32;
    const lowerSideY = height * 0.68;

    const topWidth = Math.max(20, (rightX - leftX) + thickness);
    const sideHeight = Math.max(20, (lowerSideY + 22) - topY);
    const sideCenterY = topY + sideHeight / 2;

    const wallSpecs = [
      // Muro horizontal superior conectado de punta a punta hasta las esquinas
      {
        x: (leftX + rightX) / 2,
        y: topY,
        w: topWidth,
        h: thickness
      },
      // Muro vertical izquierdo subiendo hasta conectar arriba con el horizontal
      {
        x: leftX,
        y: sideCenterY,
        w: thickness,
        h: sideHeight
      },
      // Muro vertical derecho subiendo hasta conectar arriba con el horizontal
      {
        x: rightX,
        y: sideCenterY,
        w: thickness,
        h: sideHeight
      }
    ];

    this.level6Walls = wallSpecs.map((spec) => {
      // depth menor que las canillas (25) para quedar detrás de ellas
      const rect = this.add.rectangle(spec.x, spec.y, spec.w, spec.h, 0x64748b, 0.85)
        .setStrokeStyle(1, 0xcbd5e1)
        .setDepth(12);

      return {
        rect,
        bounds: new Phaser.Geom.Rectangle(
          spec.x - spec.w / 2,
          spec.y - spec.h / 2,
          spec.w,
          spec.h
        )
      };
    });
  }
  clearLevel6Walls() {
    if (!Array.isArray(this.level6Walls)) {
      this.level6Walls = [];
      return;
    }
    for (const wall of this.level6Walls) {
      if (wall && wall.rect && wall.rect.destroy) {
        wall.rect.destroy();
      }
    }
    this.level6Walls = [];
  }

  tryToggleFaucetAt(x, y) {
    if (!Array.isArray(this.faucets) || this.faucets.length === 0) return false;
    for (const faucet of this.faucets) {
      if (!faucet || !faucet.rect || !faucet.rect.scene) continue;
      const bounds = faucet.rect.getBounds();
      // Margen táctil cómodo alrededor de la canilla
      bounds.x -= 8;
      bounds.y -= 8;
      bounds.width += 16;
      bounds.height += 16;

      if (Phaser.Geom.Rectangle.Contains(bounds, x, y)) {
        this.toggleFaucet(faucet);
        return true;
      }
    }
    return false;
  }

  toggleFaucet(faucet) {
    if (!faucet || !faucet.rect) return;
    if (faucet.remainingLiquid <= 0) {
      faucet.isOpen = false;
      faucet.rect.setFillStyle(0x3f1d1d);
      return;
    }

    faucet.isOpen = !faucet.isOpen;
    faucet.rect.setFillStyle(faucet.isOpen ? 0xf97316 : 0x475569);
  }

  spawnMicroDropletFromNeedle() {
    if (this.currentLevel === 6) {
      this.emitFromOpenFaucets();
      return;
    }

    if (!this.emitterSprite) return;

    const spawnX = this.emitterSprite.x + Phaser.Math.Between(-2, 2);
    const spawnY = this.emitterSprite.y + this.emitterSprite.displayHeight;

    const drop = this.matter.add.sprite(spawnX, spawnY, 'micro_drop', null, {
      density: 0.001,
      friction: 0.02,
      restitution: 0.3
    });

    drop.setCircle(2);
    drop.setDisplaySize(4, 4);
    drop.setDepth(15);
    drop.setVelocity(
      Phaser.Math.Between(-1.5, 1.5),
      Phaser.Math.Between(3, 5)
    );

    this.droplets.push(drop);
  }

  shutdown() {
    this.organIconSprite = null;
    this.bgLab = null;
    this._retryOrganIcon = false;
  }

  update() {
    const MatterLib = Phaser.Physics.Matter.Matter;

    // Rotar la jarra si está siendo pulsada/arrastrada y se mantiene presionada la tecla G
    if (this.activeDraggedJar && this.activeDraggedJar.body && this.keyG && this.keyG.isDown) {
      MatterLib.Body.setAngularVelocity(this.activeDraggedJar.body, 0.06);
    }

    // Sincronizar posición y rotación de las jarras compuestas
    for (const jar of this.jars) {
      if (jar.body && jar.container) {
        jar.container.setPosition(jar.body.position.x, jar.body.position.y);
        jar.container.setRotation(jar.body.angle);
      }
    }

    const screenHeight = this.scale.height;
    const killZoneY = screenHeight - 20;

    for (let i = this.droplets.length - 1; i >= 0; i--) {
      const drop = this.droplets[i];
      if (!drop || !drop.body) {
        this.droplets.splice(i, 1);
        continue;
      }

      const xPx = drop.x;
      const yPx = drop.y;

      if (yPx >= killZoneY) {
        this.game.events.emit('liquid-hit-bottom', {
          impactX: xPx,
          normalizedY: yPx / screenHeight
        });

        drop.destroy();
        this.droplets.splice(i, 1);
      }
    }

    if (this.currentLevel === 6 && Array.isArray(this.orangeDrops)) {
      const paneWidth = this.scale.width / 2;
      const paneHeight = this.scale.height;

      for (let j = this.orangeDrops.length - 1; j >= 0; j--) {
        const oDrop = this.orangeDrops[j];
        if (!oDrop || !oDrop.sprite || !oDrop.sprite.scene) {
          this.orangeDrops.splice(j, 1);
          continue;
        }

        oDrop.sprite.x += oDrop.vx;
        oDrop.sprite.y += oDrop.vy;

        if (
          oDrop.sprite.x < 0 ||
          oDrop.sprite.x > paneWidth ||
          oDrop.sprite.y < 0 ||
          oDrop.sprite.y > paneHeight
        ) {
          this.game.events.emit('orange-drop-removed', { id: oDrop.id });
          oDrop.sprite.destroy();
          this.orangeDrops.splice(j, 1);
          continue;
        }

        // <-- AQUÍ VA: justo después de mover y chequear bordes, antes de emitir posición
        let hitWall = false;
        if (Array.isArray(this.level6Walls)) {
          for (const wall of this.level6Walls) {
            if (wall && wall.bounds && Phaser.Geom.Rectangle.Contains(wall.bounds, oDrop.sprite.x, oDrop.sprite.y)) {
              hitWall = true;
              break;
            }
          }
        }

        if (hitWall) {
          this.game.events.emit('orange-drop-removed', { id: oDrop.id });
          oDrop.sprite.destroy();
          this.orangeDrops.splice(j, 1);
          continue;
        }

        this.game.events.emit('orange-drop-position', {
          id: oDrop.id,
          normX: oDrop.sprite.x / paneWidth,
          normY: oDrop.sprite.y / paneHeight
        });
      }
    }
   }
  }
