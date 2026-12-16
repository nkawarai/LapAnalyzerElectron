const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('api', {
  copy: (text) => ipcRenderer.invoke('copy', text),
  savePng: (dataUrl) => ipcRenderer.invoke('save-png', dataUrl),
});
