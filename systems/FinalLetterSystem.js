import CinematicMemoryTransition from './CinematicMemoryTransition.js';
import AudioManager from './AudioManager.js';

const PAPER_WIDTH = 760;
const PAPER_HEIGHT = 450;

export default class FinalLetterSystem {
  constructor(scene, data, context = {}) {
    this.scene = scene;
    this.data = data ?? {};
    this.context = context;
    this.transition = new CinematicMemoryTransition(scene, context);
  }

  async open() {
    this.context.envelopeFloatTween?.stop();
    this.context.envelopePrompt?.setVisible(false);
    await Promise.all([
      this.transition.enter(),
      this.tween(this.context.envelope, { y: '-=38', alpha: 0 }, 850),
    ]);
    this.context.envelopeSparkles?.stop();
    this.createEnvelopeStage();
    await this.animateEnvelopeOpen();
    this.createLetterView();
    await this.animateLetterOpen();
    await this.waitForLetterEnd();
    await this.closeLetter();
    this.context.onComplete?.();
    await Promise.all([
      this.transition.exit(),
      this.tween(this.context.envelope, { y: '+=38', alpha: 1 }, 750),
    ]);
    this.context.onClosed?.();
  }

  createEnvelopeStage() {
    const { width, height } = this.scene.scale;
    this.root = this.scene.add.container(0, 0).setScrollFactor(0).setDepth(2800);
    this.stageEnvelope = this.scene.add.container(width / 2, height / 2 + 70).setAlpha(0);
    const body = this.scene.add.rectangle(0, 0, 280, 165, 0xf2dfb4)
      .setStrokeStyle(2, 0xd2aa58);
    this.flap = this.scene.add.triangle(0, -4, -140, -78, 140, -78, 0, 42, 0xe7cd96)
      .setStrokeStyle(2, 0xd2aa58);
    const seal = this.scene.add.circle(0, 18, 18, 0xb54f69).setStrokeStyle(2, 0xf2b4c5);
    this.previewPaper = this.scene.add.rectangle(0, 0, 230, 130, 0xfff8df)
      .setStrokeStyle(1, 0xd9c9a3)
      .setScale(0.92, 0.15);
    this.stageEnvelope.add([this.previewPaper, body, this.flap, seal]);
    this.root.add(this.stageEnvelope);
  }

  async animateEnvelopeOpen() {
    await this.tween(this.stageEnvelope, { alpha: 1, y: '-=20' }, 500);
    AudioManager.get(this.scene).play('letter');
    await this.tween(this.flap, { scaleY: -1, y: -70 }, 650);
    await this.tween(this.previewPaper, { y: -115, scaleX: 1, scaleY: 1 }, 750);
  }

  createLetterView() {
    const { width, height } = this.scene.scale;
    const left = (width - PAPER_WIDTH) / 2;
    const top = (height - PAPER_HEIGHT) / 2;
    this.paper = this.scene.add.container(width / 2, height / 2 + 80).setAlpha(0).setScale(0.92, 0.2);
    const shadow = this.scene.add.rectangle(7, 9, PAPER_WIDTH, PAPER_HEIGHT, 0x000000, 0.25);
    const sheet = this.scene.add.rectangle(0, 0, PAPER_WIDTH, PAPER_HEIGHT, 0xfff5d6)
      .setStrokeStyle(2, 0xd8bd80);
    const warmLight = this.scene.add.rectangle(0, -PAPER_HEIGHT / 2 + 28, PAPER_WIDTH - 20, 55, 0xffdf9a, 0.1);
    this.paper.add([shadow, sheet, warmLight]);
    this.root.add(this.paper);

    this.viewportTop = top + 28;
    this.viewportBottom = top + PAPER_HEIGHT - 42;
    this.letterTextStyle = {
      fontFamily: 'Georgia, Times New Roman, serif',
      fontSize: '19px',
      color: '#3b2b24',
      lineSpacing: 7,
      wordWrap: { width: PAPER_WIDTH - 84 },
    };
    this.pages = this.createPages(this.data.content ?? '');
    this.currentPage = 0;
    this.letterText = this.scene.add.text(left + 42, this.viewportTop, this.pages[0] ?? '', this.letterTextStyle)
      .setScrollFactor(0)
      .setDepth(2802)
      .setAlpha(0);

    this.continuePrompt = this.scene.add.text(width / 2, top + PAPER_HEIGHT - 22, '', {
      fontFamily: 'Georgia, serif', fontSize: '15px', color: '#5b4633',
    }).setOrigin(0.5).setScrollFactor(0).setDepth(2803);
    this.updatePagePrompt();
  }

