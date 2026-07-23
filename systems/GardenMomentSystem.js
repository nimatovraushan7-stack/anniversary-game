// Shared full-screen presentation for peaceful, replayable Garden interactions.
export default class GardenMomentSystem {
  constructor(scene, audioManager, context = {}) {
    this.scene = scene;
    this.audioManager = audioManager;
    this.context = context;
  }

  async play(moment) {
    const { width, height } = this.scene.scale;
    this.context.onEnter?.();
    this.audioManager.startGardenMomentAmbience();

    const root = this.scene.add.container(0, 0).setScrollFactor(0).setDepth(8000);
    const black = this.scene.add.rectangle(width / 2, height / 2, width, height, 0x000000, 1).setAlpha(0);
    const image = this.scene.add.image(width / 2, height / 2, moment.imageKey).setAlpha(0);
    image.setScale(Math.max(width / image.width, height / image.height));
    root.add([black, image]);

    await Promise.all([
      this.tween(black, { alpha: 1 }, 500),
      this.tween(image, { alpha: 1 }, 750),
    ]);
    await this.waitForExit(moment.duration ?? 5500);
    await Promise.all([
      this.tween(image, { alpha: 0 }, 750),
      this.tween(black, { alpha: 0 }, 850),
    ]);
    root.destroy(true);

    this.audioManager.endGardenMomentAmbience();
    this.context.onExit?.();
  }

  tween(target, properties, duration) {
    return new Promise((resolve) => {
      this.scene.tweens.add({
        targets: target, ...properties, duration, ease: 'Sine.easeInOut', onComplete: resolve,
      });
    });
  }

  wait(duration) {
    return new Promise((resolve) => this.scene.time.delayedCall(duration, resolve));
  }

  waitForExit(duration) {
    return new Promise((resolve) => {
      let finished = false;
      const finish = () => {
        if (finished) return;
        finished = true;
        timer.remove(false);
        this.scene.input.keyboard.off('keydown', onKeyDown);
        resolve();
      };
      const onKeyDown = (event) => {
        if (event.key !== 'Enter' && event.key !== 'Escape') return;
        event.preventDefault();
        finish();
      };
      const timer = this.scene.time.delayedCall(duration, finish);
      this.scene.input.keyboard.on('keydown', onKeyDown);
    });
  }
}
