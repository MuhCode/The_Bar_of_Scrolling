import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { autoUpdater } = require('electron-updater');

function formatUpdaterError(err) {
  const raw = String(err?.message || err || '');
  if (raw.includes('404') || raw.includes('latest.yml') || raw.includes('No published versions')) {
    return 'No updates published yet.';
  }
  if (
    raw.includes('ENOTFOUND') ||
    raw.includes('ECONNREFUSED') ||
    raw.includes('ERR_INTERNET_DISCONNECTED') ||
    raw.includes('net::')
  ) {
    return 'Offline — unable to check for updates.';
  }
  const firstLine = raw.split('\n')[0].trim();
  return firstLine.length > 100 ? `${firstLine.slice(0, 97)}...` : firstLine || 'Update check failed.';
}

export function setupAutoUpdater({ app, ipcMain, getMainWindow }) {
  autoUpdater.autoDownload = false;
  autoUpdater.autoInstallOnAppQuit = true;

  let isManualCheck = false;

  const sendStatus = (payload) => {
    const win = getMainWindow();
    if (win && !win.isDestroyed()) {
      win.webContents.send('desktop:update-status', payload);
    }
  };

  autoUpdater.on('checking-for-update', () => {
    if (isManualCheck) sendStatus({ state: 'checking' });
  });
  autoUpdater.on('update-available', (info) => {
    isManualCheck = false;
    sendStatus({ state: 'available', version: info?.version || '' });
  });
  autoUpdater.on('update-not-available', () => {
    if (isManualCheck) sendStatus({ state: 'not-available' });
    isManualCheck = false;
  });
  autoUpdater.on('download-progress', (progress) =>
    sendStatus({ state: 'downloading', percent: Math.round(progress?.percent || 0) }),
  );
  autoUpdater.on('update-downloaded', (info) =>
    sendStatus({ state: 'downloaded', version: info?.version || '' }),
  );
  autoUpdater.on('error', (err) => {
    if (isManualCheck) {
      sendStatus({ state: 'error', message: formatUpdaterError(err) });
    }
    isManualCheck = false;
  });

  ipcMain.handle('desktop:check-updates', async () => {
    if (!app.isPackaged) {
      return { ok: false, reason: 'Updates are checked in the installed desktop app.' };
    }
    isManualCheck = true;
    try {
      const result = await autoUpdater.checkForUpdates();
      return { ok: true, version: result?.updateInfo?.version || null };
    } catch (err) {
      isManualCheck = false;
      return { ok: false, reason: formatUpdaterError(err) };
    }
  });

  ipcMain.handle('desktop:download-update', async () => {
    try {
      await autoUpdater.downloadUpdate();
      return { ok: true };
    } catch (err) {
      return { ok: false, reason: formatUpdaterError(err) };
    }
  });

  ipcMain.handle('desktop:install-update', () => {
    autoUpdater.quitAndInstall(false, true);
    return { ok: true };
  });

  if (app.isPackaged) {
    setTimeout(() => {
      autoUpdater.checkForUpdates().catch(() => {
        // Ignore offline/404 errors during silent startup check.
      });
    }, 2500);
  }
}
