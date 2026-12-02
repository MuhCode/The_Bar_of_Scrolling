import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

const rootDir = fileURLToPath(new URL('.', import.meta.url));

export function externalTickerConfigPlugin() {
  return {
    name: 'external-ticker-config',
    transformIndexHtml: {
      order: 'post',
      handler(html, ctx) {
        if (!ctx.filename.endsWith('ticker.html')) {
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
      input: {
        main: resolve(rootDir, 'index.html'),
        ticker: resolve(rootDir, 'ticker.html'),
      },
    },
  },
  test: {
    environment: 'jsdom',
  },
});
