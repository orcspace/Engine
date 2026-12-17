'use strict';
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('engine', {
  selectProject: () => ipcRenderer.invoke('engine:select-project'),
});
