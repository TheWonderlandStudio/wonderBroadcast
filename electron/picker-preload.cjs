const { contextBridge, ipcRenderer } = require('electron')

contextBridge.exposeInMainWorld('wonderPicker', {
  onSources: (callback) => {
    ipcRenderer.on('wonder:picker-sources', (_event, data) => callback(data))
  },
  choose: (id) => ipcRenderer.send('wonder:picker-choose', id),
  cancel: () => ipcRenderer.send('wonder:picker-cancel'),
})
