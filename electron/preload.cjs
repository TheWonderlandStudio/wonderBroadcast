const { contextBridge, ipcRenderer } = require('electron')

let info = {}
try {
  info = ipcRenderer.sendSync('wonder:info') || {}
} catch (e) {
  info = {}
}

contextBridge.exposeInMainWorld('wonderDesktop', {
  ...info,
  openExternal: (url) => ipcRenderer.send('wonder:open-external', url),
  signInWithBrowser: () => ipcRenderer.invoke('wonder:signin-browser'),
  requestYouTubeToken: (options) => ipcRenderer.invoke('wonder:youtube-token', options || {}),
})
