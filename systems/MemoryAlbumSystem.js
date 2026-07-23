export default class MemoryAlbumSystem {
  constructor(scene, chapters) {
    this.scene = scene;
    this.chapters = chapters;
  }

  open() {
    this.createMenu();
    return new Promise((resolve) => {
      this.resolve = resolve;
      this.onKeyDown = (event) => {
        if (event.key === 'ArrowDown') this.select(this.selectedIndex + 1);
        if (event.key === 'ArrowUp') this.select(this.selectedIndex - 1);
        if (event.key === 'Enter') this.choose(this.options[this.selectedIndex].value);
        if (event.key === 'Escape') this.choose(null);
      };
      this.scene.input.keyboard.on('keydown', this.onKeyDown);
    });
  }

  createMenu() {
    const { width, height } = this.scene.scale;
    this.root = this.scene.add.container(0, 0).setScrollFactor(0).setDepth(4500);
    const backdrop = this.scene.add.rectangle(width / 2, height / 2, width, height, 0x000000, 0.82)
      .setInteractive();
    const panel = this.scene.add.rectangle(width / 2, height / 2, 560, 450, 0x201824, 0.98)
      .setStrokeStyle(2, 0xd7b766);
    const title = this.scene.add.text(width / 2, 54, '📖  Memories', {
      fontFamily: 'Georgia, serif', fontSize: '32px', color: '#fff0c7',
    }).setOrigin(0.5);
    this.root.add([backdrop, panel, title]);

    this.options = this.chapters.map((memory) => ({
      label: `Chapter ${this.toRoman(memory.chapter ?? memory.id)}\n${memory.chapterTitle ?? memory.title}`,
      value: { type: 'chapter', memory },
    }));
    this.options.push({ label: '💌  Anniversary Letter', value: { type: 'letter' } });
    this.optionTexts = this.options.map((option, index) => {
      const y = 115 + index * 78;
      const text = this.scene.add.text(width / 2, y, option.label, {
        fontFamily: 'Georgia, serif', fontSize: '20px', color: '#e5dce8',
        align: 'center', backgroundColor: '#35283b', padding: { x: 22, y: 8 },
      }).setOrigin(0.5).setInteractive({ useHandCursor: true });
      text.on('pointerup', () => this.choose(option.value));
      this.root.add(text);
      return text;
    });
    const close = this.scene.add.text(width / 2, height - 45, 'Esc to close', {
      fontFamily: 'Arial, sans-serif', fontSize: '14px', color: '#b9aebd',
    }).setOrigin(0.5);
    this.root.add(close);
    this.selectedIndex = 0;
    this.select(0);
  }

  select(index) {
    this.selectedIndex = (index + this.options.length) % this.options.length;
    this.optionTexts.forEach((text, optionIndex) => {
      text.setColor(optionIndex === this.selectedIndex ? '#fff0a8' : '#e5dce8');
    });
  }

  choose(value) {
    if (!this.resolve) return;
    this.scene.input.keyboard.off('keydown', this.onKeyDown);
    this.root.destroy(true);
    const resolve = this.resolve;
    this.resolve = null;
    resolve(value);
  }

  toRoman(value) {
    const romans = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII'];
    return romans[value - 1] ?? String(value);
  }
}
