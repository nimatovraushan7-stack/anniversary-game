import Phaser from 'phaser';

export default class EndingScene extends Phaser.Scene {
  constructor() {
    super('EndingScene');
  }

  create() {
    const { width, height } = this.scale;
    this.add.text(width / 2, height / 2, 'To be continued ❤️', {
      fontFamily: 'Arial, sans-serif', fontSize: '36px', color: '#ffffff',
    }).setOrigin(0.5);
  }
}