  createPages(content) {
    const paragraphs = content.split('\n\n');
    const pages = [];
    let current = [];
    const measure = this.scene.add.text(-10000, -10000, '', this.letterTextStyle).setVisible(false);
    const availableHeight = this.viewportBottom - this.viewportTop;

    paragraphs.forEach((paragraph) => {
      const candidate = [...current, paragraph];
      measure.setText(candidate.join('\n\n'));
      if (current.length > 0 && measure.height > availableHeight) {
        pages.push(current.join('\n\n'));
        current = [paragraph];
      } else {
        current = candidate;
      }
    });
    if (current.length > 0) pages.push(current.join('\n\n'));
    measure.destroy();
    return pages.length ? pages : [''];
  }

  async animateLetterOpen() {
    await this.tween(this.stageEnvelope, { alpha: 0, y: '+=45' }, 400);
    await this.tween(this.paper, { alpha: 1, y: this.scene.scale.height / 2, scaleX: 1, scaleY: 1 }, 800);
    await this.tween(this.letterText, { alpha: 1 }, 400);
  }

  waitForLetterEnd() {
    return new Promise((resolve) => {
      this.resolveLetter = resolve;
      this.onWheel = (_pointer, _objects, _dx, deltaY) => this.changePage(deltaY > 0 ? 1 : -1);
      this.onPointer = () => {
        if (!this.isLastPage()) this.changePage(1);
      };
      this.onKeyDown = (event) => {
        if (event.key === 'ArrowDown' || event.key === 'PageDown') this.changePage(1);
        if (event.key === 'ArrowUp' || event.key === 'PageUp') this.changePage(-1);
        if ((event.key === ' ' || event.code === 'Space') && !this.isLastPage()) this.changePage(1);
        if (event.key === 'Enter') {
          if (this.isLastPage()) this.finishReading();
          else this.changePage(1);
        }
      };
      this.scene.input.on('wheel', this.onWheel);
      this.scene.input.on('pointerdown', this.onPointer);
      this.scene.input.keyboard.on('keydown', this.onKeyDown);
    });
  }

  async changePage(direction) {
    if (this.pageChanging) return;
    const nextPage = Math.max(0, Math.min(this.pages.length - 1, this.currentPage + direction));
    if (nextPage === this.currentPage) return;
    this.pageChanging = true;
    await this.tween(this.letterText, { alpha: 0 }, 160);
    this.currentPage = nextPage;
    this.letterText.setText(this.pages[this.currentPage]);
    this.updatePagePrompt();
    await this.tween(this.letterText, { alpha: 1 }, 220);
    this.pageChanging = false;
  }

  isLastPage() {
    return this.currentPage === this.pages.length - 1;
  }

  updatePagePrompt() {
    const page = `${this.currentPage + 1} / ${this.pages.length}`;
    this.continuePrompt.setText(
      this.isLastPage()
        ? `Press Enter to continue     ${page}`
        : `Enter / Space / Click     ${page}`,
    );
  }

  finishReading() {
    this.scene.input.off('wheel', this.onWheel);
    this.scene.input.off('pointerdown', this.onPointer);
    this.scene.input.keyboard.off('keydown', this.onKeyDown);
    this.resolveLetter?.();
    this.resolveLetter = null;
  }

  async closeLetter() {
    this.continuePrompt.setVisible(false);
    await this.tween(this.letterText, { alpha: 0 }, 300);
    await this.tween(this.paper, { scaleY: 0.22, y: '+=75', alpha: 0 }, 700);
    this.stageEnvelope.setAlpha(1);
    await this.tween(this.previewPaper, { y: 0, scaleX: 0.92, scaleY: 0.15 }, 550);
    await this.tween(this.flap, { scaleY: 1, y: -4 }, 600);
    await this.tween(this.stageEnvelope, { alpha: 0 }, 400);
    this.root.destroy(true);
    this.letterText.destroy();
    this.continuePrompt.destroy();
  }

  tween(targets, properties, duration) {
    return new Promise((resolve) => {
      this.scene.tweens.add({
        targets, ...properties, duration, ease: 'Sine.easeInOut', onComplete: resolve,
      });
    });
  }

  wait(duration) {
    return new Promise((resolve) => this.scene.time.delayedCall(duration, resolve));
  }
}
