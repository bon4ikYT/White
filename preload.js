const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('browserAPI', {
  windowControl: (action) => ipcRenderer.send('window-control', action),
  onDownload: (callback) => {
    ipcRenderer.on('download-started', (e, data) => callback('started', data));
    ipcRenderer.on('download-progress', (e, data) => callback('progress', data));
    ipcRenderer.on('download-done', (e, data) => callback('done', data));
  },
  updateRecentItems: (history) => ipcRenderer.send('update-recent-items', history),
  onLoadUrl: (callback) => ipcRenderer.on('load-url', (e, url) => callback(url)),
  showInFolder: (path) => ipcRenderer.send('show-in-folder', path),
  deleteFile: (path) => ipcRenderer.send('delete-file', path),
  onReloadActiveTab: (callback) => ipcRenderer.on('reload-active-tab', () => callback()),
  updatePrivacySettings: (settings) => ipcRenderer.send('update-privacy', settings),
  reportBug: (data) => ipcRenderer.send('report-bug', data),
  openIncognito: () => ipcRenderer.send('open-incognito')
});
