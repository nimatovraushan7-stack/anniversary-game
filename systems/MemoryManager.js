import CinematicMemoryTransition from './CinematicMemoryTransition.js';
import DialogueSystem, { CINEMATIC_DIALOGUE_OPTIONS } from './DialogueSystem.js';
import MemoryLoader from './MemoryLoader.js';
import MemoryViewer from './MemoryViewer.js';

// Owns memory behavior. GardenScene only discovers nearby memories and calls open().
export default class MemoryManager {
  constructor(scene, options = {}) {
    this.scene = scene;
    this.onComplete = options.onComplete ?? (() => {});
    this.isOpen = false;
  }

  async open(memory, presentationContext = {}) {
    if (this.isOpen || !memory) return false;

    this.isOpen = true;
    try {
      switch (memory.type) {
        case 'story':
          await this.openStory(memory, presentationContext);
          break;
        case 'dialogue':
          await this.openDialogue(memory);
          this.onComplete(memory);
          break;
        case 'photo':
        case 'voice':
        case 'achievement':
        case 'letter':
        case 'cutscene':
        case 'treasure':
          console.warn(`Memory type "${memory.type}" is not implemented yet.`);
          return false;
        default:
          console.warn(`Unknown memory type: "${memory.type}".`);
          return false;
      }
      return true;
    } finally {
      this.isOpen = false;
    }
  }

  async openDialogue(memory, options = {}) {
    const lines = Array.isArray(memory.scenes) ? memory.scenes : memory.dialogue ?? [];
    const dialogue = new DialogueSystem(this.scene, lines, {
      fallbackPortraits: {
        me: 'me-soft-smile',
        her: 'her-soft-smile',
      },
      ...options,
    });
    await dialogue.play();
    dialogue.destroy();
  }

  async openStory(memory, presentationContext) {
    const loadedMemory = await MemoryLoader.loadAssets(this.scene, memory);
    const transition = new CinematicMemoryTransition(this.scene, presentationContext);
    await transition.enter();
    try {
      await transition.showChapterTitle(loadedMemory);
      await this.openDialogue(loadedMemory, CINEMATIC_DIALOGUE_OPTIONS);
      await this.openViewer(loadedMemory);
      this.onComplete(memory);
    } finally {
      await transition.exit();
    }
  }

  async openViewer(memory) {
    if (!memory.ending) return;
    const viewer = new MemoryViewer(this.scene, {
      id: memory.id,
      title: memory.title,
      imageKey: memory.ending.imageKey,
      caption: memory.ending.caption,
    });
    await viewer.open();
  }
}
