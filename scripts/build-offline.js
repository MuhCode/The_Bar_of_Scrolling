import {
  copyFileSync,
  existsSync,
  mkdirSync,
  readFileSync,
  renameSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'vite';
import { createOfflineViteConfig } from '../vite.offline.config.js';
import { generateObsLuaScript } from '../src/shared/obsLuaTemplate.js';
import { createDefaultProfile } from '../src/shared/schema.js';
import { generateConfigJsContent } from '../src/shared/storage.js';

const rootDir = fileURLToPath(new URL('..', import.meta.url));
const outDir = resolve(rootDir, 'dist-offline');

const SCRIPT_SRC_RE = /<script\b[^>]*\bsrc=["']([^"']+)["']/gi;
const LINK_HREF_RE = /<link\b[^>]*\bhref=["']([^"']+)["']/gi;
const LOCAL_ASSET_ATTR_RE = /\b(?:src|href)=["'](?:\.?\/)?assets\//i;

function assertSelfContainedHtml(filePath, { allowedScriptSrcs = [] } = {}) {
  const html = readFileSync(filePath, 'utf8');

  if (LOCAL_ASSET_ATTR_RE.test(html)) {
    throw new Error(`${filePath} still contains external ./assets/ references.`);
  }

  const allowedSet = new Set(allowedScriptSrcs);
  for (const match of html.matchAll(SCRIPT_SRC_RE)) {
    const src = match[1];
    if (!allowedSet.has(src)) {
      throw new Error(`${filePath} contains unexpected external script src="${src}".`);
    }
  }

  for (const match of html.matchAll(LINK_HREF_RE)) {
    const href = match[1];
    if (/\.css(?:\?.*)?$/i.test(href) && !/^https?:\/\//i.test(href)) {
      throw new Error(`${filePath} contains un-inlined stylesheet href="${href}".`);
    }
  }

  return html;
}

function formatKb(filePath) {
  const bytes = statSync(filePath).size;
  return `${(bytes / 1024).toFixed(1)} KB`;
}

async function buildOfflineBundle() {
  rmSync(outDir, { recursive: true, force: true });
  mkdirSync(outDir, { recursive: true });

  console.log('[build-offline] Building standalone ticker.html...');
  await build({ configFile: false, ...createOfflineViteConfig('ticker') });

  console.log('[build-offline] Building standalone editor.html...');
  await build({ configFile: false, ...createOfflineViteConfig('editor') });

  const builtIndexHtml = resolve(outDir, 'index.html');
  const editorHtmlPath = resolve(outDir, 'editor.html');
  if (!existsSync(builtIndexHtml)) {
    throw new Error(`Expected ${builtIndexHtml} after editor build.`);
  }
  renameSync(builtIndexHtml, editorHtmlPath);

  const tickerHtmlPath = resolve(outDir, 'ticker.html');
  const configJsPath = resolve(outDir, 'config.js');
  const luaScriptPath = resolve(outDir, 'obs-ticker-setup.lua');
  const launcherBatPath = resolve(outDir, 'Start-Offline-Live.bat');
  const launcherPs1Path = resolve(outDir, 'serve-offline.ps1');

  const starterConfig = generateConfigJsContent(createDefaultProfile('General'));
  writeFileSync(configJsPath, starterConfig, 'utf8');
  writeFileSync(luaScriptPath, generateObsLuaScript(''), 'utf8');
  copyFileSync(resolve(rootDir, 'scripts/Start-Offline-Live.bat'), launcherBatPath);
  copyFileSync(resolve(rootDir, 'scripts/serve-offline.ps1'), launcherPs1Path);

  const requiredFiles = [
    tickerHtmlPath,
    editorHtmlPath,
    configJsPath,
    luaScriptPath,
    launcherBatPath,
    launcherPs1Path,
  ];
  for (const filePath of requiredFiles) {
    if (!existsSync(filePath)) {
      throw new Error(`Missing expected offline artifact: ${filePath}`);
    }
  }

  const tickerHtml = assertSelfContainedHtml(tickerHtmlPath, {
    allowedScriptSrcs: ['./config.js'],
  });
  if (!tickerHtml.includes('<script src="./config.js"></script>')) {
    throw new Error(`${tickerHtmlPath} is missing <script src="./config.js"></script>.`);
  }

  assertSelfContainedHtml(editorHtmlPath);

  console.log('[build-offline] Verified offline bundle artifacts:');
  console.log(`  - dist-offline/ticker.html            (${formatKb(tickerHtmlPath)})`);
  console.log(`  - dist-offline/editor.html            (${formatKb(editorHtmlPath)})`);
  console.log(`  - dist-offline/config.js              (${formatKb(configJsPath)})`);
  console.log(`  - dist-offline/obs-ticker-setup.lua   (${formatKb(luaScriptPath)})`);
  console.log(`  - dist-offline/Start-Offline-Live.bat (${formatKb(launcherBatPath)})`);
  console.log(`  - dist-offline/serve-offline.ps1      (${formatKb(launcherPs1Path)})`);
}

buildOfflineBundle().catch((err) => {
  console.error('[build-offline] Build failed:', err);
  process.exitCode = 1;
});
