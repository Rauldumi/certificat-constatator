const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('electron', {
  invoke: (channel, ...args) => {
    const allowedChannels = [
      'ping',
      'get-next-cert-number',
      'get-caen-list',
      'get-angajator-by-cif',
      'get-certificate-by-cif',
      'get-certificates-by-cui',
      'login',
      'save-certificate',
      'print-content',
      'db-cauta-cui',
      'db-cauta-angajator',
      'db-certificate-active-cif',
      'db-urmator-nr-certificat',
      'db-salveaza-certificat',
      'db-istoric-user',
      'db-cauta-certificate',
    ];
    if (allowedChannels.includes(channel)) {
      return ipcRenderer.invoke(channel, ...args);
    }
    return Promise.reject(new Error('Canal nepermis: ' + channel));
  }
});