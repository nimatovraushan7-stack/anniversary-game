import Phaser from 'phaser';
import ColliderDebugTool from '../systems/ColliderDebugTool.js';
import AudioManager from '../systems/AudioManager.js';
import FinalLetterSystem from '../systems/FinalLetterSystem.js';
import FinalWalkSystem from '../systems/FinalWalkSystem.js';
import GardenPlacementDebugTool from '../systems/GardenPlacementDebugTool.js';
import GardenMomentSystem from '../systems/GardenMomentSystem.js';
import MemoryAlbumSystem from '../systems/MemoryAlbumSystem.js';
import MemoryLoader from '../systems/MemoryLoader.js';
import MemoryManager from '../systems/MemoryManager.js';
import {
  CAMERA_ZOOM,
  ENABLE_COLLIDER_DEBUG_TOOL,
  FINAL_ENDING_SAVE_KEY,
  FINAL_LETTER_SAVE_KEY,
  INTERACTION_DISTANCE,
  MEMORY_SAVE_PREFIX,
  PLAYER_SCALE,
  PLAYER_SPEED,
  WORLD_HEIGHT,
  WORLD_WIDTH,
} from '../systems/GameConfig.js';

// Canonical Garden positions. Ctrl+S in placement mode exports this exact shape.
const gardenLayout = {
  playerSpawn: { x: 793, y: 645 },
  playerNpc: { x: 768, y: 345 },
  hearts: [
    { x: 769, y: 711 },
    { x: 1119, y: 574 },
    { x: 398, y: 574 },
  ],
  envelope: { x: 768, y: 680 },
  memoryAlbum: { x: 768, y: 680 },
  interactions: {
    gazebo: { x: 1203, y: 367 },
    leftBench: { x: 359, y: 376 },
    rightBench: { x: 1344, y: 608 },
  },
};

const GARDEN_MOMENTS = [
  { id: 'leftBench', ...gardenLayout.interactions.leftBench, label: 'Left Bench', title: 'Sit Together', imageKey: 'bench-cuddle-scene', duration: 5500 },
  { id: 'rightBench', ...gardenLayout.interactions.rightBench, label: 'Right Bench', title: 'Cheek Kiss', imageKey: 'bench-cheek-kiss-scene', duration: 5500 },
  { id: 'gazebo', ...gardenLayout.interactions.gazebo, label: 'Gazebo', title: 'Hold Hands', imageKey: 'gazebo-holding-hands-scene', duration: 5500 },
];

const COLLIDERS = [
  {
    "name": "River Left",
    "x": 0,
    "y": 935,
    "width": 709,
    "height": 89
  },
  {
    "name": "River Right",
    "x": 823,
    "y": 935,
    "width": 713,
    "height": 89
  },
  {
    "name": "Fence Left",
    "x": 0,
    "y": 255,
    "width": 42,
    "height": 680
  },
  {
    "name": "Fence Right",
    "x": 1494,
    "y": 255,
    "width": 42,
    "height": 680
  },
  {
    "name": "Fence Top",
    "x": 0,
    "y": 235,
    "width": 1536,
    "height": 35
  },
  {
    "name": "Gazebo",
    "x": 1090,
    "y": 180,
    "width": 360,
    "height": 164
  },
  {
    "name": "Cherry Blossom Tree",
    "x": 55,
    "y": 115,
    "width": 315,
    "height": 250
  },
  {
    "name": "Bench Left",
    "x": 260,
    "y": 305,
    "width": 126,
    "height": 62
  },
  {
    "name": "Bench Right",
    "x": 1323,
    "y": 545,
    "width": 170,
    "height": 58
  },
  {
    "name": "Flower Bed Top Left",
    "x": 442,
    "y": 403,
    "width": 109,
    "height": 54
  },
  {
    "name": "Flower Bed Top Right",
    "x": 962,
    "y": 398,
    "width": 118,
    "height": 61
  },
  {
    "name": "Flower Bed Center",
    "x": 683,
    "y": 503,
    "width": 178,
    "height": 101
  },
  {
    "name": "Flower Bed Left",
    "x": 342,
    "y": 606,
    "width": 125,
    "height": 62
  },
  {
    "name": "Flower Bed Right",
    "x": 1052,
    "y": 606,
    "width": 137,
    "height": 67
  },
  {
    "name": "Flower Bed Bottom",
    "x": 706,
    "y": 748,
    "width": 122,
    "height": 61
  }
]

const DIRECTION_TEXTURES = {
  up: 'her-chibi-back',
  down: 'her-chibi-front',
  left: 'her-chibi-left',
  right: 'her-chibi-right',
};

export default class GardenScene extends Phaser.Scene {
  constructor() {
    super('GardenScene');
  }

