const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('desktopApi', {
  getPaths: () => ipcRenderer.invoke('desktop:get-paths'),
  loadState: () => ipcRenderer.invoke('desktop:load-state'),
  saveState: (nextState) => ipcRenderer.invoke('desktop:save-state', nextState),
  pushLive: (profile) => ipcRenderer.invoke('desktop:push-live', profile),
  addToObs: (options) => ipcRenderer.invoke('desktop:add-to-obs', options),
});
