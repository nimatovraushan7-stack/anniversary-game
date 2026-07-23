import Phaser from 'phaser';
import CinematicMemoryTransition from '../systems/CinematicMemoryTransition.js';
import DialogueSystem, { CINEMATIC_DIALOGUE_OPTIONS } from '../systems/DialogueSystem.js';
import { fadeToScene } from '../systems/CameraEffects.js';
import AudioManager from '../systems/AudioManager.js';

// All characters share this baseline. Tune only this value when the artwork changes.
const GROUND_Y = 500;
const HER_X = 710;
const ME_STOP_X = 500;

const FALLBACK_DIALOGUE = [
  { speaker: 'me', portrait: 'soft-smile', text: 'Hey...' },
  { speaker: 'me', portrait: 'blush', text: "I've been thinking..." },
  { speaker: 'me', portrait: 'laughing', text: 'You spent so much time making something for me.' },
  { speaker: 'me', portrait: 'wink', text: 'So I wanted to make something for you too.' },
];

export default class IntroScene extends Phaser.Scene {
  constructor() {
    super('IntroScene');
  }

  create() {
    this.audioManager = AudioManager.get(this);
    this.audioManager.startAmbienceOnly();
    const { width, height } = this.scale;
    this.addBackground(width, height);

    // She is in position before the camera fades in and faces the arriving character.
    this.addCharacter('her-chibi-left', HER_X, GROUND_Y, 0xef6f9b);
    const me = this.addCharacter('me-chibi-right', -80, GROUND_Y, 0x5b8def);
    this.cameras.main.fadeIn(800, 0, 0, 0);

    this.runSequence(me).catch((error) => {
      console.error('Intro sequence failed:', error);
      fadeToScene(this, 'GardenScene');
    });
  }

  async runSequence(me) {
    await this.wait(850);
    this.audioManager.setWalking(true);
    await this.tweenTo(me, ME_STOP_X, 1800);
    this.audioManager.setWalking(false);
    const cinematicTransition = new CinematicMemoryTransition(this, {
      background: this.background,
    });
    await cinematicTransition.enter();

    const dialogue = this.cache.json.get('dialogue');
    const dialogueSystem = new DialogueSystem(
      this,
      Array.isArray(dialogue) && dialogue.length ? dialogue : FALLBACK_DIALOGUE,
      {
        ...CINEMATIC_DIALOGUE_OPTIONS,
        fallbackPortraits: {
          me: 'me-soft-smile',
          her: 'her-soft-smile',
        },
      },
    );
    await dialogueSystem.play();
    dialogueSystem.destroy();
    await cinematicTransition.exit();
    fadeToScene(this, 'GardenScene');
  }

  addBackground(width, height) {
    if (this.textures.exists('intro-background')) {
      this.background = this.add.image(width / 2, height / 2, 'intro-background')
        .setDisplaySize(width, height);
    } else {
      this.background = this.add.rectangle(width / 2, height / 2, width, height, 0x352544);
    }
  }

  addCharacter(texture, x, y, placeholderColor) {
    if (this.textures.exists(texture)) {
      return this.add.image(x, y, texture).setOrigin(0.5, 1).setDisplaySize(150, 150);
    }
    return this.add.rectangle(x, y, 80, 120, placeholderColor).setOrigin(0.5, 1);
  }

  wait(duration) {
    return new Promise((resolve) => this.time.delayedCall(duration, resolve));
  }

  tweenTo(target, x, duration) {
    return new Promise((resolve) => {
      this.tweens.add({
        targets: target,
        x,
        duration,
        ease: 'Sine.easeOut',
        onComplete: resolve,
      });
    });
  }
}
