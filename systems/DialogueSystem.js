import Typewriter from './Typewriter.js';
import PortraitResolver from './PortraitResolver.js';
import AudioManager from './AudioManager.js';

// Intro and memories import this same preset so the cinematic layout cannot drift.
export const CINEMATIC_DIALOGUE_OPTIONS = Object.freeze({ cinematic: true });

export default class DialogueSystem {
  constructor(scene, dialogue, options = {}) {
    this.scene = scene;
    this.dialogue = Array.isArray(dialogue) ? dialogue : [];
    this.cinematic = options.cinematic ?? false;
    this.boxHeight = options.boxHeight ?? (this.cinematic ? 144 : 224);
    this.bottomMargin = options.bottomMargin ?? (this.cinematic ? 52 : 0);
    this.portraitHeight = options.portraitHeight ?? (this.cinematic ? 200 : 192);
    this.portraits = new PortraitResolver(scene, options.fallbackPortraits);

    this.createDialogueUI(options);
    this.typewriter = new Typewriter(scene, this.bodyText, options.characterDelay);
    this.indicatorTween = null;
    this.sceneImage = null;
  }

  createDialogueUI(options) {
    const { width, height } = this.scene.scale;
    const boxLeft = this.cinematic ? 88 : 0;
    const boxWidth = this.cinematic ? width - 110 : width;
    const boxTop = height - this.bottomMargin - this.boxHeight;
    const boxBottom = height - this.bottomMargin;
    const radius = options.cornerRadius ?? 18;

    // Sits above the Garden transition but below scene illustrations. This keeps
    // uncovered edges subdued without darkening the memory artwork itself.
    if (this.cinematic) {
      this.dialogueBackdrop = this.scene.add.rectangle(
        width / 2,
        height / 2,
        width,
        height,
        0x000000,
        1,
      ).setScrollFactor(0).setDepth(18).setAlpha(0);
    }

    this.container = this.scene.add.container(0, this.boxHeight + this.bottomMargin)
      .setDepth(20)
      .setScrollFactor(0)
      .setVisible(false);
    const shadow = this.scene.add.graphics()
      .fillStyle(0x000000, 0.32)
      .fillRoundedRect(boxLeft + 5, boxTop + 7, boxWidth, this.boxHeight, radius);
    const box = this.scene.add.graphics()
      .fillStyle(0x120f19, this.cinematic ? 0.78 : 0.86)
      .fillRoundedRect(boxLeft, boxTop, boxWidth, this.boxHeight, radius)
      .lineStyle(1, 0xffffff, 0.14)
      .strokeRoundedRect(boxLeft, boxTop, boxWidth, this.boxHeight, radius);

    const portraitX = this.cinematic ? 20 : 16;
    this.portrait = this.scene.add.image(portraitX, boxBottom, '__MISSING')
      .setOrigin(0, 1)
      .setVisible(false);
    const textLeft = this.cinematic ? 220 : Math.round(width * 0.22) + 12;
    this.speakerText = this.scene.add.text(textLeft, boxTop + 18, '', {
      fontFamily: 'Arial, sans-serif', fontSize: '17px', color: '#ffb6c1',
    });
    this.bodyText = this.scene.add.text(textLeft, boxTop + 49, '', {
      fontFamily: 'Arial, sans-serif', fontSize: this.cinematic ? '21px' : '24px',
      color: '#ffffff', wordWrap: { width: width - textLeft - 40 },
    });
    this.advanceIndicator = this.scene.add.text(boxLeft + boxWidth - 18, boxBottom - 16, '\u25B6', {
      fontFamily: 'Arial, sans-serif', fontSize: '20px', color: '#ffffff',
    }).setOrigin(1).setVisible(false);
    this.container.add([shadow, box, this.portrait, this.speakerText, this.bodyText, this.advanceIndicator]);
  }

  async play() {
    await this.show();
    for (const line of this.dialogue) {
      await this.showSceneImage(line.imageKey);
      this.setSpeaker(line);
      this.hideAdvanceIndicator();
      const audio = AudioManager.get(this.scene);
      audio.play('dialogue');
      await this.typewriter.write(line.text ?? '');
      audio.stop('dialogue');
      this.showAdvanceIndicator();
      await this.waitForAdvance();
    }
    this.hideAdvanceIndicator();
    await this.hideSceneImage();
    await this.hide();
  }

  async showSceneImage(textureKey) {
    if (this.sceneImage?.texture.key === textureKey) return;
    await this.hideSceneImage();
    if (!textureKey || !this.scene.textures.exists(textureKey)) return;

    const { width, height } = this.scene.scale;
    this.sceneImage = this.scene.add.image(width / 2, height / 2, textureKey)
      .setScrollFactor(0)
      .setDepth(19)
      .setAlpha(0);
    const baseScale = Math.min((width - 40) / this.sceneImage.width, (height - 92) / this.sceneImage.height);
    this.sceneImage.setScale(baseScale);
    await this.tween(this.sceneImage, { alpha: 1, scale: baseScale * 1.02 }, 420);
  }

  async hideSceneImage() {
    if (!this.sceneImage) return;
    const image = this.sceneImage;
    this.sceneImage = null;
    await this.tween(image, { alpha: 0 }, 320);
    image.destroy();
  }

  setSpeaker(line) {
    this.speakerText.setText(line.speaker ? String(line.speaker).toUpperCase() : '');
    const texture = this.portraits.resolve(line.speaker, line.portrait);
    if (!texture) {
      this.portrait.setVisible(false);
      return;
    }
    this.portrait.setTexture(texture);
    this.portrait.setScale(this.portraitHeight / this.portrait.height).setVisible(true);
  }

  showAdvanceIndicator() {
    this.advanceIndicator.setAlpha(1).setVisible(true);
    this.indicatorTween = this.scene.tweens.add({
      targets: this.advanceIndicator, alpha: 0.2, duration: 450, yoyo: true, repeat: -1,
    });
  }

  hideAdvanceIndicator() {
    this.indicatorTween?.stop();
    this.indicatorTween = null;
    this.advanceIndicator.setVisible(false);
  }

  waitForAdvance() {
    return new Promise((resolve) => {
      const keyboard = this.scene.input.keyboard;
      const finish = () => {
        keyboard.off('keydown-ENTER', finish);
        keyboard.off('keydown-SPACE', finish);
        this.scene.input.off('pointerdown', finish);
        resolve();
      };
      keyboard.once('keydown-ENTER', finish);
      keyboard.once('keydown-SPACE', finish);
      this.scene.input.once('pointerdown', finish);
    });
  }

  show() {
    this.container.setVisible(true);
    return Promise.all([
      this.tween(this.container, { y: 0 }, 380),
      this.dialogueBackdrop ? this.tween(this.dialogueBackdrop, { alpha: 0.78 }, 380) : Promise.resolve(),
    ]);
  }

  hide() {
    return Promise.all([
      this.tween(this.container, { y: this.boxHeight + this.bottomMargin }, 380),
      this.dialogueBackdrop ? this.tween(this.dialogueBackdrop, { alpha: 0 }, 380) : Promise.resolve(),
    ]);
  }

  tween(targets, properties, duration) {
    return new Promise((resolve) => {
      this.scene.tweens.add({
        targets, ...properties, duration, ease: 'Sine.easeInOut', onComplete: resolve,
      });
    });
  }

  destroy() {
    this.hideAdvanceIndicator();
    this.typewriter.stop();
    AudioManager.get(this.scene).stop('dialogue');
    this.sceneImage?.destroy();
    this.dialogueBackdrop?.destroy();
    this.container.destroy(true);
  }
}
