import { cp, mkdir } from 'node:fs/promises';
import { resolve } from 'node:path';

// Phaser loads these files dynamically, so Vite cannot discover them through
// JavaScript imports. Copy their existing folder structure into the build.
const projectRoot = resolve(import.meta.dirname, '..');
const outputRoot = resolve(projectRoot, 'dist');

await mkdir(outputRoot, { recursive: true });
await Promise.all([
  cp(resolve(projectRoot, 'assets'), resolve(outputRoot, 'assets'), { recursive: true }),
  cp(resolve(projectRoot, 'data'), resolve(outputRoot, 'data'), { recursive: true }),
]);

console.log('Copied Phaser assets and data into dist.');
