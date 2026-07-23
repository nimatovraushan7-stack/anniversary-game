import Phaser from 'phaser';

const HANDLE_SIZE = 14;
const MIN_SIZE = 20;
const HITBOX_STEP = 2;

export default class ColliderDebugTool {
  constructor(scene, colliders, player) {
    this.scene = scene;
    this.colliders = colliders;
    this.player = player;
    this.enabled = false;
    this.hitboxEditEnabled = false;
    this.selected = null;

    this.graphics = scene.add.graphics().setDepth(1000);
    this.labels = colliders.map(({ data }) => this.createText(data.name).setOrigin(0.5));
    this.colliderValues = this.createText('').setOrigin(0.5, 1);
    this.playerValues = this.createText('').setOrigin(0.5, 1);
    this.handles = this.createHandles();

    this.setupPointerInput();
    this.setupKeyboardInput();
    this.setEnabled(false);
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.destroy());
  }

  createText(text) {
    return this.scene.add.text(0, 0, text, {
      fontFamily: 'monospace', fontSize: '14px', color: '#ffffff',
      backgroundColor: '#700000', padding: { x: 4, y: 2 },
    }).setDepth(1001).setVisible(false);
  }

  createHandles() {
    return ['top', 'bottom', 'left', 'right'].map((side) => {
      const handle = this.scene.add.rectangle(0, 0, HANDLE_SIZE, HANDLE_SIZE, 0xffffff)
        .setStrokeStyle(2, 0xff0000)
        .setDepth(1002)
        .setVisible(false)
        .setInteractive({ useHandCursor: true });
      handle.setData('side', side);
      this.scene.input.setDraggable(handle);
      return handle;
    });
  }

  setupPointerInput() {
    this.colliders.forEach((entry) => {
      entry.gameObject.setInteractive({ useHandCursor: true });
      this.scene.input.setDraggable(entry.gameObject);
      entry.gameObject.on('pointerdown', () => {
        if (this.enabled) this.selected = entry;
      });
      entry.gameObject.on('drag', (_pointer, dragX, dragY) => {
        if (!this.enabled) return;
        this.selected = entry;
        entry.data.x = Math.round(dragX - entry.data.width / 2);
        entry.data.y = Math.round(dragY - entry.data.height / 2);
        this.applyCollider(entry);
      });
    });

    this.handles.forEach((handle) => {
      handle.on('drag', (pointer) => {
        if (this.enabled && this.selected) {
          this.resizeSelected(handle.getData('side'), pointer.worldX, pointer.worldY);
        }
      });
    });
  }

  setupKeyboardInput() {
    const keyboard = this.scene.input.keyboard;
    this.onF1 = (event) => {
      event.preventDefault();
      this.setEnabled(!this.enabled);
    };
    this.onF2 = (event) => {
      event.preventDefault();
      if (this.enabled) this.hitboxEditEnabled = !this.hitboxEditEnabled;
    };
    this.onSave = (event) => {
      if (!this.enabled || !event.ctrlKey) return;
      event.preventDefault();
      this.exportColliders();
    };
    this.onHitboxKey = (event) => this.editPlayerHitbox(event);
    keyboard.on('keydown-F1', this.onF1);
    keyboard.on('keydown-F2', this.onF2);
    keyboard.on('keydown-S', this.onSave);
    keyboard.on('keydown', this.onHitboxKey);
  }

  setEnabled(enabled) {
    this.enabled = enabled;
    this.colliders.forEach(({ gameObject }) => {
      if (enabled) {
        gameObject.setInteractive({ useHandCursor: true });
        this.scene.input.setDraggable(gameObject);
      }
      else gameObject.disableInteractive();
    });
    if (enabled) return;
    this.hitboxEditEnabled = false;
    this.selected = null;
    this.graphics.clear();
    [...this.labels, this.colliderValues, this.playerValues, ...this.handles]
      .forEach((object) => object.setVisible(false));
  }

  update() {
    if (!this.enabled) return;
    this.drawBodies();
    this.updateLabels();
    this.updateSelection();
    this.updatePlayerInfo();
  }

  drawBodies() {
    this.graphics.clear().fillStyle(0xff0000, 0.25).lineStyle(2, 0xff0000, 1);
    this.colliders.forEach(({ data }) => {
      this.graphics.fillRect(data.x, data.y, data.width, data.height);
      this.graphics.strokeRect(data.x, data.y, data.width, data.height);
    });
    const body = this.player.body;
    this.graphics.fillStyle(0x00ffff, 0.25).lineStyle(2, 0x00ffff, 1);
    this.graphics.fillRect(body.x, body.y, body.width, body.height);
    this.graphics.strokeRect(body.x, body.y, body.width, body.height);
  }

  updateLabels() {
    this.colliders.forEach(({ data }, index) => {
      this.labels[index]
        .setPosition(data.x + data.width / 2, data.y + data.height / 2)
        .setVisible(true);
    });
  }

  updateSelection() {
    if (!this.selected) {
      this.colliderValues.setVisible(false);
      this.handles.forEach((handle) => handle.setVisible(false));
      return;
    }
    const data = this.selected.data;
    const centerX = data.x + data.width / 2;
    const centerY = data.y + data.height / 2;
    this.colliderValues
      .setText(`x: ${data.x}  y: ${data.y}  width: ${data.width}  height: ${data.height}`)
      .setPosition(centerX, data.y - 8)
      .setVisible(true);
    const positions = {
      top: [centerX, data.y], bottom: [centerX, data.y + data.height],
      left: [data.x, centerY], right: [data.x + data.width, centerY],
    };
    this.handles.forEach((handle) => {
      handle.setPosition(...positions[handle.getData('side')]).setVisible(true);
    });
  }

  updatePlayerInfo() {
    const body = this.player.body;
    this.playerValues
      .setText([
        `Player X: ${Math.round(this.player.x)}  Player Y: ${Math.round(this.player.y)}`,
        `Body Width: ${Math.round(body.width)}  Body Height: ${Math.round(body.height)}`,
        `Body Offset X: ${Math.round(body.offset.x)}  Body Offset Y: ${Math.round(body.offset.y)}`,
        this.hitboxEditEnabled ? 'HITBOX EDIT MODE' : 'F2: Edit Player Hitbox',
      ])
      .setPosition(body.center.x, body.y - 8)
      .setVisible(true);
  }

  resizeSelected(side, pointerX, pointerY) {
    const data = this.selected.data;
    const right = data.x + data.width;
    const bottom = data.y + data.height;
    if (side === 'top') {
      data.y = Math.round(Math.min(pointerY, bottom - MIN_SIZE));
      data.height = bottom - data.y;
    } else if (side === 'bottom') {
      data.height = Math.round(Math.max(MIN_SIZE, pointerY - data.y));
    } else if (side === 'left') {
      data.x = Math.round(Math.min(pointerX, right - MIN_SIZE));
      data.width = right - data.x;
    } else if (side === 'right') {
      data.width = Math.round(Math.max(MIN_SIZE, pointerX - data.x));
    }
    this.applyCollider(this.selected);
  }

  applyCollider({ data, gameObject }) {
    gameObject.setPosition(data.x + data.width / 2, data.y + data.height / 2);
    gameObject.setSize(data.width, data.height);
    if (gameObject.input?.hitArea) gameObject.input.hitArea.setTo(0, 0, data.width, data.height);
    gameObject.body.setSize(data.width, data.height);
    gameObject.body.position.set(data.x, data.y);
    gameObject.body.updateCenter();
  }

  editPlayerHitbox(event) {
    if (!this.enabled || !this.hitboxEditEnabled) return;
    const arrows = ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'];
    if (!arrows.includes(event.key)) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    const body = this.player.body;
    const dx = Number(event.key === 'ArrowRight') - Number(event.key === 'ArrowLeft');
    const dy = Number(event.key === 'ArrowDown') - Number(event.key === 'ArrowUp');
    if (event.shiftKey) {
      body.setSize(
        Math.max(10, body.sourceWidth + dx * HITBOX_STEP),
        Math.max(10, body.sourceHeight + dy * HITBOX_STEP),
        false,
      );
    } else {
      body.setOffset(body.offset.x + dx * HITBOX_STEP, body.offset.y + dy * HITBOX_STEP);
    }
  }

  exportColliders() {
    console.log('Copy into COLLIDERS:');
    console.log(JSON.stringify(this.colliders.map(({ data }) => ({ ...data })), null, 2));
  }

  destroy() {
    const keyboard = this.scene.input.keyboard;
    keyboard.off('keydown-F1', this.onF1);
    keyboard.off('keydown-F2', this.onF2);
    keyboard.off('keydown-S', this.onSave);
    keyboard.off('keydown', this.onHitboxKey);
  }
}
