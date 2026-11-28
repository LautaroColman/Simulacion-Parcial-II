import Phaser from 'phaser';
import './style.css'; // Asegúrate de que coincida con el nombre de tu archivo CSS
import { liquid } from './scenes/liquid.js';
import { sperm } from './scenes/sperm.js';

class MainController extends Phaser.Scene {
  constructor() {
    super({ key: 'MainController' });
    this.timeLeft = 30;
    this.timerEvent = null;
    this.timerText = null;
    this.isGameOver = false;
    this.isInMenu = true;
    this.selectedLevel = 1;
    this.winImage = null;
    this.loseImage = null;
    this.menuContainer = null;
    this.absoluteWinImage = null;
  }

  preload() {
    this.load.image('win', `${import.meta.env.BASE_URL}assets/win.png`);
    this.load.image('lose', `${import.meta.env.BASE_URL}assets/lose.png`);
    this.load.image('awin', `${import.meta.env.BASE_URL}assets/awin.png`);
    this.load.image('menu_center', `${import.meta.env.BASE_URL}assets/menu.png`);

    for (let i = 1; i <= 5; i++) {
      this.load.image(`win${i}`, `${import.meta.env.BASE_URL}assets/win${i}.png`);
      this.load.image(`lose${i}`, `${import.meta.env.BASE_URL}assets/lose${i}.png`);
      this.load.image(`awin${i}`, `${import.meta.env.BASE_URL}assets/awin${i}.png`);
    }
  }

  create() {
    // Textura de respaldo por si aún no creaste assets/menu.png
    if (!this.textures.exists('menu_center')) {
      const g = this.add.graphics();
      g.fillStyle(0x16213e, 1);
      g.fillRoundedRect(0, 0, 220, 150, 16);
      g.lineStyle(3, 0x00ff66, 0.9);
      g.strokeRoundedRect(1.5, 1.5, 217, 147, 15);
      g.fillStyle(0x00ff66, 0.25);
      g.fillCircle(110, 75, 36);
      g.generateTexture('menu_center', 220, 150);
      g.destroy();
    }
    this.input.keyboard.on('keydown-M', () => {
      if (!this.isInMenu) {
        this.returnToMenu();
      }
    });

    // Posición dinámica del temporizador (oculto hasta iniciar partida)
    this.timerText = this.add.text(this.scale.width * 0.4, 15, 'Tiempo: 30s', {
      fontSize: '22px',
      color: '#ffffff',
      backgroundColor: '#16213e',
      padding: { x: 10, y: 5 },
      fontStyle: 'bold'
    }).setOrigin(0.5, 0).setDepth(1000).setVisible(false);

    this.input.keyboard.on('keydown-R', () => {
      if (!this.isInMenu) {
        this.restartGame();
      }
    });

    const levelKeys = [
      { key: 'keydown-ONE', code: Phaser.Input.Keyboard.KeyCodes.ONE, level: 1 },
      { key: 'keydown-TWO', code: Phaser.Input.Keyboard.KeyCodes.TWO, level: 2 },
      { key: 'keydown-THREE', code: Phaser.Input.Keyboard.KeyCodes.THREE, level: 3 },
      { key: 'keydown-FOUR', code: Phaser.Input.Keyboard.KeyCodes.FOUR, level: 4 },
      { key: 'keydown-FIVE', code: Phaser.Input.Keyboard.KeyCodes.FIVE, level: 5 }
    ];

    for (const item of levelKeys) {
      const triggerLevel = () => {
        console.log('[MainController] tecla nivel:', item.level, 'isInMenu:', this.isInMenu);
        if (this.isInMenu) {
          this.startGameFromMenu(item.level);
        }
      };

      this.input.keyboard.on(item.key, triggerLevel);
      this.input.keyboard.on(`keydown-${item.code}`, triggerLevel);
    }

    this.game.events.off('level-timer-config');
    this.game.events.on('level-timer-config', ({ seconds }) => {
      if (this.isGameOver) return;
      this.applyLevelTimer(seconds);
    });

    // ÚNICO listener de 'level-changed' dentro de create()
    this.game.events.off('level-changed');
    this.game.events.on('level-changed', (payload = {}) => {
      if (this.isGameOver || this.isInMenu) return;

      const nextLevel = payload.level ?? payload.levelNumber;
      if (nextLevel) {
        this.selectedLevel = nextLevel;
      }

      this.time.delayedCall(0, () => {
        if (this.isGameOver || this.isInMenu) return;
        this.scene.stop('sperm');
        this.scene.launch('sperm', { level: this.selectedLevel });
        this.scene.bringToTop(this);
      });
    });

    this.createStartMenu();
    this.scene.bringToTop(this);
  }

