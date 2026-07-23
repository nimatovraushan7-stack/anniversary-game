// Converts dialogue metadata into the stable texture keys registered by BootScene.
export default class PortraitResolver {
  constructor(scene, fallbackPortraits = {}) {
    this.scene = scene;
    this.fallbackPortraits = fallbackPortraits;
  }

  resolve(speaker, portrait) {
    const normalizedSpeaker = this.normalize(speaker);
    const normalizedPortrait = this.normalize(portrait);
    const requestedKey = `${normalizedSpeaker}-${normalizedPortrait}`;

    if (normalizedSpeaker && normalizedPortrait && this.scene.textures.exists(requestedKey)) {
      return requestedKey;
    }

    const fallbackKey = this.fallbackPortraits[normalizedSpeaker];
    return fallbackKey && this.scene.textures.exists(fallbackKey) ? fallbackKey : null;
  }

  normalize(value) {
    return String(value ?? '').trim().toLowerCase().replaceAll('_', '-');
  }
}