  create() {
    this.audioManager = AudioManager.get(this);
    this.audioManager.startGarden();
    this.createBackground();
    this.setupWorldBounds();
    this.createPlayer();
    this.createColliders();
    this.setupControls();
    this.setupCamera();
    this.placementDebugTool = new GardenPlacementDebugTool(this, this.audioManager);
    this.placementDebugTool.register(
      'playerSpawn',
      'playerSpawn',
      () => ({ x: this.player.x, y: this.player.y }),
      (x, y) => this.player.setPosition(x, y),
    );
    this.createRaushanNpc();

    this.memoryObjects = [];
    this.nearbyMemory = null;
    this.memoryManager = new MemoryManager(this, {
      onComplete: (memory) => this.completeMemory(memory),
    });
    this.createJournalHUD();
    this.createGardenMoments();
    this.loadMemories().catch((error) => console.error('Could not load memories:', error));

    if (ENABLE_COLLIDER_DEBUG_TOOL) {
      this.colliderDebugTool = new ColliderDebugTool(this, this.colliderEntries, this.player);
    }
  }

  update() {
    this.colliderDebugTool?.update();
    this.placementDebugTool?.update();
    this.updateCharacterShadows();
    this.updateHeartDepths();

    if (this.placementDebugTool?.enabled) {
      this.player.setVelocity(0);
      this.audioManager.setWalking(false);
      return;
    }

    if (this.finalLetterActive || this.albumActive || this.finalHugActive || this.npcInteractionActive || this.gardenMomentActive) {
      this.player.setVelocity(0);
      this.audioManager.setWalking(false);
      return;
    }

    if (this.memoryManager.isOpen) {
      this.player.setVelocity(0);
      this.audioManager.setWalking(false);
      return;
    }

    if (!this.colliderDebugTool?.hitboxEditEnabled) this.updatePlayerMovement();
    else this.player.setVelocity(0);
    this.audioManager.setWalking(this.player.body.speed > 1);
    this.checkInteraction();
    this.checkFinalLetterInteraction();
    this.checkMemoryAlbumInteraction();
    this.checkRaushanInteraction();
    this.checkGardenMomentInteraction();
  }

  updateHeartDepths() {
    if (!this.player || !this.memoryObjects) return;
    this.memoryObjects.forEach((entry) => {
      // Smaller Y means the player is visually behind the collectible.
      const playerIsBehind = this.player.y < entry.memory.y + 8;
      entry.heart.setDepth(playerIsBehind ? 13 : 6);
      entry.prompt.setDepth(playerIsBehind ? 14 : 7);
    });
  }

  createGardenMoments() {
    this.gardenMoments = GARDEN_MOMENTS.map((definition) => {
      const moment = { ...definition };
      moment.prompt = this.add.text(
        moment.x,
        moment.y - 48,
        'Press "E" to interact',
        {
          fontFamily: 'Georgia, serif', fontSize: '17px', color: '#ffffff', align: 'center',
          backgroundColor: '#000000', padding: { x: 8, y: 5 },
        },
      ).setOrigin(0.5).setDepth(15).setVisible(false);
      this.placementDebugTool.register(
        moment.id,
        'gardenMoment',
        () => ({ x: moment.x, y: moment.y }),
        (x, y) => {
          moment.x = x;
          moment.y = y;
          moment.prompt.setPosition(x, y - 48);
        },
        () => moment.title,
      );
      return moment;
    });
  }

  checkGardenMomentInteraction() {
    let closest = null;
    let closestDistance = 76;
    this.gardenMoments.forEach((moment) => {
      moment.prompt.setVisible(false);
      const distance = Phaser.Math.Distance.Between(this.player.x, this.player.y, moment.x, moment.y);
      if (distance <= closestDistance) {
        closest = moment;
        closestDistance = distance;
      }
    });
    closest?.prompt.setVisible(true);
    if (!closest || !Phaser.Input.Keyboard.JustDown(this.interactKey)) return;
    this.playGardenMoment(closest);
  }

  async playGardenMoment(moment) {
    if (this.gardenMomentActive) return;
    this.gardenMomentActive = true;
    this.player.setVelocity(0);
    this.audioManager.setWalking(false);
    const debugWasEnabled = this.placementDebugTool.enabled;
    const viewer = new GardenMomentSystem(this, this.audioManager, {
      onEnter: () => {
        this.placementDebugTool.setEnabled(false);
        this.setGardenMomentVisibility(false);
      },
      onExit: () => this.setGardenMomentVisibility(true),
    });
    try {
      await viewer.play(moment);
    } catch (error) {
      console.error(`Garden interaction "${moment.title}" failed:`, error);
    } finally {
      this.gardenMomentActive = false;
      this.setGardenMomentVisibility(true);
      this.audioManager.endGardenMomentAmbience();
      if (debugWasEnabled) this.placementDebugTool.setEnabled(true);
    }
  }