  createStartMenu() {
    if (this.menuContainer) {
      this.menuContainer.destroy();
    }

    const w = this.scale.width;
    const h = this.scale.height;

    const bg = this.add.rectangle(w / 2, h / 2, w, h, 0x0a0f1a, 0.96);

    const titleText = this.add.text(w / 2, h * 0.20, 'Zombossis Compleja', {
      fontSize: '48px',
      color: '#00ff66',
      fontFamily: 'Courier New',
      fontStyle: 'bold'
    }).setOrigin(0.5);

    const centerImg = this.add.image(w / 2, h * 0.50, 'menu_center');
    const maxW = w * 0.28;
    const maxH = h * 0.30;
    const scaleFactor = Math.min(maxW / centerImg.width, maxH / centerImg.height, 1);
    centerImg.setScale(scaleFactor);

    const promptText = this.add.text(
      w / 2,
      h * 0.76,
      'Presiona los Numeros del teclado para comenzar a jugar',
      {
        fontSize: '22px',
        color: '#e2e8f0',
        fontFamily: 'Courier New',
        fontStyle: 'bold',
        align: 'center'
      }
    ).setOrigin(0.5);

    const subHintText = this.add.text(w / 2, h * 0.83, '[1]  [2]  [3]  [4]  [5]', {
      fontSize: '18px',
      color: '#38bdf8',
      fontFamily: 'Courier New'
    }).setOrigin(0.5);

    this.menuContainer = this.add.container(0, 0, [
      bg,
      titleText,
      centerImg,
      promptText,
      subHintText
    ]).setDepth(3000);
  }

  startGameFromMenu(levelNumber) {
    this.isInMenu = false;
    this.selectedLevel = levelNumber;
    this.isGameOver = false;

    if (this.menuContainer) {
      this.menuContainer.destroy();
      this.menuContainer = null;
    }

    this.timerText.setVisible(true);
    this.applyLevelTimer(30);
    this.setupGameScenes(levelNumber);

    if (this.timerEvent) {
      this.timerEvent.remove();
    }
    this.timerEvent = this.time.addEvent({
      delay: 1000,
      callback: this.updateTimer,
      callbackScope: this,
      loop: true
    });

    this.scene.bringToTop(this);
  }

  setupGameScenes(levelNumber = 1) {
    this.selectedLevel = levelNumber;
    this.scene.stop('liquid');
    this.scene.stop('sperm');

    this.time.delayedCall(0, () => {
      if (this.isInMenu) return;
      this.scene.launch('liquid', { level: this.selectedLevel });
      this.scene.launch('sperm', { level: this.selectedLevel });
      this.scene.bringToTop(this);
    });
  }

  applyLevelTimer(seconds) {
    this.timeLeft = seconds;
    if (this.timerText) {
      this.timerText.setText(`Tiempo: ${this.timeLeft}s`);
      this.timerText.setColor(this.timeLeft <= 5 ? '#ff2e63' : '#ffffff');
    }
  }

  getCellCount() {
    const spermScene = this.scene.get('sperm');
    return spermScene?.cellCount ?? 0;
  }

  getCurrentScore() {
    // Si actualizas this.score por evento en MainController, úsalo;
    // si no, lee el contador de tu escena (ajusta el nombre de la propiedad si usas otro).
    const spermScene = this.scene.get('sperm');
    return typeof this.score === 'number'
      ? this.score
      : (spermScene?.cellCount ?? 0);
  }

  update() {
    if (this.isGameOver || this.isInMenu) return;

    if (this.getCellCount() >= 80) {
      this.absoluteGameWon();
    }
  }

  updateTimer() {
    if (this.isGameOver || this.isInMenu) return;

    this.timeLeft--;
    this.timerText.setText(`Tiempo: ${this.timeLeft}s`);

    if (this.timeLeft <= 5 && this.timeLeft > 0) {
      this.timerText.setColor('#ff2e63');
    }

    if (this.timeLeft <= 0) {
      const cells = this.getCellCount();
      if (cells >= 50) {
        this.gameWon();
      } else {
        this.gameLost();
      }
    }
  }

