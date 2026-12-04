import { existsSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { BrowserWindow, app, ipcMain } from 'electron';
import {
  ensureProvisioned,
  readLiveConfigFile,
  readProfilesFile,
  resolveAppDataPaths,
  writeConfigJsAtomic,
  writeProfilesFileAtomic,
} from './desktopStorage.js';
import { upsertTickerSourceInObs } from './obsConnector.js';

const __dirname = dirname(fileURLToPath(import.meta.url));
const rootDir = resolve(__dirname, '..');

function resolveBundledTickerPath() {
  const candidates = [
    join(rootDir, 'dist-offline', 'ticker.html'),
    join(process.resourcesPath || '', 'ticker.html'),
    join(rootDir, 'dist', 'ticker.html'),
  ];
  return candidates.find((p) => p && existsSync(p)) || '';
}

function registerIpcHandlers(paths) {
  ipcMain.handle('desktop:get-paths', () => paths);

  ipcMain.handle('desktop:load-state', () => {
    const appState = readProfilesFile(paths.profilesPath);
    const liveProfile = readLiveConfigFile(paths.configJsPath);
    return appState ? { appState, liveProfile } : null;
  });

  ipcMain.handle('desktop:save-state', (_event, nextState) => {
    return writeProfilesFileAtomic(paths.profilesPath, nextState);
  });

  ipcMain.handle('desktop:push-live', (_event, profile) => {
    return writeConfigJsAtomic(paths.configJsPath, profile);
  });

  ipcMain.handle('desktop:add-to-obs', (_event, options = {}) => {
    return upsertTickerSourceInObs({
      port: options.port,
      password: options.password,
      tickerHtmlPath: paths.tickerHtmlPath,
    });
  });
}

function createMainWindow() {
  const win = new BrowserWindow({
    width: 1440,
    height: 900,
    show: false,
    title: 'The Bar of Scrolling',
    webPreferences: {
      preload: join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  win.maximize();
  win.show();

  const devUrl = process.env.VITE_DEV_SERVER_URL;
  if (devUrl) {
    win.loadURL(devUrl);
  } else {
    win.loadFile(join(rootDir, 'dist', 'index.html'));
  }
}

app.setName('The Bar of Scrolling');

app.whenReady().then(() => {
  const paths = resolveAppDataPaths(app.getPath('userData'));
  ensureProvisioned(paths, resolveBundledTickerPath());
  registerIpcHandlers(paths);
  createMainWindow();
});

app.on('window-all-closed', () => {
  app.quit();
});
