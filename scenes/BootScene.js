import Phaser from 'phaser';

// Keeping asset metadata here gives later scenes stable keys even when filenames
// are replaced. Phaser logs a missing file and continues loading other files.
const IMAGE_ASSETS = [
  ['intro-background', 'assets/backgrounds/intro-background.png'],
  ['garden-background', 'assets/backgrounds/memory-garden.png'],
  ['me-soft-smile', 'assets/characters/me/portraits/soft-smile-me.png'],
  ['me-wink', 'assets/characters/me/portraits/wink-me.png'],
  ['me-laughing', 'assets/characters/me/portraits/laughing-me.png'],
  ['me-heart-eyes', 'assets/characters/me/portraits/heart-eyes-me.png'],
  ['me-blush', 'assets/characters/me/portraits/blush-me.png'],
  ['her-soft-smile', 'assets/characters/her/portraits/her-soft-smile.png'],
  ['her-wink', 'assets/characters/her/portraits/her-winking.png'],
  ['her-laughing', 'assets/characters/her/portraits/laughing-her.png'],
  ['her-heart-eyes', 'assets/characters/her/portraits/heart-eyes-her.png'],
  ['her-blush', 'assets/characters/her/portraits/blushing-her.png'],
  ['me-chibi-front', 'assets/characters/me/chibi/me-front.png'],
  ['me-chibi-back', 'assets/characters/me/chibi/back-me.png'],
  ['me-chibi-left', 'assets/characters/me/chibi/left-me.png'],
  ['me-chibi-right', 'assets/characters/me/chibi/right-me.png'],
  ['her-chibi-front', 'assets/characters/her/chibi/chibi-front.png'],
  ['her-chibi-back', 'assets/characters/her/chibi/chibi-back.png'],
  ['her-chibi-left', 'assets/characters/her/chibi/chibi-left.png'],
  ['her-chibi-right', 'assets/characters/her/chibi/chibi-right.png'],
  ['npc-kiss-scene', 'assets/interactions/npc/kiss-scene.png'],
  ['npc-hug-scene', 'assets/interactions/npc/hug-scene.png'],
  ['heart-unlocked', 'assets/collectibles/hearts/heart-unlocked.png'],
  ['heart-locked', 'assets/collectibles/hearts/heart-locked.png'],
  ['bench-cuddle-scene', 'assets/interactions/bench/cuddle-scene.png'],
  ['bench-cheek-kiss-scene', 'assets/interactions/bench/cheek-kiss-scene.png'],
  ['gazebo-holding-hands-scene', 'assets/interactions/gazebo/holding-hands-scene.png'],
];

const AUDIO_ASSETS = [
  ['background-music', 'assets/audio/music/background-music.mp3'],
  ['birds-chirping', 'assets/audio/ambience/birds-chirping.mp3'],
  ['crickets', 'assets/audio/ambience/crickets.mp3'],
  ['river', 'assets/audio/ambience/river.mp3'],
  ['footstep-grass', 'assets/audio/player/footstep-grass.mp3'],
  ['dialogue-sound', 'assets/audio/ui/dialogue-sound.mp3'],
  ['letter-opening', 'assets/audio/ui/letter-opening.mp3'],
  ['ding', 'assets/audio/ui/ding.mp3'],
];

export default class BootScene extends Phaser.Scene {
  constructor() {
    super('BootScene');
  }

  preload() {
    IMAGE_ASSETS.forEach(([key, path]) => this.load.image(key, path));
    AUDIO_ASSETS.forEach(([key, path]) => this.load.audio(key, path));
    this.load.json('dialogue', 'data/dialogue.json');
    this.load.json('memories', 'data/memories.json');
    this.load.json('achievements', 'data/achievements.json');
    this.load.json('final-letter', 'data/final-letter.json');

    // A failed optional asset must never stop scene progression.
    this.load.on('loaderror', (file) => {
      console.warn(`Optional asset could not be loaded: ${file.src}`);
    });
  }

  create() {
    this.scene.start('TitleScene');
  }
}
