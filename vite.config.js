import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

const rootDir = fileURLToPath(new URL('.', import.meta.url));

function resolveRollupInputs() {
  const inputs = { scrollbar: resolve(rootDir, 'scrollbar.html') };
  const editorHtml = resolve(rootDir, 'index.html');
  if (existsSync(editorHtml)) {
    inputs.main = editorHtml;
  }
  return inputs;
}

export function externalTickerConfigPlugin() {
  return {
    name: 'external-ticker-config',
    transformIndexHtml: {
      order: 'post',
      handler(html, ctx) {
        if (!ctx.filename.endsWith('scrollbar.html')) {
          return html;
        }
        return html.replace(
          /(<script\b)/i,
          '<script src="./config.js"></script>\n    $1',
        );
      },
    },
  };
}

export default defineConfig({
  base: './',
  plugins: [react(), externalTickerConfigPlugin()],
  build: {
    rollupOptions: {
      input: resolveRollupInputs(),
    },
  },
  test: {
    environment: 'jsdom',
  },
});
