export default class Typewriter {
  constructor(scene, textObject, characterDelay = 35) {
    this.scene = scene;
    this.textObject = textObject;
    this.characterDelay = characterDelay;
    this.timer = null;
  }

  write(message) {
    this.stop();
    this.textObject.setText('');

    return new Promise((resolve) => {
      let index = 0;
      if (!message) {
        resolve();
        return;
      }

      let finished = false;
      const finish = () => {
        if (finished) return;
        finished = true;
        this.textObject.setText(message);
        this.timer?.remove(false);
        this.timer = null;
        this.removeSkipListeners();
        this.resolveWrite = null;
        resolve();
      };
      this.resolveWrite = finish;
      this.onSkipKey = (event) => {
        if (event.key !== 'Enter' && event.key !== ' ' && event.code !== 'Space') return;
        event.preventDefault();
        finish();
      };
      this.onSkipPointer = () => finish();
      this.scene.input.keyboard.on('keydown', this.onSkipKey);
      this.scene.input.on('pointerdown', this.onSkipPointer);

      this.timer = this.scene.time.addEvent({
        delay: this.characterDelay,
        repeat: message.length - 1,
        callback: () => {
          index += 1;
          this.textObject.setText(message.slice(0, index));
          if (index === message.length) finish();
        },
      });
    });
  }

  stop() {
    this.timer?.remove(false);
    this.timer = null;
    this.removeSkipListeners();
    const resolve = this.resolveWrite;
    this.resolveWrite = null;
    resolve?.();
  }

  removeSkipListeners() {
    if (this.onSkipKey) this.scene.input.keyboard.off('keydown', this.onSkipKey);
    if (this.onSkipPointer) this.scene.input.off('pointerdown', this.onSkipPointer);
    this.onSkipKey = null;
    this.onSkipPointer = null;
  }
}
