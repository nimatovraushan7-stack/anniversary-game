import Phaser from 'phaser';
import BootScene from './scenes/BootScene.js';
import TitleScene from './scenes/TitleScene.js';
import IntroScene from './scenes/IntroScene.js';
import GardenScene from './scenes/GardenScene.js';
import EndingScene from './scenes/EndingScene.js';

const config = {
  type: Phaser.AUTO,
  parent: 'game-container',
  width: 960,
  height: 540,
  // Keep the 960x540 gameplay coordinate system while rendering enough real
  // pixels for high-DPI/full-screen displays. This prevents small text inside
  // screenshots and illustrations from being blurred by CSS canvas scaling.
  resolution: Math.min(window.devicePixelRatio || 1, 2),
  antialias: true,
  roundPixels: false,
  backgroundColor: '#000000',
  physics: {
    default: 'arcade',
    arcade: {
      debug: false,
    },
  },
  scale: {
    mode: Phaser.Scale.FIT,
    autoCenter: Phaser.Scale.CENTER_BOTH,
  },
  scene: [BootScene, TitleScene, IntroScene, GardenScene, EndingScene],
};

new Phaser.Game(config);
