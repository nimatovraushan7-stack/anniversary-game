// Reuses the supplied full-screen interaction artwork for affection scenes.
export default class FinalWalkSystem {
  constructor(scene, data, options = {}) {
    this.scene = scene;
    this.data = data ?? {};
    this.onComplete = options.onComplete ?? (() => {});
  }

  async playKiss() {
    const view = this.createArtworkView('npc-kiss-scene');
    const prompt = this.scene.add.text(
      this.scene.scale.width / 2,
      this.scene.scale.height - 42,
      'Press Enter to return',
      {
        fontFamily: 'Georgia, Times New Roman, serif',
        fontSize: '20px',
        color: '#ffffff',
        backgroundColor: '#00000099',
        padding: { x: 12, y: 7 },
      },
    ).setOrigin(0.5).setScrollFactor(0).setDepth(4901).setAlpha(0);
    await this.fadeArtworkIn(view, 0.018, 260);
    await this.tween(prompt, { alpha: 1 }, 160);
    await this.waitForEnter();
    await this.tween([view.image, view.backdrop, prompt], { alpha: 0 }, 220);
    prompt.destroy();
    view.root.destroy(true);
  }

  async playHug() {
    const view = this.createArtworkView('npc-hug-scene');
    await this.fadeArtworkIn(view, 0.025);
    this.createPetals();
    await this.wait(4200);
    await this.finishEnding(view);
  }

  createArtworkView(textureKey) {
    const { width, height } = this.scene.scale;
    const root = this.scene.add.container(0, 0).setScrollFactor(0).setDepth(4800);
    const backdrop = this.scene.add.rectangle(width / 2, height / 2, width, height, 0x000000, 0)
      .setScrollFactor(0);
    const image = this.scene.add.image(width / 2, height / 2, textureKey)
      .setScrollFactor(0)
      .setAlpha(0);
    const baseScale = Math.max(width / image.width, height / image.height);
    image.setScale(baseScale);
    root.add([backdrop, image]);
    return { root, backdrop, image, baseScale };
  }

  async fadeArtworkIn(view, zoomAmount, duration = 850) {
    await Promise.all([
      this.tween(view.backdrop, { alpha: 1 }, Math.min(duration, 650)),
      this.tween(view.image, { alpha: 1 }, duration),
    ]);
    this.scene.tweens.add({
      targets: view.image,
      scale: view.baseScale * (1 + zoomAmount),
      duration: 6500,
      ease: 'Sine.easeInOut',
    });
  }

  createPetals() {
    const { width, height } = this.scene.scale;
    this.petals = this.scene.add.particles(width / 2, height + 20, '__WHITE', {
      tint: [0xffb7cc, 0xffd5df, 0xffffff],
      lifespan: { min: 2600, max: 4200 },
      x: { min: -width / 2, max: width / 2 },
      speedX: { min: -28, max: 28 },
      speedY: { min: -85, max: -38 },
      rotate: { start: 0, end: 260 },
      scaleX: { start: 0.1, end: 0.03 },
      scaleY: { start: 0.045, end: 0.015 },
      alpha: { start: 0.8, end: 0 },
      frequency: 85,
      quantity: 2,
    }).setScrollFactor(0).setDepth(4900);
  }

  async finishEnding(view) {
    const { width, height } = this.scene.scale;
    const blackout = this.scene.add.rectangle(width / 2, height / 2, width, height, 0x000000, 0)
      .setScrollFactor(0)
      .setDepth(5000);
    await this.tween(blackout, { alpha: 0.62 }, 1300);
    this.petals?.stop();

    const endingText = this.scene.add.text(width / 2, height / 2, 'Happy Anniversary ❤️\n\nI love you.\n\n— Raushan', {
      fontFamily: 'Georgia, Times New Roman, serif', fontSize: '32px', color: '#ffffff',
      align: 'center', lineSpacing: 8,
    }).setOrigin(0.5).setScrollFactor(0).setDepth(5001).setAlpha(0);
    await this.tween(endingText, { alpha: 1 }, 1000);
    await this.wait(3500);
    await this.tween(endingText, { alpha: 0 }, 800);

    const credits = this.scene.add.text(width / 2, height / 2, this.data.credits ?? '', {
      fontFamily: 'Georgia, Times New Roman, serif', fontSize: '27px', color: '#ffffff',
      align: 'center', lineSpacing: 8,
    }).setOrigin(0.5).setScrollFactor(0).setDepth(5001).setAlpha(0);
    await this.tween(credits, { alpha: 1 }, 900);
    await this.wait(5000);
    await this.tween(credits, { alpha: 0 }, 900);
    this.onComplete();
    await this.tween([blackout, view.image, view.backdrop], { alpha: 0 }, 650);
    credits.destroy();
    endingText.destroy();
    blackout.destroy();
    this.petals?.destroy();
    view.root.destroy(true);
  }

  waitForEnter() {
    return new Promise((resolve) => {
      const keyboard = this.scene.input.keyboard;
      const continueKey = (event) => {
        if (event.key !== 'Enter') return;
        event.preventDefault();
        keyboard.off('keydown', continueKey);
        resolve();
      };
      keyboard.on('keydown', continueKey);
    });
  }

  tween(targets, properties, duration) {
    return new Promise((resolve) => {
      this.scene.tweens.add({ targets, ...properties, duration, ease: 'Sine.easeInOut', onComplete: resolve });
    });
  }

  wait(duration) {
    return new Promise((resolve) => this.scene.time.delayedCall(duration, resolve));
  }
}
