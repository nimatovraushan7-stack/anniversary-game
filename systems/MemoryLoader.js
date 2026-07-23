import Phaser from 'phaser';

// Loads memory folders from the manifest and resolves their relative asset paths.
export default class MemoryLoader {
  static async loadDefinitions(scene, manifest) {
    const entries = Array.isArray(manifest) ? manifest : [];
    const pending = entries.filter((entry) => entry?.data);
    pending.forEach((entry, index) => {
      const key = this.dataKey(entry.data, index);
      if (!scene.cache.json.exists(key)) scene.load.json(key, entry.data);
    });
    await this.startLoader(scene);

    return pending.flatMap((entry, index) => {
      const memory = scene.cache.json.get(this.dataKey(entry.data, index));
      if (!memory) return [];
      const basePath = entry.data.slice(0, entry.data.lastIndexOf('/') + 1);
      return [{ ...memory, basePath }];
    });
  }

  static async loadAssets(scene, memory) {
    const resolved = {
      ...memory,
      scenes: (memory.scenes ?? []).map((storyScene, index) => ({
        ...storyScene,
        imageKey: storyScene.image ? `memory-${memory.id}-scene-${index}` : null,
      })),
      ending: memory.ending ? {
        ...memory.ending,
        imageKey: memory.ending.image ? `memory-${memory.id}-ending` : null,
      } : null,
    };

    resolved.scenes.forEach((storyScene, index) => {
      if (storyScene.imageKey && !scene.textures.exists(storyScene.imageKey)) {
        scene.load.image(storyScene.imageKey, `${memory.basePath}${memory.scenes[index].image}`);
      }
    });
    if (resolved.ending?.imageKey && !scene.textures.exists(resolved.ending.imageKey)) {
      scene.load.image(resolved.ending.imageKey, `${memory.basePath}${memory.ending.image}`);
    }
    await this.startLoader(scene);
    return resolved;
  }

  static dataKey(path, index) {
    return `memory-data-${index}-${path.replace(/[^a-z0-9]/gi, '-')}`;
  }

  static startLoader(scene) {
    if (scene.load.list.size === 0) return Promise.resolve();
    return new Promise((resolve) => {
      scene.load.once(Phaser.Loader.Events.COMPLETE, resolve);
      scene.load.start();
    });
  }
}
