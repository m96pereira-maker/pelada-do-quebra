const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('api', {
  // Data
  getData: () => ipcRenderer.invoke('get-data'),
  saveData: (data) => ipcRenderer.invoke('save-data', data),

  // Players
  addPlayer: (player) => ipcRenderer.invoke('add-player', player),
  updatePlayer: (player) => ipcRenderer.invoke('update-player', player),
  deletePlayer: (playerId) => ipcRenderer.invoke('delete-player', playerId),

  // Matches
  addMatch: (match) => ipcRenderer.invoke('add-match', match),
  updateMatch: (match) => ipcRenderer.invoke('update-match', match),
  deleteMatch: (matchId) => ipcRenderer.invoke('delete-match', matchId),

  // Settings
  updateSettings: (settings) => ipcRenderer.invoke('update-settings', settings),

  // Images
  getImagesDir: () => ipcRenderer.invoke('get-images-dir'),

  // Events
  onDataUpdated: (callback) => ipcRenderer.on('data-updated', callback),
  removeDataUpdatedListener: (callback) => ipcRenderer.removeListener('data-updated', callback)
});