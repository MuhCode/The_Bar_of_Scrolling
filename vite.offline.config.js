import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { viteSingleFile } from 'vite-plugin-singlefile';
import { externalTickerConfigPlugin } from './vite.config.js';

const rootDir = fileURLToPath(new URL('.', import.meta.url));

/**
 * Create a single-input Vite config for offline single-file bundling.
 * Building each HTML entry separately lets vite-plugin-singlefile disable code splitting.
 */
export function createOfflineViteConfig(target = 'editor') {
  if (target !== 'editor' && target !== 'ticker') {
    throw new Error(`Unknown offline build target "${target}". Expected "editor" or "ticker".`);
  }

  const isTicker = target === 'ticker';

  return {
    root: rootDir,
    base: './',
    plugins: isTicker
      ? [viteSingleFile(), externalTickerConfigPlugin()]
      : [react(), viteSingleFile()],
    build: {
      outDir: 'dist-offline',
      emptyOutDir: false,
      rollupOptions: {
        input: resolve(rootDir, isTicker ? 'ticker.html' : 'index.html'),
      },
    },
  };
}

export default defineConfig(createOfflineViteConfig('editor'));