  gameWon() {
    this.isGameOver = true;
    if (this.timerEvent) this.timerEvent.remove();

    const keyToUse = this.resolveEndScreenKey('win');
    if (keyToUse) {
      this.winImage = this.add.image(this.scale.width / 2, this.scale.height / 2, keyToUse);
      this.winImage.setDisplaySize(this.scale.width, this.scale.height);
      this.winImage.setDepth(2000);
    }

    this.scene.pause('liquid');
    this.scene.pause('sperm');
  }

  absoluteGameWon() {
    this.isGameOver = true;
    if (this.timerEvent) this.timerEvent.remove();

    const keyToUse = this.resolveEndScreenKey('awin');
    if (keyToUse) {
      this.absoluteWinImage = this.add.image(
        this.scale.width / 2,
        this.scale.height / 2,
        keyToUse
      );
      this.absoluteWinImage.setDisplaySize(this.scale.width, this.scale.height);
      this.absoluteWinImage.setDepth(2000);
    }

    this.scene.pause('liquid');
    this.scene.pause('sperm');
  }

  gameLost() {
    this.isGameOver = true;
    if (this.timerEvent) this.timerEvent.remove();

    const keyToUse = this.resolveEndScreenKey('lose');
    if (keyToUse) {
      this.loseImage = this.add.image(this.scale.width / 2, this.scale.height / 2, keyToUse);
      this.loseImage.setDisplaySize(this.scale.width, this.scale.height);
      this.loseImage.setDepth(2000);
    }

    this.scene.pause('liquid');
    this.scene.pause('sperm');
  }

  restartGame() {
    this.isGameOver = false;
    this.applyLevelTimer(30);
    this.timerText.setText('Tiempo: 30s');
    this.timerText.setColor('#ffffff');

    if (this.absoluteWinImage) {
      this.absoluteWinImage.destroy();
      this.absoluteWinImage = null;
    }

    if (this.winImage) {
      this.winImage.destroy();
      this.winImage = null;
    }

    if (this.loseImage) {
      this.loseImage.destroy();
      this.loseImage = null;
    }

    if (this.timerEvent) {
      this.timerEvent.remove();
    }
    this.timerEvent = this.time.addEvent({
      delay: 1000,
      callback: this.updateTimer,
      callbackScope: this,
      loop: true
    });

    this.time.delayedCall(0, () => {
      if (this.isInMenu) return;
      this.setupGameScenes(this.selectedLevel);
      this.scene.bringToTop(this);
    });
  }

  resolveEndScreenKey(type) {
    const level = this.selectedLevel || 1;
    const levelKey = `${type}${level}`;

    if (this.textures.exists(levelKey)) {
      return levelKey;
    }

    if (type === 'awin') {
      if (this.textures.exists('awin')) return 'awin';
      if (this.textures.exists('absolute_win')) return 'absolute_win';
      return 'win';
    }

    return this.textures.exists(type) ? type : null;
  }

  returnToMenu() {
    this.isInMenu = true;
    this.isGameOver = false;

    if (this.timerEvent) {
      this.timerEvent.remove();
      this.timerEvent = null;
    }

    if (this.timerText) {
      this.timerText.setVisible(false);
    }

    if (this.absoluteWinImage) {
      this.absoluteWinImage.destroy();
      this.absoluteWinImage = null;
    }

    if (this.winImage) {
      this.winImage.destroy();
      this.winImage = null;
    }

    if (this.loseImage) {
      this.loseImage.destroy();
      this.loseImage = null;
    }

    this.time.delayedCall(0, () => {
      this.scene.stop('liquid');
      this.scene.stop('sperm');
      this.createStartMenu();
      this.scene.bringToTop(this);
    });
  }
}

const config = {
  type: Phaser.AUTO,
  width: 1280,
  height: 720,
  parent: 'app',
  scale: {
    mode: Phaser.Scale.EXPAND,
    autoCenter: Phaser.Scale.CENTER_BOTH
  },
  physics: {
    default: 'matter',
    matter: {
      gravity: { y: 0.8 },
      debug: false
    }
  },
  scene: [MainController, liquid, sperm]
};
const game = new Phaser.Game(config);
export default game;