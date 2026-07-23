import Phaser from 'phaser';
import { AudioSettings } from './AudioSettings.js';

export default class GardenPlacementDebugTool {
  constructor(scene, audioManager = null) {
    this.scene = scene;
    this.audioManager = audioManager;
    this.entries = new Map();
    this.enabled = false;
    this.selected = null;
    this.onF1 = (event) => {
      event.preventDefault();
      this.setEnabled(!this.enabled);
    };
    this.onCopy = (event) => {
      if (!this.enabled) return;
      event.preventDefault();
      this.copyLayout();
    };
    this.onSave = (event) => {
      if (!this.enabled || !event.ctrlKey) return;
      event.preventDefault();
      if (this.audioDebugEnabled) this.copyAudioSettings();
      else this.copyLayout();
    };
    this.onKeyDown = (event) => this.moveSelected(event);
    this.onF2 = (event) => {
      if (!this.enabled) return;
      event.preventDefault();
      this.setAudioDebugEnabled(!this.audioDebugEnabled);
    };
    scene.input.keyboard.on('keydown-F1', this.onF1);
    scene.input.keyboard.on('keydown-C', this.onCopy);
    scene.input.keyboard.on('keydown-S', this.onSave);
    scene.input.keyboard.on('keydown-F2', this.onF2);
    scene.input.keyboard.on('keydown', this.onKeyDown);
    scene.events.once('shutdown', () => this.destroy());
  }

  register(id, type, getPosition, setPosition, getState = null) {
    this.unregister(id);
    const position = getPosition();
    const handle = this.scene.add.circle(position.x, position.y, 22, 0x00ffff, 0.18)
      .setStrokeStyle(2, 0x00ffff)
      .setDepth(6000)
      .setVisible(this.enabled)
      .setInteractive({ useHandCursor: true });
    const label = this.scene.add.text(position.x, position.y - 32, '', {
      fontFamily: 'monospace', fontSize: '13px', color: '#ffffff',
      backgroundColor: '#004c55', padding: { x: 4, y: 2 },
    }).setOrigin(0.5).setDepth(6001).setVisible(this.enabled);
    const entry = { id, type, getPosition, setPosition, getState, handle, label };
    handle.on('pointerdown', () => this.select(entry));
    handle.on('drag', (_pointer, dragX, dragY) => {
      if (!this.enabled) return;
      this.select(entry);
      this.setEntryPosition(entry, Math.round(dragX), Math.round(dragY));
    });
    this.scene.input.setDraggable(handle);
    this.entries.set(id, entry);
    return entry;
  }

  unregister(id) {
    const entry = this.entries.get(id);
    if (!entry) return;
    entry.handle.destroy();
    entry.label.destroy();
    this.entries.delete(id);
    if (this.selected === entry) this.selected = null;
  }

  setEnabled(enabled) {
    this.enabled = enabled;
    if (!enabled) this.selected = null;
    this.entries.forEach((entry) => {
      entry.handle.setVisible(enabled);
      entry.label.setVisible(enabled);
    });
    if (!enabled) this.setAudioDebugEnabled(false);
  }

  select(entry) {
    this.selected = entry;
  }

  update() {
    if (!this.enabled) return;
    this.entries.forEach((entry) => {
      const position = entry.getPosition();
      entry.handle.setPosition(position.x, position.y);
      entry.handle.setStrokeStyle(3, entry === this.selected ? 0xffff00 : 0x00ffff);
      entry.label
        .setPosition(position.x, position.y - 32)
        .setText([
          `${entry.id}  x:${Math.round(position.x)} y:${Math.round(position.y)}`,
          entry.getState?.(),
        ].filter(Boolean).join('\n'));
    });
  }

  moveSelected(event) {
    if (this.audioDebugEnabled && this.adjustAudio(event)) return;
    if (!this.enabled || !this.selected) return;
    const directions = ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'];
    if (!directions.includes(event.key)) return;
    event.preventDefault();
    const step = event.shiftKey ? 10 : 1;
    const position = this.selected.getPosition();
    const dx = (Number(event.key === 'ArrowRight') - Number(event.key === 'ArrowLeft')) * step;
    const dy = (Number(event.key === 'ArrowDown') - Number(event.key === 'ArrowUp')) * step;
    this.setEntryPosition(this.selected, position.x + dx, position.y + dy);
  }

