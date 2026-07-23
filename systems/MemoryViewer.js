import Phaser from 'phaser';
import Typewriter from './Typewriter.js';

const POLAROID_WIDTH = 360;
const POLAROID_HEIGHT = 460;
const IMAGE_MAX_WIDTH = 316;
const IMAGE_MAX_HEIGHT = 330;
const TALL_IMAGE_VIEW_HEIGHT = 290;

// Reusable, data-driven viewer. A memory only supplies title, image, and caption.
export default class MemoryViewer {
  constructor(scene, memory) {
    this.scene = scene;
    this.memory = memory;
    this.textureKey = memory.imageKey ?? `memory-image-${memory.id}`;
  }

  async open() {
    await this.ensureImageLoaded();
    this.createView();
    await Promise.all([
      this.tween(this.backdrop, { alpha: 0.88 }, 450),
      this.tween(
        this.polaroid,
        { y: this.scene.scale.height / 2, alpha: 1, scale: 1 },
        650,
        'Back.easeOut',
      ),
    ]);
    await this.typewriter.write(this.memory.caption ?? '');
    this.prompt.setVisible(true);
    await this.waitForAdvance();
    this.prompt.setVisible(false);
    await this.tween(
      this.polaroid,
      { y: this.scene.scale.height + 280, alpha: 0, scale: 0.96 },
      500,
      'Sine.easeIn',
    );
    await this.tween(this.backdrop, { alpha: 0 }, 450);
    this.container.destroy(true);
  }

  createView() {
    const { width, height } = this.scene.scale;
    this.container = this.scene.add.container(0, 0).setScrollFactor(0).setDepth(3000);
    this.backdrop = this.scene.add.rectangle(width / 2, height / 2, width, height, 0x000000, 0)
      .setInteractive();
    this.polaroid = this.scene.add.container(width / 2, height + 280).setAlpha(0).setScale(0.9);
    const frame = this.scene.add.rectangle(0, 0, POLAROID_WIDTH, POLAROID_HEIGHT, 0xffffff)
      .setStrokeStyle(3, 0xd8d8d8);
    const title = this.scene.add.text(0, -POLAROID_HEIGHT / 2 + 18, this.memory.title ?? '', {
      fontFamily: 'Arial, sans-serif', fontSize: '25px', color: '#222222',
      align: 'center', wordWrap: { width: POLAROID_WIDTH - 34 },
    }).setOrigin(0.5, 0);

    const image = this.createMemoryImage();
    const caption = this.scene.add.text(-POLAROID_WIDTH / 2 + 22, 164, '', {
      fontFamily: 'Arial, sans-serif', fontSize: '19px', color: '#222222',
      wordWrap: { width: POLAROID_WIDTH - 44 }, align: 'center',
    }).setOrigin(0, 0);
    this.prompt = this.scene.add.text(
      0,
      213,
      this.isScrollableImage ? 'Scroll / ↑ ↓ to read  •  Enter / Space to continue' : 'Enter / Space / Click',
      {
      fontFamily: 'Arial, sans-serif', fontSize: '14px', color: '#555555',
      },
    ).setOrigin(0.5).setVisible(false);

    this.polaroid.add([frame, image, title, caption, this.prompt]);
    this.container.add([this.backdrop, this.polaroid]);
    this.typewriter = new Typewriter(this.scene, caption, 32);
  }

  createMemoryImage() {
    if (!this.scene.textures.exists(this.textureKey)) {
      return this.scene.add.rectangle(0, -15, IMAGE_MAX_WIDTH, IMAGE_MAX_HEIGHT, 0xdddddd)
        .setStrokeStyle(2, 0x888888);
    }

    const image = this.scene.add.image(0, -15, this.textureKey);
    const fittedScale = Math.min(IMAGE_MAX_WIDTH / image.width, IMAGE_MAX_HEIGHT / image.height);
    const isTallScreenshot = image.height / image.width > IMAGE_MAX_HEIGHT / IMAGE_MAX_WIDTH * 1.25;
    if (!isTallScreenshot) return image.setScale(fittedScale);

    // Tall phone screenshots become illegible when their complete height is
    // squeezed into the frame. Show them at full viewport width and scroll the
    // original texture instead, preserving its pixels and aspect ratio.
    const readableScale = IMAGE_MAX_WIDTH / image.width;
    this.isScrollableImage = true;
    this.memoryImage = image.setScale(readableScale).setY(180);
    this.cropHeight = Math.min(image.height, Math.floor(TALL_IMAGE_VIEW_HEIGHT / readableScale));
    this.cropY = 0;
    this.maxCropY = image.height - this.cropHeight;
    this.updateImageCrop();
    return image;
  }

  updateImageCrop() {
    this.memoryImage?.setCrop(0, this.cropY, this.memoryImage.width, this.cropHeight);
  }

  scrollImage(direction) {
    if (!this.isScrollableImage) return;
    this.cropY = Phaser.Math.Clamp(this.cropY + direction * Math.round(this.cropHeight * 0.22), 0, this.maxCropY);
    this.updateImageCrop();
  }

  ensureImageLoaded() {
    if (!this.memory.image || this.scene.textures.exists(this.textureKey)) return Promise.resolve();

    return new Promise((resolve) => {
      let failed = false;
      const onError = (file) => {
        if (file.key === this.textureKey) failed = true;
      };
      this.scene.load.on(Phaser.Loader.Events.FILE_LOAD_ERROR, onError);
      this.scene.load.once(Phaser.Loader.Events.COMPLETE, () => {
        this.scene.load.off(Phaser.Loader.Events.FILE_LOAD_ERROR, onError);
        if (failed) console.warn(`Memory image could not be loaded: ${this.memory.image}`);
        resolve();
      });
      this.scene.load.image(this.textureKey, this.memory.image);
      this.scene.load.start();
    });
  }

  waitForAdvance() {
    return new Promise((resolve) => {
      const keyboard = this.scene.input.keyboard;
      const finish = () => {
        keyboard.off('keydown', onKeyDown);
        this.scene.input.off('wheel', onWheel);
        this.scene.input.off('pointerdown', finish);
        resolve();
      };
      const onKeyDown = (event) => {
        if (this.isScrollableImage && (event.key === 'ArrowDown' || event.key === 'ArrowUp')) {
          event.preventDefault();
          this.scrollImage(event.key === 'ArrowDown' ? 1 : -1);
          return;
        }
        if (event.key === 'Enter' || event.key === ' ' || event.code === 'Space') finish();
      };
      const onWheel = (_pointer, _objects, _deltaX, deltaY) => {
        if (this.isScrollableImage) this.scrollImage(deltaY > 0 ? 1 : -1);
      };
      keyboard.on('keydown', onKeyDown);
      this.scene.input.on('wheel', onWheel);
      this.scene.input.once('pointerdown', finish);
    });
  }

  tween(targets, properties, duration, ease = 'Sine.easeInOut') {
    return new Promise((resolve) => {
      this.scene.tweens.add({ targets, ...properties, duration, ease, onComplete: resolve });
    });
  }
}
