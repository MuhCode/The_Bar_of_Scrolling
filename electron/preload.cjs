const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('desktopApi', {
  getPaths: () => ipcRenderer.invoke('desktop:get-paths'),
  loadState: () => ipcRenderer.invoke('desktop:load-state'),
  saveState: (nextState) => ipcRenderer.invoke('desktop:save-state', nextState),
  pushLive: (profile) => ipcRenderer.invoke('desktop:push-live', profile),
  saveFileDialog: (defaultName, content) =>
    ipcRenderer.invoke('desktop:save-file-dialog', { defaultName, content }),
  getObsConfig: () => ipcRenderer.invoke('desktop:get-obs-config'),
  addToObs: (options) => ipcRenderer.invoke('desktop:add-to-obs', options),
  checkForUpdates: () => ipcRenderer.invoke('desktop:check-updates'),
  downloadUpdate: () => ipcRenderer.invoke('desktop:download-update'),
  installUpdate: () => ipcRenderer.invoke('desktop:install-update'),
  onUpdateStatus: (callback) => {
    const handler = (_event, payload) => callback(payload);
    ipcRenderer.on('desktop:update-status', handler);
    return () => ipcRenderer.removeListener('desktop:update-status', handler);
  },
});