  setAudioDebugEnabled(enabled) {
    this.audioDebugEnabled = enabled;
    if (!this.audioDebugText) {
      this.audioNames = Object.keys(AudioSettings);
      this.audioSelection = 0;
      this.audioDebugText = this.scene.add.text(18, 150, '', {
        fontFamily: 'monospace', fontSize: '16px', color: '#ffffff',
        backgroundColor: '#000000dd', padding: { x: 12, y: 10 }, lineSpacing: 5,
      }).setScrollFactor(0).setDepth(7000);
    }
    this.audioDebugText.setVisible(enabled);
    this.updateAudioDebugText();
  }

  adjustAudio(event) {
    if (event.key === 'ArrowUp' || event.key === 'ArrowDown') {
      event.preventDefault();
      const delta = event.key === 'ArrowDown' ? 1 : -1;
      this.audioSelection = (this.audioSelection + delta + this.audioNames.length) % this.audioNames.length;
      this.updateAudioDebugText();
      return true;
    }
    if (!['ArrowLeft', 'ArrowRight', '-', '+', '='].includes(event.key)) return false;
    event.preventDefault();
    const name = this.audioNames[this.audioSelection];
    const increase = ['ArrowRight', '+', '='].includes(event.key);
    AudioSettings[name] = Phaser.Math.Clamp(AudioSettings[name] + (increase ? 0.01 : -0.01), 0, 1);
    this.audioManager?.applyVolumes();
    this.updateAudioDebugText();
    return true;
  }

  updateAudioDebugText() {
    if (!this.audioDebugText) return;
    const labels = {
      music: 'Music', birds: 'Birds', crickets: 'Crickets', river: 'River',
      footsteps: 'Footsteps', dialogue: 'Dialogue', letter: 'Letter', ding: 'Ding',
    };
    this.audioDebugText.setText([
      'AUDIO DEBUG  (F2 to close)',
      'Up/Down: select   Left/Right: volume',
      '',
      ...this.audioNames.map((name, index) => (
        `${index === this.audioSelection ? '>' : ' '} ${labels[name]}: ${Math.round(AudioSettings[name] * 100)}%`
      )),
    ]);
  }

  copyAudioSettings() {
    const output = [
      'export const AudioSettings = {',
      ...Object.entries(AudioSettings).map(([name, volume]) => `  ${name}: ${volume.toFixed(2)},`),
      '};',
    ].join('\n');
    console.log(output);
    navigator.clipboard?.writeText(output).then(() => {
      console.info('AudioSettings copied to the clipboard.');
    }).catch(() => {
      console.warn('Clipboard unavailable; AudioSettings was printed to the console.');
    });
  }

  setEntryPosition(entry, x, y) {
    entry.setPosition(x, y);
    entry.handle.setPosition(x, y);
  }

  copyLayout() {
    const get = (type) => [...this.entries.values()].find((entry) => entry.type === type);
    const format = (entry) => {
      const position = entry?.getPosition() ?? { x: 0, y: 0 };
      return `{ x: ${Math.round(position.x)}, y: ${Math.round(position.y)} }`;
    };
    const hearts = [...this.entries.values()]
      .filter((entry) => entry.type === 'heart')
      .sort((a, b) => a.id.localeCompare(b.id));
    const album = get('memoryAlbum');
    const envelope = get('envelope') ?? album;
    const interactions = [...this.entries.values()]
      .filter((entry) => entry.type === 'gardenMoment')
      .sort((a, b) => a.id.localeCompare(b.id));
    const output = [
      'const gardenLayout = {',
      `  playerSpawn: ${format(get('playerSpawn'))},`,
      '',
      `  playerNpc: ${format(get('playerNpc'))},`,
      '',
      '  hearts: [',
      ...hearts.map((entry) => `    ${format(entry)},`),
      '  ],',
      '',
      `  envelope: ${format(envelope)},`,
      '',
      `  memoryAlbum: ${format(album)},`,
      '',
      '  interactions: {',
      ...interactions.map((entry) => `    ${entry.id}: ${format(entry)},`),
      '  },',
      '};',
    ].join('\n');
    console.log(output);
    try {
      localStorage.setItem('garden-layout-debug', output);
    } catch (error) {
      console.warn('Could not persist the debug layout:', error);
    }
    navigator.clipboard?.writeText(output).catch(() => {
      console.warn('Clipboard unavailable; coordinates were printed to the console.');
    });
  }

  destroy() {
    this.scene.input.keyboard.off('keydown-F1', this.onF1);
    this.scene.input.keyboard.off('keydown-C', this.onCopy);
    this.scene.input.keyboard.off('keydown-S', this.onSave);
    this.scene.input.keyboard.off('keydown-F2', this.onF2);
    this.scene.input.keyboard.off('keydown', this.onKeyDown);
    this.audioDebugText?.destroy();
  }
}
