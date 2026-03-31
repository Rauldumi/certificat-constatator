const { contextBridge, ipcRenderer } = require('electron');
// console.log('[preload] preload.js incarcat');

contextBridge.exposeInMainWorld('electron', {
  invoke: (channel, ...args) => {
    const allowedChannels = [
      'ping',
      'get-next-cert-number',
      'save-certificate',
      'get-caen-list',
      'get-certificates-by-cui',
    ];
    if (allowedChannels.includes(channel)) {
      return ipcRenderer.invoke(channel, ...args);
    }
    return Promise.reject(new Error('Canal nepermis: ' + channel));
  }
});