import { AUDIO_KEYS, AudioSettings } from './AudioSettings.js';

const REGISTRY_KEY = 'audio-manager';
const AMBIENCE = ['birds', 'crickets', 'river'];

export default class AudioManager {
  static get(scene) {
    let manager = scene.registry.get(REGISTRY_KEY);
    if (!manager) {
      manager = new AudioManager(scene);
      scene.registry.set(REGISTRY_KEY, manager);
    }
    manager.scene = scene;
    return manager;
  }

  constructor(scene) {
    this.scene = scene;
    this.sounds = new Map();
  }

  getSound(name, loop = false) {
    const key = AUDIO_KEYS[name];
    if (!key || !this.scene.cache.audio.exists(key)) return null;
    let sound = this.sounds.get(name);
    if (!sound || sound.pendingRemove) {
      // New WebAudio instances start silent so an unlocked audio context can
      // never emit one frame at the source file's default volume.
      sound = this.scene.sound.add(key, { loop, volume: 0 });
      this.sounds.set(name, sound);
    } else {
      // Do not reset volume here: this sound may currently be fading between scenes.
      sound.setLoop(loop);
    }
    return sound;
  }

  startGarden() {
    this.ensureSafeMasterFade();
    this.gardenStarted = true;
    this.ambienceEnabled = true;
    this.playLoop('music', 1200);
    this.resumeAmbience();
  }

  startAmbienceOnly() {
    this.ensureSafeMasterFade();
    this.ambienceEnabled = true;
    AMBIENCE.forEach((name) => this.playLoop(name, 700));
  }

  ensureSafeMasterFade() {
    if (this.masterInitialized) return;
    this.masterInitialized = true;
    this.scene.sound.volume = 0;
    this.scene.tweens.add({
      targets: this.scene.sound,
      volume: 1,
      duration: 900,
      ease: 'Sine.easeOut',
    });
  }

  playLoop(name, fadeDuration = 0) {
    const sound = this.getSound(name, true);
    if (!sound) return;
    if (sound.isPaused) {
      sound.resume();
    } else if (!sound.isPlaying) {
      const startingVolume = fadeDuration ? 0 : AudioSettings[name];
      sound.setVolume(startingVolume);
      sound.play({ volume: startingVolume });
      if (fadeDuration) this.scene.tweens.add({ targets: sound, volume: AudioSettings[name], duration: fadeDuration });
    }
  }

  pauseAmbience() {
    AMBIENCE.forEach((name) => {
      const sound = this.sounds.get(name);
      if (sound?.isPlaying) sound.pause();
    });
  }

  resumeAmbience() {
    if (!this.ambienceEnabled) return;
    AMBIENCE.forEach((name) => this.playLoop(name, 500));
  }

  startGardenMomentAmbience() {
    const birds = this.sounds.get('birds');
    if (birds?.isPlaying) birds.pause();
    this.playLoop('crickets', 300);
    this.playLoop('river', 300);
  }

  endGardenMomentAmbience() {
    this.resumeAmbience();
  }

  setWalking(walking) {
    const sound = this.getSound('footsteps', true);
    if (!sound) return;
    if (walking && !sound.isPlaying) sound.play({ volume: AudioSettings.footsteps });
    if (!walking && sound.isPlaying) sound.stop();
  }

  play(name) {
    const sound = this.getSound(name, false);
    if (!sound) return;
    if (sound.isPlaying) sound.stop();
    sound.play({ volume: AudioSettings[name] });
  }

  stop(name) {
    const sound = this.sounds.get(name);
    if (sound?.isPlaying || sound?.isPaused) sound.stop();
  }

  applyVolumes() {
    this.sounds.forEach((sound, name) => sound.setVolume(AudioSettings[name]));
  }
}
