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
});
