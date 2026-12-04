import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { autoUpdater } = require('electron-updater');

export function setupAutoUpdater({ app, ipcMain, getMainWindow }) {
  autoUpdater.autoDownload = false;
  autoUpdater.autoInstallOnAppQuit = true;

  const sendStatus = (payload) => {
    const win = getMainWindow();
    if (win && !win.isDestroyed()) {
      win.webContents.send('desktop:update-status', payload);
    }
  };

  autoUpdater.on('checking-for-update', () => sendStatus({ state: 'checking' }));
  autoUpdater.on('update-available', (info) =>
    sendStatus({ state: 'available', version: info?.version || '' }),
  );
  autoUpdater.on('update-not-available', () => sendStatus({ state: 'not-available' }));
  autoUpdater.on('download-progress', (progress) =>
    sendStatus({ state: 'downloading', percent: Math.round(progress?.percent || 0) }),
  );
  autoUpdater.on('update-downloaded', (info) =>
    sendStatus({ state: 'downloaded', version: info?.version || '' }),
  );
  autoUpdater.on('error', (err) =>
    sendStatus({ state: 'error', message: err?.message || 'Update check failed.' }),
  );

  ipcMain.handle('desktop:check-updates', async () => {
    if (!app.isPackaged) {
      return { ok: false, reason: 'Updates are checked in the installed desktop app.' };
    }
    try {
      const result = await autoUpdater.checkForUpdates();
      return { ok: true, version: result?.updateInfo?.version || null };
    } catch (err) {
      return { ok: false, reason: err?.message || 'Unable to reach update server.' };
    }
  });

  ipcMain.handle('desktop:download-update', async () => {
    try {
      await autoUpdater.downloadUpdate();
      return { ok: true };
    } catch (err) {
      return { ok: false, reason: err?.message || 'Download failed.' };
    }
  });

  ipcMain.handle('desktop:install-update', () => {
    autoUpdater.quitAndInstall(false, true);
    return { ok: true };
  });

  if (app.isPackaged) {
    setTimeout(() => {
      autoUpdater.checkForUpdates().catch(() => {
        // Ignore offline/network errors during silent startup check.
      });
    }, 2500);
  }
}