  setGardenMomentVisibility(visible) {
    this.setGardenInteractionVisibility(visible);
    this.memoryObjects?.forEach((entry) => {
      entry.heart.setVisible(visible);
      entry.marker.setVisible(visible);
      entry.groundGlow.setVisible(visible);
      entry.prompt.setVisible(false);
    });
    if (this.finalEnvelope) {
      this.finalEnvelope.envelope.setVisible(visible && !this.loadFinalLetterProgress());
      this.finalEnvelope.prompt.setVisible(false);
    }
    if (this.memoryAlbum) {
      this.memoryAlbum.album.setVisible(visible);
      this.memoryAlbum.prompt.setVisible(false);
    }
    this.gardenMoments?.forEach((moment) => moment.prompt.setVisible(false));
  }

  createBackground() {
    if (this.textures.exists('garden-background')) {
      this.background = this.add.image(0, 0, 'garden-background')
        .setOrigin(0)
        .setDisplaySize(WORLD_WIDTH, WORLD_HEIGHT);
    } else {
      this.background = this.add.rectangle(0, 0, WORLD_WIDTH, WORLD_HEIGHT, 0x294f32).setOrigin(0);
    }
  }

  setupWorldBounds() {
    this.physics.world.setBounds(0, 0, WORLD_WIDTH, WORLD_HEIGHT);
  }

  createPlayer() {
    this.player = this.physics.add.sprite(
      gardenLayout.playerSpawn.x,
      gardenLayout.playerSpawn.y,
      DIRECTION_TEXTURES.up,
    );
    this.player.setScale(PLAYER_SCALE).setCollideWorldBounds(true).setDepth(12);
    this.player.body.setSize(250, 180).setOffset(132, 320);
    this.playerShadow = this.add.ellipse(this.player.x, this.player.y + 48, 48, 15, 0x000000, 0.3)
      .setDepth(9);
  }

