import { existsSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { BrowserWindow, Menu, app, dialog, ipcMain } from 'electron';
import {
  ensureProvisioned,
  readLiveConfigFile,
  readObsSettings,
  readProfilesFile,
  resolveAppDataPaths,
  writeConfigJsAtomic,
  writeObsSettingsAtomic,
  writeProfilesFileAtomic,
} from './desktopStorage.js';
import { detectObsWebSocketConfig, upsertScrollBarSourceInObs } from './obsConnector.js';
import { setupAutoUpdater } from './updater.js';

const __dirname = dirname(fileURLToPath(import.meta.url));
const rootDir = resolve(__dirname, '..');

let mainWindow = null;

function resolveBundledScrollbarPath() {
  const candidates = [
    join(rootDir, 'dist-offline', 'scrollbar.html'),
    join(process.resourcesPath || '', 'scrollbar.html'),
    join(rootDir, 'dist', 'scrollbar.html'),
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

  ipcMain.handle('desktop:save-file-dialog', async (_event, { defaultName, content }) => {
    const win = mainWindow && !mainWindow.isDestroyed() ? mainWindow : undefined;
    const { canceled, filePath } = await dialog.showSaveDialog(win, {
      defaultPath: defaultName,
      filters: [
        { name: 'JSON Files', extensions: ['json'] },
        { name: 'JavaScript Files', extensions: ['js'] },
        { name: 'All Files', extensions: ['*'] },
      ],
    });
    if (canceled || !filePath) return { canceled: true };
    writeFileSync(filePath, content, 'utf8');
    return { canceled: false, filePath };
  });

  ipcMain.handle('desktop:get-obs-config', () => {
    const saved = readObsSettings(paths.obsSettingsPath);
    const detected = detectObsWebSocketConfig();
    return {
      port: saved?.port || detected.port || 4455,
      password: saved?.password ?? detected.password ?? '',
      detected: Boolean(detected.detected),
      obsEnabled: detected.detected ? Boolean(detected.enabled) : null,
    };
  });

  ipcMain.handle('desktop:add-to-obs', async (_event, options = {}) => {
    const res = await upsertScrollBarSourceInObs({
      port: options.port,
      password: options.password,
      scrollbarHtmlPath: paths.scrollbarHtmlPath,
    });
    if (res?.ok) {
      writeObsSettingsAtomic(paths.obsSettingsPath, {
        port: options.port,
        password: options.password,
      });
    }
    return res;
  });
}

function createMainWindow() {
  Menu.setApplicationMenu(null);

  const win = new BrowserWindow({
    width: 1440,
    height: 900,
    show: false,
    backgroundColor: '#18181d',
    autoHideMenuBar: true,
    title: 'The Bar of Scrolling',
    webPreferences: {
      preload: join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  win.setMenuBarVisibility(false);

  win.webContents.on('will-prevent-unload', (event) => {
    const choice = dialog.showMessageBoxSync(win, {
      type: 'question',
      buttons: ['Close Without Saving', 'Cancel'],
      defaultId: 1,
      cancelId: 1,
      title: 'Unsaved Draft Changes',
      message: 'You have unsaved draft changes. Close anyway?',
    });
    if (choice === 0) {
      event.preventDefault();
    }
  });

  win.maximize();
  win.show();

  const devUrl = process.env.VITE_DEV_SERVER_URL;
  if (devUrl) {
    win.loadURL(devUrl);
  } else {
    win.loadFile(join(rootDir, 'dist', 'index.html'));
  }

  mainWindow = win;
  win.on('closed', () => {
    if (mainWindow === win) mainWindow = null;
  });
}

app.setName('The Bar of Scrolling');

app.whenReady().then(() => {
  const paths = resolveAppDataPaths(app.getPath('userData'));
  ensureProvisioned(paths, resolveBundledScrollbarPath());
  registerIpcHandlers(paths);
  setupAutoUpdater({ app, ipcMain, getMainWindow: () => mainWindow });
  createMainWindow();
});

app.on('window-all-closed', () => {
  app.quit();
});
