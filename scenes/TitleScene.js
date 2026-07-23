import Phaser from 'phaser';
import { fadeToScene } from '../systems/CameraEffects.js';

export default class TitleScene extends Phaser.Scene {
  constructor() {
    super('TitleScene');
  }

  create() {
    const { width, height } = this.scale;
    this.addBackground(width, height);

    this.add.text(width / 2, height * 0.32, 'Happy 3 Months ❤️', {
      fontFamily: 'Arial, sans-serif',
      fontSize: '48px',
      color: '#ffffff',
      stroke: '#000000',
      strokeThickness: 6,
    }).setOrigin(0.5);

    this.add.text(width / 2, height * 0.5, 'Press ENTER\nor', {
      fontFamily: 'Arial, sans-serif',
      fontSize: '24px',
      color: '#ffffff',
      align: 'center',
    }).setOrigin(0.5);

    const startButton = this.add.rectangle(width / 2, height * 0.65, 180, 56, 0x111111, 0.9)
      .setStrokeStyle(2, 0xffffff)
      .setInteractive({ useHandCursor: true });
    this.add.text(width / 2, height * 0.65, 'Start', {
      fontFamily: 'Arial, sans-serif', fontSize: '26px', color: '#ffffff',
    }).setOrigin(0.5);

    const start = () => fadeToScene(this, 'IntroScene');
    startButton.on('pointerup', start);
    this.input.keyboard.once('keydown-ENTER', start);
  }

  addBackground(width, height) {
    if (this.textures.exists('intro-background')) {
      this.add.image(width / 2, height / 2, 'intro-background').setDisplaySize(width, height);
    } else {
      this.add.rectangle(width / 2, height / 2, width, height, 0x352544);
    }
  }
}