  setupControls() {
    this.cursors = this.input.keyboard.createCursorKeys();
    this.wasd = this.input.keyboard.addKeys('W,A,S,D');
    this.interactKey = this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.E);
    this.kissKey = this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.K);
  }

  setupCamera() {
    this.cameras.main.setBounds(0, 0, WORLD_WIDTH, WORLD_HEIGHT);
    this.cameras.main.setZoom(CAMERA_ZOOM);
    this.cameras.main.startFollow(this.player, true, 0.12, 0.12);
  }

  createRaushanNpc() {
    const { x, y } = gardenLayout.playerNpc;
    this.raushanNpc = this.add.image(x, y, 'me-chibi-front').setScale(PLAYER_SCALE).setDepth(10);
    this.raushanShadow = this.add.ellipse(x, y + 48, 48, 15, 0x000000, 0.3).setDepth(9);
    // Block only the NPC's standing/foot area so the player can approach naturally
    // without being able to walk through his sprite.
    this.raushanBlocker = this.add.rectangle(x, y + 34, 48, 38, 0xff0000, 0);
    this.physics.add.existing(this.raushanBlocker, true);
    this.physics.add.collider(this.player, this.raushanBlocker);
    this.raushanPrompt = this.add.text(x, y - 72, '', {
      fontFamily: 'Georgia, serif', fontSize: '18px', color: '#ffe5ee',
      align: 'center', backgroundColor: '#000000', padding: { x: 8, y: 5 },
    }).setOrigin(0.5).setDepth(12).setVisible(false);
    this.placementDebugTool.register(
      'playerNpc',
      'playerNpc',
      () => ({ x: this.raushanNpc.x, y: this.raushanNpc.y }),
      (newX, newY) => {
        this.raushanNpc.setPosition(newX, newY);
        this.updateRaushanBlocker(newX, newY);
        this.raushanPrompt.setPosition(newX, newY - 72);
      },
    );
  }

  updateRaushanProgression() {
    if (!this.raushanNpc) return;
    const waitingForHug = this.loadFinalLetterProgress() && !this.loadFinalEndingProgress();
    const position = waitingForHug ? { x: 900, y: 640 } : gardenLayout.playerNpc;
    this.raushanNpc
      .setPosition(position.x, position.y)
      .setTexture(waitingForHug ? 'me-chibi-left' : 'me-chibi-front')
      .setDepth(10);
    this.updateRaushanBlocker(position.x, position.y);
    this.raushanPrompt.setPosition(position.x, position.y - 72);
  }

  updateRaushanBlocker(x, y) {
    if (!this.raushanBlocker) return;
    this.raushanBlocker.setPosition(x, y + 34);
    this.raushanBlocker.body.updateFromGameObject();
    this.raushanShadow?.setPosition(x, y + 48);
  }

  updateCharacterShadows() {
    this.playerShadow?.setPosition(this.player.x, this.player.y + 48);
    this.raushanShadow?.setPosition(this.raushanNpc.x, this.raushanNpc.y + 48);
  }

  updatePlayerMovement() {
    const horizontal = Number(this.cursors.right.isDown || this.wasd.D.isDown)
      - Number(this.cursors.left.isDown || this.wasd.A.isDown);
    const vertical = Number(this.cursors.down.isDown || this.wasd.S.isDown)
      - Number(this.cursors.up.isDown || this.wasd.W.isDown);
    const velocity = new Phaser.Math.Vector2(horizontal, vertical);

    if (velocity.lengthSq() === 0) {
      this.player.setVelocity(0);
      return;
    }

    velocity.normalize().scale(PLAYER_SPEED);
    this.player.setVelocity(velocity.x, velocity.y);
    this.updateFacing(horizontal, vertical);
  }

  updateFacing(horizontal, vertical) {
    let direction;
    if (Math.abs(horizontal) > Math.abs(vertical)) {
      direction = horizontal < 0 ? 'left' : 'right';
    } else {
      direction = vertical < 0 ? 'up' : 'down';
    }

    const texture = DIRECTION_TEXTURES[direction];
    if (this.textures.exists(texture) && this.player.texture.key !== texture) {
      this.player.setTexture(texture);
    }
  }

  // Coarse blockers match major landmarks until a tilemap replaces them.
  createColliders() {
    this.colliders = this.physics.add.staticGroup();
    this.colliderEntries = COLLIDERS.map((data) => this.addCollider({ ...data }));

    this.physics.add.collider(this.player, this.colliders);
  }

  addCollider(data) {
    const blocker = this.add.rectangle(
      data.x + data.width / 2,
      data.y + data.height / 2,
      data.width,
      data.height,
      0xff0000,
      0,
    );
    this.physics.add.existing(blocker, true);
    this.colliders.add(blocker);
    return { data, gameObject: blocker };
  }

  async loadMemories() {
    const manifest = this.cache.json.get('memories');
    const definitions = await MemoryLoader.loadDefinitions(this, manifest);
    this.allMemories = [];
    for (const memory of definitions) {
      this.allMemories.push(await MemoryLoader.loadAssets(this, memory));
    }
    this.allMemories.sort((a, b) => (a.chapter ?? a.id) - (b.chapter ?? b.id));
    this.allMemories.forEach((memory, index) => {
      const position = gardenLayout.hearts[index];
      if (position) Object.assign(memory, position);
    });

    if (!this.areAllMemoriesComplete()) {
      this.allMemories.forEach((memory) => this.spawnMemory(memory, this.loadProgress(memory.id)));
    }
    this.updateJournalHUD();
    this.updateFinalLetterAvailability();
    this.updateMemoryAlbumAvailability();
    this.updateRaushanProgression();
  }

  spawnMemory(memory, completed = false) {
    if (!Number.isFinite(memory.x) || !Number.isFinite(memory.y)) return;

    const groundGlow = this.add.ellipse(memory.x, memory.y + 26, 82, 28, 0xff76b4, 0).setDepth(4);
    const marker = this.add.circle(memory.x, memory.y, 42, 0xff69b4, 0).setDepth(5);
    const heart = this.add.image(memory.x, memory.y, 'heart-locked').setDepth(6);
    heart.setScale(72 / heart.height);
    const prompt = this.add.text(memory.x, memory.y - 42, 'Press E', {
      fontFamily: 'Arial, sans-serif', fontSize: '18px', color: '#ffffff',
      backgroundColor: '#000000', padding: { x: 6, y: 3 },
    }).setOrigin(0.5).setDepth(6).setVisible(false);

    const entry = { memory, marker, groundGlow, heart, prompt, completed, state: null };
    entry.baseScale = heart.scaleX;
    entry.floatTween = this.tweens.add({
      targets: heart, y: memory.y - 5, duration: 1700, ease: 'Sine.easeInOut', yoyo: true, repeat: -1,
    });
    this.memoryObjects.push(entry);
    this.updateMemoryMarker(entry);
    this.placementDebugTool.register(
      `heart-${memory.id}`,
      'heart',
      () => ({ x: memory.x, y: memory.y }),
      (x, y) => {
        memory.x = x;
        memory.y = y;
        entry.floatTween.stop();
        groundGlow.setPosition(x, y + 26);
        marker.setPosition(x, y);
        heart.setPosition(x, y);
        prompt.setPosition(x, y - 42);
        entry.floatTween = this.tweens.add({
          targets: heart, y: y - 5, duration: 1700, ease: 'Sine.easeInOut', yoyo: true, repeat: -1,
        });
      },
      () => entry.state,
    );
  }

  checkInteraction() {
    let closest = null;
    let closestDistance = INTERACTION_DISTANCE;

    this.memoryObjects.forEach((entry) => {
      entry.prompt.setVisible(false);
      if (!this.isMemoryUnlocked(entry.memory)) return;
      const distance = Phaser.Math.Distance.Between(
        this.player.x,
        this.player.y,
        entry.memory.x,
        entry.memory.y,
      );
      if (distance <= closestDistance) {
        closest = entry;
        closestDistance = distance;
      }
    });

    this.nearbyMemory = closest;
    closest?.prompt.setVisible(true);

    if (closest && Phaser.Input.Keyboard.JustDown(this.interactKey)) {
      closest.prompt.setVisible(false);
      this.player.setVelocity(0);
      this.memoryManager.open(closest.memory, {
        heart: closest.heart,
        marker: closest.marker,
        prompt: closest.prompt,
        hud: [this.journalText, this.objectiveText],
        background: this.background,
        debugTool: this.placementDebugTool,
      });
    }
  }

  completeMemory(memory) {
    const entry = this.memoryObjects.find((item) => item.memory.id === memory.id);
    if (!entry) return;
    if (!entry.completed) {
      this.saveProgress(memory.id);
      this.audioManager.play('ding');
      entry.completed = true;
      this.updateMemoryMarker(entry);
    }
    this.memoryObjects.forEach((memoryEntry) => this.updateMemoryMarker(memoryEntry));
    this.nearbyMemory = null;
    this.updateJournalHUD();
    if (this.areAllMemoriesComplete()) this.removeAllMemoryMarkers();
    this.updateFinalLetterAvailability();
  }

  removeAllMemoryMarkers() {
    this.memoryObjects.forEach((entry) => {
      this.placementDebugTool.unregister(`heart-${entry.memory.id}`);
      entry.floatTween?.stop();
      entry.groundGlow.destroy();
      entry.marker.destroy();
      entry.heart.destroy();
      entry.prompt.destroy();
    });
    this.memoryObjects = [];
    this.nearbyMemory = null;
  }

  updateFinalLetterAvailability() {
    if (this.finalEnvelope || !this.areAllMemoriesComplete()) return;
    this.createFinalEnvelope();
    if (this.loadFinalLetterProgress()) this.hideFinalEnvelope();
  }

  createFinalEnvelope() {
    const { x, y } = gardenLayout.envelope;
    const envelope = this.add.container(x, y).setDepth(8);
    const glow = this.add.ellipse(0, 5, 92, 58, 0xffe5a3, 0.2);
    const body = this.add.rectangle(0, 0, 64, 42, 0xfff2cf).setStrokeStyle(2, 0xd7b766);
    const flap = this.add.triangle(0, -2, -32, -20, 32, -20, 0, 13, 0xe8cf91)
      .setStrokeStyle(1, 0xc89f43);
    const seal = this.add.circle(0, 7, 5, 0xb9516c);
    envelope.add([glow, body, flap, seal]);

    const promptText = this.loadFinalLetterProgress() ? 'Press E\nReread Final Letter' : 'Press E\nOpen Final Letter';
    const prompt = this.add.text(x, y - 58, promptText, {
      fontFamily: 'Georgia, serif', fontSize: '18px', color: '#fff4d6',
      align: 'center', backgroundColor: '#000000', padding: { x: 7, y: 4 },
    }).setOrigin(0.5).setDepth(9).setVisible(false);
    const sparkles = this.add.particles(x, y, '__WHITE', {
      tint: [0xffffff, 0xffe6a3],
      lifespan: 1100,
      speed: { min: 8, max: 25 },
      scale: { start: 0.05, end: 0 },
      alpha: { start: 0.75, end: 0 },
      frequency: 140,
    }).setDepth(7);
    const floatTween = this.createEnvelopeFloatTween(envelope, y);
    this.finalEnvelope = { x, y, envelope, prompt, sparkles, floatTween };
    this.placementDebugTool.register(
      'envelope',
      'envelope',
      () => ({ x: this.finalEnvelope.x, y: this.finalEnvelope.y }),
      (newX, newY) => {
        this.finalEnvelope.floatTween.stop();
        this.finalEnvelope.x = newX;
        this.finalEnvelope.y = newY;
        envelope.setPosition(newX, newY);
        prompt.setPosition(newX, newY - 58);
        sparkles.setPosition(newX, newY);
        this.finalEnvelope.floatTween = this.createEnvelopeFloatTween(envelope, newY);
      },
    );
  }

  createEnvelopeFloatTween(envelope, baseY) {
    return this.tweens.add({
      targets: envelope,
      y: baseY - 8,
      duration: 1500,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });
  }

  checkFinalLetterInteraction() {
    if (!this.finalEnvelope) return;
    if (this.loadFinalLetterProgress()) {
      this.finalEnvelope.prompt.setVisible(false);
      return;
    }
    const entry = this.finalEnvelope;
    const distance = Phaser.Math.Distance.Between(this.player.x, this.player.y, entry.x, entry.y);
    entry.prompt.setVisible(distance <= INTERACTION_DISTANCE);
    if (distance > INTERACTION_DISTANCE || !Phaser.Input.Keyboard.JustDown(this.interactKey)) return;

    this.openFinalLetter();
  }

  openFinalLetter() {
    if (!this.finalEnvelope || this.finalLetterActive) return;
    const entry = this.finalEnvelope;
    entry.envelope.setVisible(true).setAlpha(1);
    entry.sparkles.start();
    entry.floatTween.restart();
    this.memoryAlbum?.album.setVisible(false);
    this.memoryAlbum?.prompt.setVisible(false);
    this.player.setVelocity(0);
    this.finalLetterActive = true;
    const letter = new FinalLetterSystem(this, this.cache.json.get('final-letter'), {
      envelope: entry.envelope,
      envelopePrompt: entry.prompt,
      envelopeSparkles: entry.sparkles,
      envelopeFloatTween: entry.floatTween,
      hud: [this.journalText, this.objectiveText],
      background: this.background,
      overlayAlpha: 1,
      debugTool: this.placementDebugTool,
      onComplete: () => this.saveFinalLetterProgress(),
      onClosed: () => {
        this.finalLetterActive = false;
        this.transformEnvelopeIntoAlbum();
      },
    });
    letter.open().catch((error) => {
      console.error('Final letter failed:', error);
      this.finalLetterActive = false;
    });
  }

  loadFinalLetterProgress() {
    try {
      return localStorage.getItem(FINAL_LETTER_SAVE_KEY) === 'completed';
    } catch (error) {
      console.warn('Could not load final letter progress:', error);
      return false;
    }
  }

  saveFinalLetterProgress() {
    try {
      localStorage.setItem(FINAL_LETTER_SAVE_KEY, 'completed');
    } catch (error) {
      console.warn('Could not save final letter progress:', error);
    }
  }

  hideFinalEnvelope() {
    if (!this.finalEnvelope) return;
    this.finalEnvelope.envelope.setVisible(false);
    this.finalEnvelope.prompt.setVisible(false);
    this.finalEnvelope.sparkles.stop();
    this.finalEnvelope.floatTween.stop();
    this.placementDebugTool.unregister('envelope');
  }

  transformEnvelopeIntoAlbum() {
    this.hideFinalEnvelope();
    this.updateMemoryAlbumAvailability();
    this.memoryAlbum?.album.setVisible(true);
    this.updateRaushanProgression();
    this.updateJournalHUD();
  }

  loadFinalEndingProgress() {
    try {
      return localStorage.getItem(FINAL_ENDING_SAVE_KEY) === 'completed';
    } catch (error) {
      console.warn('Could not load final ending progress:', error);
      return false;
    }
  }

  saveFinalEndingProgress() {
    try {
      localStorage.setItem(FINAL_ENDING_SAVE_KEY, 'completed');
    } catch (error) {
      console.warn('Could not save final ending progress:', error);
    }
  }

  checkRaushanInteraction() {
    const distance = Phaser.Math.Distance.Between(
      this.player.x,
      this.player.y,
      this.raushanNpc.x,
      this.raushanNpc.y,
    );
    const hugUnlocked = this.loadFinalLetterProgress() && !this.loadFinalEndingProgress();
    if (this.loadFinalLetterProgress()) {
      this.raushanNpc.setTexture(this.player.x < this.raushanNpc.x ? 'me-chibi-front' : 'me-chibi-front');
    }
    this.raushanPrompt.setText(
      hugUnlocked ? '🤍 Press E to Hug\n❤️ Press K to Kiss' : '❤️ Press E to Kiss',
    );
    this.raushanPrompt.setVisible(distance <= 78);
    if (distance > 78) return;

    if (hugUnlocked && Phaser.Input.Keyboard.JustDown(this.interactKey)) {
      this.playRaushanHug();
    } else if (
      Phaser.Input.Keyboard.JustDown(this.kissKey)
      || (!hugUnlocked && Phaser.Input.Keyboard.JustDown(this.interactKey))
    ) {
      this.playRaushanKiss();
    }
  }

  async playRaushanKiss() {
    if (this.npcInteractionActive) return;
    this.npcInteractionActive = true;
    this.player.setVelocity(0);
    this.audioManager.pauseAmbience();
    this.setGardenInteractionVisibility(false);
    const interaction = new FinalWalkSystem(this, this.cache.json.get('final-letter'));
    try {
      await interaction.playKiss();
    } finally {
      this.npcInteractionActive = false;
      this.setGardenInteractionVisibility(true);
      this.audioManager.resumeAmbience();
    }
  }

  async playRaushanHug() {
    if (this.finalHugActive) return;
    this.finalHugActive = true;
    this.player.setVelocity(0);
    this.audioManager.pauseAmbience();
    this.placementDebugTool.setEnabled(false);
    await this.walkIntoHug();
    this.setGardenInteractionVisibility(false);
    const finale = new FinalWalkSystem(
      this,
      this.cache.json.get('final-letter'),
      { onComplete: () => this.saveFinalEndingProgress() },
    );
    try {
      await finale.playHug();
    } catch (error) {
      console.error('Final hug failed:', error);
    } finally {
      this.finalHugActive = false;
      this.updateRaushanProgression();
      this.setGardenInteractionVisibility(true);
      this.updateJournalHUD();
      this.audioManager.startGarden();
    }
  }

  walkIntoHug() {
    const direction = Math.sign(this.raushanNpc.x - this.player.x) || 1;
    this.player.setTexture(direction > 0 ? 'her-chibi-right' : 'her-chibi-left');
    this.raushanNpc.setTexture(direction > 0 ? 'me-chibi-left' : 'me-chibi-right');
    return new Promise((resolve) => {
      this.tweens.add({
        targets: this.player,
        x: this.player.x + direction * 12,
        duration: 320,
        ease: 'Sine.easeInOut',
        onComplete: resolve,
      });
      this.tweens.add({
        targets: this.raushanNpc,
        x: this.raushanNpc.x - direction * 8,
        duration: 320,
        ease: 'Sine.easeInOut',
      });
    });
  }

  setGardenInteractionVisibility(visible) {
    this.player.setVisible(visible);
    this.raushanNpc.setVisible(visible);
    this.playerShadow.setVisible(visible);
    this.raushanShadow.setVisible(visible);
    this.journalText.setVisible(visible);
    this.objectiveText.setVisible(visible);
    this.raushanPrompt.setVisible(false);
    this.finalEnvelope?.prompt.setVisible(false);
    this.memoryAlbum?.prompt.setVisible(false);
  }

  updateMemoryAlbumAvailability() {
    if (this.memoryAlbum || !this.loadFinalLetterProgress()) return;
    const x = this.finalEnvelope?.x ?? gardenLayout.memoryAlbum.x;
    const y = this.finalEnvelope?.y ?? gardenLayout.memoryAlbum.y;
    const album = this.add.container(x, y).setDepth(8);
    const shadow = this.add.rectangle(4, 5, 58, 48, 0x000000, 0.25);
    const cover = this.add.rectangle(0, 0, 58, 48, 0x6f3e68).setStrokeStyle(2, 0xe0bd70);
    const pages = this.add.rectangle(3, 0, 45, 38, 0xfff1cd).setStrokeStyle(1, 0xcaa85e);
    const heart = this.add.text(0, 0, '♡', { fontFamily: 'Georgia, serif', fontSize: '25px', color: '#ffe2ef' })
      .setOrigin(0.5);
    album.add([shadow, cover, pages, heart]);
    const prompt = this.add.text(x, y - 55, 'Press E\nOpen Memory Album', {
      fontFamily: 'Georgia, serif', fontSize: '17px', color: '#fff0cd',
      align: 'center', backgroundColor: '#000000', padding: { x: 7, y: 4 },
    }).setOrigin(0.5).setDepth(9).setVisible(false);
    this.memoryAlbum = { x, y, album, prompt };
    this.placementDebugTool.register(
      'memoryAlbum',
      'memoryAlbum',
      () => ({ x: this.memoryAlbum.x, y: this.memoryAlbum.y }),
      (newX, newY) => {
        this.memoryAlbum.x = newX;
        this.memoryAlbum.y = newY;
        album.setPosition(newX, newY);
        prompt.setPosition(newX, newY - 55);
      },
    );
  }

  checkMemoryAlbumInteraction() {
    if (!this.memoryAlbum) return;
    const distance = Phaser.Math.Distance.Between(
      this.player.x,
      this.player.y,
      this.memoryAlbum.x,
      this.memoryAlbum.y,
    );
    this.memoryAlbum.prompt.setVisible(distance <= INTERACTION_DISTANCE);
    if (distance > INTERACTION_DISTANCE || !Phaser.Input.Keyboard.JustDown(this.interactKey)) return;
    this.openMemoryAlbum();
  }

  async openMemoryAlbum() {
    if (this.albumActive) return;
    this.albumActive = true;
    this.player.setVelocity(0);
    this.memoryAlbum.prompt.setVisible(false);
    this.journalText.setVisible(false);
    this.objectiveText.setVisible(false);
    const album = new MemoryAlbumSystem(this, this.allMemories);
    const selection = await album.open();
    this.albumActive = false;
    this.journalText.setVisible(true);
    this.objectiveText.setVisible(true);
    if (selection?.type === 'chapter') {
      await this.memoryManager.open(selection.memory, {
        hud: [this.journalText, this.objectiveText],
        background: this.background,
        debugTool: this.placementDebugTool,
      });
    } else if (selection?.type === 'letter') {
      this.openFinalLetter();
    }
  }

  updateMemoryMarker(entry) {
    const previousState = entry.state;
    const unlocked = this.isMemoryUnlocked(entry.memory);
    entry.state = entry.completed ? 'Collected' : (unlocked ? 'Unlocked' : 'Locked');
    if (previousState === entry.state) return;

    if (entry.state === 'Locked') {
      entry.heart.setTexture('heart-locked').clearTint().setAlpha(0.9).setScale(entry.baseScale);
      entry.marker.setFillStyle(0xff69b4, 0);
      entry.groundGlow.setAlpha(0);
      entry.prompt.setText('Complete the previous chapter').setAlign('center');
      return;
    }

    entry.heart.setTexture('heart-unlocked').clearTint().setScale(entry.baseScale);
    if (entry.state === 'Collected') {
      entry.heart.clearTint().setAlpha(1).setScale(entry.baseScale);
      entry.marker.setFillStyle(0xff69b4, 0);
      entry.groundGlow.setAlpha(0);
      entry.prompt.setText('Press E\nReplay Chapter').setAlign('center');
      return;
    }

    entry.heart.setAlpha(1);
    entry.marker.setFillStyle(0xff69b4, 0.16);
    entry.groundGlow.setAlpha(0.13);
    entry.prompt.setText('Press E').setAlign('center');
    if (previousState === 'Locked') this.playHeartUnlockAnimation(entry);
  }

  playHeartUnlockAnimation(entry) {
    entry.heart.setAlpha(0).setScale(entry.baseScale);
    this.tweens.add({
      targets: entry.heart, alpha: 1, duration: 520, ease: 'Sine.easeOut',
    });
    const sparkles = this.add.particles(entry.memory.x, entry.memory.y, '__WHITE', {
      tint: [0xff8fbd, 0xffc9dc, 0xffffff],
      lifespan: 650,
      speed: { min: 18, max: 52 },
      scale: { start: 0.07, end: 0 },
      emitting: false,
    }).setDepth(7);
    sparkles.explode(12);
    this.time.delayedCall(700, () => sparkles.destroy());
  }

  createJournalHUD() {
    this.journalText = this.add.text(this.scale.width - 20, 20, '', {
      fontFamily: 'Arial, sans-serif', fontSize: '20px', color: '#ffffff',
      align: 'right', backgroundColor: '#000000', padding: { x: 10, y: 8 },
    }).setOrigin(1, 0).setScrollFactor(0).setDepth(100);
    this.objectiveText = this.add.text(20, 20, '', {
      fontFamily: 'Arial, sans-serif', fontSize: '18px', color: '#ffffff',
      backgroundColor: '#000000', padding: { x: 10, y: 8 },
      wordWrap: { width: 380 },
    }).setScrollFactor(0).setDepth(100);
  }

  updateJournalHUD() {
    if (!this.journalText || !this.objectiveText) return;
    const completedCount = this.allMemories.filter((memory) => this.loadProgress(memory.id)).length;
    const nextMemory = this.allMemories.find((memory) => !this.loadProgress(memory.id));
    this.journalText.setText(`❤️ Chapters Remembered\n${completedCount} / ${this.allMemories.length}`);
    if (nextMemory) {
      this.objectiveText.setText(`Objective: ${nextMemory.objective}`);
    } else if (!this.loadFinalLetterProgress()) {
      this.objectiveText.setText('Objective: Open the final anniversary letter.');
    } else if (!this.loadFinalEndingProgress()) {
      this.objectiveText.setText('Objective: Return to Raushan.');
    } else {
      this.objectiveText.setText('Our story continues...');
    }
  }

  isMemoryUnlocked(memory) {
    if (this.loadProgress(memory.id)) return true;
    const index = this.allMemories.findIndex((entry) => entry.id === memory.id);
    if (index <= 0) return true;
    return this.loadProgress(this.allMemories[index - 1].id);
  }

  areAllMemoriesComplete() {
    return this.allMemories?.length > 0
      && this.allMemories.every((memory) => this.loadProgress(memory.id));
  }

  loadProgress(memoryId) {
    try {
      return localStorage.getItem(`${MEMORY_SAVE_PREFIX}${memoryId}`) === 'completed';
    } catch (error) {
      console.warn('Could not load memory progress:', error);
      return false;
    }
  }

  saveProgress(memoryId) {
    try {
      localStorage.setItem(`${MEMORY_SAVE_PREFIX}${memoryId}`, 'completed');
    } catch (error) {
      console.warn('Could not save memory progress:', error);
    }
  }
}
