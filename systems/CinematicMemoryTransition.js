// Owns the journey between the Garden (reality) and a cinematic memory.
export default class CinematicMemoryTransition {
  constructor(scene, context = {}) {
    this.scene = scene;
    this.context = context;
    this.barHeight = 46;
  }

  async enter() {
    const { width, height } = this.scene.scale;
    this.hideGameplayUI();
    this.context.prompt?.setVisible(false);
    this.debugWasEnabled = this.context.debugTool?.enabled ?? false;
    this.context.debugTool?.setEnabled(false);
    AudioManager.get(this.scene).pauseAmbience();

    this.darkOverlay = this.scene.add.rectangle(
  width / 2,
  height / 2,
  width,
  height,
  0x000000,
  0
)
.setScrollFactor(0)
.setDepth(15);
    this.topBar = this.scene.add.rectangle(width / 2, -this.barHeight / 2, width, this.barHeight, 0x000000)
      .setScrollFactor(0)
      .setDepth(4000);
    this.bottomBar = this.scene.add.rectangle(
      width / 2,
      height + this.barHeight / 2,
      width,
      this.barHeight,
      0x000000,
    ).setScrollFactor(0).setDepth(4000);

    this.applyGardenBlur();
    this.createParticles();
    const heartTargets = [this.context.marker, this.context.heart].filter(Boolean);
    this.heartStates = heartTargets.map((target) => ({
      target,
      y: target.y,
      alpha: target.alpha,
      scaleX: target.scaleX,
      scaleY: target.scaleY,
    }));
    await Promise.all([
      this.tween(heartTargets, { alpha: 0.25 }, 850),
      this.tween(this.darkOverlay, { alpha: this.context.overlayAlpha ?? 0.82 }, 900),
      this.tween(this.topBar, { y: this.barHeight / 2 }, 700),
      this.tween(this.bottomBar, { y: height - this.barHeight / 2 }, 700),
    ]);
  }

  async exit() {
    const { height } = this.scene.scale;
    this.stopParticles();
    this.removeGardenBlur();
    await Promise.all([
      this.tween(this.darkOverlay, { alpha: 0 }, 750),
      this.tween(this.topBar, { y: -this.barHeight / 2 }, 700),
      this.tween(this.bottomBar, { y: height + this.barHeight / 2 }, 700),
      this.showGameplayUI(),
      this.restoreHeartTargets(),
    ]);
    this.particles?.destroy();
    this.petals?.destroy();
    this.darkOverlay.destroy();
    this.topBar.destroy();
    this.bottomBar.destroy();
    if (this.debugWasEnabled) this.context.debugTool?.setEnabled(true);
    AudioManager.get(this.scene).resumeAmbience();
  }

  async showChapterTitle(memory) {
    const { width, height } = this.scene.scale;
    const chapterNumber = memory.chapter ?? memory.id;
    const chapterTitle = memory.chapterTitle ?? memory.title ?? '';
    const container = this.scene.add.container(width / 2, height / 2)
      .setScrollFactor(0)
      .setDepth(2500)
      .setAlpha(0);
    const heading = this.scene.add.text(0, -18, `Chapter ${chapterNumber}`, {
      fontFamily: 'Arial, sans-serif', fontSize: '20px', color: '#ffb9d2',
      letterSpacing: 3,
    }).setOrigin(0.5);
    const title = this.scene.add.text(0, 20, chapterTitle, {
      fontFamily: 'Arial, sans-serif', fontSize: '38px', color: '#ffffff',
      align: 'center', wordWrap: { width: width - 120 },
    }).setOrigin(0.5);
    const line = this.scene.add.rectangle(0, 60, 220, 1, 0xffb9d2, 0.65);
    container.add([heading, title, line]);

    await this.tween(container, { alpha: 1 }, 450);
    await this.wait(1500);
    await this.tween(container, { alpha: 0 }, 450);
    container.destroy(true);
  }

  hideGameplayUI() {
    this.context.hud?.forEach((item) => {
      this.scene.tweens.add({
        targets: item,
        alpha: 0,
        duration: 200,
        onComplete: () => item.setVisible(false),
      });
    });
  }

  showGameplayUI() {
    const hud = this.context.hud ?? [];
    hud.forEach((item) => item.setVisible(true).setAlpha(0));
    return this.tween(hud, { alpha: 1 }, 650);
  }

  restoreHeartTargets() {
    return Promise.all((this.heartStates ?? [])
      .filter(({ target }) => target.active)
      .map(({ target, alpha, scaleX, scaleY }) => (
        this.tween(target, { alpha, scaleX, scaleY }, 650)
      )));
  }

  applyGardenBlur() {
    const postFX = this.context.background?.postFX;
    if (postFX?.addBlur) this.blur = postFX.addBlur(0, 1, 1, 1, 0xffffff, 2);
  }

  removeGardenBlur() {
    if (this.blur) this.context.background?.postFX?.remove(this.blur);
    this.blur = null;
  }

  createParticles() {
    const source = this.context.heart ?? this.context.marker;
    if (!source) return;
    this.particles = this.scene.add.particles(source.x, source.y, '__WHITE', {
      tint: [0xff8fbd, 0xffc1d8, 0xffffff],
      lifespan: 900,
      speed: { min: 20, max: 65 },
      angle: { min: 200, max: 340 },
      scale: { start: 0.08, end: 0 },
      alpha: { start: 0.9, end: 0 },
      frequency: 55,
      quantity: 2,
    }).setDepth(16);
    this.petals = this.scene.add.particles(source.x, source.y, '__WHITE', {
      tint: [0xff77aa, 0xffb6c9],
      lifespan: 1200,
      speedX: { min: -35, max: 35 },
      speedY: { min: -70, max: -25 },
      rotate: { start: 0, end: 180 },
      scaleX: { start: 0.12, end: 0.04 },
      scaleY: { start: 0.05, end: 0.02 },
      alpha: { start: 0.8, end: 0 },
      frequency: 100,
    }).setDepth(16);
  }

  stopParticles() {
    this.particles?.stop();
    this.petals?.stop();
  }

  tween(targets, properties, duration) {
    if (!targets || (Array.isArray(targets) && targets.length === 0)) return Promise.resolve();
    return new Promise((resolve) => {
      this.scene.tweens.add({
        targets,
        ...properties,
        duration,
        ease: 'Sine.easeInOut',
        onComplete: resolve,
      });
    });
  }

  wait(duration) {
    return new Promise((resolve) => this.scene.time.delayedCall(duration, resolve));
  }
}
import AudioManager from './AudioManager.js';
